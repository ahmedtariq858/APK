/* Admin panel language: বাংলা (default) or English.
 * The panel is written in Bangla; with English chosen, every label, button, dialog, toast and server
 * message is translated in place as it appears (MutationObserver). Data (hotel, guest, menu names)
 * is left alone: single words are only replaced when they are the whole text of an element.
 * Elements with data-notr are never translated. */
(function () {
  var LANG = 'bn';
  LANG = 'en'; // English unless Bangla was chosen with the language button
  try { if (localStorage.getItem('admin.lang') === 'bn') LANG = 'bn'; } catch (e) { /* storage blocked */ }
  window.ADMIN_LANG = LANG;
  window.setAdminLang = function (l) { try { localStorage.setItem('admin.lang', l); } catch (e) { /* ignore */ } location.reload(); };
  document.documentElement.lang = LANG;
  var EN = LANG === 'en';

  var D = {
    // ---- login, header, navigation
    'অ্যাডমিন প্যানেলে লগইন করুন': 'Sign in to the admin panel', 'ইউজারনেম': 'Username', 'পাসওয়ার্ড': 'Password', 'লগইন': 'Sign in',
    'লগআউট': 'Sign out', 'মেনু': 'Menu', 'সার্ভারের সাথে লাইভ সংযোগ': 'Live connection to the server', 'Atithi TV · অ্যাডমিন': 'Atithi TV · Admin',
    '🏨 সব গ্রাহক': '🏨 All customers', 'সব গ্রাহক': 'All customers', 'ড্যাশবোর্ড': 'Dashboard', '📺 সাইনেজ (প্লেলিস্ট)': '📺 Signage (playlists)',
    '🛒 শোরুম ডেমো': '🛒 Showroom demo', 'চেক-ইন': 'Check-in', 'চেক-আউট': 'Check-out', 'অর্ডার': 'Orders', 'বার্তা ও নোটিশ': 'Messages & notices',
    'রুম সার্ভিস মেনু': 'Room-service menu', 'কনটেন্ট': 'Content', 'টিভি নিয়ন্ত্রণ': 'TV control', 'রিপোর্ট ও ইনভয়েস': 'Reports & invoices',
    'ইউজার ও লগ': 'Users & log', 'সুপার অ্যাডমিন': 'Super admin', 'ম্যানেজার / মালিক': 'Manager / owner', 'রিসেপশন': 'Reception',
    'কিচেন / রুম সার্ভিস': 'Kitchen / room service', 'টেকনিশিয়ান': 'Technician', 'পাসওয়ার্ড বদলান': 'Change password',
    'বর্তমান পাসওয়ার্ড': 'Current password', 'নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)': 'New password (at least 6 characters)',
    'পাসওয়ার্ড বদলানো হয়েছে': 'Password changed', 'বাতিল': 'Cancel', 'সেভ': 'Save', 'হ্যাঁ': 'Yes', 'ঠিক আছে': 'OK', 'বন্ধ করুন': 'Close',
    'মুছুন': 'Delete', 'বদলান': 'Edit', 'যোগ': 'Add', 'যোগ / বদলান': 'Add / change', 'সরান': 'Remove', '✕ সরান': '✕ Remove', 'লোড হচ্ছে…': 'Loading…',
    'ত্রুটি': 'Error', 'নেই': 'None', 'কখনো না': 'never', 'সেকেন্ড আগে': 'seconds ago', 'মিনিট আগে': 'min ago', 'ঘণ্টা আগে': 'hours ago', 'দিন আগে।': 'days ago.',

    // ---- customers (super admin)
    '👉 ড্যাশবোর্ড, চেক-ইন, কনটেন্ট, সাইনেজ, টিভি নিয়ন্ত্রণ ইত্যাদি পাতা দেখতে নিচের তালিকা থেকে কোনো গ্রাহকের': '👉 To see Dashboard, Check-in, Content, Signage, TV control and the other pages, press',
    '“ঢুকুন”': '“Enter”', 'চাপুন। তখন বাম মেনুতে (ফোনে ☰) ওই গ্রাহকের সব পাতা আসবে।': 'on a customer below. Their pages then appear in the left menu (☰ on a phone).',
    'গ্রাহক': 'Customers', 'হোটেল': 'Hotel', 'টিভি অনলাইন': 'TVs online', 'রুমে অতিথি': 'Guests in rooms', 'মাসিক আয় (চালু গ্রাহক)': 'Monthly income (active)',
    'বকেয়া / মেয়াদ শেষের পথে': 'Overdue / ending soon', 'টিভি কোড': 'TV code', 'ম্যানেজার': 'Manager', 'রুম': 'Room', 'টিভি (অন/মোট)': 'TVs (on/total)',
    'অতিথি': 'Guests', 'প্যাকেজ': 'Plan', 'মেয়াদ': 'Paid until', 'অবস্থা': 'Status', 'এখন খোলা': 'open now', 'চালু': 'Active', 'বন্ধ': 'Off',
    'ঢুকুন': 'Enter', '🔗 ডেমো লিংক': '🔗 Demo link', '💳 পেমেন্ট': '💳 Payment', 'হিসাব': 'Account', 'রুম/স্ক্রিন': 'Rooms/screens', 'টিভি অন/মোট': 'TVs on/total',
    'ফি নেই': 'no fee', '/মাস': '/month', 'সীমাহীন': 'No limit', 'পর্যন্ত': 'until', 'দিন বাকি': 'days left', 'মেয়াদ শেষ ·': 'Ended ·', 'পর্যন্ত চালু': 'still on until',
    'বন্ধ (মেয়াদ শেষ)': 'Off (expired)', '🏨 হোটেল': '🏨 Hotel', '📺 ডিজিটাল সাইনেজ': '📺 Digital signage', 'নতুন গ্রাহক খুলুন': 'Add a customer', 'ধরন': 'Type',
    '— রুমের টিভি': '— room TVs', '— দোকান/রেস্টুরেন্টের স্ক্রিন': '— shop / restaurant screens', '— শোরুমের ডেমো টিভি': '— showroom demo TVs',
    'নাম': 'Name', 'রুম নম্বর (রেঞ্জ, কমা দিয়ে)': 'Room numbers (ranges, comma-separated)', 'স্ক্রিন নম্বর (যেমন 1-6)': 'Screen numbers (e.g. 1-6)',
    'মালিক/ম্যানেজারের ইউজারনেম': 'Owner / manager username', 'পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)': 'Password (at least 6 characters)', 'মালিকের নাম': 'Owner name',
    'নোট (ফোন, ঠিকানা)': 'Note (phone, address)', 'প্যাকেজের নাম': 'Plan name', 'মাসিক ফি (৳)': 'Monthly fee (৳)',
    'প্রথম মেয়াদ (দিন) — খালি রাখলে সীমাহীন': 'First period (days) — empty = no limit', 'হোটেল খুলুন': 'Create',
    'হোটেল খুললে নিজে থেকেই রুম, নমুনা মেনু আর একটা টিভি কোড তৈরি হয়। মালিককে ইউজারনেম, পাসওয়ার্ড আর অ্যাডমিন প্যানেলের ঠিকানা দিন; টিভি বসানোর সময় টিভি-অ্যাডমিনে টিভি কোড দিতে হবে।':
      'Creating a customer sets up its rooms, a sample menu and a TV code. Give the owner the username, password and the admin panel address; enter the TV code in the TV-admin menu when installing each TV.',
    'মালিককে এগুলো দিন:': 'Give the owner:', 'অ্যাডমিন প্যানেল:': 'Admin panel:', 'টিভি কোড:': 'TV code:', 'ইউজারনেম:': 'Username:', 'পাসওয়ার্ড:': 'Password:',
    'নোট': 'Note', 'চালু (বন্ধ করলে মালিক লগইন করতে পারবেন না, টিভি সংযোগ পাবে না)': 'Active (when off, the owner cannot sign in and TVs do not connect)',
    'নতুন টিভি কোড বানান (পুরোনো কোডের টিভিগুলো আবার সেট করতে হবে)': 'Make a new TV code (TVs with the old code must be set up again)',
    'মেয়াদ শেষের তারিখ (খালি = সীমাহীন; পেমেন্ট নিলে নিজে বাড়ে)': 'Paid until (empty = no limit; payments extend it)',
    'মালিকের পাসওয়ার্ড বদলাতে: “ঢুকুন” → ইউজার ও লগ।': 'To change the owner’s password: “Enter” → Users & log.',
    'পেমেন্ট নিন:': 'Take a payment:', 'বর্তমান মেয়াদ:': 'Current period:', '— নতুন মাস': '— new months', 'এই তারিখের পর থেকে': 'after this date', 'আজ থেকে': 'from today',
    'যোগ হবে।': 'will be added.', 'কত মাসের': 'Months', 'মাস': 'months', 'মেয়াদ বাড়াবেন না (শুধু টাকা জমা)': 'Do not extend (record money only)', 'টাকা (৳)': 'Amount (৳)',
    'নোট (বিকাশ/নগদ/ব্যাংক, ট্রানজেকশন আইডি)': 'Note (bKash/Nagad/bank, transaction ID)', 'পেমেন্ট সেভ': 'Save payment', '✔ পেমেন্ট সেভ হয়েছে — নতুন মেয়াদ': '✔ Payment saved — paid until',
    'হিসাব:': 'Account:', '· মোট জমা:': '· total paid:', 'তারিখ': 'Date', 'টাকা': 'Amount', 'মেয়াদ পর্যন্ত': 'Paid until', 'রসিদ': 'Receipt', 'এখনো কোনো পেমেন্ট নেই।': 'No payments yet.',
    'পেমেন্ট রসিদ #': 'Payment receipt #', 'তারিখ:': 'Date:', 'হোটেল:': 'Hotel:', 'মেয়াদ বাড়ানো': 'Extended by', 'নতুন মেয়াদ': 'Paid until', 'নোট:': 'Note:', 'গ্রহণ করেছেন:': 'Received by:',
    'অতিথি টিভি সেবা নেওয়ার জন্য ধন্যবাদ · Thank you': 'Thank you for choosing Atithi TV',
    'ডেমো লিংক:': 'Demo link:', 'হোটেল মালিককে এই মেসেজ পাঠান। লিংক খুললে তার ল্যাপটপে হোটেলের টিভি স্ক্রিন আর একটা রিমোট আসবে — টিভি বা অ্যাপ লাগবে না।':
      'Send this message to the hotel owner. The link opens the hotel’s TV screen with a remote on their laptop — no TV or app needed.',
    'মেয়াদ:': 'Paid until:', 'লিংক': 'Link', 'মেসেজ': 'Message', '📋 মেসেজ কপি': '📋 Copy message', 'WhatsApp-এ পাঠান': 'Send on WhatsApp', 'নিজে খুলে দেখুন': 'Open it yourself',
    '✔ কপি হয়েছে': '✔ Copied', '🌐 ওয়েবসাইটের ডেমো অনুরোধ': '🌐 Demo requests from the website', 'টি নতুন': ' new',
    'atithitv.com-এর “ফ্রি ডেমো” ফর্ম থেকে আসা অনুরোধ। যোগাযোগ শেষ হলে “হয়ে গেছে” চাপুন।': 'Requests from the “free demo” form on atithitv.com. Press “Done” once you have contacted them.',
    'সময়': 'Time', 'হোটেল / প্রতিষ্ঠান': 'Hotel / business', 'ফোন / ইমেইল': 'Phone / email', 'শহর': 'City', 'বার্তা': 'Message', '✔ হয়ে গেছে': '✔ Done', 'আবার খুলুন': 'Reopen',
    'এখনো কোনো অনুরোধ আসেনি।': 'No requests yet.', 'ব্যাকআপ': 'Backup', 'শেষ ডাউনলোড:': 'Last download:', 'এখনো কখনো ব্যাকআপ ডাউনলোড করা হয়নি।': 'A backup has never been downloaded.',
    'শেষ ব্যাকআপ': 'Last backup', 'সপ্তাহে অন্তত একবার ডাউনলোড করে নিজের কম্পিউটার বা Google Drive-এ রাখুন।': 'Download one at least once a week and keep it on your computer or Google Drive.',
    '⬇ পূর্ণ ব্যাকআপ ডাউনলোড (সব হোটেলের তথ্য + ছবি)': '⬇ Download a full backup (all customers + images)',
    'সার্ভার চালু থাকে, টিভি বা হোটেলের কাজ থামে না। ফাইলটা (.tar.gz) নিরাপদে রাখুন — এতে সব হোটেলের অতিথি, অর্ডার ও ইনভয়েসের তথ্য আছে।':
      'The server keeps running; TVs and hotels are not interrupted. Keep the file (.tar.gz) safe — it holds every hotel’s guests, orders and invoices.',
    'সার্ভারের নিজের দৈনিক ব্যাকআপ (শুধু ডাটাবেস, শেষ ১৪ দিন)': 'The server’s own daily backups (database only, last 14 days)', 'ডাউনলোড': 'Download', 'এখনো নেই।': 'None yet.',
    'ব্যাকআপ তৈরি হচ্ছে — কয়েক সেকেন্ডে ডাউনলোড শুরু হবে': 'Preparing the backup — the download starts in a few seconds',
    'ক্লাউড ব্যাকআপ চালু নেই।': 'Cloud backup is off.', 'ব্যাকআপ শুধু এই সার্ভারের ডিস্কে আছে — ডিস্ক নষ্ট হলে সব হারাবে।': 'Backups are only on this server’s disk — if the disk fails, everything is lost.',
    '🔑 এনক্রিপশন চাবি বানান': '🔑 Make an encryption key', '☁ এখনই ক্লাউডে ব্যাকআপ': '☁ Back up to the cloud now', 'ক্লাউডের ব্যাকআপ দেখুন / ফেরান': 'Cloud backups / restore',
    '☁ এখনো ক্লাউডে কোনো ব্যাকআপ হয়নি।': '☁ No cloud backup yet.', 'শেষ চেষ্টা ব্যর্থ': 'Last attempt failed', '⤴ ফাইল থেকে ফেরান': '⤴ Restore from a file',
    'ফাইলে সব হোটেলের অতিথি, অর্ডার ও ইনভয়েসের তথ্য আছে — নিরাপদে রাখুন।': 'The file holds every hotel’s guests, orders and invoices — keep it safe.',
    'মাঝে মাঝে নিজের কম্পিউটারেও একটা রাখুন।': 'Keep one on your own computer now and then.', 'হাতে কখনো ব্যাকআপ ডাউনলোড করা হয়নি।': 'A backup has never been downloaded by hand.',
    'সার্ভারের নিজের দৈনিক কপি (শুধু ডাটাবেস, শেষ ১৪ দিন)': 'The server’s own daily copies (database only, last 14 days)', '🛟 ফেরানোর আগের কপি': '🛟 Copy from before a restore',
    'ফেরান': 'Restore', 'দৈনিক': 'Daily', 'মাসিক': 'Monthly', 'আকার': 'Size',
    'ক্লাউডে এখনো কোনো ব্যাকআপ নেই।': 'No backups in the cloud yet.', 'ব্যাকআপ পরীক্ষা করা হচ্ছে…': 'Checking the backup…', '✔ ব্যাকআপ ঠিক আছে': '✔ The backup is fine',
    '⚠ এই ব্যাকআপ ফেরাবেন?': '⚠ Restore this backup?', 'ব্যাকআপের সময়': 'Backup time', 'শেষ কাজ (বিল/অর্ডার)': 'Last activity (bill/order)', 'ছবি/ফাইল': 'Images/files',
    'আপনার পাসওয়ার্ড': 'Your password', 'নিশ্চিত করতে লিখুন:': 'To confirm, type:', '✔ ক্লাউডে ব্যাকআপ হয়েছে': '✔ Backed up to the cloud',
    '🔑 এনক্রিপশন চাবি': '🔑 Encryption key', 'কপি করেছি': 'I have copied it',
    'সাপোর্ট নম্বর': 'Support number', 'হোটেলের মেয়াদ শেষের বার্তায় এই নম্বর দেখাবে': 'Shown in the “subscription ending” message to hotels', '✔ সেভ হয়েছে': '✔ Saved',
    'সব হোটেলের জন্য একটাই APK — নতুন ভার্সন আপলোড করতে যেকোনো হোটেলে ঢুকে “টিভি নিয়ন্ত্রণ” পাতায় যান।': 'One APK for every customer — to upload a new version, enter any hotel and open “TV control”.',
    '⏳ আপনার অতিথি টিভি সেবার মেয়াদ': '⏳ Your Atithi TV subscription ends on', 'তারিখে শেষ হবে (': '(', 'দিন বাকি)।': 'days left).', '⚠ সেবার মেয়াদ': '⚠ The subscription ended on',
    'তারিখে শেষ হয়েছে।': '.', 'তারিখের পর অ্যাডমিন প্যানেল আর রুম সার্ভিস অর্ডার বন্ধ হয়ে যাবে।': 'the admin panel and room-service orders stop.', 'নবায়নের জন্য যোগাযোগ:': 'To renew, contact:',
    'সেবার মেয়াদ শেষ': 'Subscription ended',
    'টিভিগুলো হোটেলের স্ক্রিন দেখাতে থাকবে, কিন্তু রুম সার্ভিস অর্ডার আর এই প্যানেল নবায়নের পর আবার চালু হবে। সব তথ্য নিরাপদে থাকবে।':
      'The TVs keep showing the hotel screen; room-service orders and this panel return after renewal. All data is kept safe.',

    // ---- dashboard
    'সতর্কবার্তা:': 'Alerts:', 'দেখা হয়েছে': 'Seen', 'টিভি অফলাইন': 'TVs offline', 'চলমান অর্ডার': 'Active orders', 'মোট স্ক্রিন': 'Screens', 'ফ্লোর': 'Floor', 'গ্রুপ': 'Group',
    'খালি': 'empty', '● অনলাইন': '● online', '● অফলাইন ·': '● offline ·', 'টিভি যুক্ত হয়নি': 'no TV yet', 'স্ক্রিন': 'Screen',
    'যে টিভির রুম নম্বর তালিকায় নেই': 'TVs whose room is not on the list',
    'সবুজ = টিভি গত ২ মিনিটে সংকেত পাঠিয়েছে। রুমে ক্লিক করলে চেক-ইন বা চেক-আউট খোলে।': 'Green = the TV checked in during the last 2 minutes. Click a room to check in or check out.',
    '⚠ টিভি-অ্যাডমিন পিন এখনো ১২৩৪।': '⚠ The TV-admin PIN is still 1234.', 'থেকে বদলান।': 'to change it.',

    // ---- check-in / check-out
    'রুম নম্বর': 'Room number', '(আছেন)': '(occupied)', 'অতিথির নাম': 'Guest name', 'ভাষা': 'Language', 'বাংলা': 'Bangla', 'চেক-আউটের তারিখ ও সময়': 'Check-out date & time',
    'রুম ভাড়া প্রতি রাত (৳) — ঐচ্ছিক, দিলে টিভির বিলে ও ইনভয়েসে যোগ হবে': 'Room rate per night (৳) — optional; added to the TV bill and the invoice',
    'সেভ করার সাথে সাথে টিভিতে নাম ওঠে। ড্যাশবোর্ডে রুমটা সবুজ থাকলে টিভি নতুন নাম পেয়েছে।': 'The name appears on the TV as soon as you save. If the room is green on the dashboard, the TV has it.',
    'আছেন। নতুন অতিথি দিয়ে বদলাবেন?': 'is in this room. Replace with the new guest?', ': টিভিতে নাম পাঠানো হয়েছে': ': name sent to the TV',
    '-এর টিভি এখন অফলাইন, চালু হলে নাম পাবে': '’s TV is offline — it gets the name when it is back on', '✔ সেভ হয়েছে — রুম': '✔ Saved — room', '✔ রুম': '✔ Room',
    '— রুম বাছুন —': '— choose a room —', 'এখন কোনো রুমে অতিথি নেই।': 'No room has a guest right now.', '· চেক-ইন': '· check-in', '· চেক-আউট': '· check-out',
    'বিলে যোগ করার মতো রুম সার্ভিস অর্ডার': 'Room-service orders to bill', 'কোনো অপরিশোধিত অর্ডার নেই।': 'No unpaid orders.', 'মোট': 'Total', 'মোট বিল:': 'Total bill:',
    'রুম রিসেট (চেক-আউট)': 'Reset room (check-out)',
    'রিসেট করলে টিভিতে নাম মুছে “সম্মানিত অতিথি” আসবে, অর্ডারগুলো বিলে যোগ হয়েছে বলে চিহ্নিত হবে, আর YouTube ও Netflix-এর লগইন মোছা হবে।':
      'Resetting shows “Valued guest” on the TV, marks the orders as billed and clears YouTube and Netflix sign-ins.',
    'চেক-আউট করবেন? মোট বিল': 'Check out? Total bill', 'রিসেট হয়েছে': 'reset', '✔ রিসেট হয়েছে — টিভি অফলাইন, চালু হলে লগইন মোছা হবে': '✔ Reset — the TV is offline; sign-ins are cleared when it is back on',
    'তৈরি হয়েছে (': 'created (', ')। এখন প্রিন্ট করবেন?': '). Print it now?', 'প্রিন্ট': 'Print',

    // ---- orders
    'চলমান': 'Active', 'সব (শেষ ২০০)': 'All (last 200)', 'নতুন': 'New', 'তৈরি হচ্ছে': 'Preparing', 'পৌঁছানো': 'Delivered', 'পৌঁছানো হয়েছে': 'Delivered', 'তৈরি শুরু': 'Start preparing',
    'অর্ডারটি বাতিল করবেন?': 'Cancel this order?', 'কোনো অর্ডার নেই': 'No orders', 'কোনো অর্ডার নেই।': 'No orders.', 'নতুন অর্ডার এলে শব্দ হবে — এই পাতা খোলা রাখুন।': 'New orders ring — keep this page open.',
    'থেকে নতুন অর্ডার —': '— new order:', '🔔 রুম': '🔔 Room', '· বিলে যোগ': '· billed', 'খাবার': 'Items', 'নোট': 'Note',

    // ---- notices
    'কাকে পাঠাবেন': 'Send to', 'সব টিভি': 'All TVs', 'একটা ফ্লোর': 'One floor', 'একটা রুম': 'One room', 'ফ্লোর / রুম নম্বর': 'Floor / room number', 'চলমান বার (নিচে)': 'Ticker (bottom bar)',
    'পুরো পর্দার পপ-আপ': 'Full-screen pop-up', 'শুরু (খালি = এখনই)': 'Starts (empty = now)', 'শেষ (খালি = যতক্ষণ না মোছেন)': 'Ends (empty = until deleted)', 'বাংলা লেখা': 'Bangla text',
    'পাঠান': 'Send', 'নোটিশের তালিকা': 'Notices', 'লক্ষ্য': 'Target', 'লেখা': 'Text', 'শুরু': 'Start', 'শেষ': 'End', 'কোনো নোটিশ নেই।': 'No notices.', 'চলমান বার': 'Ticker', 'পপ-আপ': 'Pop-up',
    'এখনই': 'now', 'চলছে': 'running', 'অপেক্ষায়': 'scheduled', 'নোটিশটি মুছবেন? টিভি থেকে সাথে সাথে সরে যাবে।': 'Delete this notice? It disappears from the TVs at once.',
    '✔ নোটিশ পাঠানো হয়েছে': '✔ Notice sent', 'টি টিভিতে পাঠানো হয়েছে': ' TV(s) reached', 'টি রুমে “': ' room(s): send “', '” পাঠাবেন?': '”?',

    // ---- menu
    '+ নতুন খাবার': '+ New item', 'বিভাগ': 'Category', 'দাম': 'Price', 'পাওয়া যাচ্ছে': 'Available', 'এখন পাওয়া যাচ্ছে না': 'Not available now', 'খাবার বদলান': 'Edit item', 'নতুন খাবার': 'New item',
    'নাম (বাংলা)': 'Name (Bangla)', 'বিবরণ (বাংলা)': 'Description (Bangla)', 'দাম (টাকা)': 'Price (৳)', 'ক্রম': 'Order', 'ছবি': 'Picture', 'ছবি সরান': 'Remove picture',
    'খাবারটি মেনু থেকে মুছবেন?': 'Delete this item from the menu?', '✔ মেনু সেভ হয়েছে — সব টিভিতে পৌঁছে যাচ্ছে': '✔ Menu saved — on its way to every TV', 'ছবি ৮ MB-এর বেশি': 'Picture is larger than 8 MB',

    // ---- content
    'হোটেলের নাম (বাংলা)': 'Hotel name (Bangla)', 'স্বাগত বার্তা (বাংলা)': 'Welcome message (Bangla)', 'Wi-Fi নাম': 'Wi-Fi name', 'Wi-Fi পাসওয়ার্ড': 'Wi-Fi password',
    'রিসেপশনের নম্বর': 'Reception number', 'হোটেলের ঠিকানা (ইনভয়েস ও রিপোর্টে)': 'Hotel address (invoices & reports)', 'ইমেইল (ইনভয়েসে)': 'Email (on invoices)',
    'ইনভয়েসের নিচের লেখা': 'Invoice footer', 'সাধারণ চেক-আউটের সময়': 'Usual check-out time', 'লোগো': 'Logo', 'ব্যাকগ্রাউন্ড ছবি': 'Background picture',
    'হোটেল সেবা ও সময়': 'Hotel services & hours', '+ সেবা যোগ': '+ Add service', 'আশপাশের জায়গা': 'Nearby places', '+ জায়গা যোগ': '+ Add place',
    'আবহাওয়া (টিভিতে সময়ের পাশে তাপমাত্রা)': 'Weather (temperature next to the clock)', 'শহর বাছুন': 'Choose a city', '— নিজে লিখুন —': '— type it —', 'জায়গার নাম': 'Place name',
    'অক্ষাংশ (latitude)': 'Latitude', 'দ্রাঘিমাংশ (longitude)': 'Longitude', 'অক্ষাংশ/দ্রাঘিমাংশ ঠিক নয়': 'Latitude/longitude is not valid',
    'অন্য জায়গার জন্য: Google Maps-এ আপনার জায়গায় চেপে ধরলে যে দুটো সংখ্যা আসে (যেমন 21.4272, 92.0058) সেগুলো দিন। খালি রাখলে টিভিতে তাপমাত্রা দেখাবে না। তাপমাত্রা আসে Open-Meteo থেকে, টিভিতে ইন্টারনেট লাগে।':
      'For another place: long-press your place in Google Maps and enter the two numbers it shows (e.g. 21.4272, 92.0058). Empty = no temperature on the TV. Weather comes from Open-Meteo; the TV needs internet.',
    'ঢাকা': 'Dhaka', 'চট্টগ্রাম': 'Chattogram', 'কক্সবাজার': 'Cox’s Bazar', 'সিলেট': 'Sylhet', 'শ্রীমঙ্গল': 'Sreemangal', 'খুলনা': 'Khulna', 'রাজশাহী': 'Rajshahi',
    'রংপুর': 'Rangpur', 'বরিশাল': 'Barishal', 'কুয়াকাটা': 'Kuakata',
    'প্রোমো ও বিজ্ঞাপন স্লাইড': 'Promo & ad slides',
    'হোটেলের অফার (বুফে, স্পা, প্যাকেজ) বা বাইরের কোম্পানির বিজ্ঞাপন। হোম স্ক্রিনের ডান পাশে ঘুরে ঘুরে দেখাবে, আর রিমোট কিছুক্ষণ না চাপলে পুরো স্ক্রিন জুড়ে স্লাইডশো চলবে। ছবি 16:9 (যেমন 1600×900) হলে সবচেয়ে ভালো দেখায়।':
      'Hotel offers (buffet, spa, packages) or other companies’ ads. They rotate on the right of the home screen, and play full screen when nobody touches the remote. 16:9 pictures (e.g. 1600×900) look best.',
    'ছবি নেই': 'No picture', '+ স্লাইড যোগ': '+ Add slide', 'প্রতি স্লাইড কত সেকেন্ড': 'Seconds per slide', 'রিমোট না চাপলে কত মিনিট পর স্লাইডশো (০ = বন্ধ)': 'Slideshow after how many idle minutes (0 = off)',
    'হোম স্ক্রিনেও স্লাইড দেখান': 'Show slides on the home screen too', 'টিভির ফিচার': 'TV features',
    'Wi-Fi QR কোড — অতিথি স্ক্যান করলেই ফোন Wi-Fi-তে যুক্ত হবে': 'Wi-Fi QR code — guests scan it to join the Wi-Fi',
    'মেনু QR কোড — অতিথি নিজের ফোন থেকে মেনু দেখে অর্ডার দিতে ও বিল দেখতে পারবেন (চেক-ইন থাকলে)': 'Menu QR code — guests order and see their bill on their own phone (while checked in)',
    '“আমার বিল” — টিভিতে চলতি বিল (রুম ভাড়া + রুম সার্ভিস)': '“My bill” — running bill on the TV (room rent + room service)',
    '“ফোন থেকে টিভিতে” — ফোনের ভিডিও টিভিতে দেখানোর নির্দেশনা': '“Cast to TV” — how to show phone videos on the TV',
    'লাইভ টিভি': 'Live TV', 'উৎস': 'Source', 'ইনপুট বাছাই পাতা (HDMI বক্স, টিভি চ্যানেল, AV)': 'Input picker (HDMI box, TV channels, AV)', 'সরাসরি টিভির টিউনার খুলুন': 'Open the TV tuner directly',
    'হোটেলের IPTV': 'Hotel IPTV', 'টিউনার অ্যাপের প্যাকেজ (খালি = নিজে খুঁজে নেবে)': 'Tuner app package (empty = find it)',
    'IPTV চ্যানেল — প্রতি লাইনে: নাম | স্ট্রিম URL (HLS .m3u8 বা http)': 'IPTV channels — one per line: name | stream URL (HLS .m3u8 or http)',
    'সব সেভ করুন': 'Save all', 'সেভ করলে কয়েক সেকেন্ডে সব টিভিতে পৌঁছে যায়।': 'Saved changes reach every TV within seconds.', '✔ সেভ হয়েছে — টিভিতে পাঠানো হচ্ছে': '✔ Saved — sending to the TVs',
    'রুমের তালিকা': 'Rooms', 'তালিকা থেকে মুছবেন?': 'from the list?',

    // ---- signage / showroom
    'ডিজিটাল সাইনেজ': 'Digital signage',
    'প্লেলিস্টে ছবি আর ভিডিও সাজান। সময়সূচি দিয়ে ঠিক করুন কোন সময়ে, কোন দিনে, কোন স্ক্রিনে কোন প্লেলিস্ট চলবে (যেমন সকাল ৮–১১টা নাস্তার মেনু)। কোনো নিয়ম না মিললে “মূল প্লেলিস্ট” চলে। নিচে চলমান লেখা চাইলে “বার্তা ও নোটিশ” থেকে টিকার দিন।':
      'Arrange pictures and videos in playlists. The schedule decides which playlist plays when, on which days and screens (e.g. the breakfast menu 8–11 am). When no rule matches, the “main playlist” plays. For a scrolling line at the bottom, add a ticker in “Messages & notices”.',
    'প্লেলিস্টের নাম': 'Playlist name', 'মূল প্লেলিস্ট': 'Main playlist', 'প্লেলিস্ট মুছুন': 'Delete playlist', 'প্লেলিস্টটি মুছবেন?': 'Delete this playlist?', '+ নতুন প্লেলিস্ট': '+ New playlist',
    'নতুন প্লেলিস্ট': 'New playlist', 'নামহীন': 'Untitled', 'সারাদিন': 'All day', 'সময়সূচি': 'Schedule', '+ নিয়ম যোগ': '+ Add rule',
    '“কোন স্ক্রিনে” খালি = সব স্ক্রিন; অথবা স্ক্রিন নম্বর বা গ্রুপের নাম। দিন কিছু না বাছলে = প্রতিদিন। ওপরের নিয়ম আগে দেখা হয়।':
      '“Which screen” empty = all screens; or a screen number or group name. No day chosen = every day. Rules higher up win.',
    'রবি': 'Sun', 'সোম': 'Mon', 'মঙ্গল': 'Tue', 'বুধ': 'Wed', 'বৃহঃ': 'Thu', 'শুক্র': 'Fri', 'শনি': 'Sat',
    'সেটিংস': 'Settings', 'কোণে ঘড়ি আর তাপমাত্রা দেখান': 'Show the clock and temperature in the corner', 'ভিডিওর শব্দ চালু': 'Video sound on', 'ছবি বসানো': 'Picture fit',
    'পুরো স্ক্রিন ভরাট (কিনারা কাটতে পারে)': 'Fill the screen (edges may be cut)', 'পুরো ছবি দেখান (পাশে কালো জায়গা থাকতে পারে)': 'Show the whole picture (may have black bars)',
    'সেভ করলে কয়েক সেকেন্ডে সব স্ক্রিনে পৌঁছে যায়।': 'Saved changes reach every screen within seconds.', '✔ সেভ হয়েছে — স্ক্রিনে পাঠানো হচ্ছে': '✔ Saved — sending to the screens',
    'সময়সূচিতে শুরু আর শেষ দুটো সময়ই দিন (অথবা দুটোই খালি)': 'Give both start and end times in the schedule (or leave both empty)',
    '+ ছবি / ভিডিও যোগ': '+ Add pictures / videos', 'MP4 ভিডিও (২০০ MB পর্যন্ত) বা JPG/PNG ছবি। 1920×1080 সবচেয়ে ভালো।': 'MP4 videos (up to 200 MB) or JPG/PNG pictures. 1920×1080 works best.',
    '🎬 ভিডিও': '🎬 Video', '🖼 ছবি': '🖼 Picture', 'শেষ হলে পরেরটা চলবে': 'next item plays when it ends', 'কত সেকেন্ড': 'Seconds',
    'আপলোড হচ্ছে': 'Uploading', '✔ আপলোড শেষ — সেভ করতে ভুলবেন না': '✔ Upload finished — remember to save', ': ২০০ MB-এর বেশি': ': larger than 200 MB',
    'স্ক্রিন নম্বর': 'Screen number', 'গ্রুপ / শাখা': 'Group / branch', 'অনলাইন': 'Online', 'অফলাইন ·': 'Offline ·', 'যুক্ত হয়নি': 'not connected', 'নতুন স্ক্রিন নম্বর': 'New screen number',
    'টিভি বসানোর সময় টিভি-অ্যাডমিনে (রিমোটে ↑ ↑ ↓ ↓ ← → OK) এই অ্যাকাউন্টের টিভি কোড আর স্ক্রিন নম্বর দিন।': 'When installing a TV, enter this account’s TV code and the screen number in the TV-admin menu (remote: ↑ ↑ ↓ ↓ ← → OK).',
    'শোরুম ডেমো': 'Showroom demo',
    'শোরুমের টিভিতে ডেমো ভিডিও চলবে, পাশে মডেল, দাম আর অফার দেখাবে। ক্রেতা রিমোট চাপলে টিভির নিজের ফিচার (হোম, YouTube, লাইভ টিভি) ঘুরে দেখতে পারবেন; কিছুক্ষণ কেউ না চাপলে টিভি নিজে ডেমোতে ফিরে আসবে।':
      'Showroom TVs play the demo video with the model, price and offer beside it. Customers can press the remote to try the TV (its home, YouTube, live TV); with no key pressed for a while the TV returns to the demo.',
    'ডেমো ভিডিও ও ছবি': 'Demo videos & pictures', 'কত মিনিট রিমোট না চাপলে ডেমোতে ফিরবে': 'Back to the demo after how many idle minutes', 'চলমান অফারের লেখা (খালি = বন্ধ)': 'Scrolling offer text (empty = off)',
    'ছবি/ভিডিও বসানো': 'Picture/video fit', 'পুরো স্ক্রিন ভরাট': 'Fill the screen', 'পুরো ছবি দেখান': 'Show the whole picture', 'ডেমো ভিডিওর শব্দ চালু': 'Demo video sound on',
    'প্রতিটি টিভির মডেল ও দাম': 'Model and price of each TV', 'মডেল': 'Model', 'সাইজ': 'Size', 'দাম (৳)': 'Price (৳)', 'অফার দাম (৳)': 'Offer price (৳)', 'কিস্তি': 'EMI',
    'বিশেষ অফার': 'Special offer', 'ফিচার (কমা দিয়ে)': 'Features (comma-separated)', 'শাখা / সারি': 'Branch / row',
    'স্ক্রিন যোগ বা মুছতে নিচের “স্ক্রিন” অংশ ব্যবহার করুন, তারপর পাতাটা আবার খুলুন।': 'To add or remove screens use the “Screen” section below, then reopen this page.',

    // ---- TV control
    'এই হোটেলের টিভি কোড': 'This hotel’s TV code', 'নতুন টিভি বসানোর সময় টিভি-অ্যাডমিন মেনুতে (রিমোটে ↑ ↑ ↓ ↓ ← → OK) সার্ভারের ঠিকানা': 'When installing a new TV, enter in the TV-admin menu (remote: ↑ ↑ ↓ ↓ ← → OK) the server address',
    ', এই কোড আর রুম নম্বর দিন।': ', this code and the room number.', 'নির্দেশ পাঠান': 'Send a command', 'সব বাছুন': 'Select all', 'কোনোটাই না': 'None',
    'পেজ রিলোড': 'Reload page', 'অ্যাপ রিস্টার্ট': 'Restart app', 'নতুন ভার্সন পাঠান': 'Send new version', 'অতিথির লগইন মুছুন': 'Clear guest sign-ins',
    'অফলাইন টিভি নির্দেশটা পাবে যখন আবার চালু হবে।': 'Offline TVs get the command when they are back on.', '✔ সব টিভিতে পাঠানো হয়েছে': '✔ Sent to every TV',
    'টিভি সেটিংস': 'TV settings', 'নতুন টিভি-অ্যাডমিন পিন (৪ অঙ্ক, খালি = বদলাবে না)': 'New TV-admin PIN (4 digits, empty = keep)', 'সর্বোচ্চ ভলিউম:': 'Maximum volume:',
    'লুকানো কম্বিনেশন (↑ ↓ ← → OK, ফাঁকা দিয়ে)': 'Hidden combination (↑ ↓ ← → OK, space-separated)', 'চেক-আউটে যে অ্যাপের ডেটা মোছা হবে (কমা দিয়ে)': 'Apps cleared at check-out (comma-separated)',
    'কড়া লক (Kiosk / Lock Task) — শুধু Device Owner টিভিতে কাজ করে': 'Strict lock (Kiosk / Lock Task) — Device Owner TVs only', '⚠ পিন এখনো ডেমোর ১২৩৪। নিচ থেকে বদলান।': '⚠ The PIN is still the demo 1234. Change it below.',
    'অ্যাপ আপডেট': 'App update', 'অ্যাপ আপডেট (APK) — সব হোটেলের জন্য': 'App update (APK) — for every customer', 'এখনো আপলোড হয়নি': 'not uploaded yet',
    'প্রতিটা টিভি শুধু নিজের অ্যাপের APK নেয় — “নতুন ভার্সন পাঠান” দুই ধরনের টিভিতেই ঠিক APK পাঠায়।': 'Each TV takes only its own app’s APK — “Send new version” sends the right one to both kinds.',
    'কোন অ্যাপ': 'Which app', 'APK ফাইল': 'APK file', 'আপলোড': 'Upload',
    'আপলোডের পর “নতুন ভার্সন পাঠান” চাপুন। Device Owner টিভিতে নিজে থেকে ইনস্টল হবে, অন্য টিভিতে পর্দায় “Install” চাপতে হবে।': 'After uploading press “Send new version”. Device Owner TVs install it by themselves; on others press “Install” on screen.',
    'আপলোড হচ্ছে…': 'Uploading…', '✔ APK আপলোড হয়েছে': '✔ APK uploaded', 'ফাইলের নাম আর বাছাই করা অ্যাপ মিলছে না — ঠিক অ্যাপ বাছুন': 'The file name does not match the chosen app — pick the right app',
    'টিভির তালিকা': 'TVs', 'আইপি': 'IP', 'ভার্সন': 'Version', 'শেষ সংকেত': 'Last seen', 'এখনো কোনো টিভি যুক্ত হয়নি': 'No TV connected yet',

    // ---- reports & invoices
    'আজ': 'today', 'দিনভিত্তিক আয়': 'Income by day', 'দিনে আয়': 'Income per day', 'আয়': 'Income', 'রুম সার্ভিস আয়': 'Room-service income', 'ইনভয়েসে মোট': 'Invoiced total',
    'সবচেয়ে বেশি অর্ডার': 'Most ordered', 'পরিমাণ': 'Qty', 'কোন টিভি কতক্ষণ অফলাইন ছিল': 'How long each TV was offline', 'সব টিভি অনলাইন ছিল': 'All TVs were online',
    'ঘণ্টা': 'h', 'মিনিট': 'min', '🖨 রিপোর্ট প্রিন্ট / PDF': '🖨 Print report / PDF', 'নতুন ইনভয়েস': 'New invoice', 'আগে রুম বাছুন': 'Choose a room first',
    'অতিরিক্ত লাইন — প্রতি লাইনে: বিবরণ | পরিমাণ | দর (যেমন: রুম ভাড়া | 2 | 3500)': 'Extra lines — one per line: description | qty | rate (e.g. Room rent | 2 | 3500)',
    'ছাড় (টাকা)': 'Discount (৳)', 'ইনভয়েস তৈরি ও প্রিন্ট': 'Create & print invoice',
    'রুমের অপরিশোধিত রুম সার্ভিস অর্ডারগুলো নিজে থেকে যোগ হয় আর “বিলে যোগ” হিসেবে চিহ্নিত হয়। চেক-আউটের সময়ও ইনভয়েস নিজে থেকে তৈরি হয়।':
      'The room’s unpaid room-service orders are added and marked as billed. Check-out also creates an invoice automatically.',
    'এই সময়ে অপরিশোধিত রুম সার্ভিস অর্ডার নেই।': 'No unpaid room-service orders in this period.', 'আগের ইনভয়েস': 'Earlier invoices', 'এখনো কোনো ইনভয়েস নেই।': 'No invoices yet.',
    'ইনভয়েস': 'Invoice', 'ইনভয়েস · INVOICE': 'INVOICE', 'ইনভয়েস নম্বর': 'Invoice number', 'বিবরণ': 'Description', 'দর': 'Rate', 'উপমোট': 'Subtotal', 'ছাড়': 'Discount',
    'সর্বমোট': 'Grand total', 'অতিথির স্বাক্ষর': 'Guest signature', 'হোটেলের পক্ষে': 'For the hotel', 'প্রিন্টের সময়:': 'Printed:', '🖨 প্রিন্ট': '🖨 Print', 'সময়কাল': 'Period',
    'ফোন:': 'Phone:', 'বিস্তারিত': 'Details', '৳': '৳', '— মোট': '— total',

    // ---- users & log
    '+ নতুন ইউজার': '+ New user', 'নতুন ইউজার': 'New user', 'ইউজার': 'User', 'রোল': 'Role', 'নতুন পাসওয়ার্ড (খালি = বদলাবে না)': 'New password (empty = keep)',
    'কে কখন কী বদলালেন (শেষ ৩০০)': 'Who changed what, when (last 300)', 'কাজ': 'Action', 'ইউজার:': 'User:',

    // ---- demo link message
    'আসসালামু আলাইকুম।': 'Hello!', '-এর জন্য অতিথি টিভির লাইভ ডেমো তৈরি:': '— your Atithi TV live demo is ready:', '১) টিভির স্ক্রিন — ল্যাপটপে খুলুন:': '1) TV screen — open on a laptop:',
    '২) এডমিন প্যানেল — ফোনে খুলুন:': '2) Admin panel — open on a phone:', 'পাসওয়ার্ড: (আলাদা করে দেওয়া)': 'Password: (sent separately)',
    'ইউজারনেম ও পাসওয়ার্ড: (আলাদা করে দেওয়া)': 'Username and password: (sent separately)',
    'এডমিন থেকে চেক-ইন বা নোটিশ দিলে টিভির স্ক্রিনে সাথে সাথে দেখবেন। ল্যাপটপের তীর বোতাম দিয়ে রিমোটের মতো চালাতে পারবেন।': 'Check-ins and notices from the admin panel appear on the TV screen at once. Use the laptop’s arrow keys like a remote.',
    'প্রশ্ন থাকলে:': 'Questions:',

    // ---- placeholders & ranges
    'যেমন: হোটেল সী ভিউ / ক্যাফে ঢাকা / Rangs শোরুম, গুলশান': 'e.g. Hotel Sea View / Cafe Dhaka / Rangs showroom, Gulshan', 'যেমন: seaview': 'e.g. seaview',
    'ঐচ্ছিক': 'optional', 'যেমন: স্ট্যান্ডার্ড, ২০ টিভি': 'e.g. Standard, 20 TVs', 'যেমন: 3000': 'e.g. 3000', 'যেমন: 3500': 'e.g. 3500', 'যেমন: জনাব রহমান': 'e.g. Mr. Rahman',
    'যেমন: 2 বা 204': 'e.g. 2 or 204', 'যেমন: কলাতলী রোড, কক্সবাজার': 'e.g. Kolatoli Road, Cox’s Bazar', 'সময় / দূরত্ব': 'Hours / distance',
    '55 ইঞ্চি': '55 inch', 'কোন স্ক্রিনে (খালি = সব)': 'Which screen (empty = all)', 'ছবির ওপর লেখা (ঐচ্ছিক)': 'Text on the picture (optional)',
    'ছোট লেখা (বাংলা) — যেমন: রাত ৮টা, ৳১৫০০': 'Short line (Bangla) — e.g. 8 pm, ৳1500', 'ফ্রি ওয়াল মাউন্ট': 'Free wall mount', 'মাসে ৳৪,৯৯৯ × ১২': '৳4,999 × 12 a month',
    'যেমন 7': 'e.g. 7', 'যেমন গুলশান / কাউন্টার': 'e.g. Gulshan / counter', 'যেমন: ঈদ অফার — সব স্মার্ট টিভিতে ১৫% ছাড়, ০% কিস্তি': 'e.g. Eid offer — 15% off all smart TVs, 0% EMI',
    'শিরোনাম (বাংলা) — যেমন: আজ রাতে বুফে ডিনার': 'Title (Bangla) — e.g. Buffet dinner tonight',
    'সীমাহীন —': 'No limit —', 'গ্রুপ —': 'Group —', 'টিভি': 'TV',
    'শেষ 7 দিন': 'Last 7 days', 'শেষ 30 দিন': 'Last 30 days', 'শেষ 90 দিন': 'Last 90 days',
    'রুম ভাড়া | 2 | 3500\nলন্ড্রি | 1 | 300': 'Room rent | 2 | 3500\nLaundry | 1 | 300',

    // ---- user access
    'ড্যাশবোর্ড': 'Dashboard', 'রুম, টিভি আর অতিথির অবস্থা দেখা': 'See rooms, TVs and guests', 'চেক-ইন ও চেক-আউট': 'Check-in & check-out',
    'অতিথি তোলা, চেক-আউটের বিল ও ইনভয়েস': 'Check guests in, check-out bills & invoices', 'অর্ডার দেখা': 'See orders',
    'রুম সার্ভিস অর্ডার দেখা ও বিল প্রিন্ট': 'See room-service orders and print their bills', 'অর্ডার সামলানো': 'Handle orders',
    'অর্ডারের অবস্থা বদলানো, বাতিল': 'Change order status, cancel', 'টিভিতে নোটিশ পাঠানো': 'Send notices to the TVs', 'খাবার, দাম ও ছবি বদলানো': 'Edit dishes, prices and pictures',
    'হোটেলের তথ্য, Wi-Fi, প্রোমো, রুমের তালিকা': 'Hotel details, Wi-Fi, promos, room list', 'টিভি রিস্টার্ট, পিন, আপডেট': 'Restart TVs, PIN, updates',
    'রিপোর্ট ও বিক্রির হিসাব': 'Reports & sales', 'বিক্রি, ইনভয়েস, এক্সেল ও পিডিএফ': 'Sales, invoices, Excel & PDF', 'ইউজার তৈরি ও কাজের লগ দেখা': 'Create users, see the activity log',
    'সব অনুমতি': 'Full access', 'অনুমতি': 'Access', 'নতুন ইউজার তৈরির সময় ঠিক করে দিন সে কোন কোন পাতা দেখতে ও কী কী করতে পারবে।': 'When creating a user, choose which pages they can see and what they can do.',
    'রোল (শুরুর অনুমতি ঠিক করে দেয়)': 'Role (sets the starting access)', 'এই ইউজার কী কী পারবে': 'What this user can do', 'ম্যানেজার / মালিক সব কিছু পারেন।': 'A manager / owner can do everything.',
    'অন্তত একটা অনুমতি দিন': 'Give at least one permission', 'ম্যানেজার বা ইউজার-ব্যবস্থাপনার অনুমতি শুধু ম্যানেজার দিতে পারেন': 'Only a manager can give manager or user-management access',
    'ম্যানেজারের তথ্য শুধু ম্যানেজার বদলাতে পারেন': 'Only a manager can change a manager',

    // ---- check-out bill
    'চেক-আউট ও বিল': 'Check-out & bill', '১. রুম ভাড়া': '1. Room rent', 'রাত': 'Nights', 'প্রতি রাতের ভাড়া (৳)': 'Rate per night (৳)', '২. রুম সার্ভিস (': '2. Room service (',
    'টি অর্ডার)': ' orders)', 'রুম সার্ভিস মোট': 'Room service total', '৩. অন্যান্য চার্জ': '3. Other charges', '৪. ছাড়, সার্ভিস চার্জ ও ভ্যাট': '4. Discount, service charge & VAT',
    'লন্ড্রি': 'Laundry', 'মিনিবার': 'Minibar', 'এক্সট্রা বেড': 'Extra bed', 'লেট চেক-আউট': 'Late check-out', 'গাড়ি / ট্রান্সপোর্ট': 'Car / transport', 'রেস্টুরেন্ট': 'Restaurant',
    '+ লন্ড্রি': '+ Laundry', '+ মিনিবার': '+ Minibar', '+ এক্সট্রা বেড': '+ Extra bed', '+ লেট চেক-আউট': '+ Late check-out', '+ গাড়ি / ট্রান্সপোর্ট': '+ Car / transport',
    '+ রেস্টুরেন্ট': '+ Restaurant', '+ অন্য চার্জ': '+ Other charge', '৳ টাকা': '৳ taka', '% শতাংশ': '% percent', 'ছাড়ের কারণ': 'Discount reason',
    'যেমন: নিয়মিত অতিথি, কর্পোরেট রেট': 'e.g. regular guest, corporate rate', 'সার্ভিস চার্জ (%)': 'Service charge (%)', 'ভ্যাট (%)': 'VAT (%)', 'পেমেন্ট': 'Payment',
    '— বাছুন —': '— choose —', 'ক্যাশ': 'Cash', 'কার্ড': 'Card', 'বিকাশ': 'bKash', 'নগদ (মোবাইল)': 'Nagad', 'ব্যাংক': 'Bank', 'বাকি': 'Due', 'অন্যান্য': 'Other',
    'পরিমাণ': 'Qty', 'দর (৳)': 'Rate (৳)', 'সার্ভিস চার্জ': 'Service charge', 'ভ্যাট': 'VAT', 'ছাড় (': 'Discount (', 'সার্ভিস চার্জ (': 'Service charge (', 'ভ্যাট (': 'VAT (',
    '🖨 খসড়া বিল দেখুন': '🖨 Preview bill', '✔ চেক-আউট ও ইনভয়েস তৈরি': '✔ Check out & create invoice', 'খসড়া · DRAFT': 'DRAFT',
    'চেক-আউট করলে ইনভয়েস তৈরি হয় (রিপোর্ট পাতায় সব ইনভয়েস থাকে), টিভিতে নাম মুছে “সম্মানিত অতিথি” আসে, আর YouTube ও Netflix-এর লগইন মোছা হয়।':
      'Checking out creates the invoice (every invoice is on the Reports page), shows “Valued guest” on the TV and clears YouTube and Netflix sign-ins.',
    'অন্য চার্জের বিবরণ লিখুন': 'Describe the other charge', 'চেক-আউট করবেন? সর্বমোট বিল': 'Check out? Grand total', 'পেমেন্ট:': 'Payment:',
    'রাত বা রুম ভাড়া ঠিক নয়': 'Nights or room rate is not valid', 'ছাড় ঠিক নয়': 'Discount is not valid', 'অতিরিক্ত লাইন ঠিক নয়': 'Extra lines are not valid',
    'চেক-আউট বিলে ভ্যাট (%) — ০ = নেই': 'VAT on check-out bills (%) — 0 = none', 'চেক-আউট বিলে সার্ভিস চার্জ (%) — ০ = নেই': 'Service charge on check-out bills (%) — 0 = none',
    'চেক-ইন': 'Check-in', 'চেক-আউট': 'Check-out',

    // ---- order bills
    '🖨 অর্ডারের বিল': '🖨 Order bills', 'প্রতিটি অর্ডারে দুটি বিল: কিচেন কপি (রান্নার জন্য) আর অতিথির বিল (দামসহ)।': 'Every order has two bills: the kitchen copy (for cooking) and the guest bill (with prices).',
    'কাগজ': 'Paper', '৮০ মিমি রসিদ প্রিন্টার': '80 mm receipt printer', 'A4 / A5 প্রিন্টার': 'A4 / A5 printer', 'নতুন অর্ডার এলে নিজে থেকে দুটি বিল প্রিন্ট': 'Print both bills automatically for new orders',
    '🖨 দুটি বিল': '🖨 Both bills', 'কিচেন কপি': 'Kitchen copy', 'অতিথির বিল': 'Guest bill', 'কিচেন কপি · KOT': 'KITCHEN COPY · KOT', 'অতিথির বিল · GUEST BILL': 'GUEST BILL',
    'অর্ডার #': 'Order #', 'অতিথি:': 'Guest:', '· অতিথি:': '· Guest:', 'নোট:': 'Note:', 'মোট': 'Total', 'টি আইটেম': ' items', 'বিল নম্বর:': 'Bill no:', 'রুম:': 'Room:',
    'করে': 'each', 'এই বিল চেক-আউটের সময় রুমের বিলে যোগ হবে।': 'This bill is added to the room bill at check-out.', 'অতিথির স্বাক্ষর': 'Guest signature', 'ধন্যবাদ': 'Thank you',

    // ---- sales report
    'শুরুর তারিখ': 'From', 'শেষের তারিখ': 'To', 'হিসাব দেখুন': 'Show', 'শেষ ৭ দিন': 'Last 7 days', 'এই মাস': 'This month', 'গত মাস': 'Last month', 'এই বছর': 'This year',
    '⬇ এক্সেল': '⬇ Excel', '🖨 পিডিএফ / প্রিন্ট': '🖨 PDF / print', 'থেকে': 'From', '— চেক-আউট ও ইনভয়েস থেকে বিক্রির হিসাব।': '— sales from check-outs and invoices.',
    'এছাড়া': 'Also,', 'টি রুম সার্ভিস অর্ডার (': ' room-service orders (', ') এখনো বিলে ওঠেনি (অতিথি এখনো আছেন)।': ') are not billed yet (guests still in).',
    'মোট বিক্রি': 'Total sales', 'রুম ভাড়া': 'Room rent', 'রুম সার্ভিস': 'Room service', 'ভ্যাট + সার্ভিস চার্জ': 'VAT + service charge', 'রুম অনুযায়ী বিক্রি': 'Sales by room',
    'অতিথি অনুযায়ী বিক্রি': 'Sales by guest', 'পেমেন্ট অনুযায়ী': 'By payment', 'সব ইনভয়েস (': 'All invoices (', 'টি)': ')', 'এই সময়ে কোনো বিক্রি নেই।': 'No sales in this period.',
    'খুঁজুন: রুম, অতিথি বা ইনভয়েস নম্বর': 'Search: room, guest or invoice number', 'এই সময়ে কোনো ইনভয়েস নেই।': 'No invoices in this period.', 'নম্বর': 'Number',
    'দিনে রুম সার্ভিস আয়': 'Room-service income per day', 'আলাদা ইনভয়েস (চেক-আউট ছাড়া)': 'Separate invoice (without check-out)',
    'থাকার মাঝখানে বিল দিতে চাইলে। রুমের অপরিশোধিত রুম সার্ভিস অর্ডারগুলো নিজে থেকে যোগ হয়। চেক-আউটের বিল “চেক-আউট” পাতা থেকে করুন।':
      'For a bill in the middle of a stay. The room’s unpaid room-service orders are added automatically. Make the check-out bill on the “Check-out” page.',
    'শেষের তারিখ শুরুর আগে': 'The end date is before the start date', 'বিক্রির রিপোর্ট · SALES REPORT': 'SALES REPORT', 'রুম অনুযায়ী': 'By room', 'অতিথি অনুযায়ী': 'By guest',
    'সব ইনভয়েস': 'All invoices', 'শুরুর তারিখ ঠিক নয়': 'The start date is not valid', 'শেষের তারিখ ঠিক নয়': 'The end date is not valid', 'সময়সীমা ১০ বছরের বেশি নয়': 'The period cannot be longer than 10 years',
    'হিসাব': 'Account', ' থেকে ': ' to ', 'এছাড়া ': 'Also, ', 'মোট ': 'Total ', 'টি': '',

    // ---- guest ID, advance / part payments, orders one by one
    'অতিথির পরিচয়': 'Guest identity', '— সব ঐচ্ছিক': '— all optional', '— ঐচ্ছিক': '— optional', 'মোবাইল নম্বর': 'Mobile number', 'জাতীয় পরিচয়পত্র (NID)': 'National ID (NID)',
    'পাসপোর্ট নম্বর': 'Passport number', 'ড্রাইভিং লাইসেন্স নম্বর': 'Driving licence number', 'অগ্রিম পেমেন্ট': 'Advance payment', 'অগ্রিম (৳)': 'Advance (৳)', 'কীভাবে দিলেন': 'Paid by',
    'যেমন: 01711-000000': 'e.g. 01711-000000', 'মোবাইল নম্বর ঠিক নয়': 'Mobile number is not valid', 'অগ্রিমের পরিমাণ ঠিক নয়': 'Advance amount is not valid',
    'মোবাইল': 'Mobile', 'পাসপোর্ট': 'Passport', 'লাইসেন্স': 'Licence', 'ড্রাইভিং লাইসেন্স': 'Driving licence', 'পরিচয়': 'Identity',
    '২. রুম সার্ভিস (': '2. Room service (', '🍽 বিল নং': '🍽 Bill no', 'বিল নং': 'Bill no', 'রুম সার্ভিস · বিল নং': 'Room service · Bill no',
    '৫. পেমেন্ট — অগ্রিম ও আংশিক': '5. Payments — advance & part', 'নতুন পেমেন্ট নিন (৳)': 'Take a payment (৳)', 'কীভাবে': 'Method', '+ পেমেন্ট যোগ': '+ Add payment',
    'মোট পরিশোধিত': 'Total paid', 'এখনো কোনো অগ্রিম বা আংশিক পেমেন্ট নেই।': 'No advance or part payment yet.', 'এই পেমেন্টটি মুছবেন?': 'Delete this payment?',
    'চেক-আউটে এখন নিচ্ছেন (৳)': 'Taking now at check-out (৳)', 'বাকি রাখুন': 'Leave as due', 'আগে পরিশোধিত (অগ্রিম/আংশিক)': 'Paid earlier (advance/part)',
    'এখন পাওনা': 'Balance due', 'অতিথিকে ফেরত দিতে হবে': 'Refund to the guest', 'বাকি থাকবে:': 'Will remain due:', 'ফেরত:': 'Refund:', '✔ পুরো পরিশোধ': '✔ Fully paid',
    'টাকার পরিমাণ লিখুন': 'Enter an amount', 'পেমেন্ট যোগ হয়েছে': 'payment added', 'বাকি রেখে চেক-আউট করবেন? পরে রিপোর্ট পাতা থেকে আদায় করা যাবে।': 'due — check out anyway? It can be collected later from the Reports page.',
    'বাকি রেখে চেক-আউট': 'Check out with due', ', পরিশোধ': ', paid', 'এখনো পৌঁছানো হয়নি (চেক-আউটে বিল নং পাবে)': 'not delivered yet (gets a bill no at check-out)', 'অগ্রিম': 'Advance', 'আংশিক': 'Part payment', 'চেক-আউটে': 'At check-out', 'বাকি আদায়': 'Due collected',
    'তারিখ ও সময়': 'Date & time', 'ধরন': 'Type', 'মাধ্যম': 'Method', 'ফেরতযোগ্য': 'Refundable', 'বাকি': 'Due', 'আদায় হয়েছে': 'Collected', 'আদায়': 'Collect',
    'আদায় করুন': 'Collect', '✔ আদায় হয়েছে — এখনো বাকি': '✔ Collected — still due', '✔ পুরো বাকি আদায় হয়েছে': '✔ Due fully collected', 'হালনাগাদ ইনভয়েস প্রিন্ট করবেন?': 'Print the updated invoice?',
    'বিল': 'Bill', 'তৈরি হয়েছে': 'created', 'চেক-ইনে অগ্রিম': 'Advance at check-in', 'এই রুমে এখন কোনো অতিথি নেই': 'There is no guest in this room now', 'পেমেন্ট নেই': 'Payment not found',
    'পেমেন্টের ধরন ঠিক নয়': 'Payment type is not valid',

    // ---- send the invoice
    '🖨 প্রিন্ট': '🖨 Print', '📲 WhatsApp-এ পাঠান': '📲 Send on WhatsApp', '🔗 লিংক কপি': '🔗 Copy link', '👁 অতিথি যেমন দেখবেন': '👁 View as guest',
    'চেক-ইনে মোবাইল নম্বর দেওয়া ছিল না — WhatsApp খুললে নম্বর বাছতে হবে।': 'No mobile number was given at check-in — choose the contact in WhatsApp.',
    '✔ বার্তা আর লিংক কপি হয়েছে': '✔ Message and link copied', 'কপি করুন:': 'Copy:', 'হালনাগাদ ইনভয়েস': 'Updated invoice', 'ইনভয়েস পাঠান': 'Send invoice',
    'সর্বমোট': 'Grand total', 'পরিশোধ': 'Paid', 'WhatsApp / লিংক': 'WhatsApp / link',

    // ---- advance bookings
    '📅 বুকিং': '📅 Bookings', '📅 অগ্রিম বুকিং': '📅 Advance bookings', '+ নতুন বুকিং': '+ New booking', 'নতুন বুকিং': 'New booking', 'শুধু আসন্ন': 'Upcoming only',
    'সব বুকিং (পুরোনোসহ)': 'All bookings (incl. past)', 'রিমাইন্ডারের সময় হলে এই প্যানেলে শব্দসহ সতর্কবার্তা আসে, ড্যাশবোর্ডেও দেখায়।': 'When a reminder is due, this panel shows an alert with a sound; it also appears on the dashboard.',
    'চেক-ইনের তারিখ ও সময়': 'Check-in date & time', 'মোবাইল নম্বর (ঐচ্ছিক)': 'Mobile number (optional)', 'NID (ঐচ্ছিক)': 'NID (optional)', 'পাসপোর্ট (ঐচ্ছিক)': 'Passport (optional)',
    'ড্রাইভিং লাইসেন্স (ঐচ্ছিক)': 'Driving licence (optional)', 'যেমন: এয়ারপোর্ট পিকআপ, এক্সট্রা বেড': 'e.g. airport pickup, extra bed', '🔔 রিমাইন্ডার:': '🔔 Reminders:',
    '১ দিন আগে': '1 day before', '৩ ঘণ্টা আগে': '3 hours before', '১ ঘণ্টা আগে': '1 hour before', 'চেক-ইনের সময়': 'At check-in time', 'রিমাইন্ডার নেই': 'No reminder',
    'রুম ক্যালেন্ডার — আগামী': 'Room calendar — next', 'বুকিং': 'Booking', 'এখন অতিথি আছেন': 'Guest in now', 'খালি — খালি ঘরে ক্লিক করলে সেই রুম ও দিনের বুকিং ফর্ম খোলে।': 'Free — click a free cell to book that room and day.',
    'কোনো আসন্ন বুকিং নেই।': 'No upcoming bookings.', 'আজ (ও সময় পেরিয়ে যাওয়া)': 'Today (and overdue)', 'আগামীকাল': 'Tomorrow', 'পরে': 'Later',
    '✔ চেক-ইন': '✔ Check in', '✏ বদলান': '✏ Edit', '+ অগ্রিম': '+ Advance', '📲 মনে করিয়ে দিন': '📲 Remind', '✖ বাতিল': '✖ Cancel', '/রাত': '/night',
    'সব বুকিং (শেষ ৩০০)': 'All bookings (last 300)', 'বুক করা': 'Booked', 'চেক-ইন হয়েছে': 'Checked in', 'আসেননি': 'No-show', 'বুকিং বদলান:': 'Edit booking:',
    'বুকিং বাতিল:': 'Cancel booking:', 'কারণ (ঐচ্ছিক)': 'Reason (optional)', 'অতিথি আসেননি (no-show)': 'Guest did not come (no-show)',
    'নেওয়া হয়েছিল — ফেরত দিলে কারণের ঘরে লিখে রাখুন।': 'was taken — if refunded, note it in the reason.', 'বাতিল করুন': 'Cancel it', '✔ বুকিং বাতিল হয়েছে': '✔ Booking cancelled',
    'অগ্রিম যোগ:': 'Add advance:', 'যোগ করুন': 'Add', '✔ অগ্রিম যোগ হয়েছে': '✔ Advance added', '✔ বুকিং বদলানো হয়েছে': '✔ Booking updated', '✔ বুকিং হয়েছে — রুম': '✔ Booked — room',
    'অতিথিকে বুকিং নিশ্চিতকরণ পাঠাবেন?': 'Send the booking confirmation to the guest?', 'অতিথিকে মনে করিয়ে দিন': 'Remind the guest',
    '📅 আজকের আগমন (': '📅 Arrivals today (', 'সময় পেরিয়েছে': 'overdue', '📅 বুকিং থেকে:': '📅 From booking:', 'বিলে যোগ হবে': 'goes onto the bill',
    'আগেই চেক-ইন করবেন?': 'Check in early?', 'তবুও চেক-ইন করবেন?': 'Check in anyway?', 'চেক-ইন করুন': 'Check in', 'এখন আছেন': 'in now',
    'রুম বাছুন': 'Choose a room', 'চেক-ইনের তারিখ দিন': 'Enter the check-in date', 'চেক-আউট চেক-ইনের পরে হতে হবে': 'Check-out must be after check-in', 'বুকিং নেই': 'Booking not found',

    // ---- TV tokens
    '🔑 টিভি টোকেন': '🔑 TV tokens', '🔑 টোকেন': '🔑 Tokens', 'আগে একটা গ্রাহক খুলুন।': 'Create a customer first.',
    'প্রতিটি টিভি নিজের ৬ অঙ্কের টোকেন দিয়ে সার্ভারে যুক্ত হয়। একটা টোকেন একটা টিভিতেই চলে, আর শুধু সুপার অ্যাডমিন টোকেন বানাতে পারেন। অব্যবহৃত টোকেন': 'Every TV connects with its own 6-digit token. A token works on one TV only, and only the super admin can make tokens. An unused token can be used for',
    'দিন পর্যন্ত বসানো যায়।': 'days.', 'টিভির সীমা (খালি = সীমাহীন)': 'TV limit (empty = no limit)', 'চালু + অব্যবহৃত': 'in use + unused', 'চালু টিভি': 'TVs in use', 'অব্যবহৃত': 'Unused',
    'মেয়াদ শেষ': 'Expired', 'নতুন টোকেন': 'New tokens', 'কয়টি': 'How many', 'যেমন: ২য় তলার টিভি': 'e.g. 2nd floor TVs', 'টোকেন বানান': 'Make tokens',
    '🖨 অব্যবহৃত টোকেনের তালিকা': '🖨 List of unused tokens',
    'টেকনিশিয়ান টিভি-অ্যাডমিনে (রিমোটে ↑ ↑ ↓ ↓ ← → OK) টোকেন আর রুম নম্বর দেবেন। প্রথম যে টিভিতে টোকেন দেওয়া হয়, টোকেনটা সেই টিভির হয়ে যায়।': 'The technician enters the token and room number in the TV-admin menu (remote: ↑ ↑ ↓ ↓ ← → OK). The first TV a token is entered on owns it.',
    'টোকেনের তালিকা (': 'Tokens (', 'বন্ধ করা টোকেনও দেখান': 'Show switched-off tokens too', 'টোকেন': 'Token', 'টিভি': 'TV', 'তৈরি / মেয়াদ': 'Made / expires',
    'রিসেট': 'Reset', 'কপি': 'Copy', 'এখনো কোনো টোকেন নেই।': 'No tokens yet.', 'ডেমো লিংকের টোকেন': 'Demo link token',
    '— অনেক ব্রাউজারে চলে, টিভির সীমায় গোনা হয় না।': '— works in any browser, not counted against the TV limit.', 'টোকেন বন্ধ করুন': 'Switch the token off',
    '✔ টিভির সীমা সেভ হয়েছে': '✔ TV limit saved', 'টি টোকেন তৈরি হয়েছে:': ' tokens made:', 'টোকেনটি বন্ধ করবেন? যে টিভিতে চালু আছে সেটা সাথে সাথে সার্ভার থেকে বিচ্ছিন্ন হবে।': 'Switch off this token? The TV using it is disconnected at once.',
    '✔ টোকেন বন্ধ হয়েছে': '✔ Token switched off', 'টোকেনটি রিসেট করবেন? আগের টিভি বিচ্ছিন্ন হবে, আর টোকেনটা নতুন একটা টিভিতে বসানো যাবে।': 'Reset this token? The old TV is disconnected and the token can go on a new TV.',
    '✔ টোকেন রিসেট হয়েছে': '✔ Token reset', '✔ কপি হয়েছে:': '✔ Copied:', 'কোনো অব্যবহৃত টোকেন নেই': 'No unused tokens', 'টিভি টোকেন ·': 'TV tokens ·',
    'নতুন টিভি বসানো': 'Installing a new TV', 'প্রতিটি টিভির জন্য ৬ অঙ্কের টোকেন লাগবে — “🔑 টিভি টোকেন” পাতা থেকে বানিয়ে টেকনিশিয়ানকে দিন।': 'Every TV needs a 6-digit token — make them on the “🔑 TV tokens” page and give them to the technician.',
    'টোকেন বানাতে যান': 'Go to tokens', 'টোকেন ঠিক নয় — সুপার অ্যাডমিনের কাছ থেকে টিভির ৬ অঙ্কের টোকেন নিন': 'Wrong token — get the TV\'s 6-digit token from the super admin',
    'একবারে ১–২০০টি টোকেন': '1–200 tokens at a time', 'সীমা ০–৫০০০': 'Limit 0–5000', 'টোকেন নেই': 'Token not found', 'টিভির সীমা পূর্ণ': 'The TV limit is reached',

    // ---- housekeeping & guest requests
    '🧹 হাউসকিপিং': '🧹 Housekeeping', 'হাউসকিপিং': 'Housekeeping', 'অতিথির সেবা অনুরোধ, রুম পরিষ্কারের অবস্থা': 'Guest requests, room cleaning status',
    'প্রস্তুত': 'Ready', 'অপরিষ্কার': 'Dirty', 'পরিষ্কার হচ্ছে': 'Cleaning', 'পরিদর্শন বাকি': 'To inspect', 'মেরামত (বিক্রি বন্ধ)': 'Out of order',
    '📺 টিভি': '📺 TV', '📱 মোবাইল': '📱 Phone', '👤 কর্মী': '👤 Staff', '⚙ চেক-আউট': '⚙ Check-out', 'এইমাত্র': 'just now', 'মিনিট ধরে': 'min so far',
    'মিনিটে শেষ': 'min to finish', 'সময় পার (': 'overdue (', 'মি.)': 'min)', '-এ ফোন করুন': ' — wake-up call', '🚫 বিরক্ত করবেন না': '🚫 Do not disturb',
    'বিরক্ত করবেন না': 'Do not disturb', '🔧 মেরামত': '🔧 Repair', 'কাউকে দিন ▾': 'Assign to ▾', 'আমি নিলাম': 'I’ll take it', '✔ সম্পন্ন': '✔ Done',
    'ছেড়ে দিন': 'Release', 'রুম ': 'Room ', '🟠 নতুন': '🟠 New', '🔵 কাজ চলছে': '🔵 In progress', '🟢 আজ শেষ': '🟢 Done today', 'অনুরোধ ও রুম': 'Requests & rooms',
    '⚙ সেটিং': '⚙ Settings', 'সব': 'All', 'শুধু আমার': 'Mine only', '🔧 শুধু মেরামত': '🔧 Repairs only', '+ নতুন অনুরোধ': '+ New request', 'আজ শেষ:': 'Done today:',
    '· গড়ে': '· on average taken in', 'মিনিটে নেওয়া': 'min',
    'টিভি / মোবাইল থেকে অনুরোধ পাঠানো এখন বন্ধ (⚙ সেটিং)।': 'Requests from TV / phone are switched off (⚙ Settings).', 'কিছু নেই': 'Nothing',
    'রুমের অবস্থা': 'Room status', '— রুমে চাপ দিয়ে বদলান': '— tap a room to change it', '▁ = অতিথি আছেন · 🚫 = বিরক্ত করবেন না': '▁ = guest in · 🚫 = do not disturb',
    'অতিথি': 'Guest', 'অনুরোধটি বাতিল করবেন?': 'Cancel this request?', '✔ কাজ দেওয়া হয়েছে': '✔ Assigned',
    '“অপরিষ্কার” দিলে পরিষ্কারের কাজ তৈরি হয়। “প্রস্তুত” দিলে খোলা পরিষ্কারের কাজ শেষ হয়ে যায়।': '“Dirty” creates a cleaning job. “Ready” closes any open cleaning job.',
    'শেষ বদল:': 'Last change:', '“বিরক্ত করবেন না” বন্ধ করুন': 'Turn “do not disturb” off', 'কী লাগবে': 'What is needed',
    'ঘুম ভাঙানোর সময় (শুধু ⏰-এর জন্য)': 'Wake-up time (⏰ only)', 'তৈরি করুন': 'Create', '✔ অনুরোধ তৈরি হয়েছে': '✔ Request created',
    'টিভি ও মোবাইল থেকে অতিথির অনুরোধ চালু': 'Guest requests from TV and phone are on',
    'কত মিনিটে কেউ না নিলে লাল হবে ও সতর্কবার্তা যাবে (০ = কখনো না)': 'Minutes before an untaken request turns red and alerts (0 = never)',
    'পরিষ্কারের পর সুপারভাইজারের পরিদর্শন লাগবে': 'A supervisor inspects after cleaning', 'অতিথি যা চাইতে পারবেন': 'What guests can ask for',
    '— টিক তুলে দিলে টিভিতে দেখাবে না · ▲▼ দিয়ে ক্রম': '— untick to hide from the TV · ▲▼ to reorder', 'নিজের': 'Custom',
    'নিজের অনুরোধ যোগ করুন': 'Add your own request', 'নাম (বাংলা)': 'Name (Bangla)', 'যেমন: ইস্ত্রি করে দিন': 'e.g. ইস্ত্রি করে দিন',
    'এটা মেরামতের কাজ (টেকনিশিয়ানও দেখবেন)': 'This is a repair job (technicians see it too)', '+ যোগ করুন': '+ Add', 'সেভ করুন': 'Save',
    'বাংলা নাম দিন': 'Enter the Bangla name', '✔ সেভ হয়েছে — টিভিগুলোতে এখনই দেখাবে': '✔ Saved — the TVs show it right away',
    '🛎 নতুন সেবা অনুরোধ': '🛎 New guest request', '— হাউসকিপিংকে জানান': '— tell housekeeping', 'রুমটি এখনো পরিষ্কার হয়নি': 'the room is not cleaned yet',
    'রুমটি এখন পরিষ্কার হচ্ছে': 'the room is being cleaned', 'রুমটির পরিদর্শন বাকি': 'the room still needs inspection', 'রুমটি মেরামতের জন্য বন্ধ': 'the room is out of order',
    '🧹 সেবা অনুরোধ': '🧹 Guest requests', '— মোট': '— total', 'টি সময় পার': ' overdue', 'টি এখনো খোলা': ' still open', 'অনুরোধ': 'Request',
    'গড়ে নেওয়া': 'Avg. to take', 'গড়ে শেষ': 'Avg. to finish', 'কর্মী অনুযায়ী': 'By staff member', 'কর্মী': 'Staff', 'শেষ করেছেন': 'Finished',
    // request names (from the TV list)
    'রুম পরিষ্কার করুন': 'Clean my room', 'তোয়ালে / বিছানা': 'Towels / bedding', 'তোয়ালে': 'Towels', 'বিছানার চাদর': 'Bed sheet', 'বালিশ': 'Pillow', 'কম্বল': 'Blanket',
    'সাবান / শ্যাম্পু / টুথব্রাশ': 'Soap / shampoo / toothbrush', 'সাবান': 'Soap', 'শ্যাম্পু': 'Shampoo', 'টুথব্রাশ ও পেস্ট': 'Toothbrush & paste', 'টয়লেট পেপার': 'Toilet paper',
    'খাবার পানি': 'Drinking water', 'কিছু নষ্ট হয়েছে': 'Something is broken', 'লাইট / ফ্যান': 'Light / fan', 'পানি / বাথরুম': 'Water / bathroom', 'দরজা / তালা': 'Door / lock',
    'অন্য কিছু': 'Something else', 'ঘুম ভাঙানোর কল': 'Wake-up call', 'লাগেজ নিতে আসুন': 'Pick up my luggage', 'চেক-আউট পরিষ্কার': 'Check-out cleaning', 'রুম পরিষ্কার': 'Room cleaning',
    // server messages
    'অনেকগুলো অনুরোধ এখনো খোলা আছে — রিসেপশনে ফোন করুন': 'Many requests are still open — please call reception', 'এই অনুরোধ আর খোলা নেই': 'This request is no longer open',
    'এই অনুরোধ আর বাতিল করা যায় না': 'This request can no longer be cancelled', 'এই অনুরোধ কেউ নেয়নি': 'Nobody has taken this request', 'এই সেবা এখন বন্ধ আছে': 'This service is off right now',
    'কর্মী পাওয়া যায়নি': 'Staff member not found', 'কাজটি ঠিক নয়': 'Not a valid action', 'ঘুম ভাঙানোর সময় দিন (যেমন 06:30)': 'Enter the wake-up time (e.g. 06:30)',
    'বিকল্পটি ঠিক নয়': 'Not a valid choice', 'অনুরোধ নেই': 'Request not found', 'অবস্থা ঠিক নয়': 'Not a valid status', 'ঘুম ভাঙানোর সময়': 'wake-up time', '— এখন ফোন করুন': '— call now',
    'মিনিটেও কেউ নেয়নি': 'min and nobody has taken it', '✖ বাতিল হয়েছে': '✖ Cancelled', '✓ দেখা হয়েছে': '✓ Seen', 'টিভির ডিজাইন (অতিথি টিভি)': 'TV design (Atithi TV)', 'রুমে অতিথি না থাকলে টিভির ভাষা': 'TV language when the room is empty',
    'রাজকীয় ঐতিহ্য — সবুজ ও সোনালি (নতুন)': 'Royal heritage — green and gold (new)', 'আধুনিক — গাঢ় নীল (আগের)': 'Modern — dark blue (earlier)',
    'রয়েল হেরিটেজ — সবুজ ও সোনালি (ডিফল্ট)': 'Royal Heritage — green and gold (default)', 'রয়েল নেভি — নীল ও সোনালি, বড় ছবি': 'Royal Navy — navy and gold, big photo',
    'রিসোর্ট লাইট — হালকা রঙ, ছবির কার্ড': 'Resort Light — light colours, photo card', 'নাইট গ্লাস — গাঢ় রঙ, বড় ঘড়ি': 'Night Glass — dark, big clock',
    'বাংলা হেরিটেজ — মেরুন ও সোনালি, বাঁয়ে মেনু': 'Bangla Heritage — maroon and gold, menu on the left',
    'গোল্ডেন আওয়ার — বাদামি ও সোনালি, রঙিন অ্যাপ': 'Golden Hour — brown and gold, colourful apps', 'অরোরা — বেগুনি-নীল আলো, বড় ঘড়ি': 'Aurora — violet-blue glow, big clock',
    'ওশান সানসেট — সমুদ্র ও সূর্যাস্ত, গোল আইকন': 'Ocean Sunset — sea and sunset, round icons', 'স্যান্ড — হালকা বালুরঙ, অফারের বড় কার্ড': 'Sand — light sand colour, big offer card',
    'নিয়ন — গাঢ় রঙ, গোলাপি-নীল নিয়ন আলো': 'Neon — dark, pink and blue neon', 'সিনেমা — অফার পুরো স্ক্রিনজুড়ে, পোস্টারের মতো': 'Cinema — the offer fills the screen like a poster',
    'গার্ডেন — হালকা সবুজ, প্রকৃতির ছোঁয়া': 'Garden — light green, natural', 'বিজনেস — নেভি, তথ্যের কার্ড ও বাটনের গ্রিড': 'Business — navy, info card and button grid', 'টিভির ডিজাইন (অতিথি টিভি) — শুধু সুপার অ্যাডমিন': 'TV design (guest TV) — super admin only',
    'টিভির ডিজাইন (অতিথি টিভি)': 'TV design (guest TV)', 'ডিজাইন বদলাতে সুপার অ্যাডমিনের সাথে যোগাযোগ করুন': 'Ask the super admin to change the design', 'টিভির ডিজাইন শুধু সুপার অ্যাডমিন বদলাতে পারেন': 'Only the super admin can change the TV design', 'টিভির ডিজাইন ঠিক নয়': 'Unknown TV design',
    'নামের নিচের লেখা (ঐচ্ছিক, যেমন: কক্সবাজার · বাংলাদেশ)': 'Line under the name (optional, e.g. Cox\'s Bazar · Bangladesh)', 'APK ফাইল (Atithi বা Rangs — সার্ভার নিজে চিনে নেবে)': 'APK file (Atithi or Rangs — the server recognises it)',
    'APK-র ভেতর থেকে ভার্সন পড়া গেল না — ঠিক APK ফাইল দিন': 'Could not read the version inside the APK — choose the right APK file', 'স্ক্রিনের লেআউট': 'Screen layout', 'পুরো পর্দা': 'Full screen', 'বিভক্ত পর্দা': 'Split screen',
    'একটা প্লেলিস্ট পুরো স্ক্রিনে, কোণে ঘড়ি': 'One playlist on the whole screen, clock in the corner',
    'ওপরে লোগো ও ঘড়ি, বড় ভিডিও, পাশে অফার, নিচে নোটিশ': 'Logo and clock on top, big video, offers beside it, a notice bar below',
    'পাশের অংশে কোন প্লেলিস্ট': 'Playlist for the side area', 'পাশের ছবি বসানো': 'Side pictures', 'পুরো ঘর ভরাট': 'Fill the area', 'পুরো ছবি দেখান': 'Show the whole picture',
    'হেডারে নাম (খালি = কনটেন্টের নাম)': 'Name in the header (empty = the name in Content)',
    'নামের পাশে স্ক্রিনের গ্রুপ / শাখা (যেমন “· গুলশান শাখা”)': 'Show the screen’s group / branch after the name',
    'হেডারের রং': 'Header colour', 'নোটিশ বারের রং': 'Notice bar colour',
    'নোটিশ বার (প্রতি লাইনে একটা; একাধিক হলে ৮ সেকেন্ড পর পর বদলাবে, খালি = বার দেখাবে না)': 'Notice bar (one per line; several lines change every 8 seconds; empty = no bar)',
    'ওপরে হেডার দেখান': 'Show the header', 'ঘড়ি আর তাপমাত্রা দেখান': 'Show the clock and temperature', '— নেই (বড় অংশ পুরো চওড়া) —': '— none (main area full width) —',
    'লোগো আর নাম আসে “কনটেন্ট” পাতা থেকে। নিচের চলমান লেখা দিন “বার্তা ও নোটিশ” → টিকার থেকে। বড় অংশে বাছাই করা প্লেলিস্ট চলে (সময়সূচি মেনে); পাশের অংশের ছবি প্রায় বর্গাকার হলে ভালো দেখায় (যেমন 900×1000)। পাশের প্লেলিস্ট না বাছলে বড় অংশ পুরো চওড়া হবে।': 'The logo and name come from the Content page. Set the scrolling text in Messages & notices → ticker. The main area plays the scheduled playlist; side pictures look best nearly square (e.g. 900×1000). With no side playlist the main area takes the full width.', 'টি আরও': ' more',

    // ---- signage page (generic names), screen control
    "পণ্য-স্লাইড (ঐচ্ছিক) — দাম, তুলনা ও অফার": "Product slides (optional) — prices, comparison and offers",
    "পণ্য": "Products",
    "পণ্য একবার এখানে লিখুন, তারপর প্লেলিস্টে “+ পণ্য-স্লাইড” দিয়ে একক পণ্য, তুলনা বা অফার ওয়াল বানান। দাম বদলালে সব স্লাইডে নিজে থেকে বদলাবে; কিস্তি টিভি নিজে হিসাব করে। অফারের দাম শুধু অফার চলাকালীন দেখায়।": "Enter each product here once, then use “+ Product slide” in a playlist for a single product, a comparison or an offer wall. Price changes reach every slide by themselves; the screen works out the instalments. Offer prices show only while the offer runs.",
    "+ পণ্য যোগ": "+ Add product",
    "+ ৩টা ডেমো পণ্য (নমুনা)": "+ 3 demo products (samples)",
    "QR কোড: “QR লিংক” ঘরে যেকোনো লিংক দিন (পণ্যের ওয়েবসাইট পাতা, ফেসবুক পেজ, বা হোয়াটসঅ্যাপ: https://wa.me/8801XXXXXXXXX) — টিভি নিজেই সেই লিংকের QR কোড বানিয়ে স্লাইডে বসাবে। খালি রাখলে QR দেখাবে না।": "QR code: put any link in “QR link” (the product’s web page, a Facebook page or WhatsApp: https://wa.me/8801XXXXXXXXX) — the TV makes the QR code for that link and puts it on the slide. Leave it empty for no QR code.",
    "চলতি অফার": "Current offer",
    "অফারের নাম": "Offer name",
    "অফার শেষ হবে (খালি = সবসময় চলবে)": "Offer ends (empty = always on)",
    "ছোট লেখা (ঐচ্ছিক)": "Short note (optional)",
    "শেষের সময় দিলে স্লাইডে সেকেন্ড ধরে কাউন্টডাউন চলবে। সময় পার হলে অফার ওয়াল স্লাইড নিজে থেকে বন্ধ হবে আর একক পণ্য/তুলনায় আসল দাম দেখাবে।": "With an end time the slide counts down to the second. When the time is up the offer-wall slide stops by itself and single-product / comparison slides show the regular price.",
    "+ পণ্য-স্লাইড": "+ Product slide",
    "+ লেখা (Text)": "+ Text",
    "+ ওয়েব পেজ": "+ Web page",
    "MP4 ভিডিও বা JPG/PNG ছবি। 1920×1080 সবচেয়ে ভালো।": "MP4 videos or JPG/PNG pictures. 1920×1080 works best.",
    "প্রতিটা স্ক্রিনের কোণে স্ক্রিন নম্বর সবসময় দেখান (বসানোর সময় কাজে লাগে)": "Always show the screen number in a corner of each screen (handy while installing)",
    "স্বয়ংক্রিয় — মাপ না মিললে পুরো ছবি, পাশে ঝাপসা পটভূমি": "Automatic — when the shape does not fit, the whole picture over a blurred background",
    "সবসময় পুরো জায়গা ভরাট (কিনারা কাটবে)": "Always fill the area (edges are cut)",
    "সবসময় পুরো ছবি দেখান": "Always show the whole picture",
    "পর্দা চালু / বন্ধের সময়সূচি": "Screen on / off schedule",
    "প্রতিদিন নির্দিষ্ট সময়ে পর্দা বন্ধ ও চালু হবে": "Switch the screens off and on at set times every day",
    "বন্ধ হবে": "Off at",
    "চালু হবে": "On at",
    "সব স্ক্রিন:": "All screens:",
    "⏻ পর্দা চালু": "⏻ Screen on",
    "⏻ পর্দা বন্ধ": "⏻ Screen off",
    "🔢 স্ক্রিন নম্বর দেখান": "🔢 Show screen numbers",
    "🔄 রিলোড": "🔄 Reload",
    "প্রতিটি স্ক্রিন — এখানে বাছাই করলে গ্রুপের সেটিংয়ের চেয়ে এটা আগে মানবে": "Each screen — a choice here wins over the group’s setting",
    "প্লেলিস্ট": "Playlist",
    "লেআউট": "Layout",
    "অবস্থান": "Position",
    "ঘোরানো": "Rotation",
    "— গ্রুপ / মূল —": "— group / main —",
    "— আগের মতো —": "— as before —",
    "স্বয়ংক্রিয়": "Automatic",
    "পুরো ভরাট": "Fill",
    "পুরো ছবি": "Whole picture",
    "— মাঝে —": "— centre —",
    "ওপরে": "Top",
    "নিচে": "Bottom",
    "বামে": "Left",
    "ডানে": "Right",
    "— সোজা —": "— upright —",
    "↻ ৯০° (খাড়া)": "↻ 90° (portrait)",
    "↺ ২৭০° (খাড়া)": "↺ 270° (portrait)",
    "রিপোর্ট": "Reports",
    "দেখুন": "Show",
    "⬇ প্লে-ব্যাক রিপোর্ট (Excel)": "⬇ Playback report (Excel)",
    "⬇ কনটেন্ট আপলোড লগ (Excel)": "⬇ Content upload log (Excel)",
    "প্লে-ব্যাক রিপোর্ট: কোন কনটেন্ট কোন স্ক্রিনে কতবার, কত মিনিট চলেছে। আপলোড লগ: কে কখন কোন ফাইল আপলোড করেছেন আর কোন প্লেলিস্ট কোন স্ক্রিন/গ্রুপে পাঠিয়েছেন।": "Playback report: which content played on which screen, how often and for how many minutes. Upload log: who uploaded which file when, and which playlist went to which screen / group.",
    "যেমন: বিজয় অফার": "e.g. Victory Day offer",
    "যেমন: সুযোগ ৩১ ডিসেম্বর পর্যন্ত · সব শোরুমে": "e.g. Until 31 December · at all branches",
    "যেমন: নতুন অ্যাকাউন্টে কোনো ফি নেই — ৩১ ডিসেম্বর পর্যন্ত": "e.g. No fee on new accounts — until 31 December",
    "প্রতিটা স্ক্রিনে ১৫ সেকেন্ড বড় করে তার নম্বর দেখাবে": "Shows each screen’s number in large type for 15 seconds",
    "এই স্ক্রিনে ১৫ সেকেন্ড বড় করে নম্বর দেখাবে": "Shows this screen’s number in large type for 15 seconds",
    "পর্দা চালু": "Screen on",
    "পর্দা বন্ধ": "Screen off",
    "স্ক্রিনশট": "Screenshot",
    "ভাষা: বাংলা": "Language: Bangla",
    "স্ক্রিন (": "Screens (",
    "টি · অনলাইন ": " · online ",
    " · পর্দা বন্ধ ": " · screen off ",
    "প্রতিটি টিভির জন্য আলাদা": "Each TV needs its own",
    "৬ অঙ্কের টিভি টোকেন": "6-digit TV token",
    "লাগে — টোকেন দেন সুপার অ্যাডমিন": "— tokens are given by the super admin",
    "টিভি-অ্যাডমিন মেনুতে (রিমোটে ↑ ↑ ↓ ↓ ← → OK) টোকেন আর রুম নম্বর দিন।": "Enter the token and the room number in the TV-admin menu (remote: ↑ ↑ ↓ ↓ ← → OK).",
    "একটা টোকেন একটা টিভিতেই চলে।": "One token works on one TV only.",
    "সার্ভারের বর্তমান APK:": "APK on the server:",
    "নতুন ভার্সন আপলোড করেন সেবাদাতা; এখান থেকে “নতুন ভার্সন পাঠান” দিয়ে টিভিতে বসাতে পারবেন।": "Your service provider uploads new versions; install one on the TVs from here with “Send new version”.",
    "Section-1 (বড় অংশ)-এ বাছাই করা প্লেলিস্ট চলে (সময়সূচি মেনে)।": "Section-1 (big area) plays the chosen playlist (following the schedule).",
    "Section-2 (পাশের অংশ)-এর ছবি প্রায় বর্গাকার হলে ভালো দেখায় (যেমন 900×1000); Section-2-এর প্লেলিস্ট না বাছলে Section-1 পুরো চওড়া হবে।": "Pictures for Section-2 (side area) look best nearly square (e.g. 900×1000); with no Section-2 playlist, Section-1 takes the full width.",
    "Scroll-এর লেখা এখানে বা “বার্তা ও নোটিশ” → টিকার থেকে দিন।": "Enter the Scroll text here or in “Messages & notices” → ticker.",
    "Section-1: একটা প্লেলিস্ট পুরো স্ক্রিনে, কোণে ঘড়ি": "Section-1: one playlist on the whole screen, clock in the corner",
    "Section-2 (পাশের অংশ) — কোন প্লেলিস্ট": "Section-2 (side area) — playlist",
    "Section-2 ও Section-3-এ ছবি বসানো": "Section-2 and Section-3 picture fit",
    "Scroll — নিচের লেখার বার (প্রতি লাইনে একটা; একাধিক হলে ৮ সেকেন্ড পর পর বদলাবে, খালি = বার দেখাবে না)": "Scroll — text bar at the bottom (one per line; several lines change every 8 seconds, empty = no bar)",
    "Scroll বারের রং": "Scroll bar colour",
    "পণ্য-স্লাইড": "Product slide",
    "আগে ওপরে “পণ্য-স্লাইড” অংশে অন্তত একটা পণ্য যোগ করুন": "First add at least one product in the “Product slides” part above",

    "প্লেলিস্ট, লেআউট ইত্যাদি বদলে ওপরের “সব সেভ করুন” চাপুন। কোনো স্ক্রিনে কিছু না বাছলে তার গ্রুপের সেটিং, তাও না থাকলে পুরো অ্যাকাউন্টের সেটিং মানবে। ঘোরানো শুধু “পুরো পর্দা” লেআউটে। টিভি বসানোর সময় টিভি-অ্যাডমিনে (রিমোটে ↑ ↑ ↓ ↓ ← → OK) এই অ্যাকাউন্টের টিভি কোড আর স্ক্রিন নম্বর দিন।": "After changing playlists, layouts etc. press “Save all” above. A screen with nothing chosen follows its group’s setting, or else the whole account’s. Rotation works only with the “Full screen” layout. When installing a TV, enter this account’s TV code and the screen number in the TV-admin menu (remote: ↑ ↑ ↓ ↓ ← → OK).",
    "বন্ধ মানে পর্দা কালো, কিছু চলবে না, আলো সবচেয়ে কম (Atithi Signage ১.১ থেকে) — টিভি নেটে যুক্ত থাকে, তাই যেকোনো সময় নিচের স্ক্রিন তালিকা থেকে চালু করা যায়। হাতে চালু/বন্ধ করলে সেটা পরের নির্ধারিত সময় পর্যন্ত থাকে।": "Off means a black screen, nothing playing and the lowest backlight (Atithi Signage 1.1 and later) — the TV stays online, so it can be switched on any time from the screen list below. A manual on / off lasts until the next scheduled time.",
    ": নেই।": ": none.",
    "সবুজ = টিভি গত ২ মিনিটে সংকেত পাঠিয়েছে।": "Green = the TV checked in during the last 2 minutes.",
    "রুমে ক্লিক করলে চেক-ইন বা চেক-আউট খোলে।": "Click a room to check in or check out.",
    "ওপরে লোগো ও ঘড়ি, Section-1 বড় অংশ, Section-2 পাশে, নিচে Scroll": "Logo and clock on top, Section-1 big area, Section-2 beside it, Scroll at the bottom",
    "খাড়া পর্দা": "Portrait screen",
    "খাড়া টিভির জন্য: ওপরে লোগো ও ঘড়ি, Section-1 বড় অংশ, নিচে Section-2 ও Section-3 পাশাপাশি, একদম নিচে Scroll": "For upright TVs: logo and clock on top, Section-1 big area, Section-2 and Section-3 side by side below it, Scroll at the bottom",
    "খাড়া টিভিতে নিচের স্ক্রিন তালিকায় সেই স্ক্রিনের": "On an upright TV, in the screen list below set that screen’s",
    "“খাড়া পর্দা” আর": "“Portrait screen” and",
    "90° বা 270° দিন (টিভির নিজের পর্দা খাড়া হলে “সোজা”)। ছবির মাপ: Section-1 প্রায় বর্গাকার (যেমন 1080×1080), Section-2 ও Section-3 প্রায় বর্গাকার (যেমন 900×1000)। খাড়া পর্দায় “বার্তা ও নোটিশ”-এর টিকার দেখায় না, Scroll বার ব্যবহার করুন।": "to 90° or 270° (“upright” if the TV’s own picture is already upright). Picture sizes: Section-1 nearly square (e.g. 1080×1080), Section-2 and Section-3 nearly square (e.g. 900×1000). The “Messages & notices” ticker does not show on portrait screens; use the Scroll bar.",
    "Section-3 (খাড়া পর্দায় Section-2-এর পাশে) — কোন প্লেলিস্ট": "Section-3 (beside Section-2 on portrait screens) — playlist",
    "— নেই —": "— none —",
    "সাইজ / ছোট বিবরণ": "Size / short description",
    "ব্যাজ (ঐচ্ছিক)": "Badge (optional)",
    "দাম (৳)": "Price (৳)",
    "অফারের দাম (৳)": "Offer price (৳)",
    "কিস্তি কত মাস (০ = নেই)": "Instalment months (0 = none)",
    "কিস্তির নোট": "Instalment note",
    "QR লিংক (পণ্যের পাতা)": "QR link (product page)",
    "ফিচার (কমা দিয়ে, ৫টা পর্যন্ত)": "Features (comma-separated, up to 5)",
    "তুলনার তথ্য (প্রতি লাইনে “নাম: মান”)": "Comparison details (one “name: value” per line)",
    "সর্বোচ্চ সেকেন্ড": "Max seconds",
    "📝 লেখা": "📝 Text",
    "পটভূমি": "Background",
    "লেখার রং": "Text colour",
    "ছোট লেখা": "Small text",
    "মাঝারি": "Medium",
    "বড়": "Large",
    "খুব বড়": "Extra large",
    "মাঝে": "Centre",
    "একক পণ্য": "Single product",
    "তুলনা (২টি পণ্য)": "Comparison (2 products)",
    "অফার ওয়াল (১–৩টি পণ্য)": "Offer wall (1–3 products)",
    "— পণ্য বাছুন —": "— choose a product —",
    "ভিডিও সরান": "Remove video",
    "ভিডিও": "Video",
    "পুরো": "whole",
    "অন": "On",
    "নতুন মডেল / সবচেয়ে জনপ্রিয়": "New model / Best seller",
    "০% সুদ · ২০+ ব্যাংকের কার্ডে": "0% interest · on cards of 20+ banks",
    "True RGB, XR Processor, Dolby Vision, ২ বছর ওয়ারেন্টি": "True RGB, XR Processor, Dolby Vision, 2-year warranty",
    "রেজুলেশন: 4K HDR\nবসার দূরত্ব: ৭–১০ ফুট": "Resolution: 4K HDR\nViewing distance: 7–10 ft",
    "পণ্য মুছুন": "Remove product",
    "যা লিখবেন তা-ই পুরো পর্দায় দেখাবে (Enter = নতুন লাইন)": "What you type fills the screen (Enter = new line)",
    "শিরোনাম (ঐচ্ছিক)": "Title (optional)",
    "গ্রুপ / শাখা — গ্রুপের সব স্ক্রিনে একসাথে": "Group / branch — for all screens of the group at once",
    "পাশের অংশ": "side area",
    "(বাকি সব স্ক্রিন)": "(all other screens)",
    "সময়সূচি ": "Schedule ",
    "কাস্টম লেআউট — নিজে সাজান": "Custom layouts — arrange your own",
    "স্ক্রিনকে যত খুশি অংশে ভাগ করুন: প্রতিটা অংশে একটা প্লেলিস্ট বা উইজেট (ঘড়ি, আবহাওয়া, কাউন্টডাউন, QR, লেখা, ওয়েব পেজ)। একটার ওপর আরেকটা রাখা যায়। কোন স্ক্রিনে চলবে: ওপরে “কাস্টম লেআউট” বাছুন, অথবা নিচের স্ক্রিন তালিকায় স্ক্রিন বা গ্রুপের লেআউট থেকে।": "Split the screen into as many zones as you like: each zone holds a playlist or a widget (clock, weather, countdown, QR, text, web page). Zones may overlap. To use one: choose “Custom layout” above, or pick it as a screen’s or group’s layout in the screen list below.",
    "কাস্টম লেআউট": "Custom layout",
    "নিচে নিজের বানানো লেআউট থেকে একটা": "One of your own layouts from below",
    "— আগে নিচে একটা বানান —": "— make one below first —",
    "কাস্টম: ": "Custom: ",
    "লেআউট": "Layout",
    "— এখনো নেই —": "— none yet —",
    "+ নতুন (আড়াআড়ি)": "+ New (landscape)",
    "+ নতুন (খাড়া)": "+ New (portrait)",
    "টেমপ্লেট থেকে": "From a template",
    "— বাছুন —": "— choose —",
    "নাম": "Name",
    "লেআউট মুছুন": "Delete layout",
    "যোগ করুন:": "Add:",
    "প্লেলিস্ট": "Playlist",
    "ঘড়ি": "Clock",
    "আবহাওয়া": "Weather",
    "কাউন্টডাউন": "Countdown",
    "QR কোড": "QR code",
    "লেখা": "Text",
    "ওয়েব পেজ": "Web page",
    "(আড়াআড়ি)": "(landscape)",
    "(খাড়া)": "(portrait)",
    "আড়াআড়ি": "landscape",
    "খাড়া": "portrait",
    "অংশে চাপ দিয়ে টেনে সরান, নিচের ডান কোণ ধরে বড়-ছোট করুন। অংশে ক্লিক করলে নিচে তার সেটিং আসবে।": "Drag a zone to move it, drag its bottom-right corner to resize it. Click a zone to see its settings below.",
    "এখনো কোনো কাস্টম লেআউট নেই। \"+ নতুন\" বা \"টেমপ্লেট থেকে\" দিয়ে শুরু করুন।": "No custom layout yet. Start with \"+ New\" or \"From a template\".",
    "কোনো অংশ বাছা নেই।": "No zone selected.",
    "— সময়সূচি অনুযায়ী (মূল) —": "— by the schedule (main) —",
    "শুরু": "Start", "এখনই → —": "Now → —", "🏪 আমার দোকান": "🏪 My store", "নিচে": "Down", "সাইনেজের কিছু বদল এখনো সেভ হয়নি। সেভ না করে চলে যাবেন?": "Some signage changes are not saved yet. Leave without saving?",
    "MP4 ভিডিও বা JPG/PNG ছবি। 1920×1080 সবচেয়ে ভালো। কম্পিউটার থেকে ফাইল টেনে এনে এখানে ছাড়লেও যোগ হয়; ছবি টেনে ক্রম বদলান।": "MP4 videos or JPG/PNG pictures, 1920×1080 is best. You can also drag files here from your computer; drag pictures to change the order.", "অ্যাডমিন": "Admin", "প্রধান": "Main", "টুলস": "Tools", "সেটিংস": "Settings", "🎨 ব্র্যান্ড": "🎨 Brand", "🎨 ব্র্যান্ড (white-label)": "🎨 Brand (white-label)", "নাম (বাংলা)": "Name (Bangla)", "নাম (English)": "Name (English)",
    "পণ্যের পুরো নাম আলাদা চাইলে (খালি = নাম + টিভি / সাইনেজ)": "Different full product names (empty = name + TV / Signage)", "টিভির নাম (বাংলা)": "TV name (Bangla)", "সাইনেজের নাম (বাংলা)": "Signage name (Bangla)",
    "ফোনের অ্যাপের নাম": "Phone app name", "ওয়েবসাইট / ডোমেইন": "Website / domain", "প্রধান রং": "Main colour", "লোগো (লগইন পাতা)": "Logo (sign-in page)", "চওড়া PNG, স্বচ্ছ পটভূমি": "wide PNG, transparent background",
    "ছোট চিহ্ন (ওপরের বারে)": "Small mark (top bar)", "বর্গাকার, ছোট": "square, small", "ফোনের অ্যাপের আইকন": "Phone app icon", "বর্গাকার PNG, 512×512": "square PNG, 512×512", "নেই (Atithi-র নিজেরটা)": "none (Atithi's own)",
    "সেভ করুন": "Save", "Atithi-তে ফেরত": "Back to Atithi", "টিভি অ্যাপের নাম আর আইকন APK-র ভেতরে থাকে — নতুন APK লাগবে (গাইড: docs/white-label.md)।": "The TV app's name and icon live inside the APK — a new APK is needed (guide: docs/white-label.md).",
    "✔ সেভ হয়েছে — পাতা রিফ্রেশ করলে সব জায়গায় নতুন নাম": "✔ Saved — refresh the page to see the new name everywhere", "সব জায়গায় আবার “অতিথি / Atithi” দেখাবে। ঠিক আছে?": "Everything shows “Atithi” again. OK?",
    "স্ক্রিনে বাধ্যতামূলক ওয়াটারমার্ক (খালি = নেই; গ্রাহক সরাতে পারবে না)": "Forced watermark on screens (empty = none; the customer can't remove it)",
    "💧 ওয়াটারমার্ক — স্ক্রিনের কোণে লোগো বা লেখা": "💧 Watermark — a logo or text in a corner of the screen", "চালু": "On", "লেখা": "Text", "কোণ": "Corner", "নিচে ডানে": "Bottom right", "নিচে বামে": "Bottom left", "ওপরে ডানে": "Top right", "ওপরে বামে": "Top left",
    "স্বচ্ছতা": "Opacity", "খুব হালকা": "Very light", "হালকা": "Light", "মাঝারি": "Medium", "পুরো": "Full", "মাপ (px, Full HD)": "Size (px, Full HD)", "লোগো নেই": "No logo", "লোগো দিন": "Add logo",
    "সব স্ক্রিনের এক কোণে সবসময় ছোট করে আপনার লোগো বা লেখা থাকবে (যেমন দোকানের নাম, বা বিজ্ঞাপনদাতার স্ক্রিনে আপনার নাম)।": "A small logo or text stays in a corner of every screen (your shop's name, or your name on an advertiser's screen).",
    "সেভ করতে নিচের “সব সেভ করুন” চাপুন।": "Press “Save all” below to save.", "✔ লোগো যোগ হলো — “সব সেভ করুন” চাপুন": "✔ Logo added — press “Save all”", "এই লেআউটে": "This layout plays videos in", "টা অংশে একসাথে ভিডিও। অনেক টিভি ও সস্তা বক্স একসাথে ২টার বেশি ভিডিও চালাতে পারে না — বাকিগুলো কালো থাকবে। কয়েকটা ভিডিও জোড়া দিয়ে একটা ভিডিও বানান, বা কিছু অংশে ছবি দিন।": "areas at once. Many TVs and low-cost boxes play only 2 videos at a time — the others stay black. Join some videos into one, or use pictures in some areas.", "এই টিভি একসাথে": "This TV plays", "টা ভিডিও চালাতে পারে — লেআউটে": "videos at once — the layout has", "টা ভিডিও অংশ": "video areas",
    "টিভির ভিডিও চালানোর ক্ষমতা কম: অতিরিক্ত ভিডিও কালো থাকবে। কয়েকটা ভিডিও জোড়া দিয়ে একটা বানান, বা কিছু অংশে ছবি দিন।": "This TV can decode only a few videos at once: the extra ones stay black. Join some videos into one, or put pictures in some areas.", "+ 🎨 তৈরি ডিজাইন": "+ 🎨 Ready design", "🎨 ডিজাইন": "🎨 Design", "ডিজাইন": "Design", "রং": "Colours", "খাড়া স্ক্রিনে দেখুন": "Preview upright",
    "🎨 তৈরি ডিজাইন বাছুন": "🎨 Choose a ready design", "একটা ডিজাইন বাছুন — তারপর নিজের নাম, দাম আর ছবি বসিয়ে দিন। পরে রং ও ডিজাইন বদলানো যাবে।": "Pick a design, then type your own names, prices and photo. Colours and design can be changed later.",
    "ডিজাইনের নিজের রং": "The design's own colours", "যোগ করুন": "Add", "ছোট লেবেল": "Small label", "সময় (যেমন 4 PM – 7 PM)": "Time (e.g. 4 PM – 7 PM)", "চিহ্ন (ইমোজি)": "Icon (emoji)",
    "শিরোনাম": "Title", "বার্তা": "Message", "নিচের লেখা": "Subtitle", "দাম": "Price", "আগের দাম (কাটা দাগ, ঐচ্ছিক)": "Old price (struck through, optional)", "কলাম ১-এর নাম": "Column 1 name", "কলাম ২-এর নাম": "Column 2 name",
    "টাকার চিহ্ন": "Currency sign", "নিচের ছোট লেখা": "Footer", "লোগো": "Logo", "ছবি": "Picture", "নেই": "none", "বদলান": "Change", "+ ছবি দিন": "+ Add picture", "সরান": "Remove",
    "সারি": "Rows", "দিন ও সময়": "Days and times", "আইটেম": "Items", "+ আরেকটা": "+ One more", "নাম": "Name", "আগের দাম": "Old price", "ছোট বর্ণনা (ঐচ্ছিক)": "Short description (optional)",
    "নাম (যেমন US Dollar)": "Name (e.g. US Dollar)", "দিন (যেমন Friday)": "Day (e.g. Friday)", "মান ১": "Value 1", "মান ২": "Value 2", "সময়": "Time",
    "✔ ডিজাইন যোগ হলো — নিজের লেখা ও দাম বসিয়ে সেভ করুন": "✔ Design added — type your own text and prices, then save", "ডিজাইনে অন্তত একটা শিরোনাম দিন": "Give the design at least a title",
    "ডিজাইন লোড হয়নি — পাতা রিফ্রেশ করুন": "Designs did not load — refresh the page", "✔ ছবি যোগ হলো": "✔ Picture added",
    "গাঢ় ক্যাফে": "Dark café", "ক্রিম বেকারি": "Cream bakery", "লাল অফার": "Hot red", "সবুজ তাজা": "Fresh green", "নীল ব্যাংক": "Corporate navy", "সাদা পরিষ্কার": "Clean white", "📱 রিমোট": "📱 Remote", "যুক্ত হয়নি": "Not connected", "অনলাইন": "Online", "অফলাইন": "Offline", "পর্দা বন্ধ": "Screen off",
    "⏻ চালু": "⏻ On", "⏻ বন্ধ": "⏻ Off", "🔄 রিলোড": "🔄 Reload", "🔢 নম্বর": "🔢 Number", "📷 স্ক্রিনশট": "📷 Screenshot",
    "⏻ সব চালু": "⏻ All on", "⏻ সব বন্ধ": "⏻ All off", "🔄 সব রিলোড": "🔄 Reload all", "📢 এখনই দেখান": "📢 Show now", "🎫 টোকেন": "🎫 Token",
    "ফোনের হোম স্ক্রিনে অ্যাপের মতো বসাতে: ব্রাউজারের মেনু (⋮ বা শেয়ার) → “Add to Home screen / হোম স্ক্রিনে যোগ করুন”।": "To put it on your phone's home screen like an app: browser menu (⋮ or Share) → “Add to Home screen”.",
    "এখনো কোনো স্ক্রিন নেই": "No screens yet", "স্ক্রিনশট আসেনি — স্ক্রিন অফলাইন?": "No screenshot — is the screen offline?",
    "— গ্রুপ / মূল —": "— group / main —", "— আগের মতো —": "— as before —", "পুরো পর্দা": "Full screen", "বিভক্ত পর্দা": "Split screen", "খাড়া পর্দা": "Portrait screen", "স্ক্রিনের ভাষা (সময়, তারিখ, তাপমাত্রা, জায়গার নাম)": "Screen language (time, date, temperature, place name)", "টেনে অংশের মাপে বসান (কাটবে না, ফাঁকা থাকবে না — আকৃতি একটু বদলাতে পারে)": "Stretch to the zone (nothing cut, no empty sides — the shape may change a little)", "টেনে মাপে বসান": "Stretch to fit", "খালি": "free", "সেভ করলে সব স্ক্রিন নিজে থেকে রিলোড হয়ে কয়েক সেকেন্ডে নতুনটা দেখায়।": "Saving reloads every screen by itself; the new content shows in a few seconds.", "শুধু এই স্ক্রিন রিলোড": "Reload this screen only", "এই গ্রুপের সব স্ক্রিন রিলোড": "Reload every screen in this group", "লেখার মাপ (px, ১–১০০০)": "Text size (px, 1–1000)", "খালি = অংশ অনুযায়ী নিজে থেকে": "empty = fits the zone by itself", "উন্নত: শতাংশে মাপ (যেকোনো মাপের স্ক্রিনে একই অনুপাত)": "Advanced: size in percent (same proportions on any screen size)", "(দোকানের নেটওয়ার্ক)": "(local network)", "(ইন্টারনেট)": "(internet)", "শেষ": "End", "শেষ হয়েছে": "Ended", "এখনো শুরু হয়নি": "Not started yet", "শেষের তারিখ শুরুর তারিখের আগে হতে পারে না": "The end date cannot be before the start date",
    "নামাজের সময়": "Prayer times", "টোকেন নম্বর": "Token number", "জায়গা: “কনটেন্ট” → আবহাওয়ার শহর (না থাকলে ঢাকা)। হিসাব: ফজর ও এশা ১৮°, আসর হানাফি। মসজিদের সময়ের সাথে মেলাতে মিনিট যোগ/বিয়োগ করুন:": "Place: “Content” → the weather city (else Dhaka). Fajr and Isha 18°, Asr Hanafi. Add or take minutes to match your mosque:",
    "ফজর (± মিনিট)": "Fajr (± min)", "যোহর / জুমা (± মিনিট)": "Dhuhr / Jumuah (± min)", "আসর (± মিনিট)": "Asr (± min)", "মাগরিব (± মিনিট)": "Maghrib (± min)", "এশা (± মিনিট)": "Isha (± min)",
    "কোন কাউন্টার": "Which counter", "সব কাউন্টার (শেষে ডাকা নম্বর বড় করে)": "All counters (the last called number big)",
    "নম্বর ডাকা হয় “🎫 টোকেন” পাতা থেকে (ফোনেও চলে)। নতুন নম্বরে স্ক্রিনে টুং শব্দ হবে।": "Numbers are called from the “🎫 Token” page (works on a phone). A new number plays a chime on the screen.",
    "📢 এখনই দেখান — জরুরি বার্তা": "📢 Show now — urgent message", "এক ক্লিকে বেছে নেওয়া স্ক্রিনে সাথে সাথে পুরো পর্দা জুড়ে একটা বার্তা দেখাবে, ঠিক করা সময় পর্যন্ত। তারপর আগের কন্টেন্ট নিজে থেকে ফিরবে।": "One click shows a full-screen message on the chosen screens at once, for the time you set. Then the content comes back by itself.",
    "বার্তা": "Message", "কোথায় দেখাবে": "Where", "সব স্ক্রিন": "All screens", "কতক্ষণ": "How long", "📢 এখনই দেখান": "📢 Show now", "⏹ বন্ধ করুন": "⏹ Stop",
    "এখন চলছে:": "Running now:", "বার্তা লিখুন": "Write a message", "📢 পাঠানো হয়েছে — কয়েক সেকেন্ডে স্ক্রিনে দেখাবে": "📢 Sent — it shows on the screens in a few seconds", "⏹ বন্ধ হয়েছে": "⏹ Stopped",
    "৫ মিনিট": "5 minutes", "১৫ মিনিট": "15 minutes", "৩০ মিনিট": "30 minutes", "১ ঘণ্টা": "1 hour", "২ ঘণ্টা": "2 hours", "৪ ঘণ্টা": "4 hours", "২৪ ঘণ্টা": "24 hours",
    "🎫 টোকেন": "🎫 Token", "🎫 টোকেন ডিসপ্লে": "🎫 Token display", "▶ পরের জন": "▶ Next", "🔔 আবার ডাকুন": "🔔 Call again", "✎ নম্বর দিন": "✎ Set number",
    "শেষ দেওয়া নম্বর:": "Last number given:", "↺ সব শূন্য থেকে (নতুন দিন)": "↺ Start from zero (new day)", "কাউন্টার সাজান": "Set up counters",
    "কাউন্টারের নাম (প্রতি লাইনে একটা)": "Counter names (one per line)", "নম্বরের আগে অক্ষর (ঐচ্ছিক, যেমন A)": "Letter before the number (optional, e.g. A)",
    "নম্বর দিন": "Set number", "টোকেন নম্বর ": "Token number", "দেখান": "Show", "সব কাউন্টারের নম্বর শূন্য থেকে শুরু হবে। চালিয়ে যাবেন?": "All counters start again from zero. Continue?",
    "কাউন্টারে “পরের জন” চাপলে পরের নম্বর সেই কাউন্টারে যাবে আর স্ক্রিনে বড় করে দেখাবে (টুং শব্দসহ)। স্ক্রিনে দেখাতে লেআউটে “🎫 টোকেন নম্বর” অংশ যোগ করুন।": "Press “Next” at a counter: the next number goes to it and shows big on the screens (with a chime). To show it, add a “🎫 Token number” zone to a layout.",
    "টোকেন ডিসপ্লে": "Token display", "কাউন্টারে পরের টোকেন ডাকা (শুধু সাইনেজ)": "Call the next token at a counter (signage only)", "কাউন্টারে পরের টোকেন ডাকা": "Call the next token at a counter",
    "স্ক্রিন বন্ধ / অফলাইন:": "screens off / offline:", "দেখুন": "See", "🔔 নোটিফিকেশন চালু": "🔔 Turn on notifications",
    "স্থায়ীভাবে মুছুন": "Delete for good", "🗑 স্থায়ীভাবে মুছুন": "🗑 Delete for good", "স্থায়ীভাবে মুছবেন:": "Delete for good:",
    "নিশ্চিত করতে কাস্টমারের নাম হুবহু লিখুন:": "To confirm, type the customer's name exactly:", "নাম মেলেনি — কিছু মোছা হয়নি": "The name did not match — nothing was deleted",
    "মোছা হচ্ছে… (আগে নিরাপত্তা কপি তৈরি হচ্ছে)": "Deleting… (making a safety copy first)", "কাস্টমার মোছা": "Customer deleted",
    "মোছার আগে সার্ভার নিজে থেকে পুরো একটা নিরাপত্তা কপি রাখবে (সুপার অ্যাডমিন → ব্যাকআপ থেকে ফেরানো যায়)। শুধু সাময়িকভাবে বন্ধ করতে চাইলে “বদলান” → “চালু” টিক তুলে দিন।": "Before deleting, the server keeps a full safety copy (it can be restored from Super admin → Backups). To switch a customer off only for a while, use “Edit” → untick “Active”.",
    "মাপ পিক্সেলে": "Size in pixels", "Full HD স্ক্রিন:": "Full HD screen:", "চওড়া (px)": "Width (px)", "উঁচু (px)": "Height (px)",
    "বাঁ থেকে (px)": "From left (px)", "ওপর থেকে (px)": "From top (px)",
    "▦ পর্দা সমান ভাগ করুন": "▦ Split the screen equally", "(নিখুঁত সমান অংশ, পিক্সেল মেপে)": "(exactly equal zones, measured in pixels)",
    "কলাম (পাশাপাশি)": "Columns (side by side)", "সারি (ওপর-নিচ)": "Rows (top to bottom)", "নিচে লেখার ফিতা (px, ০ = নেই)": "Text strip at the bottom (px, 0 = none)",
    "ভাগ করুন": "Split", "আগের প্লেলিস্ট/ছবির অংশগুলোর কন্টেন্ট ক্রম অনুযায়ী নতুন অংশে বসে যাবে; ঘড়ি, QR ইত্যাদি যেমন আছে থাকবে।": "The content of the old playlist / picture zones moves into the new zones in order; clock, QR and the rest stay as they are.",
    "কোন স্ক্রিনের জন্য": "For which screen", "সব স্ক্রিন (পুরো অ্যাকাউন্ট)": "All screens (whole account)",
    "একটা স্ক্রিন বা গ্রুপ বাছলে শুধু সেখানে যা চলে তা-ই নামবে — ফাইল ছোট হবে। আগে “সব সেভ করুন” চাপুন — সেভ করা সেটিংই নামবে।": "Choose a screen or group to download only what plays there — a smaller file. Press “Save all” first — the saved settings are downloaded.",
    "এই নামে কোনো স্ক্রিন বা গ্রুপ নেই": "No screen or group by that name",
    "YouTube-এর যেকোনো লিংক (ভিডিও, Shorts) দিলে নিজে থেকে চলবে — শব্দ ছাড়া, বারবার, নেট লাগবে। কিছু সাইট অন্য অ্যাপের ভেতরে খুলতে দেয় না — আগে একটা স্ক্রিনে দেখে নিন।": "Any YouTube link (video, Shorts) plays by itself — silent, looping, needs internet. Some sites refuse to open inside another app — check on one screen first.",
    "ওয়েব পেজ বা YouTube লিংক": "Web page or YouTube link",
    "YouTube লিংক নিজে থেকে চলবে (শব্দ ছাড়া, বারবার); নেট লাগবে, পেনড্রাইভে যায় না।": "A YouTube link plays by itself (silent, looping); it needs internet and is not put on a pendrive.",
    "💾 পেনড্রাইভ — নেট ছাড়া চালানো": "💾 Pendrive — play without internet",
    "এই পাতার সব প্লেলিস্ট, লেআউট, লেখা আর ফাইল একটা ZIP ফাইলে নামবে। ZIP ফাইলটা পেনড্রাইভে রেখে স্ক্রিনে লাগান — খুলতে হবে না।": "All playlists, layouts, texts and files of this page download as one ZIP file. Put the ZIP on a pendrive and plug it into the screen — no need to unzip.",
    "স্ক্রিন ১০ সেকেন্ড পর কপি করে নিয়ে নেট ছাড়াই হুবহু এভাবে চালাবে।": "After 10 seconds the screen copies it and plays exactly this, without internet.",
    "⬇ পেনড্রাইভের জন্য নামান": "⬇ Download for pendrive", "আগে “সব সেভ করুন” চাপুন — সেভ করা সেটিংই নামবে।": "Press “Save all” first — the saved settings are downloaded.",
    "নিয়ম ও সহজ ফোল্ডার": "Rules and the simple folder",
    "শেষে যেটা দেওয়া হয়েছে, সেটাই চলবে:": "The latest one wins:",
    "পেনড্রাইভ লাগালে তার কন্টেন্ট চলবে; পরে এখানে কিছু বদলে সেভ করলে স্ক্রিন আবার সার্ভারের কন্টেন্টে ফিরবে (নেট থাকলে)। স্ক্রিন তালিকা থেকেও “↩ সার্ভারে” চাপে ফেরানো যায়।": "a plugged-in pendrive plays; if you later change and save something here, the screen goes back to the server's content (when online). “↩ Server” in the screens list does the same.",
    "পেনড্রাইভ খুলে ফেললেও কপি করা কন্টেন্ট চলতে থাকবে।": "The copied content keeps playing after the pendrive is pulled out.",
    "সহজ ফোল্ডার (প্যানেল ছাড়া):": "Simple folder (no panel):",
    "পেনড্রাইভে": "On the pendrive make an", "ফোল্ডার বানিয়ে তাতে ভিডিও, ছবি, PDF বা .txt (লেখা) রাখুন — নামের ক্রমে পুরো পর্দায় চলবে।": "folder with videos, pictures, PDFs or .txt (text) — they play full screen in name order.",
    "ফোল্ডার থাকলে বিভক্ত পর্দা;": "folders = split screen;", "= নিচের চলমান লেখা;": "= the moving text at the bottom;", "-এ": "with", "লিখলে খাড়া লেআউট।": "= upright layout.",
    "পেনড্রাইভ FAT32 বা exFAT হলে ভালো। প্রথমবার Android ১১+ টিভিতে “All files access” অনুমতি চাইবে — দিতে হবে।": "FAT32 or exFAT pendrives work best. The first time, Android 11+ TVs ask for “All files access” — allow it.",
    "পেনড্রাইভ থেকে চলছে": "Playing from pendrive", "সার্ভারে": "Server", "পেনড্রাইভের কন্টেন্ট বন্ধ করে সার্ভারের কন্টেন্ট চালাবে": "Stops the pendrive content and plays the server's",
    "সার্ভারের কন্টেন্টে ফেরানোর নির্দেশ": "Back-to-server command", "পেনড্রাইভের ফাইল নামানো": "Pendrive download",
    "— এই অংশের নিজের ফাইল (ভিডিও / ছবি / PDF) —": "— this zone's own files (video / picture / PDF) —",
    "এই অংশের ফাইল": "This zone's files", "(ওপর থেকে নিচে পালা করে চলবে)": "(they play in turn, top to bottom)",
    "টি নিজের ফাইল": "own files", "ফাইল যোগ করুন": "Add files",
    "খুব ধীরে": "Very slow", "খুব দ্রুত": "Very fast", "Scroll-এর লেখা কীভাবে দেখাবে": "How the Scroll text shows",
    "স্থির — একাধিক লাইন হলে ৮ সেকেন্ড পর পর বদলাবে": "Still — several lines change every 8 s",
    "চলমান: ডান থেকে বাঁয়ে ←": "Moving: right to left ←", "চলমান: বাঁ থেকে ডানে →": "Moving: left to right →",
    "Scroll — নিচের লেখার বার (প্রতি লাইনে একটা; চলমান হলে সব লাইন একটানা চলবে; খালি = বার দেখাবে না)": "Scroll — the text bar at the bottom (one line each; when moving, all lines run one after another; empty = no bar)",
    "+ 🎬 ভিডিও": "+ 🎬 Video", "+ 🖼 ছবি": "+ 🖼 Picture",
    "ফন্ট": "Font", "সাইজ (px)": "Size (px)", "মোটা / পাতলা": "Weight", "মোটা (Bold)": "Bold", "সাধারণ": "Normal",
    "বাঁকা (Italic)": "Italic", "দুই রঙের পটভূমি": "Two-colour background", "ছায়া": "Shadow",
    "পাশাপাশি অবস্থান": "Horizontal position", "ওপর-নিচ অবস্থান": "Vertical position",
    "চলমান লেখা": "Scrolling text", "না — স্থির": "No — still", "ডান থেকে বাঁয়ে ←": "Right to left ←", "বাঁ থেকে ডানে →": "Left to right →",
    "নিচ থেকে ওপরে ↑": "Bottom to top ↑", "চলার গতি": "Speed", "চলার দিক": "Direction", "ধীরে": "Slow", "দ্রুত": "Fast",
    "আসার ধরন (স্থির লেখায়)": "Entry (still text)", "আস্তে ফুটে ওঠা": "Fade in", "বড় হয়ে আসা": "Zoom in", "নিচ থেকে ওঠা": "Rise up",
    "সাধারণ (স্ক্রিনের নিজের)": "Default (the screen's own)", "বাংলা + English": "Bangla + English",
    "খুব ছোট": "Very small", "একটু ছোট": "A bit smaller", "একটু বড়": "A bit larger",
    "প্রতিষ্ঠান": "Business", "প্রতিষ্ঠানের নাম (বাংলা)": "Business name (Bangla)", "স্ক্রিনের তালিকা": "Screens",
    "যেমন 7": "e.g. 7", "যেমন গুলশান শাখা": "e.g. Gulshan branch",
    "প্রতিষ্ঠানের নাম, লোগো, আবহাওয়া, স্ক্রিনের তালিকা": "Business name, logo, weather, screen list", "স্ক্রিনগুলোর অবস্থা দেখা": "See the screens' status",
    "কনটেন্ট সেভ": "Content saved", "প্লেলিস্ট / স্ক্রিন সেটিং সেভ": "Playlists / screen settings saved", "ফাইল আপলোড": "File upload", "রুম যোগ / বদল": "Room added / changed", "স্ক্রিন যোগ / বদল": "Screen added / changed",
    "রুম মোছা": "Room removed", "স্ক্রিন মোছা": "Screen removed", "নোটিশ পাঠানো": "Notice sent", "নোটিশ মোছা": "Notice removed",
    "নতুন ইউজার": "New user", "ইউজার বদল": "User changed", "পাসওয়ার্ড বদল": "Password changed", "ভুল পাসওয়ার্ডে লগইনের চেষ্টা": "Failed login",
    "টিভি সেটিং সেভ": "TV settings saved", "স্ক্রিন সেটিং সেভ": "Screen settings saved", "APK আপলোড": "APK upload", "অ্যাকাউন্ট তৈরি": "Account created",
    "অ্যাকাউন্ট বদল": "Account changed", "পেমেন্ট": "Payment", "মেনু সেভ": "Menu saved", "মেনু মোছা": "Menu item removed", "অর্ডারের অবস্থা": "Order status",
    "চেক-ইন": "Check-in", "চেক-আউট": "Check-out", "বুকিং": "Booking", "বুকিং বদল": "Booking changed", "বুকিং থেকে চেক-ইন": "Check-in from booking",
    "ইনভয়েস": "Invoice", "পেমেন্ট যোগ": "Payment added", "পেমেন্ট মোছা": "Payment removed", "রুমের পরিষ্কারের অবস্থা": "Room cleaning status",
    "সেবা অনুরোধ": "Service request", "সেবার সেটিং": "Service settings", "ব্যাকআপ ডাউনলোড": "Backup download", "ক্লাউড ব্যাকআপ": "Cloud backup",
    "ব্যাকআপ ফেরত": "Backup restore", "টিভি টোকেন তৈরি": "TV token made", "টিভি টোকেন চালু": "TV token activated", "টোকেনের সীমা": "Token limit",
    "রিলোডের নির্দেশ": "Reload command", "রিস্টার্টের নির্দেশ": "Restart command", "আপডেটের নির্দেশ": "Update command",
    "স্ক্রিনশট": "Screenshot", "স্ক্রিন নম্বর দেখানো": "Show screen number", "অতিথির লগইন মোছা": "Guest sign-ins cleared", "রুম": "Room",
    "প্রতিটা অংশের মাপ এডিটরে লেখা": "Each zone's size is shown in the editor",
    "অংশে চাপ দিয়ে টেনে সরান, নিচের ডান কোণ ধরে বড়-ছোট করুন। অংশে ক্লিক করলে নিচে তার সেটিং আসবে। প্রতিটা অংশে লেখা মাপ (যেমন 1080×768 px) হলো Full HD স্ক্রিনে সেই অংশের ছবি/ভিডিওর সঠিক মাপ।": "Drag a zone to move it, drag its bottom-right corner to resize it. Click a zone to see its settings below. The size written in each zone (e.g. 1080×768 px) is the exact picture/video size for that zone on a Full HD screen.",
    "সব জমা": "All stored",
    "জমা হচ্ছে": "Storing",
    "জায়গা কম": "Low space",
    "স্ক্রিনে জমা": "Stored on the screen", "খালি জায়গা": "free space",
    "প্রতিটা স্ক্রিনে আলাদা কন্টেন্ট": "Different content on each screen",
    "(খালি রাখলে ওপরেরটাই দেখাবে)": "(left empty = the one above)",
    "— ওপরেরটাই —": "— same as above —",
    "— ওপরের লিংকই —": "— same link as above —",
    "স্ক্রিন / গ্রুপ": "Screen / group",
    "স্ক্রিন": "Screen",
    "গ্রুপ": "Group",
    "প্রতিটা স্ক্রিনে আলাদা কন্টেন্ট দিতে আগে নিচের “স্ক্রিন” তালিকায় স্ক্রিন যোগ করুন।": "To give each screen its own content, first add screens in the “Screens” list below.",
    "— কিছু না —": "— nothing —",
    "ভিডিওর শব্দ (একটা অংশেই রাখুন)": "Video sound (keep it on one zone only)",
    "লেখার রং": "Text colour",
    "তারিখও দেখান": "Show the date too",
    "শহর বদলাতে: “কনটেন্ট” পাতা → আবহাওয়া।": "To change the city: “Content” page → weather.",
    "শেষ হবে": "Ends at",
    "ওপরের লেখা": "Text above",
    "শেষ হলে যা দেখাবে": "Shown when it ends",
    "QR লিংক": "QR link",
    "নিচের লেখা": "Text below",
    "চলমান লেখা (ডান থেকে বাঁয়ে)": "Running text (right to left)",
    "অবস্থান": "Position",
    "মাঝে": "Centre",
    "বামে": "Left",
    "ডানে": "Right",
    "ওয়েব পেজের ঠিকানা": "Web page address",
    "লেখার আকার": "Text size",
    "ছোট": "Small",
    "স্বাভাবিক": "Normal",
    "বড়": "Large",
    "স্বচ্ছ (নিচের জিনিস দেখা যাবে)": "Transparent (what is under it shows)",
    "রং": "Colour",
    "পটভূমির রং": "Background colour",
    "পটভূমি": "Background",
    "বাঁ থেকে (%)": "From left (%)",
    "ওপর থেকে (%)": "From top (%)",
    "চওড়া (%)": "Width (%)",
    "উঁচু (%)": "Height (%)",
    "⬆ সামনে আনুন": "⬆ Bring to front",
    "⬇ পেছনে পাঠান": "⬇ Send to back",
    "⧉ কপি": "⧉ Copy",
    "✕ অংশ মুছুন": "✕ Delete zone",
    "ভিডিও + পাশে ছবি + নিচে লেখা": "Video + pictures beside it + text below",
    "পুরো ভিডিও + কোণে ঘড়ি": "Full video + clock in the corner",
    "দুটো ভিডিও + মাঝে ঘড়ি": "Two videos + clock in the middle",
    "চার ভাগ": "Four parts",
    "খাড়া: ওপরে ভিডিও, মাঝে ছবি, নিচে QR ও লেখা": "Portrait: video on top, pictures in the middle, QR and text below",
    "নতুন লেআউট": "New layout",
    "খাড়া লেআউট": "Portrait layout",
    "নামহীন": "Untitled",
    "কাস্টম লেআউট বাছা হয়নি — আগে নিচে একটা লেআউট বানান": "No custom layout chosen — make one below first",
    // ---- server messages
    'লগইন করুন': 'Please sign in', 'অনেকবার ভুল পাসওয়ার্ড — ১৫ মিনিট পর আবার চেষ্টা করুন': 'Too many wrong passwords — try again in 15 minutes', 'ইউজারনেম বা পাসওয়ার্ড ভুল': 'Wrong username or password', 'এই কাজের অনুমতি নেই': 'You do not have permission for this',
    'আগে একটা হোটেল বাছুন': 'Choose a hotel first', 'আপনার হোটেলের অ্যাকাউন্ট এখন বন্ধ। সেবাদাতার সাথে যোগাযোগ করুন।': 'Your hotel’s account is switched off. Contact your service provider.',
    'অজানা রুম': 'Unknown room', 'অতিথির নাম দিন': 'Enter the guest name', 'চেক-আউটের সময় ঠিক নয়': 'Check-out time is not valid', 'রুম ভাড়া ঠিক নয়': 'Room rate is not valid',
    'খাবারের নাম দিন': 'Enter the item name', 'দাম ঠিক নয়': 'Price is not valid', 'নোটিশের লেখা দিন': 'Enter the notice text', 'ফ্লোর বা রুম নম্বর দিন': 'Enter a floor or room number',
    'শেষের সময় শুরুর পরে হতে হবে': 'The end must be after the start', 'বর্তমান পাসওয়ার্ড ভুল': 'Current password is wrong', 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষর': 'New password: at least 6 characters',
    'পাসওয়ার্ড কমপক্ষে ৬ অক্ষর': 'Password: at least 6 characters', 'ইউজারনেম ৩–৩০ অক্ষর (a-z, 0-9)': 'Username: 3–30 characters (a-z, 0-9)', 'এই ইউজারনেম আগেই আছে': 'That username is taken',
    'এই ইউজারনেম আগেই আছে (সব হোটেল মিলিয়ে ইউজারনেম আলাদা হতে হবে)': 'That username is taken (usernames are unique across all hotels)', 'নিজের ম্যানেজার অনুমতি সরানো যাবে না': 'You cannot remove your own manager role',
    'পিন ৪ অঙ্কের হতে হবে': 'The PIN must be 4 digits', '১২৩৪ পিন রাখা যাবে না': '1234 is not allowed as the PIN', 'ভলিউম ১০–১০০': 'Volume 10–100', 'কম্বিনেশন ৪–১২টি তীর/OK বোতাম': 'Combination: 4–12 arrow/OK keys',
    'সার্ভারে এখনো নতুন APK আপলোড হয়নি': 'No APK has been uploaded to the server yet', 'রুম বাছুন': 'Choose rooms', 'হোটেলের নাম দিন': 'Enter the hotel name', 'রুম নম্বর ঠিক নয়': 'Room number is not valid',
    'ইনভয়েসে কিছু নেই — অর্ডার নেই, অতিরিক্ত লাইনও দেওয়া হয়নি': 'Nothing to invoice — no orders and no extra lines', 'সময়সীমা ঠিক নয়': 'The period is not valid', 'টাকার পরিমাণ ঠিক নয়': 'The amount is not valid',
    'মেয়াদের তারিখ ঠিক নয়': 'The date is not valid', 'শুধু MP4/WebM ভিডিও বা JPG/PNG/WebP/GIF ছবি': 'Only MP4/WebM videos or JPG/PNG/WebP/GIF pictures', 'শুধু PNG, JPG, WebP বা GIF ছবি': 'Only PNG, JPG, WebP or GIF pictures',
    'সার্ভারে সমস্যা হয়েছে': 'Server error', 'হোটেল নেই': 'Hotel not found', 'অর্ডার নেই': 'Order not found', 'ইনভয়েস নেই': 'Invoice not found', 'ইউজার নেই': 'User not found', 'খাবার নেই': 'Item not found',
    'ম্যানেজারের ইউজারনেম ৩–৩০ অক্ষর (a-z, 0-9)': 'Manager username: 3–30 characters (a-z, 0-9)', 'ম্যানেজারের পাসওয়ার্ড কমপক্ষে ৬ অক্ষর': 'Manager password: at least 6 characters',
    'প্রথম মেয়াদ ১–৩৬৬০ দিন (খালি = সীমাহীন)': 'First period 1–3660 days (empty = no limit)', 'মাস ০–৩৬': 'Months 0–36', 'ধরন ঠিক নয়': 'Type is not valid', 'রোল ঠিক নয়': 'Role is not valid',
    'অ্যাডমিন প্যানেল শুধু স্টাফ নেটওয়ার্ক থেকে খোলা যায়।': 'The admin panel only opens from the staff network.', 'সেবার মেয়াদ শেষ হয়েছে। নবায়নের জন্য সেবাদাতার সাথে যোগাযোগ করুন:': 'The subscription has ended. Contact your service provider to renew:'
  };

  var BN = 'ঀ-৲৴-৿'; // Bangla letters, not the ৳ sign
  var esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  // Phrases (with a space, punctuation, emoji or digit) are replaced inside longer text; single words only
  // when they are the whole text, so names of hotels, guests and dishes stay as typed.
  var frags = Object.keys(D).filter(function (k) { return /[^ঀ-৿]/.test(k) && k.replace(/[^ঀ-৿]/g, '').length >= 2; })
    .sort(function (a, b) { return b.length - a.length; });
  var RE = new RegExp('(?<![' + BN + '])(?:' + frags.map(esc).join('|') + ')(?![' + BN + '])', 'g');
  var BND = '০১২৩৪৫৬৭৮৯';
  // Signage and showroom accounts have screens, not TVs: admin.js sets window.ADMIN_SCREEN for them.
  // The brand names (Atithi TV, অতিথি টিভি) and TV kinds (Google / Android / Smart TV) stay.
  var BN_TV = { 'টিভি': 'স্ক্রিন', 'টিভির': 'স্ক্রিনের', 'টিভিতে': 'স্ক্রিনে', 'টিভিতেই': 'স্ক্রিনেই', 'টিভিও': 'স্ক্রিনও', 'টিভিগুলো': 'স্ক্রিনগুলো', 'টিভিগুলোর': 'স্ক্রিনগুলোর', 'টিভিকে': 'স্ক্রিনকে', 'টিভিটা': 'স্ক্রিনটা' };
  function screenWords(s) {
    if (!window.ADMIN_SCREEN) return s;
    s = s.replace(/(অতিথি |Atithi )?টিভি(র|তেই|তে|গুলোর|গুলো|কে|টা|ও)?(?![ঀ-৿])/g, function (m, brand) { return brand ? m : BN_TV[m] || m; });
    if (EN) s = s.replace(/^(\s*)(?:ফ্লোর|গ্রুপ) (?=[ঀ-৿])/, '$1Group ');
    s = s.replace(/ফ্লোর(?![ঀ-৿])/g, 'গ্রুপ').replace(/\bFloor\b/g, 'Group').replace(/\bfloor\b/g, 'group');
    s = s.replace(/রুম নম্বর/g, 'স্ক্রিন নম্বর').replace(/\bRoom number\b/g, 'Screen number').replace(/\broom number\b/g, 'screen number');
    s = s.replace(/রুম(ের|ে)?(?![ঀ-৿])/g, function (m, x) { return 'স্ক্রিন' + (x || ''); })
      .replace(/\bRoom(s?)\b/g, 'Screen$1').replace(/\broom(s?)\b/g, 'screen$1');
    return s.replace(/(Atithi |Google |Android |Smart |Live )?\bTV(s?)\b/g, function (m, brand, pl, at, all) {
      if (brand) return m;
      var start = /^[^A-Za-z]*$/.test(all.slice(0, at)) || /[.!?:]\s+$/.test(all.slice(0, at));
      return (start ? 'Screen' : 'screen') + (pl ? 's' : '');
    });
  }
  window.adminScreenWords = screenWords;
  // white-label: this server's own brand in place of Atithi (only whole product names: "অতিথি" alone also means "guest")
  var B = window.BRAND || null;
  function brandText(s) {
    if (!B || !s || !/অতিথি|Atithi|atithitv/i.test(s)) return s;
    var tvBn = B.tvBn || (B.bn + ' টিভি'), tvEn = B.tvEn || (B.en + ' TV'), sgBn = B.sgBn || (B.bn + ' সাইনেজ'), sgEn = B.sgEn || (B.en + ' Signage');
    return s.replace(/অতিথি টিভির/g, tvBn + '-এর').replace(/অতিথি টিভি/g, tvBn).replace(/অতিথি সাইনেজ/g, sgBn)
      .replace(/Atithi TV/g, tvEn).replace(/Atithi Signage/g, sgEn).replace(/Atithi Remote/g, B.appName || (B.en + ' Remote'))
      .replace(/(?:https?:\/\/)?(?:app\.|www\.)?atithitv\.com/gi, B.domain || '').replace(/\bAtithi\b/g, B.en);
  }
  window.adminBrand = brandText;
  function tr(s) { return brandText(screenWords(EN ? trEn(s) : s)); }
  function trEn(s) {
    if (!/[ঀ-৿]/.test(s)) return s;
    var t = s.trim();
    if (Object.prototype.hasOwnProperty.call(D, t)) return s.replace(t, D[t]);
    var m = /^(.*\d.*) পর্যন্ত$/.exec(t); // "1 Jan 2027 পর্যন্ত"
    if (m) return s.replace(t, 'until ' + m[1]);
    // a single word with numbers or punctuation around it ("ফ্লোর 3", "রুম 101:")
    var core = t.replace(/^[\d০-৯\s#·:,.()\-]+|[\d০-৯\s#·:,.()\-]+$/g, '');
    if (core !== t && Object.prototype.hasOwnProperty.call(D, core)) s = s.replace(core, D[core]);
    return s.replace(RE, function (m) { return D[m]; }).replace(/[০-৯]/g, function (d) { return BND.indexOf(d); });
  }
  var skip = function (el) { return !el || (el.closest && el.closest('[data-notr],script,style,textarea')); };
  var skipA = function (el) { return el.closest && el.closest('[data-notr]'); }; // attributes: placeholders of text boxes too
  function walk(root) {
    if (root.nodeType === 3) { if (!skip(root.parentElement)) { var v = tr(root.nodeValue); if (v !== root.nodeValue) root.nodeValue = v; } return; }
    if (root.nodeType !== 1 || skipA(root)) return;
    ['placeholder', 'title', 'aria-label', 'data-l'].forEach(function (a) { var v = root.getAttribute && root.getAttribute(a); if (v && /[ঀ-৿]/.test(v)) root.setAttribute(a, tr(v)); });
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    var n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 1) {
        if (skipA(n)) continue;
        ['placeholder', 'title', 'aria-label', 'data-l'].forEach(function (a) { var v = n.getAttribute(a); if (v && /[ঀ-৿]/.test(v)) n.setAttribute(a, tr(v)); });
      } else if (!skip(n.parentElement)) {
        var t = tr(n.nodeValue);
        if (t !== n.nodeValue) n.nodeValue = t;
      }
    }
  }
  window.adminTr = tr;
  ['alert', 'confirm', 'prompt'].forEach(function (f) { var o = window[f]; window[f] = function (m, d) { return o.call(window, tr(String(m == null ? '' : m)), d); }; });
  function start() {
    if (!EN && !window.ADMIN_SCREEN && !B) { // Bangla hotel panel: nothing to change until a signage account is opened
      window.adminScreenOn = function () { start(); };
      return;
    }
    window.adminScreenOn = function () { walk(document.body); };
    walk(document.body);
    document.title = tr(document.title);
    new MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.type === 'characterData') walk(m.target);
        else m.addedNodes.forEach(walk);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
