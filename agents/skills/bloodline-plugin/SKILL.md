---
name: bloodline-plugin
description: Make, change or fix a plugin for Bloodline, the macOS launcher written in Blood. Use when the user wants Bloodline (or "my launcher") to do something new, such as a search, a command, a hotkey, a push-to-talk key, a timer, a menu bar item or a whole menu bar app, an on-screen overlay, a lookup or a theme, and when a task touches `~/.config/bloodline`.
---

# Bloodline plugins

A plugin is a small Blood package in `~/.config/bloodline/plugins/<name>/`. Bloodline compiles it to native code when a file
is saved and loads it within seconds. It runs inside the app, without a sandbox: it can call any macOS API. It can also bring files and
programs of its own. The plugins that come with the app are made the same way, so yours can do all that they do.

Blood is new and changes often. Do not write it from memory: read the `blood` skill next to this one, and
`blood guide std`. Copy the patterns in [`examples/`](examples).

## Steps

1. Read the closest example below, and `~/.config/bloodline/kit/plugin.blood`. It is the whole API. The other files in `kit/` are helpers.
2. Write `<name>.blood`, then its tests, and `package.blood` last. Without `package.blood` the app ignores the folder, so it
   does not compile half a plugin.
3. In `~/.config/bloodline`, run these until all are clean:
   ```sh
   blood check plugins/<name> && blood test plugins/<name> && blood lint plugins/<name>
   ```
4. If Bloodline is running (`pgrep -x Bloodline`), it has compiled the plugin too. `~/Library/Caches/Bloodline/<name>.log`
   has the compiler's output, and a new `<name>-*.dylib` there means that it worked.
5. Tell the user what to type or press, and what you could not test.

Never edit `kit/` or the skills: the app overwrites them when it starts.

## The files

The folder, the package and the namespace have the same name: small letters, digits and `_`, starting with a letter. Keep every
`.blood` file directly in the folder, because changes in subfolders are not noticed, except in `files/` and `helper/`.

`package.blood`:

```blood
Package {
    name: "dice"
    deps: [Dep { name: "cast", source: .Path { path: "../../kit" }, allow_ffi: true }]
    ffi: Ffi { symbols: ["plugin"] }
}
```

`dice.blood`:

```blood
namespace dice

layer Dice: cast.Plugin needs { std.sys.Random } {
    fn info() -> cast.Info {
        cast.Info { name: "Dice", commands: [cast.Item { id: "roll", title: "Roll a Die", icon: "🎲" }] }
    }

    fn run(mut me: cast.Memory, id: str, mut out: cast.Reply) {
        let random = std.sys.Random.bytes(1) ?? [0]
        out.toast = "You rolled ${random[0] % 6 + 1}"
    }
}

@export("plugin")
pub fn plugin(state: u64, op: u32, input: [u8], mut out: [u8]) -> u64 {
    provide { std.sys.Host, cast.Mac, Dice } { cast.serve(state, op, input, mut out) }
}
```

The layer's `needs` lists the services it uses. `std.sys.Host` provides all of `std.sys` (`Fs`, `Env`, `Process`, `Clock`,
`Random`), and `cast.Mac` what `kit/mac.blood` needs.

## How the app calls a plugin

| Function | When | Good to know |
|---|---|---|
| `info` | Once, at load | The commands, keyword, dropdown, settings, hotkeys, theme and `every` cannot change later |
| `start` | Once, at load | Load data here |
| `search` | Every keystroke, and when the panel opens | Holds up the panel: stay under a few milliseconds |
| `run` | An item is picked, or a hotkey is pressed | Gets only the item's `id`, so put what it needs in the `id` |
| `preview` | An item with `preview: true` is selected | Once for each selection, so it may take some 20 ms |
| `actions` | `⌘K` is pressed on an item, and on each key in that menu | Quick, like `search` |
| `act` | One of those actions is picked | Gets the `id` of the item and of the action |
| `fetched` | Something from `out.fetch` arrived, or did not | Changes nothing on the screen unless `out` says so, like `tick` |
| `draw` | A canvas is open, up to 60 times a second | Stay under 5 milliseconds |
| `input` | A key or the mouse is used on that canvas | The canvas is drawn again after it |
| `tick` | Every `Info.every` seconds, also when the panel is closed | At most twice a second, unless `out.again` asks for more. Holds up the panel too |
| `holds` | A few times a second | Which keys count while held. Quick. Push nothing while there is no use for them |
| `held` | A key of `holds` goes down or up, in any app | `.Down`, then `.Up` or `.Cancel` |
| `heard` | A program of `out.start` wrote a line, or ended | Quick, because there may be many lines a second |
| `bar` | A few times a second, and after each answer of the plugin | What it has in the menu bar now. Quick |
| `shown` | A popup below the menu bar opens | Gets its `NSView`, for views of AppKit |

**Commands**
- Rows that are always there go in `Info.commands`, not in `search`. The app finds them by title and lists them in its settings, where
  the user can give each one a shortcut and an alias.
- To show something new in one, such as a progress bar, `offer` a row with the same `id` in `search`. It replaces the command.

**Rows from `search`**
- `out.offer(query, item)` adds the item if its title matches, and scores it. `out.items.push(item)` always adds it.
- `query` is empty when the panel opens, and `offer` then adds everything. Return early unless the row belongs on the
  opening screen.
- `offer` scores: 1000 for the exact title, 800 to 900 for its start, 700 to 800 for the start of another word, 600 to 700 for
  initials, less for the rest. It adds this to the item's own `score`. Items with `learn` gain up to 300.
- A direct answer to the query, like a sum, uses a `score` of 2000 or more, and a fallback one below 0.
- For an order of your own, such as biggest first, do not use `offer`, because it adds the points of the match. Filter with
  `title.lower().contains(…)`, set `score` yourself and `push`.
- Add at most about 100 rows. Every one is copied on each keystroke.
- `progress: .Some(0.4)` draws a bar at the right of the row, 40% full. See "Work in steps" below.
- `motion` animates the icon. `.Loader` shows a turning wheel in its place, `.Spin` turns the icon, such as `arrow.triangle.2.circlepath`, and
  `.Pulse` fades it out and in. See "A loader" below.
- `accessory: .Some(cast.Accessory { motion: .Loader })` shows a loader at the right of the row, and
  `cast.Accessory { icon: "hourglass", motion: .Pulse }` another small symbol or emoji, which may also stand still.
- `icon` is an SF Symbol name, an emoji, the full path of a file or the `https://` address of a picture. A picture file is shown small, of
  others the icon. A symbol that does not exist shows nothing. The app loads pictures from the web when their row is on the screen, and
  GIFs move. Use small ones, about 200 pixels wide.

**A grid**
- `out.columns = 4` in `search` shows the rows as a grid, with only their `icon`: large, and filling the cell if it is a picture. The title of
  the selected one is at the bottom, so still give each a good one. 8 columns suit emoji and symbols, 4 suit pictures.
- It works for the plugin's keyword, and for `out.items` after `run`. In the list for every query, rows stay rows.
- Use it when people choose by looking. Leave `columns` at 0 when they have to read, such as for messages and errors.

**A canvas**
- `out.canvas = "game"` from `run` opens a page that the plugin draws itself, instead of rows: a game, a chart, a clock, a color picker.
  `draw` fills it, and `input` gets the keys and the mouse. See "A page of your own" below.
- Use it for what rows and grids cannot show. A list on a canvas has no search, pins or shortcuts.

**A dropdown**
- `dropdown` in `info` puts a menu next to the search field while the keyword is typed, for one choice that changes the whole list: a site, a
  category. The user opens it with `⌘D`, and the app saves the choice.
- `me.dropdown` has the `id` of the picked one, the first if there was no choice yet. After a change the app calls `search` again.

**Settings**
- `settings` in `info` is for a choice that people make once: how long to keep something, what Enter does. The app shows it in its settings
  and in the `⌘K` menu, and saves what is picked. Do not make a settings page or file of your own.
- `me.setting("keep")` has the `id` of the choice. Read it each time you need it, because it can change at any moment.
- It is empty if the app cannot read the user's choices. Then delete nothing.
- Choose a `normal` that suits most people, and add a setting only if people really differ. For what changes from search to search, use a
  dropdown.

**Previews**
- `preview: true` on an item adds a pane next to the list. The app calls `preview` with the `id` of the selected one, and shows
  `out.text` or the picture file `out.image`, with `out.details` under it. See "A preview" below.
- Any such row makes the list narrow and hides the subtitles. So use it in the list of a keyword, not in rows for every query.

**Actions**
- `⌘K` on a row opens a menu with Run, shortcut, alias and pin. `actions` adds what else can be done with the item, and `act` does it:
  Copy, Delete, Show in Finder. Enter stays the one thing that people want most.
- `out` in `act` works as in `run`. After a change to the list, set `out.then = .Search`.

**Pins**
- The user can pin any row with `⌘P`. There is nothing to do for it: the app puts pinned rows first, saves them, and shows them even
  if `search` no longer offers them. For that the `id` has to hold all that `run` and `preview` need.
- `me.is_pinned(id)` tells whether an item has a pin, a shortcut or an alias. Ask it before you delete what belongs to an item, as `clipboard.blood` does with its
  files. It is also true when the app cannot tell.

**Keywords**
- With `keyword: "todo"`, a query that starts with `todo ` goes only to this plugin, with the `todo ` still in it and not
  trimmed: `"todo "`, `"todo milk"`. Any other
  query goes to every plugin, so return early from those, and add a command whose `run` sets `out.query = .Some("todo ")`.
- Give that command `inside: "todo "` too, so that Tab goes into the list. It works for any item that has more items inside, such as a
  folder: `inside` is the query that lists them. On items without it, Tab goes to the next row.
- Use one when the plugin has a list of its own or takes free text.

**After `run` and `act`**
- The panel hides. Set `out.then` for something else: `.Stay`, `.Search` (stay and refresh the rows), `.Toggle`, `.Reload`, `.Update` (look for a new version of Bloodline), `.Quit`.
- `out.query` changes the search text, and `out.items` replaces the rows, for a menu or an "are you sure". Either one keeps the
  panel open, and `out.then` is ignored.
- Both open a page, and Esc goes back one page at a time: from the rows of `out.items` to the list, and from there to what was typed before.
  There is nothing to do for it, so add no "Back" row. Rows with the same `id`s as the ones shown, and rows from `tick`, update the page
  that is open. A query with the keyword of the list that is open, or that the user came from, goes to that list.
- If the user closes the panel with the shortcut or a click elsewhere, and soon opens it again, it is on the same page, and `search` runs
  again. After something that closes the panel itself, such as `.Hide` or `out.paste`, it starts with an empty search.
- `out.insert = "…"` closes the panel and types the text into the app in front, where the cursor is. The clipboard stays as it is. From
  `tick`, `fetched`, `held` and `heard`, while the panel is open, it goes into the search field instead (on a canvas it is
  copied): nobody picked a row. Keep it
  short, such as an emoji or an address. The user has to allow it once under Accessibility, and until then the app copies the text and says
  so. Do not type with `cast.shell` and `osascript`.
- `out.paste = true` closes the panel and pastes what is on the clipboard into the app in front. Put it there first with `cast.copy`,
  `cast.copy_image` or `cast.copy_file`. Use it for pictures, files and long texts. It needs the same permission, and without it the app
  says that it is only copied, so set no `out.toast` for that.
- `out.toast` is a short message. It works with all of these.

**After `tick`**
- Nothing changes unless `out` says so. Set `out.then = .Search` when there is something new to show.
- `out.again = 0.03` asks for one more `tick` that many seconds later, also from `run`, and also if `every` is 0.

**Hotkeys**
- The user can give any row a shortcut or an alias (`⌘K` on the row). So add a hotkey only if the user asks for one, and tell them
  about `⌘K` otherwise. This works because `run` gets only the `id`: keep the `id` of a row the same from day to day.
- `cast.Hotkey { keys: "alt+shift+v", id: "open" }` calls `run` with that `id`, in any app. Modifiers are `cmd`, `shift`, `alt` and
  `ctrl`, and at least one is needed. Keys are named as on a US keyboard: `space`, `return`, `tab`, `delete`, letters, digits.
- Give it the `id` of a command, so that the settings can show it. The user can change the keys there.
- One that another app has taken does nothing, without an error. `alt+space` opens Bloodline.

**Held keys** (push-to-talk)
- `holds` pushes `cast.Hold { keys: "fn", id: "talk" }`. Keys are `fn`, `alt`, `leftalt`, `rightalt`, `rightcmd` and `rightctrl`. For
  keys with a name or with modifiers, use a hotkey.
- `held` gets `.Down`, then `.Up`. It gets `.Cancel` instead if another key was pressed with it: the user meant a shortcut, so throw away
  what you started.
- The user has to allow Bloodline under Accessibility. The app asks as soon as `holds` pushes something, so push only once the plugin is
  set up, and let a setting turn it off.
- A double tap or a long press is yours to work out, with `std.sys.Clock`. `talk.blood` does.

**Programs that keep running**
- `out.start.push(cast.Program { id: "tail", path: "/usr/bin/tail", arguments: ["-F", file] })` starts one, `out.send` writes a line to it,
  `out.stop` ends it. Each line that it writes comes to `heard`. So does `.Ended`, also if it could not start, but not after `stop`.
- They work from `run`, `act`, `tick`, `fetched`, `input`, `held` and `heard`, not from `search`. Starting one that runs already does
  nothing, so start and send together whenever you need it.
- Use it for work that goes on, or that would hold up the app. For a command that ends by itself, `cast.shell` is enough.
- It is stopped when the plugin is reloaded and when Bloodline quits, and its input ends. It should quit then.

**Files and programs of its own**
- What is in the plugin's `files/` folder, such as sounds or pictures, is in `me.folder` when it runs: `"${me.folder}/done.wav"`.
- `helper/build.sh` builds programs, in any language: what needs a C or Swift library, or must not hold up the app. Bloodline runs it
  with `bash` each time it builds the plugin. `$1` is the folder to put the programs in, which becomes `me.folder`. `$2` is a folder that
  stays from one build to the next, for downloads and what takes long to compile. Its output is in the plugin's log, and if it fails, so
  does the plugin.
  ```sh
  set -e
  xcrun clang -O2 "$(dirname "$0")/tick.c" -o "$1/tick"
  ```
- Start one with `cast.Program { id: "tick", path: "${me.folder}/tick" }`, as above.
- The Mac has the Xcode command line tools: `xcrun clang` and `xcrun swiftc`. For anything else, such as `cmake`, check in the script and
  say how to get it.
- A program runs as a part of Bloodline, so macOS asks the user to give Bloodline what it needs, such as the microphone.
- `me.folder` is made again with each build, so write nothing there: `cast.data_folder` is for that. It is empty in tests.

**The overlay**
- `out.overlay = .Show { id: "o", width: 140.0, height: 32.0 }` shows a small canvas at the bottom of the screen, on top of every app,
  without taking the keyboard. `draw` fills it, on glass. `.Hide` takes it away. There is one for each plugin.
- Each `.Show` draws it again. With `out.moves` in `draw` it moves by itself.
- Esc comes to `input` as `.KeyDown("escape")`, if Bloodline is allowed under Accessibility. It takes no clicks.

**The menu bar**
- `bar` pushes `cast.BarItem { id: "tea", icon: "timer", title: "4:59" }` for as long as it should be there. To change or remove it, push
  something else the next time. With `width: 40.0`, `draw` fills it instead, with the `id` of the item: a chart, two lines, an animation.
- A click calls `run` with its `id`, and a right click shows its `actions` as a menu, which end in `act`. Give a command the same `id`, and
  its shortcut does the same as a click.
- `run` can answer with anything. `out.popup = .Menu("tea")` shows those `actions` as a menu, for a plain menu bar app.
  `out.popup = .Open { id: "main", under: "tea", width: 300.0, height: 200.0 }` opens a canvas below the item, for `draw` and `input`.
  The same `id` again changes its size, another one is another page, and `.Close` closes it. So do Esc and a click elsewhere.
- See "A menu bar app" below for which one to choose.

**Memory**
- A plugin remembers only `me.items` (rows), `me.vars` (text by name) and what it gave to `me.keep(name, value)`, which takes any type with
  `@derive(bind.Pack)`. `me.kept<Game>(name)` gets it back. All of it is gone after a reload, a crash or a save of the source. Keep what
  matters in a file.

**Replacing one of ours**
- A plugin with the same name as one that comes with the app, or that the user installed with "Get Plugins", replaces it. Start from its
  source in `examples/`, and delete the folder to go back. For `dictation`, `examples/dictation-helper/` is its `helper/`, and its `files/`
  are where it is installed, as below.
- `look` holds the theme.

**Compiled plugins**
- `cast.installed_folder()` has plugins that need no source and no Blood: `<name>/<version>/plugin.dylib`, and `files/` next to it, which
  becomes `me.folder`. Bloodline loads one within a second after its folder is there, and drops it when the folder is gone. So a plugin
  can install others. `store.blood` does, with a program that downloads, checks and unpacks.
- To make one, take the newest `~/Library/Caches/Bloodline/<name>-*.dylib`, and the folder of the same name in `files/` there. Move the
  complete `<version>` folder in place at once, and use another version name for each build.
- It works only with the `ABI` that it was built for. One that does not load is ignored.

## Examples

| Read | For |
|---|---|
| [`system.blood`](examples/system.blood) | A list of commands, and a second Enter before something that cannot be undone |
| [`coffee.blood`](examples/coffee.blood) | A command that turns something on and off, a program of macOS that runs meanwhile, and an icon in the menu bar that shows it |
| [`web.blood`](examples/web.blood) | Opening links, and answers that depend on the query |
| [`todo.blood`](examples/todo.blood) | Data in a JSON file, and an action |
| [`define.blood`](examples/define.blood) | A web request with a loader, and reading JSON |
| [`timer.blood`](examples/timer.blood) | `tick`, time, rows that change while the panel is open, an icon that pulses at the right, and text with a menu in the menu bar |
| [`clipboard.blood`](examples/clipboard.blood) | A keyword, a hotkey, previews, pins, pictures, pasting into the app in front and watching something in the background |
| [`history.blood`](examples/history.blood) | The other half of it: a setting, and keeping a list on disk for some days |
| [`emoji.blood`](examples/emoji.blood) | A long fixed list with a search of its own, in a grid, a dropdown, and typing into the app in front. The list is in `names.blood`: 90 KB, do not read all of it |
| [`gif.blood`](examples/gif.blood) | A grid of pictures from the web, a dropdown, a key that the user has to get, and problems with a request |
| [`apps.blood`](examples/apps.blood) | Listing files, with their icons |
| [`sketch.blood`](examples/sketch.blood) | A canvas that stands still, the mouse, and keeping a value between calls |
| [`dictation.blood`](examples/dictation.blood) | A key that is held, a program that keeps running, the overlay, and large downloads. `talk.blood` has what the key means and how the overlay looks, `models.blood` the downloads, and `dictation-helper/` the program with its `build.sh` |
| [`load.blood`](examples/load.blood) | A drawn item in the menu bar, and a chart below it with the mouse and scrolling |
| [`scratch.blood`](examples/scratch.blood) | A view of AppKit in a popup of the menu bar: a text that can be edited |
| [`party.blood`](examples/party.blood) | A game on a canvas that moves, with a file for the best results. `game.blood` has its rules, `paint.blood` how it looks, and `run.blood`, `rain.blood`, `ice.blood` and `maps.blood` the levels |
| [`look.blood`](examples/look.blood) | The theme |
| [`manage.blood`](examples/manage.blood) | Writing files, a progress bar with an icon that spins, and controlling the app. `store.blood` installs other plugins, and `login.blood` turns on something that macOS remembers, with a service that tests replace |

`*_tests.blood` next to them shows how to test each kind.

## Recipes

**Open, run, copy** (`kit/mac.blood`): `cast.open(path_or_url)`, `cast.shell(command)`, `cast.copy(text)`, `cast.clipboard()`,
`cast.copy_image(png_path)`, `cast.clipboard_image()`, `cast.copy_file(path)` (pastes as a file, and a GIF keeps moving). `cast.write_private(path, bytes)` (`kit/files.blood`) saves a file that only the user can read.
`shell` does not wait and gives no output. AppleScript works through it: `osascript -e …`.

**The output of a quick command.** This waits, so use it in `run`, or in `search` only if it takes milliseconds:

```blood
fn output(program: str, arguments: Vec<str>) -> Option<str> needs { std.sys.Process } {
    let command = std.sys.command(program)
    for argument in arguments { std.sys.arg(mut command, argument) }
    std.sys.timeout(mut command, 2_000_000_000) // Nanoseconds.
    let done = std.sys.Process.run_status(command) ?? return .None
    if done.status == .Code(0) { .Some(done.stdout.trim().clone()) } else { .None }
}
```

The app does not have the `PATH` of a terminal. Use full paths, such as `/opt/homebrew/bin/gh`.

**A list that takes 10 to 50 ms to get**, such as the output of `ps`: keep it in `me.items` with the time from
`std.sys.Clock.now()` (nanoseconds) in `me.vars`, and get it again in `search` only when it is older than a few seconds.

**Something from the web.** Ask for it with `out.fetch`, and `fetched` gets the answer. The panel does not wait, and shows "Loading…":

```blood
fn search(mut me: cast.Memory, query: str, mut out: cast.Reply) {
    if !query.starts_with("dice ") { return }
    let word = query[5..].trim()
    if (me.vars.lookup("shown") ?? "") == word {
        out.items = me.items.clone()
        return
    }
    let url = "https://example.com/search?q="
    std.enc.push_percent(mut url, word, .Component)
    out.fetch.push(cast.Fetch { id: word.clone(), url })
}

fn fetched(mut me: cast.Memory, id: str, got: cast.Fetched, mut out: cast.Reply) {
    me.items = [cast.Item { id: "answer", title: got.text() ?? "No answer (${got.status})" }]
    me.vars.insert("shown", id.clone()) // Also after a failure, or it asks again and again.
    out.then = .Search
}
```

- Only `https://`, and only GET. For anything else, use `curl` as under "Slow work".
- A fetch from `search` starts when the user stops typing, and only the last search counts. Ask in `search` every time until you have it: the
  app does not fetch the same `id` twice at once. From `run`, `act`, `tick` and `fetched` it starts at once.
- Answers can come late and in any order. Compare `id` with what is wanted now, as `gif.blood` does.
- `got.status` is 0 if there was no connection. `got.text()` is `.None` unless the status is 200. It reads a file, so add `std.sys.Fs` to the layer's `needs`. The file `got.file` is gone when
  `fetched` returns, so copy it if you need it.
- What is typed goes to that site. So fetch only for a keyword, never for every query, and tell the user.

**Other slow work** (big folders, slow commands): never wait for it. `run` starts it with `cast.shell` into a file, and `tick` reads the
file when it is there.

**Work in steps, with a progress bar.** Anything the user waits for shows one. `run` sets the work up, each `tick` does a
little, and `search` shows how far it is:

```blood
fn run(mut me: cast.Memory, id: str, mut out: cast.Reply) {
    me.vars.insert("done", "0")
    out.query = .Some("dice ") // Back to the rows, one of which now has a bar.
    out.again = 0.03
}

fn tick(mut me: cast.Memory, mut out: cast.Reply) {
    let done = std.num.parse_u64(me.vars.lookup("done") ?? "") ?? return
    // Do one small step here, a few milliseconds at most.
    if done + 1 < 100 {
        me.vars.insert("done", "${done + 1}")
        out.again = 0.03
    } else {
        me.vars.remove("done")
        out.toast = "Finished"
    }
    out.then = .Search
}
```

In `search`, set `progress: .Some(done.to_f64() / 100.0)` on the row, and keep its `id` the same so that it stays selected.
`manage.blood` installs files this way. For a download, `tick` can compare the size of the file so far with the whole.

**A loader**, for work that takes an unknown time. If you know how far it is, use `progress`:

```blood
let row = cast.Item { id: "sync", title: "Sync Notes", icon: "note.text" }
if me.vars.contains("syncing") { row.motion = .Loader } // In place of the icon, which comes back by itself.
out.items.push(row)
```

- The app moves it. Do not ask for `out.again` or a short `every` for that.
- It goes on until `search` gives the row without it. So when the work ends or fails, forget it in `me` and set `out.then = .Search`.
- Use `.Loader` in place of the icon when the row is about the work, and an `accessory` when the icon should stay.
- Move only what is going on now, and few rows at once. In a grid there is no `accessory`, and pictures do not spin or pulse.
- `define.blood` shows one until the answer from the web is here.

**Actions in the `⌘K` menu**, here for the one `id` "roll":

```blood
fn actions(mut me: cast.Memory, id: str, mut out: Vec<cast.Action>) {
    out.push(cast.Action { id: "copy", title: "Copy a Roll", icon: "doc.on.doc" })
}

fn act(mut me: cast.Memory, id: str, action: str, mut out: cast.Reply) {
    out.toast = "Did $action with $id"
}
```

**A page of your own.** `run` opens a canvas, `draw` fills it from the back to the front, and `input` changes what is on it:

```blood
@derive(bind.Pack)
pub struct Ball { x: f64 = 40.0, speed: f64 = 120.0 }

fn run(mut me: cast.Memory, id: str, mut out: cast.Reply) { out.canvas = "ball" }

fn draw(mut me: cast.Memory, id: str, mut out: cast.Canvas) {
    let ball = me.kept<Ball>("ball") ?? Ball {}
    ball.x += ball.speed * std.num.min(out.passed, 0.05)
    if ball.x > out.width { ball.x = 0.0 }
    out.oval(cast.Area { x: ball.x, y: out.height / 2.0, width: 30.0, height: 30.0 }, "#E5484D")
    out.text("Space makes it faster", cast.Spot { x: out.width / 2.0, y: 20.0 }, 15.0, .Center, "")
    out.moves = true
    me.keep("ball", ball)
}

fn input(mut me: cast.Memory, id: str, event: cast.Input, mut out: cast.Reply) {
    let ball = me.kept<Ball>("ball") ?? Ball {}
    if event is .KeyDown(key) && key == "space" { ball.speed += 60.0 }
    me.keep("ball", ball)
}
```

- `kit/canvas.blood` has the shapes: `rect`, `oval`, `polygon`, `line`, `text` and `icon`, which is an SF Symbol, an emoji or a picture file. Points count
  from the top left. Use `out.width` and `out.height`, because the size depends on the theme.
- Colors are `"#RRGGBB"` or `"#RRGGBBAA"`. An empty one is the color of text. The panel shows through where nothing is drawn, so use it for
  text there, or fill the whole canvas first.
- `out.moves = true` draws again at once. Leave it out when nothing moves. The canvas is still drawn again after an input, and after
  `out.then = .Search` from `tick`.
- Move things by `out.passed`, the seconds since the last `draw`, never by a fixed step. Limit it as above, because it can be long after a
  time without `moves`.
- `.MouseMove` comes while the mouse is over the canvas, and once with a place outside when it leaves. `.Scroll` is in points. End a `match` on
  the event with `_ => {}`, because there may be more kinds later.
- Keys are named as in a hotkey: `"left"`, `"space"`, `"a"`. A held key comes once, so remember it from `.KeyDown` to `.KeyUp`. Esc always goes
  back, and `⌘` and the other modifiers do not come. Say on the canvas what the keys do.
- The canvas closes when the panel does, without a word to the plugin, and a held key then never goes up. If the panel opens again soon, the
  canvas is back without a `run`. Either way `out.passed` is 0.0 in the first `draw`. So forget held keys there, and let a game wait until
  the player is ready.
- From `input`, `out` works as in `tick`: `out.then = .Hide` closes the panel, `out.query = .Some("")` goes to the rows.
- For anything else, such as a gradient, call AppKit in `draw`. It draws on the canvas too, under the shapes.
- Test `draw` with `cast.Canvas { width: 680.0, height: 436.0, passed: 0.016 }` and look at `out.shapes`. Keep the rules of a game in functions
  that do not draw, and test those.

**A menu bar app.** Take the first of these that can do it:

| What it shows | How |
|---|---|
| Text or an icon, with a menu | `bar`, `actions`, and `out.popup = .Menu(…)` from `run`. See `timer.blood` |
| Something drawn, such as a chart | `width` on the item, and `out.popup = .Open { … }`. See `load.blood` |
| Text fields, a web page, any view of AppKit | The same popup, and `shown` adds the view to it. See `scratch.blood` |
| A whole app, such as one in SwiftUI | A program of its own, which puts its own item in the menu bar. See below |

A program can be any app in any language, also a finished one with its own windows, packages and threads. `helper/build.sh` builds it, and
`tick` keeps it running:

```blood
fn info() -> cast.Info { cast.Info { name: "Cups", every: 1.0 } }

/// Starts it when the plugin is loaded, and again if it quits. Does nothing while it runs.
fn tick(mut me: cast.Memory, mut out: cast.Reply) { out.start.push(cast.Program { id: "app", path: "${me.folder}/cups" }) }
```

```sh
set -e
xcrun swiftc -O -parse-as-library "$(dirname "$0")/main.swift" -o "$1/cups"
```

```swift
import SwiftUI

@main struct Cups: App {
    @State private var cups = 0
    init() {
        // Bloodline is gone, so nobody writes to us any more.
        FileHandle.standardInput.readabilityHandler = { if $0.availableData.isEmpty { exit(0) } }
    }
    var body: some Scene {
        MenuBarExtra("Cups", systemImage: "cup.and.saucer") { Button("One More") { cups += 1 }.padding() }
            .menuBarExtraStyle(.window)
    }
}
```

- The line about `standardInput` is needed in every such program, or it stays when Bloodline quits.
- For an app that is a package or needs a bundle, have `helper/build.sh` build in `$2`, copy `My.app` to `$1`, and start
  `"${me.folder}/My.app/Contents/MacOS/My"`. The plugin's folder is copied before it is built, so its source has to be in there too, or in a
  place that the script gets it from.
- Give the plugin commands as well: `run` tells the program what to do with `out.send`, and its lines come to `heard`.
- For a view of your own in a popup, it is yours: make it once, keep a reference to it (`objc_retain`), and store its address with
  `me.keep`. The controls in it do not call the plugin, so look at them in `tick`.

**A setting.** This goes in `Info`, and `me.setting("sides")` is then `"6"` or `"20"`:

```blood
settings: [
    cast.Setting {
        id: "sides",
        title: "Sides",
        choices: [cast.DropdownItem { id: "6", title: "6 Sides" }, cast.DropdownItem { id: "20", title: "20 Sides" }],
    }
],
```

**A search by more than the title.** `cast.score_words(query, title, "other words in small letters")` finds "Party popper" for `tada`. The
words can be typed in any order. `.None` is no match, and otherwise it is the item's `score`.

**Files, times and sizes.** `cast.data_folder("<name>")` is where a plugin keeps its files. `cast.seconds()` is the time now,
`cast.ago(seconds)` gives "2 min ago", and `cast.file_size(bytes)` "269 KB". `cast.first_bytes(path, count)` reads only the start of a
file: do not load a large one for its first line or the size of its picture.

**A preview.** `search` sets `preview: true` on its items, and this fills the pane:

```blood
fn preview(mut me: cast.Memory, id: str, mut out: cast.Preview) {
    out.text = "All about $id"
    out.details.push(cast.Detail { label: "Length", value: "${id.len()}" })
}
```

**A macOS API that the kit does not have.** Declare it, and add each selector, class and C function to `symbols` in `package.blood`:

```blood
pub extern service Front {
    @objc("frontmostApplication") fn front_app(workspace: cast.Id) -> Option<cast.Id>;
    @objc("localizedName") fn name(app: cast.Id) -> Option<cast.Id>;
}
```

```blood
ffi: Ffi { symbols: ["plugin", "frontmostApplication", "localizedName"] }
```

Then add `Front` to the layer's `needs` and to `provide`. Plugins run on the main thread, so AppKit is safe to use. More in
`blood guide ffi`.

**Another Blood package**, such as `regex`: run `blood pkg add regex` in the plugin's folder.

## Tests

Call the plugin the way the app does. `std.sys.MemFs` keeps files in memory, so a test never touches the user's:

```blood
namespace dice

test "rolls" {
    provide { std.sys.Host, Dice } {
        let me = cast.Memory {}
        let rolled = cast.Reply {}
        cast.Plugin.run(mut me, cast.Plugin.info().commands[0].id, mut rolled)
        assert rolled.toast.starts_with("You rolled ")
    }
}
```

Put the reading of a command's output in a function of its own that takes text, and test that with a sample, as
`define_tests.blood` does.

Tests must not change the user's Mac: no `cast.shell`, `cast.open` or `cast.copy` with a real effect.

## Compiler errors you are likely to meet

| Error | Fix |
|---|---|
| `convention_mismatch … by move, but this argument is view` | Store a copy: `me.vars.insert(KEY.clone(), text.clone())` |
| `view_escapes: borrowed view` | `.clone()` the part of a text before you split or return it |
| `expected braced item body` at `needs` | `needs { … }` comes before `fails { … }` |
| `unhandled_failure` | `?? fallback`, or `try { … } catch { … }` |
| `duplicate_definition` in a test | A test cannot have the name of a function |

## Rules

- **Quote.** Anything typed, copied or downloaded goes through `cast.quote(text)` before it is in a `cast.shell` command, and
  through `std.enc.push_percent(mut url, text, .Component)` before it is in a link.
- **Confirm.** Deleting, sending, buying and quitting take a second Enter, as in `system.blood`, unless the user
  asked for one.
- **Keep secrets out.** No keys or passwords in the source, in an `id` with `learn` (it is saved to disk) or in a toast. Read them
  from the Keychain: `/usr/bin/security find-generic-password -s <service> -w`. A free key that the user pastes in can also be in a file saved
  with `cast.write_private`, as in `gif.blood`.
- **Never lose data.** If a file exists but cannot be read, say so and do not save over it. Save with `std.sys.Fs.write_atomic`.
- **Say what failed.** A short toast, such as "Could not save the task".
