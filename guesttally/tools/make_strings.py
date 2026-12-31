"""Builds the English and Bangla string files from tools/strings.txt, so no text can exist in only one language."""
import pathlib, re, sys
from xml.sax.saxutils import escape

here = pathlib.Path(__file__).parent
res = here.parent / "app/src/main/res"
esc = lambda s: escape(s).replace("'", "\\'").replace('"', '\\"')
args = lambda s: sorted(set(re.findall(r"%\d\$s", s)))
en, bn, seen = [], [], set()
for n, line in enumerate((here / "strings.txt").read_text().splitlines(), 1):
    if line.startswith("## "):
        en.append(f"    <!-- {line[3:]} -->"); bn.append(en[-1]); continue
    if not line or line.startswith("#"):
        continue
    plural = line.startswith("*")
    key, *texts = line.lstrip("*").split("|")
    if len(texts) != (3 if plural else 2) or (plural, key) in seen or not all(texts) or args(texts[-1]) != args(texts[-2]):
        sys.exit(f"strings.txt line {n}: {line}")
    seen.add((plural, key))
    if plural:
        make = lambda one, other: f'    <plurals name="{key}">\n        <item quantity="one">{esc(one)}</item>\n        <item quantity="other">{esc(other)}</item>\n    </plurals>'
        en.append(make(*texts[:2])); bn.append(make(texts[2], texts[2]))
    else:
        en.append(f'    <string name="{key}">{esc(texts[0])}</string>'); bn.append(f'    <string name="{key}">{esc(texts[1])}</string>')
note = "<!-- Made by tools/make_strings.py from tools/strings.txt. Edit that file, not this one. -->"
for folder, lines in (("values", en), ("values-bn", bn)):
    (res / folder / "strings.xml").write_text("\n".join(['<?xml version="1.0" encoding="utf-8"?>', note, "<resources>", *lines, "</resources>", ""]))
print(len(seen), "texts in each language")
