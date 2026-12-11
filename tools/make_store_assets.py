"""Builds Play Store graphics from the raw UI screenshots (play-store/screenshots/raw).
Run after:  ./gradlew :app:recordRoborazziDebug
Then:       python3 tools/make_store_assets.py
"""
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "play-store/screenshots/raw")
OUT = os.path.join(ROOT, "play-store/screenshots/phone")
STORE = os.path.join(ROOT, "play-store")
FONT_B = os.path.join(ROOT, "app/src/main/res/font/hind_siliguri_bold.ttf")
FONT_M = os.path.join(ROOT, "app/src/main/res/font/hind_siliguri_medium.ttf")
LOGO = os.path.join(ROOT, "app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png")

SHOTS = [
    ("01_dashboard", "এক নজরে দোকানের সব হিসাব", "মোট পাওনা, দেনা আর আজকের নগদ"),
    ("02_parties", "কে কত বাকি — সব খাতায়", "কাস্টমার ও সাপ্লায়ারের আলাদা খাতা"),
    ("03_party_ledger", "এক চাপে তাগাদা পাঠান", "SMS, হোয়াটসঅ্যাপ বা কল — সরাসরি"),
    ("04_add_due", "বাকি লিখুন ৫ সেকেন্ডে", "টাকা, বিবরণ আর তারিখ — ব্যস!"),
    ("05_cashbook", "প্রতিদিনের ক্যাশবই", "বিক্রি, খরচ আর হাতে নগদ"),
    ("06_reports", "সাপ্তাহিক ও মাসিক রিপোর্ট", "চার্টে দেখুন ব্যবসার অবস্থা"),
    ("07_dashboard_dark", "চোখের আরামে ডার্ক মোড", "রাতেও স্বস্তিতে হিসাব"),
    ("09_lock", "পিন লকে সুরক্ষিত হিসাব", "ডেটা থাকে শুধু আপনার ফোনে"),
]


def gradient(size, c1=(20, 168, 132), c2=(5, 70, 56)):
    w, h = size
    base = Image.new("RGB", (2, 2))
    base.putpixel((0, 0), c1); base.putpixel((1, 0), c1)
    base.putpixel((0, 1), c2); base.putpixel((1, 1), c2)
    g = base.resize((w, h), Image.BILINEAR)
    # diagonal touch
    over = Image.new("RGB", (2, 1)); over.putpixel((0, 0), (255, 255, 255)); over.putpixel((1, 0), (0, 0, 0))
    mask = over.resize((w, h), Image.BILINEAR).convert("L").point(lambda v: int(v * 0.12))
    return Image.composite(Image.new("RGB", (w, h), (255, 255, 255)), g, mask)


def circles(img, spec):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for (x, y, r, a) in spec:
        d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, a))
    return Image.alpha_composite(img.convert("RGBA"), layer)


def rounded(im, radius):
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, im.size[0] - 1, im.size[1] - 1], radius=radius, fill=255)
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.paste(im, (0, 0), mask)
    return out


def phone(shot, width):
    """Screenshot inside a simple dark device bezel."""
    s = shot.convert("RGB")
    h = int(s.height * width / s.width)
    s = s.resize((width, h), Image.LANCZOS)
    bez = int(width * 0.035)
    W, H = width + bez * 2, h + bez * 2
    body = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(body).rounded_rectangle([0, 0, W - 1, H - 1], radius=int(width * 0.11), fill=(18, 24, 22, 255))
    body.paste(rounded(s, int(width * 0.085)), (bez, bez), rounded(s, int(width * 0.085)))
    return body


def shadow_paste(canvas, item, pos, blur=30, alpha=110):
    sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    m = item.split()[-1].point(lambda v: alpha if v > 0 else 0)
    sh.paste((0, 0, 0, 255), (pos[0], pos[1] + 24), m)
    canvas = Image.alpha_composite(canvas, sh.filter(ImageFilter.GaussianBlur(blur)))
    canvas.paste(item, pos, item)
    return canvas


def center_text(d, y, text, font, fill, W):
    b = d.textbbox((0, 0), text, font=font)
    d.text(((W - (b[2] - b[0])) / 2 - b[0], y), text, font=font, fill=fill)


def screenshots():
    os.makedirs(OUT, exist_ok=True)
    W, H = 1080, 1920
    fb, fm = ImageFont.truetype(FONT_B, 74), ImageFont.truetype(FONT_M, 40)
    n = 0
    for name, title, sub in SHOTS:
        p = os.path.join(RAW, name + ".png")
        if not os.path.exists(p):
            print("missing", p); continue
        n += 1
        c = circles(gradient((W, H)), [(980, 120, 330, 18), (60, 1800, 260, 14), (900, 1500, 120, 12)])
        d = ImageDraw.Draw(c)
        center_text(d, 92, title, fb, (255, 255, 255), W)
        center_text(d, 205, sub, fm, (214, 245, 234), W)
        ph = phone(Image.open(p), 800)
        c = shadow_paste(c, ph, ((W - ph.width) // 2, 330))
        c.convert("RGB").save(os.path.join(OUT, f"{n:02d}_{name[3:]}.png"))
    print("screenshots:", n)


def feature_graphic():
    W, H = 1024, 500
    c = circles(gradient((W, H)), [(980, 40, 220, 20), (80, 520, 200, 16), (560, 470, 70, 14)])
    # logo tile
    logo = Image.open(LOGO).convert("RGBA")
    tile = Image.new("RGBA", (150, 150), (0, 0, 0, 0))
    ImageDraw.Draw(tile).rounded_rectangle([0, 0, 149, 149], radius=40, fill=(11, 110, 87, 255))
    lg = logo.resize((220, 220), Image.LANCZOS)
    tile.paste(lg, (-35, -35), lg)
    tile = rounded(tile, 40)
    c = shadow_paste(c, tile, (60, 70), blur=14, alpha=90)
    d = ImageDraw.Draw(c)
    d.text((60, 235), "খাতা বন্ধু", font=ImageFont.truetype(FONT_B, 76), fill=(255, 255, 255))
    d.text((62, 345), "দোকানের বাকি, বিক্রি ও খরচের হিসাব", font=ImageFont.truetype(FONT_M, 32), fill=(220, 248, 238))
    d.text((62, 395), "সহজে • অফলাইনে • বিনামূল্যে", font=ImageFont.truetype(FONT_M, 28), fill=(255, 214, 140))
    # two phones on the right, cropped at the bottom
    for i, (name, x, y) in enumerate([("03_party_ledger", 760, 60), ("01_dashboard", 575, 110)]):
        p = os.path.join(RAW, name + ".png")
        if os.path.exists(p):
            ph = phone(Image.open(p), 230)
            c = shadow_paste(c, ph, (x, y), blur=16, alpha=100)
    c.convert("RGB").save(os.path.join(STORE, "feature-graphic-1024x500.png"))
    print("feature graphic done")


if __name__ == "__main__":
    screenshots()
    feature_graphic()
