// Records the microphone and writes down what was said, with a model that runs on this Mac.
//
// The dictation plugin starts it with `Reply.start` and talks to it in lines. It is a program of its own because loading a
// model takes seconds, which would freeze the app, and so that a crash in here does not take the app with it.
//
//   listen --model <file.gguf> [--vad <file.gguf>] [--language <code>] [--idle <seconds>]
//
// It reads "start", "stop" and "cancel", and writes:
//   level <0.0 to 1.0>   how loud it is, many times a second while it records
//   text <words>         what was said, after "stop"
//   nothing              after "stop", if nothing was said
//   error <message>      something went wrong
//
// The model is loaded once, while the first words are already being recorded. It quits when its input
// ends, or after the idle time without a recording, which gives the memory back.

#import <AudioToolbox/AudioToolbox.h>
#import <AVFoundation/AVFoundation.h>
#include <math.h>
#include <poll.h>
#include <pthread.h>
#include <stdarg.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

#include "transcribe.h"
#include "transcribe/vad.h"

enum {
    RATE = 16000,
    PIECE = RATE / 25,       // What the microphone gives at once: 40 ms.
    CHUNK = RATE / 5,        // What a streaming model gets at once: 200 ms.
    SHORTEST = RATE * 18 / 100, // Less than this is a tap by accident.
    LONGEST = RATE * 60 * 10,   // Ten minutes.
    BUFFERS = 4,
};

/// One recording, from "start" to "stop".
typedef struct Take {
    float *samples;
    size_t count, room;
    bool done, cancelled;
    struct Take *next;
} Take;

static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t changed = PTHREAD_COND_INITIALIZER;
static pthread_mutex_t output = PTHREAD_MUTEX_INITIALIZER;
static Take *first_take; // The one that is being written down, and those that wait.
static Take *recording;  // The one that the microphone adds to.

static const char *model_path, *vad_path, *language;

static void say(const char *format, ...) __attribute__((format(printf, 1, 2)));
static void say(const char *format, ...) {
    va_list values;
    va_start(values, format);
    pthread_mutex_lock(&output);
    vprintf(format, values);
    putchar('\n');
    fflush(stdout);
    pthread_mutex_unlock(&output);
    va_end(values);
}

static void say_text(const char *text) {
    while (text && (*text == ' ' || *text == '\n')) text++;
    if (!text || !*text) {
        say("nothing");
        return;
    }
    char *line = strdup(text);
    for (char *c = line; *c; c++) if (*c == '\n' || *c == '\r') *c = ' ';
    size_t length = strlen(line);
    while (length > 0 && line[length - 1] == ' ') line[--length] = 0;
    say("text %s", line);
    free(line);
}

// The model, on its own thread

static struct transcribe_model *model, *vad_model;
static struct transcribe_session *session;
static struct transcribe_vad_session *vad;

static bool load(void) {
    struct transcribe_model_load_params params;
    transcribe_model_load_params_init(&params);
    transcribe_status status = transcribe_model_load_file(model_path, &params, &model);
    if (status == TRANSCRIBE_OK) {
        struct transcribe_session_params of_session;
        transcribe_session_params_init(&of_session);
        status = transcribe_session_init(model, &of_session, &session);
    }
    if (status != TRANSCRIBE_OK) {
        say("error Could not load the model: %s", transcribe_status_string(status));
        return false;
    }
    // Without it, a model may make words out of noise. But it works.
    if (vad_path) {
        params.backend = TRANSCRIBE_BACKEND_CPU;
        struct transcribe_vad_session_params of_vad;
        transcribe_vad_session_params_init(&of_vad);
        if (transcribe_model_load_file(vad_path, &params, &vad_model) == TRANSCRIBE_OK) {
            if (transcribe_vad_session_init(vad_model, &of_vad, &vad) != TRANSCRIBE_OK) vad = NULL;
        }
    }
    return true;
}

static bool is_silent(const float *samples, int count) {
    if (!vad) return false;
    struct transcribe_vad_params params;
    transcribe_vad_params_init(&params);
    if (transcribe_vad_run(vad, samples, count, &params) != TRANSCRIBE_OK) return false;
    struct transcribe_vad_result result;
    transcribe_vad_result_init(&result);
    return transcribe_vad_get_result(vad, &result) == TRANSCRIBE_OK && result.n_segments == 0;
}

/// A copy of the samples from `from` on, with the lock held. NULL if there are none.
static float *copy_samples(const Take *take, size_t from, size_t count) {
    if (count == 0) return NULL;
    float *copy = malloc(count * sizeof(float));
    if (copy) memcpy(copy, take->samples + from, count * sizeof(float));
    return copy;
}

static void write_down(Take *take) {
    struct transcribe_run_params run;
    transcribe_run_params_init(&run);
    run.timestamps = TRANSCRIBE_TIMESTAMPS_NONE;
    run.language = language;
    struct transcribe_stream_params of_stream;
    transcribe_stream_params_init(&of_stream);
    // Models that can stream do most of the work while the user still talks. The others say no here.
    bool streams = transcribe_stream_begin(session, &run, &of_stream) == TRANSCRIBE_OK;
    size_t fed = 0;

    pthread_mutex_lock(&lock);
    while (!take->done) {
        if (streams && take->count - fed >= CHUNK) {
            size_t count = take->count - fed;
            float *piece = copy_samples(take, fed, count);
            fed += count;
            pthread_mutex_unlock(&lock);
            struct transcribe_stream_update update;
            transcribe_stream_update_init(&update);
            if (!piece || transcribe_stream_feed(session, piece, (int)count, &update) != TRANSCRIBE_OK) {
                transcribe_stream_reset(session);
                streams = false; // All of it is written down at the end instead.
            }
            free(piece);
            pthread_mutex_lock(&lock);
        } else {
            pthread_cond_wait(&changed, &lock);
        }
    }
    bool cancelled = take->cancelled;
    size_t count = take->count;
    float *all = copy_samples(take, 0, count);
    pthread_mutex_unlock(&lock);

    if (cancelled) {
        // Nothing to say.
    } else if (count < SHORTEST || !all || is_silent(all, (int)count)) {
        say("nothing");
    } else {
        bool written = false;
        if (streams) {
            struct transcribe_stream_update update;
            transcribe_stream_update_init(&update);
            transcribe_status status = TRANSCRIBE_OK;
            if (count > fed) status = transcribe_stream_feed(session, all + fed, (int)(count - fed), &update);
            if (status == TRANSCRIBE_OK) status = transcribe_stream_finalize(session, &update);
            struct transcribe_stream_text text;
            transcribe_stream_text_init(&text);
            if (status == TRANSCRIBE_OK && transcribe_stream_get_text(session, &text) == TRANSCRIBE_OK) {
                say_text(text.full_text);
                written = true;
            }
        }
        if (!written) {
            transcribe_stream_reset(session);
            transcribe_status status = transcribe_run(session, all, (int)count, &run);
            if (status == TRANSCRIBE_OK || status == TRANSCRIBE_ERR_OUTPUT_TRUNCATED) {
                say_text(transcribe_full_text(session));
            } else {
                say("error %s", transcribe_status_string(status));
            }
        }
    }
    transcribe_stream_reset(session);
    free(all);
}

static void *work(void *unused) {
    if (!load()) exit(1);
    for (;;) {
        pthread_mutex_lock(&lock);
        while (!first_take) pthread_cond_wait(&changed, &lock);
        Take *take = first_take;
        pthread_mutex_unlock(&lock);

        write_down(take);

        pthread_mutex_lock(&lock);
        first_take = take->next;
        pthread_mutex_unlock(&lock);
        free(take->samples);
        free(take);
    }
    return NULL;
}

// The microphone

static AudioQueueRef queue;

static void heard(void *unused, AudioQueueRef from, AudioQueueBufferRef buffer, const AudioTimeStamp *time,
                  UInt32 packets, const AudioStreamPacketDescription *descriptions) {
    const float *samples = buffer->mAudioData;
    size_t count = buffer->mAudioDataByteSize / sizeof(float);
    double sum = 0;
    for (size_t i = 0; i < count; i++) sum += samples[i] * samples[i];

    pthread_mutex_lock(&lock);
    Take *take = recording;
    if (take && take->count + count <= LONGEST) {
        if (take->count + count > take->room) {
            size_t room = (take->room + count) * 2;
            float *more = realloc(take->samples, room * sizeof(float));
            if (more) {
                take->samples = more;
                take->room = room;
            }
        }
        if (take->count + count <= take->room) {
            memcpy(take->samples + take->count, samples, count * sizeof(float));
            take->count += count;
            pthread_cond_signal(&changed);
        }
    }
    pthread_mutex_unlock(&lock);

    if (take && count > 0) {
        double decibels = 10.0 * log10(sum / count + 1e-12);
        say("level %.2f", fmin(fmax((decibels + 55.0) / 40.0, 0.0), 1.0));
        AudioQueueEnqueueBuffer(from, buffer, 0, NULL);
    }
}

static bool may_record(void) {
    AVAuthorizationStatus status = [AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeAudio];
    if (status == AVAuthorizationStatusAuthorized) return true;
    if (status == AVAuthorizationStatusNotDetermined) {
        [AVCaptureDevice requestAccessForMediaType:AVMediaTypeAudio completionHandler:^(BOOL granted) {}];
        say("error Allow the microphone, then try again");
    } else {
        say("error Allow Bloodline under Privacy & Security > Microphone");
    }
    return false;
}

static bool open_microphone(void) {
    AudioStreamBasicDescription format = {
        .mSampleRate = RATE,
        .mFormatID = kAudioFormatLinearPCM,
        .mFormatFlags = kAudioFormatFlagIsFloat | kAudioFormatFlagIsPacked,
        .mBytesPerPacket = sizeof(float),
        .mFramesPerPacket = 1,
        .mBytesPerFrame = sizeof(float),
        .mChannelsPerFrame = 1,
        .mBitsPerChannel = 32,
    };
    if (AudioQueueNewInput(&format, heard, NULL, NULL, NULL, 0, &queue) != noErr) return false;
    for (int i = 0; i < BUFFERS; i++) {
        AudioQueueBufferRef buffer;
        if (AudioQueueAllocateBuffer(queue, PIECE * sizeof(float), &buffer) != noErr) return false;
        AudioQueueEnqueueBuffer(queue, buffer, 0, NULL);
    }
    return AudioQueueStart(queue, NULL) == noErr;
}

static void close_microphone(void) {
    if (!queue) return;
    AudioQueueStop(queue, true);
    AudioQueueDispose(queue, true);
    queue = NULL;
}

static void start(void) {
    if (recording || !may_record()) return;
    Take *take = calloc(1, sizeof(Take));
    if (!take) return;
    pthread_mutex_lock(&lock);
    Take **end = &first_take;
    while (*end) end = &(*end)->next;
    *end = take;
    recording = take;
    pthread_cond_signal(&changed);
    pthread_mutex_unlock(&lock);
    if (!open_microphone()) {
        say("error Could not use the microphone");
        pthread_mutex_lock(&lock);
        recording = NULL;
        take->cancelled = take->done = true;
        pthread_cond_signal(&changed);
        pthread_mutex_unlock(&lock);
        close_microphone();
    }
}

static void stop(bool cancelled) {
    if (!recording) return;
    if (!cancelled) usleep(60000); // The end of the last word is still on its way.
    pthread_mutex_lock(&lock);
    Take *take = recording;
    recording = NULL;
    take->cancelled = cancelled;
    take->done = true;
    pthread_cond_signal(&changed);
    pthread_mutex_unlock(&lock);
    close_microphone();
}

static double now(void) { return (double)clock_gettime_nsec_np(CLOCK_UPTIME_RAW) / 1e9; }

int main(int argc, char **argv) {
    double idle = 300;
    for (int i = 1; i + 1 < argc; i += 2) {
        if (!strcmp(argv[i], "--model")) model_path = argv[i + 1];
        else if (!strcmp(argv[i], "--vad")) vad_path = argv[i + 1];
        else if (!strcmp(argv[i], "--language")) language = argv[i + 1];
        else if (!strcmp(argv[i], "--idle")) idle = atof(argv[i + 1]);
    }
    if (!model_path) {
        fprintf(stderr, "Usage: listen --model <file> [--vad <file>] [--language <code>] [--idle <seconds>]\n");
        return 2;
    }
    pthread_t worker;
    pthread_create(&worker, NULL, work, NULL);

    char input[256];
    size_t length = 0;
    double last = now();
    for (;;) {
        struct pollfd ready = {.fd = STDIN_FILENO, .events = POLLIN};
        if (poll(&ready, 1, 500) > 0) {
            ssize_t got = read(STDIN_FILENO, input + length, sizeof(input) - 1 - length);
            if (got <= 0) break;
            length += (size_t)got;
            input[length] = 0;
            char *line = input;
            for (char *end; (end = strchr(line, '\n')); line = end + 1) {
                *end = 0;
                @autoreleasepool {
                    if (!strcmp(line, "start")) start();
                    else if (!strcmp(line, "stop")) stop(false);
                    else if (!strcmp(line, "cancel")) stop(true);
                }
            }
            length = strlen(line);
            memmove(input, line, length);
            if (length == sizeof(input) - 1) length = 0;
        }
        pthread_mutex_lock(&lock);
        bool busy = first_take != NULL;
        pthread_mutex_unlock(&lock);
        if (busy) last = now();
        else if (idle > 0 && now() - last > idle) break;
    }
    close_microphone();
    // Not `exit`: the model thread may be in the middle of something, and macOS frees it all anyway.
    fflush(stdout);
    _exit(0);
}
