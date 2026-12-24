# Rongtant: বাংলা WooCommerce থিম

ইনস্টলের ফাইল: `rongtant.zip`। সোর্স কোড: `rongtant/`।

## নতুন ক্লায়েন্টের সাইট বসানো
1. হোস্টিংয়ে WordPress ইনস্টল করুন। Settings > General থেকে ভাষা বাংলা ও Timezone ঢাকা দিন।
2. Plugins > Add New থেকে **WooCommerce** ইনস্টল ও চালু করুন।
3. Appearance > Themes > Add New > Upload Theme থেকে `rongtant.zip` দিন, তারপর Activate।
4. Appearance > **দোকান সেটআপ** খুলে ডেলিভারি চার্জ লিখে "সেটআপ চালান" চাপুন।
5. Appearance > Customize > **দোকানের সাজ** থেকে রং, লেখা, ছবি ও WhatsApp নম্বর দিন। লোগো Site Identity-তে।
6. Products থেকে ক্লায়েন্টের পণ্য তুলুন। ছবি ৪:৫ মাপের (যেমন ৮০০×১০০০) হলে ভালো।
7. একটি পরীক্ষামূলক অর্ডার দিন, WooCommerce > Orders-এ এসেছে কি না দেখুন।
8. নমুনা পণ্য যোগ করে থাকলে "দোকান সেটআপ" থেকে মুছুন।
9. WooCommerce > Settings > Site visibility থেকে **Live** করুন। নতুন দোকান শুরুতে "Coming soon" থাকে।

## থিমে যা নেই, প্লাগইন লাগবে
- বিকাশ, নগদ বা কার্ড পেমেন্ট
- কুরিয়ারে বুকিং (Steadfast, Pathao, RedX)
- Meta Pixel ও Conversions API
- ব্যাকআপ ও নিরাপত্তা

লাইভ করার আগে প্রতিটি প্লাগইন দিয়ে একটি করে অর্ডার পরীক্ষা করুন।

## জানা দরকার
- ছোট চেকআউট ফর্ম চলে শুধু যখন দোকান কেবল বাংলাদেশে বিক্রি করে এবং চেকআউট পাতায় `[woocommerce_checkout]` থাকে। সেটআপ দুটোই করে দেয়।
- ডেলিভারি চার্জ বদলাতে: WooCommerce > Settings > Shipping। হোম পেজের লেখা আলাদা, "দোকানের সাজ" থেকে বদলান।
- WooCommerce আপডেটের পর একটি অর্ডার দিয়ে দেখে নিন।

পরীক্ষা করা হয়েছে WordPress 7.2, WooCommerce 11.4.1 ও PHP 8.3-এ। থিম GPL-2.0-or-later, Anek Bangla ফন্ট SIL OFL (`assets/FONT-LICENSE.txt`)।
