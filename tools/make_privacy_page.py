"""Builds docs/privacy/index.html from the app's own text, so both policies always say the same.

Run after changing the privacy text or the support email:  python3 tools/make_privacy_page.py
"""
import html
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
tree = ET.parse(ROOT / "app/src/main/res/values/strings.xml").getroot()


def clean(text):
    return html.escape((text or "").replace("\\'", "'"), quote=False)


def text(name):
    return clean(tree.find(f"string[@name='{name}']").text)


def items(name):
    return [clean(i.text) for i in tree.find(f"string-array[@name='{name}']")]


sections = "\n".join(
    f"<h2>{title}</h2>\n<p>{body}</p>"
    for title, body in zip(items("privacy_titles"), items("privacy_texts"), strict=True)
)
email, issues = text("support_email"), text("issues_url")
contact = f'<li>{text("contact_online")}: <a href="{issues}">{issues}</a></li>'
if email:
    contact = f'<li>{text("contact_email")}: <a href="mailto:{email}">{email}</a></li>\n' + contact

page = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CoverDate Privacy Policy</title>
<style>
:root {{ color-scheme: light dark; }}
body {{ max-width: 42rem; margin: 0 auto; padding: 2rem 1.25rem 4rem; font: 1.0625rem/1.6 system-ui, sans-serif; }}
h1 {{ font-size: 1.9rem; line-height: 1.2; margin-bottom: .25rem; }}
h2 {{ font-size: 1.2rem; margin: 2rem 0 .25rem; }}
p {{ margin: 0; }}
a {{ color: light-dark(#2348c7, #a9b8ff); overflow-wrap: anywhere; }}
</style>
</head>
<body>
<h1>CoverDate Privacy Policy</h1>
<p>{text("privacy_date")}</p>
{sections}
<h2>{text("contact")}</h2>
<p>{text("contact_text")}</p>
<ul>
{contact}
</ul>
</body>
</html>
"""
target = ROOT / "docs/privacy/index.html"
target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(page, encoding="utf-8")
print("Wrote", target.relative_to(ROOT))
