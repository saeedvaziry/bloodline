# Bloodline

A launcher for macOS, written in [Blood](https://github.com/anomalyco/blood). The core is a panel,
its shortcuts and a loader. Everything else is a plugin, including the apps list, the calculator and the
theme.

No store, no JavaScript, no browser engine. A plugin is a small Blood package that is compiled to
native code when you save it.

## Install

Needs an Apple silicon Mac with macOS 14 or newer.

Download the `.dmg` from the [latest release](https://github.com/saeedvaziry/bloodline/releases/latest), and drag Bloodline to Applications.
It looks for a new version once a day and asks before it installs one. "Check for Updates" does it right away.

Plugins of your own are compiled on your Mac, which needs [Blood](https://github.com/anomalyco/blood) 0.0.19 and the Xcode command line tools.

It has no Dock or menu bar icon. To start it with your Mac, add it in System Settings > General > Login Items.

## Use

| Keys | |
|---|---|
| `⌥Space` | Open or close the panel |
| `⌥⇧V` | Clipboard history |
| `↑` `↓` `Tab` `Enter` | Choose and run. `Page Up`, `Page Down`, `⌘↑` and `⌘↓` jump |
| `←` `→` | Move in a grid |
| `⌘D` | Open the menu next to the search field, such as the GIF site or the kind of emoji |
| `⌘1` to `⌘9` | Run that row. Hold `⌘` to see the numbers |
| `⌘K` | What you can do with the row: its own actions, such as Show in Finder, and its shortcut, alias and pin |
| `⌘P` | Pin the row to the top, or unpin it |
| `⌘,` | Settings |
| `Esc` | One step back: the page before, an empty search, closed |

### Shortcuts, aliases and pins

Any row can have them: a command, an app, even a text in the clipboard history. Select it, press `⌘K` and choose.

- **A shortcut** runs it from any app, with the panel closed. Press the keys to record them. If they are in use, the panel says by
  what, and pressing them again takes them over.
- **An alias** is a short name, such as `dm` for Toggle Dark Mode. Typing it puts the row at the top.
- **A pin** keeps a row at the top: of the opening page or, if you pin it in a list such as `cb `, of that list.

Settings (`⌘,`, or type `settings`) lists every command with its shortcut and alias. The first row is the shortcut that opens
Bloodline. For `⌘Space`, first turn it off for Spotlight in System Settings > Keyboard > Keyboard Shortcuts.

Plugins can have settings of their own, such as how long the clipboard history is kept. They are in the same list, and in the `⌘K` menu of
the plugin's rows.

All of it is in `~/.config/bloodline/settings.json`, which only you can read. It holds the full text of clipboard items with a pin,
shortcut or alias, so take care when you share it. After changing that by hand, run Reload Plugins.

| Plugin | What it does |
|---|---|
| `apps` | Finds and opens apps |
| `calc` | `12*(3+4)/5`, `200 * 15%`, `2^10`. Enter copies the result |
| `clipboard` | The texts and images you copied in the last 7 days, with a preview. Skips what password managers copy. `cb foo` searches it, `cb image` lists the images |
| `emoji` | `em party` finds 🎉. Enter types it into the app you were in |
| `gif` | `gif happy cat` searches GIPHY or KLIPY. Enter copies the GIF, ready to paste into a chat. WhatsApp Web makes a still picture of GIF files: for that, use `⌘K` > Copy for WhatsApp Web, or set "Enter Copies" |
| `system` | Lock, sleep, dark mode, empty the Trash, restart, shut down, log out |
| `web` | Opens links. Searches with `g`, `gh`, `yt`, `w` and `m`, or Google |
| `manage` | New Plugin, Open Plugins Folder, Reload Plugins, Reinstall Agent Kit, Check for Updates, Quit |
| `look` | The theme |

"Keep History" sets how long the clipboard history stays: until Bloodline quits, or 1 to 90 days. It holds up to 1000 items, 4 MB of text and
500 MB of images, and then the oldest go. What you pinned always stays. "Clear Clipboard History" deletes the rest. The history is in
`~/Library/Application Support/Bloodline/clipboard`. Only you can read it, but it is not encrypted. "Until Bloodline Quits" keeps texts off
the disk.

To type into other apps, Bloodline needs a permission. The first emoji you pick asks for it: turn on Bloodline in System Settings >
Privacy & Security > Accessibility. Without it, the emoji is copied.

GIPHY and KLIPY each want a key of your own, which is free. `gif ` shows the two steps: get a key on their site and copy it, then
pick "Use the key on the clipboard". The keys are in `~/Library/Application Support/Bloodline/gif/keys.json`, which only you can read.
What you search for goes to the site that you picked.

## Ask an AI for a plugin

Start your agent in `~/.config/bloodline` and say what you want:

```sh
cd ~/.config/bloodline && claude "a plugin that lists my open pull requests"
```

The app puts what an agent needs there, for Claude Code and for agents that read `AGENTS.md` and `.agents/skills`: a skill for
plugins, one for the Blood language, and an `AGENTS.md` that you can add to. "Open Plugins Folder" in the panel opens this folder.
"Reinstall Agent Kit" replaces all of it with fresh copies, your additions to `AGENTS.md` and `CLAUDE.md` included.
To have the plugin skill everywhere, link it once:

```sh
ln -s ~/.config/bloodline/.claude/skills/bloodline-plugin ~/.claude/skills/bloodline-plugin
```

## Write a plugin

Type `new plugin` and a name. That makes `~/.config/bloodline/plugins/<name>`, and opens the source:

```blood
namespace dice

layer Live: cast.Plugin needs { std.sys.Random } {
    fn info() -> cast.Info {
        cast.Info { name: "Dice", commands: [cast.Item { id: "roll", title: "Roll a Die", icon: "🎲" }] }
    }

    /// Runs when an item is picked.
    fn run(mut me: cast.Memory, id: str, mut out: cast.Reply) {
        let random = std.sys.Random.bytes(1) ?? [0]
        out.toast = "You rolled ${random[0] % 6 + 1}"
    }
}

@export("plugin")
pub fn plugin(state: u64, op: u32, input: [u8], mut out: [u8]) -> u64 {
    provide { std.sys.Host, Live } { cast.serve(state, op, input, mut out) }
}
```

Save it, and it is compiled and loaded in a second or two. If it does not compile, the last version
that did keeps running, and the panel has a row that shows the error. If it crashes, it is started again.

- **Everything a plugin can do** is in [`kit/plugin.blood`](kit/plugin.blood): rows for what is typed, actions for `⌘K`, keywords, global hotkeys, a
  timer, typing into other apps, previews, grids, dropdowns, settings, web requests, progress bars, themes, and lists inside lists. [`kit/mac.blood`](kit/mac.blood) opens things, runs shell
  commands and uses the clipboard. Beyond that, a plugin can call any macOS API.
- **Change a built-in plugin** by copying its folder from [`plugins/`](plugins) to
  `~/.config/bloodline/plugins`. Yours replaces it. Start with `look` for another theme.
- **`search` and `tick` hold up the panel** while they run, so keep them quick.
- **A plugin is native code with your permissions.** Read one before you add it.

`~/.config/bloodline` is a Blood workspace, so `blood check` and `blood test` work there. The app
replaces its `kit` folder and the skills when it starts.

## Build

Needs the Xcode command line tools and [mise](https://mise.jdx.dev), which gets the right versions of Blood and Sparkle.

```sh
./scripts/build.sh
open dist/Bloodline.app
```

Your own build does not update itself. [`docs/RELEASING.md`](docs/RELEASING.md) has the steps for a release.

## Layout

| Folder | |
|---|---|
| `app/` | The core. `list`, `keys`, `choices`, `parse`, `builder` and `plugins` do not depend on AppKit's views |
| `kit/` | What plugins are written against |
| `plugins/` | The plugins that come with the app |
| `examples/` | More plugins to learn from. They are not in the app, only their source is |
| `agents/` | What AI agents get. `build.sh` adds the source of all plugins, and Blood's own skill |

`blood test` runs the tests, and `blood check` and `blood lint` the rest.

## License

[MIT](LICENSE). The emoji names are Unicode's, under [its own license](licenses/Unicode.txt).
