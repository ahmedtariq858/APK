"""Writes the privacy policy as a text file and a web page from the app's own text, so all three always match.

Run after changing the privacy text:  python3 tools/make_strings.py && python3 tools/make_privacy_policy.py
"""
import html, pathlib, textwrap

here = pathlib.Path(__file__).parent
rows = dict((r[0], r[1:]) for r in (l.split("|") for l in (here / "strings.txt").read_text().splitlines()) if r[0].startswith("privacy_"))
numbers = range(1, sum(k.startswith("privacy_t") for k in rows) + 1)
TITLES = ("GuestTally Privacy Policy", "GuestTally গোপনীয়তা নীতি")


def page(language):
    get = lambda key: html.escape(rows[key][language], quote=False).replace(
        "bdcodellc@gmail.com", '<a href="mailto:bdcodellc@gmail.com">bdcodellc@gmail.com</a>')
    sections = "\n".join(f"<h2>{get(f'privacy_t{n}')}</h2>\n<p>{get(f'privacy_p{n}')}</p>" for n in numbers)
    return f"<h1>{TITLES[language]}</h1>\n<p>{get('privacy_date')}</p>\n<p>{get('privacy_intro')}</p>\n{sections}"


plain = [TITLES[0].upper(), rows["privacy_date"][0], "", textwrap.fill(rows["privacy_intro"][0], 78)]
for n in numbers:
    plain += ["", f"{n}. {rows[f'privacy_t{n}'][0]}", textwrap.fill(rows[f"privacy_p{n}"][0], 78)]
(here.parent / "store").mkdir(exist_ok=True)
(here.parent / "store/privacy-policy.txt").write_text("\n".join(plain) + "\n")

# In the repository's own docs folder, because GitHub Pages can only show that one.
out = here.parent.parent / "docs/guesttally-privacy/index.html"
out.parent.mkdir(exist_ok=True)
out.write_text(f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{TITLES[0]}</title>
<style>
:root {{ color-scheme: light dark; }}
body {{ max-width: 42rem; margin: 0 auto; padding: 2rem 1.25rem 4rem; font: 1.0625rem/1.6 system-ui, sans-serif; }}
h1 {{ font-size: 1.9rem; line-height: 1.25; margin-bottom: .25rem; }}
h2 {{ font-size: 1.2rem; margin: 2rem 0 .25rem; }}
p {{ margin: 0 0 .75rem; }}
a {{ color: light-dark(#b0123b, #ffb2be); overflow-wrap: anywhere; }}
section {{ margin-top: 4rem; border-top: 1px solid #8886; padding-top: 1rem; }}
</style>
</head>
<body>
<p><a href="#bn" lang="bn">বাংলায় পড়ুন</a></p>
{page(0)}
<section id="bn" lang="bn">
{page(1)}
</section>
</body>
</html>
""")
