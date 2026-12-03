# টিভির হোম স্ক্রিন — ডিজাইন ক্যাটালগ

`Atithi-TV-Design-Catalog.pdf` — গ্রাহককে দেখানোর ১৩ পাতার ক্যাটালগ: বর্তমান ডিজাইন + ৯টি নতুন ডিজাইন, প্রতিটিতে QR কোড (নীল দাগ) আর প্রোমো স্লাইড (গোলাপি দাগ) কোথায় বসবে।

- `designs/*.html` — প্রতিটি ডিজাইনের নমুনা (1920×1080)। ছবি বানাতে: `node designs/shot.js a-golden …`
- `zones.json` — QR ও স্লাইডের জায়গা (`designs/measure.js` দিয়ে মাপা; বর্তমান ডিজাইনের জন্য সার্ভার চালু থাকতে হয়)
- `build_catalog.py` → `catalog.html`, তারপর `node designs/pdf.js` (catalog.html-এর পাশে রাখুন) → PDF
