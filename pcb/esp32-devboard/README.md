# ESP32 Dev Board v1.0

২ লেয়ারের ESP32 ডেভেলপমেন্ট বোর্ড, 32 × 62 mm। KiCad 7 বা নতুন ভার্সনে `esp32-devboard.kicad_pro` খুলুন।

| ফাইল | কাজ |
|---|---|
| `esp32-devboard.kicad_sch` / `schematic.pdf` | সার্কিট |
| `esp32-devboard.kicad_pcb` / `preview.png` | PCB |
| `production/gerbers.zip` | PCB অর্ডারের ফাইল |
| `production/bom.csv`, `production/cpl.csv` | অ্যাসেম্বলির ফাইল (পার্টস তালিকা ও অবস্থান) |
| `production/drc-report.txt` | KiCad DRC রিপোর্ট |

## ব্যবহারের সতর্কতা
- সব GPIO 3.3V, 5V দেওয়া যাবে না।
- IO34, IO35, IO36, IO39 শুধু ইনপুট।
- IO12 বুটের সময় HIGH থাকলে বোর্ড চালু হবে না।
- 5V পিনে সর্বোচ্চ 5.5V দিন।

## অর্ডারের আগে
- LCSC পার্ট নম্বরগুলো মিলিয়ে নিন। SW1, SW2, J2, J3-এর নম্বর দেওয়া নেই।
- অ্যাসেম্বলি প্রিভিউতে U1, U2, U3, U4, Q1, Q2, D1, J1-এর দিক মিলিয়ে নিন।
- এই ডিজাইন বাস্তবে বানিয়ে পরীক্ষা করা হয়নি।
