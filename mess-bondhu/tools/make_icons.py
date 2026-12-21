"""Generates launcher icons, splash icon and Play Store icon for মেস বন্ধু.
Run from repo root:  python3 tools/make_icons.py
"""
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, "app/src/main/res")
FONT = os.path.join(RES, "font/hind_siliguri_bold.ttf")
STORE = os.path.join(ROOT, "play-store")

G1, G2 = (99, 102, 241), (30, 27, 75)
AMBER = (245, 165, 36)


def gradient(size, c1=G1, c2=G2):
    w, h = size
    img = Image.new("RGB", size)
    px = img.load()
    for y in range(h):
        for x in range(w):
            t = (x + y) / (w + h - 2)
            px[x, y] = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
    return img


def art(size, mono=False):
    """Plate with fork & spoon + taka badge on transparent canvas. Art fits within the central ~60%."""
    S = size
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    u = S / 100.0
    white = (255, 255, 255, 255)
    clear = (0, 0, 0, 0)
    if not mono:
        sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        sd = ImageDraw.Draw(sh)
        sd.ellipse([29 * u, 31 * u, 71 * u, 73 * u], fill=(0, 0, 0, 80))
        im = Image.alpha_composite(im, sh.filter(ImageFilter.GaussianBlur(2.4 * u)))
    d = ImageDraw.Draw(im)
    # plate
    d.ellipse([29 * u, 29 * u, 71 * u, 71 * u], fill=white)
    if not mono:
        d.ellipse([35 * u, 35 * u, 65 * u, 65 * u], fill=(224, 231, 255, 255))
        d.ellipse([38 * u, 38 * u, 62 * u, 62 * u], fill=(238, 242, 255, 255))
    else:
        d.ellipse([35 * u, 35 * u, 65 * u, 65 * u], fill=clear)
        d.ellipse([37.5 * u, 37.5 * u, 62.5 * u, 62.5 * u], fill=white)
    # fork (left)
    fx = 22 * u
    for dx in (-3.2, 0, 3.2):
        d.rounded_rectangle([fx + (dx - 0.9) * u, 30 * u, fx + (dx + 0.9) * u, 42 * u], radius=0.9 * u, fill=white)
    d.rounded_rectangle([fx - 4.1 * u, 40 * u, fx + 4.1 * u, 45 * u], radius=2.4 * u, fill=white)
    d.rounded_rectangle([fx - 1.6 * u, 43 * u, fx + 1.6 * u, 70 * u], radius=1.6 * u, fill=white)
    # spoon (right)
    sx = 78 * u
    d.ellipse([sx - 4.6 * u, 29 * u, sx + 4.6 * u, 44 * u], fill=white)
    d.rounded_rectangle([sx - 1.6 * u, 42 * u, sx + 1.6 * u, 70 * u], radius=1.6 * u, fill=white)
    # taka badge
    cx, cy, r = 64 * u, 64 * u, 11.5 * u
    if not mono:
        d.ellipse([cx - r - 1.8 * u, cy - r - 1.8 * u, cx + r + 1.8 * u, cy + r + 1.8 * u], fill=white)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=AMBER + (255,))
    else:
        d.ellipse([cx - r - 1.8 * u, cy - r - 1.8 * u, cx + r + 1.8 * u, cy + r + 1.8 * u], fill=clear)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=white)
    f = ImageFont.truetype(FONT, int(17 * u))
    tb = d.textbbox((0, 0), "৳", font=f)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    d.text((cx - tw / 2 - tb[0], cy - th / 2 - tb[1]), "৳", font=f, fill=white if not mono else clear)
    return im


def legacy(size, round_=False):
    S = size * 4
    bg = gradient((S, S)).convert("RGBA")
    mask = Image.new("L", (S, S), 0)
    md = ImageDraw.Draw(mask)
    if round_:
        md.ellipse([0, 0, S - 1, S - 1], fill=255)
    else:
        md.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=255)
    a = art(S)
    # legacy icons have no 108dp padding: scale art up a bit
    a = a.resize((int(S * 1.25), int(S * 1.25)), Image.LANCZOS)
    off = (S - a.size[0]) // 2
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    layer.paste(a, (off, off), a)
    out = Image.alpha_composite(bg, layer)
    final = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    final.paste(out, (0, 0), mask)
    return final.resize((size, size), Image.LANCZOS)


def main():
    dens = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
    for name, k in dens.items():
        dirp = os.path.join(RES, f"mipmap-{name}")
        os.makedirs(dirp, exist_ok=True)
        fg_size = int(108 * k)
        art(fg_size * 4).resize((fg_size, fg_size), Image.LANCZOS).save(os.path.join(dirp, "ic_launcher_foreground.png"))
        art(fg_size * 4, mono=True).resize((fg_size, fg_size), Image.LANCZOS).save(os.path.join(dirp, "ic_launcher_monochrome.png"))
        gradient((fg_size, fg_size)).save(os.path.join(dirp, "ic_launcher_background.png"))
        legacy(int(48 * k)).save(os.path.join(dirp, "ic_launcher.png"))
        legacy(int(48 * k), round_=True).save(os.path.join(dirp, "ic_launcher_round.png"))

    os.makedirs(os.path.join(RES, "mipmap-anydpi-v26"), exist_ok=True)
    xml = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
"""
    for n in ("ic_launcher.xml", "ic_launcher_round.xml"):
        open(os.path.join(RES, "mipmap-anydpi-v26", n), "w").write(xml)

    # Splash icon (Android 12 splash shows it inside a circle on brand indigo)
    os.makedirs(os.path.join(RES, "drawable-nodpi"), exist_ok=True)
    art(1152).resize((576, 576), Image.LANCZOS).save(os.path.join(RES, "drawable-nodpi", "ic_splash.png"))

    # Play Store hi-res icon 512x512 (Play applies its own rounded mask)
    os.makedirs(STORE, exist_ok=True)
    S = 2048
    bg = gradient((S, S)).convert("RGBA")
    a = art(S).resize((int(S * 1.3), int(S * 1.3)), Image.LANCZOS)
    off = (S - a.size[0]) // 2
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    layer.paste(a, (off, off), a)
    big = Image.alpha_composite(bg, layer).convert("RGB")
    big.resize((512, 512), Image.LANCZOS).save(os.path.join(STORE, "icon-512.png"))
    big.resize((1024, 1024), Image.LANCZOS).save(os.path.join(STORE, "icon-1024.png"))
    print("icons done")


if __name__ == "__main__":
    main()
