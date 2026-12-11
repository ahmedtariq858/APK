"""Generates launcher icons, splash icon and Play Store icon for খাতা বন্ধু.
Run from repo root:  python3 tools/make_icons.py
"""
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, "app/src/main/res")
FONT = os.path.join(RES, "font/hind_siliguri_bold.ttf")
STORE = os.path.join(ROOT, "play-store")

G1, G2 = (20, 168, 132), (5, 74, 59)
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
    """Book + taka badge on transparent canvas. Art fits within the central ~60%."""
    S = size
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    white = (255, 255, 255, 255)
    u = S / 100.0  # 1 unit = 1% of canvas
    # soft shadow
    sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([31 * u, 30 * u, 71 * u, 74 * u], radius=6 * u, fill=(0, 0, 0, 70))
    if not mono:
        im = Image.alpha_composite(im, sh.filter(ImageFilter.GaussianBlur(2.2 * u)))
        d = ImageDraw.Draw(im)
    # book body
    d.rounded_rectangle([30 * u, 27 * u, 70 * u, 71 * u], radius=6 * u, fill=white)
    if not mono:
        # spine
        d.rounded_rectangle([30 * u, 27 * u, 38 * u, 71 * u], radius=6 * u, fill=(190, 240, 222, 255))
        d.rectangle([34 * u, 27 * u, 38 * u, 71 * u], fill=(190, 240, 222, 255))
        # ruled lines
        for i, y in enumerate([37, 45, 53, 61]):
            d.rounded_rectangle([43 * u, (y - 1.2) * u, (64 - (i % 2) * 7) * u, (y + 1.2) * u], radius=1.2 * u,
                                fill=(14, 138, 108, 255) if i == 0 else (200, 214, 209, 255))
    else:
        for y in [37, 45, 53, 61]:
            d.rounded_rectangle([43 * u, (y - 1.2) * u, 62 * u, (y + 1.2) * u], radius=1.2 * u, fill=(0, 0, 0, 0))
    # taka badge
    cx, cy, r = 66 * u, 66 * u, 13 * u
    if not mono:
        d.ellipse([cx - r - 1.6 * u, cy - r - 1.6 * u, cx + r + 1.6 * u, cy + r + 1.6 * u], fill=(255, 255, 255, 255))
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=AMBER + (255,))
    else:
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=white)
    f = ImageFont.truetype(FONT, int(20 * u))
    tb = d.textbbox((0, 0), "৳", font=f)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    d.text((cx - tw / 2 - tb[0], cy - th / 2 - tb[1]), "৳", font=f,
           fill=(255, 255, 255, 255) if not mono else (0, 0, 0, 0))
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
    a = a.resize((int(S * 1.35), int(S * 1.35)), Image.LANCZOS)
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

    # Splash icon (Android 12 splash shows it inside a circle on brand green)
    os.makedirs(os.path.join(RES, "drawable-nodpi"), exist_ok=True)
    art(1152).resize((576, 576), Image.LANCZOS).save(os.path.join(RES, "drawable-nodpi", "ic_splash.png"))

    # Play Store hi-res icon 512x512 (Play applies its own rounded mask)
    os.makedirs(STORE, exist_ok=True)
    S = 2048
    bg = gradient((S, S)).convert("RGBA")
    a = art(S).resize((int(S * 1.45), int(S * 1.45)), Image.LANCZOS)
    off = (S - a.size[0]) // 2
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    layer.paste(a, (off, off), a)
    Image.alpha_composite(bg, layer).convert("RGB").resize((512, 512), Image.LANCZOS).save(os.path.join(STORE, "icon-512.png"))
    print("icons done")


if __name__ == "__main__":
    main()
