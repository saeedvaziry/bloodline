#!/usr/bin/env bash
# Builds `listen`, the program of this plugin that turns speech into text, into the folder $1. $2 is a folder that stays
# from one build to the next. `scripts/build.sh` runs this for the app, and Bloodline does if the plugin is in the user's
# folder. It has transcribe.cpp in it, which takes cmake and a few minutes the first time. After that only our own source
# is compiled.
set -euo pipefail
OUT="$1"
SOURCE="$(cd "$(dirname "$0")" && pwd)"
command -v cmake >/dev/null || { echo "cmake is needed to build this: brew install cmake"; exit 1; }

REF="e5570b1e4584eacfb075d245366dc22a940e0f6e"
export MACOSX_DEPLOYMENT_TARGET=14.0
WORK="$2/$REF"

if [[ ! -f "$WORK/done" ]]; then
    rm -rf "$WORK"
    mkdir -p "$WORK/src"
    git -C "$WORK/src" init --quiet
    git -C "$WORK/src" fetch --quiet --depth 1 https://github.com/anomalyco/transcribe.cpp.git "$REF"
    git -C "$WORK/src" checkout --quiet FETCH_HEAD
    cmake -B "$WORK/out" -S "$WORK/src" \
        -DCMAKE_BUILD_TYPE=Release \
        -DCMAKE_OSX_ARCHITECTURES=arm64 \
        -DCMAKE_OSX_DEPLOYMENT_TARGET="$MACOSX_DEPLOYMENT_TARGET" \
        -DTRANSCRIBE_BUILD_SHARED=OFF \
        -DTRANSCRIBE_BUILD_TESTS=OFF \
        -DTRANSCRIBE_BUILD_EXAMPLES=OFF \
        -DTRANSCRIBE_BUILD_TOOLS=OFF \
        -DTRANSCRIBE_INSTALL=OFF \
        -DTRANSCRIBE_USE_OPENMP=OFF \
        -DGGML_OPENMP=OFF \
        -DGGML_NATIVE=OFF \
        -DTRANSCRIBE_METAL=ON \
        -DGGML_METAL=ON \
        -DGGML_METAL_EMBED_LIBRARY=ON
    cmake --build "$WORK/out" --target transcribe --config Release --parallel
    cp "$WORK/src/LICENSE" "$WORK/LICENSE"
    touch "$WORK/done"
fi

LIBRARIES=()
while IFS= read -r library; do
    LIBRARIES+=("-Wl,-force_load,$library")
done < <(find "$WORK/out" \( -name 'libtranscribe.a' -o -name 'libggml*.a' \) | sort)

xcrun --sdk macosx clang -arch arm64 -O2 -Wall -Werror -fobjc-arc -I "$WORK/src/include" \
    "$SOURCE/listen.m" "${LIBRARIES[@]}" -lc++ -lz \
    -framework Foundation -framework AVFoundation -framework AudioToolbox \
    -framework Metal -framework MetalKit -framework Accelerate \
    -Wl,-dead_strip -o "$OUT/listen"
strip -x "$OUT/listen"
cp "$WORK/LICENSE" "$OUT/transcribe.cpp.license"
