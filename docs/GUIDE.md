# Bloodline guide

## Install

Needs an Apple silicon Mac with macOS 14 or newer.

Download the `.dmg` from the [latest release](https://github.com/saeedvaziry/bloodline/releases/latest), and drag Bloodline to Applications.
It looks for a new version once a day and asks before it installs one. "Check for Updates" does it right away.

Plugins of your own are compiled on your Mac, which needs [Blood](https://github.com/anomalyco/blood) 0.0.19 and the Xcode command line tools.

It has no Dock icon, and in the menu bar is only what plugins put there. To start it when you log in, type `login`
and pick "Start at Login". It then starts without opening the panel. The same again turns it off.

## Use

| Keys | |
|---|---|
| `⌥Space` | Open or close the panel |
| `⌥⇧V` | Clipboard history |
| `↑` `↓` `Enter` | Choose and run. `Page Up`, `Page Down`, `⌘↑` and `⌘↓` jump |
| `Tab` | Go into the row, if it has a list of its own, such as Clipboard History. If not, to the next row |
| `←` `→` | Move in a grid |
| `⌘D` | Open the menu next to the search field, such as the GIF site or the kind of emoji |
| `⌘1` to `⌘9` | Run that row. Hold `⌘` to see the numbers |
| `⌘K` | What you can do with the row: its own actions, such as Show in Finder, and its shortcut, alias and pin |
| `⌘P` | Pin the row to the top, or unpin it |
| `⌘,` | Settings |
| `Esc` | One step back: the page before, an empty search, closed |

If you close the panel in the middle of something, with the shortcut or a click elsewhere, and soon open it again, you are where you were.
What you had typed in the search is selected, so you can also just type something new. After you ran something, it starts empty.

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

### Plugins

These come with the app:

| Plugin | What it does |
|---|---|
| `apps` | Finds and opens apps |
| `calc` | `12*(3+4)/5`, `200 * 15%`, `2^10`. Enter copies the result |
| `clipboard` | The texts and images you copied in the last 7 days, with a preview. Enter pastes one into the app you were in, and leaves it on the clipboard. Skips what password managers copy. `cb foo` searches it, `cb image` lists the images |
| `system` | Lock, sleep, dark mode, empty the Trash, restart, shut down, log out |
| `coffee` | "Toggle Coffee" keeps the Mac and its screen awake, until you turn it off or Bloodline quits. A cup in the menu bar shows that it is on, and a click on it turns it off. Closing the lid still lets a laptop sleep. `caffeinate` and `awake` find it too |
| `web` | Opens links. Searches with `g`, `gh`, `yt`, `w` and `m`, or Google |
| `manage` | Get Plugins, New Plugin, Open Plugins Folder, Reload Plugins, Reinstall Agent Kit, Check for Updates, Start at Login, About Bloodline, Quit. Typing `version` finds About too, which shows the version that runs |
| `look` | The theme |

"Get Plugins", or `plugins `, has more. Enter installs one, and Enter on one that is installed removes it. They need nothing else on your
Mac, and get their updates with the app. What a plugin saved stays when you remove it.

| Plugin | What it does |
|---|---|
| `dictation` | Talk, and the words are typed where the cursor is. Off until you download a speech model. See below |
| `emoji` | `em party` finds 🎉. Enter types it into the app you were in |
| `gif` | `gif happy cat` searches GIPHY or KLIPY. Enter copies the GIF, ready to paste into a chat. WhatsApp Web makes a still picture of GIF files: for that, use `⌘K` > Copy for WhatsApp Web, or set "Enter Copies" |
| `party` | Drip Party, a small game with 5 levels. The arrow keys run, Space jumps |

They were a part of the app before 0.6.0. If you used one, it is installed by itself after that update.

### Dictation

Install it, then type `dictation` and download a speech model, about 730 MB. None comes with it. The words are written down on your Mac, and
nothing is sent anywhere.

It has no key at first. In the `⌘K` menu of its rows, or in Settings, "Hold to Talk" picks one, such as `Fn`. "Start or Stop
Dictation" works without one, and can have a shortcut as any command can.

- **Hold the key** and talk. Let go, and the text is typed into the app you are in, or into Bloodline's search field if that
  is open. The clipboard stays as it is.
- **Tap it twice** to keep recording without holding it. Press it again to stop.
- **`Esc`**, or pressing another key with it, throws the recording away.
- `dictation ` lists the last 25 things you said, until Bloodline quits. Enter types one again.

The first time, macOS asks to allow Bloodline under Privacy & Security > Accessibility, to see the key and to type, and then under
Microphone. "Speech Model" picks English only, 25 European languages or most languages, and there are settings for the double tap and
the sounds. If you pick `Fn` and it also opens the emoji picker or Apple's dictation, set "Press 🌐 key to" to "Do Nothing" in System
Settings > Keyboard. It records from the default microphone. Models are in `~/Library/Application Support/Bloodline/dictation`, also after you remove the plugin. Those
of the VTT app are used as they are, so quit VTT, or both will type.

### Clipboard and GIF

"Keep History" sets how long the clipboard history stays: until Bloodline quits, or 1 to 90 days. It holds up to 1000 items, 4 MB of text and
500 MB of images, and then the oldest go. What you pinned always stays. "Clear Clipboard History" deletes the rest. The history is in
`~/Library/Application Support/Bloodline/clipboard`. Only you can read it, but it is not encrypted. "Until Bloodline Quits" keeps texts off
the disk.

To type and paste into other apps, Bloodline needs a permission. The first emoji or clipboard item you pick asks for it: turn on
Bloodline in System Settings > Privacy & Security > Accessibility. Without it, what you pick is only copied.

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

- **Everything a plugin can do** is in [`kit/plugin.blood`](../kit/plugin.blood): rows for what is typed, actions for `⌘K`, keywords, global hotkeys, a
  timer, keys that are held, programs that keep running, an overlay on the screen, the menu bar, typing into other apps, previews, grids, dropdowns, settings, web requests, progress bars, loaders and moving icons, themes, lists inside lists, and pages that it draws itself, such as a game. [`kit/mac.blood`](../kit/mac.blood) opens things, runs shell
  commands and uses the clipboard. Beyond that, a plugin can call any macOS API.
- **It can be a menu bar app**, as simple or as large as you like: text with a menu, a drawing, any view of macOS in a popup, or a whole app
  of its own, such as one in SwiftUI. [`timer`](../examples/timer), [`load`](../examples/load) and [`scratch`](../examples/scratch) are the first
  three, and the [skill](../agents/skills/bloodline-plugin/SKILL.md) has the last.
- **It can bring files and programs.** What is in its `files/` folder, such as sounds, is there when it runs, and `helper/build.sh`
  builds programs of its own, in any language. The plugins that come with the app are made the same way, so yours can do all that they do.
- **Change one of our plugins** by copying its folder from [`plugins/`](../plugins) or [`store/`](../store) to
  `~/.config/bloodline/plugins`. Yours replaces it. Start with `look` for another theme. `dictation` takes `cmake` to build.
- **`search` and `tick` hold up the panel** while they run, so keep them quick.
- **A plugin is native code with your permissions.** Read one before you add it.

`~/.config/bloodline` is a Blood workspace, so `blood check` and `blood test` work there. The app
replaces its `kit` folder and the skills when it starts.

## Build

Needs the Xcode command line tools, [cmake](https://cmake.org) and [mise](https://mise.jdx.dev), which gets the right versions of Blood and
Sparkle. The first build takes a few minutes longer, because it compiles [transcribe.cpp](https://github.com/anomalyco/transcribe.cpp) for
dictation.

```sh
./scripts/build.sh
open "dist/Bloodline Dev.app"
```

That makes "Bloodline Dev", which macOS takes for another app than Bloodline: each keeps its own permissions. They share your plugins and
settings, so run one at a time. Your own build does not update itself. [`RELEASING.md`](RELEASING.md) has the steps for a release.

## Layout

| Folder | |
|---|---|
| `app/` | The core. `list`, `keys`, `choices`, `parse`, `builder` and `plugins` do not depend on AppKit's views |
| `kit/` | What plugins are written against |
| `plugins/` | The plugins that come with the app. One can bring `files/`, and programs that its `helper/build.sh` builds, as a user's can |
| `store/` | Plugins that can be installed. `build.sh` makes a download of each in `dist/store`, and a release has them. `store.json` is what the list says |
| `examples/` | More plugins to learn from. Only their source is in the app |
| `site/` | The [landing page](https://saeedvaziry.github.io/bloodline/). A push to `main` publishes it |
| `agents/` | What AI agents get. `build.sh` adds the source of all plugins, and Blood's own skill |

`blood test` runs the tests, and `blood check` and `blood lint` the rest.
