# Bloodline

A macOS launcher in Blood. The core is a panel, its shortcuts and a loader. Everything else is a plugin. `docs/GUIDE.md` has
the layout. Load the `blood` skill before you write Blood.

## Every feature is a building block

Whatever we build for the app must also be there for plugins, the ones we ship and the ones users make. So before you write a
feature, split it:

| Part | Where |
|---|---|
| What the feature is about: emoji, the clipboard, apps | A plugin: in `plugins/` if everyone needs it, else in `store/` |
| What it needs from the panel or the system, and no plugin can do yet: a preview, a pin, typing into an app | The core in `app/`, offered through `kit/plugin.blood` |
| What it computes, and others could use: matching words, showing a size | A function in `kit/` |

- **Name it for what it does, not for who asked first.** Emoji needed `Reply.insert`, which types any text. It did not get a
  `paste_emoji`.
- **The core knows no plugin by name.** No `if plugin == "clipboard"` in `app/`.
- **Our plugins use only the API that users have.** If one needs a trick, the API lacks something: add it there. The same goes for how
  they are built: `scripts/build.sh` does nothing for a plugin of ours that `app/builder.blood` does not do for a user's.
- **Make it the smallest thing that works for a second, different plugin.** Think of that plugin before you settle the shape. Do not
  add options that nobody uses yet.
- **It costs nothing to those who do not use it.** New fields have a default, and new functions in `Plugin` have an empty body.
- **Ask the plugin late.** What only one row needs, such as a preview or its actions, is asked when that row needs it, not in `search`.

A new building block is done when:

1. A plugin in `plugins/`, `store/` or `examples/` uses it.
2. It has a test in `kit/` or `app/`.
3. `agents/skills/bloodline-plugin/SKILL.md` explains it, because most plugins are made by AI. `docs/GUIDE.md` does if users see it. Keep `README.md` very small.
4. `ABI` in `kit/plugin.blood` went up, if a packed struct or an operation changed.

In the report, say what the user gets and what plugins get.

## After every change

1. `blood check`, `blood test` and `blood lint` are clean.
2. Stop the dev app, and only then build: `pkill -x BloodlineDev`, then `./scripts/build.sh`. A build under a running app has failed to
   sign.
3. If the build worked and `pgrep -x Bloodline` finds nothing, `open "dist/Bloodline Dev.app"`. If the production app runs, do not open the
   dev build, because both answer to the same keys: say that it is ready.

**Never quit the user's production app (`Bloodline`) to build or run a dev build on this Mac.** Only installing a published release may stop
it, as described below.

The dev build is an app of its own for macOS, with its own permissions. Never open a `RELEASE=1` build from `dist/`: it passes for the
installed app, which then loses its permissions.

**Never replace the app in `/Applications` with a dev build**, or with anything else built on this Mac. It is the user's production app: only
a published release goes there, as described below.

The user tries out the app in person: no VM. Say what you could not check.

## After every release

`docs/RELEASING.md` has how to release. When the workflow has published it, replace the app in `/Applications` with the released one, not
with the build in `dist/`:

1. Download it to a new temporary folder: `gh release download vX.Y.Z --pattern "Bloodline-X.Y.Z.zip" --dir <folder>`, then unpack it there with
   `ditto -x -k`.
2. Go on only if `codesign --verify --deep --strict` and `spctl --assess --type exec` accept it, and its version is the new one.
3. `pkill -x Bloodline`, remove `/Applications/Bloodline.app`, and `ditto` the new one there.
4. `open /Applications/Bloodline.app`, and check that this is the one that runs.
