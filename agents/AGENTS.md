# Bloodline plugins

This folder holds the user's plugins for Bloodline, a macOS launcher. Plugins are written in Blood, a new language that you
should not write from memory.

Before you make or change a plugin, read both skills:

- `.agents/skills/bloodline-plugin/SKILL.md`: the plugin API, examples, tests and rules
- `.agents/skills/blood/SKILL.md`: the language

| Path | |
|---|---|
| `plugins/<name>/` | One folder for each plugin. Bloodline compiles and loads it when a file is saved |
| `kit/` | The API. Read it, do not edit it: Bloodline replaces it, and both skills, when it starts |

When the user asks for something their launcher should do, make a plugin for it in `plugins/`. Then run
`blood check plugins/<name> && blood test plugins/<name> && blood lint plugins/<name>`, and tell the user what to type.
