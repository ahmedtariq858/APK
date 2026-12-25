#!/usr/bin/env python3
"""
White-label signage app: the Android resources with a client's own name and icon.

    python3 make-res.py --name "ScreenPro Signage" --icon logo.png --out /tmp/screenpro-res [--bg "#0b1f44"]

Makes  <out>/values/strings.xml       (app name and the names Android shows for the kiosk / Home helpers)
       <out>/drawable/ic_launcher.png  (192x192, the icon on the TV's app list)
       <out>/drawable/banner.png       (320x180, the Android TV home row tile)
Then build with  -PwlRes=<out>  (see docs/white-label.md). Needs Pillow (pip install pillow).
"""
import argparse
import os
from xml.sax.saxutils import escape

from PIL import Image, ImageDraw, ImageFont


def font(size):
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
              'C:/Windows/Fonts/arialbd.ttf'):
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    try:
        return ImageFont.load_default(size)
    except TypeError:
        return ImageFont.load_default()


def fit(img, box):
    img = img.convert('RGBA')
    k = min(box / img.width, box / img.height)
    return img.resize((max(1, round(img.width * k)), max(1, round(img.height * k))), Image.LANCZOS)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--name', required=True, help='app name shown on the TV, e.g. "ScreenPro Signage"')
    ap.add_argument('--icon', required=True, help='square logo, PNG (transparent background is best)')
    ap.add_argument('--out', required=True, help='folder to create')
    ap.add_argument('--bg', default='#0b1f44', help='background colour of the icon and banner')
    a = ap.parse_args()
    os.makedirs(os.path.join(a.out, 'values'), exist_ok=True)
    os.makedirs(os.path.join(a.out, 'drawable'), exist_ok=True)
    n = escape(a.name.strip())
    with open(os.path.join(a.out, 'values', 'strings.xml'), 'w', encoding='utf-8') as f:
        f.write(f'''<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">{n}</string>
    <string name="admin_label">{n} (Device Owner)</string>
    <string name="admin_desc">Kiosk lock and silent updates.</string>
    <string name="guard_label">{n} — Home button</string>
    <string name="guard_desc">Opens the signage screen when the remote\\'s Home button is pressed or the TV starts.</string>
</resources>
''')
    logo = Image.open(a.icon)
    icon = Image.new('RGBA', (192, 192), a.bg)
    li = fit(logo, 150)
    icon.alpha_composite(li, ((192 - li.width) // 2, (192 - li.height) // 2))
    icon.convert('RGB').save(os.path.join(a.out, 'drawable', 'ic_launcher.png'))
    banner = Image.new('RGBA', (320, 180), a.bg)
    lb = fit(logo, 96)
    banner.alpha_composite(lb, (22, (180 - lb.height) // 2))
    d = ImageDraw.Draw(banner)
    words, lines = a.name.strip().split(), ['']
    f = font(26)
    for w in words:  # wrap the name into the space right of the logo
        t = (lines[-1] + ' ' + w).strip()
        if d.textlength(t, font=f) > 180 and lines[-1]:
            lines.append(w)
        else:
            lines[-1] = t
    y = 90 - len(lines) * 17
    for line in lines[:3]:
        d.text((132, y), line, fill='white', font=f)
        y += 34
    banner.convert('RGB').save(os.path.join(a.out, 'drawable', 'banner.png'))
    print('made', a.out)


if __name__ == '__main__':
    main()
