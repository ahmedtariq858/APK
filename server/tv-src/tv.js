/* Atithi TV — guest screen.
 * Runs inside the Android WebView (window.Android bridge) or in any browser for testing:
 *   http://<server>:8080/tv/?room=101
 */
import qrcode from 'qrcode-generator';
import { tplHtml, ensureTplCss } from './templates.js';

(function () {
  'use strict';

  // Old TV WebViews (AOSP Android 7–9 boxes ship Chrome 51–70 and never update):
  // small stand-ins for the few newer built-ins this page uses. Syntax is lowered by esbuild.
  if (!Object.entries) Object.entries = (o) => Object.keys(o).map((k) => [k, o[k]]);
  if (!Object.values) Object.values = (o) => Object.keys(o).map((k) => o[k]);
  if (!String.prototype.padStart) {
    String.prototype.padStart = function (n, c) { let s = String(this); c = c == null ? ' ' : String(c); while (s.length < n) s = c + s; return s.slice(-Math.max(n, String(this).length)); };
  }
  if (window.NodeList && !NodeList.prototype.forEach) NodeList.prototype.forEach = Array.prototype.forEach;
  /** Query string from an object (URLSearchParams(object) only works from Chrome 61). */
  const qs = (o) => Object.keys(o).map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(o[k] == null ? '' : o[k])).join('&');

  // ---------------------------------------------------------------- bridge & config
  const A = window.Android || null;
  // On the TV the cache lives in the app (SharedPreferences), so it is shared between the
  // server copy of this page and the copy built into the APK (different origins).
  const useBridgeStore = !!(A && A.storeGet);
  const store = {
    get(k, d) {
      try {
        const v = useBridgeStore ? A.storeGet(k) : localStorage.getItem('htv.' + k);
        return v == null || v === '' ? d : JSON.parse(v);
      } catch (e) { return d; }
    },
    set(k, v) {
      try { if (useBridgeStore) A.storeSet(k, JSON.stringify(v)); else localStorage.setItem('htv.' + k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ }
    },
    del(k) { try { if (useBridgeStore) A.storeSet(k, ''); else localStorage.removeItem('htv.' + k); } catch (e) { /* ignore */ } }
  };

  function loadConfig() {
    if (A) {
      try { return JSON.parse(A.getConfig()); } catch (e) { /* fall through */ }
    }
    const q = new URLSearchParams(location.search);
    let id = store.get('browserId');
    if (!id) { id = 'browser-' + Math.random().toString(36).slice(2, 10); store.set('browserId', id); }
    return {
      serverUrl: location.protocol.startsWith('http') ? location.origin : '',
      room: q.get('room') || store.get('browserRoom', '101'),
      hotelCode: q.get('hotel') || store.get('browserHotel', ''),
      deviceId: id, versionName: 'web', versionCode: 0, model: navigator.userAgent.slice(0, 60),
      isDeviceOwner: false, ip: '',
      standalone: q.get('standalone') === '1', // browser test of a TV that is its own server
      brand: q.get('brand') || store.get('browserBrand', '')
    };
  }
  let cfg = loadConfig();
  // Which product this TV runs: 'atithi' (Atithi TV) or 'rangs' (Rangs Hotel TV, Google TV-style rows).
  const BRAND = cfg.brand === 'rangs' ? 'rangs' : 'atithi';
  // Atithi Signage: the separate signage app (Atithi look; never shows the hotel guest screen).
  const SIGNAGE_APP = cfg.brand === 'signage';
  const APP_NAME = cfg.appName || (BRAND === 'rangs' ? 'Rangs Hotel TV' : 'Atithi TV');
  const PKG = cfg.packageName || (BRAND === 'rangs' ? 'com.rangs.hotelmode' : 'com.atithitv.launcher');
  try { document.documentElement.classList.add('brand-' + BRAND); document.title = APP_NAME; } catch (e) { /* not a real page (tests) */ }
  const apiBase = () => (cfg.serverUrl || '').replace(/\/+$/, '');

  // ---------------------------------------------------------------- i18n
  const T = {
    bn: {
      welcome: 'স্বাগতম', guestDefault: 'সম্মানিত অতিথি', room: 'রুম', wifi: 'Wi-Fi', password: 'পাসওয়ার্ড',
      checkout: 'চেক-আউট', liveTv: 'লাইভ টিভি', roomService: 'রুম সার্ভিস', services: 'হোটেল সেবা',
      nearby: 'আশপাশে ঘুরুন', language: 'English', settings: 'সেটিংস', back: 'Back চাপলে ফিরে যাবেন',
      notice: 'নোটিশ', ok: 'ঠিক আছে', cart: 'আপনার অর্ডার', total: 'মোট', send: 'অর্ডার পাঠান',
      emptyCart: 'খাবার বেছে + চাপুন', myOrders: 'আগের অর্ডার', noOrders: 'এখনো কোনো অর্ডার নেই',
      unavailable: 'এখন পাওয়া যাচ্ছে না', sent: 'অর্ডার পাঠানো হয়েছে', queued: 'সংযোগ নেই — সংযোগ ফিরলে অর্ডার নিজে চলে যাবে',
      st_new: 'নতুন', st_preparing: 'তৈরি হচ্ছে', st_delivered: 'পৌঁছানো হয়েছে', st_cancelled: 'বাতিল', st_pending: 'পাঠানোর অপেক্ষায়',
      reception: 'রিসেপশন', distance: 'দূরত্ব', noApp: 'এই টিভিতে অ্যাপটি পাওয়া যায়নি',
      pinTitle: 'টিভি-অ্যাডমিন', pinHint: '৪ অঙ্কের পিন দিন', pinWrong: 'পিন ভুল — আর {n} বার চেষ্টা করা যাবে',
      pinLocked: '৫ বার ভুল হয়েছে। {m} মিনিট পরে আবার চেষ্টা করুন', channels: 'চ্যানেল', noChannels: 'কোনো চ্যানেল যোগ করা হয়নি',
      chooseInput: 'ইনপুট বাছুন', tvChannels: 'টিভি চ্যানেল', sourceMenu: 'টিভির Source মেনু', moreInputs: 'আরও ইনপুট (HDMI, AV)',
      inputHint: 'ডিশ বা সেট-টপ বক্স সাধারণত HDMI-তে থাকে', noInputs: 'এই টিভি ইনপুটের তালিকা দেয় না — Source মেনু থেকে বাছুন', oldApp: 'টিভির অ্যাপ পুরনো (২.১.০-এর আগের) — নতুন APK ইনস্টল করলে সব ইনপুট দেখাবে',
      clearItem: 'বাদ',
      cast: 'ফোন থেকে টিভিতে', myBill: 'আমার বিল', total2: 'মোট বিল', billNoL: 'রুম সার্ভিস · বিল নং', orderL: 'রুম সার্ভিস · অর্ডার (এখনো পৌঁছায়নি)', paidL: 'পরিশোধিত (অগ্রিম/আংশিক)', dueL: 'এখন পাওনা',
      billNote: 'চেক-আউটের সময় রিসেপশনে পরিশোধ করুন। রুম সার্ভিসের অর্ডার সাথে সাথে বিলে যোগ হয়।',
      noBill: 'চেক-ইনের পর এখানে আপনার বিল দেখাবে', emptyBill: 'এখনো কোনো খরচ নেই',
      billOnPhone: 'ফোনে বিল দেখতে স্ক্যান করুন', orderOnPhone: 'ফোন থেকে অর্ডার দিতে স্ক্যান করুন',
      scanWifi: 'স্ক্যান করে Wi-Fi-তে যুক্ত হোন', scanMenu: 'ফোনে মেনু ও বিল', scanMenuSub: 'স্ক্যান করে অর্ডার দিন', offerToday: 'আজকের অফার', joinWifi: 'Wi-Fi-তে যুক্ত হোন',
      ordersOff: 'রুম সার্ভিস অর্ডার এখন বন্ধ — রিসেপশনে ফোন করুন',
      castTitle: 'ফোনের ভিডিও টিভিতে দেখুন', castName: 'এই টিভির নাম', castApps: 'স্ক্রিন মিরর অ্যাপ',
      castSteps: ['ফোন আর টিভি একই Wi-Fi-তে যুক্ত করুন (পাশের QR কোড স্ক্যান করুন)', 'YouTube, Chrome বা অন্য অ্যাপে Cast আইকন চাপুন', 'তালিকা থেকে এই টিভির নাম বাছুন — ভিডিও টিভিতে চলবে'],
      mirrorSteps: ['ফোন আর টিভি একই Wi-Fi-তে যুক্ত করুন (পাশের QR কোড স্ক্যান করুন)', 'নিচের স্ক্রিন মিরর অ্যাপটি খুলুন', 'ফোনে Screen Mirroring / Smart View / Cast চালু করে এই টিভির নাম বাছুন'],
      castPrivacy: 'টিভিতে আপনার কোনো অ্যাকাউন্ট বা পাসওয়ার্ড দিতে হয় না।',
      requests: 'সেবা অনুরোধ', rqTitle: 'সেবা অনুরোধ', rqSub: 'যা দরকার বাছুন — হাউসকিপিং আপনার রুমে আসবে', myRequests: 'আপনার অনুরোধ', noRequests: 'এখনো কোনো অনুরোধ নেই',
      rq_new: 'পাঠানো হয়েছে', rq_taken: 'আসছে', rq_done: 'সম্পন্ন', rq_cancelled: 'বাতিল', rqSent: '✔ অনুরোধ পাঠানো হয়েছে — হাউসকিপিং শীঘ্রই আসছে',
      rqHint: 'OK = পাঠান · ◀ BACK = ফিরে যান · “পাঠানো হয়েছে” অনুরোধে OK চাপলে বাতিল করা যায়', howMany: 'কয়টি লাগবে?', whichOne: 'কোনটি লাগবে?', wakeTime: 'কখন ফোন করে ডাকব?',
      dndOn: '● চালু', rqCancelQ: 'এই অনুরোধ বাতিল করবেন?', rqYesCancel: 'হ্যাঁ, বাতিল', rqNo: 'না', rqCancelled: 'অনুরোধ বাতিল হয়েছে', rqFail: 'পাঠানো যায়নি — রিসেপশনে ফোন করুন',
      rqBy: '{n} নিয়েছেন', rqAt: '{t}-এ', dndSet: '🚫 বিরক্ত করবেন না — চালু', dndUnset: 'বিরক্ত করবেন না — বন্ধ',
      anyKey: 'যেকোনো বোতাম চাপুন', inputOn: 'চালু আছে', rHelpT: 'রিমোট দিয়ে চালান', rHelp: '▲ ▼ দিয়ে বাম পাশের মেনু থেকে বাছুন, তারপর OK চাপুন। যেকোনো সময় Home চাপলে এই পাতায় ফিরবেন।', rCall: 'রিসেপশন', rowWatch: 'বিনোদন', rowStay: 'আপনার থাকা', offers: 'অফার',
      noMedia: 'এই স্ক্রিনের জন্য এখনো কোনো ছবি বা ভিডিও যোগ করা হয়নি — অ্যাডমিন প্যানেল → সাইনেজ',
      gateT: 'কন্টেন্ট লোড হচ্ছে…', gateS: 'প্রথমবার ছবি ও ভিডিও এই স্ক্রিনে রাখা হচ্ছে। শেষ হলে নিজে থেকেই চালু হবে, আর পরে নেট না থাকলেও চলবে।',
      gateF: 'ফাইল', gateMb: 'নামানো হয়েছে',
      usbFound: 'পেনড্রাইভে কন্টেন্ট পাওয়া গেছে', usbWill: '{n} সেকেন্ড পর পেনড্রাইভ থেকে চালানো হবে', usbCancel: 'বাতিল করতে Back চাপুন',
      usbCopy: 'পেনড্রাইভ থেকে কপি হচ্ছে…', usbCopyS: 'শেষ হলে নিজে থেকেই চালু হবে। পেনড্রাইভ খুলে ফেলবেন না।',
      usbErr: 'পেনড্রাইভ থেকে কপি করা যায়নি', usbSpace: 'টিভিতে যথেষ্ট জায়গা নেই', usbPerm: 'পেনড্রাইভ পড়ার অনুমতি দিন',
      usbPermS: 'খোলা পাতায় Atithi Signage-কে "All files access" / "সব ফাইলের অনুমতি" দিন, তারপর Back চাপুন।',
      noDemo: 'ডেমো ভিডিও যোগ করা হয়নি — অ্যাডমিন প্যানেল → শোরুম',
      mediaFail: 'ছবিটা এই টিভিতে দেখানো যায়নি (খুব বড় বা নেট নেই) — এডমিন প্যানেল থেকে আবার আপলোড করুন, ১৯২০×১০৮০ মাপে',
      srHint: 'রিমোটের যেকোনো বোতাম চাপুন — টিভিটি নিজে চালিয়ে দেখুন', srExplore: 'টিভির ফিচার ঘুরে দেখুন',
      srBack: 'ডেমোতে ফিরুন', srOff: 'ছাড়', srEmi: 'কিস্তি'
    },
    en: {
      welcome: 'Welcome', guestDefault: 'Valued Guest', room: 'Room', wifi: 'Wi-Fi', password: 'Password',
      checkout: 'Check-out', liveTv: 'Live TV', roomService: 'Room Service', services: 'Hotel Services',
      nearby: 'Explore Nearby', language: 'বাংলা', settings: 'Settings', back: 'Press Back to return',
      notice: 'Notice', ok: 'OK', cart: 'Your order', total: 'Total', send: 'Place order',
      emptyCart: 'Pick a dish and press +', myOrders: 'Earlier orders', noOrders: 'No orders yet',
      unavailable: 'Not available now', sent: 'Order sent', queued: 'Offline — the order will be sent when the connection returns',
      st_new: 'New', st_preparing: 'Preparing', st_delivered: 'Delivered', st_cancelled: 'Cancelled', st_pending: 'Waiting to send',
      reception: 'Reception', distance: 'Distance', noApp: 'This app is not installed on the TV',
      pinTitle: 'TV admin', pinHint: 'Enter the 4-digit PIN', pinWrong: 'Wrong PIN — {n} tries left',
      pinLocked: 'Locked after 5 wrong tries. Try again in {m} min', channels: 'Channels', noChannels: 'No channels added',
      chooseInput: 'Choose input', tvChannels: 'TV channels', sourceMenu: 'TV Source menu', moreInputs: 'More inputs (HDMI, AV)',
      inputHint: 'Satellite / set-top boxes are usually on HDMI', noInputs: 'This TV does not list its inputs — pick one in the Source menu', oldApp: 'The TV app is older than 2.1.0 — install the new APK to list every input',
      clearItem: 'Remove',
      cast: 'Cast to TV', myBill: 'My bill', total2: 'Total', billNoL: 'Room service · Bill', orderL: 'Room service · Order (not delivered yet)', paidL: 'Paid (advance/part)', dueL: 'Balance due',
      billNote: 'Please pay at reception when you check out. Room-service orders are added straight away.',
      noBill: 'Your bill appears here after check-in', emptyBill: 'Nothing charged yet',
      billOnPhone: 'Scan to see the bill on your phone', orderOnPhone: 'Scan to order from your phone',
      scanWifi: 'Scan to join the Wi-Fi', scanMenu: 'Menu & bill on your phone', scanMenuSub: 'Scan to order', offerToday: "Today's offer", joinWifi: 'Join the Wi-Fi',
      ordersOff: 'Room-service orders are off right now — please call reception',
      castTitle: 'Watch your phone on the TV', castName: 'This TV is called', castApps: 'Screen-mirroring apps',
      castSteps: ['Join the same Wi-Fi as the TV (scan the QR code)', 'Tap the Cast icon in YouTube, Chrome or another app', 'Pick this TV from the list — the video plays on the TV'],
      mirrorSteps: ['Join the same Wi-Fi as the TV (scan the QR code)', 'Open the screen-mirroring app below', 'On your phone turn on Screen Mirroring / Smart View / Cast and pick this TV'],
      castPrivacy: 'No account or password is needed on the TV.',
      requests: 'Room requests', rqTitle: 'Room requests', rqSub: 'Pick what you need — housekeeping will come to your room', myRequests: 'Your requests', noRequests: 'No requests yet',
      rq_new: 'Sent', rq_taken: 'On the way', rq_done: 'Done', rq_cancelled: 'Cancelled', rqSent: '✔ Request sent — housekeeping is on the way soon',
      rqHint: 'OK = send · ◀ BACK = go back · OK on a “Sent” request cancels it', howMany: 'How many?', whichOne: 'Which one?', wakeTime: 'What time should we call?',
      dndOn: '● On', rqCancelQ: 'Cancel this request?', rqYesCancel: 'Yes, cancel', rqNo: 'No', rqCancelled: 'Request cancelled', rqFail: 'Could not send — please call reception',
      rqBy: '{n} is on it', rqAt: 'at {t}', dndSet: '🚫 Do not disturb — on', dndUnset: 'Do not disturb — off',
      anyKey: 'Press any button', inputOn: 'on', rHelpT: 'Using the remote', rHelp: 'Pick from the menu on the left with ▲ ▼, then press OK. Press Home at any time to come back here.', rCall: 'Reception', rowWatch: 'Watch', rowStay: 'Your stay', offers: 'Offers',
      noMedia: 'No pictures or videos for this screen yet — admin panel → Signage',
      gateT: 'Loading content…', gateS: 'Pictures and videos are being stored on this screen for the first time. It starts by itself when done, and then plays even without internet.',
      gateF: 'files', gateMb: 'downloaded',
      usbFound: 'Content found on the pendrive', usbWill: 'Playing from the pendrive in {n} s', usbCancel: 'Press Back to cancel',
      usbCopy: 'Copying from the pendrive…', usbCopyS: 'It starts by itself when done. Do not pull the pendrive out.',
      usbErr: 'Could not copy from the pendrive', usbSpace: 'Not enough space on the TV', usbPerm: 'Allow reading the pendrive',
      usbPermS: 'On the page that opened, give Atithi Signage "All files access", then press Back.',
      noDemo: 'No demo video yet — admin panel → Showroom',
      mediaFail: 'This picture could not be shown on this TV (too large or no internet) — upload it again at 1920×1080',
      srHint: 'Press any button on the remote to try this TV yourself', srExplore: 'Explore this TV',
      srBack: 'Back to the demo', srOff: 'off', srEmi: 'EMI'
    }
  };
  let lang = store.get('lang', 'bn');
  const t = (k, vars) => {
    let s = (T[lang] && T[lang][k]) || T.bn[k] || k;
    if (vars) for (const v in vars) s = s.replace('{' + v + '}', vars[v]);
    return s;
  };
  const tr = (obj) => (obj == null ? '' : typeof obj === 'string' ? obj : (obj[lang] || obj.bn || obj.en || ''));
  const BN = '০১২৩৪৫৬৭৮৯';
  const num = (n) => (lang === 'bn' ? String(n).replace(/\d/g, (d) => BN[d]) : String(n));
  // Dates and times are spelt out here: old TV WebViews have no Bangla (and sometimes no) date names
  // in toLocaleDateString and print things like "M12 8".
  const MONTHS = {
    bn: ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  };
  const MONTHS_S = {
    bn: ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'],
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  };
  const WDAYS = {
    bn: ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'],
    en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  };
  const LG = () => (lang === 'bn' ? 'bn' : 'en');
  /** "7 December" / "৭ ডিসে" */
  const dayMonth = (ts, short) => { const d = bdDate(ts); return num(d.getDate()) + ' ' + (short ? MONTHS_S : MONTHS)[LG()][d.getMonth()]; };
  const taka = (n) => '৳ ' + num(Number(n).toLocaleString('en-IN'));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const abs = (u) => (!u ? '' : /^(https?:|data:)/.test(u) ? u : apiBase() + u);

  // ---------------------------------------------------------------- state
  let state = store.get('state', null);
  let serverState = state; // the server's last state; `state` is it, or the pendrive's content standing in (usbWrap)
  let serverOffset = 0;
  const now = () => Date.now() + serverOffset;
  const BD_MS = 6 * 3600000; // Bangladesh: UTC+6, no summer time
  const bdDate = (ts) => { const t = Number(ts); return new Date(t + BD_MS + new Date(t).getTimezoneOffset() * 60000); };
  let cart = {};               // menuId -> qty
  let outbox = store.get('outbox', []);
  let dismissed = store.get('dismissed', []);

  // ---------------------------------------------------------------- dom helpers
  const $ = (s, el = document) => el.querySelector(s);
  const homeEl = $('#home'), viewEl = $('#view'), popupEl = $('#popup');
  let viewName = null;
  let viewRender = null;

  function toast(msg, ms = 3500) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.add('hidden'), ms);
  }

  // ---------------------------------------------------------------- spatial navigation
  const activeLayer = () => (!popupEl.classList.contains('hidden') ? popupEl : !viewEl.classList.contains('hidden') ? viewEl : homeEl);
  const focusables = () => Array.from(activeLayer().querySelectorAll('.f')).filter((e) => !e.disabled && e.offsetParent !== null);
  let focused = null;
  function setFocus(el) {
    if (!el) return;
    if (focused) focused.classList.remove('focus');
    focused = el;
    el.classList.add('focus');
    // Moving onto a text field only highlights it: OK opens the keyboard. (On old TVs an open keyboard
    // swallows the arrow keys, so focusing on arrival left staff stuck in the field.)
    if (document.activeElement && document.activeElement.tagName === 'INPUT' && document.activeElement !== el) document.activeElement.blur();
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function ensureFocus(preferSel) {
    const list = focusables();
    if (focused && list.includes(focused)) return;
    const pref = preferSel && activeLayer().querySelector(preferSel);
    setFocus(pref && list.includes(pref) ? pref : list[0]);
  }
  function move(dir) {
    const list = focusables();
    if (!focused || !list.includes(focused)) return ensureFocus();
    const a = focused.getBoundingClientRect();
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bestScore = Infinity;
    for (const el of list) {
      if (el === focused) continue;
      const b = el.getBoundingClientRect();
      const bx = b.left + b.width / 2, by = b.top + b.height / 2;
      const dx = bx - ax, dy = by - ay;
      let primary, cross;
      if (dir === 'left') { if (b.right > a.left + 2) continue; primary = -dx; cross = Math.abs(dy); }
      else if (dir === 'right') { if (b.left < a.right - 2) continue; primary = dx; cross = Math.abs(dy); }
      else if (dir === 'up') { if (b.bottom > a.top + 2) continue; primary = -dy; cross = Math.abs(dx); }
      else { if (b.top < a.bottom - 2) continue; primary = dy; cross = Math.abs(dx); }
      const score = primary + cross * 2.5;
      if (score < bestScore) { bestScore = score; best = el; }
    }
    if (best) setFocus(best);
  }

  // ---------------------------------------------------------------- home
  const TILES = [
    { id: 'livetv', ic: '📺', k: 'liveTv' },
    { id: 'youtube', ic: '▶️', label: 'YouTube' },
    { id: 'netflix', ic: '🎬', label: 'Netflix' },
    { id: 'prime', ic: '🎥', label: 'Prime Video' },
    { id: 'cast', ic: '📲', k: 'cast' },
    { id: 'roomservice', ic: '🍽', k: 'roomService' },
    { id: 'requests', ic: '🙋', k: 'requests' }, // not broom / receipt emoji: Unicode 11, missing on older Android
    { id: 'bill', ic: '📃', k: 'myBill' },
    { id: 'services', ic: '🛎', k: 'services' },
    { id: 'nearby', ic: '🗺', k: 'nearby' },
    { id: 'lang', ic: '🌐', k: 'language' },
    { id: 'settings', ic: '⚙', k: 'settings' }
  ];

  // Streaming apps come in TV and phone builds (AOSP TVs often have the phone one): try each.
  const APP_PKGS = {
    youtube: ['com.google.android.youtube.tv', 'com.google.android.youtube.tvkids', 'com.google.android.youtube'],
    netflix: ['com.netflix.ninja', 'com.netflix.mediaclient'],
    prime: ['com.amazon.amazonvideo.livingroom', 'com.amazon.avod.thirdpartyclient', 'com.amazon.avod']
  };
  const appMissing = (id) => !!(APP_PKGS[id] && A && A.isInstalled && !APP_PKGS[id].some((p) => A.isInstalled(p)));
  function launchApp(id) {
    for (const p of APP_PKGS[id]) if (A && A.launchApp(p)) return;
    toast(t('noApp'));
  }

  /** Tiles the hotel has switched on (bill only while a guest is checked in; apps the TV does not have are hidden). */
  function homeTiles() {
    const c = (state && state.content) || {};
    return TILES.filter((x) => !appMissing(x.id) && (x.id !== 'cast' || c.cast !== false)
      && (x.id !== 'bill' || (c.showBill !== false && state && state.guest))
      && (x.id !== 'requests' || (state && state.guest && state.service && state.service.on)));
  }

  // ---------------------------------------------------------------- QR codes (drawn here, no internet needed)
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  const qrCache = {};
  function qrSvg(text) {
    if (!text) return '';
    if (qrCache[text]) return qrCache[text];
    try {
      const q = qrcode(0, 'M');
      q.addData(text);
      q.make();
      const n = q.getModuleCount();
      let d = '';
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          if (!q.isDark(y, x)) continue;
          let w = 1;
          while (x + w < n && q.isDark(y, x + w)) w++;
          d += 'M' + (x + 2) + ' ' + (y + 2) + 'h' + w + 'v1h-' + w + 'z';
          x += w - 1;
        }
      }
      return (qrCache[text] = `<svg class="qr" viewBox="0 0 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><rect width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`);
    } catch (e) { return ''; }
  }
  /** Standard Wi-Fi QR text: phones offer to join the network when they scan it. */
  function wifiText(w) {
    const e = (v) => String(v || '').replace(/([\\;,:"])/g, '\\$1');
    return w.password ? `WIFI:T:WPA;S:${e(w.ssid)};P:${e(w.password)};;` : `WIFI:T:nopass;S:${e(w.ssid)};;`;
  }
  function qrCards() {
    const c = (state && state.content) || {};
    const q = c.qr || {};
    const out = [];
    if (q.wifi !== false && c.wifi && c.wifi.ssid) {
      out.push(`<div class="qrcard">${qrSvg(wifiText(c.wifi))}<div><div class="k">${t('scanWifi')}</div><div class="v">${esc(c.wifi.ssid)}</div></div></div>`);
    }
    if (q.menu !== false && state && state.menuUrl) {
      out.push(`<div class="qrcard">${qrSvg(abs(state.menuUrl))}<div><div class="k">${t('scanMenu')}</div><div class="v">${t('scanMenuSub')}</div></div></div>`);
    }
    return out.length ? `<div class="qrs">${out.join('')}</div>` : '';
  }

  // ---------------------------------------------------------------- promo slides + screensaver
  const promoList = () => (((state && state.content && state.content.promos) || []).filter((p) => p && (p.image || tr(p.title))));
  const promoCfg = () => Object.assign({ interval: 8, screensaver: 5, home: true }, (state && state.content && state.content.promo) || {});
  let promoIdx = 0, promoAt = Date.now();
  function slideHtml(p) {
    return `<div class="slide">${p.image ? `<img src="${esc(abs(p.image))}" alt="">` : ''}
      ${tr(p.title) || tr(p.text) ? `<div class="cap"><div class="pt">${esc(tr(p.title))}</div><div class="ps">${esc(tr(p.text))}</div></div>` : ''}</div>`;
  }
  function showPromo() {
    const el = $('#promo');
    const list = promoList();
    if (!el || !list.length) return;
    promoIdx %= list.length;
    if (el.classList.contains('ry-promo')) {
      const p = list[promoIdx];
      const words = [tr(p.title), tr(p.text)].filter(Boolean).join(' · ');
      el.innerHTML = `<div class="ry-pill">${p.image ? `<span class="ry-pimg" style="background-image:url('${esc(abs(p.image))}')"></span>` : `<span class="ry-pimg ry-pic">${RICON.roomservice}</span>`}
        <span class="ry-ptag">${esc(t('offerToday'))}</span><span class="ry-ptext">${esc(words)}</span></div>`;
      return;
    }
    el.innerHTML = slideHtml(list[promoIdx]) + (list.length > 1 ? `<div class="pdots">${list.map((_, i) => `<span class="${i === promoIdx ? 'on' : ''}"></span>`).join('')}</div>` : '');
  }
  let lastKey = Date.now();
  const saverEl = () => $('#saver');
  const saverOn = () => !!saverEl() && !saverEl().classList.contains('hidden');
  function renderSaver() {
    const list = promoList();
    if (!list.length) return hideSaver();
    promoIdx %= list.length;
    const c = (state && state.content) || {};
    saverEl().innerHTML = slideHtml(list[promoIdx]) + `<div class="corner"><div class="tm">${fmtTime(now())}</div><div>${esc(tr(c.hotelName))}</div></div>
      <div class="hint">${t('anyKey')}</div>`;
  }
  function hideSaver() {
    const el = saverEl();
    if (!el) return;
    el.classList.add('hidden');
    el.innerHTML = '';
    lastKey = Date.now();
  }
  function promoTick() {
    const list = promoList();
    const pc = promoCfg();
    if (saverOn() && !list.length) hideSaver();
    if (list.length && Date.now() - promoAt >= Math.max(3, Number(pc.interval) || 8) * 1000) {
      promoAt = Date.now();
      promoIdx = (promoIdx + 1) % list.length;
      if (saverOn()) renderSaver(); else if (!viewName) showPromo();
    }
    const idleMin = Number(pc.screensaver) || 0;
    if (list.length && idleMin > 0 && !saverOn() && !document.hidden && !viewName && !playing
      && popupEl.classList.contains('hidden') && Date.now() - lastKey >= idleMin * 60000 && saverEl()) {
      renderSaver();
      saverEl().classList.remove('hidden');
    }
  }

  function fmtTime(ts) {
    const d = bdDate(ts);
    const h = d.getHours();
    return num(String(((h + 11) % 12) + 1).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + (h < 12 ? ' AM' : ' PM'));
  }
  function fmtDate(ts, withTime) {
    const d = bdDate(ts);
    const s = WDAYS[LG()][d.getDay()] + (LG() === 'bn' ? ', ' : ' ') + dayMonth(ts);
    return withTime ? s + ', ' + fmtTime(ts) : s;
  }

  // Guest-TV designs (content.tvTheme, set by the super admin only). 'royal' is the default for every hotel.
  const NEW_THEMES = ['navy', 'resort', 'night', 'maroon', 'golden', 'aurora', 'ocean', 'sand', 'neon', 'cinema', 'garden', 'business'];
  const THEMES = ['royal', 'classic'].concat(NEW_THEMES);
  const THEME = () => {
    const v = ((state && state.content) || {}).tvTheme || 'royal';
    return THEMES.indexOf(v) >= 0 ? v : 'royal';
  };
  const ROYAL = () => BRAND !== 'rangs' && THEME() === 'royal';
  function applyTheme() {
    try {
      const th = BRAND === 'rangs' ? '' : THEME();
      THEMES.forEach((x) => document.documentElement.classList.toggle('theme-' + x, x === th));
    } catch (e) { /* tests */ }
  }
  /** Part of the day for the royal clock ("সন্ধ্যা · 28°C"). */
  function dayPart(ts) {
    const h = bdDate(ts).getHours();
    if (LG() === 'bn') return h < 4 ? 'রাত' : h < 6 ? 'ভোর' : h < 12 ? 'সকাল' : h < 15 ? 'দুপুর' : h < 18 ? 'বিকেল' : h < 20 ? 'সন্ধ্যা' : 'রাত';
    return h < 5 ? 'Night' : h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : h < 20 ? 'Evening' : 'Night';
  }
  const ORN = '<svg viewBox="0 0 120 20" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M0 10h48M72 10h48"/><path d="M60 2l8 8-8 8-8-8z"/><path d="M60 6l4 4-4 4-4-4z" fill="currentColor"/></svg>';
  const CORNER = '<svg viewBox="0 0 60 60" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M2 58V14C2 7 7 2 14 2h44"/><path d="M10 58V22c0-7 5-12 12-12h36"/><path d="M2 30c10 0 18-8 18-18"/><circle cx="20" cy="20" r="2.4" fill="currentColor"/></svg>';

  function royalHome(c, g, active, checkout) {
    const q = c.qr || {};
    const qrBox = (data, cap, side) => `<div class="ry-qr ry-qr-${side}"><div class="ry-qrbox">${qrSvg(data)}</div><div class="ry-qrcap">${esc(cap)}</div></div>`;
    const wifiQr = q.wifi !== false && c.wifi && c.wifi.ssid ? qrBox(wifiText(c.wifi), t('joinWifi'), 'l') : '';
    const menuQr = q.menu !== false && state && state.menuUrl ? qrBox(abs(state.menuUrl), t('scanMenu'), 'r') : '';
    const facts = [[t('room'), num(cfg.room || '—')]];
    if (c.wifi && c.wifi.ssid) { facts.push([t('wifi'), c.wifi.ssid]); facts.push([t('password'), c.wifi.password || '—']); }
    facts.push([t('checkout'), checkout]);
    const tag = tr(c.tagline);
    const sub = (tag && tag !== '[object Object]' ? tag : '') || c.address || '';
    return `<div class="ry-frame"><span class="ry-c tl">${CORNER}</span><span class="ry-c tr">${CORNER}</span><span class="ry-c bl">${CORNER}</span><span class="ry-c br">${CORNER}</span></div>
      <div class="ry-top">
        <div class="ry-brand">${c.logo ? `<span class="ry-logo"><img src="${esc(abs(c.logo))}" alt=""></span>` : ''}
          <div><div class="ry-name">${esc(tr(c.hotelName) || 'Hotel')}</div>${sub ? `<div class="ry-sub">${esc(sub)}</div>` : ''}</div></div>
        <div class="ry-clock"><span class="ry-time" id="clk-t"></span><span class="ry-cmeta"><span><span id="clk-p"></span><span class="wx" id="wx"></span></span><span id="clk-d"></span></span></div>
      </div>
      ${wifiQr}${menuQr}
      <div class="ry-mid">
        <div class="ry-orn">${ORN}</div>
        <div class="ry-hello">${esc(t('welcome'))}${g ? ', ' + esc(t('guestDefault')) : ''}</div>
        <h1 class="ry-guest">${esc(g ? g.name : t('guestDefault'))}</h1>
        ${tr(c.welcome) ? `<div class="ry-wish">${esc(tr(c.welcome))}</div>` : ''}
        <div class="ry-facts">${facts.map((f) => `<div><span>${esc(f[0])}</span><b>${esc(f[1])}</b></div>`).join('')}</div>
        ${promoList().length && promoCfg().home !== false ? '<div class="ry-promo" id="promo"></div>' : ''}
      </div>
      ${cfg.standalone && cfg.adminUrl ? `<div class="adminlink">অ্যাডমিন প্যানেল · Admin: <b>${esc(cfg.adminUrl)}</b></div>` : ''}
      <div class="ry-tiles">
        ${homeTiles().map((x) => `<button class="ry-tile f" data-tile="${x.id}"><i class="ry-dot"></i>
          ${x.id === 'roomservice' && active ? `<span class="badge">${num(active)}</span>` : ''}${x.id === 'requests' && openRq() ? `<span class="badge">${num(openRq())}</span>` : ''}
          <span class="ry-ic">${RICON[x.id] || x.ic}</span><span class="ry-lb">${esc(x.label || t(x.k))}</span></button>`).join('')}
      </div>`;
  }

  /** The four newer designs (navy, resort, night, maroon): same data and tiles as royal, different layouts. */
  function themeHome(th, c, g, active, checkout) {
    const q = c.qr || {};
    const qrBox = (data, cap) => `<div class="th-qr"><div class="th-qrbox">${qrSvg(data)}</div><div class="th-qrcap">${esc(cap)}</div></div>`;
    const qrs = (q.wifi !== false && c.wifi && c.wifi.ssid ? qrBox(wifiText(c.wifi), t('joinWifi')) : '')
      + (q.menu !== false && state && state.menuUrl ? qrBox(abs(state.menuUrl), t('scanMenu')) : '');
    const facts = [[t('room'), num(cfg.room || '—')]];
    if (c.wifi && c.wifi.ssid) { facts.push([t('wifi'), c.wifi.ssid]); facts.push([t('password'), c.wifi.password || '—']); }
    facts.push([t('checkout'), checkout]);
    const fIcons = [RICON.room].concat(c.wifi && c.wifi.ssid ? [RICON.wifi, RICON.lock] : [], [RICON.checkout]);
    const factsHtml = `<div class="th-facts">${facts.map((f, i) => `<div class="th-fact"><i class="th-fi">${fIcons[i] || ''}</i><div class="th-fv"><span>${esc(f[0])}</span><b>${esc(f[1])}</b></div></div>`).join('')}</div>`;
    // QR as a small card: code + two lines (catalog designs)
    const qcard = (data, k, v) => `<div class="th-qc"><div class="th-qrbox">${qrSvg(data)}</div><div class="th-qt"><span>${esc(k)}</span><b>${esc(v)}</b></div></div>`;
    const qcards = (q.wifi !== false && c.wifi && c.wifi.ssid ? qcard(wifiText(c.wifi), t('scanWifi'), c.wifi.ssid) : '')
      + (q.menu !== false && state && state.menuUrl ? qcard(abs(state.menuUrl), t('scanMenu'), t('scanMenuSub')) : '');
    const qcardsHtml = qcards ? `<div class="th-qcs">${qcards}</div>` : '';
    const tag = tr(c.tagline);
    const sub = (tag && tag !== '[object Object]' ? tag : '') || c.address || '';
    const brand = `<div class="th-brand">${c.logo ? `<span class="th-logo"><img src="${esc(abs(c.logo))}" alt=""></span>` : ''}
      <div class="th-bt"><div class="th-name">${esc(tr(c.hotelName) || 'Hotel')}</div>${sub ? `<div class="th-sub">${esc(sub)}</div>` : ''}</div></div>`;
    const clock = `<div class="th-clock"><span class="th-time" id="clk-t"></span><span class="th-date"><span id="clk-d"></span><span class="wx" id="wx"></span></span></div>`;
    const hello = `<div class="th-hello">${esc(t('welcome'))}</div><h1 class="th-guest">${esc(g ? g.name : t('guestDefault'))}</h1>
      ${tr(c.welcome) ? `<div class="th-wish">${esc(tr(c.welcome))}</div>` : ''}`;
    const tiles = `<div class="th-tiles">${homeTiles().map((x) => `<button class="th-tile f" data-tile="${x.id}">
      ${x.id === 'roomservice' && active ? `<span class="badge">${num(active)}</span>` : ''}${x.id === 'requests' && openRq() ? `<span class="badge">${num(openRq())}</span>` : ''}
      <span class="th-ic">${RICON[x.id] || x.ic}</span><span class="th-lb">${esc(x.label || t(x.k))}</span></button>`).join('')}</div>`;
    const promo = promoList().length && promoCfg().home !== false ? '<div class="promo th-promo" id="promo"></div>' : '';
    const photo = `<div class="th-photo${c.background ? ' has-image' : ''}"${c.background ? ` style="background-image:url('${esc(abs(c.background))}')"` : ''}></div>`;
    const admin = cfg.standalone && cfg.adminUrl ? `<div class="adminlink">অ্যাডমিন প্যানেল · Admin: <b>${esc(cfg.adminUrl)}</b></div>` : '';
    if (th === 'navy') {
      return `<div class="th-hero">${photo}<div class="th-shade"></div>
          <div class="th-top">${brand}${clock}</div>
          <div class="th-welcome">${hello}${factsHtml}</div>
          ${promo}
        </div>
        <div class="th-strip">${qrs ? `<div class="th-qrs">${qrs}</div>` : ''}${tiles}</div>${admin}`;
    }
    if (th === 'resort') {
      return `<div class="th-top">${brand}${clock}</div>
        <div class="th-body">
          <div class="th-welcome">${hello}${factsHtml}</div>
          <div class="th-card">${photo}${promo}${qrs ? `<div class="th-qrs">${qrs}</div>` : ''}</div>
        </div>
        ${tiles}${admin}`;
    }
    if (th === 'night') {
      return `${photo}<div class="th-shade"></div>
        <div class="th-top">${brand}<div class="th-chips"><span class="th-chip">${esc(t('room'))} ${esc(num(cfg.room || '—'))}</span></div></div>
        <div class="th-body">
          <div class="th-welcome">${clock}${hello}${factsHtml}</div>
          ${qrs || promo ? `<div class="th-glass">${qrs ? `<div class="th-qrs">${qrs}</div>` : ''}${promo}</div>` : ''}
        </div>
        ${tiles}${admin}`;
    }
    // ---- designs from the customer catalog (docs/design-catalog)
    const top = `<div class="th-top">${brand}${clock}</div>`;
    if (th === 'golden' || th === 'ocean' || th === 'neon') {
      return `<div class="th-fx"></div>${top}
        <div class="th-body"><div class="th-welcome">${hello}${factsHtml}</div>
          ${promo || qcardsHtml ? `<div class="th-aside">${promo}${qcardsHtml}</div>` : ''}</div>
        <div class="th-dock">${tiles}</div>${admin}`;
    }
    if (th === 'aurora') {
      return `<div class="th-fx"></div>
        <div class="th-top">${brand}<div class="th-chips"><span class="th-chip">${esc(t('room'))} ${esc(num(cfg.room || '—'))}</span></div></div>
        <div class="th-left">${clock}${hello}${tiles}</div>
        <div class="th-aside">${promo}<div class="th-card">${factsHtml}</div>${qcardsHtml}</div>${admin}`;
    }
    if (th === 'sand' || th === 'garden') {
      return `${top}
        <div class="th-body"><div class="th-col"><div class="th-welcome">${hello}${factsHtml}</div>${qcardsHtml}</div>
          <div class="th-card">${photo}${promo}</div></div>
        ${tiles}${admin}`;
    }
    if (th === 'cinema') {
      const hero = promo ? promo.replace('class="promo th-promo"', 'class="promo th-promo th-hero"')
        : `<div class="th-hero">${photo}<div class="th-shade"></div><h1 class="th-big">${esc(g ? g.name : t('guestDefault'))}</h1></div>`;
      return `${hero}<div class="th-shade th-cshade"></div>
        <div class="th-head"><div class="th-hi"><b>${esc(t('welcome'))}${g ? ', ' + esc(g.name) : ''}</b>
          <span>${esc(tr(c.hotelName) || 'Hotel')} · ${esc(t('room'))} ${esc(num(cfg.room || '—'))}${c.wifi && c.wifi.ssid ? ' · Wi-Fi: ' + esc(c.wifi.ssid) + (c.wifi.password ? ' / ' + esc(c.wifi.password) : '') : ''} · <span id="clk-t"></span><span class="wx" id="wx"></span></span></div>
          ${qrs ? `<div class="th-qrs">${qrs}</div>` : ''}</div>
        ${tiles}${admin}`;
    }
    if (th === 'business') {
      return `<div class="th-fx"></div>
        <div class="th-top">${brand}<div class="th-chips">${clock}<span class="th-chip">${esc(t('room'))} ${esc(num(cfg.room || '—'))}</span></div></div>
        <div class="th-left"><div class="th-card">${hello}${factsHtml}${qrs ? `<div class="th-qrs">${qrs}</div>` : ''}</div></div>
        <div class="th-mid">${tiles}</div>
        ${promo ? `<div class="th-aside">${promo}</div>` : ''}${admin}`;
    }
    // maroon: menu down the left, welcome card and info cards on the right
    return `<div class="th-side">${brand}${tiles}</div>
      <div class="th-main">
        <div class="th-hero">${photo}<div class="th-shade"></div><div class="th-welcome">${hello}</div>${clock}</div>
        <div class="th-row">${qrs ? `<div class="th-box th-qrs">${qrs}</div>` : ''}<div class="th-box">${factsHtml}</div>${promo ? `<div class="th-box th-pbox">${promo}</div>` : ''}</div>
        ${admin}
      </div>`;
  }

  function renderHome() {
    if (KIND() !== 'hotel') return renderPlayerHome();
    applyTheme();
    if (homeKind) { stopPlayback(); homeKind = ''; homeEl.className = ''; if (document.body) document.body.classList.remove('sp-on'); }
    const c = (state && state.content) || {};
    const g = state && state.guest;
    const active = (state && state.orders || []).filter((o) => o.status === 'new' || o.status === 'preparing').length
      + outbox.length;
    const checkout = g && g.checkoutAt ? fmtDate(g.checkoutAt, true) : (c.checkoutTime ? num(c.checkoutTime) : '—');
    const th = BRAND === 'rangs' ? '' : THEME();
    const fresh = NEW_THEMES.indexOf(th) >= 0;
    homeEl.className = ROYAL() ? 'royal-home' : fresh ? 'th-home th-' + th + (['golden', 'aurora', 'cinema'].indexOf(th) >= 0 ? ' th-colorful' : '') : '';
    homeEl.innerHTML = BRAND === 'rangs' ? rangsHome(c, g, active, checkout) : ROYAL() ? royalHome(c, g, active, checkout)
      : fresh ? themeHome(th, c, g, active, checkout) : `
      <div class="top">
        <div class="brand">${c.logo ? `<img src="${esc(abs(c.logo))}" alt="">` : ''}<div class="name">${esc(tr(c.hotelName) || 'Hotel')}</div></div>
        <div class="clock"><div class="clock-row"><span class="wx" id="wx"></span><span class="time" id="clk-t"></span></div><div class="date" id="clk-d"></div></div>
      </div>
      <div class="mid"><div class="welcome">
        <div class="hello">${esc(t('welcome'))}</div>
        <h1>${esc(g ? g.name : t('guestDefault'))}</h1>
        <p>${esc(tr(c.welcome))}</p>
        <div class="chips">
          <div class="chip"><div class="k">${t('room')}</div><div class="v">${esc(num(cfg.room || '—'))}</div></div>
          ${c.wifi && c.wifi.ssid ? `<div class="chip"><div class="k">${t('wifi')}</div><div class="v">${esc(c.wifi.ssid)}</div></div>
          <div class="chip"><div class="k">${t('password')}</div><div class="v">${esc(c.wifi.password || '—')}</div></div>` : ''}
          <div class="chip"><div class="k">${t('checkout')}</div><div class="v">${esc(checkout)}</div></div>
        </div>
        ${qrCards()}
      </div>${promoList().length && promoCfg().home !== false ? '<div class="promo" id="promo"></div>' : ''}</div>
      ${cfg.standalone && cfg.adminUrl ? `<div class="adminlink">অ্যাডমিন প্যানেল · Admin: <b>${esc(cfg.adminUrl)}</b></div>` : ''}
      <div class="tiles" style="grid-template-columns:repeat(${homeTiles().length},1fr)">
        ${homeTiles().map((x) => `<button class="tile f" data-tile="${x.id}">
          ${x.id === 'roomservice' && active ? `<span class="badge">${num(active)}</span>` : ''}${x.id === 'requests' && openRq() ? `<span class="badge">${num(openRq())}</span>` : ''}
          <span class="ic">${x.ic}</span><span class="lb">${esc(x.label || t(x.k))}</span></button>`).join('')}
      </div>`;
    const bg = $('#bg');
    if (c.background) { bg.style.backgroundImage = `url("${abs(c.background)}")`; bg.classList.add('has-image'); }
    else { bg.style.backgroundImage = ''; bg.classList.remove('has-image'); }
    tickClock();
    showPromo();
    const prev = focused && focused.dataset && focused.dataset.tile;
    focused = null;
    if (activeLayer() === homeEl) ensureFocus(prev ? `[data-tile="${prev}"]` : '[data-tile="livetv"]');
  }

  // ================================================================ signage & showroom players
  // The same app is a hotel screen, a digital-signage screen or a showroom demo TV:
  // the account type (set by the super admin) comes with the room state.
  const KIND = () => {
    const k = (state && state.kind) || 'hotel';
    return SIGNAGE_APP && k === 'hotel' ? 'signage' : k;
  };
  // Media are kept on the TV (Atithi Signage / newer apps): each file is downloaded once and then played
  // from the TV's own storage — no repeat downloads every time the playlist comes round.
  // If this TV's browser refuses the local copy (some newer WebViews block pages from reaching 127.0.0.1),
  // stream from the cloud for the rest of this run instead of showing a black screen.
  // ...but only for 10 minutes: a passing error must not make every later round stream from the cloud.
  let localBroken = false, localBrokenAt = 0;
  const mediaSrc = (u) => {
    const a = abs(u);
    if (localBroken && Date.now() - localBrokenAt < 10 * 60 * 1000) return a;
    localBroken = false;
    try { return (A && A.mediaLocal && /^https?:/.test(a) && A.mediaLocal(a)) || a; } catch (e) { return a; }
  };
  const isLocal = (src) => /^http:\/\/127\.0\.0\.1:\d+\/m\//.test(src);
  // ---- pendrive (app 1.3+, UsbContent): "the latest wins" — a pendrive accepted after the server's last change
  // to the signage settings plays; a newer change on the server (or the admin's "back to server") ends it.
  let usb = { on: false, at: 0, simple: false, data: null, base: '' };
  const usbMap = (v, base) => {
    if (Array.isArray(v)) return v.map((x) => usbMap(x, base));
    if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = usbMap(v[k], base); return o; }
    return typeof v === 'string' && /^media\/[\w.-]+$/.test(v) ? base + v : v;
  };
  function usbSignage(d, base) {
    const it = (list, p) => (list || []).map((x, i) => x.type === 'text'
      ? { id: p + i, type: 'text', text: x.text, size: 90, bg: '#0b2e66', color: '#ffffff', duration: 10 }
      : { id: p + i, type: x.type, url: base + x.file, name: x.name || '', title: '', duration: x.type === 'image' ? 10 : undefined });
    const pls = [{ id: 'u0', name: 'USB', items: it(d.root, 'r') }, { id: 'u1', name: 'section-1', items: it(d.s1, 'a') },
      { id: 'u2', name: 'section-2', items: it(d.s2, 'b') }, { id: 'u3', name: 'section-3', items: it(d.s3, 'c') }];
    const lay = String(d.layout || '');
    const sections = pls[1].items.length || pls[2].items.length;
    return { playlists: pls, defaultPlaylist: pls[1].items.length ? 'u1' : 'u0', sidePlaylist: 'u2', thirdPlaylist: 'u3',
      layout: /portrait|খাড়া/.test(lay) ? 'portrait' : /split|বিভক্ত/.test(lay) || (sections && !/full/.test(lay)) ? 'split' : 'full',
      rotate: /270/.test(lay) ? '270' : /90/.test(lay) ? '90' : '', fit: 'cover', clock: true, header: true,
      notice: d.scroll || '', noticeMode: d.scroll ? 'rtl' : '', noticeSpeed: 'normal', screens: {}, groups: {}, rules: [] };
  }
  function usbWrap(s) {
    if (!usb.on || !usb.data) return s;
    const saved = Number((((s || {}).content || {}).signage || {}).savedAt) || 0;
    if (saved > usb.at) { // changed on the server after the pendrive was given: the server wins
      usb.on = false;
      try { if (A && A.usbOff) A.usbOff(); } catch (e) { /* ignore */ }
      return s;
    }
    const base = s || { room: cfg.room, kind: 'signage', guest: null, orders: [], menu: [], notices: [], floor: '' };
    const content = {};
    for (const k in (base.content || {})) content[k] = base.content[k];
    if (usb.simple) content.signage = usbSignage(usb.data, usb.base);
    else {
      const m = usbMap(((usb.data.manifest || {}).content) || {}, usb.base);
      content.signage = m.signage || {};
      if (m.hotelName && (m.hotelName.bn || m.hotelName.en)) content.hotelName = m.hotelName;
      if (m.logo) content.logo = m.logo;
      if (m.weather && !content.weather) content.weather = m.weather;
    }
    const o = {};
    for (const k in base) o[k] = base[k];
    o.kind = 'signage'; o.content = content;
    return o;
  }
  // the notice while a new pendrive is found / copied
  let usbAskUntil = 0, usbErrUntil = 0;
  function usbBox(html) {
    let el = document.getElementById('usbask');
    if (!html) { if (el) el.parentNode.removeChild(el); return; }
    if (!el) { el = document.createElement('div'); el.id = 'usbask'; document.body.appendChild(el); }
    if (el.getAttribute('data-h') !== html) { el.innerHTML = html; el.setAttribute('data-h', html); }
  }
  const usbAsking = () => !!document.getElementById('usbask') && usbAskUntil > 0;
  function usbCancel() { usbAskUntil = 0; usbBox(''); try { A.usbDismiss(); } catch (e) { /* ignore */ } }
  function usbTick() {
    if (!A || !A.usbState || KIND() === 'hotel') return;
    let st;
    try { st = JSON.parse(A.usbState() || 'null'); } catch (e) { return; }
    if (!st) return;
    const now2 = Date.now();
    if (st.status === 'found') {
      if (!usbAskUntil) usbAskUntil = now2 + 10000;
      const left = Math.ceil((usbAskUntil - now2) / 1000);
      if (left <= 0) { usbAskUntil = 0; try { A.usbAccept(); } catch (e) { /* ignore */ } }
      else usbBox(`<div class="ua-in"><div class="ua-ic">💾</div><div class="ua-t">${esc(t('usbFound'))}</div><div class="ua-n">${esc(t('usbWill', { n: num(left) }))}</div><div class="ua-s">${esc(t('usbCancel'))}</div></div>`);
    } else if (st.status === 'copying') {
      usbAskUntil = 0;
      const p = Number(st.pct) || 0;
      usbBox(`<div class="ua-in"><div class="gate-spin"></div><div class="ua-t">${esc(t('usbCopy'))}</div><div class="gate-bar"><i style="width:${Math.max(3, p)}%"></i></div><div class="ua-n">${num(p)}%</div><div class="ua-s">${esc(t('usbCopyS'))}</div></div>`);
    } else if (st.status === 'error' || st.status === 'noperm') {
      usbAskUntil = 0;
      if (!usbErrUntil) usbErrUntil = now2 + 20000;
      if (now2 < usbErrUntil) {
        const perm = st.status === 'noperm';
        usbBox(`<div class="ua-in"><div class="ua-ic">⚠</div><div class="ua-t">${esc(t(perm ? 'usbPerm' : /^space/.test(st.error) ? 'usbSpace' : 'usbErr'))}</div><div class="ua-s">${esc(perm ? t('usbPermS') : String(st.error || ''))}</div></div>`);
      } else usbBox('');
    } else { usbAskUntil = 0; usbErrUntil = 0; usbBox(''); }
    // the pendrive's content starts, changes or ends
    const on = !!st.on && !!st.data;
    if (on && (!usb.on || usb.at !== st.at)) {
      usb = { on: true, at: Number(st.at) || 0, simple: !!st.simple, data: st.data, base: st.base || '' };
      state = usbWrap(serverState);
      if (!usb.on) return; // the server's settings were newer
      renderAll(); sendStatus();
    } else if (!on && usb.on) {
      usb = { on: false, at: 0, simple: false, data: null, base: '' };
      state = serverState; renderAll(); sendStatus();
    }
    let mark = document.getElementById('usbmark');
    if (usb.on && !mark) { mark = document.createElement('div'); mark.id = 'usbmark'; mark.textContent = 'USB'; document.body.appendChild(mark); }
    else if (!usb.on && mark) mark.parentNode.removeChild(mark);
  }
  setInterval(usbTick, 2000);
  setTimeout(usbTick, 300);
  let mediaSyncKey = '';
  // The files THIS screen can show: its schedule rules (any time of day, so they are ready when the time comes),
  // its own / its group's playlist or the main one, the side and third sections, its custom layout's zones
  // (with the per-screen choices), and the product pictures of the slides in those. Not the whole account:
  // files that no longer belong here are deleted from the TV.
  function mediaUrls() {
    if (usb.on) return [];
    const c = (state && state.content) || {}, urls = [];
    const one = (u) => { if (u && urls.indexOf(abs(u)) < 0) urls.push(abs(u)); };
    const prods = (c.signage || {}).products || [];
    one((((c.signage || {}).watermark) || {}).on && c.signage.watermark.image); // the watermark logo is kept on the TV too
    const add = (list) => (list || []).forEach((x) => {
      if (!x) return;
      one(x.url); one(x.image); (x.pages || []).forEach(one);
      if (x.type === 'slide') (x.products || []).forEach((id) => { const p = prods.filter((q) => q && q.id === id)[0]; if (p) { one(p.image); one(p.video); } });
    });
    if (KIND() !== 'signage') { // showroom demo TVs: their own list and the products
      add((c.showroom || {}).playlist);
      prods.forEach((p) => add([{ url: p && p.image }, { url: p && p.video }]));
      return urls;
    }
    const sg = c.signage || {}, e = sgEff(), lists = sg.playlists || [];
    const ids = [];
    const want = (id) => { if (id && id !== 'auto' && id !== 'own' && ids.indexOf(id) < 0) ids.push(id); };
    const me = String(cfg.room || ''), grp = String((state && state.floor) || '');
    (sg.rules || []).forEach((r) => { const tg = String(r.target || '').trim(); if (!tg || tg === me || tg === grp) want(r.playlist); });
    if (e.screenPlaylist && lists.some((p) => p.id === e.screenPlaylist)) want(e.screenPlaylist);
    else want(sg.defaultPlaylist || (lists[0] && lists[0].id));
    const lay = String(e.layout || '').indexOf('custom:') === 0 ? customLayout(e) : null;
    if (lay) (lay.zones || []).forEach((z) => { if (z && z.kind === 'playlist') { if (z.playlist === 'own') add(z.items); else want(z.playlist); } });
    else if (e.layout === 'split' || e.layout === 'portrait') { want(e.sidePlaylist); if (e.layout === 'portrait') want(e.thirdPlaylist); }
    ids.forEach((id) => { const p = lists.filter((x) => x.id === id)[0]; if (p) add(p.items); });
    return urls;
  }
  function mediaSync() {
    if (!A || !A.mediaSync || !state) return;
    const k = JSON.stringify(mediaUrls());
    if (k === mediaSyncKey) return;
    mediaSyncKey = k;
    try { A.mediaSync(k); } catch (e) { /* older app */ }
  }
  // files that failed to download (weak internet, TV was off) are tried again every 10 minutes,
  // not only when the playlists change
  setInterval(() => { mediaSyncKey = ''; mediaSync(); }, 10 * 60 * 1000);
  setInterval(() => sendStatus(), 2 * 60 * 1000); // the storing progress also moves while one video loops
  // ---- watermarks: the account's own (logo or text in a corner) and the platform's forced one (always bottom right)
  function wmTick() {
    const on = KIND() !== 'hotel' && state;
    const sg = (on && state.content && state.content.signage) || {}, w = sg.watermark || {};
    const k = window.innerHeight / 1080;
    const put = (id, show, html, css) => {
      let el = document.getElementById(id);
      if (!show) { if (el) el.parentNode.removeChild(el); return; }
      if (!el) { el = document.createElement('div'); el.id = id; el.className = 'wm'; document.body.appendChild(el); }
      if (el.getAttribute('data-k') !== html + css) { el.setAttribute('data-k', html + css); el.innerHTML = html; el.style.cssText = css; }
    };
    const pos = { tl: 'top:2.2vh;left:1.6vw', tr: 'top:2.2vh;right:1.6vw', bl: 'bottom:2.2vh;left:1.6vw', br: 'bottom:2.2vh;right:1.6vw' }[w.pos] || 'bottom:2.2vh;right:1.6vw';
    const size = Math.round(Math.max(16, Math.min(240, Number(w.size) || 48)) * k), op = Math.max(0.2, Math.min(1, Number(w.opacity) || 0.55));
    const own = on && w.on && (w.image || w.text);
    put('wm', own, (w.image ? `<img src="${esc(mediaSrc(w.image))}" style="height:${size}px" alt="">` : '') + (w.text ? `<span style="font-size:${Math.round(size * 0.5)}px">${esc(w.text)}</span>` : ''), `${pos};opacity:${op}`);
    const f = on && state.forcedWm;
    put('wmf', !!f, `<span>${esc(f || '')}</span>`, `bottom:${own && (w.pos || 'br') === 'br' ? 9 : 2.2}vh;right:1.6vw;font-size:${Math.round(22 * k)}px`);
  }

  // ---- white-label: the server's brand in the screen's own wording
  let brandKey = '';
  function applyBrand(b) {
    const key = JSON.stringify(b || null); if (key === brandKey) return; brandKey = key;
    if (!T.__orig) T.__orig = JSON.parse(JSON.stringify({ bn: T.bn, en: T.en }));
    ['bn', 'en'].forEach((l) => Object.keys(T.__orig[l]).forEach((k2) => {
      let v = T.__orig[l][k2];
      if (b && typeof v === 'string') v = v.replace(/Atithi Signage/g, b.sgEn || (b.en + ' Signage')).replace(/Atithi TV/g, b.tvEn || (b.en + ' TV')).replace(/অতিথি টিভি/g, b.tvBn || (b.bn + ' টিভি'));
      T[l][k2] = v;
    }));
  }

  // ---- "Show now": an urgent message from the panel, full screen over everything, until its time is up
  function urgentTick() {
    const a = state && state.alert;
    let el = document.getElementById('urgent');
    const on = a && KIND() !== 'hotel' && now() < Number(a.until);
    if (!on) { if (el) el.parentNode.removeChild(el); return; }
    if (!el) { el = document.createElement('div'); el.id = 'urgent'; document.body.appendChild(el); }
    const txt = String(a.text || ''), n = txt.length;
    const size = n < 20 ? 9 : n < 50 ? 7 : n < 100 ? 5.2 : n < 180 ? 4 : 3.2; // vmin
    const html = `<div class="ug-in" style="font-size:${size}vmin">${esc(txt).replace(/\n/g, '<br>')}</div>`;
    if (el.getAttribute('data-k') !== a.id + html) {
      el.setAttribute('data-k', a.id + html); el.innerHTML = html;
      el.style.background = /^#[0-9a-f]{6}$/i.test(a.bg || '') ? a.bg : '#c4161f';
      el.style.color = /^#[0-9a-f]{6}$/i.test(a.color || '') ? a.color : '#ffffff';
    }
  }
  setInterval(urgentTick, 1000);

  // ---- first fill: until every playlist file is stored on the TV once, show "Loading content… 40%"
  // instead of streaming (streaming and downloading the same files at once made both stall and blink).
  // Only the first time on this TV (a later new video streams while it downloads), and never stuck:
  // after 20 minutes, or 3 minutes without progress (no internet, no space), it plays as before.
  let gateFrom = 0, gateMoved = 0, gateSig = '', gateGaveUp = false;
  function gateState() {
    if (gateGaveUp || usb.on || KIND() === 'hotel' || !A || !A.mediaLocal || !A.mediaStatus || !state || store.get('mediaFilled', false)) return null;
    const urls = mediaUrls();
    if (!urls.length) return null;
    let done = 0;
    urls.forEach((u) => { try { if (A.mediaLocal(u)) done++; } catch (e) { /* older app */ } });
    // done, or a TV that already had files stored before (not a first fill): never show it
    if (done >= urls.length || (!gateFrom && done > 0)) { store.set('mediaFilled', true); return null; }
    const st = cacheStatus() || {};
    const mb = (st.mb || 0) + (st.partMb || 0), t0 = Date.now(), sig = done + ':' + mb;
    if (!gateFrom) gateFrom = t0;
    if (sig !== gateSig) { gateSig = sig; gateMoved = t0; }
    if (t0 - gateFrom > 20 * 60000 || t0 - gateMoved > 3 * 60000) { gateGaveUp = true; return null; }
    // no room left on the TV for the files: nothing will be stored, so do not wait — play from the internet now
    if (st.freeMb != null && st.freeMb < 20 && !(st.partMb > 0)) { gateGaveUp = true; return null; }
    return { done, total: urls.length, mb };
  }
  function gateHtml(g) {
    const pct = Math.round(100 * g.done / g.total);
    return `<div class="gate-in"><div class="gate-spin"></div><div class="gate-t">${esc(t('gateT'))}</div>
      <div class="gate-bar"><i style="width:${Math.max(3, pct)}%"></i></div>
      <div class="gate-n">${num(pct)}% · ${num(g.done)}/${num(g.total)} ${esc(t('gateF'))}${g.mb ? ` · ${num(g.mb)} MB ${esc(t('gateMb'))}` : ''}</div>
      <div class="gate-s">${esc(t('gateS'))}</div></div>`;
  }
  /** true while the loading screen is up (the players stay stopped meanwhile) */
  function gateTick() {
    const g = gateState();
    let el = document.getElementById('gate');
    if (!g) {
      if (el) { el.parentNode.removeChild(el); renderPlayerHome(); }
      return false;
    }
    if (!el) { el = document.createElement('div'); el.id = 'gate'; document.body.appendChild(el); }
    const html = gateHtml(g);
    if (el.getAttribute('data-h') !== html) { el.innerHTML = html; el.setAttribute('data-h', html); }
    return true;
  }
  setInterval(() => { if (document.getElementById('gate')) gateTick(); }, 3000);
  // how many of the playlists' files are on the TV already (app 1.2.1+): shown in the admin's screen list
  function cacheStatus() {
    try {
      const j = A && A.mediaStatus ? JSON.parse(A.mediaStatus() || 'null') : null;
      return j && j.total >= 0 ? { total: j.total | 0, done: j.done | 0, mb: j.mb | 0, freeMb: j.freeMb == null ? undefined : j.freeMb | 0, partMb: j.partMb | 0 } : null;
    } catch (e) { return null; }
  }
  let homeKind = ''; // what #home currently shows ('' = hotel home)
  // one player per screen area: the main stage, and the side area of the split signage layout
  const mkPlayer = (stage, cap, dots) => ({ stage, cap, dots, key: '', items: [], idx: -1, timer: null, opts: {}, emptyText: '' });
  const players = { main: mkPlayer('pl-stage', 'pl-cap', ''), side: mkPlayer('sp-side', 'sp-side-cap', 'sp-dots'), third: mkPlayer('sp-third', 'sp-third-cap', 'sp-third-dots') };
  const zonePlayers = {}; // custom layouts: one player per playlist zone
  const allPlayers = () => [players.main, players.side, players.third].concat(Object.keys(zonePlayers).map((k) => zonePlayers[k]));
  const toMin = (v) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(v || '').trim()); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

  /** Signage: the first schedule rule that matches this screen, day and time wins; otherwise the default list. */
  function signagePlaylist() {
    const sg = ((state && state.content) || {}).signage || {};
    const lists = sg.playlists || [];
    const byId = (id) => lists.filter((p) => p.id === id)[0];
    const d = bdDate(now());
    const mins = d.getHours() * 60 + d.getMinutes(), day = d.getDay();
    for (const rule of sg.rules || []) {
      const tgt = String(rule.target || '').trim();
      if (tgt && tgt !== String((state && state.floor) || '') && tgt !== String(cfg.room)) continue;
      if (rule.days && rule.days.length && rule.days.indexOf(day) < 0) continue;
      const f = toMin(rule.from), to = toMin(rule.to);
      if (f != null && to != null && !(f <= to ? mins >= f && mins < to : mins >= f || mins < to)) continue;
      const pl = byId(rule.playlist);
      if (pl) return pl;
    }
    const e = sgEff();
    if (e.screenPlaylist && byId(e.screenPlaylist)) return byId(e.screenPlaylist); // this screen's or its group's own playlist
    return byId(sg.defaultPlaylist) || lists[0] || null;
  }

  function stopPlayback(p) {
    if (!p) { allPlayers().forEach((x) => stopPlayback(x)); return; }
    playEnd(p);
    clearTimeout(p.timer);
    const st = document.getElementById(p.stage);
    if (st) Array.prototype.slice.call(st.querySelectorAll('video')).forEach((v) => { try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) { /* ignore */ } });
    if (st) st.innerHTML = '';
    if (NV.active[p.stage]) { try { A.nvStop(p.stage); } catch (e) { /* ignore */ } delete NV.active[p.stage]; delete NV.rects[p.stage]; NV.playing[p.stage] = false; delete NV.handlers[p.stage]; }
    Object.assign(p, { key: '', items: [], idx: -1, timer: null, opts: {}, emptyText: '' });
  }
  /** Start a list unless the same list is already playing (state updates must not restart a video). */
  const playable = (x) => !!x && (x.type === 'slide' || x.type === 'text' || x.type === 'tpl' || (x.type === 'pdf' ? !!(x.pages && x.pages.length) : !!x.url));
  /** A PDF plays as its pages, one after another, each for the PDF's time. */
  const expandItems = (items) => {
    const out = [];
    (items || []).filter(playable).forEach((x) => {
      if (x.type !== 'pdf') { out.push(x); return; }
      x.pages.forEach((u, i) => out.push({ type: 'image', url: u, duration: x.duration || 10, id: x.id, name: x.name || 'PDF', page: i + 1, pdf: true, from: x.from, to: x.to }));
    });
    return out;
  };
  /** an item's own dates ("YYYY-MM-DD", Bangladesh time): from the start of `from` to the end of `to` */
  function inDates(x) {
    const d = (v, end) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || '')); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3] + (end ? 1 : 0)) - BD_MS : NaN; };
    const t = now(), f = d(x.from, false), e = d(x.to, true);
    return !(t < f) && !(t >= e);
  }
  // ---- videos played by Android's own player (app 1.4.0+), under the page: the page keeps a see-through
  // hole where the video is (a placeholder element), paints its background on a canvas everywhere else,
  // and tells the app where each video area is. One player per area (its stage id), reused video to video.
  const NV = { active: {}, playing: {}, rects: {}, handlers: {}, bad: {}, bg: '', saved: [] };
  const nvApp = (() => { try { return !!(A && A.nvAvailable && A.nvAvailable()); } catch (e) { return false; } })();
  /** this video goes to the app's player: signage only, not on a turned screen, and not after it failed there */
  const nvUse = (it) => nvApp && KIND() !== 'hotel' && !store.get('nvOff', false) && !(Number(sgEff().rotate) > 0) && !NV.bad[it.url];
  const nvRect = (e) => { const r = e.getBoundingClientRect(), k = window.devicePixelRatio || 1; return [Math.round(r.left * k), Math.round(r.top * k), Math.round(r.width * k), Math.round(r.height * k)]; };
  window.__nvEvent = (id, ev, code) => { const h = NV.handlers[id]; if (ev === 'playing') NV.playing[id] = true; if (ev !== 'playing') NV.playing[id] = false; if (h && h[ev]) h[ev](code); };
  function nvBgOff(el) {
    // every element above the hole that paints a background is made see-through; its colour goes on the canvas
    for (let e = el.parentNode; e && e.nodeType === 1; e = e.parentNode) {
      if (e.getAttribute('data-nvbg') != null) continue;
      const cs = getComputedStyle(e), col = cs.backgroundColor;
      const paints = (col && col !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(col)) || (cs.backgroundImage && cs.backgroundImage !== 'none');
      if (!paints) continue;
      if (!NV.bg && col && col !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(col)) NV.bg = col;
      NV.saved.push([e, e.style.getPropertyValue('background'), e.style.getPropertyPriority('background')]);
      e.setAttribute('data-nvbg', '');
      e.style.setProperty('background', 'transparent', 'important');
    }
  }
  function nvBgBack() {
    NV.saved.forEach(([e, v, pr]) => { e.style.removeProperty('background'); if (v) e.style.setProperty('background', v, pr); e.removeAttribute('data-nvbg'); });
    NV.saved = []; NV.bg = '';
  }
  function nvSync() {
    const holes = Array.prototype.slice.call(document.querySelectorAll('[data-nv]'));
    const live = {};
    holes.forEach((e) => {
      const id = e.getAttribute('data-nv'), r = nvRect(e);
      live[id] = e;
      const k = r.join(',');
      if (NV.active[id] && NV.rects[id] !== k) { NV.rects[id] = k; try { A.nvRect(id, r[0], r[1], r[2], r[3]); } catch (x) { /* old app */ } }
    });
    Object.keys(NV.active).forEach((id) => { if (!live[id]) { try { A.nvStop(id); } catch (x) { /* ignore */ } delete NV.active[id]; delete NV.rects[id]; NV.playing[id] = false; } });
    let cv = document.getElementById('nvbg');
    if (!holes.length) { if (cv) { cv.parentNode.removeChild(cv); nvBgBack(); } document.documentElement.classList.remove('nv-on'); return; }
    document.documentElement.classList.add('nv-on'); // the theme's own background layer would cover the holes
    holes.forEach(nvBgOff);
    if (!cv) {
      cv = document.createElement('canvas'); cv.id = 'nvbg';
      cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:-1;pointer-events:none';
      document.body.insertBefore(cv, document.body.firstChild);
    }
    const W = window.innerWidth, H = window.innerHeight;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext('2d');
    g.fillStyle = NV.bg || '#000'; g.fillRect(0, 0, W, H);
    holes.forEach((e) => { const r = e.getBoundingClientRect(); g.clearRect(Math.floor(r.left), Math.floor(r.top), Math.ceil(r.width) + 1, Math.ceil(r.height) + 1); });
  }
  setInterval(() => { if (nvApp && (Object.keys(NV.active).length || document.getElementById('nvbg'))) nvSync(); }, 700);
  function nvStart(id, el, url, loop, muted, fit) {
    NV.active[id] = true; NV.playing[id] = false;
    nvSync();
    const r = nvRect(el); NV.rects[id] = r.join(',');
    try { A.nvPlay(id, url, r[0], r[1], r[2], r[3], !!loop, !!muted, fit); } catch (x) { return false; }
    return true;
  }

  function playItems(p, items, opts, emptyText) {
    const list = expandItems(items);
    const key = JSON.stringify([list, opts]);
    if (p.key === key) return;
    stopPlayback(p);
    Object.assign(p, { key, items: list, idx: -1, timer: null, opts, emptyText });
    nextItem(p);
  }

  // ---- per-screen settings: account defaults ← the screen's group ← the screen itself
  function sgEff() {
    const sg = SG(), g = (sg.groups || {})[String((state && state.floor) || '')] || {}, sc = (sg.screens || {})[String(cfg.room)] || {};
    const o = {};
    for (const k in sg) o[k] = sg[k];
    [g, sc].forEach((x) => ['layout', 'fit', 'sideFit', 'sidePlaylist', 'thirdPlaylist', 'align', 'rotate'].forEach((k) => { if (x[k] != null && x[k] !== '') o[k] = x[k]; }));
    o.screenPlaylist = sc.playlist || g.playlist || '';
    return o;
  }

  // ---- proof of play: every item shown is logged (content, start, seconds) and sent to the server
  let plays = store.get('plays', []);
  const itemCid = (it) => String(it.id || it.url || (it.type + ':' + (it.products || []).join(',') + String(it.text || '').slice(0, 30)));
  const itemName = (it) => {
    if (it.pdf) return `${it.name} — পাতা ${it.page}`;
    if (it.name || it.title) return it.name || it.title;
    if (it.type === 'text') return String(it.text || '').split('\n')[0].slice(0, 60) || 'লেখা';
    if (it.type === 'tpl') return String(it.title || it.tpl || 'Template').slice(0, 60);
    if (it.type === 'slide') return 'পণ্য-স্লাইড: ' + slideProducts(it).map((x) => x.model).join(', ');
    if (it.type === 'web') return 'ওয়েব: ' + String(it.url || '').replace(/^https?:\/\//, '').replace(/\/$/, '').slice(0, 80);
    return String(it.url || '').split('?')[0].split('/').pop() || it.type;
  };
  function playEnd(p) {
    if (!p || !p.cur) return;
    const sec = Math.round((Date.now() - p.cur.t0) / 1000);
    if (sec >= 1 && powerOn) {
      plays.push({ cid: p.cur.cid, name: p.cur.name, type: p.cur.type, at: p.cur.at, sec });
      if (plays.length > 3000) plays = plays.slice(-3000);
      store.set('plays', plays);
    }
    p.cur = null;
  }
  function playStart(p, it) {
    playEnd(p);
    if (KIND() === 'hotel') return;
    p.cur = { cid: itemCid(it), name: itemName(it), type: it.pdf ? 'pdf' : it.type, at: now(), t0: Date.now(), thumb: it.type === 'image' ? it.url : it.image || it.poster || '' };
    // the panel hears what plays: right away for the main section, soon after (at most once a second) for layout sections
    if (p === players.main) sendStatus();
    else if (!sendStatus.soon) sendStatus.soon = setTimeout(() => { sendStatus.soon = 0; sendStatus(); }, 1000);
  }
  function flushPlays() {
    // an item that runs for a long time (a single looping video) is logged in 10-minute pieces
    allPlayers().forEach((p) => { if (p.cur && Date.now() - p.cur.t0 > 600000) { const c = p.cur; playEnd(p); p.cur = { cid: c.cid, name: c.name, type: c.type, at: now(), t0: Date.now(), thumb: c.thumb }; } });
    if (!plays.length || !ws || !wsOk) return;
    while (plays.length) ws.send(JSON.stringify({ type: 'plays', items: plays.splice(0, 500) }));
    store.set('plays', plays);
  }
  // ---- how many videos this TV really plays at once: when a video stored on the TV cannot start while N others
  // play, the limit is N (a TV's decoders are few; cheap boxes often 2). Kept, and sent to the panel.
  let vidLimit = store.get('vidLimit', null);
  const playingVideos = () => Array.prototype.filter.call(document.querySelectorAll('video'), (v) => v.parentNode && !v.paused && v.readyState >= 2 && v.currentTime > 0).length
    + (typeof NV === 'object' ? Object.keys(NV.playing).filter((k) => NV.playing[k]).length : 0);
  function noteVideoStuck(v) {
    const others = playingVideos();
    if (!isLocal(v.src || '') || others < 1) return; // over the internet it may be the network, not the TV
    if (vidLimit == null || others < vidLimit) { vidLimit = others; store.set('vidLimit', vidLimit); setTimeout(sendStatus, 500); }
  }
  // how many areas want to show a video at the same moment (highest seen with this layout)
  let vidWantMax = 0, vidWantKey = '';
  setInterval(() => {
    const key = JSON.stringify(customLayout(sgEff()) || sgEff().layout || '');
    if (key !== vidWantKey) { vidWantKey = key; vidWantMax = 0; }
    vidWantMax = Math.max(vidWantMax, allPlayers().filter((p) => p.cur && p.cur.type === 'video').length);
  }, 3000);
  function videoInfo() {
    let dec = null;
    try { dec = A && A.videoDecoders ? JSON.parse(A.videoDecoders() || 'null') : null; } catch (e) { dec = null; }
    return { zones: vidWantMax, playing: playingVideos(), limit: vidLimit, dec: dec && dec.avc ? dec.avc | 0 : null };
  }
  function sendStatus() {
    try { if (!ws || !wsOk || KIND() === 'hotel') return; } catch (e) { return; } // called before the connection code has run
    // what plays: the main section, or in a custom layout the first section that plays something
    const ps = allPlayers().filter((p) => p && p.cur), c = players.main.cur || (ps[0] && ps[0].cur) || null;
    // a picture of it for the panel's dashboard (pictures, designs with a photo, product slides): any section's
    const withPic = ps.filter((p) => p.cur.thumb)[0];
    const th = (c && c.thumb) || (withPic ? withPic.cur.thumb : '');
    // the playlist, or the layout's name when the screen shows a custom layout
    let pl = '';
    try { const e = sgEff(), lay = customLayout(e); pl = lay ? lay.name || '' : (signagePlaylist() || {}).name || ''; } catch (e) { pl = ''; }
    ws.send(JSON.stringify({ type: 'status', now: powerOn ? (c ? c.name : '') : '', itemType: c ? c.type : '', thumb: typeof th === 'string' ? th : '', pl: String(pl || ''), power: powerOn ? 'on' : 'off', cache: cacheStatus(), usb: { on: usb.on, at: usb.at, simple: usb.simple }, vid: videoInfo() }));
  }

  // ---- screen power: off = black screen, playback stopped, backlight down (app 1.1+); on by schedule or from the admin
  let powerOn = true;
  let manualPower = store.get('manualPower', null); // { on, at } — the last on/off from the admin panel
  const bdMin = () => Math.floor(((now() + 6 * 3600000) / 60000) % 1440);
  /** null without a schedule, else whether the screen should be on now. */
  function scheduledOn(sch) {
    if (!sch || !sch.enabled) return null;
    const off = toMin(sch.off), on = toMin(sch.on);
    if (off == null || on == null || off === on) return null;
    const m = bdMin();
    return !(off < on ? m >= off && m < on : m >= off || m < on);
  }
  /** When the schedule last switched (a manual on/off older than that no longer counts). */
  function lastSwitch(sch) {
    const dayStart = now() - bdMin() * 60000 - (now() % 60000);
    let best = 0;
    [toMin(sch.off), toMin(sch.on)].forEach((m) => { [0, -1].forEach((d) => { const t = dayStart + d * 86400000 + m * 60000; if (t <= now() && t > best) best = t; }); });
    return best;
  }
  function powerTick() {
    if (KIND() === 'hotel') { if (!powerOn) setPower(true); return; }
    const sch = sgEff().power;
    const s = scheduledOn(sch);
    let want = s == null ? true : s;
    if (manualPower && (s == null || manualPower.at > lastSwitch(sch))) want = !!manualPower.on;
    setPower(want);
  }
  function setPower(on) {
    if (on === powerOn) return;
    if (!on) allPlayers().forEach((x) => playEnd(x));
    powerOn = on;
    let blank = document.getElementById('blank');
    if (!blank && document.body) { blank = document.createElement('div'); blank.id = 'blank'; document.body.appendChild(blank); }
    if (blank) blank.className = on ? '' : 'on';
    try { if (A && A.setScreenPower) A.setScreenPower(on); } catch (e) { /* older app: black screen only */ }
    if (!on) stopPlayback();
    else { homeKind = ''; if (!viewName && KIND() !== 'hotel') renderPlayerHome(); }
    sendStatus();
  }
  // ---- text: the fonts kept on the server and in the app (public/tv/fonts, tools/fetch-fonts.mjs)
  const TEXT_FONTS = ['Hind Siliguri', 'Baloo Da 2', 'Tiro Bangla', 'Galada', 'Atma', 'Mina', 'Noto Serif Bengali', 'Anek Bangla',
    'Poppins', 'Montserrat', 'Playfair Display', 'Bebas Neue', 'Oswald', 'Lobster', 'Pacifico', 'Dancing Script'];
  /** font-family for a chosen font (unknown names are ignored); Bangla falls back to the screen's own font */
  const fontCss = (f) => (TEXT_FONTS.indexOf(f) >= 0 ? `font-family:'${f}','Noto Sans Bengali','Hind Siliguri',sans-serif;` : '');
  /** text speed in px a second on the 1920×1080 board */
  const SPEED = { vslow: 55, slow: 95, normal: 160, fast: 260, vfast: 400 };
  /** a text slide's size: px on the board (older slides: s / m / l / xl) */
  const textPx = (v) => { const n = Number(v); return n >= 20 && n <= 400 ? n : { s: 60, m: 90, l: 130, xl: 180 }[v] || 90; };
  function textSlideHtml(it) {
    const size = textPx(it.size), raw = String(it.text || '');
    const al = ['left', 'right'].indexOf(it.align) >= 0 ? it.align : 'center';
    const va = it.valign === 'top' ? 'flex-start' : it.valign === 'bottom' ? 'flex-end' : 'center';
    const bg = hexOk(it.bg, '#0b2e66'), bg2 = it.bg2 ? hexOk(it.bg2, '') : '';
    const look = `${fontCss(it.font)}font-weight:${it.weight === '400' ? 400 : 700};${it.italic ? 'font-style:italic;' : ''}` +
      `${it.shadow ? 'text-shadow:0 4px 18px rgba(0,0,0,.55);' : ''}font-size:${size}px`;
    const sp = SPEED[it.speed] || SPEED.normal;
    let inner;
    if (it.scroll === 'rtl' || it.scroll === 'ltr') {
      const line = raw.split('\n').filter((x) => x.trim()).join('     ·     ');
      const sec = Math.max(6, Math.round((line.length * size * 0.55 + 1920) / sp));
      inner = `<div class="slt-mq ${it.scroll === 'ltr' ? 'slt-ltr' : ''}" style="${look}"><span style="animation-duration:${sec}s">${esc(line)}</span></div>`;
    } else if (it.scroll === 'up') {
      const lines = raw.split('\n').map((l) => esc(l)).join('<br>');
      const sec = Math.max(6, Math.round((raw.split('\n').length * size * 1.3 + 1080) / sp));
      inner = `<div class="slt-up" style="${look};text-align:${al}"><div style="animation-duration:${sec}s">${lines}</div></div>`;
    } else {
      const lines = raw.split('\n').map((l) => esc(l)).join('<br>');
      const anim = ['fade', 'zoom', 'up'].indexOf(it.anim) >= 0 ? ' slt-a-' + it.anim : '';
      inner = `<div class="slt-in${anim}" style="${look}">${lines}</div>`;
    }
    return `<div class="sl sl-text" style="background:${bg2 ? `linear-gradient(135deg,${bg},${bg2})` : bg};color:${hexOk(it.color, '#ffffff')};text-align:${al};align-items:${va}">${inner}</div>`;
  }

  // ---- showroom slides (Atithi Signage): single product · comparison · offer wall
  // Drawn on a 1920×1080 board scaled to the screen. Products and the running offer come from
  // content.signage.products / content.signage.offer; EMI and the countdown are worked out here.
  const SG = () => (((state && state.content) || {}).signage || {});
  /** "YYYY-MM-DDTHH:MM" in Bangladesh time (UTC+6), whatever time zone the TV is set to. */
  function bdTime(v) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(v || ''));
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 6, +m[5]) : null;
  }
  const offerEnd = () => bdTime((SG().offer || {}).until);
  const offerOn = () => { const e = offerEnd(); return e == null || now() < e; };
  const productById = (id) => (SG().products || []).filter((x) => x && x.id === id)[0] || null;
  /** 274900 → "২,৭৪,৯০০" (Indian grouping by hand: old WebViews have no locale data). */
  const inr = (n) => {
    const v = String(Math.round(Math.abs(Number(n) || 0)));
    const last = v.slice(-3), rest = v.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    return num((rest ? rest + ',' : '') + last);
  };
  const tk = (n) => '৳ ' + inr(n);
  function priceOf(p) {
    const price = Number(p.price) || 0, off = Number(p.offerPrice) || 0;
    const sale = offerOn() && off && (!price || off < price) ? off : price || off;
    const pct = price && sale < price ? Math.round((1 - sale / price) * 100) : 0;
    const months = Number(p.emiMonths) || 0;
    return { price, sale, pct, emi: months > 1 && sale ? Math.ceil(sale / months) : 0, months };
  }
  const slideProducts = (it) => (it.products || []).map(productById).filter(Boolean);
  /** Can this slide be shown now? (an offer wall disappears once the offer is over) */
  function slideOk(it) {
    const ps = slideProducts(it);
    if (it.layout === 'compare') return ps.length >= 2;
    if (it.layout === 'offers') return ps.length >= 1 && offerOn();
    return ps.length >= 1;
  }
  const pad2 = (n) => num(n < 10 ? '0' + n : String(n));
  function countdownParts(end) {
    let left = Math.max(0, Math.floor((end - now()) / 1000));
    const d = Math.floor(left / 86400); left -= d * 86400;
    const h = Math.floor(left / 3600); left -= h * 3600;
    const m = Math.floor(left / 60);
    return [d, h, m, left - m * 60];
  }
  const CD_UNITS = ['দিন', 'ঘণ্টা', 'মিনিট', 'সেকেন্ড'];
  const cdUnits = (end) => countdownParts(end).map((v, i) => `<div class="u"><b>${i ? pad2(v) : num(v)}</b><i>${CD_UNITS[i]}</i></div>`).join('');
  function slideMedia(p, cls) {
    if (p.video) return `<video class="${cls}" muted autoplay loop playsinline data-remote="${esc(abs(p.video))}" src="${esc(mediaSrc(p.video))}"></video>`;
    return p.image ? `<img class="${cls}" data-remote="${esc(abs(p.image))}" src="${esc(mediaSrc(p.image))}" alt="">` : `<div class="${cls} sl-noimg"></div>`;
  }
  const slideQr = (p, size) => (p.link ? `<div class="sl-qr" style="width:${size}px;height:${size}px">${qrSvg(p.link)}</div>` : '');
  function slideHead() {
    const c = (state && state.content) || {}, sg = SG();
    const name = (tr(sg.title) || tr(c.hotelName) || '') + (sg.showGroup && state && state.floor ? ' · ' + state.floor : '');
    return `<div class="sl-head">${c.logo ? `<img class="sl-logo" src="${esc(abs(c.logo))}" alt="">` : ''}<div class="sl-store">${esc(name)}</div>` +
      `<div class="sl-clk"><b class="sl-clk-t">${esc(fmtTime(now()))}</b><span class="sl-clk-d">${esc(fmtDate(now()))}</span></div></div>`;
  }
  function slideBand(ticker) {
    const o = SG().offer || {}, end = offerEnd();
    const cd = end && offerOn() ? `<div class="sl-cd"><div class="lbl">${esc(o.title || 'অফার')} শেষ হতে বাকি${o.note ? `<small>${esc(o.note)}</small>` : ''}</div>
      <div class="units" data-end="${end}">${cdUnits(end)}</div></div>` : '';
    return cd ? `<div class="sl-band">${cd}</div>` : '';
  }
  function productSlide(it) {
    const p = slideProducts(it)[0], pr = priceOf(p);
    const feats = String(p.features || '').split(/[,،\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 5);
    const band = slideBand();
    return `<div class="sl sl-product${band ? '' : ' sl-noband'}">${slideHead()}
      <div class="slp-media">${slideMedia(p, 'slp-m')}</div>
      <div class="slp-side">
        ${p.badge ? `<span class="sl-badge">${esc(p.badge)}</span>` : ''}
        <div class="slp-model">${esc(p.model || '')}</div>
        ${p.size ? `<div class="slp-size">${esc(p.size)}</div>` : ''}
        ${feats.length ? `<div class="slp-feats">${feats.map((f) => `<span>${esc(f)}</span>`).join('')}</div>` : ''}
        ${pr.sale ? `<div class="slp-price">${pr.pct ? `<s>${tk(pr.price)}</s>` : ''}<b>${tk(pr.sale)}</b>${pr.pct ? `<span class="save">সাশ্রয় ${tk(pr.price - pr.sale)} · ${num(pr.pct)}% ছাড়</span>` : ''}</div>` : ''}
        ${pr.emi ? `<div class="slp-emi"><span>কিস্তিতে নিন</span><b>মাসে মাত্র ${tk(pr.emi)} <small>× ${num(pr.months)} মাস</small></b>${p.emiNote ? `<i>${esc(p.emiNote)}</i>` : ''}</div>` : ''}
        ${p.link ? `<div class="slp-qr">${slideQr(p, 170)}<div><b>বিস্তারিত দেখুন</b>ফোনের ক্যামেরা দিয়ে স্ক্যান করুন</div></div>` : ''}
      </div>${band}</div>`;
  }
  function compareSlide(it) {
    const ps = slideProducts(it).slice(0, 2);
    const rowsOf = (p) => String(p.specs || '').split('\n').map((l) => l.split(':')).filter((x) => x[0] && x[0].trim() && x.length > 1)
      .slice(0, 5).map((x) => [x[0].trim(), x.slice(1).join(':').trim()]);
    const col = (p, i) => {
      const pr = priceOf(p);
      return `<div class="slc-col slc-${i ? 'r' : 'l'}${p.badge ? ' hot' : ''}">${p.badge ? `<span class="sl-badge">${esc(p.badge)}</span>` : ''}
        <div class="slc-im">${slideMedia(p, 'slc-m')}</div>
        <div class="slc-model">${esc(p.model || '')}${p.size ? `<em>${esc(p.size)}</em>` : ''}</div>
        <div class="slc-rows">${rowsOf(p).map((r) => `<div><span>${esc(r[0])}</span><b>${esc(r[1])}</b></div>`).join('')}
          ${pr.sale ? `<div class="slc-price"><span>দাম</span><b>${pr.pct ? `<s>${tk(pr.price)}</s> ` : ''}${tk(pr.sale)}</b></div>` : ''}</div>
        <div class="slc-foot">${pr.emi ? `<div class="emi">মাসে মাত্র<b>${tk(pr.emi)} × ${num(pr.months)}</b></div>` : '<div></div>'}${slideQr(p, 130)}</div></div>`;
    };
    return `<div class="sl sl-compare">${slideHead()}<div class="slc-title">${esc(it.title || 'কোনটা আপনার ঘরের জন্য?')}<small>পাশাপাশি তুলনা করুন</small></div>
      ${col(ps[0], 0)}<div class="slc-vs">VS</div>${col(ps[1], 1)}</div>`;
  }
  function offersSlide(it) {
    const ps = slideProducts(it).slice(0, 3), o = SG().offer || {}, end = offerEnd();
    const best = Math.max.apply(null, ps.map((p) => priceOf(p).pct).concat([0]));
    const card = (p) => {
      const pr = priceOf(p);
      return `<div class="slo-card"><div class="slo-im">${slideMedia(p, 'slo-m')}</div>${pr.pct ? `<span class="slo-off">-${num(pr.pct)}%</span>` : ''}
        <div class="slo-b"><div class="slo-model">${esc(p.model || '')}</div>${p.size ? `<div class="slo-size">${esc(p.size)}</div>` : ''}
        ${pr.pct ? `<s>${tk(pr.price)}</s>` : ''}${pr.sale ? `<div class="slo-p">${tk(pr.sale)}</div>` : ''}
        ${pr.emi ? `<div class="slo-e">মাসে মাত্র <b>${tk(pr.emi)}</b> × ${num(pr.months)}</div>` : ''}
        ${p.link ? `<div class="slo-q">${slideQr(p, 110)}<span>স্ক্যান করুন<br>বিস্তারিত</span></div>` : ''}</div></div>`;
    };
    return `<div class="sl sl-offers n${ps.length}">${slideHead()}<div class="slo-hero">
        <div class="slo-title">${esc(it.title || o.title || 'আজকের অফার')}</div>
        ${best ? `<div class="slo-big">${num(best)}%<small>পর্যন্ত ছাড়</small></div>` : ''}
        ${o.note ? `<div class="slo-note">${esc(o.note)}</div>` : ''}
        ${end ? `<div class="slo-cd"><div class="t">অফার শেষ হতে বাকি</div><div class="units" data-end="${end}">${cdUnits(end)}</div></div>` : ''}
      </div><div class="slo-grid">${ps.map(card).join('')}</div></div>`;
  }
  const showroomSlideHtml = (it) => (it.layout === 'compare' ? compareSlide(it) : it.layout === 'offers' ? offersSlide(it) : productSlide(it));
  /** Scale the 1920×1080 board to the screen area, centred. */
  function fitSlide(wrap) {
    const box = wrap.firstElementChild;
    const W = wrap.clientWidth || window.innerWidth, H = wrap.clientHeight || window.innerHeight;
    const port = H > W * 1.2; // upright area: the slide is laid out 1080 × 1920
    if (box && box.classList) box.classList.toggle('sl-port', port);
    const bw = port ? 1080 : 1920, bh = port ? 1920 : 1080;
    const k = Math.min(W / bw, H / bh);
    if (box) box.style.transform = `translate(${Math.round((W - bw * k) / 2)}px,${Math.round((H - bh * k) / 2)}px) scale(${k})`;
  }
  function slideTick() {
    const list = document.querySelectorAll('.pl-slide');
    if (!list.length) return;
    Array.prototype.forEach.call(document.querySelectorAll('.pl-slide .units[data-end]'), (u) => {
      const h = cdUnits(Number(u.getAttribute('data-end')));
      if (u.innerHTML !== h) u.innerHTML = h;
    });
    Array.prototype.forEach.call(document.querySelectorAll('.pl-slide .sl-clk-t'), (e) => { e.textContent = fmtTime(now()); });
  }
  if (window.addEventListener) window.addEventListener('resize', () => Array.prototype.forEach.call(document.querySelectorAll('.pl-slide'), fitSlide));

  /** Show the whole picture when cropping would cut too much; fill the bars with a blurred copy (pictures only). */
  function freezeVideo(v) {
    const hidden = v.classList.contains('pl-wait');
    try {
      const w = v.videoWidth, h = v.videoHeight;
      if (hidden || !w || !h || !v.parentNode) throw new Error('no frame');
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(v, 0, 0, w, h);
      c.className = 'pl-media';
      c.style.cssText = v.style.cssText;
      c.style.animation = 'none';
      v.parentNode.replaceChild(c, v);
    } catch (e) { if (v.parentNode) v.parentNode.removeChild(v); }
    try { v.onended = null; v.onerror = null; v.pause(); v.removeAttribute('src'); v.load(); } catch (e) { /* ignore */ }
  }
  function smartFit(el, st, isVideo, always) {
    const apply = () => {
      const w = isVideo ? el.videoWidth : el.naturalWidth, h = isVideo ? el.videoHeight : el.naturalHeight;
      const W = st.clientWidth, H = st.clientHeight;
      if (!w || !h || !W || !H || !el.parentNode) return;
      const r = (w / h) / (W / H);
      // nearly the same shape (at most ~5 % would be cut): fill the area; otherwise show it whole over a blurred copy,
      // so a menu, price list or poster of any size is never cut
      if (!always && r < 1.05 && r > 0.952) return;
      el.style.objectFit = 'contain';
      el.style.background = 'transparent';
      if (isVideo || el.getAttribute('data-bg')) return;
      el.setAttribute('data-bg', '1');
      const bg = document.createElement('img');
      bg.className = 'pl-media pl-bg';
      bg.src = el.src;
      st.insertBefore(bg, el);
    };
    if (isVideo) el.addEventListener('loadedmetadata', apply);
    else if (el.complete && el.naturalWidth) apply();
    else el.addEventListener('load', apply);
  }
  /** A bill line in the TV's language: the server writes room rent in Bangla and dishes as "Bangla (English)". */
  function billDesc(l) {
    if (lang !== 'en') return l.desc;
    if (l.kind === 'room') return `Room rent — ${l.qty} night${Number(l.qty) === 1 ? '' : 's'}`;
    if (l.kind === 'order' && l.en) return l.en;
    return l.desc;
  }
  // YouTube's own pages refuse to open inside another app; its embed player does not. Any YouTube link
  // (watch?v=, youtu.be/, shorts/, live/, embed/) becomes the embed player: playing, silent, looping, no controls.
  function webSrc(u) {
    const s = String(u || '');
    if (!/^https?:\/\//i.test(s)) return 'about:blank';
    const m = /(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i.exec(s);
    if (!m) return s;
    const id = m[1];
    return `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=0&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3`;
  }
  const BLANK_POSTER = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  function nextItem(p) {
    clearTimeout(p.timer);
    const st = document.getElementById(p.stage);
    if (!st) return;
    const list = p.items;
    const next = () => nextItem(p);
    if (!list.length) { st.innerHTML = p.emptyText ? `<div class="pl-empty">${esc(p.emptyText)}</div>` : ''; return; }
    // skip slides that cannot be shown right now (offer over, product removed)
    const ok = (x) => inDates(x) && (x.type !== 'slide' || slideOk(x));
    let tries = 0;
    do { p.idx = (p.idx + 1) % list.length; tries++; } while (tries < list.length && !ok(list[p.idx]));
    const it = list[p.idx];
    if (!ok(it)) { st.innerHTML = p.emptyText ? `<div class="pl-empty">${esc(p.emptyText)}</div>` : ''; p.timer = setTimeout(next, 30000); return; }
    playStart(p, it);
    // one dated picture alone would never be looked at again: check once a minute whether its dates are over
    const dated = list.some((x) => x.from || x.to);
    let el;
    if (it.type === 'web') {
      el = document.createElement('iframe');
      el.setAttribute('frameborder', '0');
      el.setAttribute('scrolling', 'no');
      el.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
      el.src = webSrc(it.url);
      p.timer = setTimeout(next, Math.max(5, Number(it.duration) || 30) * 1000);
    } else if (it.type === 'slide' || it.type === 'text' || it.type === 'tpl') {
      el = document.createElement('div');
      if (it.type === 'tpl') ensureTplCss(document);
      el.innerHTML = it.type === 'text' ? textSlideHtml(it) : it.type === 'tpl' ? tplHtml(it, mediaSrc, abs) : showroomSlideHtml(it);
      el.className = 'pl-slide';
      Array.prototype.forEach.call(el.querySelectorAll('[data-remote]'), (m) => {
        m.onerror = () => { const r = m.getAttribute('data-remote'); if (isLocal(m.src) && r) { localBroken = true; localBrokenAt = Date.now(); m.src = r; } };
      });
      // a slide is drawn again every round, so new prices and the offer's end show up even when it is alone
      p.timer = setTimeout(next, Math.max(5, Number(it.duration) || 12) * 1000);
    } else if (it.type === 'video' && nvUse(it)) {
      // Android plays it under the page; this element only keeps the hole (and the item before stays until it plays)
      el = document.createElement('div');
      el.className = 'pl-media pl-wait pl-native';
      el.setAttribute('data-nv', p.stage);
      el.style.setProperty('background', 'transparent', 'important');
      if (Number(it.duration) > 0) p.timer = setTimeout(next, Number(it.duration) * 1000);
      else if (list.length > 1) p.timer = setTimeout(next, 20 * 60000);
    } else if (it.type === 'video') {
      el = document.createElement('video');
      el.setAttribute('playsinline', '');
      // a see-through poster: without it Android WebViews show their grey "▶" picture until the first frame
      el.setAttribute('poster', BLANK_POSTER);
      el.className = 'pl-media pl-wait'; // shown once its first frame is there (the item before stays until then)
      el.autoplay = true;
      el.muted = !p.opts.sound;
      const src = mediaSrc(it.url);
      // A single video loops — but only once it plays from the TV's own copy; until then it restarts
      // through next(), which switches to the local file as soon as the download has finished.
      if (list.length === 1 && src !== abs(it.url)) el.loop = true;
      el.onended = next;
      el.onerror = () => {
        if (isLocal(el.src)) { localBroken = true; localBrokenAt = Date.now(); el.loop = false; el.src = abs(it.url); const pp = el.play && el.play(); if (pp && pp.catch) pp.catch(() => {}); return; }
        p.timer = setTimeout(next, 3000);
      };
      el.src = src;
      const pr = el.play && el.play();
      if (pr && pr.catch) pr.catch(() => { el.muted = true; el.play().catch(() => {}); });
      if (Number(it.duration) > 0) p.timer = setTimeout(next, Number(it.duration) * 1000); // a time limit set for this video
      else if (list.length > 1) p.timer = setTimeout(next, 20 * 60000); // never stuck on a broken video
    } else {
      el = document.createElement('img');
      el.onerror = () => {
        if (isLocal(el.src)) { localBroken = true; el.src = abs(it.url); return; }
        // Could not load / too big for this TV: say so instead of a black screen, then move on (or retry).
        const st2 = document.getElementById(p.stage);
        if (st2) st2.insertAdjacentHTML('beforeend', `<div class="pl-empty">${esc(t('mediaFail'))}</div>`);
        clearTimeout(p.timer);
        p.timer = setTimeout(() => { if (list.length > 1) next(); else { p.key = ''; renderPlayerHome(); } }, list.length > 1 ? 3000 : 30000);
      };
      el.src = mediaSrc(it.url);
      if (list.length > 1) p.timer = setTimeout(next, Math.max(3, Number(it.duration) || 10) * 1000);
    }
    if (it.type !== 'slide' && it.type !== 'text' && it.type !== 'tpl') el.className = it.type === 'video' && el.classList.contains('pl-wait') ? 'pl-media pl-wait' : 'pl-media';
    if (dated && !p.timer && it.type !== 'video') p.timer = setTimeout(next, 60000);
    if (p.opts.align && it.type !== 'web') el.style.objectPosition = p.opts.align; // where the picture sits when it does not fill
    // a showroom slide has its own clock: hide the corner clock meanwhile
    if (p === players.main) homeEl.classList.toggle('pl-has-slide', it.type === 'slide' || it.type === 'tpl');
    // 'cover' (the default) is smart: a picture/video whose shape is far from the area's (16:9 picture in the
    // nearly square side area) is shown whole, over a blurred copy of itself; 'fill' always crops.
    // 'stretch': any size is pulled to exactly the area's size (nothing cut, no empty sides; the shape may change)
    const native = !!(el.getAttribute && el.getAttribute('data-nv'));
    el.style.objectFit = p.opts.fit === 'contain' ? 'contain' : p.opts.fit === 'stretch' ? 'fill' : 'cover';
    if (!native && it.type !== 'slide' && it.type !== 'text' && it.type !== 'tpl' && it.type !== 'web' && p.opts.fit !== 'fill' && p.opts.fit !== 'stretch') smartFit(el, st, it.type === 'video', p.opts.fit === 'contain');
    // Many TVs open only ONE video at a time: before a new video starts, the one on screen is turned into a still
    // picture of its last frame and closed, so the new one can start at once (no frozen gap, no grey picture).
    if (it.type === 'video') Array.prototype.slice.call(st.children).forEach((o) => { if (o.tagName === 'VIDEO') freezeVideo(o); });
    const old = Array.prototype.slice.call(st.children);
    st.appendChild(el);
    if (it.type === 'slide' || it.type === 'text' || it.type === 'tpl') fitSlide(el);
    const dropOld = () => old.forEach((o) => {
      Array.prototype.forEach.call(o.tagName === 'VIDEO' ? [o] : o.querySelectorAll('video'), (v) => { try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) { /* ignore */ } });
      if (o.parentNode) o.parentNode.removeChild(o);
    });
    if (native) {
      const id = p.stage, src = mediaSrc(it.url);
      const fit = p.opts.fit === 'contain' ? 'contain' : p.opts.fit === 'stretch' ? 'stretch' : p.opts.fit === 'fill' ? 'cover' : 'smart';
      // a single video loops — once it plays from the TV's own copy (as with the page's own player)
      const loop = list.length === 1 && src !== abs(it.url);
      let shown = false, url = src;
      const show = () => { if (shown || !el.parentNode) return; shown = true; el.classList.remove('pl-wait'); nvSync(); setTimeout(dropOld, 250); };
      const fallback = () => { NV.bad[it.url] = true; clearTimeout(p.timer); next(); }; // the page's own player next time
      NV.handlers[id] = {
        playing: () => { if (p.el === el) show(); },
        ended: () => { if (p.el === el) { clearTimeout(p.timer); next(); } },
        error: (code) => {
          if (p.el !== el) return;
          // the TV's own copy is broken: play it over the internet; the TV is out of video decoders: note the limit
          if (code >= 2000 && code < 3000 && isLocal(url)) { localBroken = true; localBrokenAt = Date.now(); url = abs(it.url); nvStart(id, el, url, false, !p.opts.sound, fit); return; }
          if (code === 4001 || code === 4004) { const others = Object.keys(NV.playing).filter((k) => NV.playing[k] && k !== id).length + playingVideos(); if (others >= 1 && (vidLimit == null || others < vidLimit)) { vidLimit = others; store.set('vidLimit', vidLimit); setTimeout(sendStatus, 500); } clearTimeout(p.timer); p.timer = setTimeout(next, list.length > 1 ? 3000 : 15000); return; }
          fallback();
        }
      };
      if (!nvStart(id, el, url, loop, !p.opts.sound, fit)) fallback();
      // nothing on screen after 15 s: the page's own player gets it
      setTimeout(() => { if (!shown && p.el === el && el.parentNode) fallback(); }, 15000);
    } else if (it.type === 'video') {
      // keep the item before on screen until this video really shows a picture (never a grey or black gap)
      // A TV can decode only a few videos at once: one that does not really play stays hidden (no grey "▶"
      // picture), the item before stays, and it is tried again; a playlist of more items moves on.
      let shown = false, tries = 0;
      const playingNow = () => !el.paused && el.readyState >= 2 && el.currentTime > 0;
      const show = () => { if (shown || !el.parentNode) return; shown = true; el.classList.remove('pl-wait'); setTimeout(dropOld, 250); };
      el.addEventListener('playing', () => setTimeout(() => { if (playingNow()) show(); }, 150));
      el.addEventListener('timeupdate', () => { if (!shown && playingNow()) show(); });
      const check = () => {
        if (shown || !el.parentNode || p.el !== el) return;
        if (playingNow()) { show(); return; }
        tries++;
        if (tries === 2) noteVideoStuck(el);
        if (list.length > 1 && tries >= 2) { clearTimeout(p.timer); dropOldHidden(); next(); return; }
        try { el.load(); const pp = el.play && el.play(); if (pp && pp.catch) pp.catch(() => {}); } catch (e) { /* ignore */ }
        setTimeout(check, Math.min(60000, 8000 * tries));
      };
      const dropOldHidden = () => { try { el.pause(); el.removeAttribute('src'); el.load(); } catch (e) { /* ignore */ } if (el.parentNode) el.parentNode.removeChild(el); };
      setTimeout(check, 6000);
      // a video that stops for a long time in the middle (decoder taken by another zone) is hidden, not left grey
      let stuck = 0;
      el.addEventListener('waiting', () => { clearTimeout(stuck); stuck = setTimeout(() => { if (el.parentNode && !playingNow()) { el.classList.add('pl-wait'); shown = false; check(); } }, 5000); });
      el.addEventListener('playing', () => { clearTimeout(stuck); el.classList.remove('pl-wait'); });
    } else setTimeout(dropOld, 900);
    p.el = el;
    const cap = document.getElementById(p.cap);
    if (cap) cap.innerHTML = it.title && it.type !== 'tpl' ? `<span>${esc(it.title)}</span>` : '';
    const dots = p.dots && document.getElementById(p.dots);
    if (dots) dots.innerHTML = list.length > 1 ? list.map((_, i) => `<i class="${i === p.idx ? 'on' : ''}"></i>`).join('') : '';
  }

  // ---- split signage layout: header · main playlist · side playlist · notice bar (+ the ticker under it)
  const SPLIT_HTML = '<div class="sp-wrap"><div class="sp-head" id="sp-head"></div>' +
    '<div class="sp-body"><div class="sp-main"><div id="pl-stage"></div><div id="pl-cap"></div></div>' +
    '<div class="sp-side"><div id="sp-side"></div><div id="sp-side-cap"></div><div class="sp-dots" id="sp-dots"></div></div></div>' +
    '<div class="sp-notice hidden" id="sp-notice"><span id="sp-notice-t"></span></div></div>';
  const PORTRAIT_HTML = '<div class="sp-wrap"><div class="sp-head" id="sp-head"></div>' +
    '<div class="sp-body"><div class="sp-main"><div id="pl-stage"></div><div id="pl-cap"></div></div>' +
    '<div class="sp-row"><div class="sp-side"><div id="sp-side"></div><div id="sp-side-cap"></div><div class="sp-dots" id="sp-dots"></div></div>' +
    '<div class="sp-third"><div id="sp-third"></div><div id="sp-third-cap"></div><div class="sp-dots" id="sp-third-dots"></div></div></div></div>' +
    '<div class="sp-notice hidden" id="sp-notice"><span id="sp-notice-t"></span></div></div>';
  const hexOk = (v, d) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : d);
  const inkFor = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150 ? '#1b1b1b' : '#ffffff'; };
  const noticeLines = () => String((((state && state.content) || {}).signage || {}).notice || '').split('\n').map((x) => x.trim()).filter(Boolean);
  function renderSplit(c, sg, pl) {
    const head = hexOk(sg.headColor, '#0b5cab'), note = hexOk(sg.noticeColor, '#ffcc00');
    const root = document.documentElement.style;
    root.setProperty('--sp-head', head); root.setProperty('--sp-head-ink', inkFor(head));
    root.setProperty('--sp-notice', note); root.setProperty('--sp-notice-ink', inkFor(note));
    const name = (tr(sg.title) || tr(c.hotelName) || '') + (sg.showGroup && state.floor ? ' · ' + state.floor : '');
    const hh = `${c.logo ? `<img class="sp-logo" src="${esc(abs(c.logo))}" alt="">` : ''}<div class="sp-name">${esc(name)}</div>` +
      `${sg.clock !== false ? '<span class="wx" id="wx"></span><div class="sp-clk"><div id="clk-t"></div><div id="clk-d"></div></div>' : ''}`;
    const hEl = $('#sp-head');
    if (hEl.getAttribute('data-h') !== hh) { hEl.innerHTML = hh; hEl.setAttribute('data-h', hh); }
    hEl.classList.toggle('hidden', sg.header === false);
    const lists = sg.playlists || [];
    const side = lists.filter((x) => x.id === sg.sidePlaylist)[0];
    const sideItems = side ? expandItems(side.items) : [];
    const third = sg.layout === 'portrait' ? lists.filter((x) => x.id === sg.thirdPlaylist)[0] : null;
    const thirdItems = third ? expandItems(third.items) : [];
    homeEl.classList.toggle('sp-noside', !sideItems.length);
    homeEl.classList.toggle('sp-nothird', !thirdItems.length);
    playItems(players.main, pl ? pl.items : [], { sound: !!sg.sound, fit: sg.fit }, t('noMedia'));
    if (sideItems.length) playItems(players.side, sideItems, { sound: false, fit: sg.sideFit }, '');
    else stopPlayback(players.side);
    if (thirdItems.length) playItems(players.third, thirdItems, { sound: false, fit: sg.sideFit }, '');
    else stopPlayback(players.third);
    noticeTick(true);
  }
  // ---- custom layouts: zones placed in percent of the screen, each a playlist or a widget
  const pc = (v) => Math.max(0, Math.min(100, Number(v) || 0));
  const zid = (z) => 'zn-' + String(z.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
  function customLayout(sg) {
    const id = String(sg.layout || '').slice(7);
    const lay = (sg.layouts || []).filter((l) => l && l.id === id)[0] || null;
    if (!lay) return null;
    // a zone may hold a different playlist / link / text for this screen, else for its group
    const me = String(cfg.room || ''), grp = String((state && state.floor) || '');
    let any = false;
    const zones = (lay.zones || []).map((z) => {
      const per = z.per || {}, o = per[me] || (grp && per[grp]);
      if (!o) return z;
      any = true;
      const c = {};
      for (const k in z) c[k] = z[k];
      ['playlist', 'url', 'text'].forEach((k) => { if (o[k]) c[k] = o[k]; });
      return c;
    });
    if (!any) return lay;
    const l2 = {};
    for (const k in lay) l2[k] = lay[k];
    l2.zones = zones;
    return l2;
  }
  // what decides the zones' boxes: a change here builds the screen again
  const customKey = (lay) => JSON.stringify([lay.id, lay.bg, lay.orient, (lay.zones || []).map((z) => [z.id, z.kind, z.x, z.y, z.w, z.h, z.z, z.url])]);
  function customHtml(lay) {
    const zs = (lay.zones || []).slice().sort((a, b) => (Number(a.z) || 0) - (Number(b.z) || 0));
    return `<div id="zn-root" class="zn-root" style="background:${hexOk(lay.bg, '#000000')}">` + zs.map((z) => {
      const st = `left:${pc(z.x)}%;top:${pc(z.y)}%;width:${pc(z.w)}%;height:${pc(z.h)}%;z-index:${(Number(z.z) || 0) + 1}`;
      if (z.kind === 'playlist') return `<div class="zn" style="${st}"><div class="zn-stage" id="${zid(z)}"></div><div class="zn-cap" id="${zid(z)}-cap"></div></div>`;
      if (z.kind === 'web') return `<div class="zn" style="${st}"><iframe class="zn-web" frameborder="0" scrolling="no" allow="autoplay; encrypted-media" src="${esc(webSrc(z.url))}"></iframe></div>`;
      return `<div class="zn zn-w" id="${zid(z)}" style="${st}"></div>`;
    }).join('') + '</div>';
  }
  function renderCustom(sg, lay, pl) {
    const lists = sg.playlists || [];
    (lay.zones || []).forEach((z) => {
      if (z.kind !== 'playlist') return;
      const id = zid(z);
      const p = zonePlayers[id] || (zonePlayers[id] = mkPlayer(id, id + '-cap', ''));
      // 'auto' (or nothing chosen) = the playlist the schedule picks for this screen
      const list = z.playlist === 'own' ? { items: z.items || [] } : !z.playlist || z.playlist === 'auto' ? pl : lists.filter((x) => x.id === z.playlist)[0];
      playItems(p, list ? list.items : [], { sound: !!z.sound, fit: z.fit || sg.fit, align: z.align || '' }, '');
    });
    widgetTick();
  }
  // 'YYYY-MM-DDTHH:MM' typed in the admin is Bangladesh time, whatever the TV's own time zone
  function localTime(v) {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(v || ''));
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) - BD_MS : NaN;
  }
  const UNITS = { bn: ['দিন', 'ঘণ্টা', 'মিনিট', 'সেকেন্ড'], en: ['days', 'hrs', 'min', 'sec'] };
  /** Prayer times in minutes after midnight (Bangladesh time) for that day: Fajr 18°, Isha 18°, Asr shadow ×2 (Hanafi). */
  function prayerTimes(ts, lat, lon) {
    const d = bdDate(ts), rad = Math.PI / 180;
    const jd = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000 + 2440587.5 - lon / 360;
    const n = jd - 2451545.0, g = (357.529 + 0.98560028 * n) * rad, q = 280.459 + 0.98564736 * n;
    const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad, e = (23.439 - 0.00000036 * n) * rad;
    const dec = Math.asin(Math.sin(e) * Math.sin(L));
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / rad / 15;
    const eqt = q / 15 - ((ra % 24) + 24) % 24, eq = ((eqt + 12) % 24 + 24) % 24 - 12;
    const noon = 12 + 6 - lon / 15 - eq, phi = lat * rad;
    const hourAngle = (alt) => Math.acos((Math.sin(alt * rad) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec))) / rad / 15;
    const asrAlt = Math.atan(1 / (2 + Math.tan(Math.abs(phi - dec)))) / rad;
    const h = (x) => Math.round(x * 60);
    return { fajr: h(noon - hourAngle(-18)), sunrise: h(noon - hourAngle(-0.833)), dhuhr: h(noon) + 1, asr: h(noon + hourAngle(asrAlt)),
      maghrib: h(noon + hourAngle(-0.833)) + 1, isha: h(noon + hourAngle(-18)) };
  }
  const PRAYERS = [['fajr', 'ফজর', 'Fajr', 'af'], ['dhuhr', 'যোহর', 'Dhuhr', 'ad'], ['asr', 'আসর', 'Asr', 'aa'], ['maghrib', 'মাগরিব', 'Maghrib', 'am'], ['isha', 'এশা', 'Isha', 'ai']];
  const hhmm = (m) => { const h = Math.floor(m / 60) % 24, mm = m % 60; return num(String(((h + 11) % 12) + 1) + ':' + String(mm).padStart(2, '0')); };
  let qSeen = '';
  function chime() {
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      const c = chime.c || (chime.c = new C());
      if (c.resume) c.resume();
      [[880, 0], [660, 0.32]].forEach(([f, at]) => {
        const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; o.connect(g); g.connect(c.destination);
        const t0 = c.currentTime + at; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.4, t0 + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
        o.start(t0); o.stop(t0 + 0.65);
      });
    } catch (e) { /* no sound on this TV */ }
  }
  function widgetHtml(z) {
    const box = (cls, inner) => `<div class="zw ${cls}" style="color:${hexOk(z.color, '#ffffff')};${z.bg ? 'background:' + hexOk(z.bg, '#000000') + ';' : ''}">${inner}</div>`;
    if (z.kind === 'prayer') {
      const pl = weatherPlace() || { lat: 23.8103, lon: 90.4125 };
      const tm = prayerTimes(now(), pl.lat, pl.lon), d = bdDate(now()), cur = d.getHours() * 60 + d.getMinutes();
      const rows = PRAYERS.map(([k, bn, en, a]) => [k, k === 'dhuhr' && d.getDay() === 5 ? (LG() === 'bn' ? 'জুমা' : 'Jumuah') : LG() === 'bn' ? bn : en, tm[k] + (Number(z[a]) || 0)]);
      const nx = rows.filter((r) => r[2] > cur)[0] || null;
      let left = '';
      if (nx) { const m = nx[2] - cur; left = LG() === 'bn' ? `${nx[1]} ${m >= 60 ? num(Math.floor(m / 60)) + ' ঘণ্টা ' : ''}${num(m % 60)} মিনিট পর` : `${nx[1]} in ${m >= 60 ? Math.floor(m / 60) + ' h ' : ''}${m % 60} min`; }
      return box('zw-prayer', `<div class="pr-h">${LG() === 'bn' ? 'নামাজের সময়' : 'Prayer times'}</div>`
        + rows.map((r) => `<div class="pr-r ${nx && nx[0] === r[0] ? 'pr-next' : ''}"><span>${esc(r[1])}</span><b>${hhmm(r[2])}</b></div>`).join('')
        + (left ? `<div class="pr-left">${esc(left)}</div>` : ''));
    }
    if (z.kind === 'queue') {
      const q = (state && state.queue) || { counters: [] }, cs = q.counters || [];
      const pick = z.counter ? cs.filter((c) => c.id === z.counter) : cs;
      const call = q.call && (!z.counter || q.call.counter === z.counter) ? q.call : null;
      const main = call ? cs.filter((c) => c.id === call.counter)[0] : pick[0];
      const tok = (c) => (c && c.now ? (q.prefix || '') + num(c.now) : '—');
      const others = z.counter ? [] : cs.filter((c) => c !== main);
      return box('zw-queue', `<div class="qu-h">${LG() === 'bn' ? 'টোকেন নম্বর' : 'Token'}</div><div class="qu-n">${esc(tok(main))}</div>`
        + `<div class="qu-c">${main ? '➜ ' + esc(main.name) : ''}</div>`
        + (others.length ? `<div class="qu-o">${others.map((c) => `<span><i>${esc(c.name)}</i><b>${esc(tok(c))}</b></span>`).join('')}</div>` : ''));
    }
    if (z.kind === 'clock') return box('zw-clock', `<b>${fmtTime(now())}</b>${z.date !== false ? `<span>${esc(fmtDate(now()))}</span>` : ''}`);
    if (z.kind === 'weather') {
      const place = weatherPlace();
      const fresh = weather && place && Math.abs(weather.lat - place.lat) < 0.01 && Math.abs(weather.lon - place.lon) < 0.01 && Date.now() - weather.at < 3 * 3600 * 1000;
      return box('zw-weather', fresh ? `<b>${weatherIcon(weather.code)} ${num(Math.round(weather.temp))}°C</b><span>${esc(tr(place.city))}</span>` : '<b>—</b>');
    }
    if (z.kind === 'countdown') {
      const left = Math.floor((localTime(z.until) - now()) / 1000);
      if (!(left > 0)) return box('zw-cd', `<div class="t">${esc(z.done || z.text || '')}</div>`);
      const u = UNITS[LG()] || UNITS.en, v = [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];
      return box('zw-cd', `${z.text ? `<div class="t">${esc(z.text)}</div>` : ''}<div class="us">${v.map((n, i) => `<div class="u"><b>${num(String(n).padStart(2, '0'))}</b><i>${u[i]}</i></div>`).join('')}</div>`);
    }
    if (z.kind === 'qr') return box('zw-qr', `<div class="zw-qrbox">${qrSvg(z.url || '')}</div>${z.text ? `<div class="zw-qrcap">${esc(z.text)}</div>` : ''}`);
    if (z.kind === 'text') {
      const txt = String(z.text || '');
      const look = `${fontCss(z.font)}${z.weight === '400' ? 'font-weight:400;' : ''}${z.italic ? 'font-style:italic;' : ''}${z.shadow ? 'text-shadow:0 3px 12px rgba(0,0,0,.6);' : ''}`;
      const k = (SPEED[z.speed] || SPEED.normal) / SPEED.normal;
      return box('zw-text zw-' + (z.scroll ? 'scroll' : 'still') + (z.scroll && z.dir === 'ltr' ? ' zw-ltr' : '') + ' zw-al-' + (['left', 'right'].indexOf(z.align) >= 0 ? z.align : 'center'),
        z.scroll ? `<span style="${look}animation-duration:${Math.max(5, Math.round(txt.length / 4 / k))}s">${esc(txt.replace(/\n/g, '   ·   '))}</span>` : `<span style="${look}">${esc(txt)}</span>`);
    }
    return '';
  }
  const FONT = { clock: [0.42, 0.17], weather: [0.34, 0.13], countdown: [0.26, 0.075], qr: [0.12, 0.1], text: [0.34, 1], prayer: [0.085, 0.085], queue: [0.13, 0.11] };
  function widgetTick() {
    if (!document.getElementById('zn-root')) return;
    const lay = customLayout(sgEff());
    if (!lay) return;
    (lay.zones || []).forEach((z) => {
      if (z.kind === 'playlist' || z.kind === 'web') return;
      if (z.kind === 'queue') { // a newly called number: a chime (not on the first draw)
        const c = state && state.queue && state.queue.call, k = c ? c.counter + ':' + c.number + ':' + c.at : '';
        if (k && qSeen && k !== qSeen) chime();
        qSeen = k || qSeen || '-';
      }
      const el = document.getElementById(zid(z));
      if (!el) return;
      const html = widgetHtml(z);
      if (el.getAttribute('data-h') !== html) { el.innerHTML = html; el.setAttribute('data-h', html); }
      // text grows with the zone: a share of its height, held back by its width
      const h = el.clientHeight, w = el.clientWidth, f = FONT[z.kind] || [0.3, 0.12];
      const still = z.kind === 'text' && !z.scroll ? Math.max(1, String(z.text || '').split('\n').length) : 1;
      // a size typed in pixels means pixels on a Full HD screen (1920×1080, or 1080×1920 standing): scaled to this one
      const root = document.getElementById('zn-root'), design = lay.orient === 'portrait' ? 1920 : 1080;
      const size = Number(z.px) > 0 ? Math.max(1, Number(z.px) * ((root && root.clientHeight) || design) / design)
        : Math.max(8, Math.min(h * f[0] / (still > 1 ? still * 0.85 : 1), w * f[1])) * (Number(z.scale) || 1);
      el.style.fontSize = Math.round(size) + 'px';
      // token / prayer boxes hold several lines: shrink until they fit (more counters = smaller text)
      if (z.kind === 'queue' || z.kind === 'prayer') {
        const inner = el.firstElementChild, tall = () => { let t = 0; for (let i = 0; inner && i < inner.children.length; i++) t += inner.children[i].offsetHeight; return t; };
        let fs = size;
        for (let i = 0; i < 14 && inner && tall() > h * 0.9 && fs > 8; i++) { fs *= 0.9; el.style.fontSize = Math.round(fs) + 'px'; }
      }
      const q = el.querySelector('.zw-qrbox');
      if (q) { const s2 = Math.round(Math.min(h * (z.text ? 0.72 : 0.9), w * 0.9)); q.style.width = s2 + 'px'; q.style.height = s2 + 'px'; }
    });
  }

  let noticeIdx = -1;
  function noticeTick(force) {
    const box = $('#sp-notice');
    if (!box) return;
    const lines = noticeLines();
    box.classList.toggle('hidden', !lines.length);
    if (!lines.length) return;
    const sg = SG(), mode = sg.noticeMode === 'rtl' || sg.noticeMode === 'ltr' ? sg.noticeMode : '';
    const tEl0 = $('#sp-notice-t');
    if (mode) {
      const text = lines.join('      ·      ');
      const fs = parseFloat(getComputedStyle(tEl0).fontSize) || 30, w = box.clientWidth || window.innerWidth;
      const pxs = (SPEED[sg.noticeSpeed] || SPEED.normal) * (window.innerWidth / 1920);
      const sec = Math.max(4, Math.round((text.length * fs * 0.55 + w) / pxs));
      const key = mode + '|' + sec + '|' + text;
      if (tEl0.getAttribute('data-k') === key) return;
      tEl0.setAttribute('data-k', key);
      box.classList.add('sp-mq');
      tEl0.textContent = text;
      tEl0.className = 'mq' + (mode === 'ltr' ? ' ltr' : '');
      tEl0.style.animationDuration = sec + 's';
      tEl0.style.webkitAnimationDuration = sec + 's';
      noticeIdx = -1;
      return;
    }
    if (tEl0.getAttribute('data-k')) { tEl0.removeAttribute('data-k'); tEl0.style.animationDuration = ''; tEl0.style.webkitAnimationDuration = ''; box.classList.remove('sp-mq'); tEl0.textContent = ''; }
    const i = Math.floor(Date.now() / 8000) % lines.length;
    if (i === noticeIdx && !force) return;
    noticeIdx = i;
    const tEl = $('#sp-notice-t');
    if (tEl.textContent !== lines[i]) { tEl.textContent = lines[i]; tEl.className = ''; void tEl.offsetWidth; tEl.className = 'in'; }
  }

  // Screen number: always in a corner (signage setting "showNumber"), or big for 15 s when the admin asks (identify).
  let identifyUntil = 0;
  function screenLabel() {
    if (!document.body) return;
    let el = document.getElementById('scrnum');
    if (!el) { el = document.createElement('div'); el.id = 'scrnum'; document.body.appendChild(el); }
    const word = KIND() === 'hotel' ? 'ROOM' : 'SCREEN';
    const room = esc(String(cfg.room || '—'));
    const big = Date.now() < identifyUntil;
    const small = !big && KIND() !== 'hotel' && !!SG().showNumber;
    const html = big ? `<b>${word} ${room}</b>${state && state.floor ? `<span>${esc(String(state.floor))}</span>` : ''}` : small ? `${word} ${room}` : '';
    const cls = big ? 'big' : small ? 'small' : '';
    if (el.className !== cls) el.className = cls;
    if (el.innerHTML !== html) el.innerHTML = html;
  }

  function renderPlayerHome() {
    const kind = KIND();
    screenLabel();
    mediaSync();
    if (!powerOn) { stopPlayback(); return; }
    if (gateTick()) { stopPlayback(); return; } // first fill: "Loading content…", nothing streams meanwhile
    const c = (state && state.content) || {};
    const sg = kind === 'signage' ? sgEff() : (c.signage || {});
    const lay = kind === 'signage' && String(sg.layout || '').indexOf('custom:') === 0 ? customLayout(sg) : null;
    const portrait = !lay && kind === 'signage' && sg.layout === 'portrait';
    const split = !lay && kind === 'signage' && (sg.layout === 'split' || portrait);
    // upright screens: the picture is turned (full-screen, portrait and upright custom layouts)
    const turnable = lay ? lay.orient === 'portrait' : !split || portrait;
    const rot = kind === 'signage' && turnable && (sg.rotate === '90' || sg.rotate === '270') ? sg.rotate : '';
    if (document.documentElement.getAttribute('data-rot') !== rot) { document.documentElement.setAttribute('data-rot', rot); homeKind = ''; }
    // one unit = 1 % of the screen's short side, for the portrait layout's sizes (vh/vw follow the TV, not the turned picture)
    document.documentElement.style.setProperty('--pu', (Math.min(window.innerWidth, window.innerHeight) / 100).toFixed(2) + 'px');
    const want = kind + (lay ? ':custom:' + customKey(lay) : portrait ? ':portrait' : split ? ':split' : '');
    if (homeKind !== want || !(lay ? $('#zn-root') : $('#pl-stage'))) {
      stopPlayback();
      Object.keys(zonePlayers).forEach((k) => { delete zonePlayers[k]; });
      homeKind = want;
      homeEl.className = 'pl-home pl-' + kind + (split ? ' pl-split' : '') + (portrait ? ' pl-portrait' : '') + (lay ? ' pl-custom' : '');
      homeEl.innerHTML = lay ? customHtml(lay) : portrait ? PORTRAIT_HTML : split ? SPLIT_HTML : '<div id="pl-stage"></div><div id="pl-cap"></div><div id="pl-over"></div>';
    }
    if (document.body) document.body.classList.toggle('sp-on', split);
    if (kind === 'signage') {
      const pl = signagePlaylist();
      if (lay) renderCustom(sg, lay, pl);
      else if (split) renderSplit(c, sg, pl);
      else {
        $('#pl-over').innerHTML = sg.clock === false ? '' : `<div class="pl-clock"><span class="wx" id="wx"></span><span id="clk-t"></span></div>`;
        playItems(players.main, pl ? pl.items : [], { sound: !!sg.sound, fit: sg.fit, align: sg.align || '' }, t('noMedia'));
      }
    } else {
      const over = $('#pl-over');
      const sr = c.showroom || {};
      const menuOpen = !!($('#sr-menu') && !$('#sr-menu').classList.contains('hidden'));
      over.innerHTML = showroomOverlay(c, sr) + srMenuHtml(menuOpen);
      playItems(players.main, sr.playlist || [], { sound: sr.sound !== false, fit: sr.fit }, t('noDemo'));
      if (menuOpen) { focused = null; ensureFocus('[data-act="srexplore"]'); }
    }
    tickClock();
  }

  function showroomOverlay(c, sr) {
    const m = (sr.screens || {})[String(cfg.room)] || {};
    const feats = String(m.features || '').split(/[,،\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 5);
    const price = Number(m.price) || 0, offer = Number(m.offerPrice) || 0;
    const pct = price && offer && offer < price ? Math.round((1 - offer / price) * 100) : 0;
    const panel = m.model || price ? `<div class="sr-panel">
        <div class="sr-store">${esc(tr(c.hotelName) || '')}</div>
        ${m.model ? `<div class="sr-model">${esc(m.model)}</div>` : ''}
        ${m.size ? `<div class="sr-size">${esc(m.size)}</div>` : ''}
        ${feats.length ? `<div class="sr-feats">${feats.map((f) => `<span>${esc(f)}</span>`).join('')}</div>` : ''}
        ${price || offer ? `<div class="sr-prices">${pct ? `<div class="sr-old">${taka(price)}</div>` : ''}
          <div class="sr-price">${taka(offer && offer < price ? offer : price || offer)}</div>
          ${pct ? `<div class="sr-pct">${num(pct)}% ${t('srOff')}</div>` : ''}</div>` : ''}
        ${m.emi ? `<div class="sr-emi">${t('srEmi')}: ${esc(m.emi)}</div>` : ''}
        ${m.offer ? `<div class="sr-offer">${esc(m.offer)}</div>` : ''}
      </div>` : '';
    return panel + (sr.ticker ? `<div class="sr-ticker"><span>${esc(sr.ticker)}</span></div>` : '') + `<div class="sr-hint">🎮 ${t('srHint')}</div>`;
  }
  function srMenuHtml(open) {
    const canHome = !!(A && A.openTvHome && A.hasTvHome && A.hasTvHome());
    return `<div class="sr-menu ${open ? '' : 'hidden'}" id="sr-menu">
      ${canHome ? `<button class="btn primary f" data-act="srexplore">🏠 ${t('srExplore')}</button>` : ''}
      <button class="btn f" data-act="srlive">📺 ${t('liveTv')}</button>
      <button class="btn f" data-act="sryt">▶️ YouTube</button>
      <button class="btn f" data-act="srclose">↩ ${t('srBack')}</button></div>`;
  }
  let srMenuTimer = null;
  function showSrMenu() {
    const m = $('#sr-menu');
    if (!m) return;
    m.classList.remove('hidden');
    focused = null;
    ensureFocus('[data-act="srexplore"]');
    resetSrMenu();
  }
  function resetSrMenu() { clearTimeout(srMenuTimer); srMenuTimer = setTimeout(hideSrMenu, 25000); }
  function hideSrMenu() {
    clearTimeout(srMenuTimer);
    const m = $('#sr-menu');
    if (m) m.classList.add('hidden');
    focused = null;
  }
  const srMenuOpen = () => !!($('#sr-menu') && !$('#sr-menu').classList.contains('hidden'));

  // ---- Rangs Hotel TV: light "pearl" theme, menu down the left, guest panel on the right ----
  // Its own line icons (no emoji), so nothing looks like Atithi TV.
  const SV = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const RICON = {
    livetv: SV('<rect x="2" y="5" width="20" height="13" rx="2"/><path d="M8 2l4 3 4-3M8 21h8"/>'),
    youtube: SV('<circle cx="12" cy="12" r="10"/><path d="M10 8.5l5.5 3.5-5.5 3.5z" fill="currentColor"/>'),
    netflix: SV('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7.5 3v18M16.5 3v18M3 12h18M3 7.5h4.5M3 16.5h4.5M16.5 7.5H21M16.5 16.5H21"/>'),
    prime: SV('<rect x="2" y="6.5" width="13.5" height="11" rx="2"/><path d="M15.5 10.5L22 7v10l-6.5-3.5"/>'),
    cast: SV('<path d="M4 8V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M2 12a9 9 0 0 1 9 9M2 16a5 5 0 0 1 5 5"/><circle cx="2.5" cy="20.5" r=".6" fill="currentColor"/>'),
    roomservice: SV('<path d="M4 18a8 8 0 0 1 16 0z"/><path d="M12 10V8M10 8h4M2.5 21h19"/>'),
    requests: SV('<path d="M15 3l-5.5 9.5M7 12.5h7l1.5 3.5-2 5H5.5l-1.5-5z"/><path d="M8 16.5v4.5M11.5 16.5v4.5"/>'),
    bill: SV('<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h3.5"/>'),
    services: SV('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>'),
    nearby: SV('<path d="M12 22s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="10" r="2.6"/>'),
    lang: SV('<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20"/>'),
    settings: SV('<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>'),
    room: SV('<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L21 2M16 7l3 3M19 4l2 2"/>'),
    wifi: SV('<path d="M2 8.8a15 15 0 0 1 20 0M5 12.4a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r=".8" fill="currentColor"/>'),
    lock: SV('<rect x="4.5" y="11" width="15" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    checkout: SV('<circle cx="12" cy="12" r="10"/><path d="M12 6.5V12l3.5 2"/>')
  };
  const RGROUPS = [
    { k: 'rowWatch', ids: ['livetv', 'youtube', 'netflix', 'prime', 'cast'] },
    { k: 'rowStay', ids: ['roomservice', 'requests', 'bill', 'services', 'nearby', 'lang', 'settings'] }
  ];
  function rangsHome(c, g, active, checkout) {
    const on = homeTiles().map((x) => x.id);
    const item = (x) => `<button class="r-item f" data-tile="${x.id}">
      <span class="r-ic">${RICON[x.id] || ''}</span><span class="r-lb">${esc(x.label || t(x.k))}</span>
      ${x.id === 'roomservice' && active ? `<span class="badge">${num(active)}</span>` : x.id === 'requests' && openRq() ? `<span class="badge">${num(openRq())}</span>` : '<span class="r-go">›</span>'}</button>`;
    const fact = (ic, k, v) => `<div class="r-fact"><span class="r-fic">${RICON[ic]}</span><div><div class="k">${k}</div><div class="v">${esc(v)}</div></div></div>`;
    const wifi = c.wifi && c.wifi.ssid;
    if (g && g.checkoutAt) {
      checkout = dayMonth(new Date(g.checkoutAt).getTime(), true) + ', ' + fmtTime(g.checkoutAt);
    }
    return `
      <div class="r-top">
        <div class="r-brand"><img class="r-logo" src="rangs-logo.png" alt="RANGS"><span class="r-sub">HOTEL MODE TV</span>
          ${c.logo ? `<img src="${esc(abs(c.logo))}" alt="">` : ''}<span class="r-hotel">${esc(tr(c.hotelName) || 'Hotel')}</span></div>
        <div class="r-clock"><span class="wx" id="wx"></span><span class="time" id="clk-t"></span><span class="date" id="clk-d"></span></div>
      </div>
      <div class="r-body">
        <nav class="r-menu">
          ${RGROUPS.map((grp) => {
            const items = grp.ids.filter((id) => on.includes(id)).map((id) => TILES.filter((x) => x.id === id)[0]);
            return items.length ? `<div class="r-grp">${t(grp.k)}</div>${items.map(item).join('')}` : '';
          }).join('')}
        </nav>
        <section class="r-main">
          <div class="r-hero">
            <div class="hello">${esc(t('welcome'))}</div>
            <h1>${esc(g ? g.name : t('guestDefault'))}</h1>
            <p>${esc(tr(c.welcome))}</p>
          </div>
          <div class="r-facts">
            ${fact('room', t('room'), num(cfg.room || '—')).replace('class="r-fact"', 'class="r-fact r-room"')}
            ${wifi ? fact('wifi', t('wifi'), c.wifi.ssid) + fact('lock', t('password'), c.wifi.password || '—') : ''}
            ${fact('checkout', t('checkout'), checkout).replace('class="r-fact"', 'class="r-fact r-co"')}
          </div>
          <div class="r-lower">
            ${qrCards()}
            ${promoList().length && promoCfg().home !== false ? '<div class="promo" id="promo"></div>' : `<div class="r-help">
              <div class="r-help-ic">${RICON.settings}</div>
              <div><div class="t">${t('rHelpT')}</div><p>${t('rHelp')}</p>
              ${c.receptionPhone && c.receptionPhone !== '0' ? `<div class="r-call">${t('rCall')}: <b>${esc(num(c.receptionPhone))}</b></div>` : ''}</div></div>`}
          </div>
        </section>
      </div>
      ${cfg.standalone && cfg.adminUrl ? `<div class="adminlink">অ্যাডমিন প্যানেল · Admin: <b>${esc(cfg.adminUrl)}</b></div>` : ''}`;
  }

  function tickClock() {
    const tEl = $('#clk-t'), dEl = $('#clk-d');
    if (tEl) tEl.textContent = fmtTime(now());
    if (dEl) dEl.textContent = fmtDate(now());
    const pEl = $('#clk-p');
    if (pEl) pEl.textContent = dayPart(now());
    renderWeather();
  }

  // ---------------------------------------------------------------- weather (Open-Meteo, free, no key)
  const DEFAULT_WEATHER = { city: { bn: 'ঢাকা', en: 'Dhaka' }, lat: 23.8103, lon: 90.4125 };
  let weather = store.get('weather', null); // { temp, code, at, lat, lon }
  function weatherPlace() {
    const w = (state && state.content && state.content.weather) || DEFAULT_WEATHER;
    const lat = Number(w.lat), lon = Number(w.lon);
    return Number.isFinite(lat) && Number.isFinite(lon) && (lat || lon) ? { ...w, lat, lon } : null;
  }
  function weatherIcon(code) {
    if (code === 0) return '☀️';
    if (code <= 2) return '🌤️';
    if (code === 3) return '☁️';
    if (code === 45 || code === 48) return '🌫️';
    if (code >= 95) return '⛈️';
    if (code >= 80) return '🌦️';
    if (code >= 71 && code <= 77) return '❄️';
    if (code >= 51) return '🌧️';
    return '🌡️';
  }
  function renderWeather() {
    const el = $('#wx');
    if (!el) return;
    const place = weatherPlace();
    const fresh = weather && place && Math.abs(weather.lat - place.lat) < 0.01 && Math.abs(weather.lon - place.lon) < 0.01
      && Date.now() - weather.at < 3 * 3600 * 1000;
    el.textContent = fresh ? `${weatherIcon(weather.code)} ${num(Math.round(weather.temp))}°C` : '';
    el.title = place ? tr(place.city) : '';
  }
  async function loadWeather() {
    const place = weatherPlace();
    if (!place) { renderWeather(); return; }
    try {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&current=temperature_2m,weather_code&timezone=auto`;
      const r = await fetch(u, { cache: 'no-store' });
      if (!r.ok) throw new Error(r.status);
      const d = await r.json();
      if (d.current && typeof d.current.temperature_2m === 'number') {
        weather = { temp: d.current.temperature_2m, code: d.current.weather_code, at: Date.now(), lat: place.lat, lon: place.lon };
        store.set('weather', weather);
      }
    } catch (e) { /* no internet: keep the last reading for up to 3 hours */ }
    renderWeather();
  }

  // ---------------------------------------------------------------- views
  function openView(name, render) {
    viewName = name;
    viewRender = render;
    viewEl.classList.remove('hidden');
    if (focused) focused.classList.remove('focus'); // the home tile behind the view
    focused = null;
    render();
    ensureFocus();
  }
  function rerenderView(keepSel) {
    if (!viewRender) return;
    const sel = keepSel || (focused && focused.dataset.key ? `[data-key="${focused.dataset.key}"]` : null);
    viewRender();
    focused = null;
    ensureFocus(sel);
  }
  function closeView() {
    viewEl.classList.add('hidden');
    viewEl.innerHTML = '';
    viewName = null; viewRender = null;
    clearTimeout(pinIdle);
    focused = null;
    ensureFocus('[data-tile="livetv"]');
  }
  const head = (title) => `<div class="view-head"><h2>${esc(title)}</h2><div class="hint">${esc(t('back'))}</div></div>`;

  function launch(pkg) {
    if (A && A.launchApp(pkg)) return;
    toast(t('noApp'));
  }

  function openLiveTv() {
    const lt = (state && state.content && state.content.liveTv) || { mode: 'tuner' };
    if (lt.mode === 'iptv') {
      openView('livetv', () => {
        const ch = lt.channels || [];
        viewEl.innerHTML = head(t('liveTv')) + `<div class="view-body"><div class="scroll"><div class="cards">
          ${ch.length ? ch.map((c, i) => `<button class="card f in-card" data-key="ch${i}" data-act="play" data-i="${i}">
            ${inputIc('iptv', '📡')}<span><div class="t">${num(i + 1)}. ${esc(c.name)}</div></span></button>`).join('')
            : `<div class="empty">${t('noChannels')}</div>`}</div></div></div>`;
      });
      return;
    }
    if (lt.mode === 'direct') {
      if (A && A.openLiveTv(lt.package || '')) return;
      toast(t('noApp'));
      return;
    }
    openInputs(lt);
  }

  // ---- input picker: HDMI boxes, the TV tuner, AV … (whatever the TV reports) ----
  const INPUT_ICON = { hdmi: '🔌', tuner: '📡', av: '🎛', component: '🎛', pc: '🖥', other: '📺' };
  // "● on" is shown for HDMI only: HDMI detects a powered device; boards report AV as connected even when nothing is plugged in.
  // Rangs: drawn icons in coloured tiles (Atithi keeps its emoji).
  const jacks = (a, b, c) => [[4.4, a], [12, b], [19.6, c]].map(([x, col]) =>
    `<circle cx="${x}" cy="12" r="3.9" fill="${col}" stroke="none"/><circle cx="${x}" cy="12" r="1.5" fill="#1b2130" stroke="none"/>`).join('');
  const INPUT_SVG = {
    hdmi: SV('<path d="M2.5 8.5h19v4.2l-2.3 2.8H4.8l-2.3-2.8z"/><path d="M6.5 11.8h11"/><path d="M8 15.5v3M16 15.5v3"/>'),
    tuner: SV('<circle cx="12" cy="9.5" r="1.8"/><path d="M12 11.3V21M8.5 21h7M8.2 13.3a5.4 5.4 0 0 1 0-7.6M15.8 5.7a5.4 5.4 0 0 1 0 7.6M5.4 16.1a9.4 9.4 0 0 1 0-13.2M18.6 2.9a9.4 9.4 0 0 1 0 13.2"/>'),
    av: SV(jacks('#ffd23f', '#ffffff', '#ff5a52')),
    component: SV(jacks('#4cd07d', '#4a9bff', '#ff5a52')),
    pc: SV('<rect x="2.5" y="3.5" width="19" height="12.5" rx="2"/><path d="M8 20.5h8M12 16v4.5"/>'),
    other: RICON.livetv,
    menu: SV('<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>'),
    iptv: SV('<rect x="2" y="5" width="20" height="13" rx="2"/><path d="M10 9l5 2.5-5 2.5z" fill="currentColor"/><path d="M8 21h8"/>')
  };
  const inputIc = (type, emoji) => (BRAND === 'rangs'
    ? `<span class="ic in-ic in-${type}">${INPUT_SVG[type] || INPUT_SVG.other}</span>`
    : `<span class="ic">${emoji}</span>`);
  function tvInputs() {
    if (!A || !A.getTvInputs) return [];
    try { return JSON.parse(A.getTvInputs()) || []; } catch (e) { return []; }
  }
  function openInputs(lt) {
    openView('inputs', () => {
      const list = tvInputs();
      const hasTuner = list.some((i) => i.type === 'tuner');
      const cards = [];
      if (!hasTuner) cards.push(`<button class="card f in-card" data-key="in-tuner" data-act="tuner">
        ${inputIc('tuner', '📡')}<span><div class="t">${t('tvChannels')}</div><div class="s">TV / ATV / DTV</div></span></button>`);
      list.forEach((inp, i) => cards.push(`<button class="card f in-card" data-key="in${i}" data-act="input" data-id="${esc(inp.id)}">
        ${inputIc(INPUT_ICON[inp.type] ? inp.type : 'other', INPUT_ICON[inp.type] || '📺')}<span><div class="t">${esc(inp.label)}</div>
        <div class="s">${inp.type === 'hdmi' ? 'HDMI' : inp.type === 'tuner' ? 'TV' : esc(inp.type.toUpperCase())}${inp.type === 'hdmi' && inp.state === 0 ? ` · <span class="in-on">● ${t('inputOn')}</span>` : ''}</div></span></button>`));
      cards.push(`<button class="card f in-card" data-key="in-menu" data-act="inputmenu">
        ${inputIc('menu', '☰')}<span><div class="t">${t(list.length ? 'sourceMenu' : 'moreInputs')}</div><div class="s">${t('sourceMenu')}</div></span></button>`);
      viewEl.innerHTML = head(t('chooseInput')) + `<div class="view-body"><div class="scroll">
        <div class="empty" style="padding-top:0">${t(list.length ? 'inputHint' : (A && !A.getTvInputs) ? 'oldApp' : 'noInputs')}</div>
        <div class="cards">${cards.join('')}</div></div></div>`;
    });
  }

  function playChannel(i) {
    const ch = state.content.liveTv.channels[i];
    const v = $('#player');
    v.src = ch.url;
    v.classList.remove('hidden');
    v.play().catch(() => toast(t('noApp')));
    playing = true;
  }
  let playing = false;
  function stopPlayer() {
    const v = $('#player');
    v.pause(); v.removeAttribute('src'); v.load();
    v.classList.add('hidden');
    playing = false;
  }

  function openServices() {
    openView('services', () => {
      const c = state && state.content || {};
      viewEl.innerHTML = head(t('services')) + `<div class="view-body"><div class="scroll"><div class="cards">
        ${(c.services || []).map((s, i) => `<div class="card f" data-key="s${i}" tabindex="-1">
          <span class="ic">${esc(s.icon || '•')}</span>
          <span><div class="t">${esc(tr(s.name))}</div><div class="s">${esc(tr(s.note))}</div></span>
          <span class="big">${esc(num(s.hours || ''))}</span></div>`).join('')}
        <div class="card f" data-key="rec" tabindex="-1"><span class="ic">☎</span><span><div class="t">${t('reception')}</div></span>
          <span class="big">${esc(num(c.receptionPhone || ''))}</span></div>
      </div></div></div>`;
    });
  }

  // ---------------------------------------------------------------- housekeeping requests
  // Line icons for each request (no emoji: old TV browsers draw them badly).
  const RQIC = {
    clean: SV('<path d="M15 3l-5.5 9.5M7 12.5h7l1.5 3.5-2 5H5.5l-1.5-5z"/><path d="M8 16.5v4.5M11.5 16.5v4.5"/>'),
    towel: SV('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M5 8h14M9 13h6M9 16.5h6"/>'),
    soap: SV('<rect x="6" y="9" width="12" height="12" rx="3"/><path d="M10 9V6h4v3M12 6V3.5M14 3.5h-4"/>'),
    water: SV('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>'),
    repair: SV('<path d="M14.7 6.3a4 4 0 0 0-5.3 5.3L3.5 17.5a2.1 2.1 0 0 0 3 3l5.9-5.9a4 4 0 0 0 5.3-5.3l-2.6 2.6-2.4-.6-.6-2.4z"/>'),
    alarm: SV('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M4 4l3 2.5M20 4l-3 2.5"/>'),
    bag: SV('<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4.5h6V7M9 11v5M15 11v5"/>'),
    dnd: SV('<circle cx="12" cy="12" r="9"/><path d="M7 12h10"/>'),
    bell: SV('<path d="M4 18a8 8 0 0 1 16 0z"/><path d="M12 10V8M10 8h4M2.5 21h19"/>')
  };
  const rqState = () => (state && state.service) || { on: false, items: [], requests: [] };
  const openRq = () => (rqState().requests || []).filter((q) => q.status === 'new' || q.status === 'taken').length;
  const WAKE_TIMES = ['05:00', '05:30', '06:00', '06:30', '07:00', '07:30', '08:00', '08:30', '09:00', '09:30', '10:00'];
  const clock12 = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return num(((h + 11) % 12) + 1) + ':' + num(String(m).padStart(2, '0')) + (lang === 'bn' ? (h < 12 ? ' am' : ' pm') : h < 12 ? ' am' : ' pm'); };
  let rqPick = null; // { item, step: 'opt'|'qty'|'time'|'cancel', detail, id }
  let rqBusy = false;
  function openRequests() {
    rqPick = null;
    openView('requests', () => {
      const sv = rqState();
      const pick = rqPick;
      const f = pick ? '' : ' f'; // while a question is open only its answers can be focused
      const tile = (it) => `<button class="rq${f}${it.dnd && sv.dnd ? ' on' : ''}" data-act="rq" data-id="${esc(it.id)}" data-key="rq-${esc(it.id)}">
          <span class="rq-ic">${RQIC[it.icon] || RQIC.bell}</span><span class="rq-lb">${esc(tr(it.label))}</span>
          ${it.dnd ? `<span class="rq-s">${sv.dnd ? t('dndOn') : ''}</span>` : it.options && it.options.length && it.id === 'repair' ? `<span class="rq-s">${esc(it.options.slice(0, 4).map(tr).join(' · '))}</span>` : ''}</button>`;
      const reqLine = (q) => {
        const by = q.status === 'taken' && q.by ? ' · ' + t('rqBy', { n: q.by }) : '';
        const what = (q.detail && q.type !== 'wakeup' ? tr(q.detail) + (q.qty > 1 ? ' × ' + num(q.qty) : '') : tr(q.label) + (q.qty > 1 ? ' × ' + num(q.qty) : ''))
          + (q.type === 'wakeup' && q.detail ? ' · ' + clock12(tr(q.detail)) : '');
        return `<div class="rq-line${q.status === 'new' && !pick ? ' f' : ''}" ${q.status === 'new' ? `data-act="rqx" data-id="${q.id}" data-key="rqx-${q.id}"` : ''} tabindex="-1">
          <span class="rq-lic">${RQIC[q.icon] || RQIC.bell}</span>
          <div><b>${esc(what)}</b><div class="s"><span class="status st-${q.status === 'taken' ? 'preparing' : q.status === 'done' ? 'delivered' : q.status}">${t('rq_' + q.status)}</span>
          ${esc(by)} · ${esc(fmtTime(q.status === 'done' && q.doneAt ? q.doneAt : q.at))}</div></div></div>`;
      };
      let ask = '';
      if (pick) {
        const it = pick.item;
        const btn = (val, label, key) => `<button class="btn f" data-act="rqp" data-v="${esc(val)}" data-key="rqp-${esc(key)}">${esc(label)}</button>`;
        const body = pick.step === 'opt' ? it.options.map((o, i) => btn(o.bn, tr(o), 'o' + i)).join('')
          : pick.step === 'qty' ? Array.from({ length: it.qty }, (_, i) => btn(String(i + 1), num(i + 1), 'q' + i)).join('')
          : pick.step === 'time' ? WAKE_TIMES.map((tm) => btn(tm, clock12(tm), tm)).join('')
          : btn('yes', t('rqYesCancel'), 'yes') + btn('no', t('rqNo'), 'no');
        ask = `<div class="rq-ask"><div class="rq-ask-in"><div class="rq-ask-ic">${RQIC[pick.step === 'cancel' ? 'bell' : it.icon] || RQIC.bell}</div>
          <h3>${esc(pick.step === 'cancel' ? t('rqCancelQ') : tr(it.label))}</h3>
          <p>${esc(pick.step === 'opt' ? t('whichOne') : pick.step === 'qty' ? (pick.detail ? pick.detailLabel + ' — ' : '') + t('howMany') : pick.step === 'time' ? t('wakeTime') : '')}</p>
          <div class="rq-ans">${body}</div></div></div>`;
      }
      viewEl.innerHTML = head(t('rqTitle')) + `<div class="view-body rq-body">
        <div class="scroll"><p class="rq-sub">${esc(t('rqSub'))} · ${esc(t('room'))} ${esc(num(cfg.room || ''))}</p>
          <div class="rq-grid">${(sv.items || []).map(tile).join('')}</div>
          <p class="rq-hint">${esc(t('rqHint'))}</p></div>
        <div class="side"><div class="box scroll" style="flex:1"><h3>${t('myRequests')}</h3>
          ${(sv.requests || []).length ? sv.requests.map(reqLine).join('') : `<div class="empty">${t('noRequests')}</div>`}</div></div>
      </div>${ask}`;
    });
  }
  async function rqPost(path, body) {
    const r = await fetch(apiBase() + '/api/tv/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ hotel: cfg.hotelCode || '', device: cfg.deviceId, room: cfg.room }, body)) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || t('rqFail'));
    return j;
  }
  /** Ask the server for the room again (the WebSocket usually pushes it first). */
  function rqRefresh() {
    fetch(apiBase() + '/api/tv/state?' + qs({ room: cfg.room, hotel: cfg.hotelCode || '', device: cfg.deviceId }), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null)).then((s) => { if (s) applyState(s); }).catch(() => {});
  }
  async function rqSend(it, detail, qty) {
    if (rqBusy) return;
    rqBusy = true;
    rqPick = null;
    rerenderView(`[data-key="rq-${it.id}"]`);
    try {
      await rqPost('service', { type: it.id, detail: detail || '', qty: qty || 1, clientId: cfg.deviceId + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) });
      toast(t('rqSent'), 5000);
      rqRefresh();
    } catch (e) { toast('⚠ ' + (e.message || t('rqFail')), 6000); } finally { rqBusy = false; }
  }
  function rqActivate(el) {
    const sv = rqState();
    const act = el.dataset.act;
    if (act === 'rq') {
      const it = (sv.items || []).filter((x) => x.id === el.dataset.id)[0];
      if (!it) return;
      if (it.dnd) {
        rqPost('dnd', { on: !sv.dnd }).then(() => { toast(sv.dnd ? t('dndUnset') : t('dndSet')); rqRefresh(); }).catch((e) => toast('⚠ ' + e.message, 6000));
        return;
      }
      if (it.wakeup) rqPick = { item: it, step: 'time' };
      else if (it.options && it.options.length) rqPick = { item: it, step: 'opt' };
      else if (it.qty) rqPick = { item: it, step: 'qty' };
      else return rqSend(it);
      rerenderView('.rq-ans .f');
    } else if (act === 'rqp') {
      const pick = rqPick;
      if (!pick) return;
      const v = el.dataset.v;
      if (pick.step === 'cancel') {
        rqPick = null;
        if (v === 'yes') rqPost('service/cancel', { id: pick.id }).then(() => { toast(t('rqCancelled')); rqRefresh(); }).catch((e) => toast('⚠ ' + e.message, 6000));
        rerenderView();
      } else if (pick.step === 'opt') {
        const o = pick.item.options.filter((x) => x.bn === v)[0];
        if (pick.item.qty) { rqPick = { item: pick.item, step: 'qty', detail: v, detailLabel: o ? tr(o) : v }; rerenderView('.rq-ans .f'); } else rqSend(pick.item, v, 1);
      } else if (pick.step === 'qty') rqSend(pick.item, pick.detail, Number(v));
      else if (pick.step === 'time') rqSend(pick.item, v, 1);
    } else if (act === 'rqx') {
      rqPick = { item: { icon: 'bell', label: '' }, step: 'cancel', id: Number(el.dataset.id) };
      rerenderView('[data-key="rqp-no"]');
    }
  }

  function openNearby() {
    openView('nearby', () => {
      const c = state && state.content || {};
      viewEl.innerHTML = head(t('nearby')) + `<div class="view-body"><div class="scroll"><div class="cards">
        ${(c.nearby || []).map((s, i) => `<div class="card f" data-key="n${i}" tabindex="-1">
          <span class="ic">${esc(s.icon || '📍')}</span>
          <span><div class="t">${esc(tr(s.name))}</div><div class="s">${esc(tr(s.note))}</div></span>
          <span class="big">${esc(num(s.distance || ''))}</span></div>`).join('')}
      </div></div></div>`;
    });
  }

  // ---------------------------------------------------------------- bill
  function openBill() {
    openView('bill', () => {
      const b = state && state.bill;
      const qr = state && state.menuUrl && ((state.content || {}).qr || {}).menu !== false ? qrSvg(abs(state.menuUrl)) : '';
      viewEl.innerHTML = head(t('myBill')) + `<div class="view-body"><div class="scroll"><div class="box bill">
        ${b && b.lines.length ? b.lines.map((l, i) => {
          // Room-service orders one by one: a heading with the bill number, date and time
          const prev = b.lines[i - 1];
          const head = l.kind === 'order' && (!prev || prev.orderId !== l.orderId)
            ? `<div class="bill-grp">${t(String(l.billNo || '').startsWith('#') ? 'orderL' : 'billNoL')} <b>${esc(l.billNo || '')}</b> · ${esc(dayMonth(l.at, true))}, ${fmtTime(l.at)}</div>` : '';
          return head + `<div class="line f${l.kind === 'order' ? ' it' : ''}" data-key="b${i}" tabindex="-1"><b>${esc(num(billDesc(l)))}</b>
          <span>${num(l.qty)} × ${taka(l.price)} = <b>${taka(l.amount)}</b></span></div>`;
        }).join('')
          : `<div class="empty">${t(state && state.guest ? 'emptyBill' : 'noBill')}</div>`}
        <div class="total"><span>${t('total2')}</span><span>${taka(b ? b.total : 0)}</span></div>
        ${b && b.paid ? `<div class="line"><span>${t('paidL')}</span><b>− ${taka(b.paid)}</b></div><div class="total"><span>${t('dueL')}</span><span>${taka(b.due)}</span></div>` : ''}</div>
        <div class="empty">${t('billNote')}</div></div>
        ${qr ? `<div class="side"><div class="box qrbox">${qr}<div>${t('billOnPhone')}</div></div></div>` : ''}</div>`;
    });
  }

  // ---------------------------------------------------------------- cast from a phone
  function openCast() {
    openView('cast', () => {
      const info = A && A.getCastInfo ? safeJson(A.getCastInfo()) : {};
      const w = ((state && state.content) || {}).wifi || {};
      const apps = info.apps || [];
      const steps = info.googleCast === false && apps.length ? t('mirrorSteps') : t('castSteps');
      viewEl.innerHTML = head(t('castTitle')) + `<div class="view-body"><div class="scroll">
        ${info.name ? `<div class="box"><div class="s" style="color:var(--muted)">${t('castName')}</div><div class="castname">${esc(info.name)}</div></div>` : ''}
        <ol class="steps">${steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
        ${apps.length ? `<div class="cat">${t('castApps')}</div><div class="cards">${apps.map((p, i) => `<button class="card f" data-key="ca${i}" data-act="castapp" data-pkg="${esc(p.pkg)}">
          <span class="ic">📲</span><span><div class="t">${esc(p.label)}</div></span></button>`).join('')}</div>` : ''}
        <div class="empty">${t('castPrivacy')}</div></div>
        ${w.ssid ? `<div class="side"><div class="box qrbox">${qrSvg(wifiText(w))}<div>${t('scanWifi')}</div><div style="color:var(--gold);margin-top:.6vh">${esc(w.ssid)}</div></div></div>` : ''}</div>`;
    });
  }

  // ---------------------------------------------------------------- room service
  const menuById = (id) => (state && state.menu || []).find((m) => m.id === Number(id));
  function cartLines() {
    return Object.entries(cart).filter(([, q]) => q > 0).map(([id, q]) => ({ item: menuById(id), qty: q })).filter((l) => l.item);
  }
  function allOrders() {
    const pend = outbox.filter((o) => o.room === cfg.room).map((o) => ({
      id: o.clientId, status: 'pending', items: o.items.map((i) => { const m = menuById(i.id) || {}; return { ...i, name_bn: m.name_bn, name_en: m.name_en, price: m.price || 0 }; }),
      total: o.items.reduce((s, i) => s + ((menuById(i.id) || {}).price || 0) * i.qty, 0), created_at: o.createdAt
    }));
    return pend.concat((state && state.orders) || []);
  }

  function openRoomService() {
    openView('roomservice', () => {
      const menu = (state && state.menu) || [];
      const cats = [];
      for (const m of menu) { if (!cats.includes(m.category)) cats.push(m.category); }
      const lines = cartLines();
      const total = lines.reduce((s, l) => s + l.item.price * l.qty, 0);
      const orders = allOrders();
      const off = !!(state && state.license && state.license.ordersOff);
      const phoneQr = state && state.menuUrl && ((state.content || {}).qr || {}).menu !== false ? qrSvg(abs(state.menuUrl)) : '';
      viewEl.innerHTML = head(t('roomService')) + `<div class="view-body">
        <div class="scroll">
          ${cats.map((cat) => `<div class="cat">${esc(cat)}</div>` + menu.filter((m) => m.category === cat).map((m) => `
            <div class="item ${m.available ? '' : 'na'}">
              ${m.image ? `<img src="${esc(abs(m.image))}" alt="">` : ''}
              <div class="nm"><div class="t">${esc(lang === 'en' && m.name_en ? m.name_en : m.name_bn)}</div>
                <div class="s">${esc(m.available ? (lang === 'en' ? m.description_en : m.description_bn) || '' : t('unavailable'))}</div></div>
              <div class="price">${taka(m.price)}</div>
              <div class="qty">
                <button class="btn sq f" data-key="m${m.id}-" data-act="dec" data-id="${m.id}" ${m.available && cart[m.id] ? '' : 'disabled'}>−</button>
                <span class="n">${num(cart[m.id] || 0)}</span>
                <button class="btn sq f" data-key="m${m.id}+" data-act="inc" data-id="${m.id}" ${m.available ? '' : 'disabled'}>+</button>
              </div>
            </div>`).join('')).join('')}
        </div>
        <div class="side">
          <div class="box"><h3>${t('cart')}</h3>
            ${lines.length ? lines.map((l) => `<div class="line"><b>${num(l.qty)} × ${esc(lang === 'en' && l.item.name_en ? l.item.name_en : l.item.name_bn)}</b><span>${taka(l.item.price * l.qty)}</span></div>`).join('')
              : `<div class="empty">${t('emptyCart')}</div>`}
            <div class="total"><span>${t('total')}</span><span>${taka(total)}</span></div>
            ${off ? `<div class="empty" style="color:var(--warn)">${t('ordersOff')}</div>` : ''}
            <div style="margin-top:2vh"><button class="btn primary f" data-key="send" data-act="send" ${lines.length && state && state.guest && !off ? '' : 'disabled'}>${t('send')}</button></div>
          </div>
          ${phoneQr && !off ? `<div class="box qrrow">${phoneQr}<div>${t('orderOnPhone')}</div></div>` : ''}
          <div class="box scroll" style="flex:1"><h3>${t('myOrders')}</h3>
            ${orders.length ? orders.slice(0, 8).map((o) => `<div class="line"><b>${o.items.map((i) => num(i.qty) + '× ' + esc(lang === 'en' && i.name_en ? i.name_en : i.name_bn)).join(', ')}</b>
              <span class="status st-${o.status}">${t('st_' + o.status)}</span></div>`).join('') : `<div class="empty">${t('noOrders')}</div>`}
          </div>
        </div></div>`;
    });
  }

  function placeOrder() {
    const lines = cartLines();
    if (!lines.length || !state || !state.guest) return;
    const order = {
      clientId: cfg.deviceId + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      hotel: cfg.hotelCode || '', room: cfg.room, items: lines.map((l) => ({ id: l.item.id, qty: l.qty })), createdAt: Date.now()
    };
    outbox.push(order);
    store.set('outbox', outbox);
    cart = {};
    rerenderView('[data-key="send"]');
    flushOutbox().then((sentAll) => toast(sentAll ? t('sent') : t('queued')));
  }

  let flushing = false;
  async function flushOutbox() {
    if (flushing || !apiBase()) return outbox.length === 0;
    flushing = true;
    try {
      while (outbox.length) {
        const o = outbox[0];
        let res;
        try {
          res = await fetch(apiBase() + '/api/tv/orders', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o)
          });
        } catch (e) { return false; } // network down — keep in outbox
        if (!res.ok && res.status >= 500) return false;
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          toast(body.error || 'Error');
        }
        outbox.shift();
        store.set('outbox', outbox);
      }
      return true;
    } finally {
      flushing = false;
      if (viewName === 'roomservice') rerenderView();
      else if (!viewName) renderHome();
    }
  }

  // ---------------------------------------------------------------- PIN + TV admin
  const LOCK_MS = 5 * 60 * 1000;
  let pinEntry = '';
  let pinIdle = null;
  function resetPinIdle() {
    clearTimeout(pinIdle);
    pinIdle = setTimeout(() => { if (viewName === 'pin') closeView(); }, 30000);
  }

  function openPin() {
    // Before the TV is set up (no room or never synced) staff get straight in.
    if (!cfg.room || !state || !state.tv || (cfg.serverLocked && !cfg.hotelCode)) return openTvAdmin();
    pinEntry = '';
    openView('pin', renderPin);
    resetPinIdle();
  }
  function renderPin(msg, err) {
    const lock = store.get('pinLock', { fails: 0, until: 0 });
    const locked = lock.until > Date.now();
    viewEl.innerHTML = `<div class="pin">
      <h2>${t('pinTitle')}</h2>
      <div class="s ${err || locked ? 'err' : ''}">${esc(locked ? t('pinLocked', { m: num(Math.ceil((lock.until - Date.now()) / 60000)) }) : (msg || t('pinHint')))}</div>
      <div class="dots">${[0, 1, 2, 3].map((i) => `<span class="${i < pinEntry.length ? 'on' : ''}"></span>`).join('')}</div>
      <div class="pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'].map((k) =>
        `<button class="btn f" data-key="p${k}" data-act="pin" data-k="${k}" ${locked ? 'disabled' : ''}>${k}</button>`).join('')}</div>
    </div>`;
  }
  function pinKey(k) {
    resetPinIdle();
    const lock = store.get('pinLock', { fails: 0, until: 0 });
    if (lock.until > Date.now()) return;
    if (k === '⌫') pinEntry = pinEntry.slice(0, -1);
    else if (k === 'OK') { /* handled below */ }
    else if (pinEntry.length < 4) pinEntry += k;
    if (pinEntry.length === 4 || (k === 'OK' && pinEntry.length)) {
      const ok = sha256(state.tv.pinSalt + pinEntry) === state.tv.pinHash;
      pinEntry = '';
      if (ok) { store.set('pinLock', { fails: 0, until: 0 }); return openTvAdmin(); }
      lock.fails++;
      if (lock.fails >= 5) {
        lock.until = Date.now() + LOCK_MS; lock.fails = 0;
        reportAlert('pin_lockout');
      }
      store.set('pinLock', lock);
      viewRender = () => renderPin(t('pinWrong', { n: num(5 - lock.fails) }), true);
      return rerenderView();
    }
    viewRender = () => renderPin();
    rerenderView();
  }

  function reportAlert(kind, message) {
    if (!apiBase()) return;
    fetch(apiBase() + '/api/tv/alert', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hotel: cfg.hotelCode || '', room: cfg.room, kind, message })
    }).catch(() => {});
  }

  function openTvAdmin() {
    clearTimeout(pinIdle);
    openView('tvadmin', renderTvAdmin);
  }
  function renderTvAdmin(msg) {
    const info = A ? safeJson(A.getAppInfo()) : {};
    const lastSync = store.get('lastSync', 0);
    viewEl.innerHTML = `${head('টিভি-অ্যাডমিন · TV admin')}
      <div class="form">
        <div class="field"><label>টিভি টোকেন · TV token <span style="color:var(--gold)">(৬ অঙ্ক — সুপার অ্যাডমিন দেবেন)</span></label><input class="f" data-key="hcode" id="in-hotel" value="${esc(cfg.hotelCode || '')}" placeholder="যেমন 482913" inputmode="numeric" style="text-transform:uppercase"></div>
        <div class="field"><label>রুম / স্ক্রিন নম্বর · Room / screen</label><input class="f" data-key="room" id="in-room" value="${esc(cfg.room || '')}" inputmode="numeric"></div>
        ${cfg.serverLocked ? '' : `<div class="field"><label>সার্ভারের ঠিকানা · Server <span style="color:var(--gold)">(খালি = এই টিভিতেই সার্ভার)</span></label><input class="f" data-key="srv" id="in-srv" value="${esc(cfg.standalone ? '' : (cfg.serverUrl || ''))}" placeholder="খালি রাখুন · or http://192.168.1.10:8080"></div>`}
      </div>
      ${cfg.serverLocked ? `<div style="color:var(--muted);margin-top:1.5vh">সার্ভার: ${esc(cfg.serverUrl)} (অ্যাপে বসানো) — শুধু হোটেল কোড আর রুম নম্বর দিন, তারপর “সেভ ও সংযোগ পরীক্ষা”।</div>` : ''}
      ${cfg.standalone ? `<div class="box" style="margin-top:2.5vh;max-width:70vw"><div style="color:var(--muted)">অ্যাডমিন প্যানেল — একই Wi-Fi-তে ফোনের ব্রাউজারে খুলুন · Admin panel (same Wi-Fi):</div>
        <div style="font-size:2rem;font-weight:700;color:var(--gold);margin-top:1vh">${esc(cfg.adminUrl || '')}</div>
        <div style="color:var(--muted);margin-top:0.6vh">লগইন: admin / admin123 (প্রথমবার) — পরে পাসওয়ার্ড বদলান</div></div>` : ''}
      <div class="actions">
        <button class="btn primary f" data-key="save" data-act="save">সেভ ও সংযোগ পরীক্ষা</button>
        <button class="btn f" data-key="net" data-act="net">Wi-Fi / LAN</button>
        <button class="btn f" data-key="set" data-act="settings">টিভির সেটিংস</button>
        <button class="btn f" data-key="reload" data-act="reload">পেজ রিলোড</button>
        <button class="btn danger f" data-key="exit" data-act="exit">অ্যাপ থেকে বের হন</button>
        ${info.homeEnabled === false ? '<button class="btn f" data-key="enable" data-act="enable">লঞ্চার আবার চালু</button>' : ''}
      </div>
      ${setupBox()}
      <div class="info">${msg ? `<div style="color:var(--gold)">${esc(msg)}</div>` : ''}
        ভার্সন: ${esc(cfg.versionName)} (${esc(cfg.versionCode)}) · আইপি: ${esc(info.ip || cfg.ip || '—')} · ডিভাইস: ${esc(cfg.deviceId)}<br>
        শেষ সিঙ্ক: ${lastSync ? esc(new Date(lastSync).toLocaleString('en-GB')) : '—'} · সংযোগ: ${wsOk ? 'WebSocket' : (lastPollOk ? 'polling' : 'নেই')}
        · Device Owner: ${info.isDeviceOwner ? 'হ্যাঁ' : 'না'} · ${esc(info.model || '')} · Android ${esc(info.sdk || '')}
      </div>`;
  }
  // What is still missing for the hotel screen to be the TV's main screen and to open by itself.
  function setupStatus() {
    if (!A || !A.getSetupStatus) return null;
    return safeJson(A.getSetupStatus());
  }
  function setupBox() {
    const st = setupStatus();
    if (!st) return '';
    const row = (ok, label, act, btn) => `<div class="line" style="align-items:center"><b>${ok ? '✔' : '✖'} ${label}</b>
      ${ok ? '<span style="color:var(--ok)">চালু</span>' : `<button class="btn primary f" data-key="${act}" data-act="${act}">${btn}</button>`}</div>`;
    const homeOk = st.isDefaultHome || st.homeGuard;
    const all = homeOk && st.canAutoStart;
    return `<div class="box" style="margin-top:2.5vh;max-width:86vw">
      <h3>${all ? '✔ হোটেল স্ক্রিনই টিভির মূল স্ক্রিন' : 'টিভির মূল স্ক্রিন বানাতে বাকি আছে'}</h3>
      ${row(st.homeGuard, 'Home বোতাম → হোটেল স্ক্রিন (Accessibility → ${esc(APP_NAME)} চালু করুন)', 'setguard', 'Accessibility খুলুন')}
      ${row(st.canAutoStart, 'টিভি চালু হলে নিজে খুলবে', 'setauto', 'অনুমতি দিন')}
      ${st.homeGuard ? '' : row(st.isDefaultHome, 'Home অ্যাপ (কিছু টিভিতে এটা কাজ করে না, তখন উপরেরটা চালু করুন)', 'sethome', 'Home অ্যাপ বানান')}
      ${all ? '' : `<div style="color:var(--muted);margin-top:1vh;line-height:1.6">Accessibility-তে ${esc(APP_NAME)} ধূসর (বন্ধ করা) দেখালে: Settings → Apps → ${esc(APP_NAME)} → ⋮ → <b>Allow restricted settings</b>, তারপর আবার চেষ্টা করুন।<br>
        সবচেয়ে সহজ: ল্যাপটপ থেকে <b>tools/tv-setup/setup-tv.bat</b> চালান — সব নিজে করে দেবে। অথবা হাতে:<br>
        <code>adb shell settings put secure enabled_accessibility_services ${PKG}/com.atithitv.launcher.HomeGuardService</code><br>
        <code>adb shell settings put secure accessibility_enabled 1</code></div>`}
    </div>`;
  }
  const safeJson = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };

  async function saveTvConfig() {
    const room = $('#in-room').value.trim();
    const hotelCode = $('#in-hotel').value.trim().toUpperCase();
    if (cfg.serverLocked && !hotelCode) {
      viewRender = () => renderTvAdmin('✖ টিভি টোকেন দিন — ৬ অঙ্কের টোকেন সুপার অ্যাডমিন দেবেন');
      return rerenderView('[data-key="hcode"]');
    }
    if (!room) {
      viewRender = () => renderTvAdmin('✖ রুম নম্বর দিন');
      return rerenderView('[data-key="room"]');
    }
    let srv = cfg.serverLocked ? cfg.serverUrl : $('#in-srv').value.trim().replace(/\/+$/, '');
    if (srv && !/^https?:\/\//.test(srv)) srv = 'http://' + srv;
    // A bare local IP ("192.168.1.10") means the server's default port; names and https URLs are kept as typed.
    if (/^http:\/\/\d+\.\d+\.\d+\.\d+$/.test(srv)) srv += ':8080';
    if (A) {
      // An empty server field = standalone: this TV runs the server itself.
      A.setConfig(JSON.stringify({ room, serverUrl: srv, hotelCode }));
      cfg = loadConfig();
    } else {
      cfg.room = room;
      cfg.hotelCode = hotelCode;
      store.set('browserHotel', hotelCode);
      if (srv) cfg.serverUrl = srv;
      store.set('browserRoom', room);
    }
    const target = apiBase();
    if (cfg.standalone) await new Promise((r) => setTimeout(r, 400)); // give the built-in server a moment
    let msg;
    try {
      const r = await fetch(target + '/api/tv/state?hotel=' + encodeURIComponent(hotelCode) + '&room=' + encodeURIComponent(room) + '&device=' + encodeURIComponent(cfg.deviceId), { cache: 'no-store' });
      const s = await r.json();
      const hn = s.hotelName ? ` (${s.hotelName})` : '';
      msg = r.ok ? (s.known ? `✔ সংযোগ ঠিক আছে — ${hn ? 'হোটেল' + hn + ', ' : ''}রুম ${room}` : `⚠ সংযোগ ঠিক আছে${hn}, কিন্তু রুম ${room} এই হোটেলের তালিকায় নেই`) : '✖ সার্ভার উত্তর দিয়েছে: ' + (s.error || r.status);
      if (r.ok && cfg.standalone) msg += ' (এই টিভিই সার্ভার)';
    } catch (e) {
      msg = cfg.serverLocked
        ? '✖ সার্ভারে পৌঁছানো যায়নি — টিভির ইন্টারনেট দেখুন। সার্ভার ঘুমিয়ে থাকলে ১ মিনিট পর আবার চাপুন।'
        : '✖ সার্ভারে পৌঁছানো যায়নি: ' + target + ' — সার্ভারের ঘর খালি রাখলে এই টিভিই সার্ভার হবে';
    }
    reconnect();
    viewRender = () => renderTvAdmin(msg);
    rerenderView('[data-key="save"]');
  }

  // ---------------------------------------------------------------- popups & ticker
  function renderNotices() {
    const list = (state && state.notices) || [];
    const ticker = list.filter((n) => n.style === 'ticker').map((n) => tr(n.text)).filter(Boolean);
    const tk = $('#ticker');
    if (ticker.length) {
      const text = ticker.join('     ✦     ');
      $('.ticker-label', tk).textContent = t('notice');
      const span = $('#ticker-text');
      if (span.textContent !== text) {
        span.textContent = text;
        span.style.setProperty('--dur', Math.max(15, text.length * 0.25) + 's');
      }
      tk.classList.remove('hidden');
    } else tk.classList.add('hidden');
    if (document.body) document.body.classList.toggle('tk-on', !!ticker.length); // the split signage layout leaves room for it
    showNextPopup();
  }
  function showNextPopup() {
    if (!popupEl.classList.contains('hidden')) return;
    const n = ((state && state.notices) || []).find((x) => x.style === 'popup' && !dismissed.includes(x.id));
    if (!n) return;
    popupEl.innerHTML = `<div class="notice-card"><div class="tag">${t('notice')}</div><p>${esc(tr(n.text))}</p>
      <button class="btn primary f" data-act="dismiss" data-id="${n.id}">${t('ok')}</button></div>`;
    popupEl.classList.remove('hidden');
    focused = null;
    ensureFocus();
  }
  function dismissPopup(id) {
    dismissed.push(Number(id));
    dismissed = dismissed.slice(-100);
    store.set('dismissed', dismissed);
    popupEl.classList.add('hidden');
    popupEl.innerHTML = '';
    focused = null;
    ensureFocus();
    showNextPopup();
  }

  // ---------------------------------------------------------------- actions
  function activate(el) {
    if (!el) return;
    if (el.tagName === 'INPUT') { el.focus(); try { el.select(); } catch (e) { /* ignore */ } return; }
    const tile = el.dataset.tile;
    if (tile) {
      if (tile === 'livetv') openLiveTv();
      else if (tile === 'youtube' || tile === 'netflix' || tile === 'prime') launchApp(tile);
      else if (tile === 'roomservice') openRoomService();
      else if (tile === 'requests') openRequests();
      else if (tile === 'bill') openBill();
      else if (tile === 'cast') openCast();
      else if (tile === 'services') openServices();
      else if (tile === 'nearby') openNearby();
      else if (tile === 'lang') { lang = lang === 'bn' ? 'en' : 'bn'; store.set('lang', lang); document.documentElement.lang = lang; renderAll(); }
      else if (tile === 'settings') openPin();
      return;
    }
    const act = el.dataset.act;
    if (act === 'rq' || act === 'rqp' || act === 'rqx') return rqActivate(el);
    if (act === 'inc' || act === 'dec') {
      const id = Number(el.dataset.id);
      cart[id] = Math.max(0, Math.min(20, (cart[id] || 0) + (act === 'inc' ? 1 : -1)));
      rerenderView(cart[id] === 0 && act === 'dec' ? `[data-key="m${id}+"]` : null);
    } else if (act === 'send') placeOrder();
    else if (act === 'pin') pinKey(el.dataset.k);
    else if (act === 'dismiss') dismissPopup(el.dataset.id);
    else if (act === 'play') playChannel(Number(el.dataset.i));
    else if (act === 'srexplore') { hideSrMenu(); if (!(A && A.openTvHome && A.openTvHome())) toast(t('noApp')); }
    else if (act === 'srlive') { hideSrMenu(); openLiveTv(); }
    else if (act === 'sryt') { hideSrMenu(); launchApp('youtube'); }
    else if (act === 'srclose') hideSrMenu();
    else if (act === 'castapp') { if (!(A && (A.openCastApp ? A.openCastApp(el.dataset.pkg) : A.launchApp(el.dataset.pkg)))) toast(t('noApp')); }
    else if (act === 'tuner') { const lt = (state && state.content && state.content.liveTv) || {}; if (!(A && A.openLiveTv(lt.package || ''))) toast(t('noApp')); }
    else if (act === 'input') { const lt = (state && state.content && state.content.liveTv) || {}; if (!(A && A.openTvInput(el.dataset.id, lt.package || ''))) toast(t('noApp')); }
    else if (act === 'inputmenu') { if (!(A && A.openInputMenu && A.openInputMenu())) toast(t('noApp')); }
    else if (act === 'save') saveTvConfig();
    else if (act === 'net') { if (!(A && A.openNetworkSettings())) toast('শুধু টিভিতে কাজ করে'); }
    else if (act === 'settings') { if (!(A && A.openSettings())) toast('শুধু টিভিতে কাজ করে'); }
    else if (act === 'reload') location.reload();
    else if (act === 'sethome') { if (!A.requestHomeRole()) toast('এই টিভিতে সেটিংস খোলা যায়নি — নিচের adb কমান্ড দিন'); }
    else if (act === 'setguard') { if (!A.requestHomeGuard()) toast('এই টিভিতে সেটিংস খোলা যায়নি — নিচের adb কমান্ড দিন'); }
    else if (act === 'setauto') { if (!A.requestAutoStart()) toast('এই টিভিতে সেটিংস খোলা যায়নি — নিচের adb কমান্ড দিন'); }
    else if (act === 'exit') { reportAlert('exit', 'অ্যাপ থেকে বের হওয়া (টিভি রিস্টার্টে ফিরবে)'); if (!(A && A.exitLauncher())) toast('শুধু টিভিতে কাজ করে'); }
    else if (act === 'disable') {
      if (!A) toast('শুধু টিভিতে কাজ করে');
      else if (A.disableLauncherPermanently()) reportAlert('exit', 'লঞ্চার স্থায়ীভাবে বন্ধ করা হয়েছে');
      else { viewRender = () => renderTvAdmin('✖ টিভির নিজের হোম স্ক্রিন বন্ধ আছে, তাই হোটেল লঞ্চার বন্ধ করলে স্ক্রিন কালো হয়ে যাবে। আগে ল্যাপটপ থেকে restore-tv.bat চালান, তারপর এটা চাপুন।'); rerenderView('[data-key="disable"]'); }
    }
    else if (act === 'enable') { if (A) A.enableLauncher(); viewRender = () => renderTvAdmin('লঞ্চার আবার Home অ্যাপ হিসেবে চালু হয়েছে'); rerenderView(); }
  }

  function back() {
    if (usbAsking()) { usbCancel(); return true; }
    if (saverOn()) { hideSaver(); return true; }
    if (srMenuOpen() && !viewName) { hideSrMenu(); return true; }
    if (playing) { stopPlayer(); return true; }
    if (!popupEl.classList.contains('hidden')) { const b = popupEl.querySelector('[data-act="dismiss"]'); if (b) dismissPopup(b.dataset.id); return true; }
    if (viewName === 'requests' && rqPick) { rqPick = null; rerenderView(); return true; }
    if (viewName) { closeView(); return true; }
    return false; // already home: do nothing (the guest cannot leave)
  }
  function goHome() {
    if (saverOn()) hideSaver();
    if (srMenuOpen()) hideSrMenu();
    lastKey = Date.now();
    if (playing) stopPlayer();
    if (viewName) closeView();
    ensureFocus('[data-tile="livetv"]');
  }

  // ---------------------------------------------------------------- keys
  let seq = [];
  document.addEventListener('keydown', (e) => {
    lastKey = Date.now();
    if (saverOn()) { e.preventDefault(); hideSaver(); return; } // first press only wakes the screen
    const k = e.key;
    const inInput = document.activeElement && document.activeElement.tagName === 'INPUT';
    const combo = (state && state.tv && state.tv.combo) || ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'];
    if (!viewName && popupEl.classList.contains('hidden')) {
      seq.push(k === 'Select' ? 'Enter' : k);
      seq = seq.slice(-combo.length);
      if (seq.join() === combo.join()) { seq = []; e.preventDefault(); openPin(); return; }
    }
    if (KIND() === 'showroom' && !viewName && popupEl.classList.contains('hidden')) {
      if (!srMenuOpen()) { e.preventDefault(); showSrMenu(); return; }
      resetSrMenu();
    }
    if (viewName === 'pin' && /^\d$/.test(k)) { e.preventDefault(); pinKey(k); return; }
    switch (k) {
      case 'ArrowUp': e.preventDefault(); move('up'); break;
      case 'ArrowDown': e.preventDefault(); move('down'); break;
      case 'ArrowLeft': if (inInput) return; e.preventDefault(); move('left'); break;
      case 'ArrowRight': if (inInput) return; e.preventDefault(); move('right'); break;
      case 'Enter': case 'Select': case ' ':
        if (inInput && k === ' ') return;
        e.preventDefault();
        if (inInput) { document.activeElement.blur(); move('down'); } else activate(focused);
        break;
      case 'Escape': case 'GoBack': case 'BrowserBack':
        e.preventDefault(); back(); break;
      case 'Backspace':
        if (inInput) return;
        e.preventDefault(); back(); break;
      default:
    }
    if (viewName === 'pin') resetPinIdle();
  });
  document.addEventListener('click', (e) => {
    lastKey = Date.now();
    if (saverOn()) { hideSaver(); return; }
    const el = e.target.closest('.f');
    if (el) { setFocus(el); activate(el); }
  });

  // ---------------------------------------------------------------- sync with server
  let ws = null, wsOk = false, lastPollOk = false, reconnectTimer = null;

  function wsUrl() {
    const q = qs({ hotel: cfg.hotelCode || '', room: cfg.room, device: cfg.deviceId, version: String(cfg.versionName || ''), model: String(cfg.model || ''), lan: String(cfg.ip || '') });
    return apiBase().replace(/^http/, 'ws') + '/ws/tv?' + q;
  }
  function connect() {
    clearTimeout(reconnectTimer);
    if (!apiBase() || !cfg.room || cfg.standalone) { setConn(); return; }
    try { ws = new WebSocket(wsUrl()); } catch (e) { reconnectTimer = setTimeout(connect, 10000); return; }
    const me = ws;
    ws.onopen = () => { wsOk = true; setConn(); flushOutbox(); };
    ws.onmessage = (ev) => {
      let msg; try { msg = JSON.parse(ev.data); } catch (e) { return; }
      if (msg.type === 'state') applyState(msg.state);
      else if (msg.type === 'queue') { if (serverState) serverState.queue = msg.queue; if (state) state.queue = msg.queue; widgetTick(); }
      else if (msg.type === 'command') runCommand(msg);
    };
    ws.onclose = () => {
      if (me !== ws) return;
      wsOk = false; setConn();
      reconnectTimer = setTimeout(connect, 5000);
    };
    ws.onerror = () => {};
  }
  function reconnect() {
    if (ws) { const old = ws; ws = null; try { old.close(); } catch (e) { /* ignore */ } }
    wsOk = false;
    connect();
    poll();
  }
  async function poll() {
    if (!apiBase() || !cfg.room) return;
    try {
      const q = qs({ hotel: cfg.hotelCode || '', room: cfg.room, device: cfg.deviceId, version: String(cfg.versionName || ''), model: String(cfg.model || ''), lan: String(cfg.ip || '') });
      const r = await fetch(apiBase() + '/api/tv/state?' + q, { cache: 'no-store' });
      if (r.status === 403 || r.status === 404 || r.status === 429) {
        const j = await r.json().catch(() => ({}));
        showTokenProblem(j.error || String(r.status));
        throw new Error(r.status);
      }
      if (!r.ok) throw new Error(r.status);
      const s = await r.json();
      showTokenProblem('');
      lastPollOk = true;
      applyState(s);
      for (const c of s.commands || []) runCommand(c);
      flushOutbox();
    } catch (e) { lastPollOk = false; }
    setConn();
  }
  function setConn() {
    const el = $('#conn');
    el.className = wsOk || lastPollOk ? 'on' : (apiBase() ? 'off' : '');
  }

  /** Big notice when this TV's token is wrong, used elsewhere, expired or switched off ('' hides it). */
  function showTokenProblem(msg) {
    let el = document.getElementById('tokenerr');
    if (!msg) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'tokenerr'; document.body.appendChild(el); }
    el.innerHTML = `<div class="te-in"><div class="te-t">⚠ ${esc(msg)}</div>
      <div class="te-s">টিভি-অ্যাডমিন খুলে (রিমোটে ↑ ↑ ↓ ↓ ← → OK) সঠিক টিভি টোকেন দিন · Open TV admin and enter this TV's token</div></div>`;
  }

  function applyState(s) {
    if (!s || String(s.room) !== String(cfg.room)) return;
    if (s.tvToken && s.tvToken !== cfg.hotelCode) {
      // the server gave this TV its own token (TVs from before tokens): save it and use it from now on
      if (A && A.setConfig) { try { A.setConfig(JSON.stringify({ hotelCode: s.tvToken })); cfg = loadConfig(); } catch (e) { /* old app: keeps the hotel code */ } }
      else { cfg.hotelCode = s.tvToken; store.set('browserHotel', s.tvToken); }
      setTimeout(reconnect, 500);
    }
    const prevGuestKey = state && state.guest ? state.guest.name + '|' + state.guest.checkinAt : '';
    const nextGuestKey = s.guest ? s.guest.name + '|' + s.guest.checkinAt : '';
    serverOffset = (s.serverTime || Date.now()) - Date.now();
    serverState = s;
    state = usbWrap(s);
    store.set('state', s);
    setTimeout(urgentTick, 0);
    applyBrand(s.brand || null);
    setTimeout(wmTick, 0);
    store.set('lastSync', Date.now());
    const prevPlace = weather ? weather.lat + ',' + weather.lon : '';
    const place = weatherPlace();
    if (place && prevPlace !== place.lat + ',' + place.lon) setTimeout(loadWeather, 0);
    // The hotel's own language for an empty room (Content → "TV language with no guest"), Bangla unless set.
    const defLang = (s.content || {}).defaultLang === 'en' ? 'en' : 'bn';
    if (prevGuestKey !== nextGuestKey) {
      // New guest (or check-out): fresh cart, language from check-in, popups shown again.
      cart = {};
      dismissed = [];
      store.set('dismissed', dismissed);
      lang = (s.guest && s.guest.language) || defLang;
      store.set('lang', lang);
    } else if (!s.guest && store.get('defLang', '') !== defLang) {
      lang = defLang; // the hotel changed its default while the room is empty
      store.set('lang', lang);
    }
    store.set('defLang', defLang);
    // signage / showroom screens: the language chosen for them in the panel (time, date, weather, widgets)
    if ((s.kind || 'hotel') !== 'hotel') { const sl = (((s.content || {}).signage || {}).lang === 'bn') ? 'bn' : 'en'; /* English unless Bangla was chosen */ if (lang !== sl) { lang = sl; store.set('lang', lang); } }
    if (A && A.setMode) {
      try { A.setMode(s.kind || 'hotel', Number(((s.content || {}).showroom || {}).idleMinutes) || 3); } catch (e) { /* older APK */ }
    }
    if (A && s.tv) {
      try { A.applyTvSettings(JSON.stringify({ maxVolume: s.tv.maxVolume, kiosk: s.tv.kiosk })); } catch (e) { /* older APK */ }
    }
    // Loaded from the APK's built-in copy (server was down at boot)? Switch to the live page.
    // (at most once every 3 minutes, so a slow server page can never cause a loop)
    if (A && location.protocol === 'file:' && apiBase() && !switchedToServer && Date.now() - store.get('liveTryAt', 0) > 180000) {
      switchedToServer = true;
      store.set('liveTryAt', Date.now());
      location.replace(apiBase() + '/tv/');
      return;
    }
    renderAll();
  }
  let switchedToServer = false;

  function renderAll() {
    document.documentElement.lang = lang;
    renderHome();
    if (viewRender && viewName !== 'pin' && viewName !== 'tvadmin') rerenderView();
    renderNotices();
  }

  function runCommand(c) {
    let ok = true, message = '';
    try {
      if (c.command === 'reload') { setTimeout(() => location.reload(), 300); }
      else if (c.command === 'restart') { if (A) setTimeout(() => A.restartApp(), 300); else setTimeout(() => location.reload(), 300); }
      else if (c.command === 'update') {
        if (!A) { ok = false; message = 'browser'; }
        else {
          const u = BRAND === 'rangs' ? c.args.rangs : SIGNAGE_APP ? c.args.signage : (c.args.url ? c.args : null); // this app's own APK
          if (!u) { ok = false; message = 'no APK for this app on the server'; }
          else if (Number(u.versionCode) <= Number(cfg.versionCode)) { message = 'already up to date'; }
          else message = A.installUpdate(abs(u.url), Number(u.versionCode), u.sha256 || '');
        }
      } else if (c.command === 'screenOff' || c.command === 'screenOn') {
        if (KIND() === 'hotel') { ok = false; message = 'signage only'; }
        else { manualPower = { on: c.command === 'screenOn', at: now() }; store.set('manualPower', manualPower); powerTick(); message = powerOn ? 'on' : 'off'; }
      } else if (c.command === 'usbOff') {
        if (A && A.usbOff) { A.usbOff(); setTimeout(usbTick, 200); message = 'ok'; } else { ok = false; message = 'no pendrive support in this app'; }
      } else if (c.command === 'identify') {
        identifyUntil = Date.now() + 15000; screenLabel(); setTimeout(screenLabel, 15100); message = 'ok';
      } else if (c.command === 'screenshot') {
        const shot = A && A.screenshot ? A.screenshot() : '';
        if (shot && ws && wsOk) { ws.send(JSON.stringify({ type: 'screenshot', jpeg: shot })); message = 'ok'; }
        else { ok = false; message = 'needs Atithi Signage 1.1'; }
      } else if (c.command === 'clearGuestData') {
        cart = {}; dismissed = []; store.set('dismissed', dismissed);
        outbox = outbox.filter((o) => o.room !== cfg.room); store.set('outbox', outbox);
        if (A) { message = A.clearGuestData(JSON.stringify(c.args.packages || [])); ok = message === 'ok'; }
        else { ok = false; message = 'browser'; }
        goHome();
      } else { ok = false; message = 'unknown'; }
    } catch (e) { ok = false; message = String(e && e.message || e); }
    if (ws && wsOk) ws.send(JSON.stringify({ type: 'commandResult', id: c.id, command: c.command, ok, message }));
    else if (apiBase()) fetch(apiBase() + '/api/tv/result', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hotel: cfg.hotelCode || '', room: cfg.room, id: c.id, command: c.command, ok, message }) }).catch(() => {});
  }

  // ---------------------------------------------------------------- sha256 (WebView on http has no crypto.subtle)
  function sha256(ascii) {
    const rr = (v, a) => (v >>> a) | (v << (32 - a));
    const K = [], H = [];
    let p = 2, n = 0;
    const isPrime = (x) => { for (let i = 2; i * i <= x; i++) if (x % i === 0) return false; return true; };
    while (n < 64) { if (isPrime(p)) { if (n < 8) H[n] = (Math.pow(p, 1 / 2) * 4294967296) | 0; K[n++] = (Math.pow(p, 1 / 3) * 4294967296) | 0; } p++; }
    const bytes = unescape(encodeURIComponent(ascii));
    const words = [];
    const bitLen = bytes.length * 8;
    let str = bytes + '\x80';
    while (str.length % 64 - 56) str += '\x00';
    for (let i = 0; i < str.length; i++) words[i >> 2] |= str.charCodeAt(i) << ((3 - i) % 4) * 8;
    words[words.length] = (bitLen / 4294967296) | 0;
    words[words.length] = bitLen;
    let hash = H.slice(0, 8);
    for (let j = 0; j < words.length;) {
      const w = words.slice(j, j += 16);
      const old = hash.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = hash[0], e = hash[4];
        const t1 = hash[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & hash[5]) ^ (~e & hash[6])) + K[i]
          + (w[i] = i < 16 ? w[i] : (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
        const t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(t1 + t2) | 0].concat(hash);
        hash[4] = (hash[4] + t1) | 0;
        hash.length = 8;
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + old[i]) | 0;
    }
    let out = '';
    for (let i = 0; i < 8; i++) for (let j = 3; j + 1; j--) { const b = (hash[i] >> (j * 8)) & 255; out += (b < 16 ? '0' : '') + b.toString(16); }
    return out;
  }

  // ---------------------------------------------------------------- start
  window.HotelTV = {
    back,
    home: goHome,
    configChanged() { cfg = loadConfig(); reconnect(); renderAll(); },
    resumed() {
      if (viewName === 'tvadmin') { viewRender = () => renderTvAdmin(); rerenderView(); }
      if (KIND() === 'showroom') { if (viewName && viewName !== 'tvadmin' && viewName !== 'pin') closeView(); hideSrMenu(); }
    },
    _sha256: sha256
  };

  renderAll();
  loadWeather();
  setInterval(loadWeather, 15 * 60 * 1000);
  if (!cfg.room || !apiBase() || (cfg.serverLocked && !cfg.hotelCode)) openTvAdmin();
  else {
    const st = setupStatus();
    if (st && !((st.isDefaultHome || st.homeGuard) && st.canAutoStart) && !store.get('setupShown2', false)) {
      store.set('setupShown2', true);
      openTvAdmin();
    }
  }
  // Coming back from Android's settings screens: refresh the checklist.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { lastKey = Date.now(); if (saverOn()) hideSaver(); }
    if (!document.hidden && viewName === 'tvadmin') { viewRender = () => renderTvAdmin(); rerenderView(); }
  });
  connect();
  poll();
  // Standalone (this TV is the server): no WebSocket, so check every 3 s.
  setInterval(() => { if (!wsOk) poll(); }, cfg.standalone ? 3000 : 30000);
  setInterval(() => {
    if (ws && wsOk) ws.send(JSON.stringify({ type: 'heartbeat', version: cfg.versionName }));
    flushOutbox();
    flushPlays();
    sendStatus();
  }, 60000);
  // tell the app the page runs (its black-screen watchdog stands down; Atithi TV / Signage 2.6 / 1.2 and later)
  setTimeout(() => { try { if (A && A.pageReady) A.pageReady(); } catch (e) { /* older app */ } }, 0);
  setInterval(promoTick, 1000);
  setInterval(slideTick, 1000);
  setInterval(powerTick, 20000);
  setInterval(() => noticeTick(false), 1000);
  setInterval(widgetTick, 1000);
  setInterval(() => { if (KIND() === 'signage' && !viewName) renderPlayerHome(); }, 30000);
  setInterval(() => {
    tickClock();
    const lock = store.get('pinLock', { until: 0 });
    if (viewName === 'pin' && lock.until && lock.until < Date.now() + 1000) { viewRender = () => renderPin(); rerenderView(); }
  }, 20000);
})();
