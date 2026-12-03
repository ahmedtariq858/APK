import json, os
from PIL import Image

D = os.path.dirname(os.path.abspath(__file__))
zones = json.load(open(os.path.join(D, 'zones.json'), encoding='utf-8'))

designs = [
  ('z-current', 'ক্লাসিক নেভি', 'বর্তমান ডিজাইন · এখন চালু', '#d9b26a',
   'গাঢ় নীল পটভূমি, সোনালি রঙে বাছাই করা ঘর, রঙিন ইমোজি আইকন। নিচে এক সারিতে ১১টি অ্যাপ।',
   'সব ধরনের হোটেল — এখনই চালু আছে, কোনো খরচ ছাড়া।',
   'QR: অতিথির তথ্যের নিচে বাঁ দিকে, পাশাপাশি দুটি। স্লাইড: ডান পাশে বড় কার্ড।'),
  ('a-golden', 'গোল্ডেন লাউঞ্জ', 'Golden Lounge', '#e8c27a',
   'রাতের বিলাসবহুল লবির মতো উষ্ণ সোনালি আলো, কাচের মতো কার্ড, সোনালি সেরিফ হরফে অতিথির নাম, নিচে কাচের অ্যাপ-ডক।',
   '৪–৫ তারকা হোটেল, শহরের প্রিমিয়াম হোটেল।',
   'QR: ডানে স্লাইডের ঠিক নিচে দুটি ছোট কার্ড। স্লাইড: ডান পাশে বড় প্রোমো কার্ড।'),
  ('b-aurora', 'অরোরা গ্লাস', 'Aurora Glass', '#b48bff',
   'বেগুনি-ফিরোজা-গোলাপি আলোর ঢেউ, বড় ঘড়ি, বিনোদনের অ্যাপ সিনেমা-পোস্টারের মতো কার্ডে, সেবাগুলো গোল কাচের বোতামে।',
   'তরুণ অতিথি, আধুনিক বিজনেস হোটেল।',
   'QR: ডান কলামের একদম নিচে। স্লাইড: ডান কলামের ওপরে।'),
  ('c-heritage', 'রাজকীয় ঐতিহ্য', 'Royal Heritage', '#f3dca4',
   'গাঢ় পান্না-সবুজে আলপনার নকশা, সোনালি কারুকাজের ফ্রেম, মুঘল খিলান আকৃতির অ্যাপ-ঘর, বাংলা সেরিফ হরফ।',
   'দেশি ঐতিহ্যের হোটেল, রিসোর্ট, বিয়ে/অনুষ্ঠানের ভেন্যু।',
   'QR: নামের দুই পাশে একটি করে। স্লাইড: মাঝখানে সোনালি ফ্রেমের ব্যানার (ছবি + লেখা)।'),
  ('d-ocean', 'সমুদ্র-সন্ধ্যা', 'Ocean Sunset', '#ffb36b',
   'সমুদ্রের ওপর সূর্যাস্তের পটভূমি, হাতের লেখার মতো অতিথির নাম, গোল কাচের আইকন।',
   'সৈকতের হোটেল, রিসোর্ট (কক্সবাজার, কুয়াকাটা, সেন্ট মার্টিন)।',
   'QR: ডানে স্লাইডের নিচে দুটি। স্লাইড: ডান পাশে কাচের কার্ড।'),
  ('e-sand', 'স্যান্ড মিনিমাল', 'Sand Minimal', '#c0643b',
   'হালকা বালু রঙ আর টেরাকোটা — পরিষ্কার, শান্ত, ম্যাগাজিনের মতো। তথ্য সরল তালিকায়।',
   'বুটিক হোটেল, সার্ভিস অ্যাপার্টমেন্ট, স্পা-রিসোর্ট।',
   'QR: বাঁ দিকে তথ্যের তালিকার নিচে। স্লাইড: ডান পাশে সবচেয়ে বড় ছবি।'),
  ('f-neon', 'নিয়ন নাইট', 'Neon Night', '#ff2bd6',
   'কালো পটভূমিতে নিয়ন ফিরোজা-গোলাপি আলো আর রেট্রো গ্রিড — চোখে পড়ার মতো, মজার।',
   'তরুণদের হোটেল, হোস্টেল, গেমিং লাউঞ্জ, বুটিক সিটি হোটেল।',
   'QR: ডানে স্লাইডের নিচে নিয়ন ফ্রেমে। স্লাইড: ডান পাশে নিয়ন-ফ্রেমের কার্ড।'),
  ('g-cinema', 'সিনেমা হিরো', 'Cinema Hero', '#e50914',
   'প্রোমো স্লাইডই পুরো পর্দার ছবি (Netflix-এর মতো), বড় শিরোনাম, নিচে রঙিন কার্ডের সারি।',
   'যেসব হোটেল অফার/প্যাকেজ বিক্রি বাড়াতে চায় — পুল, স্পা, রেস্টুরেন্ট।',
   'QR: ওপরের ডান কোণে দুটি। স্লাইড: পুরো পর্দার ব্যাকগ্রাউন্ড + বাঁ দিকে শিরোনাম।'),
  ('h-garden', 'বোটানিক্যাল গার্ডেন', 'Botanical Garden', '#2f6b4a',
   'হালকা সবুজে বড় পাতার নকশা, নরম সাদা কার্ড, সবুজ আইকন — সতেজ ও প্রাকৃতিক।',
   'ইকো-রিসোর্ট, পাহাড়/চা-বাগানের রিসোর্ট (শ্রীমঙ্গল, সাজেক)।',
   'QR: স্বাগতম কার্ডের নিচে দুটি বড় কার্ড। স্লাইড: ডান পাশে লম্বা পোর্ট্রেট কার্ড।'),
  ('i-business', 'বিজনেস প্রো', 'Business Pro', '#6fb3ff',
   'নেভি-রুপালি ড্যাশবোর্ড: ওপরে তথ্যের বার, মাঝে ১২টি অ্যাপের গ্রিড, ডানে অফার ও আজকের ইভেন্ট।',
   'কর্পোরেট ও বিজনেস হোটেল, কনফারেন্স ভেন্যু।',
   'QR: বাঁ দিকে অতিথির প্যানেলের নিচে দুটি। স্লাইড: ডান কলামের ওপরে।'),
]

IMGW, IMGH = 277, 155.8  # mm on the page
def boxes(name):
    z = zones[name]; out = []
    for kind in ('slide', 'qr'):
        for i, (x, y, w, h) in enumerate(z[kind]):
            pad = 6
            l, t, ww, hh = (x - pad) / 1920 * 100, (y - pad) / 1080 * 100, (w + 2 * pad) / 1920 * 100, (h + 2 * pad) / 1080 * 100
            label = ('প্রোমো স্লাইড' if kind == 'slide' else 'QR কোড') if i == 0 else ''
            out.append(f'<div class="z {kind}" style="left:{l:.2f}%;top:{t:.2f}%;width:{ww:.2f}%;height:{hh:.2f}%">{f"<span>{label}</span>" if label else ""}</div>')
    return ''.join(out)

for name, *_ in designs:
    Image.open(os.path.join(D, name + '.png')).convert('RGB').save(os.path.join(D, name + '.jpg'), quality=88, optimize=True)

pages = []
for n, (name, bn, en, accent, look, who, where) in enumerate(designs):
    num = 'বর্তমান' if n == 0 else str(n)
    pages.append(f'''<section class="page dp">
  <div class="hd"><div class="no" style="background:{accent}">{num if n == 0 else '০১২৩৪৫৬৭৮৯'[n]}</div>
    <div><div class="t">{bn} <span>· {en}</span></div></div>
    <div class="sp"></div><div class="lg"><i class="s"></i>প্রোমো স্লাইড <i class="q"></i>QR কোড</div></div>
  <div class="shot"><img src="{name}.jpg">{boxes(name)}</div>
  <div class="info"><div><b>কেমন দেখতে</b>{look}</div><div><b>কাদের জন্য</b>{who}</div><div><b>QR ও স্লাইড কোথায়</b>{where}</div></div>
  <div class="ft">অতিথি টিভি · ডিজাইন ক্যাটালগ<span>{n + 3}</span></div>
</section>''')

table = ''.join(f'<tr><td><b>{"বর্তমান" if i == 0 else "০১২৩৪৫৬৭৮৯"[i]}</b></td><td><b>{d[1]}</b><br><small>{d[2]}</small></td><td>{d[5]}</td></tr>' for i, d in enumerate(designs))

html = f'''<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>Atithi TV — ডিজাইন ক্যাটালগ</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;600;700;800&family=Inter:wght@400;600;700;800&display=swap">
<style>
@page {{ size: A4 landscape; margin: 0; }}
*{{box-sizing:border-box;margin:0}}
body{{font-family:Inter,"Noto Sans Bengali",sans-serif;color:#1c2233;-webkit-print-color-adjust:exact;print-color-adjust:exact}}
.page{{width:297mm;height:210mm;position:relative;overflow:hidden;page-break-after:always;padding:9mm 10mm}}
.page:last-child{{page-break-after:auto}}
.ft{{position:absolute;left:10mm;right:10mm;bottom:5mm;display:flex;justify-content:space-between;font-size:8pt;color:#8a93a6}}
/* cover */
.cover{{background:#05070f;color:#eef2ff;padding:0}}
.cover .g1,.cover .g2{{position:absolute;border-radius:50%;filter:blur(70px);opacity:.5}}
.cover .g1{{width:140mm;height:140mm;background:#22d3ee;left:-50mm;top:-50mm}}.cover .g2{{width:150mm;height:150mm;background:#8b5cf6;right:-50mm;bottom:-60mm}}
.cover .in{{position:relative;height:100%;display:flex;padding:18mm}}
.cover .l{{width:110mm;display:flex;flex-direction:column;justify-content:center}}
.cover .l img{{width:46mm;height:46mm;border-radius:7mm;margin-bottom:10mm}}
.cover h1{{font-size:34pt;line-height:1.15}}
.cover p{{font-size:13pt;color:#b8c2dc;margin-top:5mm;line-height:1.6}}
.cover .chips{{display:flex;gap:3mm;margin-top:8mm;flex-wrap:wrap}}.cover .chips span{{border:1px solid rgba(34,211,238,.5);color:#67e8f9;border-radius:99px;padding:1.4mm 4mm;font-size:10pt}}
.cover .r{{flex:1;display:grid;grid-template-columns:1fr 1fr;gap:3mm;align-content:center;margin-left:8mm}}
.cover .r img{{width:100%;border-radius:2mm;box-shadow:0 3mm 8mm rgba(0,0,0,.5)}}
/* intro */
h2{{font-size:20pt;margin-bottom:4mm}}
.lead{{font-size:11.5pt;color:#39425a;line-height:1.6;margin-bottom:5mm}}
.cols{{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5mm}}
.box{{border:1px solid #e3e7ef;border-radius:3mm;padding:5mm;background:#fafbfe;font-size:10.3pt;line-height:1.6;color:#39425a}}
.box h3{{font-size:12.5pt;color:#1c2233;margin-bottom:2mm;display:flex;align-items:center;gap:2.5mm}}
.box ul{{padding-left:5mm}}
.sw{{display:inline-block;width:7mm;height:4.5mm;border-radius:1mm}}
.sw.s{{border:2px dashed #ff2d87;background:rgba(255,45,135,.12)}}.sw.q{{border:2px dashed #00b3ff;background:rgba(0,179,255,.12)}}
/* design pages */
.dp{{padding:7mm 10mm}}
.hd{{display:flex;align-items:center;gap:4mm;height:12mm}}
.no{{min-width:12mm;height:12mm;border-radius:3mm;display:grid;place-items:center;font-weight:800;font-size:14pt;color:#111;padding:0 2mm}}
.hd .t{{font-size:17pt;font-weight:800}}.hd .t span{{font-weight:500;color:#6b7487;font-size:12pt}}
.sp{{flex:1}}
.lg{{display:flex;align-items:center;gap:2.5mm;font-size:9.5pt;color:#39425a}}
.lg i{{display:inline-block;width:6mm;height:4mm;border-radius:1mm;margin-left:3mm}}.lg i.s{{border:2px dashed #ff2d87}}.lg i.q{{border:2px dashed #00b3ff}}
.shot{{position:relative;width:{IMGW}mm;height:{IMGH}mm;margin-top:3mm;border-radius:2.5mm;overflow:hidden;box-shadow:0 2mm 6mm rgba(10,15,30,.25)}}
.shot img{{width:100%;height:100%;display:block}}
.z{{position:absolute;border-radius:6px}}
.z.slide{{border:3px dashed #ff2d87;background:rgba(255,45,135,.10)}}
.z.qr{{border:3px dashed #00b3ff;background:rgba(0,179,255,.10)}}
.z span{{position:absolute;left:-3px;top:-24px;font-size:9pt;font-weight:800;color:#fff;padding:1px 8px;border-radius:5px 5px 5px 0;white-space:nowrap}}
.z.slide span{{background:#ff2d87}}.z.qr span{{background:#00b3ff}}
.info{{display:grid;grid-template-columns:1.25fr 1fr 1.25fr;gap:5mm;margin-top:3.5mm;font-size:9.4pt;line-height:1.5;color:#39425a}}
.info b{{display:block;color:#1c2233;font-size:10pt;margin-bottom:.6mm}}
table{{width:100%;border-collapse:collapse;font-size:10.5pt}}
td{{border-bottom:1px solid #e3e7ef;padding:2.3mm 3mm;vertical-align:top}}
td small{{color:#6b7487}}
</style></head><body>
<section class="page cover"><div class="g1"></div><div class="g2"></div><div class="in">
  <div class="l"><img src="logo.webp"><h1>টিভির হোম স্ক্রিন<br>ডিজাইন ক্যাটালগ</h1>
    <p>আপনার হোটেলের পরিচয়ের সাথে মিলিয়ে অতিথির টিভির প্রথম পর্দা বেছে নিন। প্রতিটি পাতায় দেখানো আছে QR কোড আর প্রোমো স্লাইড কোথায় বসবে।</p>
    <div class="chips"><span>১০টি ডিজাইন</span><span>বাংলা ও ইংরেজি</span><span>atithitv.com</span></div></div>
  <div class="r"><img src="a-golden.jpg"><img src="c-heritage.jpg"><img src="b-aurora.jpg"><img src="g-cinema.jpg"><img src="d-ocean.jpg"><img src="h-garden.jpg"></div>
</div></section>
<section class="page">
  <h2>সব ডিজাইনেই যা থাকে</h2>
  <p class="lead">ডিজাইন শুধু চেহারা বদলায় — কাজ একই থাকে। যে ডিজাইনই বাছেন, অতিথি একই সুবিধা পাবেন, আর অ্যাডমিন প্যানেল থেকে সব আগের মতোই চালাবেন।</p>
  <div class="cols">
    <div class="box"><h3>👋 অতিথির জন্য</h3><ul><li>নাম ধরে স্বাগতম (চেক-ইনের সাথে সাথে)</li><li>রুম নম্বর, Wi-Fi ও পাসওয়ার্ড, চেক-আউটের সময়</li><li>ঘড়ি ও আবহাওয়া</li><li>লাইভ টিভি, YouTube, Netflix, Prime Video, ফোন থেকে টিভিতে</li><li>রুম সার্ভিস অর্ডার, আমার বিল, হোটেল সেবা, আশপাশে ঘোরার জায়গা</li><li>বাংলা / English এক চাপে</li></ul></div>
    <div class="box"><h3><span class="sw q"></span> QR কোড</h3><ul><li><b>Wi-Fi QR:</b> ফোনের ক্যামেরায় স্ক্যান করলেই হোটেলের Wi-Fi-তে যুক্ত — পাসওয়ার্ড টাইপ করতে হয় না।</li><li><b>মেনু ও বিল QR:</b> অতিথি নিজের ফোনে মেনু দেখে অর্ডার দেন, চলতি বিল দেখেন।</li><li>QR নিজে থেকে তৈরি হয়; অ্যাডমিন প্যানেল → কনটেন্ট থেকে চালু/বন্ধ করা যায়।</li><li>ক্যাটালগে <b>নীল দাগ</b> = QR-এর জায়গা।</li></ul></div>
    <div class="box"><h3><span class="sw s"></span> প্রোমো স্লাইড</h3><ul><li>হোটেলের অফার, বুফে, স্পা, প্যাকেজ বা অন্য কোম্পানির বিজ্ঞাপন — ছবি আর লেখা।</li><li>কয়েক সেকেন্ড পর পর নিজে বদলায়; রিমোট কিছুক্ষণ না চাপলে পুরো পর্দায় স্লাইডশো।</li><li>অ্যাডমিন প্যানেল → কনটেন্ট → প্রোমো স্লাইড থেকে ছবি দিন — সব টিভিতে সাথে সাথে।</li><li>ক্যাটালগে <b>গোলাপি দাগ</b> = স্লাইডের জায়গা।</li></ul></div>
  </div>
  <div class="box" style="margin-top:5mm"><h3>🎨 আপনার হোটেলের মতো করে</h3>হোটেলের নাম, লোগো, ব্যাকগ্রাউন্ড ছবি, স্বাগত-বার্তা আর রঙ আপনার মতো বসানো যায়। ছবির নমুনা তথ্য (Hotel Sea Pearl, Mr. Rahman) শুধু দেখানোর জন্য — আপনার টিভিতে আপনার হোটেল ও অতিথির নাম আসবে। পছন্দের ডিজাইনের নম্বর জানালেই সেটা আপনার সব টিভিতে চালু করা হবে — আলাদা যন্ত্র লাগবে না।</div>
  <div class="ft">অতিথি টিভি · ডিজাইন ক্যাটালগ<span>২</span></div>
</section>
{''.join(pages)}
<section class="page">
  <h2>এক নজরে তুলনা</h2>
  <table><tr><td><b>নং</b></td><td><b>ডিজাইন</b></td><td><b>কাদের জন্য সবচেয়ে ভালো</b></td></tr>{table}</table>
  <p class="lead" style="margin-top:5mm">পছন্দের ডিজাইনের নম্বর জানান — atithitv.com থেকে “ফ্রি ডেমো” ফর্মে, বা আপনার অ্যাকাউন্ট ম্যানেজারকে।</p>
  <div class="ft">অতিথি টিভি · ডিজাইন ক্যাটালগ<span>{len(designs) + 3}</span></div>
</section>
</body></html>'''
open(os.path.join(D, 'catalog.html'), 'w', encoding='utf-8').write(html)
print('ok', len(designs))
