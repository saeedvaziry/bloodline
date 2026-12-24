#!/usr/bin/env python3
"""Writes plugins/emoji/names.blood from Unicode's list of emoji and its English names. Needs the internet.
Run it again when there is a new version of Unicode. The app hides the emoji that a Mac cannot draw yet."""
import json
import pathlib
import re
import unicodedata
import urllib.request

LIST = "https://unicode.org/Public/emoji/latest/emoji-test.txt"
CLDR = "https://raw.githubusercontent.com/unicode-org/cldr-json/main/"
# macOS 14, the oldest that the app runs on, has everything up to this version, or shows it as two emoji.
OLD = 15.1


def get(url):
    with urllib.request.urlopen(url) as page:
        return page.read().decode()


def words(text):
    return re.sub(r"[^\w+#*&’'.✓-]", " ", text.lower().replace("-", " ")).split()


def plain(word):
    return "".join(c for c in unicodedata.normalize("NFKD", word) if not unicodedata.combining(c)).replace("’", "")


names = json.loads(get(CLDR + "cldr-json/cldr-annotations-full/annotations/en/annotations.json"))["annotations"]["annotations"]
names |= json.loads(get(CLDR + "cldr-json/cldr-annotations-derived-full/annotationsDerived/en/annotations.json"))["annotationsDerived"]["annotations"]

found = []
group = ""
for line in get(LIST).splitlines():
    if line.startswith("# group: "):
        group = line[9:].split(" ")[0]  # "Smileys & Emotion" is "Smileys".
    match = re.match(r"[0-9A-F ]+?\s*; fully-qualified\s*# (\S+) E([\d.]+) (.*)", line)
    if match and "skin tone" not in match[3]:
        found.append((match[1], float(match[2]), match[3], group))

# One new emoji of each version that is a single character. A font that has it has all of that version.
probes = {}
for emoji, version, _, _ in found:
    if version > OLD and len(emoji) == 1:
        probes.setdefault(version, emoji)

lines = []
group = ""
for emoji, version, name, its_group in found:
    if its_group != group:
        group = its_group
        lines.append(f"={group}")
    about = names.get(emoji) or names.get(emoji.replace("\ufe0f", "")) or {}
    in_name = words(name)
    extra = [w for text in about.get("default", []) for w in words(text)] + [plain(w) for w in in_name]
    extra = [w for w in dict.fromkeys(extra) if w and w not in in_name]
    line = f"{emoji}|{name[0].upper()}{name[1:]}|{' '.join(extra)}"
    lines.append(line + (f"|{probes[version]}" if version > OLD else ""))
assert all((line[0] == "=" or line.count("|") in (2, 3)) and '"' not in line for line in lines)

license = "\n".join(f"// {line}".rstrip() for line in get(CLDR + "LICENSE").strip().splitlines())
text = f"""namespace emoji

// Made by scripts/emoji.py from data of Unicode, under this license:
//
{license}

/// One line for each emoji: `emoji|name|more words to find it by`, and for new ones `|one from the same version`.
/// Those after a line `=Food` are in that group.
pub const NAMES: str = r#"{chr(10).join(lines)}"#
"""
out = pathlib.Path(__file__).parent.parent / "plugins/emoji/names.blood"
out.write_text(text)
print(f"{len(found)} emoji, {len(text.encode()) // 1000} KB, new: {probes}")
