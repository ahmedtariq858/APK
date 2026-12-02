# অতিথি টিভি প্রোমো ভিডিও (স্ক্রিন রেকর্ডিং + মিউজিক)

আসল টিভি স্ক্রিন, এডমিন প্যানেল আর ফোনের পাতা রেকর্ড করে ক্যাপশন আর মিউজিকসহ ভিডিও বানায়।
মিউজিক `music.py` নিজে কম্পোজ করে (কোনো স্যাম্পল নেই, কপিরাইট-মুক্ত)।

Node.js, Playwright, Python 3 + numpy আর ffmpeg লাগবে। স্লাইডের ছবিগুলো (hotel demo slides) একটা ফোল্ডারে রাখুন।

```bash
cd ../../server && DATA_DIR=/tmp/promo-data PORT=8099 npm start          # অন্য টার্মিনালে, খালি ডেটা দিয়ে
ffmpeg -f lavfi -i "mandelbrot=s=1280x720:rate=25" -t 14 -pix_fmt yuv420p demo.mp4   # শোরুমের ডেমো ভিডিও
node seed.js http://127.0.0.1:8099 <slides-folder> demo.mp4 data.json   # ডেমো হোটেল, সাইনেজ, শোরুম
node record.js http://127.0.0.1:8099 data.json raw                      # ~৩ মিনিট রেকর্ড
python3 music.py music.wav 200                                          # ব্যাকগ্রাউন্ড মিউজিক
python3 mix.py raw/timing.json music.wav atithi-tv-promo.mp4
```

ক্যাপশন বা দৃশ্যের ক্রম বদলাতে `record.js` এডিট করুন।
