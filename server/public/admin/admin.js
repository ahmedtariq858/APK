// The tagline is stored as {bn, en}. An earlier form put the object itself in the text box,
// so "[object Object]" got saved as text — never show or save that.
function taglineText(t) {
  const v = t == null ? '' : typeof t === 'string' ? t : (t.bn || t.en || '');
  return v.trim() === '[object Object]' ? '' : v.trim();
}
// Guest-TV designs, in the order the super admin sees them. Unset = 'royal' (the default for every hotel).
const TV_THEMES = [
  ['royal', 'রয়েল হেরিটেজ — সবুজ ও সোনালি (ডিফল্ট)'],
  ['navy', 'রয়েল নেভি — নীল ও সোনালি, বড় ছবি'],
  ['resort', 'রিসোর্ট লাইট — হালকা রঙ, ছবির কার্ড'],
  ['night', 'নাইট গ্লাস — গাঢ় রঙ, বড় ঘড়ি'],
  ['maroon', 'বাংলা হেরিটেজ — মেরুন ও সোনালি, বাঁয়ে মেনু'],
  ['golden', 'গোল্ডেন আওয়ার — বাদামি ও সোনালি, রঙিন অ্যাপ'],
  ['aurora', 'অরোরা — বেগুনি-নীল আলো, বড় ঘড়ি'],
  ['ocean', 'ওশান সানসেট — সমুদ্র ও সূর্যাস্ত, গোল আইকন'],
  ['sand', 'স্যান্ড — হালকা বালুরঙ, অফারের বড় কার্ড'],
  ['neon', 'নিয়ন — গাঢ় রঙ, গোলাপি-নীল নিয়ন আলো'],
  ['cinema', 'সিনেমা — অফার পুরো স্ক্রিনজুড়ে, পোস্টারের মতো'],
  ['garden', 'গার্ডেন — হালকা সবুজ, প্রকৃতির ছোঁয়া'],
  ['business', 'বিজনেস — নেভি, তথ্যের কার্ড ও বাটনের গ্রিড'],
  ['classic', 'আধুনিক — গাঢ় নীল (আগের)']
];
/* Hotel TV — admin panel (reception / kitchen / manager / technician). */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const taka = (n) => '৳ ' + Number(n || 0).toLocaleString('en-IN');
  const dt = (ts) => (ts ? new Date(ts).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
  const ago = (ts) => {
    if (!ts) return 'কখনো না';
    const s = Math.round((Date.now() - ts) / 1000);
    if (s < 60) return `${s} সেকেন্ড আগে`;
    if (s < 3600) return `${Math.round(s / 60)} মিনিট আগে`;
    if (s < 86400) return `${Math.round(s / 3600)} ঘণ্টা আগে`;
    return dt(ts);
  };
  const agoT = (ts) => (window.adminTr ? window.adminTr(ago(ts)) : ago(ts)); // for boxes the text layer skips
  const toLocalInput = (ts) => { if (!ts) return ''; const d = new Date(ts); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

  let me = null;
  let hotel = null; // the hotel being managed (super admin: the one entered)
  let standalone = false; // the TV itself is the server: no WebSocket, poll instead
  let warnings = {};
  let license = null, supportPhone = '';
  let current = 'dashboard';
  let activeOrderCount = 0;

  // ---------------------------------------------------------------- api
  async function api(path, opts = {}) {
    const init = { method: opts.method || 'GET', headers: {}, credentials: 'same-origin' };
    if (opts.body !== undefined) {
      if (opts.raw) { init.body = opts.body; init.headers['Content-Type'] = 'application/octet-stream'; }
      else { init.body = JSON.stringify(opts.body); init.headers['Content-Type'] = 'application/json'; }
    }
    const r = await fetch('/api' + path, init);
    const data = await r.json().catch(() => ({}));
    if (r.status === 401 && path !== '/login') { showLogin(); throw new Error(data.error || 'লগইন করুন'); }
    if (r.status === 409 && data.needHotel) { location.hash = 'hotels'; throw new Error(data.error); }
    if (r.status === 402 && data.expired) { showExpired(data.error); throw new Error(data.error); }
    if (!r.ok) throw new Error(data.error || `ত্রুটি ${r.status}`);
    return data;
  }
  function toast(msg, ms = 3000) {
    const el = $('#toast');
    el.textContent = msg; el.classList.remove('hidden');
    clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.add('hidden'), ms);
  }
  const guard = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast('⚠ ' + e.message, 4500); } };

  function ding() {
    try {
      const ctx = ding.ctx || (ding.ctx = new (window.AudioContext || window.webkitAudioContext)());
      [0, 0.18].forEach((d) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = d ? 1318 : 988; o.type = 'sine';
        g.gain.setValueAtTime(0.0001, ctx.currentTime + d);
        g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + d + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + d + 0.35);
        o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.4);
      });
    } catch (e) { /* audio blocked until first click */ }
  }

  // ---------------------------------------------------------------- subscription
  const fmtDay = (ts) => (ts ? new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  const dayInput = (ts) => (ts ? new Date(ts + 6 * 3600000).toISOString().slice(0, 10) : ''); // Bangladesh date
  function licensePill(l) {
    if (!l || l.paidUntil == null) return '<span class="pill p-info">সীমাহীন</span>';
    if (l.status === 'ok') return `<span class="pill p-ok">${fmtDay(l.paidUntil)} পর্যন্ত</span>`;
    if (l.status === 'due') return `<span class="pill p-warn">${l.daysLeft} দিন বাকি</span>`;
    if (l.status === 'grace') return `<span class="pill p-bad">মেয়াদ শেষ · ${fmtDay(l.graceUntil)} পর্যন্ত চালু</span>`;
    return '<span class="pill p-bad">বন্ধ (মেয়াদ শেষ)</span>';
  }
  /** Banner for hotel staff when the subscription is about to end or has ended. */
  function licenseBanner(l, phone) {
    if (!l || l.paidUntil == null || l.status === 'ok') return '';
    const call = phone ? ` নবায়নের জন্য যোগাযোগ: <b>${esc(phone)}</b>` : '';
    if (l.status === 'due') return `<div class="warnbox">⏳ আপনার অতিথি টিভি সেবার মেয়াদ ${fmtDay(l.paidUntil)} তারিখে শেষ হবে (${l.daysLeft} দিন বাকি)।${call}</div>`;
    if (l.status === 'grace') return `<div class="alert">⚠ সেবার মেয়াদ ${fmtDay(l.paidUntil)} তারিখে শেষ হয়েছে। ${fmtDay(l.graceUntil)} তারিখের পর অ্যাডমিন প্যানেল আর রুম সার্ভিস অর্ডার বন্ধ হয়ে যাবে।${call}</div>`;
    return '';
  }
  function showExpired(msg) {
    $('#page').innerHTML = `<div class="card" style="max-width:560px;margin:40px auto;text-align:center">
      <div style="font-size:46px">⏳</div><h2>সেবার মেয়াদ শেষ</h2><p>${esc(msg)}</p>
      <p class="muted">টিভিগুলো হোটেলের স্ক্রিন দেখাতে থাকবে, কিন্তু রুম সার্ভিস অর্ডার আর এই প্যানেল নবায়নের পর আবার চালু হবে। সব তথ্য নিরাপদে থাকবে।</p></div>`;
  }

  // ---------------------------------------------------------------- dialog
  function dialog(title, bodyHtml, okText = 'সেভ') {
    const dlg = $('#dlg'), form = $('#dlg-form');
    form.innerHTML = `<h3>${esc(title)}</h3>${bodyHtml}
      <div class="dlg-actions"><button class="btn" value="cancel" formnovalidate>বাতিল</button><button class="btn primary" value="ok">${esc(okText)}</button></div>`;
    dlg.showModal();
    return new Promise((resolve) => {
      dlg.addEventListener('close', function h() {
        dlg.removeEventListener('close', h);
        if (dlg.returnValue !== 'ok') return resolve(null);
        resolve(Object.fromEntries(new FormData(form).entries()));
      });
    });
  }
  const confirmBox = async (msg, okText = 'হ্যাঁ') => (await dialog(msg, '', okText)) !== null;

  // ---------------------------------------------------------------- auth
  function showLogin() {
    $('#app').classList.add('hidden');
    $('#login').classList.remove('hidden');
    if (adminWs) { try { adminWs.close(); } catch (e) { /* ignore */ } }
  }
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target).entries());
    try {
      await api('/login', { method: 'POST', body: f });
      $('#login-err').textContent = '';
      e.target.reset();
      start();
    } catch (err) { $('#login-err').textContent = err.message; }
  });
  $('#logout-btn').onclick = guard(async () => { await api('/logout', { method: 'POST' }); showLogin(); });
  $('#pw-btn').onclick = guard(async () => {
    const v = await dialog('পাসওয়ার্ড বদলান', `
      <label>বর্তমান পাসওয়ার্ড<input type="password" name="current" required></label>
      <label>নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)<input type="password" name="next" minlength="6" required></label>`);
    if (!v) return;
    await api('/me/password', { method: 'POST', body: v });
    toast('পাসওয়ার্ড বদলানো হয়েছে');
  });
  $('#menu-btn').onclick = () => $('#nav').classList.toggle('open');

  const isSuper = () => me && me.role === 'superadmin';
  const can = (p) => {
    if (!me) return false;
    const perms = me.perms || [];
    if (p === 'hotels' || p === 'apk') return perms.includes(p);
    if (isSuper() && !hotel) return false; // super admin must enter a hotel first
    return perms.includes('*') || perms.includes(p);
  };
  const KIND_NAMES = { hotel: '🏨 হোটেল', signage: '📺 ডিজিটাল সাইনেজ', showroom: '🛒 শোরুম ডেমো' };
  const kind = () => (hotel && hotel.kind) || 'hotel';
  const isHotel = () => kind() === 'hotel';
  const PAGES = [
    { id: 'hotels', label: '🏨 সব গ্রাহক', perm: 'hotels', render: pageHotels },
    { id: 'tokens', label: '🔑 টিভি টোকেন', perm: 'hotels', render: pageTokens },
    { id: 'brand', label: '🎨 ব্র্যান্ড', perm: 'hotels', render: pageBrand },
    { id: 'dashboard', label: 'ড্যাশবোর্ড', perm: 'dashboard', render: pageDashboard },
    { id: 'signage', label: '📺 সাইনেজ (প্লেলিস্ট)', perm: 'content', render: pageSignage, kinds: ['signage'] },
    { id: 'remote', label: '📱 রিমোট', perm: 'tv', render: pageRemote, kinds: ['signage', 'showroom'] },
    { id: 'queue', label: '🎫 টোকেন', perm: 'queue', render: pageQueue, kinds: ['signage'] },
    { id: 'showroom', label: '🛒 শোরুম ডেমো', perm: 'content', render: pageShowroom, kinds: ['showroom'] },
    { id: 'checkin', label: 'চেক-ইন', perm: 'checkin', render: pageCheckin, kinds: ['hotel'] },
    { id: 'bookings', label: '📅 বুকিং', perm: 'checkin', render: pageBookings, kinds: ['hotel'] },
    { id: 'checkout', label: 'চেক-আউট', perm: 'checkin', render: pageCheckout, kinds: ['hotel'] },
    { id: 'orders', label: 'অর্ডার', perm: 'orders.view', render: pageOrders, count: () => activeOrderCount, kinds: ['hotel'] },
    { id: 'housekeeping', label: '🧹 হাউসকিপিং', perm: 'housekeeping', render: pageHousekeeping, count: () => hkNewCount, kinds: ['hotel'] },
    { id: 'store', label: '🏪 আমার দোকান', perm: 'content', render: pageStore, kinds: ['signage'] },
    { id: 'notices', label: 'বার্তা ও নোটিশ', perm: 'notices', render: pageNotices, kinds: ['hotel', 'showroom'] },
    { id: 'menu', label: 'রুম সার্ভিস মেনু', perm: 'menu', render: pageMenu, kinds: ['hotel'] },
    { id: 'content', label: 'কনটেন্ট', perm: 'content', render: pageContent, kinds: ['hotel', 'showroom'] },
    { id: 'tv', label: 'টিভি নিয়ন্ত্রণ', perm: 'tv', render: pageTv },
    { id: 'reports', label: 'রিপোর্ট ও ইনভয়েস', perm: 'reports', render: pageReports, kinds: ['hotel'] },
    { id: 'users', label: 'ইউজার ও লগ', perm: 'users', render: pageUsers }
  ];
  const pageOk = (p) => can(p.perm) && (!p.kinds || !hotel || p.kinds.includes(kind()));
  // menu groups and icons (labels that start with their own emoji keep it)
  const NAV_GROUP = { hotels: 'অ্যাডমিন', tokens: 'অ্যাডমিন', brand: 'অ্যাডমিন', store: 'টুলস', queue: 'টুলস', notices: 'টুলস', menu: 'টুলস', content: 'টুলস', reports: 'টুলস', tv: 'সেটিংস', users: 'সেটিংস' };
  const NAV_ICON = { dashboard: '🏠', checkin: '🛎️', checkout: '🧾', orders: '🍽️', notices: '💬', menu: '📖', content: '🗂️', tv: '🖥️', reports: '📊', users: '👥' };

  /** phones: the most used pages as big buttons at the bottom; "More" opens the full menu */
  function renderBottomBar() {
    let bar = $('#bnav');
    if (!bar) { bar = document.createElement('nav'); bar.id = 'bnav'; bar.className = 'bnav'; bar.setAttribute('data-notr', ''); $('#app').appendChild(bar);
      bar.addEventListener('click', (e) => {
        const b = e.target.closest('[data-bn]'); if (!b) return;
        const k = b.dataset.bn;
        if (k === 'more') { e.preventDefault(); $('#nav').classList.toggle('open'); return; }
        $('#nav').classList.remove('open');
        if (k === 'now') { e.preventDefault(); goShowNow(); }
      }); }
    const has = (id) => PAGES.some((p) => p.id === id && pageOk(p));
    const items = !hotel ? [['hotels', '🏨', L('গ্রাহক', 'Customers')], ['tokens', '🔑', L('টোকেন', 'Tokens')], ['brand', '🎨', L('ব্র্যান্ড', 'Brand')]]
      : isHotel() ? [['dashboard', '🏠', L('হোম', 'Home')], ['checkin', '🛎️', L('চেক-ইন', 'Check-in')], ['orders', '🍽️', L('অর্ডার', 'Orders'), activeOrderCount], ['housekeeping', '🧹', L('হাউসকিপিং', 'Service'), hkNewCount]]
        : [['dashboard', '🏠', L('হোম', 'Home')], ['signage', '🎞️', L('কনটেন্ট', 'Content')], ['now', '📢', L('এখনই', 'Show now')], ['remote', '📱', L('রিমোট', 'Remote')]];
    const show = items.filter(([id]) => (id === 'now' ? can('content') && has('signage') : has(id))).slice(0, 4);
    bar.innerHTML = show.map(([id, ic, t, n]) => `<a href="#${id === 'now' ? 'signage' : id}" data-bn="${id}" class="${id === current ? 'on' : ''}"><span class="bn-ic">${ic}${n ? `<i>${n}</i>` : ''}</span><span>${esc(t)}</span></a>`).join('')
      + `<a href="#" data-bn="more"><span class="bn-ic">☰</span><span>${L('আরও', 'More')}</span></a>`;
    document.body.classList.toggle('has-bnav', show.length > 0);
  }

  function renderNav() {
    renderBottomBar();
    let grp = '';
    const ORDER = ['অ্যাডমিন', 'প্রধান', 'টুলস', 'সেটিংস'], gOf = (p) => NAV_GROUP[p.id] || 'প্রধান';
    $('#nav').innerHTML = PAGES.filter(pageOk).map((p, i) => [p, i]).sort((a, b) => ORDER.indexOf(gOf(a[0])) - ORDER.indexOf(gOf(b[0])) || a[1] - b[1]).map(([p]) => {
      const c = p.count ? p.count() : 0, g = NAV_GROUP[p.id] || 'প্রধান';
      const head = g !== grp ? `<div class="nav-grp" data-notr>${esc(window.adminTr ? window.adminTr(g) : g)}</div>` : '';
      grp = g;
      // the label in the panel's language, its own leading emoji moved into the icon column
      const lb = window.adminTr ? window.adminTr(p.label) : p.label;
      const m = /^(\p{Extended_Pictographic}\uFE0F?)\s*(.*)$/u.exec(lb);
      const ic = NAV_ICON[p.id] || (m ? m[1] : ''), txt = m && !NAV_ICON[p.id] ? m[2] : lb;
      return `${head}<a href="#${p.id}" class="${p.id === current ? 'on' : ''}"><span class="nav-ic">${ic}</span><span class="nav-l" data-notr>${esc(txt)}</span>${c ? `<span class="count">${c}</span>` : ''}</a>`;
    }).join('');
  }

  async function go(id) {
    const page = PAGES.find((p) => p.id === id && pageOk(p)) || PAGES.find(pageOk);
    current = page.id;
    renderNav();
    $('#nav').classList.remove('open');
    // Draw into a fresh box and show it only if no newer page was requested meanwhile
    // (a live update can start a slow render that would otherwise overwrite the page the user moved to).
    const seq = ++goSeq;
    const box = document.createElement('div');
    try { await page.render(box); } catch (e) { box.innerHTML = `<div class="alert">${esc(e.message)}</div>`; }
    if (seq !== goSeq) return;
    if (page.id !== 'hotels' && license) box.insertAdjacentHTML('afterbegin', licenseBanner(license, supportPhone));
    if (!(license && license.status === 'expired' && !isSuper())) { $('#page').replaceChildren(box); if (offBar) $('#page').prepend(offBar); }
  }
  let goSeq = 0;
  window.addEventListener('hashchange', () => {
    if (current === 'signage' && window.sgDirty && location.hash.slice(1) !== 'signage') {
      if (!confirm('সাইনেজের কিছু বদল এখনো সেভ হয়নি। সেভ না করে চলে যাবেন?')) { history.replaceState(null, '', '#signage'); return; }
      window.sgDirty = false;
    }
    go(location.hash.slice(1));
  });
  window.addEventListener('beforeunload', (e) => { if (current === 'signage' && window.sgDirty) { e.preventDefault(); e.returnValue = ''; } });

  /** white-label: the server's own name, logo, icon and colour in the places the text layer does not reach */
  function applyBrand() {
    const b = window.BRAND; if (!b) return;
    const sw = (el) => { if (el && window.adminBrand) el.innerHTML = window.adminBrand(el.innerHTML); };
    $$('[data-notr]').forEach((e) => { if (/অতিথি|Atithi/.test(e.textContent)) e.textContent = window.adminBrand(e.textContent); });
    if (b.mark) $$('img.logo-mark').forEach((i) => { i.src = b.mark; });
    if (b.logo) $$('img.login-logo').forEach((i) => { i.src = b.logo; i.alt = b.en; });
    document.title = window.adminBrand(document.title);
    if (b.color) { document.documentElement.style.setProperty('--accent', b.color); const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', b.color); }
    sw(null);
  }
  // English panel: the sign-in title in English only
  if (window.ADMIN_LANG === 'en') { const h1 = document.querySelector('.login-card h1'); const en = h1 && h1.querySelector('.muted'); if (en) { h1.textContent = en.textContent; } }
  applyBrand();

  async function start() {
    const r = await api('/me');
    me = r.user; warnings = r.warnings || {}; standalone = !!r.standalone;
    license = r.license || null; supportPhone = r.supportPhone || '';
    hotel = r.hotel || null;
    // signage / showroom accounts say "screen" instead of "TV" everywhere (i18n.js does the wording)
    window.ADMIN_SCREEN = !!hotel && kind() !== 'hotel';
    if (window.ADMIN_SCREEN) {
      const lg = $('#app .logo');
      if (lg) lg.innerHTML = '<img src="mark.webp" alt="" class="logo-mark"><span data-notr>অতিথি সাইনেজ</span> <span class="muted" data-notr>Atithi Signage</span>';
      document.title = 'Atithi Signage';
    }
    applyBrand();
    if (window.adminScreenOn) window.adminScreenOn();
    $('#who').textContent = `${hotel ? hotel.name + ' · ' : ''}${me.displayName || me.username} · ${roleName(me.role)}`;
    $('#login').classList.add('hidden');
    $('#app').classList.remove('hidden');
    if (standalone) startPolling(); else connectWs();
    if (window.ADMIN_SCREEN) { offlineWatch(); setInterval(offlineWatch, 60000); }
    refreshOrderCount();
    refreshHkCount();
    const phoneStart = hotel && kind() !== 'hotel' && can('tv') && (window.innerWidth < 760 || /[?&]app=1/.test(location.search));
    go(location.hash.slice(1) || (isSuper() && !hotel ? 'hotels' : phoneStart ? 'remote' : 'dashboard'));
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  const ROLES = { manager: 'ম্যানেজার / মালিক', reception: 'রিসেপশন', kitchen: 'কিচেন / রুম সার্ভিস', technician: 'টেকনিশিয়ান', housekeeping: 'হাউসকিপিং' };
  const roleName = (r) => (r === 'superadmin' ? 'সুপার অ্যাডমিন' : ROLES[r] || r);

  async function refreshOrderCount() {
    if (!can('orders.view')) return;
    try { activeOrderCount = (await api('/orders?scope=active')).orders.filter((o) => o.status === 'new').length; renderNav(); } catch (e) { /* ignore */ }
  }

  // ---------------------------------------------------------------- realtime
  let adminWs = null;
  // screens offline for more than 10 minutes: a red bar on top of every page, and (if allowed) a browser notification
  const offTold = new Set();
  let offBar = null; // kept across pages: go() puts it back on top of each new page
  async function offlineWatch() {
    if (!can('dashboard')) return;
    let d; try { d = await api('/dashboard'); } catch (e) { return; }
    const t = Date.now();
    const off = d.rooms.filter((r) => r.tv === 'offline' && r.lastSeen && t - r.lastSeen > 10 * 60000);
    let bar = offBar;
    if (!off.length) { if (bar) bar.remove(); offBar = null; offTold.clear(); return; }
    if (!bar) { bar = offBar = document.createElement('div'); bar.id = 'offbar'; }
    if (!bar.isConnected) $('#page').prepend(bar);
    const mins = (r) => Math.round((t - r.lastSeen) / 60000);
    const age = (r) => (mins(r) >= 120 ? Math.round(mins(r) / 60) + ' ঘণ্টা' : mins(r) + ' মিনিট');
    bar.innerHTML = `⚠ <b>${off.length}টা স্ক্রিন বন্ধ / অফলাইন:</b> ${off.slice(0, 6).map((r) => `<span>স্ক্রিন ${esc(r.number)}${r.floor ? ' (' + esc(r.floor) + ')' : ''} — ${age(r)}</span>`).join(' · ')}${off.length > 6 ? ' …' : ''}
      <button type="button" class="btn sm" id="off-see">দেখুন</button>${'Notification' in window && Notification.permission === 'default' ? '<button type="button" class="btn sm" id="off-notif">🔔 নোটিফিকেশন চালু</button>' : ''}`;
    $('#off-see', bar).onclick = () => go('signage');
    const nb = $('#off-notif', bar); if (nb) nb.onclick = () => Notification.requestPermission().then(() => offlineWatch());
    const fresh = off.filter((r) => !offTold.has(r.number));
    fresh.forEach((r) => offTold.add(r.number));
    for (const n of [...offTold]) if (!off.some((r) => r.number === n)) offTold.delete(n);
    if (fresh.length && 'Notification' in window && Notification.permission === 'granted') {
      try { new Notification('স্ক্রিন অফলাইন', { body: fresh.map((r) => `স্ক্রিন ${r.number}${r.floor ? ' (' + r.floor + ')' : ''} — ${age(r)}`).join(', ') }); } catch (e) { /* not on this phone */ }
    }
  }

  function connectWs() {
    const url = location.origin.replace(/^http/, 'ws') + '/ws/admin';
    adminWs = new WebSocket(url);
    const me2 = adminWs;
    adminWs.onopen = () => $('#live').classList.add('on');
    adminWs.onclose = () => {
      $('#live').classList.remove('on');
      if (me2 === adminWs && !$('#app').classList.contains('hidden')) setTimeout(connectWs, 4000);
    };
    adminWs.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.type === 'order.new') {
        ding();
        toast(`🔔 রুম ${m.order.room} থেকে নতুন অর্ডার — ${taka(m.order.total)}`, 6000);
        if (slipAuto() && can('orders.view')) printOrderBills(m.order).catch(() => {});
        refreshOrderCount();
        if (current === 'orders' || current === 'dashboard') go(current);
      } else if (m.type === 'order.updated') {
        refreshOrderCount();
        if (current === 'orders') go(current);
      } else if (m.type === 'queue') {
        if (queueView) queueView(m.queue);
      } else if (m.type === 'rooms.changed' || m.type === 'tick' || m.type === 'screenshot') {
        if (current === 'dashboard') debounceDash();
      } else if (m.type === 'alert') {
        if (String(m.kind || '').startsWith('booking') || m.kind === 'wakeup' || m.kind === 'service_late') ding();
        if (m.kind === 'service_late' || m.kind === 'wakeup') hkRefreshSoon();
        toast(`⚠ ${m.room ? 'রুম ' + m.room + ': ' : ''}${m.message}`, String(m.kind || '').startsWith('booking') ? 15000 : 7000);
        if (current === 'bookings') go('bookings');
        if (current === 'dashboard') debounceDash();
      } else if (m.type === 'service.new') {
        if (can('housekeeping')) {
          ding();
          const q = m.request;
          toast(`🛎 রুম ${q.room}: ${q.label}${q.detail ? ' · ' + q.detail : ''}${q.qty > 1 ? ' × ' + q.qty : ''}`, 7000);
          refreshHkCount();
          hkRefreshSoon();
        }
      } else if (m.type === 'service.changed') {
        if (can('housekeeping')) { refreshHkCount(); hkRefreshSoon(); }
      } else if (m.type === 'bookings.changed') {
        if (current === 'bookings' && !document.querySelector('#bk-form:not(.hidden)')) go('bookings');
      } else if (m.type === 'command.result') {
        toast(`রুম ${m.room}: ${m.ok ? '✔' : '✖'} ${m.message || ''}`, 4000);
      }
    };
  }
  // Standalone mode: check every 5 s for new orders and refresh the live pages.
  let pollTimer = null;
  function startPolling() {
    clearInterval(pollTimer);
    $('#live').classList.add('on');
    let lastIds = null;
    let lastHk = null;
    pollTimer = setInterval(async () => {
      if ($('#app').classList.contains('hidden')) return clearInterval(pollTimer);
      try {
        if (can('housekeeping') && isHotel()) {
          const { requests } = await api('/housekeeping');
          const ids = requests.filter((q) => q.status === 'new').map((q) => q.id);
          if (lastHk && ids.some((id) => !lastHk.includes(id))) { ding(); toast('🛎 নতুন সেবা অনুরোধ', 6000); }
          if (lastHk && ids.join() !== lastHk.join()) hkRefreshSoon();
          lastHk = ids; hkNewCount = ids.length; renderNav();
        }
        if (can('orders.view')) {
          const { orders } = await api('/orders?scope=active');
          const ids = orders.filter((o) => o.status === 'new').map((o) => o.id);
          const fresh = lastIds ? orders.filter((o) => o.status === 'new' && !lastIds.includes(o.id)) : [];
          lastIds = ids;
          activeOrderCount = ids.length;
          renderNav();
          if (fresh.length) {
            ding();
            toast(`🔔 রুম ${fresh[0].room} থেকে নতুন অর্ডার — ${taka(fresh[0].total)}`, 6000);
            if (current === 'orders') go('orders');
          }
        }
        if (current === 'dashboard') go('dashboard');
        $('#live').classList.add('on');
      } catch (e) { $('#live').classList.remove('on'); }
    }, 5000);
  }

  let dashT = null;
  const debounceDash = () => { clearTimeout(dashT); dashT = setTimeout(() => current === 'dashboard' && go('dashboard'), 800); };

  // ---------------------------------------------------------------- pages
  async function pageHotels(el) {
    const { hotels, current, platform } = await api('/hotels');
    const totals = hotels.reduce((t, h) => ({ tvs: t.tvs + h.tvs, on: t.on + h.tvsOnline, guests: t.guests + h.guests }), { tvs: 0, on: 0, guests: 0 });
    const monthly = hotels.filter((h) => h.active).reduce((t, h) => t + (h.license.fee || 0), 0);
    const due = hotels.filter((h) => h.active && ['due', 'grace', 'expired'].includes(h.license.status)).length;
    el.innerHTML = `<h2>সব গ্রাহক</h2>
      ${current ? '' : `<div class="warnbox">👉 ড্যাশবোর্ড, চেক-ইন, কনটেন্ট, সাইনেজ, টিভি নিয়ন্ত্রণ ইত্যাদি পাতা দেখতে নিচের তালিকা থেকে কোনো গ্রাহকের <b>“ঢুকুন”</b> চাপুন। তখন বাম মেনুতে (ফোনে ☰) ওই গ্রাহকের সব পাতা আসবে।</div>`}
      <div class="stats">
        <div class="stat"><div class="v">${hotels.length}</div><div class="k">গ্রাহক</div></div>
        <div class="stat"><div class="v">${totals.on}/${totals.tvs}</div><div class="k">টিভি অনলাইন</div></div>
        <div class="stat"><div class="v">${totals.guests}</div><div class="k">রুমে অতিথি</div></div>
        <div class="stat"><div class="v">${taka(monthly)}</div><div class="k">মাসিক আয় (চালু গ্রাহক)</div></div>
        <div class="stat"><div class="v" style="color:${due ? 'var(--bad)' : 'inherit'}">${due}</div><div class="k">বকেয়া / মেয়াদ শেষের পথে</div></div>
      </div>
      <div class="card table-wrap"><table class="cust-table">
        <tr><th>গ্রাহক</th><th>টিভি কোড</th><th>ম্যানেজার</th><th class="num">রুম</th><th class="num">টিভি (অন/মোট)</th><th class="num">অতিথি</th><th>প্যাকেজ</th><th>মেয়াদ</th><th>অবস্থা</th><th></th></tr>
        ${hotels.map((h) => `<tr>
          <td><b>${esc(h.name)}</b>${h.id === current ? ' <span class="pill p-info">এখন খোলা</span>' : ''}<div style="font-size:12px">${KIND_NAMES[h.kind || 'hotel']}</div><div class="muted" style="font-size:12px">${esc(h.note || '')}</div></td>
          <td data-l="টিভি কোড"><code style="font-size:16px;letter-spacing:.08em">${esc(h.code)}</code></td>
          <td data-l="ম্যানেজার">${h.managers.map(esc).join(', ') || '<span class="muted">—</span>'}</td>
          <td class="num" data-l="রুম/স্ক্রিন">${h.rooms}</td><td class="num" data-l="টিভি অন/মোট">${h.tvsOnline}/${h.tvs}</td><td class="num" data-l="অতিথি">${h.guests}</td>
          <td data-l="প্যাকেজ">${esc(h.license.plan || '—')}<div class="muted" style="font-size:12px">${h.license.fee ? taka(h.license.fee) + '/মাস' : 'ফি নেই'}</div></td>
          <td data-l="মেয়াদ">${licensePill(h.license)}</td>
          <td data-l="অবস্থা">${h.active ? '<span class="pill p-ok">চালু</span>' : '<span class="pill p-bad">বন্ধ</span>'}</td>
          <td class="cust-actions"><button class="btn sm primary" data-enter="${h.id}">ঢুকুন</button>
            <button class="btn sm" data-demo="${h.id}">🔗 ডেমো লিংক</button>
            <button class="btn sm" data-tok="${h.id}">🔑 টোকেন</button>
            <button class="btn sm" data-pay="${h.id}">💳 পেমেন্ট</button>
            <button class="btn sm" data-hist="${h.id}">হিসাব</button>
            <button class="btn sm" data-edit="${h.id}">বদলান</button>
            <button class="btn sm danger" data-hdel="${h.id}" title="স্থায়ীভাবে মুছুন">🗑</button></td></tr>`).join('')}
      </table></div>
      <form class="card" id="hf"><h3>নতুন গ্রাহক খুলুন</h3>
        <div class="grid2">
          <label>ধরন<select name="kind" id="hf-kind"><option value="hotel">${KIND_NAMES.hotel} — রুমের টিভি</option><option value="signage">${KIND_NAMES.signage} — দোকান/রেস্টুরেন্টের স্ক্রিন</option><option value="showroom">${KIND_NAMES.showroom} — শোরুমের ডেমো টিভি</option></select></label>
          <label>নাম<input name="name" required maxlength="80" placeholder="যেমন: হোটেল সী ভিউ / ক্যাফে ঢাকা / Rangs শোরুম, গুলশান"></label>
          <label id="hf-rooms-l">রুম নম্বর (রেঞ্জ, কমা দিয়ে)<input name="rooms" value="101-110, 201-210" placeholder="101-110, 201-210, 301"></label>
          <label>মালিক/ম্যানেজারের ইউজারনেম<input name="managerUsername" required pattern="[a-zA-Z0-9_.\-]{3,30}" placeholder="যেমন: seaview"></label>
          <label>পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)<input name="managerPassword" required minlength="6"></label>
          <label>মালিকের নাম<input name="managerName" placeholder="ঐচ্ছিক"></label>
          <label>নোট (ফোন, ঠিকানা)<input name="note" maxlength="200"></label>
          <label>প্যাকেজের নাম<input name="plan" maxlength="40" placeholder="যেমন: স্ট্যান্ডার্ড, ২০ টিভি"></label>
          <label>মাসিক ফি (৳)<input name="fee" type="number" min="0" placeholder="যেমন: 3000"></label>
          <label>প্রথম মেয়াদ (দিন) — খালি রাখলে সীমাহীন<input name="trialDays" type="number" min="1" max="3660" value="30"></label>
        </div>
        <div style="margin-top:12px"><button class="btn primary">হোটেল খুলুন</button></div>
        <p class="muted">হোটেল খুললে নিজে থেকেই রুম, নমুনা মেনু আর একটা টিভি কোড তৈরি হয়। মালিককে ইউজারনেম, পাসওয়ার্ড আর অ্যাডমিন প্যানেলের ঠিকানা দিন; টিভি বসানোর সময় টিভি-অ্যাডমিনে টিভি কোড দিতে হবে।</p>
      </form>
      <div class="card" id="leads"><h3>🌐 ওয়েবসাইটের ডেমো অনুরোধ</h3><p class="muted">লোড হচ্ছে…</p></div>
      <div class="card" id="bk"><h3>ব্যাকআপ</h3><p class="muted">লোড হচ্ছে…</p></div>
      <form class="card" id="pf"><h3>সাপোর্ট নম্বর</h3>
        <div class="row"><label>হোটেলের মেয়াদ শেষের বার্তায় এই নম্বর দেখাবে<input name="supportPhone" value="${esc(platform?.supportPhone || '')}" maxlength="40"></label>
        <button class="btn">সেভ</button></div></form>
      ${can('apk') ? '<p class="muted">সব হোটেলের জন্য একটাই APK — নতুন ভার্সন আপলোড করতে যেকোনো হোটেলে ঢুকে “টিভি নিয়ন্ত্রণ” পাতায় যান।</p>' : ''}`;
    $('#hf', el).onsubmit = guard(async (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target).entries());
      const r = await api('/hotels', { method: 'POST', body: v });
      await dialog(`✔ ${r.hotel.name} খোলা হয়েছে`, `<p>মালিককে এগুলো দিন:</p>
        <div class="card" style="margin:0"><div>অ্যাডমিন প্যানেল: <b>${esc(location.origin)}/admin/</b></div>
        <div>ইউজারনেম: <b>${esc(v.managerUsername)}</b></div><div>পাসওয়ার্ড: <b>${esc(v.managerPassword)}</b></div>
        </div><p class="muted">প্রতিটি টিভির জন্য ৬ অঙ্কের টোকেন লাগবে — “🔑 টিভি টোকেন” পাতা থেকে বানিয়ে টেকনিশিয়ানকে দিন।</p>`, 'টোকেন বানাতে যান');
      sessionStorage.setItem('tokHotel', r.hotel.id);
      location.hash = 'tokens';
    });
    const showLeads = () => api('/leads').then(({ leads }) => {
      const open = leads.filter((l) => !l.done).length;
      const link = (c) => (/@/.test(c) ? `<a href="mailto:${esc(c)}">${esc(c)}</a>` : /^[+\d\s-]{6,}$/.test(c) ? `<a href="tel:${esc(c.replace(/\s/g, ''))}">${esc(c)}</a>` : esc(c));
      $('#leads', el).innerHTML = `<h3>🌐 ওয়েবসাইটের ডেমো অনুরোধ ${open ? `<span class="pill p-warn">${open}টি নতুন</span>` : ''}</h3>
        <p class="muted">atithitv.com-এর “ফ্রি ডেমো” ফর্ম থেকে আসা অনুরোধ। যোগাযোগ শেষ হলে “হয়ে গেছে” চাপুন।</p>
        ${leads.length ? `<div class="table-wrap"><table><tr><th>সময়</th><th>নাম</th><th>হোটেল / প্রতিষ্ঠান</th><th>ফোন / ইমেইল</th><th>শহর</th><th>বার্তা</th><th></th></tr>
        ${leads.map((l) => `<tr style="${l.done ? 'opacity:.55' : ''}"><td>${fmtDT(l.created_at)}</td><td><b>${esc(l.name)}</b></td><td>${esc(l.business)}</td>
          <td>${link(l.contact)}</td><td>${esc(l.city)}</td><td style="max-width:320px">${esc(l.message)}</td>
          <td><button class="btn sm" data-lead="${l.id}" data-done="${l.done ? 0 : 1}">${l.done ? 'আবার খুলুন' : '✔ হয়ে গেছে'}</button></td></tr>`).join('')}</table></div>`
          : '<p class="muted">এখনো কোনো অনুরোধ আসেনি।</p>'}`;
      $$('[data-lead]', el).forEach((b) => { b.onclick = guard(async () => { await api(`/leads/${b.dataset.lead}`, { method: 'POST', body: { done: b.dataset.done === '1' } }); showLeads(); }); });
    }).catch((e) => { $('#leads', el).innerHTML = `<h3>🌐 ওয়েবসাইটের ডেমো অনুরোধ</h3><div class="alert">${esc(e.message)}</div>`; });
    showLeads();
    showBackups(el);
    $('#hf-kind', el).onchange = (e) => {
      const k = e.target.value;
      $('#hf-rooms-l', el).firstChild.textContent = k === 'hotel' ? 'রুম নম্বর (রেঞ্জ, কমা দিয়ে)' : 'স্ক্রিন নম্বর (যেমন 1-6)';
      $('[name=rooms]', el).value = k === 'hotel' ? '101-110, 201-210' : k === 'signage' ? '1-4' : '1-10';
    };
    $('#pf', el).onsubmit = guard(async (e) => {
      e.preventDefault();
      await api('/platform', { method: 'PUT', body: Object.fromEntries(new FormData(e.target).entries()) });
      toast('✔ সেভ হয়েছে');
    });
    $$('[data-tok]', el).forEach((b) => { b.onclick = () => { sessionStorage.setItem('tokHotel', b.dataset.tok); location.hash = 'tokens'; }; });
    // Live demo in the hotel owner's own browser: the guest screen + on-screen remote, and a ready WhatsApp message.
    $$('[data-demo]', el).forEach((b) => {
      b.onclick = guard(async () => {
        const h = hotels.find((x) => x.id === Number(b.dataset.demo));
        await api(`/hotels/${h.id}/enter`, { method: 'POST' });
        const { rooms } = await api('/rooms');
        await api('/hotels/leave', { method: 'POST' });
        const room = (rooms[0] && rooms[0].number) || '101';
        const demoToken = (await api(`/hotels/${h.id}/demo-token`, { method: 'POST' })).token;
        const link = `${location.origin}/demo/?hotel=${demoToken}&room=${encodeURIComponent(room)}`;
        const who = h.managers[0] ? `ইউজারনেম: ${h.managers[0]}\nপাসওয়ার্ড: (আলাদা করে দেওয়া)` : 'ইউজারনেম ও পাসওয়ার্ড: (আলাদা করে দেওয়া)';
        const msg = `আসসালামু আলাইকুম। ${h.name}-এর জন্য অতিথি টিভির লাইভ ডেমো তৈরি:\n\n` +
          `১) টিভির স্ক্রিন — ল্যাপটপে খুলুন:\n${link}\n\n` +
          `২) এডমিন প্যানেল — ফোনে খুলুন:\n${location.origin}/admin/\n${who}\n\n` +
          `এডমিন থেকে চেক-ইন বা নোটিশ দিলে টিভির স্ক্রিনে সাথে সাথে দেখবেন। ল্যাপটপের তীর বোতাম দিয়ে রিমোটের মতো চালাতে পারবেন।\n` +
          `প্রশ্ন থাকলে: ${supportPhone || ''}`;
        const d = dialog(`ডেমো লিংক: ${h.name}`, `
          <p class="muted">হোটেল মালিককে এই মেসেজ পাঠান। লিংক খুললে তার ল্যাপটপে হোটেলের টিভি স্ক্রিন আর একটা রিমোট আসবে — টিভি বা অ্যাপ লাগবে না।
          ${h.license.paidUntil == null ? '' : `মেয়াদ: ${fmtDay(h.license.paidUntil)} পর্যন্ত।`}</p>
          <label>লিংক<input value="${esc(link)}" readonly></label>
          <label>মেসেজ<textarea rows="10" readonly id="demo-msg">${esc(msg)}</textarea></label>
          <div class="row" style="margin-top:8px"><button type="button" class="btn" id="demo-copy">📋 মেসেজ কপি</button>
          <a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">WhatsApp-এ পাঠান</a>
          <a class="btn" target="_blank" rel="noopener" href="${esc(link)}">নিজে খুলে দেখুন</a></div>`, 'বন্ধ করুন');
        $('#demo-copy').onclick = () => {
          const done = () => toast('✔ কপি হয়েছে');
          if (navigator.clipboard) navigator.clipboard.writeText(msg).then(done, () => { $('#demo-msg').select(); document.execCommand('copy'); done(); });
          else { $('#demo-msg').select(); document.execCommand('copy'); done(); }
        };
        await d;
      });
    });
    $$('[data-pay]', el).forEach((b) => {
      b.onclick = guard(async () => {
        const h = hotels.find((x) => x.id === Number(b.dataset.pay));
        const l = h.license;
        const v = await dialog(`পেমেন্ট নিন: ${h.name}`, `
          <p class="muted">বর্তমান মেয়াদ: ${l.paidUntil ? fmtDay(l.paidUntil) : 'সীমাহীন'} — নতুন মাস ${l.paidUntil && l.paidUntil > Date.now() ? 'এই তারিখের পর থেকে' : 'আজ থেকে'} যোগ হবে।</p>
          <div class="grid2"><label>কত মাসের<select name="months">${[1, 2, 3, 6, 12].map((m) => `<option value="${m}">${m} মাস</option>`).join('')}<option value="0">মেয়াদ বাড়াবেন না (শুধু টাকা জমা)</option></select></label>
          <label>টাকা (৳)<input name="amount" type="number" min="0" required value="${l.fee || ''}"></label></div>
          <label>নোট (বিকাশ/নগদ/ব্যাংক, ট্রানজেকশন আইডি)<input name="note" maxlength="200"></label>`, 'পেমেন্ট সেভ');
        if (!v) return;
        const r = await api(`/hotels/${h.id}/payments`, { method: 'POST', body: { amount: Number(v.amount), months: Number(v.months), note: v.note } });
        toast(`✔ পেমেন্ট সেভ হয়েছে — নতুন মেয়াদ ${fmtDay(r.license.paidUntil)}`, 5000);
        go('hotels');
      });
    });
    $$('[data-hist]', el).forEach((b) => {
      b.onclick = guard(async () => {
        const { hotel: h, payments } = await api(`/hotels/${b.dataset.hist}/payments`);
        const total = payments.reduce((t, p) => t + p.amount, 0);
        const rows = payments.map((p) => `<tr><td>${fmtDT(p.created_at)}</td><td class="num">${taka(p.amount)}</td><td>${p.months ? p.months + ' মাস' : '—'}</td>
          <td>${fmtDay(p.paid_until)}</td><td>${esc(p.note)}</td><td><button type="button" class="btn sm" data-rcpt="${p.id}">রসিদ</button></td></tr>`).join('');
        const dlgP = dialog(`হিসাব: ${h.name}`, `<p>মেয়াদ: ${licensePill(h.license)} · মোট জমা: <b>${taka(total)}</b></p>
          ${payments.length ? `<div class="table-wrap"><table><tr><th>তারিখ</th><th class="num">টাকা</th><th>মাস</th><th>মেয়াদ পর্যন্ত</th><th>নোট</th><th></th></tr>${rows}</table></div>` : '<p class="muted">এখনো কোনো পেমেন্ট নেই।</p>'}`, 'বন্ধ করুন');
        $$('#dlg-form [data-rcpt]').forEach((x) => {
          x.onclick = () => {
            const p = payments.find((y) => y.id === Number(x.dataset.rcpt));
            $('#dlg').close();
            printDoc(`পেমেন্ট রসিদ #${p.id}`, `<p>তারিখ: ${fmtDT(p.created_at)}</p>
              <table class="doc-table"><tr><th>হোটেল</th><td>${esc(h.name)} (${esc(h.code)})</td></tr><tr><th>প্যাকেজ</th><td>${esc(h.plan || '—')}</td></tr>
              <tr><th>টাকা</th><td><b>${taka(p.amount)}</b></td></tr><tr><th>মেয়াদ বাড়ানো</th><td>${p.months ? p.months + ' মাস' : '—'}</td></tr>
              <tr><th>নতুন মেয়াদ</th><td>${fmtDay(p.paid_until)} পর্যন্ত</td></tr><tr><th>নোট</th><td>${esc(p.note || '—')}</td></tr></table>
              <p class="muted" style="margin-top:30px">গ্রহণ করেছেন: ${esc(p.created_by || '')}</p>`,
              { hotelName: { bn: 'অতিথি টিভি', en: 'Atithi TV' }, address: 'atithitv.com', receptionPhone: supportPhone, invoiceFooter: 'অতিথি টিভি সেবা নেওয়ার জন্য ধন্যবাদ · Thank you' });
          };
        });
        await dlgP;
      });
    });
    $$('[data-enter]', el).forEach((b) => {
      b.onclick = guard(async () => {
        await api(`/hotels/${b.dataset.enter}/enter`, { method: 'POST' });
        location.hash = 'dashboard';
        location.reload();
      });
    });
    $$('[data-hdel]', el).forEach((b) => {
      b.onclick = guard(async () => {
        const h = hotels.find((x) => x.id === Number(b.dataset.hdel));
        const v = await dialog(`স্থায়ীভাবে মুছবেন: ${h.name}?`, `
          <div class="warnbox">⚠ এই কাস্টমারের অ্যাকাউন্ট, ইউজার, ${h.kind === 'hotel' ? 'রুম, অতিথি, অর্ডার, বিল, ইনভয়েস' : 'স্ক্রিন, প্লেলিস্ট, লেআউট, রিপোর্ট'} আর ভিডিও/ছবি সব মুছে যাবে, তার সব টিভি সাথে সাথে বিচ্ছিন্ন হবে। প্যানেল থেকে আর ফেরানো যাবে না।</div>
          <p class="muted">মোছার আগে সার্ভার নিজে থেকে পুরো একটা নিরাপত্তা কপি রাখবে (সুপার অ্যাডমিন → ব্যাকআপ থেকে ফেরানো যায়)। শুধু সাময়িকভাবে বন্ধ করতে চাইলে “বদলান” → “চালু” টিক তুলে দিন।</p>
          <label>নিশ্চিত করতে কাস্টমারের নাম হুবহু লিখুন: <b>${esc(h.name)}</b><input name="confirm" autocomplete="off" required></label>`, '🗑 স্থায়ীভাবে মুছুন');
        if (!v) return;
        if (String(v.confirm || '').trim() !== String(h.name).trim()) { toast('নাম মেলেনি — কিছু মোছা হয়নি'); return; }
        toast('মোছা হচ্ছে… (আগে নিরাপত্তা কপি তৈরি হচ্ছে)', 60000);
        const r = await api(`/hotels/${h.id}`, { method: 'DELETE', body: { confirm: v.confirm } });
        toast(`✔ “${h.name}” মুছে ফেলা হয়েছে${r.filesRemoved ? ` · ${r.filesRemoved}টা ফাইল` : ''}`);
        go('hotels');
      });
    });
    $$('[data-edit]', el).forEach((b) => {
      b.onclick = guard(async () => {
        const h = hotels.find((x) => x.id === Number(b.dataset.edit));
        const v = await dialog(`হোটেল: ${h.name}`, `
          <label>নাম<input name="name" value="${esc(h.name)}" required></label>
          <label>নোট<input name="note" value="${esc(h.note || '')}"></label>
          <label>ধরন<select name="kind">${Object.keys(KIND_NAMES).map((k) => `<option value="${k}" ${(h.kind || 'hotel') === k ? 'selected' : ''}>${KIND_NAMES[k]}</option>`).join('')}</select></label>
          <div class="grid2"><label>প্যাকেজের নাম<input name="plan" value="${esc(h.license.plan || '')}" maxlength="40"></label>
          <label>মাসিক ফি (৳)<input name="fee" type="number" min="0" value="${esc(h.license.fee || 0)}"></label></div>
          <label>মেয়াদ শেষের তারিখ (খালি = সীমাহীন; পেমেন্ট নিলে নিজে বাড়ে)<input name="paidUntil" type="date" value="${dayInput(h.license.paidUntil)}"></label>
          <label><span><input type="checkbox" name="active" style="width:auto" ${h.active ? 'checked' : ''}> চালু (বন্ধ করলে মালিক লগইন করতে পারবেন না, টিভি সংযোগ পাবে না)</span></label>
          <label>স্ক্রিনে বাধ্যতামূলক ওয়াটারমার্ক (খালি = নেই; গ্রাহক সরাতে পারবে না)<input name="wm" value="${esc(h.wm || '')}" maxlength="60" placeholder="যেমন: Powered by Atithi Signage — ট্রায়াল"></label>
          <label><span><input type="checkbox" name="newCode" style="width:auto"> নতুন টিভি কোড বানান (পুরোনো কোডের টিভিগুলো আবার সেট করতে হবে)</span></label>
          <p class="muted">মালিকের পাসওয়ার্ড বদলাতে: “ঢুকুন” → ইউজার ও লগ।</p>`);
        if (!v) return;
        await api(`/hotels/${h.id}`, { method: 'PUT', body: { name: v.name, note: v.note, active: !!v.active, newCode: !!v.newCode, kind: v.kind, plan: v.plan, fee: Number(v.fee) || 0, paidUntil: v.paidUntil || '', wm: v.wm || '' } });
        toast('✔ সেভ হয়েছে');
        go('hotels');
      });
    });
  }

  // ---------------------------------------------------------------- TV tokens (super admin)
  const TOK_ST = { new: ['অব্যবহৃত', 'p-info'], active: ['চালু', 'p-ok'], revoked: ['বন্ধ', 'p-mute'], expired: ['মেয়াদ শেষ', 'p-bad'] };
  // ---------------------------------------------------------------- backups (super admin)
  const kbOf = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
  function showBackups(el) {
    const box = $('#bk', el);
    api('/backups').then(({ files, safety, lastDownload, lastRestore, cloud }) => {
      const days = lastDownload ? Math.floor((Date.now() - lastDownload) / 86400000) : null;
      const cloudOk = cloud.configured && cloud.keyOk && cloud.lastOk && !cloud.lastError && Date.now() - cloud.lastOk < 2 * 86400000;
      const cloudHtml = !cloud.configured || !cloud.keyOk
        ? `<div class="warnbox">⚠ <b>ক্লাউড ব্যাকআপ চালু নেই।</b> ব্যাকআপ শুধু এই সার্ভারের ডিস্কে আছে — ডিস্ক নষ্ট হলে সব হারাবে।<br>
            Render → hotel-tv → <b>Environment</b>-এ এগুলো দিন: <code>BACKUP_S3_ENDPOINT</code>, <code>BACKUP_S3_BUCKET</code>, <code>BACKUP_S3_KEY_ID</code>, <code>BACKUP_S3_SECRET</code>, <code>BACKUP_ENCRYPT_KEY</code> (১৬+ অক্ষর)।
            ${cloud.configured && !cloud.keyOk ? '<br><b>BACKUP_ENCRYPT_KEY নেই বা ছোট</b> — চাবি ছাড়া ক্লাউডে পাঠানো হয় না।' : ''}</div>
           <button class="btn" id="bk-key" type="button">🔑 এনক্রিপশন চাবি বানান</button>`
        : `<div class="${cloudOk ? 'okbox' : 'warnbox'}" style="${cloudOk ? 'background:#e8f7ee;border:1px solid #9bd3b0;border-radius:10px;padding:10px 12px;margin:8px 0' : ''}">
            ${cloud.lastOk ? `☁ শেষ ক্লাউড ব্যাকআপ: <b>${fmtDT(cloud.lastOk)}</b> (${kbOf(cloud.lastSize || 0)}, এনক্রিপ্ট করা)` : '☁ এখনো ক্লাউডে কোনো ব্যাকআপ হয়নি।'}
            ${cloud.lastError ? `<br>❌ <b>শেষ চেষ্টা ব্যর্থ</b> (${fmtDT(cloud.lastTry)}): ${esc(cloud.lastError)}` : ''}
            <br><span class="muted">Bucket: ${esc(cloud.bucket)} · প্রতি রাত ৩টার পর নিজে হয় · শেষ ${cloud.keepDaily} দিন + ${cloud.keepMonthly} মাসের কপি থাকে</span></div>
           <div class="toolbar"><button class="btn primary" id="bk-cloud" type="button" ${cloud.running ? 'disabled' : ''}>☁ এখনই ক্লাউডে ব্যাকআপ</button>
             <button class="btn" id="bk-cloud-list" type="button">ক্লাউডের ব্যাকআপ দেখুন / ফেরান</button></div>
           <div id="bk-cloud-files"></div>`;
      box.innerHTML = `<h3>ব্যাকআপ</h3>
        ${lastRestore ? `<p class="muted">শেষ ফেরানো: ${fmtDT(lastRestore.at)} · ${esc(lastRestore.by || '')} · ${esc(lastRestore.from || '')}</p>` : ''}
        ${cloudHtml}
        <hr style="border:0;border-top:1px solid var(--line,#ddd);margin:14px 0">
        ${days == null || days >= 7 ? `<p class="muted">${days == null ? 'হাতে কখনো ব্যাকআপ ডাউনলোড করা হয়নি।' : `শেষ ডাউনলোড ${days} দিন আগে।`} মাঝে মাঝে নিজের কম্পিউটারেও একটা রাখুন।</p>`
          : `<p>শেষ ডাউনলোড: <b>${fmtDT(lastDownload)}</b></p>`}
        <div class="toolbar"><a class="btn" href="/api/backup" id="bk-dl">⬇ পূর্ণ ব্যাকআপ ডাউনলোড (সব হোটেলের তথ্য + ছবি)</a>
          <label class="btn" style="cursor:pointer">⤴ ফাইল থেকে ফেরান<input type="file" id="bk-file" accept=".gz,.tgz,.db,.atb" style="display:none"></label></div>
        <p class="muted">ফাইলে সব হোটেলের অতিথি, অর্ডার ও ইনভয়েসের তথ্য আছে — নিরাপদে রাখুন।</p>
        <details><summary>সার্ভারের নিজের দৈনিক কপি (শুধু ডাটাবেস, শেষ ১৪ দিন)${safety.length ? ' · ফেরানোর আগের কপি' : ''}</summary>
          ${files.length || safety.length ? `<div class="table-wrap"><table>
            ${safety.map((f) => `<tr><td>🛟 ফেরানোর আগের কপি<br><small>${esc(f.name)}</small></td><td>${fmtDT(f.at)}</td><td class="num">${kbOf(f.size)}</td>
              <td><a class="btn sm" href="/api/backups/${encodeURIComponent(f.name)}">ডাউনলোড</a> <button class="btn sm" data-rl="${esc(f.name)}">ফেরান</button></td></tr>`).join('')}
            ${files.map((f) => `<tr><td>${esc(f.name)}</td><td>${fmtDT(f.at)}</td><td class="num">${kbOf(f.size)}</td>
              <td><a class="btn sm" href="/api/backups/${encodeURIComponent(f.name)}">ডাউনলোড</a> <button class="btn sm" data-rl="${esc(f.name)}">ফেরান</button></td></tr>`).join('')}</table></div>` : '<p class="muted">এখনো নেই।</p>'}
        </details>`;
      $('#bk-dl', box).onclick = () => toast('ব্যাকআপ তৈরি হচ্ছে — কয়েক সেকেন্ডে ডাউনলোড শুরু হবে', 5000);
      $$('[data-rl]', box).forEach((b) => { b.onclick = guard(() => restoreFlow(api('/restore/from', { method: 'POST', body: { source: 'local', name: b.dataset.rl } }))); });
      $('#bk-file', box).onchange = guard(async (e) => {
        const f = e.target.files[0]; e.target.value = '';
        if (f) await restoreFlow(api(`/restore/upload?name=${encodeURIComponent(f.name)}`, { method: 'POST', body: f, raw: true }));
      });
      if ($('#bk-key', box)) $('#bk-key', box).onclick = () => {
        const a = new Uint8Array(24); crypto.getRandomValues(a);
        const key = Array.from(a, (x) => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'[x % 57]).join('');
        dialog('🔑 এনক্রিপশন চাবি', `<p>এই চাবিটা <b>শুধু আপনার ব্রাউজারে</b> বানানো হলো — সার্ভারে কোথাও যায়নি।</p>
          <p><input readonly value="${key}" style="font-family:monospace;font-size:16px;width:100%" onclick="this.select()"></p>
          <ol><li>Render → hotel-tv → Environment → <code>BACKUP_ENCRYPT_KEY</code> = এই চাবি।</li>
          <li><b>কাগজে লিখে বা পাসওয়ার্ড ম্যানেজারে আলাদা রাখুন।</b> চাবি হারালে ক্লাউডের ব্যাকআপ আর খোলা যাবে না।</li>
          <li>একবার বসানোর পর বদলাবেন না — বদলালে আগের ক্লাউড ব্যাকআপ নতুন চাবিতে খুলবে না।</li></ol>`, 'কপি করেছি');
      };
      if ($('#bk-cloud', box)) $('#bk-cloud', box).onclick = guard(async (e) => {
        e.target.disabled = true; e.target.textContent = '☁ পাঠানো হচ্ছে…';
        try { await api('/cloud-backups/run', { method: 'POST' }); toast('✔ ক্লাউডে ব্যাকআপ হয়েছে'); } finally { showBackups(el); }
      });
      if ($('#bk-cloud-list', box)) $('#bk-cloud-list', box).onclick = guard(async () => {
        const out = $('#bk-cloud-files', box);
        out.innerHTML = '<p class="muted">লোড হচ্ছে…</p>';
        const { files: cf } = await api('/cloud-backups');
        out.innerHTML = cf.length ? `<div class="table-wrap"><table><tr><th>ব্যাকআপ</th><th>ধরন</th><th>আকার</th><th></th></tr>
          ${cf.map((f) => `<tr><td>${esc(f.name)}</td><td>${f.kind === 'monthly' ? 'মাসিক' : 'দৈনিক'}</td><td class="num">${kbOf(f.size)}</td>
            <td><button class="btn sm" data-rc="${esc(f.key)}">ফেরান</button></td></tr>`).join('')}</table></div>` : '<p class="muted">ক্লাউডে এখনো কোনো ব্যাকআপ নেই।</p>';
        $$('[data-rc]', out).forEach((b) => { b.onclick = guard(() => restoreFlow(api('/restore/from', { method: 'POST', body: { source: 'cloud', name: b.dataset.rc } }))); });
      });
    }).catch((e) => { box.innerHTML = `<h3>ব্যাকআপ</h3><div class="alert">${esc(e.message)}</div>`; });
  }

  /** Check the chosen backup, show what is in it, ask for password + RESTORE, swap it in, wait for the restart. */
  async function restoreFlow(staging) {
    toast('ব্যাকআপ পরীক্ষা করা হচ্ছে…', 20000);
    const { staged: s } = await staging;
    toast('✔ ব্যাকআপ ঠিক আছে', 1500);
    const row = (k, v) => (v == null ? '' : `<tr><td>${k}</td><td><b>${esc(String(v))}</b></td></tr>`);
    const r = await dialog('⚠ এই ব্যাকআপ ফেরাবেন?', `
      <table class="doc-lines" style="margin:6px 0 10px">
        ${row('ব্যাকআপ', s.label)}${row('ব্যাকআপের সময়', s.createdAt ? fmtDT(s.createdAt) : null)}${row('শেষ কাজ (বিল/অর্ডার)', s.lastActivity ? fmtDT(s.lastActivity) : null)}
        ${row('হোটেল', `${s.hotels} — ${s.hotelNames.join(', ')}${s.hotels > s.hotelNames.length ? ' …' : ''}`)}${row('রুম', s.rooms)}${row('ইউজার', s.users)}
        ${row('ইনভয়েস', s.invoices)}${row('অর্ডার', s.orders)}${row('বুকিং', s.bookings)}
        ${row('ছবি/ফাইল', s.withUploads ? s.uploads : 'নেই (শুধু ডাটাবেস — এখনকার ছবি থাকবে)')}
      </table>
      <div class="warnbox">এখনকার <b>সব হোটেলের সব তথ্য</b> এই ব্যাকআপ দিয়ে বদলে যাবে। ব্যাকআপের পরে যা হয়েছে (চেক-ইন, অর্ডার, বিল) হারাবে।
        ফেরানোর আগে এখনকার তথ্যের একটা কপি (🛟) সার্ভারে রাখা হবে। সার্ভার ৩০–৬০ সেকেন্ড বন্ধ থাকবে, টিভিগুলো নিজে আবার যুক্ত হবে।</div>
      <label>আপনার পাসওয়ার্ড<input type="password" name="password" required autocomplete="current-password"></label>
      <label>নিশ্চিত করতে লিখুন: <b>RESTORE</b><input name="confirm" required autocomplete="off" pattern="RESTORE" data-notr></label>`, 'ফেরান');
    if (!r) return;
    await api('/restore/apply', { method: 'POST', body: { id: s.id, password: r.password, confirm: r.confirm } });
    const cover = document.createElement('div');
    cover.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.88);color:#fff;display:flex;align-items:center;justify-content:center;font-size:20px;text-align:center;padding:20px';
    cover.innerHTML = '⏳ ব্যাকআপ ফেরানো হচ্ছে — সার্ভার রিস্টার্ট হচ্ছে…<br><small>এই পাতা নিজে আবার খুলবে। আবার লগইন করতে হতে পারে।</small>';
    document.body.appendChild(cover);
    const t0 = Date.now();
    await new Promise((res) => setTimeout(res, 4000));
    for (;;) {
      try { const h = await fetch('/health', { cache: 'no-store' }); if (h.ok) break; } catch { /* still restarting */ }
      if (Date.now() - t0 > 180000) { cover.innerHTML += '<br><br>অনেক সময় লাগছে — Render dashboard-এ সার্ভারের Logs দেখুন।'; return; }
      await new Promise((res) => setTimeout(res, 2000));
    }
    location.reload();
  }

  async function pageTokens(el) {
    const { hotels } = await api('/hotels');
    if (!hotels.length) { el.innerHTML = '<h2>🔑 টিভি টোকেন</h2><p class="muted">আগে একটা গ্রাহক খুলুন।</p>'; return; }
    let hid = Number(sessionStorage.getItem('tokHotel')) || (hotel && hotel.id) || hotels[0].id;
    if (!hotels.some((h) => h.id === hid)) hid = hotels[0].id;
    const showRevoked = sessionStorage.getItem('tokRevoked') === '1';
    const d = await api(`/hotels/${hid}/tokens`);
    const st = (t) => (t.expired ? 'expired' : t.status);
    const tv = d.tokens.filter((t) => t.kind === 'tv');
    const demo = d.tokens.filter((t) => t.kind === 'demo' && t.status === 'active');
    const count = (k) => tv.filter((t) => st(t) === k).length;
    const rows = tv.filter((t) => showRevoked || t.status !== 'revoked');
    el.innerHTML = `<h2>🔑 টিভি টোকেন</h2>
      <p class="muted">প্রতিটি টিভি নিজের ৬ অঙ্কের টোকেন দিয়ে সার্ভারে যুক্ত হয়। একটা টোকেন একটা টিভিতেই চলে, আর শুধু সুপার অ্যাডমিন টোকেন বানাতে পারেন। অব্যবহৃত টোকেন ${d.days} দিন পর্যন্ত বসানো যায়।</p>
      <div class="card tok-top">
        <label>গ্রাহক<select id="tk-hotel">${hotels.map((h) => `<option value="${h.id}" ${h.id === hid ? 'selected' : ''}>${esc(h.name)}</option>`).join('')}</select></label>
        <label>টিভির সীমা (খালি = সীমাহীন)<span class="inline"><input type="number" id="tk-limit" min="0" value="${d.limit == null ? '' : d.limit}" placeholder="সীমাহীন"><button class="btn" id="tk-limit-save">সেভ</button></span></label>
        <div class="tok-stats"><div><b>${d.used}</b>${d.limit != null ? ` / ${d.limit}` : ''}<span>চালু + অব্যবহৃত</span></div><div><b>${count('active')}</b><span>চালু টিভি</span></div>
          <div><b>${count('new')}</b><span>অব্যবহৃত</span></div><div><b>${count('expired')}</b><span>মেয়াদ শেষ</span></div></div>
      </div>
      <div class="card"><h3>নতুন টোকেন</h3>
        <div class="toolbar"><label class="inline-l">কয়টি <input type="number" id="tk-n" min="1" max="200" value="1" style="width:90px"></label>
          <label class="inline-l">নোট <input id="tk-note" maxlength="100" placeholder="যেমন: ২য় তলার টিভি" style="width:240px"></label>
          <button class="btn primary" id="tk-make">টোকেন বানান</button>
          <button class="btn" id="tk-print">🖨 অব্যবহৃত টোকেনের তালিকা</button></div>
        <p class="muted">টেকনিশিয়ান টিভি-অ্যাডমিনে (রিমোটে ↑ ↑ ↓ ↓ ← → OK) টোকেন আর রুম নম্বর দেবেন। প্রথম যে টিভিতে টোকেন দেওয়া হয়, টোকেনটা সেই টিভির হয়ে যায়।</p></div>
      <div class="card table-wrap"><div class="toolbar" style="justify-content:space-between"><h3 style="margin:0">টোকেনের তালিকা (${rows.length})</h3>
          <label class="inline-l"><input type="checkbox" id="tk-rev" style="width:auto" ${showRevoked ? 'checked' : ''}> বন্ধ করা টোকেনও দেখান</label></div>
        ${rows.length ? `<table><tr><th>টোকেন</th><th>অবস্থা</th><th>রুম</th><th>টিভি</th><th>শেষ সংকেত</th><th>তৈরি / মেয়াদ</th><th>নোট</th><th></th></tr>
          ${rows.map((t) => `<tr><td><b class="tok">${esc(t.token)}</b></td><td><span class="pill ${TOK_ST[st(t)][1]}">${TOK_ST[st(t)][0]}</span></td>
            <td>${esc(t.room || '—')}</td><td class="muted" style="font-size:12.5px">${t.device_id ? `${esc(t.model || (t.device && t.device.version ? 'v' + t.device.version : 'টিভি'))}${t.device && t.device.ip ? ' · ' + esc(t.device.ip) : ''}` : '—'}</td>
            <td>${t.last_seen ? ago(t.last_seen) : '—'}</td>
            <td class="muted" style="font-size:12.5px">${dt(t.created_at)}${t.status === 'new' && t.expires_at ? `<br>মেয়াদ ${dt(t.expires_at)}` : ''}</td>
            <td class="muted" style="font-size:12.5px">${esc(t.note || '')}</td>
            <td style="white-space:nowrap">${t.status !== 'revoked' ? `<button class="btn sm danger" data-rv="${t.id}">বন্ধ</button>` : ''}
              ${t.status !== 'new' || t.expired ? `<button class="btn sm" data-rs="${t.id}">রিসেট</button>` : ''}
              <button class="btn sm" data-cp="${esc(t.token)}">কপি</button></td></tr>`).join('')}</table>` : '<p class="muted">এখনো কোনো টোকেন নেই।</p>'}</div>
      ${demo.length ? `<div class="card"><h3>ডেমো লিংকের টোকেন</h3><p>${demo.map((t) => `<b class="tok">${esc(t.token)}</b>`).join(' ')} — অনেক ব্রাউজারে চলে, টিভির সীমায় গোনা হয় না।
        <button class="btn sm danger" data-rv="${demo[0].id}">টোকেন বন্ধ করুন</button></p></div>` : ''}`;

    $('#tk-hotel', el).onchange = (e) => { sessionStorage.setItem('tokHotel', e.target.value); go('tokens'); };
    $('#tk-rev', el).onchange = (e) => { sessionStorage.setItem('tokRevoked', e.target.checked ? '1' : '0'); go('tokens'); };
    $('#tk-limit-save', el).onclick = guard(async () => {
      await api(`/hotels/${hid}/tv-limit`, { method: 'PUT', body: { limit: $('#tk-limit', el).value } });
      toast('✔ টিভির সীমা সেভ হয়েছে'); go('tokens');
    });
    $('#tk-make', el).onclick = guard(async () => {
      const r = await api(`/hotels/${hid}/tokens`, { method: 'POST', body: { count: Number($('#tk-n', el).value), note: $('#tk-note', el).value } });
      toast(`✔ ${r.tokens.length}টি টোকেন তৈরি হয়েছে: ${r.tokens.slice(0, 5).map((t) => t.token).join(', ')}${r.tokens.length > 5 ? ' …' : ''}`, 8000);
      go('tokens');
    });
    $$('[data-rv]', el).forEach((b) => { b.onclick = guard(async () => {
      if (!(await confirmBox('টোকেনটি বন্ধ করবেন? যে টিভিতে চালু আছে সেটা সাথে সাথে সার্ভার থেকে বিচ্ছিন্ন হবে।', 'টোকেন বন্ধ করুন'))) return;
      await api(`/tokens/${b.dataset.rv}/revoke`, { method: 'POST' }); toast('✔ টোকেন বন্ধ হয়েছে'); go('tokens');
    }); });
    $$('[data-rs]', el).forEach((b) => { b.onclick = guard(async () => {
      if (!(await confirmBox('টোকেনটি রিসেট করবেন? আগের টিভি বিচ্ছিন্ন হবে, আর টোকেনটা নতুন একটা টিভিতে বসানো যাবে।', 'রিসেট'))) return;
      await api(`/tokens/${b.dataset.rs}/reset`, { method: 'POST' }); toast('✔ টোকেন রিসেট হয়েছে'); go('tokens');
    }); });
    $$('[data-cp]', el).forEach((b) => { b.onclick = guard(async () => {
      try { await navigator.clipboard.writeText(b.dataset.cp); toast('✔ কপি হয়েছে: ' + b.dataset.cp); } catch (e) { window.prompt('কপি করুন:', b.dataset.cp); }
    }); });
    $('#tk-print', el).onclick = guard(async () => {
      const h = hotels.find((x) => x.id === hid);
      const free = tv.filter((t) => st(t) === 'new');
      if (!free.length) { toast('কোনো অব্যবহৃত টোকেন নেই'); return; }
      await printDoc(`টিভি টোকেন · ${h.name}`, `<p>প্রতিটি টিভিতে একটা টোকেন: টিভি-অ্যাডমিন (রিমোটে ↑ ↑ ↓ ↓ ← → OK) → <b>টিভি টোকেন</b> আর <b>রুম নম্বর</b> → সেভ ও সংযোগ পরীক্ষা। একটা টোকেন একটা টিভিতেই চলে।</p>
        <table class="doc-lines"><tr><th>#</th><th>টোকেন</th><th>মেয়াদ</th><th>রুম নম্বর</th><th>টিভি মডেল</th><th>✔</th></tr>
        ${free.map((t, i) => `<tr><td>${i + 1}</td><td><b style="font-size:18px;letter-spacing:.12em">${esc(t.token)}</b></td><td>${dt(t.expires_at)}</td><td></td><td></td><td></td></tr>`).join('')}</table>`,
        { hotelName: { bn: h.name }, address: '', invoiceFooter: 'অতিথি টিভি' });
    });
  }

  const L = (bn, en) => (window.ADMIN_LANG === 'en' ? en : bn);
  /** "Show now" lives on the signage page, "More" tab: open it there and put the cursor in the message */
  function goShowNow() {
    try { sessionStorage.setItem('sgTab', 'more'); } catch (e) { /* ignore */ }
    if (current === 'signage') { const b = document.querySelector('[data-tab=more]'); if (b) b.click(); } else location.hash = 'signage';
    let tries = 0;
    const t = setInterval(() => {
      const c = document.querySelector('.now-card');
      if ((c && c.offsetParent) || ++tries > 40) { clearInterval(t); if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'start' }); const ta = c.querySelector('textarea'); if (ta) ta.focus(); } }
    }, 100);
  }
  function dashGreeting() {
    const h = new Date(Date.now() + 6 * 3600000).getUTCHours(); // Bangladesh time
    return h < 5 ? L('শুভ রাত্রি', 'Good night') : h < 12 ? L('শুভ সকাল', 'Good morning') : h < 17 ? L('শুভ দুপুর', 'Good afternoon') : L('শুভ সন্ধ্যা', 'Good evening');
  }
  function dashScreens(el, d) {
    const st = (r) => (r.tv === 'none' ? 'none' : r.tv === 'offline' ? 'offline' : r.screen && r.screen.power === 'off' ? 'dark' : 'online');
    const rooms = d.rooms.map((r) => Object.assign({ st: st(r) }, r));
    const n = (s) => rooms.filter((r) => r.st === s).length;
    const total = rooms.length, run = n('online');
    const day = new Date().toLocaleDateString(L('bn-BD', 'en-GB'), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Dhaka' });
    const STAT = [['online', '🟢', run, L('চলছে', 'Running')], ['offline', '🔴', n('offline'), L('অফলাইন', 'Offline')],
      ['dark', '🌙', n('dark'), L('পর্দা বন্ধ', 'Screen off')], ['total', '🖥️', total, L('মোট স্ক্রিন', 'Total screens')]];
    const thumb = (r) => {
      if (r.shotAt && can('content')) return `/api/signage/shot/${encodeURIComponent(r.number)}?t=${r.shotAt}`;
      return r.screen && r.screen.thumb ? r.screen.thumb : '';
    };
    const TYPE_IC = { video: '🎬', image: '🖼️', tpl: '🎨', text: '🔤', web: '🌐', pdf: '📄', slide: '🛒' };
    const sub = (r) => r.st === 'online' ? (r.screen && (r.screen.now || r.screen.pl) ? [r.screen.pl ? `🎞️ ${esc(r.screen.pl)}` : '', r.screen.now ? `▶ ${esc(r.screen.now)}` : ''].filter(Boolean).join('</span><span>') : L('চলছে', 'Running'))
      : r.st === 'dark' ? L('পর্দা বন্ধ (সময়সূচি বা রিমোট)', 'Screen off (schedule or remote)')
        : r.st === 'offline' ? `${L('অফলাইন', 'Offline')} · <span>${agoT(r.lastSeen)}</span>` : L('এখনো যুক্ত হয়নি', 'Not connected yet');
    const BADGE = { online: L('চলছে', 'Running'), dark: L('পর্দা বন্ধ', 'Screen off'), offline: L('অফলাইন', 'Offline'), none: L('যুক্ত হয়নি', 'Not set up') };
    // things to look at: offline screens, too many videos, alerts, screens not in the list
    const todo = [];
    rooms.filter((r) => r.st === 'offline').forEach((r) => todo.push(['📴', 'var(--bad-soft)', `<b>${L('স্ক্রিন', 'Screen')} ${esc(r.number)}</b> ${L('অফলাইন', 'is offline')}`, `${L('শেষ সংকেত', 'Last seen')} <span>${agoT(r.lastSeen)}</span> · ${L('ইন্টারনেট বা বিদ্যুৎ দেখুন', 'check power and internet')}`]));
    rooms.filter((r) => r.st === 'online' && vidWarn(r.screen)).forEach((r) => todo.push(['🎬', 'var(--warn-soft)', `<b>${L('স্ক্রিন', 'Screen')} ${esc(r.number)}</b>: ${L('একসাথে বেশি ভিডিও', 'too many videos at once')}`, L('কিছু অংশে ছবি দিন, বা ভিডিও জোড়া দিন', 'use pictures in some sections, or merge the videos')]));
    d.alerts.slice(0, 6).forEach((a) => todo.push(['⚠️', 'var(--warn-soft)', `${a.room ? `<b>${L('স্ক্রিন', 'Screen')} ${esc(a.room)}</b>: ` : ''}<span>${esc(a.message)}</span>`, `<span>${agoT(a.at)}</span>`]));
    d.unassignedDevices.forEach((x) => todo.push(['❓', 'var(--info-soft)', `${L('তালিকায় নেই এমন স্ক্রিন', 'A screen not in the list')}: <b>${esc(x.room || '—')}</b>`, `${esc(x.ip)} · <span>${agoT(x.last_seen)}</span>`]));
    if (warnings.defaultPin && can('tv')) todo.push(['🔑', 'var(--warn-soft)', L('স্ক্রিন-অ্যাডমিন পিন এখনো ১২৩৪', 'Screen admin PIN is still 1234'), `<a href="#tv">${L('বদলান', 'Change it')}</a>`]);
    const lic = license && (license.plan || license.paidUntil) ? license : null;
    el.innerHTML = `<div class="dash" data-notr>
      <div class="dash-top"><div><h2><span>${dashGreeting()}</span>, ${esc(hotel ? hotel.name : '')} 👋</h2>
        <div class="muted">${esc(day)} · ${L(`${total}টা স্ক্রিনের মধ্যে ${run}টা চলছে`, `${run} of ${total} screens running`)}</div></div>
        <div class="spacer"></div>
        ${can('tv') ? `<button class="btn" id="d-reload">🔄 ${L('সব রিলোড', 'Reload all')}</button>` : ''}
        ${can('content') ? `<button class="btn red" id="d-now">📢 ${L('এখনই দেখান', 'Show now')}</button>` : ''}</div>
      <div class="dstats">${STAT.map(([k, ic, v, t]) => `<div class="dstat ds-${k}"><div class="ds-ic">${ic}</div><div><b>${v}</b><span>${t}</span></div>${k === 'offline' && v ? `<small>${L('নজর দিন', 'Check')}</small>` : ''}</div>`).join('')}</div>
      <div class="dash-cols">
        <div class="card dash-main"><h3>🖥️ ${L('স্ক্রিনগুলো এখন যা দেখাচ্ছে', 'What your screens show now')}${can('tv') ? `<a class="lk" href="#remote">${L('রিমোট', 'Remote')} →</a>` : ''}</h3>
          ${total ? `<div class="scards">${rooms.map((r) => { const t = r.st === 'online' || r.st === 'dark' ? thumb(r) : ''; const ty = r.screen && r.screen.type; return `<div class="scard s-${r.st}">
            <div class="sc-th">${t ? `<img src="${esc(t)}" alt="" loading="lazy">` : `<div class="sc-ph">${r.st === 'online' ? TYPE_IC[ty] || '▶️' : r.st === 'dark' ? '🌙' : r.st === 'offline' ? '📴' : '➕'}</div>`}
              <span class="sc-badge">${BADGE[r.st]}</span>${r.floor ? `<span class="sc-grp">${esc(r.floor)}</span>` : ''}</div>
            <div class="sc-in"><div class="sc-t"><b>${L('স্ক্রিন', 'Screen')} ${esc(r.number)}</b><span>${sub(r)}</span></div>
              ${r.st === 'online' || r.st === 'dark' ? `<div class="sc-act">${can('tv') ? `<button class="btn sm" title="${L('রিলোড', 'Reload')}" data-d-reload="${esc(r.number)}">🔄</button>` : ''}${can('tv') && can('content') ? `<button class="btn sm" title="${L('স্ক্রিনশট', 'Screenshot')}" data-d-shot="${esc(r.number)}">📷</button>` : ''}</div>` : ''}</div></div>`; }).join('')}</div>`
            : `<p class="muted">${L('এখনো কোনো স্ক্রিন নেই।', 'No screens yet.')}</p>`}</div>
        <div class="dash-side">
          <div class="card"><h3>🔔 ${L('নজর দেওয়ার মতো', 'Needs attention')}${d.alerts.length ? `<button class="btn sm lk" id="seen">✓ ${L('দেখা হয়েছে', 'Mark seen')}</button>` : ''}</h3>
            ${todo.length ? todo.slice(0, 8).map(([ic, bg, t, s]) => `<div class="dtodo"><div class="dt-ic" style="background:${bg}">${ic}</div><div>${t}<small>${s}</small></div></div>`).join('')
              : `<div class="dtodo"><div class="dt-ic" style="background:var(--ok-soft)">✅</div><div>${L('সব ঠিক আছে', 'All good')}<small>${L('সব স্ক্রিন চলছে, কোনো সতর্কবার্তা নেই', 'every screen is running, no warnings')}</small></div></div>`}</div>
          ${lic ? `<div class="card"><h3>📦 ${L('প্যাকেজ', 'Plan')}</h3><div>${esc(lic.plan || L('চালু', 'Active'))}</div>
            ${lic.paidUntil ? `<div class="muted" style="font-size:14px;margin-top:4px">${L('মেয়াদ', 'Valid until')} ${esc(new Date(lic.paidUntil).toLocaleDateString(L('bn-BD', 'en-GB'), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' }))}
              <span class="chip ${lic.status === 'ok' ? 'c-ok' : 'c-bad'}">${lic.status === 'ok' ? L('সক্রিয়', 'Active') : L('শীঘ্রই শেষ', 'Ends soon')}</span></div>` : ''}</div>` : ''}
          <div class="card dquick"><h3>⚡ ${L('দ্রুত কাজ', 'Quick links')}</h3>
            ${[['signage', '🎞️', L('প্লেলিস্ট সাজান', 'Edit playlists'), 'content'], ['queue', '🎫', L('টোকেন', 'Tokens'), 'queue'], ['remote', '📱', L('ফোনে রিমোট', 'Phone remote'), 'tv'], ['users', '👥', L('ইউজার ও লগ', 'Users & log'), 'users']]
              .filter(([id, , , p]) => can(p) && PAGES.some((x) => x.id === id && pageOk(x))).map(([id, ic, t]) => `<a href="#${id}">${ic} ${t}</a>`).join('')}</div>
        </div></div></div>`;
    const seen = $('#seen', el);
    if (seen) seen.onclick = guard(async () => { await api('/alerts/seen', { method: 'POST' }); go('dashboard'); });
    const send = async (list, command, msg) => { await api('/tv/command', { method: 'POST', body: { rooms: list, command } }); toast(msg); };
    const all = $('#d-reload', el);
    if (all) all.onclick = guard(async () => { await send(rooms.filter((r) => r.st === 'online' || r.st === 'dark').map((r) => r.number), 'reload', L('✔ সব স্ক্রিন রিলোড হচ্ছে', '✔ Reloading every screen')); });
    const now = $('#d-now', el);
    if (now) now.onclick = goShowNow;
    $$('[data-d-reload]', el).forEach((b) => { b.onclick = guard(async () => send([b.dataset.dReload], 'reload', `✔ ${L('স্ক্রিন', 'Screen')} ${b.dataset.dReload}: ${L('রিলোড হচ্ছে', 'reloading')}`)); });
    $$('[data-d-shot]', el).forEach((b) => { b.onclick = guard(async () => { await send([b.dataset.dShot], 'screenshot', L('📷 স্ক্রিনশট চাওয়া হলো — কয়েক সেকেন্ডে আসবে', '📷 Screenshot asked for — it arrives in a few seconds')); }); });
  }

  async function pageDashboard(el) {
    const d = await api('/dashboard');
    if (!isHotel()) return dashScreens(el, d);
    const online = d.rooms.filter((r) => r.tv === 'online').length;
    const offline = d.rooms.filter((r) => r.tv === 'offline').length;
    const occupied = d.rooms.filter((r) => r.guestName).length;
    const orders = d.rooms.reduce((s, r) => s + r.activeOrders, 0);
    const floors = [...new Set(d.rooms.map((r) => r.floor))];
    const H = isHotel();
    // alerts of a room are shown inside its card; the rest (no room / unknown room) stay in the top box
    const byRoom = {};
    const general = [];
    for (const a of d.alerts) {
      if (a.room != null && d.rooms.some((r) => r.number === String(a.room))) (byRoom[a.room] = byRoom[a.room] || []).push(a);
      else general.push(a);
    }
    el.innerHTML = `
      <h2>ড্যাশবোর্ড ${H ? '' : `<span class="pill p-info">${KIND_NAMES[kind()]}</span>`}</h2>
      ${warnings.defaultPin && can('tv') ? '<div class="warnbox">⚠ টিভি-অ্যাডমিন পিন এখনো ১২৩৪। <a href="#tv">টিভি নিয়ন্ত্রণ</a> থেকে বদলান।</div>' : ''}
      ${general.length ? `<div class="alert"><b>সতর্কবার্তা:</b> ${general.slice(0, 4).map((a) => `${a.room ? 'রুম ' + esc(a.room) + ' — ' : ''}${esc(a.message)} (${ago(a.at)})`).join(' · ')}
        <button class="btn sm" id="seen">দেখা হয়েছে</button></div>` : ''}
      ${H && d.arrivals && d.arrivals.length ? `<div class="card arrivals"><h3>📅 আজকের আগমন (${d.arrivals.length})</h3>
        ${d.arrivals.map((b) => `<div class="arr ${b.checkin_at < Date.now() ? 'late' : ''}"><b>${esc(b.guest_name)}</b> · রুম ${esc(b.room)} · ${fmtDT(b.checkin_at)}${b.checkin_at < Date.now() ? ' · <span class="pill p-bad">সময় পেরিয়েছে</span>' : ''}
          ${b.phone ? ` · ${esc(b.phone)}` : ''}${b.advance ? ` · অগ্রিম ${taka(b.advance)}` : ''}
          ${can('checkin') ? `<button class="btn sm primary" data-arr="${b.id}">চেক-ইন</button>` : ''}</div>`).join('')}</div>` : ''}
      <div class="stats">
        <div class="stat"><div class="v">${online}</div><div class="k">টিভি অনলাইন</div></div>
        <div class="stat"><div class="v" style="color:var(--bad)">${offline}</div><div class="k">টিভি অফলাইন</div></div>
        ${H ? `<div class="stat"><div class="v">${occupied}/${d.rooms.length}</div><div class="k">রুমে অতিথি</div></div>
        <div class="stat"><div class="v">${orders}</div><div class="k">চলমান অর্ডার</div></div>` : `<div class="stat"><div class="v">${d.rooms.length}</div><div class="k">মোট স্ক্রিন</div></div>`}
      </div>
      ${floors.map((f) => `<div class="floor-title">${H ? 'ফ্লোর' : 'গ্রুপ'} ${esc(f || '—')}</div><div class="rooms">
        ${d.rooms.filter((r) => r.floor === f).map((r) => `<div class="room ${r.tv}${byRoom[r.number] ? ' has-alert' : ''}" data-room="${esc(r.number)}">
          <div class="n">${esc(r.number)} ${r.activeOrders ? `<span class="pill p-warn">${r.activeOrders} অর্ডার</span>` : ''}</div>
          <div class="g">${!H ? '<span class="muted">স্ক্রিন</span>' : r.guestName ? esc(r.guestName) : '<span class="muted">খালি</span>'}</div>
          <div class="s">${r.tv === 'online' ? '● অনলাইন' : r.tv === 'offline' ? '● অফলাইন · ' + ago(r.lastSeen) : 'টিভি যুক্ত হয়নি'}</div>
          ${byRoom[r.number] ? `<div class="ralerts">${byRoom[r.number].slice(0, 3).map((a) => `<div class="ra">⚠ <span>${esc(a.message)}</span> <small>${ago(a.at)}</small></div>`).join('')}
            ${byRoom[r.number].length > 3 ? `<div class="ra more">+${byRoom[r.number].length - 3} টি আরও</div>` : ''}
            <button class="btn sm" type="button" data-seen-room="${esc(r.number)}">✓ দেখা হয়েছে</button></div>` : ''}
        </div>`).join('')}</div>`).join('')}
      ${d.unassignedDevices.length ? `<div class="card" style="margin-top:16px"><h3>যে টিভির রুম নম্বর তালিকায় নেই</h3>
        ${d.unassignedDevices.map((x) => `<div>${esc(x.room || '—')} · ${esc(x.ip)} · ${esc(x.model || '')} · ${ago(x.last_seen)}</div>`).join('')}</div>` : ''}
      <p class="muted" style="margin-top:16px">সবুজ = টিভি গত ২ মিনিটে সংকেত পাঠিয়েছে।${isHotel() ? ' রুমে ক্লিক করলে চেক-ইন বা চেক-আউট খোলে।' : ''}</p>`;
    const seen = $('#seen', el);
    if (seen) seen.onclick = guard(async () => { await api('/alerts/seen', { method: 'POST' }); go('dashboard'); });
    $$('[data-seen-room]', el).forEach((b) => {
      b.onclick = guard(async (e) => {
        e.stopPropagation(); // not a click on the room (which opens check-in / check-out)
        await api('/alerts/seen', { method: 'POST', body: { room: b.dataset.seenRoom } });
        go('dashboard');
      });
    });
    $$('[data-arr]', el).forEach((b) => { b.onclick = () => checkinFromBooking(d.arrivals.find((x) => String(x.id) === b.dataset.arr)); });
    $$('.room', el).forEach((c) => {
      c.onclick = () => {
        const r = d.rooms.find((x) => x.number === c.dataset.room);
        if (!H || !can('checkin')) return;
        sessionStorage.setItem('room', r.number);
        location.hash = r.guestName ? 'checkout' : 'checkin';
      };
    });
  }

  function checkinFromBooking(b) {
    sessionStorage.setItem('checkinBooking', JSON.stringify(b));
    sessionStorage.setItem('room', b.room);
    if (current === 'checkin') go('checkin'); else location.hash = 'checkin';
  }

  async function pageCheckin(el) {
    const [{ rooms }, { bookings }] = await Promise.all([api('/rooms'), api('/bookings')]);
    const pre = sessionStorage.getItem('room');
    sessionStorage.removeItem('room');
    let bk = null;
    try { bk = JSON.parse(sessionStorage.getItem('checkinBooking') || 'null'); } catch (e) { bk = null; }
    sessionStorage.removeItem('checkinBooking');
    const def = new Date(); def.setDate(def.getDate() + 1); def.setHours(12, 0, 0, 0);
    el.innerHTML = `<h2>চেক-ইন</h2>
      ${bk ? `<div class="warnbox">📅 বুকিং থেকে: <b>${esc(bk.guest_name)}</b> · রুম ${esc(bk.room)} · ${fmtDT(bk.checkin_at)} → ${fmtDT(bk.checkout_at)}${bk.advance ? ` · অগ্রিম <b>${taka(bk.advance)}</b> বিলে যোগ হবে` : ''}</div>` : ''}
      <form class="card" id="ci">
        <div class="grid2">
          <label>রুম নম্বর<select name="room" required>${rooms.map((r) => `<option value="${esc(r.number)}" ${r.number === pre ? 'selected' : ''}>${esc(r.number)}${r.guest_name ? ' — ' + esc(r.guest_name) + ' (আছেন)' : ''}${!r.guest_name && r.hk_status && r.hk_status !== 'ready' ? ' · ⚠ ' + HK_NAMES[r.hk_status] : ''}</option>`).join('')}</select></label>
          <label>অতিথির নাম<input name="guestName" required maxlength="80" placeholder="যেমন: জনাব রহমান"></label>
          <label>ভাষা<select name="language"><option value="bn">বাংলা</option><option value="en">English</option></select></label>
          <label>চেক-আউটের তারিখ ও সময়<input type="datetime-local" name="checkoutAt" value="${toLocalInput(def)}"></label>
          <label>রুম ভাড়া প্রতি রাত (৳) — ঐচ্ছিক, দিলে টিভির বিলে ও ইনভয়েসে যোগ হবে<input type="number" name="rate" min="0" placeholder="যেমন: 3500"></label>
        </div>
        <h3 style="margin:18px 0 8px">অতিথির পরিচয় <span class="muted" style="font-weight:400;font-size:14px">— সব ঐচ্ছিক</span></h3>
        <div class="grid2">
          <label>মোবাইল নম্বর<input name="phone" maxlength="20" inputmode="tel" placeholder="যেমন: 01711-000000"></label>
          <label>জাতীয় পরিচয়পত্র (NID)<input name="nid" maxlength="30"></label>
          <label>পাসপোর্ট নম্বর<input name="passport" maxlength="30"></label>
          <label>ড্রাইভিং লাইসেন্স নম্বর<input name="license" maxlength="30"></label>
        </div>
        <h3 style="margin:18px 0 8px">অগ্রিম পেমেন্ট <span class="muted" style="font-weight:400;font-size:14px">— ঐচ্ছিক</span></h3>
        <div class="grid2">
          <label>অগ্রিম (৳)<input type="number" name="advance" min="0" placeholder="0"></label>
          <label>কীভাবে দিলেন<select name="advanceMethod">${Object.entries(PAY_NAMES).filter(([k]) => k !== 'due').map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
        </div>
        <div style="margin-top:14px"><button class="btn primary">সেভ</button></div>
      </form>
      <p class="muted">সেভ করার সাথে সাথে টিভিতে নাম ওঠে। ড্যাশবোর্ডে রুমটা সবুজ থাকলে টিভি নতুন নাম পেয়েছে।</p>`;
    const f = $('#ci', el);
    if (bk) {
      const set = (n, v) => { if (f.elements[n] && v != null) f.elements[n].value = v; };
      set('room', bk.room); set('guestName', bk.guest_name); set('checkoutAt', toLocalInput(bk.checkout_at)); set('rate', bk.rate || '');
      set('phone', bk.phone || ''); set('nid', bk.nid || ''); set('passport', bk.passport || ''); set('license', bk.license || '');
    }
    $('#ci', el).onsubmit = guard(async (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target).entries());
      const room = rooms.find((r) => r.number === v.room);
      if (room && room.guest_name && !(await confirmBox(`রুম ${room.number}-এ ${room.guest_name} আছেন। নতুন অতিথি দিয়ে বদলাবেন?`, 'বদলান'))) return;
      // a booking of this room starting before the new guest leaves
      const until = v.checkoutAt ? Number(new Date(v.checkoutAt)) : Date.now() + 86400000;
      const clash = bookings.find((b) => b.room === v.room && (!bk || b.id !== bk.id) && b.checkin_at < until && b.checkout_at > Date.now());
      if (clash && !(await confirmBox(`রুম ${clash.room}-এ ${clash.guest_name}-এর বুকিং আছে (${fmtDT(clash.checkin_at)} থেকে)। তবুও চেক-ইন করবেন?`, 'চেক-ইন করুন'))) return;
      const r = await api('/checkin', { method: 'POST', body: { ...v, bookingId: bk ? bk.id : undefined, checkoutAt: v.checkoutAt ? new Date(v.checkoutAt).toISOString() : null } });
      toast(r.tvOnline ? `✔ রুম ${v.room}: টিভিতে নাম পাঠানো হয়েছে` : `✔ সেভ হয়েছে — রুম ${v.room}-এর টিভি এখন অফলাইন, চালু হলে নাম পাবে`, 5000);
      if (r.hkWarning) setTimeout(() => toast(`⚠ রুম ${v.room}: ${r.hkWarning} — হাউসকিপিংকে জানান`, 8000), 5200);
      e.target.reset();
    });
  }

  const KIND_PAY = { advance: 'অগ্রিম', partial: 'আংশিক', final: 'চেক-আউটে', collection: 'বাকি আদায়' };
  /** Room-service lines grouped by order: [{billNo, at, lines, sum}] (other lines are not included). */
  function orderGroups(lines) {
    const out = [];
    for (const l of lines) {
      if (l.kind !== 'order') continue;
      const key = l.orderId || l.billNo || '';
      let g = out[out.length - 1];
      if (!g || g.key !== key) { g = { key, billNo: l.billNo, at: l.at, lines: [], sum: 0 }; out.push(g); }
      g.lines.push(l); g.sum += l.amount;
    }
    return out;
  }
  const PAY_NAMES = { cash: 'ক্যাশ', card: 'কার্ড', bkash: 'বিকাশ', nagad: 'নগদ (মোবাইল)', bank: 'ব্যাংক', due: 'বাকি', other: 'অন্যান্য' };
  /** Same sums as the server: discount, then service charge, then VAT on (after discount + service charge). */
  function billTotals(lines, { discount = 0, discountType = 'amount', servicePct = 0, vatPct = 0 }) {
    const subtotal = lines.reduce((t, l) => t + l.amount, 0);
    const d = Math.max(0, Number(discount) || 0);
    const disc = Math.min(subtotal, Math.round(discountType === 'pct' ? (subtotal * Math.min(100, d)) / 100 : d));
    const service = Math.round(((subtotal - disc) * (Number(servicePct) || 0)) / 100);
    const vat = Math.round(((subtotal - disc + service) * (Number(vatPct) || 0)) / 100);
    return { subtotal, discount: disc, service, vat, total: subtotal - disc + service + vat };
  }
  const QUICK_CHARGES = ['লন্ড্রি', 'মিনিবার', 'এক্সট্রা বেড', 'লেট চেক-আউট', 'গাড়ি / ট্রান্সপোর্ট', 'রেস্টুরেন্ট'];

  const REMIND = [[1440, '১ দিন আগে'], [180, '৩ ঘণ্টা আগে'], [60, '১ ঘণ্টা আগে'], [0, 'চেক-ইনের সময়']];
  const dayStart = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
  const dShort = (ts) => new Date(ts).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });

  async function pageBookings(el) {
    const scope = sessionStorage.getItem('bkScope') || 'upcoming';
    const [{ bookings, now }, { rooms }, all] = await Promise.all([api('/bookings'), api('/rooms'), scope === 'all' ? api('/bookings?scope=all') : Promise.resolve(null)]);
    const DAY = 86400000, t0 = dayStart(Date.now()), DAYS = 14;
    const days = Array.from({ length: DAYS }, (_, i) => t0 + i * DAY);
    // ---- 14-day room calendar
    const cell = (r, ds) => {
      const de = ds + DAY;
      const night = ds + 14 * 3600000; // a day counts if the guest is there after 2 pm (the night), not just the check-out morning
      const b = bookings.find((x) => x.room === r.number && x.checkin_at < de && x.checkout_at > night);
      if (b) return `<td class="cb bk" data-bk="${b.id}" title="${esc(b.guest_name)} · ${fmtDT(b.checkin_at)} → ${fmtDT(b.checkout_at)}">${b.checkin_at >= ds ? esc(b.guest_name.split(' ')[0]) : ''}</td>`;
      const occ = r.guest_name && r.checkin_at < de && (r.checkout_at || dayStart(Date.now()) + DAY) > night;
      if (occ) return `<td class="cb oc" title="${esc(r.guest_name)} (এখন আছেন)">${ds === t0 ? esc(r.guest_name.split(' ')[0]) : ''}</td>`;
      return `<td class="cb fr" data-free="${esc(r.number)}" data-day="${ds}"></td>`;
    };
    const today = bookings.filter((b) => b.checkin_at < t0 + DAY);
    const tomorrow = bookings.filter((b) => b.checkin_at >= t0 + DAY && b.checkin_at < t0 + 2 * DAY);
    const later = bookings.filter((b) => b.checkin_at >= t0 + 2 * DAY);
    const card = (b) => {
      const nights = Math.max(1, Math.round((b.checkout_at - b.checkin_at) / DAY));
      const late = b.checkin_at < now;
      return `<div class="bkc ${late ? 'late' : ''}">
        <div class="h"><b>${esc(b.guest_name)}</b><span class="pill ${late ? 'p-bad' : 'p-info'}">রুম ${esc(b.room)}</span></div>
        <div>${fmtDT(b.checkin_at)} → ${fmtDT(b.checkout_at)} · ${nights} রাত${b.rate ? ` · ${taka(b.rate)}/রাত` : ''}</div>
        <div class="muted">${[b.phone, b.nid ? 'NID ' + b.nid : '', b.passport ? 'পাসপোর্ট ' + b.passport : ''].filter(Boolean).map(esc).join(' · ') || '—'}</div>
        <div class="muted">${b.advance ? `অগ্রিম <b>${taka(b.advance)}</b> · ` : ''}🔔 ${b.reminders.length ? REMIND.filter(([m]) => b.reminders.includes(m)).map(([, l]) => l).join(', ') : 'রিমাইন্ডার নেই'}${b.note ? ' · ' + esc(b.note) : ''}</div>
        <div class="acts"><button class="btn sm primary" data-ci="${b.id}">✔ চেক-ইন</button><button class="btn sm" data-ed="${b.id}">✏ বদলান</button>
          <button class="btn sm" data-adv="${b.id}">+ অগ্রিম</button>${b.phone ? `<button class="btn sm" data-wa="${b.id}">📲 মনে করিয়ে দিন</button>` : ''}
          <button class="btn sm danger" data-cx="${b.id}">✖ বাতিল</button></div></div>`;
    };
    const group = (title, list) => (list.length ? `<h3 class="bk-g">${title} (${list.length})</h3><div class="bkl">${list.map(card).join('')}</div>` : '');
    const STATUS_BK = { booked: 'বুক করা', checked_in: 'চেক-ইন হয়েছে', cancelled: 'বাতিল', no_show: 'আসেননি' };
    el.innerHTML = `<h2>📅 অগ্রিম বুকিং</h2>
      <div class="toolbar"><button class="btn primary" id="bk-new">+ নতুন বুকিং</button>
        <button class="btn ${scope === 'all' ? 'primary' : ''}" id="bk-scope">${scope === 'all' ? 'শুধু আসন্ন' : 'সব বুকিং (পুরোনোসহ)'}</button>
        <span class="muted">রিমাইন্ডারের সময় হলে এই প্যানেলে শব্দসহ সতর্কবার্তা আসে, ড্যাশবোর্ডেও দেখায়।</span></div>
      <form class="card hidden" id="bk-form"><h3 id="bk-title">নতুন বুকিং</h3><input type="hidden" name="id">
        <div class="grid2">
          <label>রুম<select name="room" required>${rooms.map((r) => `<option value="${esc(r.number)}">${esc(r.number)}</option>`).join('')}</select></label>
          <label>অতিথির নাম<input name="guestName" required maxlength="80"></label>
          <label>চেক-ইনের তারিখ ও সময়<input type="datetime-local" name="checkinAt" required></label>
          <label>চেক-আউটের তারিখ ও সময়<input type="datetime-local" name="checkoutAt" required></label>
          <label>মোবাইল নম্বর (ঐচ্ছিক)<input name="phone" maxlength="20" inputmode="tel"></label>
          <label>রুম ভাড়া প্রতি রাত (৳)<input type="number" name="rate" min="0"></label>
          <label>NID (ঐচ্ছিক)<input name="nid" maxlength="30"></label>
          <label>পাসপোর্ট (ঐচ্ছিক)<input name="passport" maxlength="30"></label>
          <label>ড্রাইভিং লাইসেন্স (ঐচ্ছিক)<input name="license" maxlength="30"></label>
          <label>নোট<input name="note" maxlength="300" placeholder="যেমন: এয়ারপোর্ট পিকআপ, এক্সট্রা বেড"></label>
          <label class="bk-adv">অগ্রিম (৳)<input type="number" name="advance" min="0"></label>
          <label class="bk-adv">কীভাবে<select name="advanceMethod">${Object.entries(PAY_NAMES).filter(([k]) => k !== 'due').map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
        </div>
        <div class="remind"><b>🔔 রিমাইন্ডার:</b> ${REMIND.map(([m, l]) => `<label class="inline-l"><input type="checkbox" name="r${m}" value="${m}" style="width:auto" ${m === 1440 || m === 180 ? 'checked' : ''}> ${l}</label>`).join('')}</div>
        <div class="toolbar" style="margin-top:12px"><button class="btn primary">সেভ</button><button type="button" class="btn" id="bk-cancel">বাতিল</button></div>
      </form>
      <div class="card table-wrap"><h3>রুম ক্যালেন্ডার — আগামী ${DAYS} দিন</h3>
        <table class="cal"><tr><th>রুম</th>${days.map((d) => `<th>${dShort(d)}</th>`).join('')}</tr>
          ${rooms.map((r) => `<tr><th>${esc(r.number)}</th>${days.map((d) => cell(r, d)).join('')}</tr>`).join('')}</table>
        <p class="muted"><span class="lg bk"></span> বুকিং <span class="lg oc"></span> এখন অতিথি আছেন <span class="lg fr"></span> খালি — খালি ঘরে ক্লিক করলে সেই রুম ও দিনের বুকিং ফর্ম খোলে।</p></div>
      ${bookings.length ? '' : '<p class="muted">কোনো আসন্ন বুকিং নেই।</p>'}
      ${group('আজ (ও সময় পেরিয়ে যাওয়া)', today)}${group('আগামীকাল', tomorrow)}${group('পরে', later)}
      ${all ? `<div class="card table-wrap"><h3>সব বুকিং (শেষ ৩০০)</h3><table><tr><th>অতিথি</th><th>রুম</th><th>চেক-ইন</th><th>চেক-আউট</th><th>অবস্থা</th><th class="num">অগ্রিম</th></tr>
        ${all.bookings.map((b) => `<tr><td>${esc(b.guest_name)}</td><td>${esc(b.room)}</td><td>${fmtDT(b.checkin_at)}</td><td>${fmtDT(b.checkout_at)}</td><td>${STATUS_BK[b.status] || b.status}</td><td class="num">${b.advance ? taka(b.advance) : '—'}</td></tr>`).join('')}</table></div>` : ''}`;

    const form = $('#bk-form', el);
    const open = (b, roomNo, day) => {
      form.reset();
      form.classList.remove('hidden');
      $('#bk-title', el).textContent = b ? `বুকিং বদলান: ${b.guest_name}` : 'নতুন বুকিং';
      $$('.bk-adv', form).forEach((x) => x.classList.toggle('hidden', !!b));
      const set = (n, v) => { if (form.elements[n]) form.elements[n].value = v == null ? '' : v; };
      const ci = b ? b.checkin_at : (() => { const d = new Date(day || Date.now() + DAY); d.setHours(14, 0, 0, 0); return d.getTime(); })();
      const co = b ? b.checkout_at : (() => { const d = new Date(ci + DAY); d.setHours(12, 0, 0, 0); return d.getTime(); })();
      set('id', b ? b.id : ''); set('room', b ? b.room : roomNo || rooms[0]?.number); set('guestName', b ? b.guest_name : '');
      set('checkinAt', toLocalInput(ci)); set('checkoutAt', toLocalInput(co));
      ['phone', 'nid', 'passport', 'license', 'note'].forEach((k) => set(k, b ? b[k] : ''));
      set('rate', b ? b.rate : '');
      REMIND.forEach(([m]) => { form.elements['r' + m].checked = b ? b.reminders.includes(m) : m === 1440 || m === 180; });
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      form.elements.guestName.focus();
    };
    $('#bk-new', el).onclick = () => open(null);
    $('#bk-cancel', el).onclick = () => form.classList.add('hidden');
    $('#bk-scope', el).onclick = () => { sessionStorage.setItem('bkScope', scope === 'all' ? 'upcoming' : 'all'); go('bookings'); };
    $$('[data-free]', el).forEach((c) => { c.onclick = () => open(null, c.dataset.free, Number(c.dataset.day)); });
    const byId = (id) => bookings.find((b) => String(b.id) === String(id));
    $$('[data-bk]', el).forEach((c) => { c.onclick = () => open(byId(c.dataset.bk)); });
    $$('[data-ed]', el).forEach((c) => { c.onclick = () => open(byId(c.dataset.ed)); });
    $$('[data-ci]', el).forEach((c) => { c.onclick = guard(async () => {
      const b = byId(c.dataset.ci);
      if (b.checkin_at > Date.now() + 6 * 3600000 && !(await confirmBox(`${b.guest_name}-এর চেক-ইন ${fmtDT(b.checkin_at)}। আগেই চেক-ইন করবেন?`, 'চেক-ইন'))) return;
      checkinFromBooking(b);
    }); });
    $$('[data-cx]', el).forEach((c) => { c.onclick = guard(async () => {
      const b = byId(c.dataset.cx);
      const v = await dialog(`বুকিং বাতিল: ${b.guest_name}`, `<label>কারণ (ঐচ্ছিক)<input name="reason" maxlength="200"></label>
        <label><span><input type="checkbox" name="noShow" style="width:auto"> অতিথি আসেননি (no-show)</span></label>
        ${b.advance ? `<p class="muted">অগ্রিম ${taka(b.advance)} নেওয়া হয়েছিল — ফেরত দিলে কারণের ঘরে লিখে রাখুন।</p>` : ''}`, 'বাতিল করুন');
      if (!v) return;
      await api(`/bookings/${b.id}/cancel`, { method: 'POST', body: { reason: v.reason, noShow: !!v.noShow } });
      toast('✔ বুকিং বাতিল হয়েছে'); go('bookings');
    }); });
    $$('[data-adv]', el).forEach((c) => { c.onclick = guard(async () => {
      const b = byId(c.dataset.adv);
      const v = await dialog(`অগ্রিম যোগ: ${b.guest_name}`, `<label>টাকা (৳)<input type="number" name="amount" min="1" required></label>
        <label>কীভাবে<select name="method">${Object.entries(PAY_NAMES).filter(([k]) => k !== 'due').map(([k, x]) => `<option value="${k}">${x}</option>`).join('')}</select></label>`, 'যোগ করুন');
      if (!v) return;
      await api(`/bookings/${b.id}/payments`, { method: 'POST', body: { amount: Number(v.amount), method: v.method } });
      toast('✔ অগ্রিম যোগ হয়েছে'); go('bookings');
    }); });
    $$('[data-wa]', el).forEach((c) => { c.onclick = guard(async () => bookingWhatsApp(byId(c.dataset.wa), 'remind')); });
    form.onsubmit = guard(async (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(form).entries());
      const body = { ...v, checkinAt: new Date(v.checkinAt).toISOString(), checkoutAt: new Date(v.checkoutAt).toISOString(),
        reminders: REMIND.filter(([m]) => form.elements['r' + m].checked).map(([m]) => m) };
      const r = await api('/bookings', { method: 'POST', body });
      toast(v.id ? '✔ বুকিং বদলানো হয়েছে' : `✔ বুকিং হয়েছে — রুম ${r.booking.room}, ${fmtDT(r.booking.checkin_at)}`);
      form.classList.add('hidden');
      if (!v.id && r.booking.phone) await bookingWhatsApp(r.booking, 'confirm');
      go('bookings');
    });
  }

  /** WhatsApp to the guest: booking confirmation or a reminder before arrival. */
  async function bookingWhatsApp(b, why) {
    const c = contentCache || (contentCache = (await api('/content')).content);
    const name = (c.hotelName && (c.hotelName.bn || c.hotelName.en)) || (hotel && hotel.name) || '';
    const msg = (why === 'confirm' ? `${name}: প্রিয় ${b.guest_name}, আপনার বুকিং নিশ্চিত হয়েছে।` : `${name}: প্রিয় ${b.guest_name}, আপনার বুকিংয়ের কথা মনে করিয়ে দিচ্ছি।`)
      + `\nরুম ${b.room} · চেক-ইন ${fmtDT(b.checkin_at)} · চেক-আউট ${fmtDT(b.checkout_at)}`
      + (b.advance ? `\nঅগ্রিম পেয়েছি: ${taka(b.advance)}` : '')
      + (c.receptionPhone && c.receptionPhone !== '0' ? `\nযোগাযোগ: ${c.receptionPhone}` : '');
    const url = `https://wa.me/${waNumber(b.phone)}?text=${encodeURIComponent(msg)}`;
    const v = await dialog(why === 'confirm' ? 'অতিথিকে বুকিং নিশ্চিতকরণ পাঠাবেন?' : 'অতিথিকে মনে করিয়ে দিন',
      `<p style="white-space:pre-line">${esc(msg)}</p>`, '📲 WhatsApp-এ পাঠান');
    if (v) window.open(url, '_blank', 'noopener');
  }

  async function pageCheckout(el) {
    const { rooms } = await api('/rooms');
    const occupied = rooms.filter((r) => r.guest_name);
    const pre = sessionStorage.getItem('room');
    sessionStorage.removeItem('room');
    el.innerHTML = `<h2>চেক-আউট ও বিল</h2>
      <div class="card"><label>রুম<select id="co-room"><option value="">— রুম বাছুন —</option>${occupied.map((r) => `<option value="${esc(r.number)}" ${r.number === pre ? 'selected' : ''}>${esc(r.number)} — ${esc(r.guest_name)}</option>`).join('')}</select></label>
      <div id="co-detail" style="margin-top:14px"></div></div>`;
    const sel = $('#co-room', el);
    const show = guard(async () => {
      const box = $('#co-detail', el);
      if (!sel.value) { box.innerHTML = occupied.length ? '' : '<p class="muted">এখন কোনো রুমে অতিথি নেই।</p>'; return; }
      const d = await api('/checkout/' + encodeURIComponent(sel.value));
      const svcTotal = d.orderLines.reduce((t, l) => t + l.amount, 0);
      const ids = [['মোবাইল', d.room.guest_phone], ['NID', d.room.guest_nid], ['পাসপোর্ট', d.room.guest_passport], ['লাইসেন্স', d.room.guest_license]].filter((x) => x[1]);
      const groups = orderGroups(d.orderLines);
      box.innerHTML = `<p><b>${esc(d.room.guest_name)}</b> · চেক-ইন ${dt(d.room.checkin_at)} · চেক-আউট ${dt(d.room.checkout_at)}</p>
        ${ids.length ? `<p class="muted">${ids.map(([k, v]) => `${k}: <b>${esc(v)}</b>`).join(' · ')}</p>` : ''}
        <div class="bill">
          <h3>১. রুম ভাড়া</h3>
          <div class="bill-row"><label>রাত<input type="number" id="b-nights" min="0" max="365" value="${d.nights}"></label>
            <span class="x">×</span><label>প্রতি রাতের ভাড়া (৳)<input type="number" id="b-rate" min="0" value="${d.rate || ''}" placeholder="0"></label>
            <span class="x">=</span><b class="amt" id="b-rent"></b></div>

          <h3>২. রুম সার্ভিস (${groups.length}টি অর্ডার)</h3>
          ${groups.length ? `<table class="bill-lines">${groups.map((g) => `<tr class="grp"><td colspan="2">🍽 ${String(g.billNo).startsWith('#') ? `অর্ডার <b>${esc(g.billNo)}</b> · এখনো পৌঁছানো হয়নি (চেক-আউটে বিল নং পাবে)` : `বিল নং <b>${esc(g.billNo)}</b>`} · ${fmtDT(g.at)}</td><td class="num">${taka(g.sum)}</td></tr>
            ${g.lines.map((l) => `<tr class="it"><td>${esc(l.desc)}</td><td class="num">${l.qty} × ${taka(l.price)}</td><td class="num">${taka(l.amount)}</td></tr>`).join('')}`).join('')}
            <tr class="sum"><td colspan="2">রুম সার্ভিস মোট</td><td class="num">${taka(svcTotal)}</td></tr></table>` : '<p class="muted">কোনো অপরিশোধিত অর্ডার নেই।</p>'}

          <h3>৩. অন্যান্য চার্জ</h3>
          <div id="b-extra"></div>
          <div class="chips">${QUICK_CHARGES.map((q) => `<button type="button" class="btn sm" data-q="${esc(q)}">+ ${esc(q)}</button>`).join('')}
            <button type="button" class="btn sm" data-q="">+ অন্য চার্জ</button></div>

          <h3>৪. ছাড়, সার্ভিস চার্জ ও ভ্যাট</h3>
          <div class="grid2">
            <label>ছাড়<span class="inline"><input type="number" id="b-disc" min="0" value="0"><select id="b-dtype"><option value="amount">৳ টাকা</option><option value="pct">% শতাংশ</option></select></span></label>
            <label>ছাড়ের কারণ<input id="b-dnote" maxlength="120" placeholder="যেমন: নিয়মিত অতিথি, কর্পোরেট রেট"></label>
            <label>সার্ভিস চার্জ (%)<input type="number" id="b-svc" min="0" max="100" step="0.5" value="${d.billing.servicePct || 0}"></label>
            <label>ভ্যাট (%)<input type="number" id="b-vat" min="0" max="100" step="0.5" value="${d.billing.vatPct || 0}"></label>
            <label>নোট<input id="b-note" maxlength="300"></label>
          </div>

          <h3>৫. পেমেন্ট — অগ্রিম ও আংশিক</h3>
          <div id="b-pays"></div>
          <div class="bill-row"><label>নতুন পেমেন্ট নিন (৳)<input type="number" id="pp-amt" min="1"></label>
            <label>কীভাবে<select id="pp-method">${Object.entries(PAY_NAMES).filter(([k]) => k !== 'due').map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
            <button type="button" class="btn" id="pp-add">+ পেমেন্ট যোগ</button></div>

          <table class="bill-total" id="b-total"></table>
          <div class="bill-row pay-now"><label>চেক-আউটে এখন নিচ্ছেন (৳)<input type="number" id="b-paynow" min="0"></label>
            <label>কীভাবে<select id="b-pay">${Object.entries(PAY_NAMES).map(([k, v]) => `<option value="${k}">${k === 'due' ? 'বাকি রাখুন' : v}</option>`).join('')}</select></label>
            <b class="amt" id="b-left"></b></div>
        </div>
        <div class="toolbar" style="margin-top:14px"><button class="btn" id="b-draft">🖨 খসড়া বিল দেখুন</button>
          <button class="btn primary" id="co-btn">✔ চেক-আউট ও ইনভয়েস তৈরি</button></div>
        <p class="muted">চেক-আউট করলে ইনভয়েস তৈরি হয় (রিপোর্ট পাতায় সব ইনভয়েস থাকে), টিভিতে নাম মুছে “সম্মানিত অতিথি” আসে, আর YouTube ও Netflix-এর লগইন মোছা হয়।</p>`;

      let payments = d.payments || [];
      const paidSoFar = () => payments.reduce((t, x) => t + x.amount, 0);
      const drawPays = () => {
        $('#b-pays', box).innerHTML = payments.length ? `<table class="bill-lines">${payments.map((x) => `<tr><td>${fmtDT(x.created_at)} · ${KIND_PAY[x.kind] || x.kind} · ${esc(PAY_NAMES[x.method] || x.method)}${x.note ? ` <span class="muted">(${esc(x.note)})</span>` : ''}</td>
          <td class="num">${taka(x.amount)}</td><td class="num"><button type="button" class="btn sm danger" data-delpay="${x.id}" title="মুছুন">✕</button></td></tr>`).join('')}
          <tr class="sum"><td>মোট পরিশোধিত</td><td class="num">${taka(paidSoFar())}</td><td></td></tr></table>` : '<p class="muted">এখনো কোনো অগ্রিম বা আংশিক পেমেন্ট নেই।</p>';
        $$('[data-delpay]', box).forEach((b) => { b.onclick = guard(async () => {
          if (!(await confirmBox('এই পেমেন্টটি মুছবেন?', 'মুছুন'))) return;
          await api('/stay-payments/' + b.dataset.delpay, { method: 'DELETE' });
          payments = payments.filter((x) => String(x.id) !== b.dataset.delpay); drawPays(); recalc(true);
        }); });
      };
      const extraBox = $('#b-extra', box);
      const addExtra = (desc = '', qty = 1, price = '') => {
        const row = document.createElement('div');
        row.className = 'bill-row extra';
        row.innerHTML = `<input class="e-desc" placeholder="বিবরণ" value="${esc(desc)}"><input class="e-qty" type="number" min="1" step="any" value="${qty}" title="পরিমাণ">
          <span class="x">×</span><input class="e-price" type="number" step="any" placeholder="দর (৳)" value="${price}"><b class="amt"></b><button type="button" class="btn sm danger" title="সরান">✕</button>`;
        $('button', row).onclick = () => { row.remove(); recalc(); };
        row.oninput = () => recalc();
        extraBox.appendChild(row);
        $(desc ? '.e-price' : '.e-desc', row).focus();
        recalc();
      };
      $$('[data-q]', box).forEach((b) => { b.onclick = () => addExtra(b.dataset.q); });

      const collect = () => {
        const nights = Math.max(0, Math.round(Number($('#b-nights', box).value) || 0));
        const rate = Math.max(0, Math.round(Number($('#b-rate', box).value) || 0));
        const extra = $$('.bill-row.extra', box).map((r) => ({ desc: $('.e-desc', r).value.trim(), qty: Number($('.e-qty', r).value) || 1, price: Math.round(Number($('.e-price', r).value) || 0) }))
          .filter((x) => x.desc);
        const lines = [];
        if (nights > 0 && rate > 0) lines.push({ desc: `রুম ভাড়া (Room ${d.room.number}) — ${nights} রাত`, qty: nights, price: rate, amount: nights * rate, kind: 'room' });
        lines.push(...d.orderLines, ...extra.map((x) => ({ ...x, amount: Math.round(x.qty * x.price), kind: 'extra' })));
        const money = { discount: Number($('#b-disc', box).value) || 0, discountType: $('#b-dtype', box).value,
          servicePct: Number($('#b-svc', box).value) || 0, vatPct: Number($('#b-vat', box).value) || 0 };
        return { nights, rate, extra, lines, money, discountNote: $('#b-dnote', box).value.trim(), payment: $('#b-pay', box).value, note: $('#b-note', box).value.trim(),
          payNow: $('#b-pay', box).value === 'due' ? 0 : Math.max(0, Math.round(Number($('#b-paynow', box).value) || 0)) };
      };
      let payNowTouched = false;
      function recalc(resetPay) {
        const c = collect();
        $('#b-rent', box).textContent = taka(c.nights * c.rate);
        $$('.bill-row.extra', box).forEach((r) => { $('.amt', r).textContent = taka((Number($('.e-qty', r).value) || 1) * (Number($('.e-price', r).value) || 0)); });
        const t = billTotals(c.lines, c.money);
        $('#b-total', box).innerHTML = `<tr><td>উপমোট</td><td class="num">${taka(t.subtotal)}</td></tr>
          ${t.discount ? `<tr><td>ছাড়${c.money.discountType === 'pct' ? ` (${c.money.discount}%)` : ''}</td><td class="num">− ${taka(t.discount)}</td></tr>` : ''}
          ${t.service ? `<tr><td>সার্ভিস চার্জ (${c.money.servicePct}%)</td><td class="num">${taka(t.service)}</td></tr>` : ''}
          ${t.vat ? `<tr><td>ভ্যাট (${c.money.vatPct}%)</td><td class="num">${taka(t.vat)}</td></tr>` : ''}
          <tr class="grand"><td>সর্বমোট</td><td class="num">${taka(t.total)}</td></tr>
          ${paidSoFar() ? `<tr><td>আগে পরিশোধিত (অগ্রিম/আংশিক)</td><td class="num">− ${taka(paidSoFar())}</td></tr>` : ''}
          <tr class="grand due"><td>${t.total - paidSoFar() < 0 ? 'অতিথিকে ফেরত দিতে হবে' : 'এখন পাওনা'}</td><td class="num">${taka(Math.abs(t.total - paidSoFar()))}</td></tr>`;
        const owe = Math.max(0, t.total - paidSoFar());
        const pn = $('#b-paynow', box);
        if (!payNowTouched || resetPay) pn.value = owe;
        const now2 = $('#b-pay', box).value === 'due' ? 0 : Math.max(0, Number(pn.value) || 0);
        const left = owe - now2;
        $('#b-left', box).innerHTML = left > 0 ? `বাকি থাকবে: <span style="color:var(--bad)">${taka(left)}</span>` : left < 0 ? `ফেরত: ${taka(-left)}` : '✔ পুরো পরিশোধ';
        return { c, t };
      }
      ['#b-nights', '#b-rate', '#b-disc', '#b-dtype', '#b-svc', '#b-vat'].forEach((q) => { $(q, box).oninput = () => recalc(); $(q, box).onchange = () => recalc(); });
      $('#b-paynow', box).oninput = () => { payNowTouched = true; recalc(); };
      $('#b-pay', box).onchange = () => recalc();
      $('#pp-add', box).onclick = guard(async () => {
        const amount = Math.round(Number($('#pp-amt', box).value) || 0);
        if (!(amount > 0)) { toast('টাকার পরিমাণ লিখুন'); return; }
        const r = await api('/stay-payments', { method: 'POST', body: { room: sel.value, amount, method: $('#pp-method', box).value } });
        payments = r.payments; $('#pp-amt', box).value = '';
        drawPays(); recalc(true);
        toast(`✔ ${taka(amount)} পেমেন্ট যোগ হয়েছে`);
      });
      drawPays();
      recalc();

      $('#b-draft', box).onclick = guard(async () => {
        const { c, t } = recalc();
        await printInvoice({ label: 'খসড়া · DRAFT', created_at: Date.now(), guest_name: d.room.guest_name, room: d.room.number,
          period_from: d.room.checkin_at, period_to: Date.now(), lines: c.lines, subtotal: t.subtotal, discount: t.discount,
          discount_note: c.discountNote, service_pct: c.money.servicePct, service_charge: t.service, vat_pct: c.money.vatPct, vat: t.vat,
          total: t.total, payment: c.payment, note: c.note, payments: payments.concat(c.payNow ? [{ created_at: Date.now(), kind: 'final', method: c.payment, amount: c.payNow }] : []),
          paid: paidSoFar() + c.payNow, due: t.total - paidSoFar() - c.payNow,
          guest_info: { phone: d.room.guest_phone, nid: d.room.guest_nid, passport: d.room.guest_passport, license: d.room.guest_license } });
      });
      $('#co-btn', box).onclick = guard(async () => {
        const { c, t } = recalc();
        if ($$('.bill-row.extra', box).some((r) => !$('.e-desc', r).value.trim() && Number($('.e-price', r).value))) { toast('অন্য চার্জের বিবরণ লিখুন'); return; }
        if (!(await confirmBox(`রুম ${sel.value} চেক-আউট করবেন? সর্বমোট বিল ${taka(t.total)}, পরিশোধ ${taka(paidSoFar() + c.payNow)}`, 'চেক-আউট'))) return;
        const due = t.total - paidSoFar() - c.payNow;
        if (due > 0 && !(await confirmBox(`${taka(due)} বাকি রেখে চেক-আউট করবেন? পরে রিপোর্ট পাতা থেকে আদায় করা যাবে।`, 'বাকি রেখে চেক-আউট'))) return;
        const r = await api('/checkout', { method: 'POST', body: { room: sel.value, nights: c.nights, rate: c.rate, extra: c.extra, ...c.money,
          discountNote: c.discountNote, payment: c.payment, note: c.note, payNow: c.payNow } });
        toast(r.delivery.delivered ? `✔ রুম ${sel.value} রিসেট হয়েছে` : `✔ রিসেট হয়েছে — টিভি অফলাইন, চালু হলে লগইন মোছা হবে`, 5000);
        if (r.invoice) await shareInvoice(r.invoice);
        go('checkout');
      });
    });
    sel.onchange = show;
    show();
  }

  const STATUS = { new: ['নতুন', 'p-warn'], preparing: ['তৈরি হচ্ছে', 'p-info'], delivered: ['পৌঁছানো', 'p-ok'], cancelled: ['বাতিল', 'p-bad'] };
  const statusPill = (s) => `<span class="pill ${STATUS[s][1]}">${STATUS[s][0]}</span>`;

  /** Paper for order slips: 'thermal' (80 mm receipt printer) or 'a4'. Remembered on this computer. */
  const slipPaper = () => { try { return localStorage.getItem('slipPaper') || 'thermal'; } catch (e) { return 'thermal'; } };
  const slipAuto = () => { try { return localStorage.getItem('slipAuto') === '1'; } catch (e) { return false; } };
  let contentCache = null;
  /**
   * Every order gets two bills: a kitchen copy (KOT — what to cook, no prices) and the guest's bill (prices, total,
   * “added to your room bill”, signature). Both print in one go, each on its own slip.
   */
  async function printOrderBills(o, which = 'both') {
    const c = contentCache || (contentCache = (await api('/content')).content);
    const name = c.hotelName?.bn || hotel?.name || '';
    const when = fmtDT(o.created_at);
    const kot = `<div class="slip">
      <div class="slip-h"><b>কিচেন কপি · KOT</b><div>${esc(name)}</div></div>
      <div class="slip-big">রুম ${esc(o.room)}</div>
      <div class="slip-meta">অর্ডার #${o.id} · ${when}${o.guest_name ? `<br>অতিথি: ${esc(o.guest_name)}` : ''}</div>
      <table class="slip-t">${o.items.map((i) => `<tr><td class="q">${i.qty} ×</td><td>${esc(i.name_bn)}${i.name_en ? `<div class="en">${esc(i.name_en)}</div>` : ''}</td></tr>`).join('')}</table>
      ${o.note ? `<div class="slip-note">নোট: ${esc(o.note)}</div>` : ''}
      <div class="slip-f">মোট ${o.items.reduce((t, i) => t + i.qty, 0)}টি আইটেম</div></div>`;
    const bill = `<div class="slip">
      <div class="slip-h">${c.logo ? `<img src="${esc(c.logo)}" alt="">` : ''}<b>${esc(name)}</b>${c.address ? `<div>${esc(c.address)}</div>` : ''}<div><b>অতিথির বিল · GUEST BILL</b></div></div>
      <div class="slip-meta">বিল নম্বর: ${o.bill_label ? esc(o.bill_label) : 'ORD-' + String(o.id).padStart(5, '0')}<br>তারিখ: ${when}<br>রুম: <b>${esc(o.room)}</b>${o.guest_name ? ` · অতিথি: ${esc(o.guest_name)}` : ''}</div>
      <table class="slip-t"><tr><th>খাবার</th><th class="num">পরিমাণ</th><th class="num">টাকা</th></tr>
        ${o.items.map((i) => `<tr><td>${esc(i.name_bn)}<div class="en">${i.qty} × ${taka(i.price)}</div></td><td class="num">${i.qty}</td><td class="num">${taka(i.price * i.qty)}</td></tr>`).join('')}
        <tr class="tot"><td colspan="2">সর্বমোট</td><td class="num">${taka(o.total)}</td></tr></table>
      ${o.note ? `<div class="slip-meta">নোট: ${esc(o.note)}</div>` : ''}
      <div class="slip-meta">এই বিল চেক-আউটের সময় রুমের বিলে যোগ হবে।</div>
      <div class="slip-sign">অতিথির স্বাক্ষর</div>
      <div class="slip-f">${esc(c.invoiceFooter || 'ধন্যবাদ')}</div></div>`;
    let area = document.getElementById('print-area');
    if (!area) { area = document.createElement('div'); area.id = 'print-area'; document.body.appendChild(area); }
    area.innerHTML = `<div class="slips ${slipPaper()}">${which !== 'bill' ? kot : ''}${which !== 'kot' ? bill : ''}</div>`;
    const st = document.createElement('style');
    st.textContent = slipPaper() === 'thermal' ? '@page { size: 80mm auto; margin: 3mm; }' : '@page { size: A5; margin: 10mm; }';
    document.head.appendChild(st);
    await Promise.all([...area.querySelectorAll('img')].map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; }))));
    window.print();
    setTimeout(() => st.remove(), 1000);
  }

  async function pageOrders(el) {
    const scope = sessionStorage.getItem('orderScope') || 'active';
    const { orders } = await api('/orders?scope=' + scope);
    const manage = can('orders.manage');
    el.innerHTML = `<h2>অর্ডার</h2>
      <div class="toolbar"><button class="btn ${scope === 'active' ? 'primary' : ''}" data-scope="active">চলমান</button>
        <button class="btn ${scope === 'all' ? 'primary' : ''}" data-scope="all">সব (শেষ ২০০)</button>
        <span class="muted">নতুন অর্ডার এলে শব্দ হবে — এই পাতা খোলা রাখুন।</span></div>
      <div class="card slip-opts"><b>🖨 অর্ডারের বিল</b> <span class="muted">প্রতিটি অর্ডারে দুটি বিল: কিচেন কপি (রান্নার জন্য) আর অতিথির বিল (দামসহ)।</span>
        <label class="inline-l">কাগজ <select id="slip-paper"><option value="thermal">৮০ মিমি রসিদ প্রিন্টার</option><option value="a4">A4 / A5 প্রিন্টার</option></select></label>
        <label class="inline-l"><input type="checkbox" id="slip-auto" style="width:auto"> নতুন অর্ডার এলে নিজে থেকে দুটি বিল প্রিন্ট</label></div>
      ${orders.length ? '' : '<p class="muted">কোনো অর্ডার নেই।</p>'}
      <div class="orders">${orders.map((o) => `<div class="order ${o.status === 'new' ? 'new' : ''}">
        <div class="h"><b>রুম ${esc(o.room)}</b>${statusPill(o.status)}</div>
        <div class="muted">#${o.id}${o.bill_label ? ` · বিল নং <b>${esc(o.bill_label)}</b>` : ''} · ${dt(o.created_at)}${o.guest_name ? ' · ' + esc(o.guest_name) : ''}${o.billed ? ' · বিলে যোগ' : ''}</div>
        <ul>${o.items.map((i) => `<li>${i.qty}× ${esc(i.name_bn)} <span class="muted">${taka(i.price * i.qty)}</span></li>`).join('')}</ul>
        ${o.note ? `<div class="muted">নোট: ${esc(o.note)}</div>` : ''}
        <div class="slip-btns"><button class="btn sm" data-slip="${o.id}" data-w="both">🖨 দুটি বিল</button>
          <button class="btn sm" data-slip="${o.id}" data-w="kot">কিচেন কপি</button><button class="btn sm" data-slip="${o.id}" data-w="bill">অতিথির বিল</button></div>
        <div class="h"><b>${taka(o.total)}</b><span>
          ${manage && o.status === 'new' ? `<button class="btn sm primary" data-id="${o.id}" data-st="preparing">তৈরি শুরু</button>` : ''}
          ${manage && o.status === 'preparing' ? `<button class="btn sm primary" data-id="${o.id}" data-st="delivered">পৌঁছানো হয়েছে</button>` : ''}
          ${manage && (o.status === 'new' || o.status === 'preparing') ? `<button class="btn sm danger" data-id="${o.id}" data-st="cancelled">বাতিল</button>` : ''}
        </span></div></div>`).join('')}</div>`;
    $$('[data-scope]', el).forEach((b) => { b.onclick = () => { sessionStorage.setItem('orderScope', b.dataset.scope); go('orders'); }; });
    $$('[data-slip]', el).forEach((b) => { b.onclick = guard(() => printOrderBills(orders.find((o) => o.id === Number(b.dataset.slip)), b.dataset.w)); });
    const paper = $('#slip-paper', el), auto = $('#slip-auto', el);
    paper.value = slipPaper(); auto.checked = slipAuto();
    paper.onchange = () => { try { localStorage.setItem('slipPaper', paper.value); } catch (e) { /* ignore */ } };
    auto.onchange = () => { try { localStorage.setItem('slipAuto', auto.checked ? '1' : '0'); } catch (e) { /* ignore */ } };
    $$('[data-st]', el).forEach((b) => {
      b.onclick = guard(async () => {
        if (b.dataset.st === 'cancelled' && !(await confirmBox('অর্ডারটি বাতিল করবেন?', 'বাতিল করুন'))) return;
        const r = await api(`/orders/${b.dataset.id}/status`, { method: 'POST', body: { status: b.dataset.st } });
        refreshOrderCount();
        // Delivered: the guest's bill for this order is made now — print it to hand over / get signed.
        if (b.dataset.st === 'delivered' && r.order) { toast(`✔ বিল ${r.order.bill_label} তৈরি হয়েছে`); await printOrderBills(r.order, 'bill'); }
        go('orders');
      });
    });
  }

  /** Signage accounts: the business name, logo and city in one place, and the scrolling text / messages below */
  async function pageStore(el) {
    const { content: c } = await api('/content');
    const wx = c.weather || {};
    const cityIdx = WX_CITIES.findIndex((x) => Number(wx.lat) === x.lat && Number(wx.lon) === x.lon);
    el.innerHTML = `<h2 data-notr>🏪 ${L('আমার দোকান', 'My store')}</h2>
      <p class="muted" data-notr>${L('আপনার প্রতিষ্ঠানের নাম, লোগো আর শহর — স্ক্রিনের ওপরের অংশে, ঘড়ি-আবহাওয়ায় আর নামাজের সময়ে এগুলোই দেখায়।', 'Your business name, logo and city — the screens show them in the header, the clock and weather, and the prayer times.')}</p>
      <form class="card st-card" id="stf" data-notr>
        <div class="st-grid">
          <div class="st-logo"><div class="st-logo-box" id="st-logo-box">${c.logo ? `<img src="${esc(c.logo)}" alt="">` : `<span>🏪</span>`}</div>
            <label class="btn sm media-add">${c.logo ? L('লোগো বদলান', 'Change logo') : L('+ লোগো দিন', '+ Add logo')}<input type="file" id="st-logo" accept="image/*" hidden></label>
            <small class="muted">${L('স্বচ্ছ পটভূমির PNG সবচেয়ে ভালো', 'a PNG with a transparent background looks best')}</small></div>
          <div class="st-fields">
            <label>${L('নাম (English)', 'Name (English)')}<input name="en" maxlength="60" value="${esc((c.hotelName || {}).en || '')}" placeholder="e.g. Station Cafe"></label>
            <label>${L('নাম (বাংলা)', 'Name (Bangla)')}<input name="bn" maxlength="60" value="${esc((c.hotelName || {}).bn || '')}" placeholder="${L('যেমন: স্টেশন ক্যাফে', 'e.g. স্টেশন ক্যাফে')}"></label>
            <label>${L('শহর (ঘড়ি, আবহাওয়া ও নামাজের সময়ের জন্য)', 'City (for the clock, weather and prayer times)')}<select name="city">
              <option value="">${L('— বাছুন —', '— choose —')}</option>${WX_CITIES.map((x, i) => `<option value="${i}" ${i === cityIdx ? 'selected' : ''}>${esc(L(x.bn, x.en))}</option>`).join('')}</select></label>
          </div>
        </div>
        <div class="toolbar"><button class="btn primary">💾 ${L('সেভ করুন', 'Save')}</button><span class="muted">${L('সেভ করলে কয়েক সেকেন্ডে সব স্ক্রিনে বদলাবে।', 'The screens change within seconds of saving.')}</span></div>
      </form>
      <div class="st-sec" data-notr><h3>📢 ${L('চলমান লেখা ও বার্তা', 'Scrolling text & messages')}</h3>
        <p class="muted">${L('স্ক্রিনের নিচে চলমান লেখা, বা পুরো পর্দার বার্তা — সব স্ক্রিনে, এক গ্রুপে বা এক স্ক্রিনে, শুরু আর শেষের সময়সহ। এখনই জরুরি কিছু দেখাতে ড্যাশবোর্ডের “Show now” ব্যবহার করুন।', 'Text that scrolls along the bottom, or a full-screen message — on every screen, one group or one screen, with a start and end time. For something urgent right now, use “Show now” on the dashboard.')}</p></div>
      <div id="st-notices"></div>`;
    let logo = null;
    $('#st-logo', el).onchange = guard(async (e) => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      logo = await readImage(f);
      $('#st-logo-box', el).innerHTML = `<img src="${esc(logo)}" alt="">`;
    });
    $('#stf', el).onsubmit = guard(async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target).entries());
      const next = { hotelName: { bn: f.bn.trim(), en: f.en.trim() } };
      const city = WX_CITIES[Number(f.city)];
      if (f.city !== '' && city) next.weather = { city: { bn: city.bn, en: city.en }, lat: city.lat, lon: city.lon };
      if (logo) next.logo = logo;
      await api('/content', { method: 'PUT', body: { content: next } });
      toast(L('✔ সেভ হয়েছে — স্ক্রিনে পাঠানো হচ্ছে', '✔ Saved — sending to the screens'));
      go('store');
    });
    // the scrolling text and messages: the notices page, drawn here
    if (can('notices')) await pageNotices($('#st-notices', el), true);
  }

  async function pageNotices(el, inside) {
    const { notices, now } = await api('/notices');
    el.innerHTML = `${inside ? '' : '<h2>বার্তা ও নোটিশ</h2>'}
      <form class="card" id="nf">
        <div class="grid2">
          <label>কাকে পাঠাবেন<select name="targetType" id="tt"><option value="all">সব টিভি</option><option value="floor">একটা ফ্লোর</option><option value="room">একটা রুম</option></select></label>
          <label id="tgt-wrap" class="hidden">ফ্লোর / রুম নম্বর<input name="target" placeholder="যেমন: 2 বা 204"></label>
          <label>ধরন<select name="style"><option value="ticker">চলমান বার (নিচে)</option><option value="popup">পুরো পর্দার পপ-আপ</option></select></label>
          <label>শুরু (খালি = এখনই)<input type="datetime-local" name="startsAt"></label>
          <label>শেষ (খালি = যতক্ষণ না মোছেন)<input type="datetime-local" name="endsAt"></label>
        </div>
        <div class="grid2" style="margin-top:12px">
          <label>বাংলা লেখা<textarea name="textBn" maxlength="500"></textarea></label>
          <label>English text<textarea name="textEn" maxlength="500"></textarea></label>
        </div>
        <div style="margin-top:12px"><button class="btn primary">পাঠান</button></div>
      </form>
      <div class="card table-wrap"><h3>নোটিশের তালিকা</h3>
        ${notices.length ? `<table><tr><th>লক্ষ্য</th><th>ধরন</th><th>লেখা</th><th>সময়</th><th>অবস্থা</th><th></th></tr>
        ${notices.map((n) => {
          const active = (!n.starts_at || n.starts_at <= now) && (!n.ends_at || n.ends_at > now);
          const ended = n.ends_at && n.ends_at <= now;
          return `<tr><td>${n.target_type === 'all' ? 'সব টিভি' : n.target_type === 'floor' ? 'ফ্লোর ' + esc(n.target) : 'রুম ' + esc(n.target)}</td>
            <td>${n.style === 'ticker' ? 'চলমান বার' : 'পপ-আপ'}</td>
            <td>${esc(n.text_bn)}${n.text_en ? `<div class="muted">${esc(n.text_en)}</div>` : ''}</td>
            <td>${n.starts_at ? dt(n.starts_at) : 'এখনই'} → ${n.ends_at ? dt(n.ends_at) : '—'}</td>
            <td>${active ? '<span class="pill p-ok">চলছে</span>' : ended ? '<span class="pill p-mute">শেষ</span>' : '<span class="pill p-info">অপেক্ষায়</span>'}</td>
            <td><button class="btn sm danger" data-del="${n.id}">মুছুন</button></td></tr>`;
        }).join('')}</table>` : '<p class="muted">কোনো নোটিশ নেই।</p>'}</div>`;
    $('#tt', el).onchange = (e) => $('#tgt-wrap', el).classList.toggle('hidden', e.target.value === 'all');
    $('#nf', el).onsubmit = guard(async (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target).entries());
      v.startsAt = v.startsAt ? new Date(v.startsAt).toISOString() : null;
      v.endsAt = v.endsAt ? new Date(v.endsAt).toISOString() : null;
      await api('/notices', { method: 'POST', body: v });
      toast('✔ নোটিশ পাঠানো হয়েছে');
      go(current);
    });
    $$('[data-del]', el).forEach((b) => {
      b.onclick = guard(async () => {
        if (!(await confirmBox('নোটিশটি মুছবেন? টিভি থেকে সাথে সাথে সরে যাবে।', 'মুছুন'))) return;
        await api('/notices/' + b.dataset.del, { method: 'DELETE' });
        go(current);
      });
    });
  }

  /**
   * Camera photos (4000×3000, 5–10 MB) are too big for low-memory TVs, which then show nothing.
   * Shrink pictures larger than full HD (or over 1.5 MB) before uploading. GIFs are left alone.
   */
  async function shrinkImage(file, maxW = 1920, maxH = 1080) {
    if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
    let img;
    try {
      img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
    } catch (e) { return file; }
    const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
    URL.revokeObjectURL(img.src);
    if (scale === 1 && file.size <= 1.5 * 1048576) return file;
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * scale);
    c.height = Math.round(img.naturalHeight * scale);
    const g = c.getContext('2d');
    const png = file.type === 'image/png' && file.size <= 3 * 1048576; // keep small PNGs (logos with transparency) as PNG
    if (!png) { g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((res) => c.toBlob(res, png ? 'image/png' : 'image/jpeg', 0.86));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, png ? '.png' : '.jpg'), { type: blob.type }) : file;
  }

  async function readImage(file) {
    if (!file) return null;
    file = await shrinkImage(file);
    if (file.size > 8 * 1024 * 1024) throw new Error('ছবি ৮ MB-এর বেশি');
    const dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
    return (await api('/upload', { method: 'POST', body: { dataUrl } })).url;
  }

  async function pageMenu(el) {
    const { items } = await api('/menu');
    el.innerHTML = `<h2>রুম সার্ভিস মেনু</h2>
      <div class="toolbar"><button class="btn primary" id="add">+ নতুন খাবার</button></div>
      <div class="card table-wrap"><table><tr><th></th><th>বিভাগ</th><th>নাম</th><th class="num">দাম</th><th>অবস্থা</th><th></th></tr>
        ${items.map((m) => `<tr><td>${m.image ? `<img class="thumb" src="${esc(m.image)}" alt="">` : ''}</td><td>${esc(m.category)}</td>
          <td>${esc(m.name_bn)}<div class="muted">${esc(m.name_en)}</div></td><td class="num">${taka(m.price)}</td>
          <td><button class="btn sm" data-toggle="${m.id}">${m.available ? '<span class="pill p-ok">পাওয়া যাচ্ছে</span>' : '<span class="pill p-bad">এখন পাওয়া যাচ্ছে না</span>'}</button></td>
          <td><button class="btn sm" data-edit="${m.id}">বদলান</button> <button class="btn sm danger" data-del="${m.id}">মুছুন</button></td></tr>`).join('')}
      </table></div>`;
    const cats = [...new Set(items.map((m) => m.category))];
    const edit = guard(async (m = {}) => {
      const v = await dialog(m.id ? 'খাবার বদলান' : 'নতুন খাবার', `
        <label>বিভাগ<input name="category" list="cats" value="${esc(m.category || '')}"><datalist id="cats">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist></label>
        <div class="grid2"><label>নাম (বাংলা)<input name="name_bn" required value="${esc(m.name_bn || '')}"></label>
        <label>Name (English)<input name="name_en" value="${esc(m.name_en || '')}"></label></div>
        <div class="grid2"><label>বিবরণ (বাংলা)<input name="description_bn" value="${esc(m.description_bn || '')}"></label>
        <label>Description<input name="description_en" value="${esc(m.description_en || '')}"></label></div>
        <div class="grid2"><label>দাম (টাকা)<input name="price" type="number" min="0" required value="${esc(m.price ?? '')}"></label>
        <label>ক্রম<input name="sort" type="number" value="${esc(m.sort ?? items.length)}"></label></div>
        <label>ছবি<input type="file" name="imageFile" accept="image/*"></label>
        ${m.image ? `<img class="img-prev" src="${esc(m.image)}" alt=""><label><input type="checkbox" name="removeImage" style="width:auto"> ছবি সরান</label>` : ''}`);
      if (!v) return;
      const file = $('#dlg-form input[name=imageFile]').files[0];
      let image = m.image || null;
      if (file) image = await readImage(file);
      if (v.removeImage) image = null;
      await api('/menu', { method: 'POST', body: { ...m, ...v, image, price: Number(v.price), sort: Number(v.sort), available: m.id ? m.available : true } });
      toast('✔ মেনু সেভ হয়েছে — সব টিভিতে পৌঁছে যাচ্ছে');
      go('menu');
    });
    $('#add', el).onclick = () => edit({});
    $$('[data-edit]', el).forEach((b) => { b.onclick = () => edit(items.find((m) => m.id === Number(b.dataset.edit))); });
    $$('[data-toggle]', el).forEach((b) => {
      b.onclick = guard(async () => {
        const m = items.find((x) => x.id === Number(b.dataset.toggle));
        await api('/menu', { method: 'POST', body: { ...m, available: !m.available } });
        go('menu');
      });
    });
    $$('[data-del]', el).forEach((b) => {
      b.onclick = guard(async () => {
        if (!(await confirmBox('খাবারটি মেনু থেকে মুছবেন?', 'মুছুন'))) return;
        await api('/menu/' + b.dataset.del, { method: 'DELETE' });
        go('menu');
      });
    });
  }

  const WX_CITIES = [{"bn": "ঢাকা", "en": "Dhaka", "lat": 23.8103, "lon": 90.4125}, {"bn": "চট্টগ্রাম", "en": "Chattogram", "lat": 22.3569, "lon": 91.7832}, {"bn": "কক্সবাজার", "en": "Cox's Bazar", "lat": 21.4272, "lon": 92.0058}, {"bn": "সিলেট", "en": "Sylhet", "lat": 24.8949, "lon": 91.8687}, {"bn": "শ্রীমঙ্গল", "en": "Sreemangal", "lat": 24.3065, "lon": 91.7296}, {"bn": "খুলনা", "en": "Khulna", "lat": 22.8456, "lon": 89.5403}, {"bn": "রাজশাহী", "en": "Rajshahi", "lat": 24.3745, "lon": 88.6042}, {"bn": "রংপুর", "en": "Rangpur", "lat": 25.7439, "lon": 89.2752}, {"bn": "বরিশাল", "en": "Barishal", "lat": 22.701, "lon": 90.3535}, {"bn": "কুয়াকাটা", "en": "Kuakata", "lat": 21.8167, "lon": 90.1167}];
  async function pageContent(el) {
    const [{ content: c }, { rooms }] = await Promise.all([api('/content'), api('/rooms')]);
    const svcRow = (s = {}) => `<div class="item"><input name="icon" value="${esc(s.icon || '')}" placeholder="🍽">
      <input name="name_bn" value="${esc(s.name?.bn || '')}" placeholder="নাম (বাংলা)"><input name="name_en" value="${esc(s.name?.en || '')}" placeholder="Name">
      <input name="extra" value="${esc(s.hours ?? s.distance ?? '')}" placeholder="সময় / দূরত্ব"><input name="note_bn" value="${esc(s.note?.bn || '')}" placeholder="নোট">
      <button type="button" class="btn sm danger" data-rm>✕</button></div>`;
    const lt = c.liveTv || { mode: 'tuner', package: '', channels: [] };
    const pc = Object.assign({ interval: 8, screensaver: 5, home: true }, c.promo || {});
    const qr = Object.assign({ wifi: true, menu: true }, c.qr || {});
    const promoRow = (p = {}) => `<div class="promo-row" data-image="${esc(p.image || '')}">
      <div class="promo-img">${p.image ? `<img src="${esc(p.image)}" alt="">` : '<span class="muted">ছবি নেই</span>'}</div>
      <div class="promo-fields"><div class="grid2">
        <input name="p_title_bn" value="${esc(p.title?.bn || '')}" placeholder="শিরোনাম (বাংলা) — যেমন: আজ রাতে বুফে ডিনার">
        <input name="p_title_en" value="${esc(p.title?.en || '')}" placeholder="Title (English)">
        <input name="p_text_bn" value="${esc(p.text?.bn || '')}" placeholder="ছোট লেখা (বাংলা) — যেমন: রাত ৮টা, ৳১৫০০">
        <input name="p_text_en" value="${esc(p.text?.en || '')}" placeholder="Short text (English)"></div>
        <div class="row" style="margin-top:6px"><input type="file" accept="image/*" data-pimg><button type="button" class="btn sm" data-pup>▲</button><button type="button" class="btn sm danger" data-prm>✕ সরান</button></div>
      </div></div>`;
    const wx = c.weather || {};
    el.innerHTML = `<h2>কনটেন্ট</h2>
      ${isHotel() ? '' : '<style>#svc,#near,#promos,#features,#livetv-card,.ho{display:none}</style>'}
      <form id="cf">
        <div class="card"><h3>${isHotel() ? 'হোটেল' : 'প্রতিষ্ঠান'}</h3><div class="grid2">
          <label>${isHotel() ? 'হোটেলের নাম (বাংলা)' : 'প্রতিষ্ঠানের নাম (বাংলা)'}<input name="hotelName_bn" value="${esc(c.hotelName?.bn)}"></label>
          <label>${isHotel() ? 'Hotel name (English)' : 'Name (English)'}<input name="hotelName_en" value="${esc(c.hotelName?.en)}"></label>
          <label class="ho">স্বাগত বার্তা (বাংলা)<input name="welcome_bn" value="${esc(c.welcome?.bn)}"></label>
          <label class="ho">Welcome message<input name="welcome_en" value="${esc(c.welcome?.en)}"></label>
          <label class="ho">Wi-Fi নাম<input name="wifi_ssid" value="${esc(c.wifi?.ssid)}"></label>
          <label class="ho">Wi-Fi পাসওয়ার্ড<input name="wifi_password" value="${esc(c.wifi?.password)}"></label>
          <label class="ho">রিসেপশনের নম্বর<input name="receptionPhone" value="${esc(c.receptionPhone)}"></label>
          <label class="ho">হোটেলের ঠিকানা (ইনভয়েস ও রিপোর্টে)<input name="address" value="${esc(c.address || '')}" placeholder="যেমন: কলাতলী রোড, কক্সবাজার"></label>
          <label class="ho">ইমেইল (ইনভয়েসে)<input name="email" value="${esc(c.email || '')}"></label>
          <label class="ho">ইনভয়েসের নিচের লেখা<input name="invoiceFooter" value="${esc(c.invoiceFooter || '')}"></label>
          <label class="ho">সাধারণ চেক-আউটের সময়<input name="checkoutTime" value="${esc(c.checkoutTime)}"></label>
          ${isHotel() ? `<label>চেক-আউট বিলে ভ্যাট (%) — ০ = নেই<input type="number" name="vatPct" min="0" max="100" step="0.5" value="${Number(c.billing?.vatPct) || 0}"></label>
          <label>চেক-আউট বিলে সার্ভিস চার্জ (%) — ০ = নেই<input type="number" name="servicePct" min="0" max="100" step="0.5" value="${Number(c.billing?.servicePct) || 0}"></label>` : ''}
          ${isHotel() ? `${isSuper()
            ? `<label>টিভির ডিজাইন (অতিথি টিভি) — শুধু সুপার অ্যাডমিন<select name="tvTheme">${TV_THEMES.map(([v, n]) => `<option value="${v}" ${(c.tvTheme || 'royal') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`
            : `<label>টিভির ডিজাইন (অতিথি টিভি)<input value="${esc((TV_THEMES.find((x) => x[0] === (c.tvTheme || 'royal')) || TV_THEMES[0])[1])}" disabled><small class="muted">ডিজাইন বদলাতে সুপার অ্যাডমিনের সাথে যোগাযোগ করুন</small></label>`}
          <label>নামের নিচের লেখা (ঐচ্ছিক, যেমন: কক্সবাজার · বাংলাদেশ)<input name="tagline" maxlength="60" value="${esc(taglineText(c.tagline))}"></label>
          <label>রুমে অতিথি না থাকলে টিভির ভাষা<select name="defaultLang"><option value="bn" ${c.defaultLang !== 'en' ? 'selected' : ''}>বাংলা</option><option value="en" ${c.defaultLang === 'en' ? 'selected' : ''}>English</option></select></label>` : ''}
          <label>লোগো<input type="file" id="logo" accept="image/*">${c.logo ? `<img class="img-prev" src="${esc(c.logo)}" alt="">` : ''}</label>
          <label>ব্যাকগ্রাউন্ড ছবি<input type="file" id="bgimg" accept="image/*">${c.background ? `<img class="img-prev" src="${esc(c.background)}" alt=""><span><input type="checkbox" id="bg-rm" style="width:auto"> সরান</span>` : ''}</label>
        </div></div>
        <div class="card list-edit" id="svc"><h3>হোটেল সেবা ও সময়</h3>${(c.services || []).map(svcRow).join('')}<button type="button" class="btn sm" data-add="svc">+ সেবা যোগ</button></div>
        <div class="card list-edit" id="near"><h3>আশপাশের জায়গা</h3>${(c.nearby || []).map(svcRow).join('')}<button type="button" class="btn sm" data-add="near">+ জায়গা যোগ</button></div>
        <div class="card"><h3>আবহাওয়া (টিভিতে সময়ের পাশে তাপমাত্রা)</h3><div class="grid2">
          <label>শহর বাছুন<select id="wx-city"><option value="">— নিজে লিখুন —</option>${WX_CITIES.map((c, i) => `<option value="${i}" ${Number(wx.lat) === c.lat && Number(wx.lon) === c.lon ? 'selected' : ''}>${esc(c.bn)}</option>`).join('')}</select></label>
          <label>জায়গার নাম<input name="wx_city" value="${esc(wx.city?.bn || '')}"></label>
          <label>অক্ষাংশ (latitude)<input name="wx_lat" value="${esc(wx.lat ?? '')}" placeholder="23.8103"></label>
          <label>দ্রাঘিমাংশ (longitude)<input name="wx_lon" value="${esc(wx.lon ?? '')}" placeholder="90.4125"></label>
        </div><p class="muted">অন্য জায়গার জন্য: Google Maps-এ আপনার জায়গায় চেপে ধরলে যে দুটো সংখ্যা আসে (যেমন 21.4272, 92.0058) সেগুলো দিন। খালি রাখলে টিভিতে তাপমাত্রা দেখাবে না। তাপমাত্রা আসে Open-Meteo থেকে, টিভিতে ইন্টারনেট লাগে।</p></div>
        <div class="card" id="promos"><h3>প্রোমো ও বিজ্ঞাপন স্লাইড</h3>
          <p class="muted">হোটেলের অফার (বুফে, স্পা, প্যাকেজ) বা বাইরের কোম্পানির বিজ্ঞাপন। হোম স্ক্রিনের ডান পাশে ঘুরে ঘুরে দেখাবে, আর রিমোট কিছুক্ষণ না চাপলে পুরো স্ক্রিন জুড়ে স্লাইডশো চলবে। ছবি 16:9 (যেমন 1600×900) হলে সবচেয়ে ভালো দেখায়।</p>
          <div id="promo-list">${(c.promos || []).map(promoRow).join('')}</div>
          <button type="button" class="btn sm" id="padd">+ স্লাইড যোগ</button>
          <div class="grid2" style="margin-top:12px">
            <label>প্রতি স্লাইড কত সেকেন্ড<input name="pc_interval" type="number" min="3" max="120" value="${esc(pc.interval)}"></label>
            <label>রিমোট না চাপলে কত মিনিট পর স্লাইডশো (০ = বন্ধ)<input name="pc_saver" type="number" min="0" max="120" value="${esc(pc.screensaver)}"></label>
          </div>
          <label><span><input type="checkbox" name="pc_home" style="width:auto" ${pc.home !== false ? 'checked' : ''}> হোম স্ক্রিনেও স্লাইড দেখান</span></label>
        </div>
        <div class="card" id="features"><h3>টিভির ফিচার</h3>
          <label><span><input type="checkbox" name="f_qrwifi" style="width:auto" ${qr.wifi !== false ? 'checked' : ''}> Wi-Fi QR কোড — অতিথি স্ক্যান করলেই ফোন Wi-Fi-তে যুক্ত হবে</span></label>
          <label><span><input type="checkbox" name="f_qrmenu" style="width:auto" ${qr.menu !== false ? 'checked' : ''}> মেনু QR কোড — অতিথি নিজের ফোন থেকে মেনু দেখে অর্ডার দিতে ও বিল দেখতে পারবেন (চেক-ইন থাকলে)</span></label>
          <label><span><input type="checkbox" name="f_bill" style="width:auto" ${c.showBill !== false ? 'checked' : ''}> “আমার বিল” — টিভিতে চলতি বিল (রুম ভাড়া + রুম সার্ভিস)</span></label>
          <label><span><input type="checkbox" name="f_cast" style="width:auto" ${c.cast !== false ? 'checked' : ''}> “ফোন থেকে টিভিতে” — ফোনের ভিডিও টিভিতে দেখানোর নির্দেশনা</span></label>
        </div>
        <div class="card" id="livetv-card"><h3>লাইভ টিভি</h3><div class="grid2">
          <label>উৎস<select name="lt_mode"><option value="tuner" ${lt.mode === 'tuner' || !lt.mode ? 'selected' : ''}>ইনপুট বাছাই পাতা (HDMI বক্স, টিভি চ্যানেল, AV)</option><option value="direct" ${lt.mode === 'direct' ? 'selected' : ''}>সরাসরি টিভির টিউনার খুলুন</option><option value="iptv" ${lt.mode === 'iptv' ? 'selected' : ''}>হোটেলের IPTV</option></select></label>
          <label>টিউনার অ্যাপের প্যাকেজ (খালি = নিজে খুঁজে নেবে)<input name="lt_package" value="${esc(lt.package)}" placeholder="com.mediatek.wwtv.tvcenter"></label>
        </div>
        <label style="margin-top:10px">IPTV চ্যানেল — প্রতি লাইনে: নাম | স্ট্রিম URL (HLS .m3u8 বা http)
          <textarea name="lt_channels" rows="5">${esc((lt.channels || []).map((x) => `${x.name} | ${x.url}`).join('\n'))}</textarea></label></div>
        <div class="toolbar"><button class="btn primary">সব সেভ করুন</button><span class="muted">সেভ করলে কয়েক সেকেন্ডে সব টিভিতে পৌঁছে যায়।</span></div>
      </form>
      <div class="card"><h3>${isHotel() ? 'রুমের তালিকা' : 'স্ক্রিনের তালিকা'}</h3>
        <div class="row"><label>রুম নম্বর<input id="rn" placeholder="${isHotel() ? '305' : 'যেমন 7'}"></label><label>ফ্লোর<input id="rf" placeholder="${isHotel() ? '3' : 'যেমন গুলশান শাখা'}"></label><button class="btn" id="radd">যোগ / বদলান</button></div>
        <div class="checks" style="margin-top:12px">${rooms.map((r) => `<label>${esc(r.number)} <span class="muted">ফ্লোর ${esc(r.floor)}</span> <button class="btn sm ghost" data-rdel="${esc(r.number)}">✕</button></label>`).join('')}</div>
      </div>`;
    $$('[data-add]', el).forEach((b) => { b.onclick = () => b.insertAdjacentHTML('beforebegin', svcRow()); });
    $('#padd', el).onclick = () => $('#promo-list', el).insertAdjacentHTML('beforeend', promoRow());
    $('#promo-list', el).addEventListener('click', (e) => {
      const row = e.target.closest('.promo-row');
      if (e.target.matches('[data-prm]')) row.remove();
      else if (e.target.matches('[data-pup]') && row.previousElementSibling) row.parentNode.insertBefore(row, row.previousElementSibling);
    });
    $('#promo-list', el).addEventListener('change', guard(async (e) => {
      if (!e.target.matches('[data-pimg]') || !e.target.files[0]) return;
      const row = e.target.closest('.promo-row');
      const url = await readImage(e.target.files[0]);
      row.dataset.image = url;
      $('.promo-img', row).innerHTML = `<img src="${esc(url)}" alt="">`;
      e.target.value = '';
    }));
    $('#wx-city', el).onchange = (e) => {
      const c = WX_CITIES[Number(e.target.value)];
      if (!c || e.target.value === '') return;
      $('[name=wx_city]', el).value = c.bn; $('[name=wx_lat]', el).value = c.lat; $('[name=wx_lon]', el).value = c.lon;
    };
    el.addEventListener('click', (e) => { if (e.target.matches('[data-rm]')) e.target.closest('.item').remove(); });
    const readList = (id, key) => $$(`#${id} .item`, el).map((row) => {
      const g = (n) => $(`[name=${n}]`, row).value.trim();
      if (!g('name_bn') && !g('name_en')) return null;
      return { icon: g('icon'), name: { bn: g('name_bn'), en: g('name_en') }, [key]: g('extra'), note: { bn: g('note_bn'), en: g('note_bn') } };
    }).filter(Boolean);
    $('#cf', el).onsubmit = guard(async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target).entries());
      const next = {
        hotelName: { bn: f.hotelName_bn, en: f.hotelName_en },
        welcome: { bn: f.welcome_bn, en: f.welcome_en },
        wifi: { ssid: f.wifi_ssid, password: f.wifi_password },
        receptionPhone: f.receptionPhone, checkoutTime: f.checkoutTime,
        address: f.address.trim(), email: f.email.trim(), invoiceFooter: f.invoiceFooter.trim(),
        ...(f.vatPct != null ? { billing: { vatPct: Math.min(100, Math.max(0, Number(f.vatPct) || 0)), servicePct: Math.min(100, Math.max(0, Number(f.servicePct) || 0)) } } : {}),
        services: readList('svc', 'hours'), nearby: readList('near', 'distance'),
        weather: (() => {
          const lat = parseFloat(f.wx_lat), lon = parseFloat(f.wx_lon);
          if (!Number.isFinite(lat) || !Number.isFinite(lon)) return { city: { bn: '', en: '' }, lat: null, lon: null };
          if (Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error('অক্ষাংশ/দ্রাঘিমাংশ ঠিক নয়');
          const known = WX_CITIES.find((c) => c.bn === f.wx_city.trim());
          return { city: { bn: f.wx_city.trim(), en: known ? known.en : f.wx_city.trim() }, lat, lon };
        })(),
        promos: $$('#promo-list .promo-row', el).map((row) => {
          const g = (n) => $(`[name=${n}]`, row).value.trim();
          return { image: row.dataset.image || '', title: { bn: g('p_title_bn'), en: g('p_title_en') }, text: { bn: g('p_text_bn'), en: g('p_text_en') } };
        }).filter((p) => p.image || p.title.bn || p.title.en),
        promo: { interval: Math.max(3, Number(f.pc_interval) || 8), screensaver: Math.max(0, Number(f.pc_saver) || 0), home: !!f.pc_home },
        qr: { wifi: !!f.f_qrwifi, menu: !!f.f_qrmenu },
        ...(isHotel() ? { tagline: { bn: taglineText(f.tagline), en: taglineText(f.tagline) }, defaultLang: f.defaultLang === 'en' ? 'en' : 'bn' } : {}),
        ...(isHotel() && isSuper() && f.tvTheme ? { tvTheme: f.tvTheme } : {}),
        showBill: !!f.f_bill,
        cast: !!f.f_cast,
        liveTv: {
          mode: f.lt_mode, package: f.lt_package.trim(),
          channels: f.lt_channels.split('\n').map((l) => l.split('|').map((s) => s.trim())).filter((p) => p[0] && p[1]).map(([name, url]) => ({ name, url }))
        }
      };
      const logo = $('#logo', el).files[0], bg = $('#bgimg', el).files[0];
      if (logo) next.logo = await readImage(logo);
      if (bg) next.background = await readImage(bg);
      if ($('#bg-rm', el)?.checked) next.background = '';
      await api('/content', { method: 'PUT', body: { content: next } });
      toast('✔ সেভ হয়েছে — টিভিতে পাঠানো হচ্ছে');
      go('content');
    });
    $('#radd', el).onclick = guard(async () => {
      await api('/rooms', { method: 'POST', body: { number: $('#rn', el).value.trim(), floor: $('#rf', el).value.trim() } });
      go('content');
    });
    $$('[data-rdel]', el).forEach((b) => {
      b.onclick = guard(async (e) => {
        e.preventDefault();
        if (!(await confirmBox(`রুম ${b.dataset.rdel} তালিকা থেকে মুছবেন?`, 'মুছুন'))) return;
        await api('/rooms/' + encodeURIComponent(b.dataset.rdel), { method: 'DELETE' });
        go('content');
      });
    });
  }

  // ---------------------------------------------------------------- media lists (signage / showroom)
  let mediaCloud = null; // { configured, maxMb } — asked once
  /** PUT straight to cloud storage (R2) with a presigned URL, showing progress. */
  function putWithProgress(url, file, label) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open('PUT', url);
      x.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
      x.upload.onprogress = (e) => { if (e.lengthComputable) toast(`${label} — ${Math.round((e.loaded / e.total) * 100)}%`, 600000); };
      x.onload = () => (x.status >= 200 && x.status < 300 ? resolve() : reject(new Error(`${file.name}: ক্লাউডে আপলোড হয়নি (${x.status})`)));
      // A CORS refusal looks like a network error: the bucket must allow PUT from this admin address.
      x.onerror = () => reject(new Error(`${file.name}: ক্লাউডে পৌঁছানো গেল না — ইন্টারনেট, নাকি R2 bucket-এর CORS-এ এই ঠিকানা অনুমতি পায়নি দেখুন`));
      x.send(file);
    });
  }
  async function uploadMedia(file, label = file.name) {
    file = await shrinkImage(file);
    if (!mediaCloud) mediaCloud = await api('/media/cloud').catch(() => ({ configured: false, maxMb: 200 }));
    if (mediaCloud.configured) {
      // Videos and pictures go to R2: TVs download them from there, not from this server.
      if (file.size > mediaCloud.maxMb * 1048576) throw new Error(`${file.name}: ২ GB-এর বেশি`);
      const p = await api('/media/presign', { method: 'POST', body: { type: file.type, size: file.size, name: file.name } });
      await putWithProgress(p.uploadUrl, file, label);
      return { url: p.url, type: p.type, size: file.size };
    }
    if (file.size > 200 * 1048576) throw new Error(`${file.name}: ২০০ MB-এর বেশি`);
    const r = await fetch('/api/upload-media', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name || '') }, body: file });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`${file.name}: ${d.error || r.status}`);
    return d;
  }
  const newId = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const rowAttrs = (it) => `data-id="${esc(it.id || newId())}" data-name="${esc(it.name || '')}" data-from="${esc(it.from || '')}" data-to="${esc(it.to || '')}"`;
  // start / end dates of a playlist row (Bangladesh time, whole days); empty = always
  const todayBd = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
  function addDates(row) {
    if (!row || $('.it-dates', row)) return;
    const info = $('.media-info', row); if (!info) return;
    const f = row.dataset.from || '', t = row.dataset.to || '', d = todayBd();
    const state = t && t < d ? '<span class="pill p-bad">শেষ হয়েছে</span>' : f && f > d ? '<span class="pill p-mute">এখনো শুরু হয়নি</span>' : '';
    info.insertAdjacentHTML('beforeend', `<span class="it-dates"><label class="inline">শুরু <input type="date" name="from" value="${esc(f)}"></label>
      <label class="inline">শেষ <input type="date" name="to" value="${esc(t)}"></label>${state}</span>`);
  }
  const mediaRow = (it) => `<div class="media-row" data-url="${esc(it.url)}" data-type="${esc(it.type)}" ${rowAttrs(it)}>
      <div class="media-thumb">${it.type === 'video' ? `<video src="${esc(it.url)}#t=1" muted preload="metadata"></video>` : `<img src="${esc(it.url)}" alt="">`}</div>
      <div class="media-info"><b>${it.type === 'video' ? '🎬 ভিডিও' : '🖼 ছবি'}</b>${it.name ? `<span class="muted mname">${esc(it.name)}</span>` : ''}
        ${it.type === 'video' ? `<label class="inline">সর্বোচ্চ সেকেন্ড <input type="number" name="duration" min="0" max="7200" value="${esc(it.duration || '')}" placeholder="পুরো"></label>` : `<label class="inline">কত সেকেন্ড <input type="number" name="duration" min="3" max="600" value="${esc(it.duration || 10)}"></label>`}
        <input name="title" value="${esc(it.title || '')}" placeholder="ছবির ওপর লেখা (ঐচ্ছিক)"></div>
      <div class="media-act"><button type="button" class="btn sm" data-mup title="ওপরে">▲</button><button type="button" class="btn sm" data-mdown title="নিচে">▼</button><button type="button" class="btn sm danger" data-mrm title="সরান">✕</button></div></div>`;
  // ---- ready-made designs (item type 'tpl'): drawn by the same code as on the TV (templates.js)
  const TPLS = window.AtithiTpl || null;
  const tplName = (t) => (window.ADMIN_LANG === 'en' ? t.en : t.bn);
  const tplNeeds = (id, f) => { const t = TPLS && TPLS.TEMPLATE_BY_ID[id]; return !!t && t.uses.indexOf(f) >= 0; };
  /** a 1920×1080 (or upright 1080×1920) design drawn into a box of the given width */
  function tplDraw(box, it, port) {
    if (!TPLS || !box) return;
    TPLS.ensureTplCss(document);
    const W = box.clientWidth || 320, bw = port ? 1080 : 1920, bh = port ? 1920 : 1080, k = W / bw;
    box.style.height = Math.round(bh * k) + 'px';
    box.innerHTML = TPLS.tplHtml(it);
    const d = box.firstElementChild;
    if (d) { if (port) d.classList.add('sl-port'); d.style.transform = `scale(${k})`; }
  }
  const tplItemRow = (x, id) => `<div class="tpe-item"><input name="i_name" value="${esc(x.name || '')}" placeholder="${id === 'rates' ? 'নাম (যেমন US Dollar)' : id === 'hours' ? 'দিন (যেমন Friday)' : 'নাম'}">
      <input name="i_price" value="${esc(x.price || '')}" placeholder="${id === 'rates' ? 'মান ১' : id === 'hours' ? 'সময়' : 'দাম'}" style="max-width:150px">
      ${id === 'hours' ? '' : `<input name="i_old" value="${esc(x.old || '')}" placeholder="${id === 'rates' ? 'মান ২' : 'আগের দাম'}" style="max-width:150px">`}
      ${id === 'rates' || id === 'hours' ? '' : `<input name="i_desc" value="${esc(x.desc || '')}" placeholder="ছোট বর্ণনা (ঐচ্ছিক)">`}
      <button type="button" class="btn sm danger" data-tirm title="সরান">✕</button></div>`;
  function tplForm(it) {
    const id = it.tpl, f = (n) => tplNeeds(id, n), items = it.items || [];
    const one = items[0] || {};
    return `<div class="tpe-f">
      ${f('badge') ? `<label>${id === 'happy' ? 'সময় (যেমন 4 PM – 7 PM)' : id === 'notice' ? 'চিহ্ন (ইমোজি)' : 'ছোট লেবেল'}<input name="badge" value="${esc(it.badge || '')}"></label>` : ''}
      <label>শিরোনাম<input name="title" value="${esc(it.title || '')}"></label>
      ${f('sub') ? `<label>${id === 'notice' ? 'বার্তা' : 'নিচের লেখা'}<textarea name="sub" rows="${id === 'notice' ? 4 : 2}">${esc(it.sub || '')}</textarea></label>` : ''}
      ${f('price') ? `<label>দাম<input name="p_price" value="${esc(one.price || '')}"></label><label>আগের দাম (কাটা দাগ, ঐচ্ছিক)<input name="p_old" value="${esc(one.old || '')}"></label>` : ''}
      ${f('cols') ? `<label>কলাম ১-এর নাম<input name="col1" value="${esc(it.col1 || '')}"></label><label>কলাম ২-এর নাম<input name="col2" value="${esc(it.col2 || '')}"></label>` : ''}
      ${f('items') || f('price') ? `<label>টাকার চিহ্ন<input name="cur" value="${esc(it.cur == null ? '৳' : it.cur)}" style="max-width:110px"></label>` : ''}
      ${f('footer') ? `<label>নিচের ছোট লেখা<input name="footer" value="${esc(it.footer || '')}"></label>` : ''}
      ${durInput(it.duration, 12)}
      ${f('image') ? `<div class="tpe-img"><span>${id === 'welcome' ? 'লোগো' : 'ছবি'}:</span>${it.image ? `<img src="${esc(it.image)}" alt="">` : '<span class="muted">নেই</span>'}
        <label class="btn sm media-add">${it.image ? 'বদলান' : '+ ছবি দিন'}<input type="file" accept="image/*" hidden data-tpimg></label>${it.image ? '<button type="button" class="btn sm" data-tpimgrm>সরান</button>' : ''}</div>` : ''}
    </div>
    ${f('items') ? `<div class="tpe-items"><b>${id === 'rates' ? 'সারি' : id === 'hours' ? 'দিন ও সময়' : 'আইটেম'}</b>${items.map((x) => tplItemRow(x, id)).join('')}
      <button type="button" class="btn sm" data-tiadd>+ আরেকটা</button></div>` : ''}`;
  }
  const tplOpts = (v) => (TPLS ? TPLS.TEMPLATES.map((t) => `<option value="${t.id}" ${t.id === v ? 'selected' : ''}>${t.icon} ${esc(tplName(t))}</option>`).join('') : '');
  const themeOpts = (v) => (TPLS ? Object.keys(TPLS.THEMES).map((k) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(window.ADMIN_LANG === 'en' ? TPLS.THEMES[k].en : TPLS.THEMES[k].bn)}</option>`).join('') : '');
  const tplRow = (it) => `<div class="media-row tpe-row" data-type="tpl" ${rowAttrs(it)} data-image="${esc(it.image || '')}">
      <div class="media-thumb tpe-mini" data-notr></div>
      <div class="media-info tpe-info"><b>🎨 ডিজাইন</b>
        <label class="inline">ডিজাইন <select name="tpl">${tplOpts(it.tpl)}</select></label>
        <label class="inline">রং <select name="theme">${themeOpts(it.theme)}</select></label>
        <label class="inline"><input type="checkbox" name="tpport" style="width:auto"> খাড়া স্ক্রিনে দেখুন</label>
        <div class="tpe-body">${tplForm(it)}</div>
        <div class="tpe-prev" data-notr></div></div>${actBtns}</div>`;
  /** the design as typed in the row (what is saved) */
  function tplRead(row) {
    const g = (n) => { const x = $(`.tpe-body [name=${n}]`, row); return x ? x.value.trim() : ''; };
    const id = $('[name=tpl]', row).value, it = { tpl: id, theme: $('[name=theme]', row).value };
    ['badge', 'title', 'sub', 'footer', 'col1', 'col2'].forEach((k) => { if (tplNeeds(id, k === 'col1' || k === 'col2' ? 'cols' : k) || k === 'title') { const v = k === 'sub' ? (($('.tpe-body [name=sub]', row) || {}).value || '').trim() : g(k); if (v) it[k] = v; } });
    const cur = $('.tpe-body [name=cur]', row); if (cur) it.cur = cur.value.trim();
    if (tplNeeds(id, 'image') && row.dataset.image) it.image = row.dataset.image;
    if (tplNeeds(id, 'items')) it.items = $$('.tpe-item', row).map((r) => ({ name: ($('[name=i_name]', r) || {}).value || '', price: ($('[name=i_price]', r) || {}).value || '', old: ($('[name=i_old]', r) || {}).value || '', desc: ($('[name=i_desc]', r) || {}).value || '' })).map((x) => ({ name: x.name.trim(), price: x.price.trim(), old: x.old.trim(), desc: x.desc.trim() })).filter((x) => x.name || x.price || x.desc);
    else if (tplNeeds(id, 'price')) it.items = [{ name: '', price: g('p_price'), old: g('p_old'), desc: '' }];
    return it;
  }
  function tplPreview(row) {
    const it = tplRead(row), port = $('[name=tpport]', row).checked;
    tplDraw($('.tpe-prev', row), it, port);
    tplDraw($('.tpe-mini', row), it, false);
  }
  /** the gallery: every design in the chosen colours, click one to add it */
  async function tplGallery() {
    if (!TPLS) { toast('ডিজাইন লোড হয়নি — পাতা রিফ্রেশ করুন'); return null; }
    const cards = TPLS.TEMPLATES.map((t, i) => `<label class="tpg-card"><input type="radio" name="tpl" value="${t.id}" ${i ? '' : 'checked'} hidden><div class="tpg-prev" data-notr data-tg="${t.id}"></div><b>${t.icon} ${esc(tplName(t))}</b></label>`).join('');
    const p = dialog('🎨 তৈরি ডিজাইন বাছুন', `<p class="muted">একটা ডিজাইন বাছুন — তারপর নিজের নাম, দাম আর ছবি বসিয়ে দিন। পরে রং ও ডিজাইন বদলানো যাবে।</p>
      <label class="inline">রং <select name="theme" id="tpg-theme"><option value="">ডিজাইনের নিজের রং</option>${themeOpts('')}</select></label>
      <div class="tpg-grid">${cards}</div>`, 'যোগ করুন');
    const dlg = $('#dlg'); dlg.classList.add('dlg-wide');
    const draw = () => $$('.tpg-prev', dlg).forEach((b) => { const t = TPLS.TEMPLATE_BY_ID[b.dataset.tg]; tplDraw(b, Object.assign({ tpl: t.id, theme: $('#tpg-theme').value || t.theme }, t.sample), false); });
    requestAnimationFrame(draw);
    $('#tpg-theme').onchange = draw;
    const r = await p; dlg.classList.remove('dlg-wide');
    return r;
  }

  // Showroom slides in a signage playlist: the TV draws them from the product list and the running offer.
  const SLIDE_LAYOUTS = { product: ['একক পণ্য', 1, '🛍'], compare: ['তুলনা (২টি পণ্য)', 2, '⚖️'], offers: ['অফার ওয়াল (১–৩টি পণ্য)', 3, '🔥'] };
  const productOptions = (products, sel) => '<option value="">— পণ্য বাছুন —</option>' +
    products.map((p) => `<option value="${esc(p.id)}" ${p.id === sel ? 'selected' : ''}>${esc(p.model || 'নামহীন')}${p.size ? ' · ' + esc(p.size) : ''}</option>`).join('');
  const slideRow = (it, products) => {
    const lay = SLIDE_LAYOUTS[it.layout] ? it.layout : 'product';
    const ids = it.products || [];
    return `<div class="media-row slide-row" data-type="slide" ${rowAttrs(it)}>
      <div class="media-thumb sl-thumb sl-${lay}">${SLIDE_LAYOUTS[lay][2]}</div>
      <div class="media-info"><b>পণ্য-স্লাইড</b>
        <select name="layout">${Object.keys(SLIDE_LAYOUTS).map((k) => `<option value="${k}" ${k === lay ? 'selected' : ''}>${SLIDE_LAYOUTS[k][0]}</option>`).join('')}</select>
        ${[0, 1, 2].map((i) => `<select name="p${i}" class="sl-p ${i >= SLIDE_LAYOUTS[lay][1] ? 'hidden' : ''}">${productOptions(products, ids[i])}</select>`).join('')}
        <label class="inline">কত সেকেন্ড <input type="number" name="duration" min="5" max="600" value="${esc(it.duration || 12)}"></label>
        <input name="title" value="${esc(it.title || '')}" placeholder="শিরোনাম (ঐচ্ছিক)"></div>
      <div class="media-act"><button type="button" class="btn sm" data-mup title="ওপরে">▲</button><button type="button" class="btn sm" data-mdown title="নিচে">▼</button><button type="button" class="btn sm danger" data-mrm title="সরান">✕</button></div></div>`;
  };
  const actBtns = '<div class="media-act"><button type="button" class="btn sm" data-mup title="ওপরে">▲</button><button type="button" class="btn sm danger" data-mrm title="সরান">✕</button></div>';
  const durInput = (v, d) => `<label class="inline">কত সেকেন্ড <input type="number" name="duration" min="3" max="3600" value="${esc(v || d)}"></label>`;
  const textRow = (it) => {
    const opt = (list, v) => list.map(([k, t]) => `<option value="${esc(k)}" ${String(v == null ? '' : v) === k ? 'selected' : ''}>${t}</option>`).join('');
    const lab = (t, inner) => `<label class="tx-f"><span>${t}</span>${inner}</label>`;
    return `<div class="media-row tx-row" data-type="text" ${rowAttrs(it)}>
      <div class="media-thumb sl-thumb tx-prev">Aa</div>
      <div class="media-info"><b>📝 লেখা</b>
        <textarea name="text" rows="2" maxlength="600" placeholder="যা লিখবেন তা-ই পুরো পর্দায় দেখাবে (Enter = নতুন লাইন)">${esc(it.text || '')}</textarea>
        <div class="tx-grid">
          ${lab('ফন্ট', `<select name="font">${opt(TEXT_FONTS, it.font || '')}</select>`)}
          ${lab('সাইজ (px)', `<input type="number" name="size" min="20" max="400" step="5" value="${textPx(it.size)}">`)}
          ${lab('মোটা / পাতলা', `<select name="weight">${opt([['700', 'মোটা (Bold)'], ['400', 'সাধারণ']], it.weight || '700')}</select>`)}
          ${lab('বাঁকা (Italic)', `<input type="checkbox" name="italic" ${it.italic ? 'checked' : ''}>`)}
          ${lab('লেখার রং', `<input type="color" name="color" value="${esc(it.color || '#ffffff')}">`)}
          ${lab('পটভূমি', `<input type="color" name="bg" value="${esc(it.bg || '#0b2e66')}">`)}
          ${lab('দুই রঙের পটভূমি', `<span class="tx-two"><input type="checkbox" name="bg2on" ${it.bg2 ? 'checked' : ''}><input type="color" name="bg2" value="${esc(it.bg2 || '#6a1b9a')}"></span>`)}
          ${lab('ছায়া', `<input type="checkbox" name="shadow" ${it.shadow ? 'checked' : ''}>`)}
          ${lab('পাশাপাশি অবস্থান', `<select name="align">${opt([['center', 'মাঝে'], ['left', 'বামে'], ['right', 'ডানে']], it.align || 'center')}</select>`)}
          ${lab('ওপর-নিচ অবস্থান', `<select name="valign">${opt([['middle', 'মাঝে'], ['top', 'ওপরে'], ['bottom', 'নিচে']], it.valign || 'middle')}</select>`)}
          ${lab('চলমান লেখা', `<select name="scroll">${opt([['', 'না — স্থির'], ['rtl', 'ডান থেকে বাঁয়ে ←'], ['ltr', 'বাঁ থেকে ডানে →'], ['up', 'নিচ থেকে ওপরে ↑']], it.scroll || '')}</select>`)}
          ${lab('চলার গতি', `<select name="speed">${opt(SCROLL_SPEEDS, it.speed || 'normal')}</select>`)}
          ${lab('আসার ধরন (স্থির লেখায়)', `<select name="anim">${opt([['', 'সাধারণ'], ['fade', 'আস্তে ফুটে ওঠা'], ['zoom', 'বড় হয়ে আসা'], ['up', 'নিচ থেকে ওঠা']], it.anim || '')}</select>`)}
          ${durInput(it.duration, 10)}
        </div></div>${actBtns}</div>`;
  };
  // the fonts the screens have (public/tv/fonts; same list as TEXT_FONTS in tv.js)
  const TEXT_FONTS = [['', 'সাধারণ (স্ক্রিনের নিজের)'],
    ['Hind Siliguri', 'Hind Siliguri — বাংলা + English'], ['Baloo Da 2', 'Baloo Da 2 — বাংলা + English'], ['Tiro Bangla', 'Tiro Bangla — বাংলা + English'],
    ['Galada', 'Galada — বাংলা + English'], ['Atma', 'Atma — বাংলা + English'], ['Mina', 'Mina — বাংলা + English'],
    ['Noto Serif Bengali', 'Noto Serif Bengali — বাংলা + English'], ['Anek Bangla', 'Anek Bangla — বাংলা + English'],
    ['Poppins', 'Poppins — English'], ['Montserrat', 'Montserrat — English'], ['Playfair Display', 'Playfair Display — English'],
    ['Bebas Neue', 'Bebas Neue — English'], ['Oswald', 'Oswald — English'], ['Lobster', 'Lobster — English'],
    ['Pacifico', 'Pacifico — English'], ['Dancing Script', 'Dancing Script — English']];
  const SCROLL_SPEEDS = [['vslow', 'খুব ধীরে'], ['slow', 'ধীরে'], ['normal', 'মাঝারি'], ['fast', 'দ্রুত'], ['vfast', 'খুব দ্রুত']];
  const textPx = (v) => { const n = Number(v); return n >= 20 && n <= 400 ? n : { s: 60, m: 90, l: 130, xl: 180 }[v] || 90; };
  /** the small preview of a text slide: its first line in its font, colours and style */
  function textPreview(row) {
    const p = $('.tx-prev', row), v = (n) => { const e = $(`[name=${n}]`, row); return e ? (e.type === 'checkbox' ? e.checked : e.value) : ''; };
    if (!p) return;
    const bg = v('bg'), bg2 = v('bg2on') ? v('bg2') : '';
    p.style.background = bg2 ? `linear-gradient(135deg,${bg},${bg2})` : bg;
    p.style.color = v('color');
    p.style.fontFamily = v('font') ? `'${v('font')}', 'Noto Sans Bengali', sans-serif` : '';
    p.style.fontWeight = v('weight') === '400' ? '400' : '700';
    p.style.fontStyle = v('italic') ? 'italic' : '';
    p.style.textShadow = v('shadow') ? '0 2px 6px rgba(0,0,0,.6)' : '';
    p.textContent = (String(v('text')).split('\n')[0] || 'Aa').slice(0, 18);
  }
  const webRow = (it) => `<div class="media-row" data-type="web" ${rowAttrs(it)}>
      <div class="media-thumb sl-thumb">🌐</div>
      <div class="media-info"><b>ওয়েব পেজ</b><input name="url" value="${esc(it.url || '')}" placeholder="https://…" style="flex:1 1 260px">
        ${durInput(it.duration, 30)}<span class="muted">YouTube-এর যেকোনো লিংক (ভিডিও, Shorts) দিলে নিজে থেকে চলবে — শব্দ ছাড়া, বারবার, নেট লাগবে। কিছু সাইট অন্য অ্যাপের ভেতরে খুলতে দেয় না — আগে একটা স্ক্রিনে দেখে নিন।</span></div>${actBtns}</div>`;
  const pdfRow = (it) => `<div class="media-row" data-type="pdf" ${rowAttrs(it)} data-pages="${esc(JSON.stringify(it.pages || []))}">
      <div class="media-thumb">${it.pages && it.pages[0] ? `<img src="${esc(it.pages[0])}" alt="">` : ''}</div>
      <div class="media-info"><b>📄 PDF</b><span class="muted mname">${esc(it.name || '')} · ${(it.pages || []).length} পাতা</span>
        <label class="inline">প্রতি পাতা কত সেকেন্ড <input type="number" name="duration" min="3" max="600" value="${esc(it.duration || 10)}"></label></div>${actBtns}</div>`;
  /** PDF → one JPEG per page (in the browser, with pdf.js), uploaded like pictures. */
  let pdfjsReady = null;
  function loadPdfJs() {
    if (!pdfjsReady) pdfjsReady = new Promise((resolve, reject) => {
      const sc = document.createElement('script');
      sc.src = '/vendor/pdf.min.js';
      sc.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.min.js'; resolve(window.pdfjsLib); };
      sc.onerror = () => { pdfjsReady = null; reject(new Error('PDF খোলার প্রোগ্রাম লোড হয়নি')); };
      document.head.appendChild(sc);
    });
    return pdfjsReady;
  }
  async function pdfToPages(file) {
    const lib = await loadPdfJs();
    const doc = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
    if (doc.numPages > 60) throw new Error('PDF-এ ৬০ পাতার বেশি — ছোট করে দিন');
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      toast(`PDF তৈরি হচ্ছে: পাতা ${i}/${doc.numPages}`, 600000);
      const page = await doc.getPage(i);
      const v1 = page.getViewport({ scale: 1 });
      const scale = Math.min(1920 / v1.width, 1920 / v1.height); // long side 1920 px
      const vp = page.getViewport({ scale });
      const cv = document.createElement('canvas');
      cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      await page.render({ canvasContext: g, viewport: vp }).promise;
      const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.88));
      const f = new File([blob], `${file.name.replace(/\.pdf$/i, '')}-p${i}.jpg`, { type: 'image/jpeg' });
      pages.push((await uploadMedia(f, `PDF আপলোড: পাতা ${i}/${doc.numPages}`)).url);
    }
    return pages;
  }
  /** A list of pictures/videos with upload, reorder and remove (+ showroom slides when opts.products is given). */
  function mediaEditor(box, items, opts = {}) {
    const products = () => (opts.products ? opts.products() : []);
    const rowOf = (it) => (it.type === 'tpl' ? tplRow(it) : it.type === 'slide' ? slideRow(it, products()) : it.type === 'text' ? textRow(it) : it.type === 'web' ? webRow(it) : it.type === 'pdf' ? pdfRow(it) : mediaRow(it));
    box.innerHTML = `<div class="media-list">${(items || []).map(rowOf).join('')}</div>
      <div class="media-adds"><label class="btn sm media-add">+ 🎬 ভিডিও<input type="file" accept="video/mp4,video/webm" multiple hidden data-media></label>
      <label class="btn sm media-add">+ 🖼 ছবি<input type="file" accept="image/*" multiple hidden data-media></label>
      ${opts.products || opts.more ? `<button type="button" class="btn sm tpe-addbtn" data-tpadd>+ 🎨 তৈরি ডিজাইন</button>${opts.products ? '<button type="button" class="btn sm" data-sladd>+ পণ্য-স্লাইড</button>' : ''}
        <button type="button" class="btn sm" data-txadd>+ লেখা (Text)</button><button type="button" class="btn sm" data-webadd>+ ওয়েব পেজ</button>
        <label class="btn sm media-add">+ PDF<input type="file" accept="application/pdf" hidden data-pdf></label>` : ''}</div>
      <span class="muted media-hint">MP4 ভিডিও বা JPG/PNG ছবি। 1920×1080 সবচেয়ে ভালো। কম্পিউটার থেকে ফাইল টেনে এনে এখানে ছাড়লেও যোগ হয়; ছবি টেনে ক্রম বদলান।</span>`;
    const list = $('.media-list', box);
    $$('.media-row', list).forEach(addDates);
    new MutationObserver(() => $$('.media-row', list).forEach(addDates)).observe(list, { childList: true });
    box.addEventListener('click', (e) => {
      const row = e.target.closest('.media-row');
      if (e.target.matches('[data-mrm]')) row.remove();
      else if (e.target.matches('[data-mup]') && row.previousElementSibling) list.insertBefore(row, row.previousElementSibling);
      else if (e.target.matches('[data-mdown]') && row.nextElementSibling) list.insertBefore(row.nextElementSibling, row);
      else if (e.target.matches('[data-txadd]')) { list.insertAdjacentHTML('beforeend', textRow({})); textPreview(list.lastElementChild); }
      else if (e.target.matches('[data-webadd]')) list.insertAdjacentHTML('beforeend', webRow({}));
      else if (e.target.matches('[data-tpadd]')) guard(async () => {
        const r = await tplGallery(); if (!r || !r.tpl) return;
        const t = TPLS.TEMPLATE_BY_ID[r.tpl];
        list.insertAdjacentHTML('beforeend', tplRow(Object.assign({ tpl: t.id, theme: r.theme || t.theme, duration: 12 }, JSON.parse(JSON.stringify(t.sample)))));
        tplPreview(list.lastElementChild);
        list.lastElementChild.scrollIntoView({ block: 'center' });
        toast('✔ ডিজাইন যোগ হলো — নিজের লেখা ও দাম বসিয়ে সেভ করুন');
      })();
      else if (e.target.matches('[data-tiadd]')) { const r2 = e.target.closest('.tpe-row'); e.target.insertAdjacentHTML('beforebegin', tplItemRow({}, $('[name=tpl]', r2).value)); tplPreview(r2); }
      else if (e.target.matches('[data-tirm]')) { const r2 = e.target.closest('.tpe-row'); e.target.closest('.tpe-item').remove(); tplPreview(r2); }
      else if (e.target.matches('[data-tpimgrm]')) { const r2 = e.target.closest('.tpe-row'); r2.dataset.image = ''; const it = tplRead(r2); $('.tpe-body', r2).innerHTML = tplForm(it); tplPreview(r2); }
      else if (e.target.matches('[data-sladd]')) {
        if (!products().length) { toast('আগে ওপরে “পণ্য-স্লাইড” অংশে অন্তত একটা পণ্য যোগ করুন'); return; }
        list.insertAdjacentHTML('beforeend', slideRow({ layout: 'product', products: [products()[0].id] }, products()));
      }
    });
    box.addEventListener('change', (e) => {
      if (!e.target.matches('.slide-row [name=layout]')) return;
      const row = e.target.closest('.slide-row'), n = SLIDE_LAYOUTS[e.target.value][1];
      $$('.sl-p', row).forEach((x, i) => x.classList.toggle('hidden', i >= n));
      const th = $('.sl-thumb', row); th.className = `media-thumb sl-thumb sl-${e.target.value}`; th.textContent = SLIDE_LAYOUTS[e.target.value][2];
    });
    // product names may have changed since the list was drawn
    box.addEventListener('focusin', (e) => { if (e.target.matches('.sl-p')) { const v = e.target.value; e.target.innerHTML = productOptions(products(), v); } });
    const pdfIn = $('input[data-pdf]', box);
    if (pdfIn) pdfIn.onchange = guard(async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      const pages = await pdfToPages(f);
      list.insertAdjacentHTML('beforeend', pdfRow({ name: f.name, pages, duration: 10 }));
      toast(`✔ PDF-এর ${pages.length} পাতা যোগ হলো — সেভ করতে ভুলবেন না`);
    });
    const addFiles = guard(async (files) => {
      for (const [i, f] of files.entries()) {
        toast(`আপলোড হচ্ছে ${i + 1}/${files.length}: ${f.name}`, 600000);
        const d = await uploadMedia(f, `আপলোড হচ্ছে ${i + 1}/${files.length}: ${f.name}`);
        list.insertAdjacentHTML('beforeend', mediaRow({ url: d.url, type: d.type, duration: d.type === 'video' ? '' : 10, name: f.name }));
      }
      if (files.length) toast('✔ আপলোড শেষ — সেভ করতে ভুলবেন না');
    });
    box.addFiles = addFiles;
    // pictures and videos dropped on the list from the computer are uploaded; rows dragged within it change the order
    let dragRow = null;
    box.addEventListener('dragstart', (e) => {
      const r = e.target.closest && e.target.closest('.media-row');
      if (!r || !list.contains(r) || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      dragRow = r; r.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', ''); } catch (er) { /* old browsers */ }
    });
    box.addEventListener('dragend', () => { if (dragRow) dragRow.classList.remove('dragging'); dragRow = null; });
    box.addEventListener('dragover', (e) => {
      const files = e.dataTransfer && [...(e.dataTransfer.types || [])].indexOf('Files') >= 0;
      if (!dragRow && !files) return;
      e.preventDefault();
      if (files) { box.classList.add('drop-on'); return; }
      const over = e.target.closest && e.target.closest('.media-row');
      if (!over || over === dragRow || !list.contains(over)) return;
      const r = over.getBoundingClientRect(), after = (r.width > r.height * 2 ? e.clientY > r.top + r.height / 2 : e.clientX > r.left + r.width / 2);
      list.insertBefore(dragRow, after ? over.nextSibling : over);
    });
    box.addEventListener('dragleave', (e) => { if (!box.contains(e.relatedTarget)) box.classList.remove('drop-on'); });
    box.addEventListener('drop', (e) => {
      box.classList.remove('drop-on');
      if (dragRow) { e.preventDefault(); return; }
      const files = [...((e.dataTransfer && e.dataTransfer.files) || [])].filter((f) => /^(image|video)\//.test(f.type));
      if (!files.length) return;
      e.preventDefault(); addFiles(files);
    });
    new MutationObserver(() => $$('.media-row', list).forEach((r) => { if (r.dataset.type === 'image' || r.dataset.type === 'video') r.draggable = true; })).observe(list, { childList: true });
    $$('.media-row', list).forEach((r) => { if (r.dataset.type === 'image' || r.dataset.type === 'video') r.draggable = true; });
    $$('input[data-media]', box).forEach((inp) => { inp.onchange = guard(async (e) => {
      const files = [...e.target.files];
      e.target.value = '';
      if (files.length) { await addFiles(files); return; }
      for (const [i, f] of files.entries()) {
        toast(`আপলোড হচ্ছে ${i + 1}/${files.length}: ${f.name}`, 600000);
        const d = await uploadMedia(f, `আপলোড হচ্ছে ${i + 1}/${files.length}: ${f.name}`);
        list.insertAdjacentHTML('beforeend', mediaRow({ url: d.url, type: d.type, duration: d.type === 'video' ? '' : 10, name: f.name }));
      }
      toast('✔ আপলোড শেষ — সেভ করতে ভুলবেন না');
    }); });
    // designs: the form follows the chosen design, the preview follows every change, pictures upload here
    $$('.tpe-row', list).forEach((r) => requestAnimationFrame(() => tplPreview(r)));
    box.addEventListener('input', (e) => { const r = e.target.closest('.tpe-row'); if (r) tplPreview(r); });
    box.addEventListener('change', guard(async (e) => {
      const r = e.target.closest('.tpe-row'); if (!r) return;
      if (e.target.matches('[name=tpl]')) { const it = tplRead(r); const t = TPLS.TEMPLATE_BY_ID[it.tpl]; if (!(it.items || []).length && t.sample.items) it.items = JSON.parse(JSON.stringify(t.sample.items)); $('.tpe-body', r).innerHTML = tplForm(Object.assign({}, it, { duration: Number(($('[name=duration]', r) || {}).value) || 12 })); }
      if (e.target.matches('[data-tpimg]')) {
        const f = e.target.files[0]; e.target.value = ''; if (!f) return;
        const d = await uploadMedia(f, 'ছবি আপলোড হচ্ছে: ' + f.name);
        r.dataset.image = d.url; const it = tplRead(r);
        $('.tpe-body', r).innerHTML = tplForm(Object.assign({}, it, { duration: Number(($('[name=duration]', r) || {}).value) || 12 }));
        toast('✔ ছবি যোগ হলো');
      }
      tplPreview(r);
    }));
    // text slides: the preview follows every change
    $$('.tx-row', list).forEach(textPreview);
    box.addEventListener('input', (e) => { const r = e.target.closest('.tx-row'); if (r) textPreview(r); });
    box.addEventListener('change', (e) => { const r = e.target.closest('.tx-row'); if (r) textPreview(r); });
    const withDates = (row, it) => {
      const f = ($('[name=from]', row) || {}).value || '', t = ($('[name=to]', row) || {}).value || '';
      if (f && t && t < f) throw new Error('শেষের তারিখ শুরুর তারিখের আগে হতে পারে না');
      if (f) it.from = f; else delete it.from;
      if (t) it.to = t; else delete it.to;
      return it;
    };
    return () => $$('.media-row', list).map((row) => withDates(row, buildRow(row)));
    function buildRow(row) {
      if (row.dataset.type === 'slide') {
        const layout = $('[name=layout]', row).value, n = SLIDE_LAYOUTS[layout][1];
        const ids = $$('.sl-p', row).slice(0, n).map((x) => x.value).filter(Boolean);
        if (!ids.length || (layout === 'compare' && ids.length < 2)) throw new Error(layout === 'compare' ? 'তুলনার স্লাইডে দুটো পণ্য বাছুন' : 'শোরুম স্লাইডে পণ্য বাছুন');
        return { id: row.dataset.id || newId(), type: 'slide', layout, products: ids, duration: Math.max(5, Number($('[name=duration]', row).value) || 12), title: $('[name=title]', row).value.trim() };
      }
      const base = { id: row.dataset.id || newId(), name: row.dataset.name || '' };
      const t = row.dataset.type, dur = (d, min = 3) => Math.max(min, Number($('[name=duration]', row).value) || d);
      if (t === 'tpl') { const it = tplRead(row); if (!it.title && !(it.items || []).length) throw new Error('ডিজাইনে অন্তত একটা শিরোনাম দিন'); return Object.assign({}, base, { type: 'tpl' }, it, { duration: dur(12, 5) }); }
      if (t === 'text') {
        const text = $('[name=text]', row).value.trim();
        if (!text) throw new Error('লেখার স্লাইডে কিছু লিখুন');
        const g = (n) => $(`[name=${n}]`, row), on = (n) => !!(g(n) && g(n).checked);
        const o = { ...base, type: 'text', text, bg: g('bg').value, color: g('color').value, size: textPx(g('size').value), align: g('align').value,
          valign: g('valign').value, font: g('font').value, weight: g('weight').value, italic: on('italic'), shadow: on('shadow'),
          scroll: g('scroll').value, speed: g('speed').value, anim: g('anim').value, duration: dur(10) };
        if (on('bg2on')) o.bg2 = g('bg2').value;
        return o;
      }
      if (t === 'web') {
        const url = $('[name=url]', row).value.trim();
        if (!/^https?:\/\/\S+$/i.test(url)) throw new Error('ওয়েব পেজের ঠিকানা https:// দিয়ে শুরু করুন');
        return { ...base, type: 'web', url, duration: dur(30, 5) };
      }
      if (t === 'pdf') return { ...base, type: 'pdf', pages: JSON.parse(row.dataset.pages || '[]'), duration: dur(10) };
      const it = { ...base, type: t, url: row.dataset.url, title: $('[name=title]', row).value.trim() };
      if (t === 'image') it.duration = dur(10);
      else { const v = Number($('[name=duration]', row).value) || 0; if (v > 0) it.duration = Math.max(3, v); }
      return it;
    }
  }

  // ---- custom layout editor (signage): zones in percent of the screen, dragged and resized on a small picture of it
  const ZONE_KINDS = { playlist: ['▶', 'প্লেলিস্ট'], clock: ['🕘', 'ঘড়ি'], weather: ['⛅', 'আবহাওয়া'], countdown: ['⏳', 'কাউন্টডাউন'], qr: ['▦', 'QR কোড'], text: ['T', 'লেখা'], web: ['🌐', 'ওয়েব পেজ'], prayer: ['🕌', 'নামাজের সময়'], queue: ['🎫', 'টোকেন নম্বর'] };
  const ZONE_NEW = {
    playlist: { w: 50, h: 50, playlist: 'auto' }, clock: { w: 22, h: 16, color: '#ffffff' }, weather: { w: 22, h: 16, color: '#ffffff' },
    countdown: { w: 40, h: 22, color: '#ffffff', bg: '#c4161f', text: 'অফার শেষ হবে' }, qr: { w: 18, h: 30, color: '#ffffff', url: 'https://', text: 'স্ক্যান করুন' },
    text: { w: 100, h: 12, color: '#1b1b1b', bg: '#ffcc00', text: 'এখানে আপনার লেখা', scroll: true }, web: { w: 40, h: 50, url: 'https://' },
    prayer: { w: 24, h: 48, color: '#ffffff', bg: '#0b3d2e' }, queue: { w: 30, h: 40, color: '#ffffff', bg: '#0b2a5b', counter: '' }
  };
  const LAYOUT_TEMPLATES = [
    { name: 'ভিডিও + পাশে ছবি + নিচে লেখা', orient: 'landscape', zones: [
      { kind: 'playlist', x: 0, y: 0, w: 68, h: 88, playlist: 'auto' }, { kind: 'playlist', x: 68, y: 0, w: 32, h: 88, playlist: '' },
      { kind: 'text', x: 0, y: 88, w: 100, h: 12, text: 'এখানে আপনার লেখা', scroll: true, color: '#1b1b1b', bg: '#ffcc00' }] },
    { name: 'পুরো ভিডিও + কোণে ঘড়ি', orient: 'landscape', zones: [
      { kind: 'playlist', x: 0, y: 0, w: 100, h: 100, playlist: 'auto' }, { kind: 'clock', x: 77, y: 3, w: 20, h: 15, z: 1, color: '#ffffff' }] },
    { name: 'দুটো ভিডিও + মাঝে ঘড়ি', orient: 'landscape', zones: [
      { kind: 'playlist', x: 0, y: 0, w: 100, h: 50, playlist: 'auto' }, { kind: 'playlist', x: 0, y: 50, w: 100, h: 50, playlist: '' },
      { kind: 'clock', x: 38, y: 41, w: 24, h: 18, z: 1, color: '#ffffff', bg: '#000000' }] },
    { name: 'চার ভাগ', orient: 'landscape', zones: [
      { kind: 'playlist', x: 0, y: 0, w: 50, h: 50, playlist: 'auto' }, { kind: 'playlist', x: 50, y: 0, w: 50, h: 50, playlist: '' },
      { kind: 'playlist', x: 0, y: 50, w: 50, h: 50, playlist: '' }, { kind: 'playlist', x: 50, y: 50, w: 50, h: 50, playlist: '' }] },
    { name: 'খাড়া: ওপরে ভিডিও, মাঝে ছবি, নিচে QR ও লেখা', orient: 'portrait', zones: [
      { kind: 'playlist', x: 0, y: 0, w: 100, h: 42, playlist: 'auto' }, { kind: 'playlist', x: 0, y: 42, w: 100, h: 40, playlist: '' },
      { kind: 'qr', x: 0, y: 82, w: 34, h: 18, url: 'https://', text: 'স্ক্যান করুন', color: '#ffffff', bg: '#0b2a5b' },
      { kind: 'text', x: 34, y: 82, w: 66, h: 18, text: 'এখানে আপনার লেখা', color: '#ffffff', bg: '#0b5cab' }] },
    // banks / offices: token number big on the left, offers on the right, notice bar below
    { name: '🏦 ব্যাংক: টোকেন + বিজ্ঞাপন', orient: 'landscape', zones: [
      { kind: 'text', x: 0, y: 0, w: 78, h: 11, text: 'আপনার ব্যাংকের নাম — স্বাগতম', color: '#ffffff', bg: '#0b2a5b', align: 'left' },
      { kind: 'clock', x: 78, y: 0, w: 22, h: 11, color: '#ffcc00', bg: '#0b2a5b', date: false },
      { kind: 'queue', x: 0, y: 11, w: 38, h: 78, color: '#ffffff', bg: '#062047', counter: '' },
      { kind: 'playlist', x: 38, y: 11, w: 62, h: 78, playlist: 'auto' },
      { kind: 'text', x: 0, y: 89, w: 100, h: 11, text: 'অনুগ্রহ করে আপনার টোকেন নম্বর ডাকা পর্যন্ত অপেক্ষা করুন  •  স্ক্রিনে নম্বর এলে নির্দিষ্ট কাউন্টারে যান  •  ধন্যবাদ', scroll: true, color: '#1b1b1b', bg: '#ffcc00' }] },
    { name: '🏦 ব্যাংক: টোকেন + বিজ্ঞাপন + নামাজের সময়', orient: 'landscape', zones: [
      { kind: 'text', x: 0, y: 0, w: 78, h: 11, text: 'আপনার ব্যাংকের নাম — স্বাগতম', color: '#ffffff', bg: '#0b2a5b', align: 'left' },
      { kind: 'clock', x: 78, y: 0, w: 22, h: 11, color: '#ffcc00', bg: '#0b2a5b', date: false },
      { kind: 'queue', x: 0, y: 11, w: 30, h: 46, color: '#ffffff', bg: '#062047', counter: '' },
      { kind: 'prayer', x: 0, y: 57, w: 30, h: 32, color: '#ffffff', bg: '#0b3d2e' },
      { kind: 'playlist', x: 30, y: 11, w: 70, h: 78, playlist: 'auto' },
      { kind: 'text', x: 0, y: 89, w: 100, h: 11, text: 'অনুগ্রহ করে আপনার টোকেন নম্বর ডাকা পর্যন্ত অপেক্ষা করুন  •  স্ক্রিনে নম্বর এলে নির্দিষ্ট কাউন্টারে যান  •  ধন্যবাদ', scroll: true, color: '#1b1b1b', bg: '#ffcc00' }] },
    { name: '🏦 ব্যাংক (খাড়া): টোকেন ওপরে, বিজ্ঞাপন নিচে', orient: 'portrait', zones: [
      { kind: 'text', x: 0, y: 0, w: 100, h: 7, text: 'আপনার ব্যাংকের নাম', color: '#ffffff', bg: '#0b2a5b' },
      { kind: 'queue', x: 0, y: 7, w: 100, h: 40, color: '#ffffff', bg: '#062047', counter: '' },
      { kind: 'playlist', x: 0, y: 47, w: 100, h: 40, playlist: 'auto' },
      { kind: 'clock', x: 0, y: 87, w: 40, h: 7, color: '#ffcc00', bg: '#0b2a5b', date: false },
      { kind: 'text', x: 40, y: 87, w: 60, h: 7, text: 'টোকেন নম্বর ডাকা পর্যন্ত অপেক্ষা করুন', color: '#ffffff', bg: '#0b2a5b' },
      { kind: 'text', x: 0, y: 94, w: 100, h: 6, text: 'নতুন সেবা ও অফার জানতে কাউন্টারে যোগাযোগ করুন  •  ধন্যবাদ', scroll: true, color: '#1b1b1b', bg: '#ffcc00' }] }
  ];
  function layoutEditor(box, layouts, opts) {
    const L = JSON.parse(JSON.stringify(layouts || []));
    let cur = L.length ? 0 : -1, selZ = null;
    const lay = () => L[cur];
    const r1 = (v) => Math.round(v * 2) / 2; // half-percent steps
    const changed = () => { if (opts.onChange) opts.onChange(); };
    // many TVs play only 2 videos at once: say so while the layout asks for 3 or more
    const vidZoneNote = () => {
      const l = lay(); if (!l || !opts.hasVideo) return '';
      const n = (l.zones || []).filter((z) => z.kind === 'playlist' && (z.playlist === 'own' ? (z.items || []).some((x) => x.type === 'video') : opts.hasVideo(z.playlist))).length;
      return n >= 3 ? `<p class="vid-warn">⚠ <span>এই লেআউটে</span> ${n}<span>টা অংশে একসাথে ভিডিও। অনেক টিভি ও সস্তা বক্স একসাথে ২টার বেশি ভিডিও চালাতে পারে না — বাকিগুলো কালো থাকবে। কয়েকটা ভিডিও জোড়া দিয়ে একটা ভিডিও বানান, বা কিছু অংশে ছবি দিন।</span></p>` : '';
    };
    const plList = () => [['own', '— এই অংশের নিজের ফাইল (ভিডিও / ছবি / PDF) —'], ['auto', '— সময়সূচি অনুযায়ী (মূল) —'], ['', '— কিছু না —']].concat(opts.playlists());
    // a zone with its own files: their editor lives in the zone's settings; harvest() keeps its rows in z.items
    let ownEd = null, ownZid = null;
    const harvest = () => {
      if (!ownEd || !ownZid) return;
      const z = (lay() && (lay().zones || []).filter((x) => x.id === ownZid)[0]);
      if (z) { try { z.items = ownEd(); } catch (e) { /* a half-filled row: keep the last good list */ } }
    };
    const mountOwn = () => {
      ownEd = null; ownZid = null;
      const holder = $('.cl-own', box), z = selZ && zoneOf(selZ);
      if (!holder || !z) return;
      ownEd = mediaEditor(holder, z.items || [], { more: true });
      ownZid = z.id;
      holder.addEventListener('change', () => { harvest(); const s2 = $(`.cl-zone[data-z="${CSS.escape(z.id)}"] small`, box); if (s2) s2.textContent = ownLabel(z); });
    };
    const ownLabel = (z) => { const n = (z.items || []).length; return n ? n + ' টি নিজের ফাইল' : 'ফাইল যোগ করুন'; };
    function draw() {
      harvest();
      const l = lay();
      box.innerHTML = `<div class="row cl-top">
          <label>লেআউট<select data-cl="pick">${L.length ? L.map((x, i) => `<option value="${i}" ${i === cur ? 'selected' : ''}>${esc(x.name || 'নামহীন')} (${x.orient === 'portrait' ? 'খাড়া' : 'আড়াআড়ি'})</option>`).join('') : '<option value="">— এখনো নেই —</option>'}</select></label>
          <button type="button" class="btn sm" data-cl="new" data-o="landscape">+ নতুন (আড়াআড়ি)</button>
          <button type="button" class="btn sm" data-cl="new" data-o="portrait">+ নতুন (খাড়া)</button>
          <label>টেমপ্লেট থেকে<select data-cl="tpl"><option value="">— বাছুন —</option>${LAYOUT_TEMPLATES.map((t, i) => `<option value="${i}">${esc(t.name)}</option>`).join('')}</select></label>
        </div>
        ${l ? `<div class="row cl-top">
          <label>নাম<input data-cl="name" maxlength="40" value="${esc(l.name || '')}"></label>
          <label>পটভূমি<input type="color" data-cl="bg" value="${esc(l.bg || '#000000')}"></label>
          <button type="button" class="btn sm danger" data-cl="del">লেআউট মুছুন</button>
        </div>
        <details class="cl-split"><summary><b>▦ পর্দা সমান ভাগ করুন</b> <span class="muted">(নিখুঁত সমান অংশ, পিক্সেল মেপে)</span></summary>
          <div class="row"><label>কলাম (পাশাপাশি)<input id="cl-sc" type="number" min="1" max="12" value="${(l.zones || []).filter((z) => z.kind === 'playlist').length || 3}"></label>
            <label>সারি (ওপর-নিচ)<input id="cl-sr" type="number" min="1" max="6" value="1"></label>
            <label>নিচে লেখার ফিতা (px, ০ = নেই)<input id="cl-ss" type="number" min="0" max="${scrSize(l)[1] / 2}" value="${(() => { const t2 = (l.zones || []).filter((z) => z.kind === 'text')[0]; return t2 ? Math.round(scrSize(l)[1] * t2.h / 100) : 0; })()}"></label>
            <button type="button" class="btn sm" data-cl="split">ভাগ করুন</button></div>
          <p class="muted">আগের প্লেলিস্ট/ছবির অংশগুলোর কন্টেন্ট ক্রম অনুযায়ী নতুন অংশে বসে যাবে; ঘড়ি, QR ইত্যাদি যেমন আছে থাকবে।</p></details>
        <div class="cl-add"><b>যোগ করুন:</b> ${[['video', '🎬', 'ভিডিও'], ['image', '🖼', 'ছবি'], ['pdf', '📄', 'PDF']].map(([m, ic, t]) => `<button type="button" class="btn sm" data-cl="addmedia" data-m="${m}">+ ${ic} <span>${t}</span></button>`).join(' ')}
          ${Object.keys(ZONE_KINDS).filter((k) => k !== 'playlist').concat(['playlist']).map((k) => `<button type="button" class="btn sm" data-cl="add" data-k="${k}">+ ${ZONE_KINDS[k][0]} <span>${ZONE_KINDS[k][1]}</span></button>`).join(' ')}</div>
        <div class="cl-wrap ${l.orient === 'portrait' ? 'cl-port' : ''}"><div class="cl-canvas" style="background:${esc(l.bg || '#000000')}">
          ${(l.zones || []).slice().sort((a, b) => (a.z || 0) - (b.z || 0)).map((z) => `<div class="cl-zone cl-${esc(z.kind)} ${z.id === selZ ? 'sel' : ''}" data-z="${esc(z.id)}"
            style="left:${z.x}%;top:${z.y}%;width:${z.w}%;height:${z.h}%;z-index:${(z.z || 0) + 1}"><span>${ZONE_KINDS[z.kind] ? ZONE_KINDS[z.kind][0] + ' <b>' + ZONE_KINDS[z.kind][1] + '</b>' : esc(z.kind)}${z.kind === 'playlist' ? `<small>${esc(z.playlist === 'own' ? ownLabel(z) : plName(z.playlist))}</small>` : ''}<em class="cl-res" data-notr>${zonePx(l, z)}</em></span><i class="cl-h"></i></div>`).join('')}
        </div></div>
        <p class="muted">অংশে চাপ দিয়ে টেনে সরান, নিচের ডান কোণ ধরে বড়-ছোট করুন। অংশে ক্লিক করলে নিচে তার সেটিং আসবে। প্রতিটা অংশে লেখা মাপ (যেমন 1080×768 px) হলো Full HD স্ক্রিনে সেই অংশের ছবি/ভিডিওর সঠিক মাপ।</p>${vidZoneNote()}
        <div class="cl-props" data-pz="${esc(selZ || '')}">${propsHtml()}</div>` : '<p class="muted">এখনো কোনো কাস্টম লেআউট নেই। "+ নতুন" বা "টেমপ্লেট থেকে" দিয়ে শুরু করুন।</p>'}`;
      mountOwn();
    }
    const scrSize = (l) => (l && l.orient === 'portrait' ? [1080, 1920] : [1920, 1080]);
    const pct4 = (v) => Math.round(v * 10000) / 10000; // exact enough for whole pixels on a Full HD screen
    // the zone's size in pixels on a Full HD screen (1920×1080, or 1080×1920 upright): the picture size to make
    const zonePx = (l, z) => { const W = l.orient === 'portrait' ? 1080 : 1920, H = l.orient === 'portrait' ? 1920 : 1080; return Math.round(W * z.w / 100) + '×' + Math.round(H * z.h / 100) + ' px'; };
    const plName = (v) => { const f = plList().filter((x) => x[0] === (v == null ? 'auto' : v))[0]; return f ? f[1] : '—'; };
    const zoneOf = (id) => (lay().zones || []).filter((z) => z.id === id)[0];
    function propsHtml() {
      const z = selZ && zoneOf(selZ);
      if (!z) return '<p class="muted">কোনো অংশ বাছা নেই।</p>';
      const inp = (k, label, type, extra) => `<label>${label}<input data-zp="${k}" type="${type || 'text'}" value="${esc(z[k] == null ? '' : z[k])}" ${extra || ''}></label>`;
      const col = (k, label, d) => `<label>${label}<input data-zp="${k}" type="color" value="${esc(z[k] || d)}"></label>`;
      const chk = (k, label, on) => `<label><span><input data-zp="${k}" type="checkbox" style="width:auto" ${on ? 'checked' : ''}> ${label}</span></label>`;
      const bgSel = `<label>পটভূমি<select data-zp="bgOn"><option value="">স্বচ্ছ (নিচের জিনিস দেখা যাবে)</option><option value="1" ${z.bg ? 'selected' : ''}>রং</option></select></label>${z.bg ? col('bg', 'পটভূমির রং', '#000000') : ''}`;
      let f = '';
      if (z.kind === 'playlist') f = `<label>প্লেলিস্ট<select data-zp="playlist">${plList().map(([v, t]) => `<option value="${esc(v)}" ${String(z.playlist == null ? 'auto' : z.playlist) === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
        <label>ছবি বসানো<select data-zp="fit">${fitOptions(z.fit)}</select></label>${chk('sound', 'ভিডিওর শব্দ (একটা অংশেই রাখুন)', z.sound)}`
        + (z.playlist === 'own' ? `<div class="cl-own-wrap"><b>এই অংশের ফাইল</b> <span class="muted">(ওপর থেকে নিচে পালা করে চলবে)</span><div class="cl-own"></div></div>` : '');
      else if (z.kind === 'clock') f = col('color', 'লেখার রং', '#ffffff') + bgSel + chk('date', 'তারিখও দেখান', z.date !== false);
      else if (z.kind === 'weather') f = col('color', 'লেখার রং', '#ffffff') + bgSel + '<p class="muted">শহর বদলাতে: “কনটেন্ট” পাতা → আবহাওয়া।</p>';
      else if (z.kind === 'countdown') f = inp('until', 'শেষ হবে', 'datetime-local') + inp('text', 'ওপরের লেখা') + inp('done', 'শেষ হলে যা দেখাবে') + col('color', 'লেখার রং', '#ffffff') + bgSel;
      else if (z.kind === 'qr') f = inp('url', 'QR লিংক', 'url') + inp('text', 'নিচের লেখা') + col('color', 'লেখার রং', '#ffffff') + bgSel;
      else if (z.kind === 'text') f = `<label>লেখা<textarea data-zp="text" rows="2" maxlength="400">${esc(z.text || '')}</textarea></label>`
        + `<label>ফন্ট<select data-zp="font">${TEXT_FONTS.map(([v, t]) => `<option value="${esc(v)}" ${(z.font || '') === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`
        + `<label>মোটা / পাতলা<select data-zp="weight"><option value="700">মোটা (Bold)</option><option value="400" ${z.weight === '400' ? 'selected' : ''}>সাধারণ</option></select></label>`
        + chk('italic', 'বাঁকা (Italic)', z.italic) + chk('shadow', 'ছায়া', z.shadow)
        + chk('scroll', 'চলমান লেখা', z.scroll)
        + (z.scroll ? `<label>চলার দিক<select data-zp="dir"><option value="rtl">ডান থেকে বাঁয়ে ←</option><option value="ltr" ${z.dir === 'ltr' ? 'selected' : ''}>বাঁ থেকে ডানে →</option></select></label>`
          + `<label>চলার গতি<select data-zp="speed">${SCROLL_SPEEDS.map(([v, t]) => `<option value="${v}" ${(z.speed || 'normal') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : '')
        + `<label>অবস্থান<select data-zp="align"><option value="center">মাঝে</option><option value="left" ${z.align === 'left' ? 'selected' : ''}>বামে</option><option value="right" ${z.align === 'right' ? 'selected' : ''}>ডানে</option></select></label>` + col('color', 'লেখার রং', '#ffffff') + bgSel;
      else if (z.kind === 'prayer') f = col('color', 'লেখার রং', '#ffffff') + bgSel
        + `<p class="muted" style="grid-column:1/-1">জায়গা: “কনটেন্ট” → আবহাওয়ার শহর (না থাকলে ঢাকা)। হিসাব: ফজর ও এশা ১৮°, আসর হানাফি। মসজিদের সময়ের সাথে মেলাতে মিনিট যোগ/বিয়োগ করুন:</p>`
        + [['af', 'ফজর'], ['ad', 'যোহর / জুমা'], ['aa', 'আসর'], ['am', 'মাগরিব'], ['ai', 'এশা']].map(([k, t]) => inp(k, t + ' (± মিনিট)', 'number', 'min="-60" max="60" step="1"')).join('')
      else if (z.kind === 'queue') f = `<label>কোন কাউন্টার<select data-zp="counter"><option value="">সব কাউন্টার (শেষে ডাকা নম্বর বড় করে)</option>${(opts.counters ? opts.counters() : []).map((c) => `<option value="${esc(c.id)}" ${z.counter === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>`
        + col('color', 'লেখার রং', '#ffffff') + bgSel + '<p class="muted" style="grid-column:1/-1">নম্বর ডাকা হয় “🎫 টোকেন” পাতা থেকে (ফোনেও চলে)। নতুন নম্বরে স্ক্রিনে টুং শব্দ হবে।</p>'
      else if (z.kind === 'web') f = inp('url', 'ওয়েব পেজ বা YouTube লিংক', 'url') + '<p class="muted">YouTube লিংক নিজে থেকে চলবে (শব্দ ছাড়া, বারবার); নেট লাগবে, পেনড্রাইভে যায় না।</p>';
      // text size as a number: pixels on a Full HD screen (1–1000; empty = fits the zone by itself)
      if (z.kind !== 'playlist' && z.kind !== 'web') f += `<label>লেখার মাপ (px, ১–১০০০)<input data-zp="px" type="number" min="1" max="1000" step="1" value="${esc(z.px || '')}" placeholder="খালি = অংশ অনুযায়ী নিজে থেকে"></label>`;
      const [SW, SH] = scrSize(lay()), pxOf = (k) => Math.round((k === 'x' || k === 'w' ? SW : SH) * (Number(z[k]) || 0) / 100);
      const pxIn = (k, label, max) => `<label>${label}<input data-zpx="${k}" type="number" min="${k === 'w' || k === 'h' ? 10 : 0}" max="${max}" step="1" value="${pxOf(k)}"></label>`;
      return `<h4>${ZONE_KINDS[z.kind] ? ZONE_KINDS[z.kind][1] : z.kind}</h4><div class="grid2">${f}</div>${perHtml(z)}
        <div class="cl-px"><b>মাপ পিক্সেলে</b> <span class="muted">(Full HD স্ক্রিন: ${SW}×${SH})</span><div class="grid2">
        ${pxIn('w', 'চওড়া (px)', SW)}${pxIn('h', 'উঁচু (px)', SH)}${pxIn('x', 'বাঁ থেকে (px)', SW)}${pxIn('y', 'ওপর থেকে (px)', SH)}</div></div>
        <details class="cl-pct"><summary>উন্নত: শতাংশে মাপ (যেকোনো মাপের স্ক্রিনে একই অনুপাত)</summary><div class="grid2">
        ${inp('w', 'চওড়া (%)', 'number', 'min="2" max="100" step="0.5"')}${inp('h', 'উঁচু (%)', 'number', 'min="2" max="100" step="0.5"')}
        ${inp('x', 'বাঁ থেকে (%)', 'number', 'min="0" max="100" step="0.5"')}${inp('y', 'ওপর থেকে (%)', 'number', 'min="0" max="100" step="0.5"')}</div></details>
        <div class="toolbar"><button type="button" class="btn sm" data-cl="front">⬆ সামনে আনুন</button><button type="button" class="btn sm" data-cl="back">⬇ পেছনে পাঠান</button>
        <button type="button" class="btn sm" data-cl="dup">⧉ কপি</button><button type="button" class="btn sm danger" data-cl="zdel">✕ অংশ মুছুন</button></div>`;
    }
    // a different playlist / QR link / text on each screen (or group): zone.per = { '<screen or group>': { playlist, url, text } }
    const PER_KEYS = { playlist: ['playlist'], qr: ['url', 'text'], text: ['text'], countdown: ['text'], web: ['url'] };
    function perHtml(z) {
      const keys = PER_KEYS[z.kind];
      if (!keys) return '';
      const who = opts.screens ? opts.screens() : [];
      if (!who.length) return '<p class="muted">প্রতিটা স্ক্রিনে আলাদা কন্টেন্ট দিতে আগে নিচের “স্ক্রিন” তালিকায় স্ক্রিন যোগ করুন।</p>';
      const per = z.per || {};
      const field = (s, k) => {
        const v = (per[s] || {})[k];
        if (k === 'playlist') return `<select data-pz="${esc(z.id)}" data-ps="${esc(s)}" data-pk="playlist"><option value="">— ওপরেরটাই —</option>${opts.playlists().map(([id, n]) => `<option value="${esc(id)}" ${v === id ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
        if (k === 'text' && z.kind === 'text') return `<textarea data-pz="${esc(z.id)}" data-ps="${esc(s)}" data-pk="text" rows="1" maxlength="400" placeholder="— ওপরেরটাই —">${esc(v || '')}</textarea>`;
        return `<input data-pz="${esc(z.id)}" data-ps="${esc(s)}" data-pk="${k}" ${k === 'url' ? 'type="url" placeholder="— ওপরের লিংকই —"' : 'placeholder="— ওপরেরটাই —"'} value="${esc(v || '')}">`;
      };
      const head = { playlist: 'প্লেলিস্ট', url: z.kind === 'web' ? 'ওয়েব পেজ' : 'QR লিংক', text: z.kind === 'qr' ? 'নিচের লেখা' : 'লেখা' };
      return `<details class="cl-per" ${Object.keys(per).length ? 'open' : ''}><summary><b>প্রতিটা স্ক্রিনে আলাদা কন্টেন্ট</b> <span class="muted">(খালি রাখলে ওপরেরটাই দেখাবে)</span></summary>
        <div class="table-wrap"><table class="cl-per-t"><tr><th>স্ক্রিন / গ্রুপ</th>${keys.map((k) => `<th>${head[k]}</th>`).join('')}</tr>
        ${who.map(([s, kind, label]) => `<tr><td><span>${kind}</span> <b>${esc(label)}</b></td>${keys.map((k) => `<td>${field(s, k)}</td>`).join('')}</tr>`).join('')}</table></div></details>`;
    }
    const addLayout = (orient, tpl) => {
      L.push({ id: newId(), name: tpl ? tpl.name : (orient === 'portrait' ? 'খাড়া লেআউট' : 'নতুন লেআউট') + ' ' + (L.length + 1), orient, bg: '#000000',
        zones: tpl ? tpl.zones.map((z) => Object.assign({ id: newId() }, z)) : [Object.assign({ id: newId(), kind: 'playlist', x: 0, y: 0, z: 0 }, ZONE_NEW.playlist, { w: 100, h: 100 })] });
      cur = L.length - 1; selZ = null; draw(); changed();
    };
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cl]');
      const zEl = e.target.closest('.cl-zone');
      if (zEl && !b) { if (selZ !== zEl.dataset.z) { selZ = zEl.dataset.z; draw(); } return; }
      if (!b || b.tagName === 'SELECT' || b.tagName === 'INPUT') return;
      const l = lay(), a = b.dataset.cl;
      if (a === 'new') addLayout(b.dataset.o);
      else if (a === 'split' && l) {
        const [SW, SH] = scrSize(l);
        const cols = Math.max(1, Math.min(12, Math.round(Number($('#cl-sc', box).value) || 1)));
        const rows = Math.max(1, Math.min(6, Math.round(Number($('#cl-sr', box).value) || 1)));
        const strip = Math.max(0, Math.min(SH / 2, Math.round(Number($('#cl-ss', box).value) || 0)));
        harvest();
        // the old media zones, left to right then top to bottom: their content goes into the new zones in that order
        const old = (l.zones || []).filter((z) => z.kind === 'playlist').sort((p, q) => (p.y - q.y) || (p.x - q.x));
        const others = (l.zones || []).filter((z) => z.kind !== 'playlist');
        const hUse = SH - strip, made = [];
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const x0 = Math.round(c * SW / cols), x1 = Math.round((c + 1) * SW / cols), y0 = Math.round(r * hUse / rows), y1 = Math.round((r + 1) * hUse / rows);
          const src = old[made.length] || {};
          const z = { id: src.id || newId(), kind: 'playlist', playlist: src.playlist == null ? 'own' : src.playlist, z: 0,
            x: pct4(x0 * 100 / SW), y: pct4(y0 * 100 / SH), w: pct4((x1 - x0) * 100 / SW), h: pct4((y1 - y0) * 100 / SH) };
          ['items', 'per', 'fit', 'sound', 'align'].forEach((k) => { if (src[k] != null) z[k] = src[k]; });
          if (z.playlist === 'own' && !z.items) z.items = [];
          made.push(z);
        }
        let txt = others.filter((z) => z.kind === 'text')[0];
        if (strip) {
          if (!txt) { txt = Object.assign({ id: newId(), kind: 'text', z: 1 }, JSON.parse(JSON.stringify(ZONE_NEW.text))); others.push(txt); }
          Object.assign(txt, { x: 0, y: pct4((SH - strip) * 100 / SH), w: 100, h: pct4(strip * 100 / SH) });
        }
        l.zones = made.concat(others); selZ = null; draw(); changed();
        toast(`✔ ${made.length}টা সমান অংশ: প্রতিটা ${Math.round(SW / cols)}×${Math.round(hUse / rows)} px` + (old.length > made.length ? ` — আগের ${old.length - made.length}টা অংশ বাদ গেল` : ''));
      }
      else if (a === 'del' && l) { if (!confirm(`লেআউট “${l.name}” মুছবেন?`)) return; L.splice(cur, 1); cur = L.length ? 0 : -1; selZ = null; draw(); changed(); }
      else if (a === 'addmedia' && l) {
        const top = Math.max(0, ...(l.zones || []).map((z) => z.z || 0)) + 1;
        const z = { id: newId(), kind: 'playlist', x: 5, y: 5, z: top, w: 50, h: 50, playlist: 'own', items: [] };
        (l.zones = l.zones || []).push(z); selZ = z.id; draw();
        // open the file picker right away (still inside the click)
        const pick = b.dataset.m === 'pdf' ? $('.cl-own input[data-pdf]', box) : $(`.cl-own input[data-media][accept^="${b.dataset.m === 'video' ? 'video' : 'image'}"]`, box);
        if (pick) pick.click();
      } else if (a === 'add' && l) {
        const k = b.dataset.k, top = Math.max(0, ...(l.zones || []).map((z) => z.z || 0)) + 1;
        const z = Object.assign({ id: newId(), kind: k, x: 5, y: 5, z: top }, JSON.parse(JSON.stringify(ZONE_NEW[k])));
        (l.zones = l.zones || []).push(z); selZ = z.id; draw();
      } else if (selZ && l) {
        const z = zoneOf(selZ);
        if (!z) return;
        const zs = l.zones.map((x) => x.z || 0);
        if (a === 'front') z.z = Math.max(...zs) + 1;
        else if (a === 'back') { l.zones.forEach((x) => { x.z = (x.z || 0) + 1; }); z.z = 0; }
        else if (a === 'dup') { const c = Object.assign({}, z, { id: newId(), x: Math.min(100 - z.w, z.x + 3), y: Math.min(100 - z.h, z.y + 3), z: Math.max(...zs) + 1 }); l.zones.push(c); selZ = c.id; }
        else if (a === 'zdel') { l.zones = l.zones.filter((x) => x.id !== z.id); selZ = null; }
        draw();
      }
    });
    box.addEventListener('change', (e) => {
      const t = e.target, l = lay();
      if (t.dataset.cl === 'pick') { cur = Number(t.value); selZ = null; draw(); return; }
      if (t.dataset.cl === 'tpl') { if (t.value !== '') { const tp = LAYOUT_TEMPLATES[Number(t.value)]; addLayout(tp.orient, tp); } return; }
      if (t.dataset.cl === 'name' && l) { l.name = t.value.trim() || 'নামহীন'; draw(); changed(); return; }
      if (t.dataset.cl === 'bg' && l) { l.bg = t.value; draw(); return; }
      if (t.dataset.ps != null) {
        // the field names its own zone: a change that lands after another zone was clicked still goes to the right one
        const z = l && zoneOf(t.dataset.pz), s = t.dataset.ps;
        if (!z) return;
        const pk = t.dataset.pk, v = t.value.trim();
        const per = z.per = z.per || {}, o = per[s] = per[s] || {};
        if (v) o[pk] = v; else delete o[pk];
        if (!Object.keys(o).length) delete per[s];
        if (!Object.keys(per).length) delete z.per;
        return;
      }
      if (t.dataset.zpx) {
        const h2 = t.closest('[data-pz]'), z = l && h2 && zoneOf(h2.dataset.pz), k = t.dataset.zpx;
        if (!z) return;
        const [SW, SH] = scrSize(l), D = k === 'x' || k === 'w' ? SW : SH;
        let px = Math.round(Number(t.value) || 0);
        px = Math.max(k === 'w' || k === 'h' ? 10 : 0, Math.min(D, px));
        z[k] = pct4(px * 100 / D);
        if (k === 'x') z.x = Math.min(z.x, pct4(100 - z.w)); if (k === 'y') z.y = Math.min(z.y, pct4(100 - z.h));
        if (k === 'w') z.w = Math.min(z.w, pct4(100 - z.x)); if (k === 'h') z.h = Math.min(z.h, pct4(100 - z.y));
        draw();
        return;
      }
      const host = t.closest('[data-pz]'), k = t.dataset.zp, z = l && host && zoneOf(host.dataset.pz);
      if (!k || !z) return;
      if (k === 'bgOn') { if (t.value) z.bg = z.bg || '#000000'; else delete z.bg; draw(); return; }
      let v = t.type === 'checkbox' ? t.checked : t.value;
      if (['x', 'y', 'w', 'h'].indexOf(k) >= 0) {
        v = r1(Math.max(k === 'w' || k === 'h' ? 2 : 0, Math.min(100, Number(v) || 0)));
        if (k === 'x') v = Math.min(v, 100 - z.w); if (k === 'y') v = Math.min(v, 100 - z.h);
        if (k === 'w') v = Math.min(v, 100 - z.x); if (k === 'h') v = Math.min(v, 100 - z.y);
      }
      if (k === 'scale') v = Number(v) || 1;
      if (k === 'px') v = v === '' ? '' : Math.max(1, Math.min(1000, Math.round(Number(v) || 0))) || '';
      if (['af', 'ad', 'aa', 'am', 'ai'].indexOf(k) >= 0) v = Math.max(-60, Math.min(60, Math.round(Number(v) || 0)));
      z[k] = v;
      draw();
    });
    // drag to move, drag the corner to resize (mouse, pen and touch)
    let drag = null;
    box.addEventListener('pointerdown', (e) => {
      const zEl = e.target.closest('.cl-zone');
      if (!zEl) return;
      const z = zoneOf(zEl.dataset.z), cv = $('.cl-canvas', box).getBoundingClientRect();
      if (!z) return;
      e.preventDefault();
      if (selZ !== z.id) { selZ = z.id; draw(); }
      drag = { z, resize: e.target.classList.contains('cl-h'), sx: e.clientX, sy: e.clientY, x: z.x, y: z.y, w: z.w, h: z.h, cw: cv.width, ch: cv.height, moved: false };
    });
    window.addEventListener('pointermove', (e) => {
      if (!drag || !box.isConnected) return;
      const dx = (e.clientX - drag.sx) / drag.cw * 100, dy = (e.clientY - drag.sy) / drag.ch * 100, z = drag.z;
      if (drag.resize) { z.w = r1(Math.max(2, Math.min(100 - z.x, drag.w + dx))); z.h = r1(Math.max(2, Math.min(100 - z.y, drag.h + dy))); }
      else { z.x = r1(Math.max(0, Math.min(100 - z.w, drag.x + dx))); z.y = r1(Math.max(0, Math.min(100 - z.h, drag.y + dy))); }
      drag.moved = true;
      const el2 = $(`.cl-zone[data-z="${CSS.escape(z.id)}"]`, box);
      if (el2) {
        el2.style.left = z.x + '%'; el2.style.top = z.y + '%'; el2.style.width = z.w + '%'; el2.style.height = z.h + '%';
        const rs = el2.querySelector('.cl-res'); if (rs) rs.textContent = zonePx(lay(), z);
      }
    });
    window.addEventListener('pointerup', () => { if (drag && drag.moved && box.isConnected) { const p2 = $('.cl-props', box); if (p2) { harvest(); p2.innerHTML = propsHtml(); mountOwn(); } } drag = null; });
    draw();
    return {
      get: () => { harvest(); return L.map((l) => ({ id: l.id, name: l.name || 'নামহীন', orient: l.orient === 'portrait' ? 'portrait' : 'landscape', bg: l.bg || '#000000',
        zones: (l.zones || []).filter((z) => ZONE_KINDS[z.kind]).map((z) => { const o = {}; Object.keys(z).forEach((k) => { if (z[k] !== '' && z[k] != null) o[k] = z[k]; }); if (o.playlist !== 'own') delete o.items; return o; }) })); },
      list: () => L.map((l) => [l.id, l.name || 'নামহীন', l.orient]),
      redraw: draw
    };
  }
  /** Screens of a signage / showroom account (rooms underneath), with group and TV status. */
  async function screensCard(box, groupLabel) {
    const d = await api('/dashboard');
    box.innerHTML = `<h3>স্ক্রিন</h3>
      <div class="table-wrap"><table><tr><th>স্ক্রিন নম্বর</th><th>${groupLabel}</th><th>টিভি</th><th></th></tr>
      ${d.rooms.map((r) => `<tr><td><b>${esc(r.number)}</b></td><td>${esc(r.floor || '—')}</td>
        <td>${r.tv === 'online' ? '<span class="pill p-ok">অনলাইন</span>' : r.tv === 'offline' ? `<span class="pill p-bad">অফলাইন · ${ago(r.lastSeen)}</span>` : '<span class="muted">যুক্ত হয়নি</span>'}</td>
        <td><button type="button" class="btn sm" data-sedit="${esc(r.number)}" data-sg="${esc(r.floor || '')}">বদলান</button> <button type="button" class="btn sm danger" data-sdel="${esc(r.number)}">✕</button></td></tr>`).join('')}</table></div>
      <div class="row" style="margin-top:10px"><label>নতুন স্ক্রিন নম্বর<input id="sn" placeholder="যেমন 7"></label><label>${groupLabel}<input id="sgp" placeholder="যেমন গুলশান / কাউন্টার"></label><button type="button" class="btn" id="sadd">যোগ</button></div>
      <p class="muted">টিভি বসানোর সময় টিভি-অ্যাডমিনে (রিমোটে ↑ ↑ ↓ ↓ ← → OK) এই অ্যাকাউন্টের টিভি কোড আর স্ক্রিন নম্বর দিন।</p>`;
    const save = async (number, floor) => { await api('/rooms', { method: 'POST', body: { number, floor } }); screensCard(box, groupLabel); };
    $('#sadd', box).onclick = guard(async () => save($('#sn', box).value.trim(), $('#sgp', box).value.trim()));
    $$('[data-sedit]', box).forEach((b) => { b.onclick = guard(async () => {
      const g = prompt(`স্ক্রিন ${b.dataset.sedit}-এর ${groupLabel}:`, b.dataset.sg);
      if (g !== null) await save(b.dataset.sedit, g.trim());
    }); });
    $$('[data-sdel]', box).forEach((b) => { b.onclick = guard(async () => {
      if (!(await confirmBox(`স্ক্রিন ${b.dataset.sdel} মুছবেন?`, 'মুছুন'))) return;
      await api('/rooms/' + encodeURIComponent(b.dataset.sdel), { method: 'DELETE' });
      screensCard(box, groupLabel);
    }); });
  }

  // power icon drawn as SVG: the ⏻ character shows as an empty box on many phones
  const PWR = '<svg class="ic-pw" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 3v8"/><path d="M6.3 6.6a8 8 0 1 0 11.4 0"/></svg>';
  const DAYS = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];
  // 'cover' = automatic: fills the area unless that would cut too much of the picture, then shows it whole
  const fitOptions = (v) => [['cover', 'স্বয়ংক্রিয় — মাপ না মিললে পুরো ছবি, পাশে ঝাপসা পটভূমি'], ['fill', 'সবসময় পুরো জায়গা ভরাট (কিনারা কাটবে)'], ['contain', 'সবসময় পুরো ছবি দেখান'], ['stretch', 'টেনে অংশের মাপে বসান (কাটবে না, ফাঁকা থাকবে না — আকৃতি একটু বদলাতে পারে)']]
    .map(([k, t]) => `<option value="${k}" ${(v || 'cover') === k ? 'selected' : ''}>${t}</option>`).join('');
  /** a screen that cannot play as many videos at once as its layout asks for: what to tell the owner */
  const vidWarn = (s) => {
    const v = s && s.vid; if (!v || !v.zones) return '';
    const lim = v.limit != null ? v.limit : v.dec && v.dec <= 8 ? v.dec : null;
    if (lim == null || v.zones <= lim) return '';
    return `<div class="vid-warn" title="টিভির ভিডিও চালানোর ক্ষমতা কম: অতিরিক্ত ভিডিও কালো থাকবে। কয়েকটা ভিডিও জোড়া দিয়ে একটা বানান, বা কিছু অংশে ছবি দিন।">⚠ <span>এই টিভি একসাথে</span> ${lim}<span>টা ভিডিও চালাতে পারে — লেআউটে</span> ${v.zones}<span>টা ভিডিও অংশ</span></div>`;
  };

  // ---- white-label brand (super admin): one name, logo and colour for this whole server
  async function pageBrand(el) {
    const b = (await api('/brand')).brand || {};
    const img = (k, label, hint) => `<div class="br-img"><b>${label}</b> <span class="muted">${hint}</span><div class="br-row">${b[k] ? `<img src="${esc(b[k])}" alt="">` : '<span class="muted">নেই (Atithi-র নিজেরটা)</span>'}
      <label class="btn sm media-add">${b[k] ? 'বদলান' : '+ ছবি দিন'}<input type="file" accept="image/png,image/jpeg,image/webp" hidden data-brimg="${k}"></label>${b[k] ? `<button type="button" class="btn sm" data-brrm="${k}">সরান</button>` : ''}</div></div>`;
    el.innerHTML = `<h2>🎨 ব্র্যান্ড (white-label)</h2>
      <p class="muted" data-notr>এই সার্ভারের প্যানেল, টিভির পর্দা আর ফোনের অ্যাপ কোন নামে দেখাবে। খালি রাখলে আগের মতো “অতিথি / Atithi”। অন্য কোম্পানিকে নিজের নামে সিস্টেম দিলে তাদের সার্ভারে এখানে তাদের নাম আর লোগো দিন। <b>এই (Atithi) সার্ভারে বদলাবেন না</b> — Rangs আর সব গ্রাহকের প্যানেলেও বদলে যাবে।</p>
      <form class="card" id="br-form" data-notr>
        <div class="grid2"><label>নাম (বাংলা)<input name="bn" value="${esc(b.bn || '')}" placeholder="যেমন: স্ক্রিনপ্রো"></label><label>নাম (English)<input name="en" value="${esc(b.en || '')}" placeholder="e.g. ScreenPro"></label></div>
        <details><summary class="muted">পণ্যের পুরো নাম আলাদা চাইলে (খালি = নাম + টিভি / সাইনেজ)</summary><div class="grid2">
          <label>টিভির নাম (বাংলা)<input name="tvBn" value="${esc(b.tvBn || '')}"></label><label>TV name (English)<input name="tvEn" value="${esc(b.tvEn || '')}"></label>
          <label>সাইনেজের নাম (বাংলা)<input name="sgBn" value="${esc(b.sgBn || '')}"></label><label>Signage name (English)<input name="sgEn" value="${esc(b.sgEn || '')}"></label></div></details>
        <div class="grid2"><label>ফোনের অ্যাপের নাম<input name="appName" value="${esc(b.appName || '')}" placeholder="e.g. ScreenPro Remote" maxlength="30"></label>
          <label>ওয়েবসাইট / ডোমেইন<input name="domain" value="${esc(b.domain || '')}" placeholder="e.g. screenpro.com"></label>
          <label>প্রধান রং<input name="color" type="color" value="${esc(b.color || '#9a6b1f')}"></label></div>
        ${img('logo', 'লোগো (লগইন পাতা)', 'চওড়া PNG, স্বচ্ছ পটভূমি')}${img('mark', 'ছোট চিহ্ন (ওপরের বারে)', 'বর্গাকার, ছোট')}${img('icon', 'ফোনের অ্যাপের আইকন', 'বর্গাকার PNG, 512×512')}
        <div class="toolbar"><button class="btn primary" type="submit">সেভ করুন</button><button type="button" class="btn danger" id="br-reset">Atithi-তে ফেরত</button></div>
      </form>
      <p class="muted" data-notr>টিভি অ্যাপের নাম আর আইকন APK-র ভেতরে থাকে — নতুন APK লাগবে (গাইড: docs/white-label.md)।</p>`;
    const save = async (brand) => { const r = await api('/brand', { method: 'PUT', body: { brand } }); window.BRAND = r.brand; toast('✔ সেভ হয়েছে — পাতা রিফ্রেশ করলে সব জায়গায় নতুন নাম'); go('brand'); };
    const read = () => Object.assign({}, b, Object.fromEntries(new FormData($('#br-form', el)).entries()));
    $('#br-form', el).onsubmit = guard(async (e) => { e.preventDefault(); await save(read()); });
    $('#br-reset', el).onclick = guard(async () => { if (await confirmBox('সব জায়গায় আবার “অতিথি / Atithi” দেখাবে। ঠিক আছে?', 'হ্যাঁ')) await save(null); });
    el.addEventListener('change', guard(async (e) => {
      const k = e.target.dataset.brimg; if (!k) return;
      const f = e.target.files[0]; if (!f) return;
      const d = await uploadMedia(f, 'ছবি আপলোড হচ্ছে');
      b[k] = d.url; await save(read());
    }));
    el.addEventListener('click', guard(async (e) => { const k = e.target.dataset.brrm; if (!k) return; const v = read(); v[k] = ''; b[k] = ''; await save(v); }));
  }

  // ---- phone remote: every screen as a card with big buttons; content changes go to that one screen
  async function pageRemote(el) {
    const PW = '⏻';
    let d = await api('/dashboard'), c = null, pls = [], lays = [];
    if (can('content')) {
      c = (await api('/content')).content;
      pls = ((c.signage || {}).playlists || []).map((p) => [p.id, p.name || p.id]);
      lays = [['full', 'পুরো পর্দা'], ['split', 'বিভক্ত পর্দা'], ['portrait', 'খাড়া পর্দা']].concat(((c.signage || {}).layouts || []).map((l) => ['custom:' + l.id, 'কাস্টম: ' + (l.name || l.id)]));
    }
    const send = async (rooms, command, label) => {
      if (!rooms.length) return;
      const r = await api('/tv/command', { method: 'POST', body: { rooms, command } });
      toast(`${label}: ${r.delivered}টি স্ক্রিনে পাঠানো হলো${r.queued ? `, ${r.queued}টি অফলাইন (চালু হলে পাবে)` : ''}`);
    };
    const pill = (r) => (r.tv === 'none' ? '<span class="pill p-mute">যুক্ত হয়নি</span>'
      : !r.screen ? `<span class="pill p-bad">অফলাইন${r.lastSeen ? ' · ' + ago(r.lastSeen) : ''}</span>`
        : `<span class="pill p-ok">অনলাইন</span>${r.screen.power === 'off' ? ' <span class="pill p-bad">পর্দা বন্ধ</span>' : ''}`);
    const opt = (list, v, empty) => `<option value="">${empty}</option>` + list.map(([k, t]) => `<option value="${esc(k)}" ${String(v || '') === k ? 'selected' : ''}>${esc(t)}</option>`).join('');
    const card = (r) => {
      const sc = ((c && c.signage && c.signage.screens) || {})[r.number] || {};
      const dev = (r.devices || [])[0];
      return `<div class="card rm-card" data-n="${esc(r.number)}">
        <div class="rm-top"><b class="rm-num">স্ক্রিন ${esc(r.number)}</b>${r.floor ? `<span class="muted">${esc(r.floor)}</span>` : ''}<span class="rm-st">${pill(r)}</span></div>
        ${r.screen && r.screen.now ? `<div class="muted rm-now">▶ ${esc(r.screen.now)}</div>` : ''}
        ${dev && dev.lan ? `<div class="muted rm-ip">${esc(dev.lan)}${dev.version ? ' · v' + esc(dev.version) : ''}</div>` : ''}${vidWarn(r.screen)}
        <div class="rm-btns">
          <button type="button" class="btn" data-rc="screenOn">${PW} চালু</button><button type="button" class="btn danger" data-rc="screenOff">${PW} বন্ধ</button>
          <button type="button" class="btn" data-rc="reload">🔄 রিলোড</button><button type="button" class="btn" data-rc="identify">🔢 নম্বর</button>
          <button type="button" class="btn" data-rshot>📷 স্ক্রিনশট</button></div>
        ${c ? `<div class="rm-sel"><label>প্লেলিস্ট<select data-rs="playlist">${opt(pls, sc.playlist, '— গ্রুপ / মূল —')}</select></label>
          <label>লেআউট<select data-rs="layout">${opt(lays, sc.layout, '— আগের মতো —')}</select></label></div>` : ''}
      </div>`;
    };
    const draw = () => {
      const online = d.rooms.filter((r) => r.screen).length;
      el.innerHTML = `<h2>📱 রিমোট</h2>
        <div class="card rm-all"><div class="rm-sum" data-notr>${window.ADMIN_LANG === 'en' ? `<b>${d.rooms.length} screens</b> · <span class="ok-t">${online} online</span>` : `<b>${d.rooms.length}টি স্ক্রিন</b> · <span class="ok-t">${online}টি অনলাইন</span>`}</div>
          <div class="rm-btns"><button type="button" class="btn" data-ra="screenOn">${PW} সব চালু</button><button type="button" class="btn danger" data-ra="screenOff">${PW} সব বন্ধ</button>
          <button type="button" class="btn" data-ra="reload">🔄 সব রিলোড</button></div>
          <div class="rm-btns">${can('content') ? '<button type="button" class="btn primary" data-rgo="signage">📢 এখনই দেখান</button>' : ''}${can('queue') ? '<button type="button" class="btn" data-rgo="queue">🎫 টোকেন</button>' : ''}</div>
          <p class="muted rm-tip">ফোনের হোম স্ক্রিনে অ্যাপের মতো বসাতে: ব্রাউজারের মেনু (⋮ বা শেয়ার) → “Add to Home screen / হোম স্ক্রিনে যোগ করুন”।</p></div>
        ${d.rooms.map(card).join('') || '<p class="muted">এখনো কোনো স্ক্রিন নেই</p>'}`;
    };
    draw();
    el.addEventListener('click', guard(async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const cd = b.closest('[data-n]'), n = cd && cd.dataset.n;
      if (b.dataset.ra) await send(d.rooms.map((r) => r.number), b.dataset.ra, b.textContent.trim());
      else if (b.dataset.rgo) go(b.dataset.rgo);
      else if (b.dataset.rc) await send([n], b.dataset.rc, `স্ক্রিন ${n}`);
      else if (b.hasAttribute('data-rshot')) {
        const before = (d.rooms.find((r) => r.number === n) || {}).shotAt || 0;
        await send([n], 'screenshot', 'স্ক্রিনশট চাওয়া হলো');
        for (let i = 0; i < 12; i++) {
          await new Promise((r) => setTimeout(r, 1000));
          const x = (await api('/dashboard')).rooms.find((r) => r.number === n);
          if (x && x.shotAt && x.shotAt > before) { await dialog(`স্ক্রিন ${n} — এখন যা দেখাচ্ছে`, `<img src="/api/signage/shot/${encodeURIComponent(n)}?t=${x.shotAt}" style="width:100%;border-radius:8px" alt="">`, 'ঠিক আছে'); return; }
        }
        toast('স্ক্রিনশট আসেনি — স্ক্রিন অফলাইন?');
      }
    }));
    // a playlist / layout chosen here is saved for that screen only, and the screen reloads to show it
    el.addEventListener('change', guard(async (e) => {
      const s = e.target.closest('[data-rs]'); if (!s || !c) return;
      const n = s.closest('[data-n]').dataset.n;
      c = (await api('/content')).content;
      const sg = c.signage || {};
      sg.screens = sg.screens || {};
      const sc = Object.assign({}, sg.screens[n] || {});
      if (s.value) sc[s.dataset.rs] = s.value; else delete sc[s.dataset.rs];
      sg.screens[n] = sc;
      await api('/content', { method: 'PUT', body: { content: { signage: sg } } });
      await send([n], 'reload', `স্ক্রিন ${n}: সেভ হয়েছে`);
    }));
    // live status every 15 s while this page is open
    const t = setInterval(async () => {
      if (current !== 'remote' || !el.isConnected) { clearInterval(t); return; }
      try { d = await api('/dashboard'); d.rooms.forEach((r) => { const x = $(`[data-n="${CSS.escape(r.number)}"] .rm-st`, el); if (x) x.innerHTML = pill(r); }); } catch (e2) { /* next time */ }
    }, 15000);
  }

  // ---- token / queue: call the next number at a counter (works on a phone); the screens show it with a chime
  async function pageQueue(el) {
    let q = (await api('/queue')).queue;
    const draw = () => {
      el.innerHTML = `<h2>🎫 টোকেন ডিসপ্লে</h2>
        <p class="muted">কাউন্টারে “পরের জন” চাপলে পরের নম্বর সেই কাউন্টারে যাবে আর স্ক্রিনে বড় করে দেখাবে (টুং শব্দসহ)। স্ক্রিনে দেখাতে লেআউটে “🎫 টোকেন নম্বর” অংশ যোগ করুন।</p>
        <div class="q-grid">${(q.counters || []).map((c) => `<div class="card q-card" data-c="${esc(c.id)}"><div class="q-name">${esc(c.name)}</div>
          <div class="q-num">${c.now ? esc((q.prefix || '') + c.now) : '—'}</div>
          <button type="button" class="btn primary q-big" data-q="next">▶ পরের জন</button>
          <div class="toolbar"><button type="button" class="btn sm" data-q="recall">🔔 আবার ডাকুন</button><button type="button" class="btn sm" data-q="set">✎ নম্বর দিন</button></div></div>`).join('')}</div>
        <p class="muted">শেষ দেওয়া নম্বর: <b>${esc((q.prefix || '') + (q.last || 0))}</b> <button type="button" class="btn sm danger" data-q="reset">↺ সব শূন্য থেকে (নতুন দিন)</button></p>
        ${can('content') ? `<details class="card"><summary><b>কাউন্টার সাজান</b></summary>
          <label>কাউন্টারের নাম (প্রতি লাইনে একটা)<textarea id="q-names" rows="4">${esc((q.counters || []).map((c) => c.name).join('\n'))}</textarea></label>
          <label>নম্বরের আগে অক্ষর (ঐচ্ছিক, যেমন A)<input id="q-prefix" maxlength="4" value="${esc(q.prefix || '')}"></label>
          <button type="button" class="btn" id="q-save">সেভ</button></details>` : ''}`;
    };
    draw();
    el.addEventListener('click', guard(async (e) => {
      const b = e.target.closest('[data-q]'); if (!b) return;
      const act = b.dataset.q, card = b.closest('[data-c]'), cid = card ? card.dataset.c : (q.counters[0] || {}).id;
      if (act === 'reset' && !(await confirmBox('সব কাউন্টারের নম্বর শূন্য থেকে শুরু হবে। চালিয়ে যাবেন?', 'হ্যাঁ'))) return;
      let body;
      if (act === 'set') { const v = await dialog('নম্বর দিন', '<label>টোকেন নম্বর<input name="n" type="number" min="0" required></label>', 'দেখান'); if (!v) return; body = { number: Number(v.n) }; }
      q = (await api(`/queue/${encodeURIComponent(cid)}/${act}`, { method: 'POST', body: body || {} })).queue;
      draw();
    }));
    el.addEventListener('click', guard(async (e) => {
      if (!e.target.matches('#q-save')) return;
      const names = $('#q-names', el).value.split('\n').map((x) => x.trim()).filter(Boolean);
      const old = q.counters || [];
      q = (await api('/queue/setup', { method: 'PUT', body: { prefix: $('#q-prefix', el).value, counters: names.map((n, i) => ({ id: (old[i] || {}).id || 'c' + (i + 1), name: n })) } })).queue;
      toast('✔ সেভ হয়েছে'); draw();
    }));
    queueView = (nq) => { q = nq; if (current === 'queue') draw(); };
  }
  let queueView = null;

  async function pageSignage(el) {
    const { content: c } = await api('/content');
    const sg = Object.assign({ playlists: [], rules: [], defaultPlaylist: '', clock: true, sound: false, fit: 'cover' }, c.signage || {});
    if (!sg.playlists.length) sg.playlists.push({ id: 'p1', name: 'সারাদিন', items: [] });
    el.innerHTML = `<h2>ডিজিটাল সাইনেজ</h2>
      <p class="muted">প্লেলিস্টে ছবি আর ভিডিও সাজান। সময়সূচি দিয়ে ঠিক করুন কোন সময়ে, কোন দিনে, কোন স্ক্রিনে কোন প্লেলিস্ট চলবে (যেমন সকাল ৮–১১টা নাস্তার মেনু)। কোনো নিয়ম না মিললে “মূল প্লেলিস্ট” চলে। নিচে চলমান লেখা চাইলে “বার্তা ও নোটিশ” থেকে টিকার দিন।</p>
      <details class="card wm-card"><summary><h3>💧 ওয়াটারমার্ক — স্ক্রিনের কোণে লোগো বা লেখা</h3></summary>
        <p class="muted">সব স্ক্রিনের এক কোণে সবসময় ছোট করে আপনার লোগো বা লেখা থাকবে (যেমন দোকানের নাম, বা বিজ্ঞাপনদাতার স্ক্রিনে আপনার নাম)।</p>
        <div class="grid2"><label><span><input type="checkbox" id="wm-on" style="width:auto" ${(sg.watermark || {}).on ? 'checked' : ''}> চালু</span></label>
          <label>লেখা<input id="wm-text" maxlength="60" value="${esc((sg.watermark || {}).text || '')}" placeholder="যেমন: Station by Chef's Table"></label>
          <label>কোণ<select id="wm-pos">${[['br', 'নিচে ডানে'], ['bl', 'নিচে বামে'], ['tr', 'ওপরে ডানে'], ['tl', 'ওপরে বামে']].map(([k, t]) => `<option value="${k}" ${((sg.watermark || {}).pos || 'br') === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
          <label>স্বচ্ছতা<select id="wm-op">${[[0.35, 'খুব হালকা'], [0.55, 'হালকা'], [0.75, 'মাঝারি'], [1, 'পুরো']].map(([k, t]) => `<option value="${k}" ${Number((sg.watermark || {}).opacity || 0.55) === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
          <label>মাপ (px, Full HD)<input id="wm-size" type="number" min="16" max="240" value="${esc((sg.watermark || {}).size || 48)}"></label>
          <div class="wm-img" id="wm-imgbox" data-img="${esc((sg.watermark || {}).image || '')}">${(sg.watermark || {}).image ? `<img src="${esc(sg.watermark.image)}" alt="">` : '<span class="muted">লোগো নেই</span>'}
            <label class="btn sm media-add">লোগো দিন<input type="file" accept="image/png,image/webp,image/jpeg" hidden id="wm-file"></label><button type="button" class="btn sm" id="wm-imgrm">সরান</button></div></div>
        <p class="muted">সেভ করতে নিচের “সব সেভ করুন” চাপুন।</p></details>
      <div class="card now-card"><h3>📢 এখনই দেখান — জরুরি বার্তা</h3>
        <p class="muted">এক ক্লিকে বেছে নেওয়া স্ক্রিনে সাথে সাথে পুরো পর্দা জুড়ে একটা বার্তা দেখাবে, ঠিক করা সময় পর্যন্ত। তারপর আগের কন্টেন্ট নিজে থেকে ফিরবে।</p>
        <div id="now-state"></div>
        <label>বার্তা<textarea id="now-text" rows="2" maxlength="300" data-notr placeholder="${esc(L('যেমন: ⚡ ফ্ল্যাশ সেল! পরের ১ ঘণ্টা সব পণ্যে ৩০% ছাড়', 'e.g. ⚡ Flash sale! 30% off everything for the next hour'))}"></textarea></label>
        <div class="grid2">
          <label>কোথায় দেখাবে<select id="now-target"><option value="">সব স্ক্রিন</option></select></label>
          <label>কতক্ষণ<select id="now-min">${[[5, '৫ মিনিট'], [15, '১৫ মিনিট'], [30, '৩০ মিনিট'], [60, '১ ঘণ্টা'], [120, '২ ঘণ্টা'], [240, '৪ ঘণ্টা'], [1440, '২৪ ঘণ্টা']].map(([v, t]) => `<option value="${v}" ${v === 15 ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
          <label>পটভূমি<input type="color" id="now-bg" value="#c4161f"></label>
          <label>লেখার রং<input type="color" id="now-color" value="#ffffff"></label>
        </div>
        <div class="toolbar"><button type="button" class="btn primary" id="now-go">📢 এখনই দেখান</button><button type="button" class="btn danger" id="now-stop">⏹ বন্ধ করুন</button></div>
      </div>
      <details class="card sg-extra"><summary><h3>পণ্য-স্লাইড (ঐচ্ছিক) — দাম, তুলনা ও অফার</h3></summary><div class="sg-extra-in"><h3>পণ্য</h3>
        <p class="muted">পণ্য একবার এখানে লিখুন, তারপর প্লেলিস্টে “+ পণ্য-স্লাইড” দিয়ে একক পণ্য, তুলনা বা অফার ওয়াল বানান। দাম বদলালে সব স্লাইডে নিজে থেকে বদলাবে; কিস্তি টিভি নিজে হিসাব করে। অফারের দাম শুধু অফার চলাকালীন দেখায়।</p>
        <div id="prods"></div><button type="button" class="btn sm" id="prod-add">+ পণ্য যোগ</button>
        <button type="button" class="btn sm" id="prod-demo">+ ৩টা ডেমো পণ্য (নমুনা)</button>
        <p class="muted">QR কোড: “QR লিংক” ঘরে যেকোনো লিংক দিন (পণ্যের ওয়েবসাইট পাতা, ফেসবুক পেজ, বা হোয়াটসঅ্যাপ: https://wa.me/8801XXXXXXXXX) — টিভি নিজেই সেই লিংকের QR কোড বানিয়ে স্লাইডে বসাবে। খালি রাখলে QR দেখাবে না।</p>
      <h3>চলতি অফার</h3><div class="grid2">
        <label>অফারের নাম<input id="of-title" maxlength="60" value="${esc((sg.offer || {}).title || '')}" placeholder="যেমন: বিজয় অফার"></label>
        <label>অফার শেষ হবে (খালি = সবসময় চলবে)<input type="datetime-local" id="of-until" value="${esc((sg.offer || {}).until || '')}"></label></div>
        <label>ছোট লেখা (ঐচ্ছিক)<input id="of-note" maxlength="100" value="${esc((sg.offer || {}).note || '')}" placeholder="যেমন: সুযোগ ৩১ ডিসেম্বর পর্যন্ত · সব শোরুমে"></label>
        <p class="muted">শেষের সময় দিলে স্লাইডে সেকেন্ড ধরে কাউন্টডাউন চলবে। সময় পার হলে অফার ওয়াল স্লাইড নিজে থেকে বন্ধ হবে আর একক পণ্য/তুলনায় আসল দাম দেখাবে।</p></div></details>
      <div id="pls"></div>
      <button type="button" class="btn" id="pl-add">+ নতুন প্লেলিস্ট</button>
      <div class="card" style="margin-top:14px"><h3>সময়সূচি</h3><div id="rules"></div><button type="button" class="btn sm" id="rule-add">+ নিয়ম যোগ</button>
        <p class="muted">“কোন স্ক্রিনে” খালি = সব স্ক্রিন; অথবা স্ক্রিন নম্বর বা গ্রুপের নাম। দিন কিছু না বাছলে = প্রতিদিন। ওপরের নিয়ম আগে দেখা হয়।</p></div>
      <div class="card"><h3>স্ক্রিনের লেআউট</h3>
        <div class="sg-layouts">
          <label class="sg-lay"><input type="radio" name="sg-layout" value="full" ${['split', 'portrait'].indexOf(sg.layout) < 0 && String(sg.layout || '').indexOf('custom:') !== 0 ? 'checked' : ''}><span class="sg-pic full"><i>S1</i></span><b>পুরো পর্দা</b><small>Section-1: একটা প্লেলিস্ট পুরো স্ক্রিনে, কোণে ঘড়ি</small><small class="sg-px" data-notr>S1 1920×1080 px</small></label>
          <label class="sg-lay"><input type="radio" name="sg-layout" value="split" ${sg.layout === 'split' ? 'checked' : ''}><span class="sg-pic split"><i class="h"></i><i class="m">S1</i><i class="s">S2</i><i class="n">Scroll</i></span><b>বিভক্ত পর্দা</b><small>ওপরে লোগো ও ঘড়ি, Section-1 বড় অংশ, Section-2 পাশে, নিচে Scroll</small><small class="sg-px" data-notr>S1 1150×850 · S2 720×850 px</small></label>
          <label class="sg-lay"><input type="radio" name="sg-layout" value="portrait" ${sg.layout === 'portrait' ? 'checked' : ''}><span class="sg-pic port"><i class="h"></i><i class="m">S1</i><i class="s">S2</i><i class="t">S3</i><i class="n">Scroll</i></span><b>খাড়া পর্দা</b><small>খাড়া টিভির জন্য: ওপরে লোগো ও ঘড়ি, Section-1 বড় অংশ, নিচে Section-2 ও Section-3 পাশাপাশি, একদম নিচে Scroll</small><small class="sg-px" data-notr>S1 1050×1130 · S2, S3 520×560 px</small></label>
          <label class="sg-lay"><input type="radio" name="sg-layout" value="custom" ${String(sg.layout || '').indexOf('custom:') === 0 ? 'checked' : ''}><span class="sg-pic cust"><i class="a">1</i><i class="b">2</i><i class="c">3</i><i class="d">🕘</i></span><b>কাস্টম লেআউট</b><small>নিচে নিজের বানানো লেআউট থেকে একটা</small><small class="sg-px">প্রতিটা অংশের মাপ এডিটরে লেখা</small><select id="sg-custom" style="margin-top:6px"></select></label>
        </div>
        <div id="sg-split" class="${sg.layout === 'split' || sg.layout === 'portrait' ? '' : 'hidden'}">
          <p class="muted sg-port-only ${sg.layout === 'portrait' ? '' : 'hidden'}">খাড়া টিভিতে নিচের স্ক্রিন তালিকায় সেই স্ক্রিনের <b>লেআউট</b> “খাড়া পর্দা” আর <b>ঘোরানো</b> 90° বা 270° দিন (টিভির নিজের পর্দা খাড়া হলে “সোজা”)। ছবির মাপ: Section-1 প্রায় বর্গাকার (যেমন 1080×1080), Section-2 ও Section-3 প্রায় বর্গাকার (যেমন 900×1000)। খাড়া পর্দায় “বার্তা ও নোটিশ”-এর টিকার দেখায় না, Scroll বার ব্যবহার করুন।</p>
          <div class="grid2">
            <label>Section-2 (পাশের অংশ) — কোন প্লেলিস্ট<select id="sg-side"></select></label>
            <label class="sg-port-only ${sg.layout === 'portrait' ? '' : 'hidden'}">Section-3 (খাড়া পর্দায় Section-2-এর পাশে) — কোন প্লেলিস্ট<select id="sg-third"></select></label>
            <label>Section-2 ও Section-3-এ ছবি বসানো<select id="sg-sidefit">${fitOptions(sg.sideFit)}</select></label>
            <label>হেডারে নাম (খালি = কনটেন্টের নাম)<input id="sg-title" maxlength="60" value="${esc(sg.title || '')}" placeholder="${esc(c.hotelName && (c.hotelName.bn || c.hotelName.en) || '')}"></label>
            <label><span><input type="checkbox" id="sg-group" style="width:auto" ${sg.showGroup ? 'checked' : ''}> নামের পাশে স্ক্রিনের গ্রুপ / শাখা (যেমন “· গুলশান শাখা”)</span></label>
            <label>হেডারের রং<input type="color" id="sg-headc" value="${esc(sg.headColor || '#0b5cab')}"></label>
            <label>Scroll বারের রং<input type="color" id="sg-notec" value="${esc(sg.noticeColor || '#ffcc00')}"></label>
          </div>
          <div class="grid2">
            <label>Scroll-এর লেখা কীভাবে দেখাবে<select id="sg-nmode">${[['', 'স্থির — একাধিক লাইন হলে ৮ সেকেন্ড পর পর বদলাবে'], ['rtl', 'চলমান: ডান থেকে বাঁয়ে ←'], ['ltr', 'চলমান: বাঁ থেকে ডানে →']].map(([v, t]) => `<option value="${v}" ${(sg.noticeMode || '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
            <label>চলার গতি<select id="sg-nspeed">${SCROLL_SPEEDS.map(([v, t]) => `<option value="${v}" ${(sg.noticeSpeed || 'normal') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
          </div>
          <label>Scroll — নিচের লেখার বার (প্রতি লাইনে একটা; চলমান হলে সব লাইন একটানা চলবে; খালি = বার দেখাবে না)<textarea id="sg-notice" rows="3" maxlength="600" placeholder="যেমন: নতুন অ্যাকাউন্টে কোনো ফি নেই — ৩১ ডিসেম্বর পর্যন্ত">${esc(sg.notice || '')}</textarea></label>
          <label><span><input type="checkbox" id="sg-header" style="width:auto" ${sg.header !== false ? 'checked' : ''}> ওপরে হেডার দেখান</span></label>
          <p class="muted">লোগো আর নাম আসে “কনটেন্ট” পাতা থেকে। Section-1 (বড় অংশ)-এ বাছাই করা প্লেলিস্ট চলে (সময়সূচি মেনে)। Section-2 (পাশের অংশ)-এর ছবি প্রায় বর্গাকার হলে ভালো দেখায় (যেমন 900×1000); Section-2-এর প্লেলিস্ট না বাছলে Section-1 পুরো চওড়া হবে। Scroll-এর লেখা এখানে বা “বার্তা ও নোটিশ” → টিকার থেকে দিন।</p>
        </div>
      </div>
      <div class="card" id="cl-card"><h3>কাস্টম লেআউট — নিজে সাজান</h3>
        <p class="muted">স্ক্রিনকে যত খুশি অংশে ভাগ করুন: প্রতিটা অংশে একটা প্লেলিস্ট বা উইজেট (ঘড়ি, আবহাওয়া, কাউন্টডাউন, QR, লেখা, ওয়েব পেজ)। একটার ওপর আরেকটা রাখা যায়। কোন স্ক্রিনে চলবে: ওপরে “কাস্টম লেআউট” বাছুন, অথবা নিচের স্ক্রিন তালিকায় স্ক্রিন বা গ্রুপের লেআউট থেকে।</p>
        <div id="cl-box"></div></div>
      <div class="card"><h3>সেটিংস</h3>
        <label><span><input type="checkbox" id="sg-clock" style="width:auto" ${sg.clock !== false ? 'checked' : ''}> ঘড়ি আর তাপমাত্রা দেখান</span></label>
        <label>স্ক্রিনের ভাষা (সময়, তারিখ, তাপমাত্রা, জায়গার নাম)<select id="sg-lang"><option value="en" ${sg.lang !== 'bn' ? 'selected' : ''}>English — 01:46 PM, Thursday</option><option value="bn" ${sg.lang === 'bn' ? 'selected' : ''}>বাংলা — ০১:৪৬ PM, বৃহস্পতিবার</option></select></label>
        <label><span><input type="checkbox" id="sg-sound" style="width:auto" ${sg.sound ? 'checked' : ''}> ভিডিওর শব্দ চালু</span></label>
        <label><span><input type="checkbox" id="sg-num" style="width:auto" ${sg.showNumber ? 'checked' : ''}> প্রতিটা স্ক্রিনের কোণে স্ক্রিন নম্বর সবসময় দেখান (বসানোর সময় কাজে লাগে)</span></label>
        <label>ছবি বসানো<select id="sg-fit">${fitOptions(sg.fit)}</select></label></div>
      <div class="card"><h3>পর্দা চালু / বন্ধের সময়সূচি</h3>
        <label><span><input type="checkbox" id="pw-on" style="width:auto" ${(sg.power || {}).enabled ? 'checked' : ''}> প্রতিদিন নির্দিষ্ট সময়ে পর্দা বন্ধ ও চালু হবে</span></label>
        <div class="grid2"><label>বন্ধ হবে<input type="time" id="pw-off-t" value="${esc((sg.power || {}).off || '22:00')}"></label>
          <label>চালু হবে<input type="time" id="pw-on-t" value="${esc((sg.power || {}).on || '08:00')}"></label></div>
        <p class="muted">বন্ধ মানে পর্দা কালো, কিছু চলবে না, আলো সবচেয়ে কম (Atithi Signage ১.১ থেকে) — টিভি নেটে যুক্ত থাকে, তাই যেকোনো সময় নিচের স্ক্রিন তালিকা থেকে চালু করা যায়। হাতে চালু/বন্ধ করলে সেটা পরের নির্ধারিত সময় পর্যন্ত থাকে।</p></div>
      <div class="toolbar"><button class="btn primary" id="sg-save">সব সেভ করুন</button><span class="muted">সেভ করলে সব স্ক্রিন নিজে থেকে রিলোড হয়ে কয়েক সেকেন্ডে নতুনটা দেখায়।</span></div>
      <div class="card usb-card"><h3>💾 পেনড্রাইভ — নেট ছাড়া চালানো</h3>
        <p>এই পাতার সব প্লেলিস্ট, লেআউট, লেখা আর ফাইল একটা ZIP ফাইলে নামবে। ZIP ফাইলটা পেনড্রাইভে রেখে স্ক্রিনে লাগান — খুলতে হবে না।
          স্ক্রিন ১০ সেকেন্ড পর কপি করে নিয়ে নেট ছাড়াই হুবহু এভাবে চালাবে।</p>
        <div class="toolbar"><label class="usb-for">কোন স্ক্রিনের জন্য<select id="usb-for"><option value="">সব স্ক্রিন (পুরো অ্যাকাউন্ট)</option></select></label>
          <a class="btn" id="usb-dl" href="/api/signage/usb-export" download>⬇ পেনড্রাইভের জন্য নামান</a>
          <span class="muted">একটা স্ক্রিন বা গ্রুপ বাছলে শুধু সেখানে যা চলে তা-ই নামবে — ফাইল ছোট হবে। আগে “সব সেভ করুন” চাপুন — সেভ করা সেটিংই নামবে।</span></div>
        <details><summary>নিয়ম ও সহজ ফোল্ডার</summary>
          <ul>
            <li><b>শেষে যেটা দেওয়া হয়েছে, সেটাই চলবে:</b> পেনড্রাইভ লাগালে তার কন্টেন্ট চলবে; পরে এখানে কিছু বদলে সেভ করলে স্ক্রিন আবার সার্ভারের কন্টেন্টে ফিরবে (নেট থাকলে)। স্ক্রিন তালিকা থেকেও “↩ সার্ভারে” চাপে ফেরানো যায়।</li>
            <li>পেনড্রাইভ খুলে ফেললেও কপি করা কন্টেন্ট চলতে থাকবে।</li>
            <li><b>সহজ ফোল্ডার (প্যানেল ছাড়া):</b> পেনড্রাইভে <code>ATITHI</code> ফোল্ডার বানিয়ে তাতে ভিডিও, ছবি, PDF বা .txt (লেখা) রাখুন — নামের ক্রমে পুরো পর্দায় চলবে।
              <code>section-1</code>, <code>section-2</code> ফোল্ডার থাকলে বিভক্ত পর্দা; <code>scroll.txt</code> = নিচের চলমান লেখা; <code>layout.txt</code>-এ <code>portrait</code> লিখলে খাড়া লেআউট।</li>
            <li>পেনড্রাইভ FAT32 বা exFAT হলে ভালো। প্রথমবার Android ১১+ টিভিতে “All files access” অনুমতি চাইবে — দিতে হবে।</li>
          </ul></details>
      </div>
      <div class="card" id="screens"></div>
      <div class="card" id="sg-reports"></div>`;
    // ---- products
    const prodBox = $('#prods', el);
    const prodThumb = (p) => (p.video ? `<video src="${esc(p.video)}#t=1" muted preload="metadata"></video>` : p.image ? `<img src="${esc(p.image)}" alt="">` : '<span>ছবি নেই</span>');
    const prodRow = (p = {}) => `<div class="prod-row" data-id="${esc(p.id || 'pr' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5))}" data-image="${esc(p.image || '')}" data-video="${esc(p.video || '')}">
      <div class="prod-media"><div class="media-thumb">${prodThumb(p)}</div>
        <label class="btn sm">ছবি<input type="file" accept="image/*" data-pimg hidden></label>
        <label class="btn sm">ভিডিও<input type="file" accept="video/mp4,video/webm" data-pvid hidden></label>
        <button type="button" class="btn sm ${p.video ? '' : 'hidden'}" data-pvrm title="ভিডিও সরান">ভিডিও ✕</button></div>
      <div class="prod-f">
        <label>মডেল<input name="model" maxlength="40" value="${esc(p.model || '')}" placeholder="BRAVIA 7 II"></label>
        <label>সাইজ / ছোট বিবরণ<input name="size" maxlength="60" value="${esc(p.size || '')}" placeholder='65" · 4K HDR · Google TV'></label>
        <label>ব্যাজ (ঐচ্ছিক)<input name="badge" maxlength="30" value="${esc(p.badge || '')}" placeholder="নতুন মডেল / সবচেয়ে জনপ্রিয়"></label>
        <label>দাম (৳)<input type="number" name="price" min="0" value="${esc(p.price || '')}"></label>
        <label>অফারের দাম (৳)<input type="number" name="offerPrice" min="0" value="${esc(p.offerPrice || '')}"></label>
        <label>কিস্তি কত মাস (০ = নেই)<input type="number" name="emiMonths" min="0" max="60" value="${esc(p.emiMonths || '')}"></label>
        <label>কিস্তির নোট<input name="emiNote" maxlength="60" value="${esc(p.emiNote || '')}" placeholder="০% সুদ · ২০+ ব্যাংকের কার্ডে"></label>
        <label>QR লিংক (পণ্যের পাতা)<input name="link" maxlength="300" value="${esc(p.link || '')}" placeholder="https://…"></label>
        <label class="wide">ফিচার (কমা দিয়ে, ৫টা পর্যন্ত)<input name="features" maxlength="200" value="${esc(p.features || '')}" placeholder="True RGB, XR Processor, Dolby Vision, ২ বছর ওয়ারেন্টি"></label>
        <label class="wide">তুলনার তথ্য (প্রতি লাইনে “নাম: মান”)<textarea name="specs" rows="3" maxlength="400" placeholder="রেজুলেশন: 4K HDR&#10;বসার দূরত্ব: ৭–১০ ফুট">${esc(p.specs || '')}</textarea></label>
      </div><button type="button" class="btn sm danger" data-prm title="পণ্য মুছুন">✕</button></div>`;
    prodBox.innerHTML = (sg.products || []).map(prodRow).join('');
    const getProducts = () => $$('.prod-row', prodBox).map((r) => {
      const v = (n) => $(`[name=${n}]`, r).value.trim();
      return { id: r.dataset.id, model: v('model'), size: v('size'), badge: v('badge'), price: Number(v('price')) || 0, offerPrice: Number(v('offerPrice')) || 0,
        emiMonths: Number(v('emiMonths')) || 0, emiNote: v('emiNote'), link: v('link'), features: v('features'), specs: v('specs'),
        image: r.dataset.image || '', video: r.dataset.video || '' };
    });
    $('#prod-add', el).onclick = () => prodBox.insertAdjacentHTML('beforeend', prodRow());
    // sample products (pictures served by this server) to try the slides before entering real ones
    $('#prod-demo', el).onclick = () => {
      const demo = [
        { model: 'Smart TV X3', size: '55" · 4K · Google TV', badge: '', price: 74900, offerPrice: 62900, emiMonths: 12, emiNote: '০% সুদ · ২০+ ব্যাংকের কার্ডে',
          link: 'https://www.daraz.com.bd/catalog/?q=55+inch+4k+smart+tv', features: '4K, Google TV, HDR10', specs: 'রেজুলেশন: 4K\nসাউন্ড: ২০ ওয়াট\nবসার দূরত্ব: ৫–৭ ফুট', image: '/demo/products/tv-x3.jpg' },
        { model: 'Smart TV X7', size: '65" · 4K HDR · Google TV', badge: 'নতুন মডেল', price: 129900, offerPrice: 109900, emiMonths: 12, emiNote: '০% সুদ · ২০+ ব্যাংকের কার্ডে',
          link: 'https://www.alibaba.com/trade/search?SearchText=65+inch+4k+smart+tv', features: '4K HDR, Dolby Vision, Google TV, ২ বছর ওয়ারেন্টি', specs: 'রেজুলেশন: 4K HDR\nসাউন্ড: ৪০ ওয়াট Dolby Atmos\nবসার দূরত্ব: ৭–১০ ফুট', image: '/demo/products/tv-x7.jpg' },
        { model: 'Smart TV X9', size: '75" · Mini LED · 120Hz', badge: 'সবচেয়ে জনপ্রিয়', price: 219900, offerPrice: 184900, emiMonths: 12, emiNote: '০% সুদ · ২০+ ব্যাংকের কার্ডে',
          link: 'https://www.daraz.com.bd/catalog/?q=75+inch+smart+tv', features: 'Mini LED, 120Hz, Dolby Vision, Dolby Atmos', specs: 'রেজুলেশন: 4K Mini LED\nসাউন্ড: ৬০ ওয়াট Dolby Atmos\nবসার দূরত্ব: ৮–১২ ফুট', image: '/demo/products/tv-x9.jpg' },
      ];
      prodBox.insertAdjacentHTML('beforeend', demo.map(prodRow).join(''));
      if (!$('#of-title', el).value) $('#of-title', el).value = 'শীতের অফার';
      toast('✔ ৩টা ডেমো পণ্য যোগ হলো — দাম নমুনা; “সব সেভ করুন” চাপুন');
    };
    prodBox.addEventListener('click', async (e) => {
      const r = e.target.closest('.prod-row');
      if (e.target.matches('[data-prm]')) {
        const used = $$('.slide-row .sl-p', el).some((x) => x.value === r.dataset.id && !x.classList.contains('hidden'));
        if (!used || (await confirmBox('এই পণ্যটা কোনো স্লাইডে আছে — তবুও মুছবেন? সেই স্লাইড টিভিতে আর দেখাবে না।', 'মুছুন'))) r.remove();
      } else if (e.target.matches('[data-pvrm]')) { r.dataset.video = ''; e.target.classList.add('hidden'); $('.media-thumb', r).innerHTML = prodThumb({ image: r.dataset.image }); }
    });
    prodBox.addEventListener('change', guard(async (e) => {
      if (!e.target.matches('[data-pimg], [data-pvid]')) return;
      const r = e.target.closest('.prod-row'), f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      toast(`আপলোড হচ্ছে: ${f.name}`, 600000);
      const d = await uploadMedia(f, `আপলোড হচ্ছে: ${f.name}`);
      if (d.type === 'video') { r.dataset.video = d.url; $('[data-pvrm]', r).classList.remove('hidden'); } else r.dataset.image = d.url;
      $('.media-thumb', r).innerHTML = prodThumb({ image: r.dataset.image, video: r.dataset.video });
      toast('✔ আপলোড শেষ — সেভ করতে ভুলবেন না');
    }));

    const getters = {};
    const plBox = $('#pls', el);
    const addPlaylist = (pl) => {
      const card = document.createElement('div');
      card.className = 'card pl-card';
      card.dataset.id = pl.id;
      card.innerHTML = `<div class="row"><label>প্লেলিস্টের নাম<input class="pl-name" value="${esc(pl.name || '')}"></label>
        <label class="shrink"><span><input type="radio" name="sg-default" value="${esc(pl.id)}" style="width:auto" ${sg.defaultPlaylist === pl.id || (!sg.defaultPlaylist && pl === sg.playlists[0]) ? 'checked' : ''}> মূল প্লেলিস্ট</span></label>
        <button type="button" class="btn sm danger" data-pldel>প্লেলিস্ট মুছুন</button></div><div class="pl-media"></div>`;
      plBox.appendChild(card);
      getters[pl.id] = mediaEditor($('.pl-media', card), pl.items, { products: getProducts });
      $('[data-pldel]', card).onclick = () => { if (confirm('প্লেলিস্টটি মুছবেন?')) { card.remove(); delete getters[pl.id]; refreshRuleOptions(); } };
      $('.pl-name', card).oninput = refreshRuleOptions;
    };
    sg.playlists.forEach(addPlaylist);
    const plOptions = (sel) => $$('.pl-card', el).map((cd) => `<option value="${esc(cd.dataset.id)}" ${cd.dataset.id === sel ? 'selected' : ''}>${esc($('.pl-name', cd).value || 'নামহীন')}</option>`).join('');
    const ruleRow = (r = {}) => `<div class="rule-row">
      <select name="r_pl">${plOptions(r.playlist)}</select>
      <input name="r_target" value="${esc(r.target || '')}" placeholder="কোন স্ক্রিনে (খালি = সব)">
      <span class="days">${DAYS.map((d, i) => `<label><input type="checkbox" value="${i}" ${(r.days || []).includes(i) ? 'checked' : ''}>${d}</label>`).join('')}</span>
      <input name="r_from" type="time" value="${esc(r.from || '')}"> – <input name="r_to" type="time" value="${esc(r.to || '')}">
      <button type="button" class="btn sm danger" data-rrm>✕</button></div>`;
    const rulesBox = $('#rules', el);
    rulesBox.innerHTML = sg.rules.map(ruleRow).join('');
    function refreshRuleOptions() {
      $$('.rule-row [name=r_pl]', el).forEach((s2) => { const v = s2.value; s2.innerHTML = plOptions(v); });
      // the screens / groups table: keep each choice and its first "— … —" option
      $$('#screens select[data-k=playlist]', el).forEach((s2) => { const v = s2.value, first = s2.options[0] ? s2.options[0].outerHTML : ''; s2.innerHTML = first + plOptions(v); });
      const side = $('#sg-side', el);
      if (side) { const v = side.dataset.init != null ? side.dataset.init : side.value; delete side.dataset.init; side.innerHTML = '<option value="">— নেই (বড় অংশ পুরো চওড়া) —</option>' + plOptions(v); }
      const third = $('#sg-third', el);
      if (third) { const v = third.dataset.init != null ? third.dataset.init : third.value; delete third.dataset.init; third.innerHTML = '<option value="">— নেই —</option>' + plOptions(v); }
    }
    $('#sg-third', el).dataset.init = sg.thirdPlaylist || '';
    // watermark logo: uploaded here, kept until "Save all"
    $('#wm-file', el).onchange = guard(async (e) => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      const d = await uploadMedia(f, 'লোগো আপলোড হচ্ছে'); const bx = $('#wm-imgbox', el);
      bx.dataset.img = d.url; bx.querySelector('img, span.muted').outerHTML = `<img src="${esc(d.url)}" alt="">`; toast('✔ লোগো যোগ হলো — “সব সেভ করুন” চাপুন');
    });
    $('#wm-imgrm', el).onclick = () => { const bx = $('#wm-imgbox', el); bx.dataset.img = ''; const x = bx.querySelector('img'); if (x) x.outerHTML = '<span class="muted">লোগো নেই</span>'; };
    // "Show now": the running message, the targets, send and stop
    const nowState = async () => {
      const r = await api('/signage/alert').catch(() => ({}));
      const a = r.alert, box2 = $('#now-state', el);
      if (!box2) return;
      box2.innerHTML = a ? `<div class="now-on">🔴 <b>এখন চলছে:</b> “${esc(a.text.slice(0, 80))}” — ${esc(a.target || 'সব স্ক্রিন')} · আর ${Math.max(1, Math.round((a.until - Date.now()) / 60000))} মিনিট</div>` : '';
    };
    nowState();
    api('/dashboard').then((d) => {
      const sel = $('#now-target', el); if (!sel) return;
      const groups = [...new Set(d.rooms.map((r) => r.floor).filter(Boolean))];
      sel.insertAdjacentHTML('beforeend', groups.map((g) => `<option value="${esc(g)}">গ্রুপ: ${esc(g)}</option>`).join('') + d.rooms.map((r) => `<option value="${esc(r.number)}">স্ক্রিন ${esc(r.number)}${r.floor ? ' · ' + esc(r.floor) : ''}</option>`).join(''));
    }).catch(() => {});
    $('#now-go', el).onclick = guard(async () => {
      const text = $('#now-text', el).value.trim();
      if (!text) { toast('বার্তা লিখুন'); return; }
      await api('/signage/alert', { method: 'POST', body: { text, target: $('#now-target', el).value, minutes: Number($('#now-min', el).value), bg: $('#now-bg', el).value, color: $('#now-color', el).value } });
      toast('📢 পাঠানো হয়েছে — কয়েক সেকেন্ডে স্ক্রিনে দেখাবে'); nowState();
    });
    $('#now-stop', el).onclick = guard(async () => { await api('/signage/alert', { method: 'DELETE' }); toast('⏹ বন্ধ হয়েছে'); nowState(); });
    const customInit = String(sg.layout || '').indexOf('custom:') === 0 ? String(sg.layout).slice(7) : '';
    const clEd = layoutEditor($('#cl-box', el), sg.layouts || [], {
      playlists: () => $$('.pl-card', el).map((cd) => [cd.dataset.id, $('.pl-name', cd).value || 'নামহীন']),
      // screens first, then groups: [key, label]
      screens: () => scrList.map((n) => [n, 'স্ক্রিন', n]).concat(grpList.map((g) => [g, 'গ্রুপ', g])),
      counters: () => qCounters,
      // does this playlist hold a video? ('auto' = the main one)
      hasVideo: (id) => { const pid = id === 'auto' || !id ? ((($('[name=sg-default]:checked', el) || {}).value) || '') : id; const cd = $$('.pl-card', el).filter((x) => x.dataset.id === pid)[0]; return !!(cd && $('.media-row[data-type=video]', cd)); },
      onChange: () => refreshLayoutOptions()
    });
    let scrList = [], grpList = [], qCounters = [];
    api('/queue').then((r) => { qCounters = (r.queue && r.queue.counters) || []; }).catch(() => {});
    // the account's custom-layout choice, and the layout column of the screens table, list the custom layouts
    function refreshLayoutOptions() {
      const cs = $('#sg-custom', el);
      if (cs) { const v = cs.dataset.init != null ? cs.dataset.init : cs.value; delete cs.dataset.init; cs.innerHTML = clEd.list().map(([id, n]) => `<option value="${esc(id)}" ${id === v ? 'selected' : ''}>${esc(n)}</option>`).join('') || '<option value="">— আগে নিচে একটা বানান —</option>'; }
      $$('#screens select[data-k=layout]', el).forEach((s2) => { const v = s2.value; s2.innerHTML = layoutOpts().map(([k, t]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${t}</option>`).join(''); });
    }
    $('#sg-custom', el).dataset.init = customInit;
    refreshLayoutOptions();
    $('#sg-custom', el).onchange = () => { const r = $('[name=sg-layout][value=custom]', el); if (r) r.checked = true; };
    $('#sg-side', el).dataset.init = sg.sidePlaylist || '';
    refreshRuleOptions();
    $$('[name=sg-layout]', el).forEach((r) => { r.onchange = () => {
      const v = $('[name=sg-layout]:checked', el).value;
      $('#sg-split', el).classList.toggle('hidden', v !== 'split' && v !== 'portrait');
      $$('.sg-port-only', el).forEach((x) => x.classList.toggle('hidden', v !== 'portrait'));
    }; });
    rulesBox.addEventListener('click', (e) => { if (e.target.matches('[data-rrm]')) e.target.closest('.rule-row').remove(); });
    $('#rule-add', el).onclick = () => rulesBox.insertAdjacentHTML('beforeend', ruleRow());
    $('#pl-add', el).onclick = () => { addPlaylist({ id: 'p' + Date.now().toString(36), name: 'নতুন প্লেলিস্ট', items: [] }); refreshRuleOptions(); };
    $('#sg-save', el).onclick = guard(async () => {
      const products = getProducts();
      for (const p of products) if (!p.model) throw new Error('প্রতিটা পণ্যের মডেলের নাম দিন');
      const playlists = $$('.pl-card', el).map((cd) => ({ id: cd.dataset.id, name: $('.pl-name', cd).value.trim() || 'নামহীন', items: getters[cd.dataset.id]() }));
      const rules = $$('.rule-row', el).map((row) => ({
        playlist: $('[name=r_pl]', row).value, target: $('[name=r_target]', row).value.trim(),
        days: $$('.days input:checked', row).map((x) => Number(x.value)), from: $('[name=r_from]', row).value, to: $('[name=r_to]', row).value
      })).filter((x) => x.playlist);
      for (const x of rules) if (!!x.from !== !!x.to) throw new Error('সময়সূচিতে শুরু আর শেষ দুটো সময়ই দিন (অথবা দুটোই খালি)');
      const def = ($('[name=sg-default]:checked', el) || {}).value || (playlists[0] && playlists[0].id) || '';
      await api('/content', { method: 'PUT', body: { content: { signage: { playlists, rules, defaultPlaylist: def,
        clock: $('#sg-clock', el).checked, lang: $('#sg-lang', el).value,
        watermark: { on: $('#wm-on', el).checked, text: $('#wm-text', el).value.trim().slice(0, 60), image: $('#wm-imgbox', el).dataset.img || '', pos: $('#wm-pos', el).value, opacity: Number($('#wm-op', el).value) || 0.55, size: Math.max(16, Math.min(240, Number($('#wm-size', el).value) || 48)) }, sound: $('#sg-sound', el).checked, showNumber: $('#sg-num', el).checked, fit: $('#sg-fit', el).value,
        layout: (() => { const v = $('[name=sg-layout]:checked', el).value; if (v !== 'custom') return v; const c2 = $('#sg-custom', el).value; if (!c2) throw new Error('কাস্টম লেআউট বাছা হয়নি — আগে নিচে একটা লেআউট বানান'); return 'custom:' + c2; })(),
        layouts: clEd.get(), sidePlaylist: $('#sg-side', el).value, thirdPlaylist: $('#sg-third', el).value, sideFit: $('#sg-sidefit', el).value,
        title: $('#sg-title', el).value.trim(), showGroup: $('#sg-group', el).checked, header: $('#sg-header', el).checked,
        headColor: $('#sg-headc', el).value, noticeColor: $('#sg-notec', el).value, notice: $('#sg-notice', el).value.trim(), noticeMode: $('#sg-nmode', el).value, noticeSpeed: $('#sg-nspeed', el).value,
        products, offer: { title: $('#of-title', el).value.trim(), until: $('#of-until', el).value, note: $('#of-note', el).value.trim() },
        power: { enabled: $('#pw-on', el).checked, off: $('#pw-off-t', el).value, on: $('#pw-on-t', el).value },
        ...screenSettings() } } } });
      // and every screen reloads at once, so the change shows without pressing reload (offline ones get it when back)
      const rooms = ((await api('/dashboard').catch(() => ({ rooms: [] }))).rooms || []).map((r) => r.number);
      const r = rooms.length ? await api('/tv/command', { method: 'POST', body: { rooms, command: 'reload' } }).catch(() => null) : null;
      toast(r ? L(`✔ সেভ হয়েছে — ${r.delivered}টি স্ক্রিন রিলোড হচ্ছে${r.queued ? `, ${r.queued}টি অফলাইন (চালু হলে পাবে)` : ''}`, `✔ Saved — ${r.delivered} screen${r.delivered === 1 ? '' : 's'} reloading${r.queued ? `, ${r.queued} offline (they get it when back)` : ''}`) : L('✔ সেভ হয়েছে — স্ক্রিনে পাঠানো হচ্ছে', '✔ Saved — sending to the screens'), 5000);
      if (el.sgClean) el.sgClean();
    });
    // ---- screens & groups: own playlist / layout / fit / position / rotation, status, power, screenshot
    let scr = { screens: sg.screens || {}, groups: sg.groups || {} };
    const OPT = {
      layout: [['', '— আগের মতো —'], ['full', 'পুরো পর্দা'], ['split', 'বিভক্ত পর্দা'], ['portrait', 'খাড়া পর্দা']],  // + custom layouts: layoutOpts()
      fit: [['', '— আগের মতো —'], ['cover', 'স্বয়ংক্রিয়'], ['fill', 'পুরো ভরাট'], ['contain', 'পুরো ছবি'], ['stretch', 'টেনে মাপে বসান']],
      align: [['', '— মাঝে —'], ['center top', 'ওপরে'], ['center bottom', 'নিচে'], ['left center', 'বামে'], ['right center', 'ডানে']],
      rotate: [['', '— সোজা —'], ['90', '↻ ৯০° (খাড়া)'], ['270', '↺ ২৭০° (খাড়া)']]
    };
    const layoutOpts = () => OPT.layout.concat(clEd.list().map(([id, n]) => ['custom:' + id, 'কাস্টম: ' + esc(n)]));
    const sel = (name, opts, v) => `<select data-k="${name}">${opts.map(([k, t]) => `<option value="${esc(k)}" ${String(v || '') === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    const plSel = (v, emptyText) => `<select data-k="playlist"><option value="">${emptyText}</option>${plOptions(v)}</select>`;
    const cfgCells = (c, emptyPl) => `<td>${plSel(c.playlist, emptyPl)}</td><td>${sel('layout', layoutOpts(), c.layout)}</td><td>${sel('fit', OPT.fit, c.fit)}</td><td>${sel('align', OPT.align, c.align)}</td><td>${sel('rotate', OPT.rotate, c.rotate)}</td>`;
    const readCfg = (tr) => { const o = {}; $$('select[data-k]', tr).forEach((x) => { if (x.value) o[x.dataset.k] = x.value; }); return o; };
    function screenSettings() {
      const box = $('#screens', el);
      if (!$('tr[data-scr]', box)) return scr; // table not drawn yet: keep what was saved
      const screens = {}, groups = {};
      $$('tr[data-scr]', box).forEach((tr) => { const o = readCfg(tr); if (Object.keys(o).length) screens[tr.dataset.scr] = o; });
      $$('tr[data-grp]', box).forEach((tr) => { const o = readCfg(tr); if (Object.keys(o).length) groups[tr.dataset.grp] = o; });
      return { screens, groups };
    }
    const cmd = async (rooms, command, label) => {
      if (!rooms.length) return;
      const r = await api('/tv/command', { method: 'POST', body: { rooms, command } });
      toast(`${label}: ${r.delivered}টি স্ক্রিনে পাঠানো হলো${r.queued ? `, ${r.queued}টি অফলাইন (চালু হলে পাবে)` : ''}`);
    };
    // videos / pictures already stored on the screen (they then play without the internet)
    const cacheLine = (c) => {
      if (!c || !c.total) return '';
      const full = c.done >= c.total;
      return `<div class="scr-cache ${full ? 'ok' : 'wait'}" title="স্ক্রিনে জমা ${c.mb} MB · খালি জায়গা ${c.freeMb} MB">💾 <span>${full ? 'সব জমা' : 'জমা হচ্ছে'}</span> ${c.done}/${c.total}${!full && c.freeMb != null && c.freeMb < 200 ? ` <b>⚠ <span>জায়গা কম</span> · <span>খালি</span> ${c.freeMb} MB</b>` : ''}</div>`;
    };
    const stateCell = (r) => {
      if (r.tv === 'none') return '<span class="muted">যুক্ত হয়নি</span>';
      if (!r.screen) return `<span class="pill p-bad">অফলাইন${r.lastSeen ? ' · ' + ago(r.lastSeen) : ''}</span>`;
      return `<span class="pill p-ok">অনলাইন</span> ${r.screen.power === 'off' ? '<span class="pill p-bad">পর্দা বন্ধ</span>' : '<span class="pill p-ok">পর্দা চালু</span>'}
        ${r.screen.now ? `<div class="muted scr-now">▶ ${esc(r.screen.now)}</div>` : ''}${r.screen.usb && r.screen.usb.on ? `<div class="scr-usb">💾 <span>পেনড্রাইভ থেকে চলছে</span> <button type="button" class="btn sm" data-cmd="usbOff" title="পেনড্রাইভের কন্টেন্ট বন্ধ করে সার্ভারের কন্টেন্ট চালাবে">↩ <span>সার্ভারে</span></button></div>` : cacheLine(r.screen.cache)}${vidWarn(r.screen)}`;
    };
    async function drawScreens() {
      const box = $('#screens', el);
      if ($('tr[data-scr]', box)) scr = screenSettings(); // keep unsaved choices across a refresh
      const d = await api('/dashboard');
      const rooms = d.rooms;
      const groups = [...new Set(rooms.map((r) => r.floor).filter(Boolean))];
      const hadNone = !scrList.length;
      scrList = rooms.map((r) => String(r.number)); grpList = groups;
      const uf = $('#usb-for', el);
      if (uf) {
        const v = uf.value;
        uf.innerHTML = '<option value="">সব স্ক্রিন (পুরো অ্যাকাউন্ট)</option>'
          + rooms.map((r) => `<option value="screen=${encodeURIComponent(r.number)}">স্ক্রিন ${esc(r.number)}${r.floor ? ' · ' + esc(r.floor) : ''}</option>`).join('')
          + groups.map((g) => `<option value="group=${encodeURIComponent(g)}">গ্রুপ: ${esc(g)}</option>`).join('');
        uf.value = v; if (uf.value !== v) uf.value = '';
        uf.onchange = () => { $('#usb-dl', el).href = '/api/signage/usb-export' + (uf.value ? '?' + uf.value : ''); };
        uf.onchange();
      }
      if (hadNone && scrList.length) clEd.redraw();
      const online = rooms.filter((r) => r.screen).length, off = rooms.filter((r) => r.screen && r.screen.power === 'off').length;
      box.innerHTML = `<h3>স্ক্রিন (${rooms.length}টি · অনলাইন ${online}${off ? ` · পর্দা বন্ধ ${off}` : ''})</h3>
        <div class="toolbar"><b>সব স্ক্রিন:</b><button type="button" class="btn sm" data-all="screenOn">${PWR} পর্দা চালু</button><button type="button" class="btn sm danger" data-all="screenOff">${PWR} পর্দা বন্ধ</button><button type="button" class="btn sm" data-all="identify" title="প্রতিটা স্ক্রিনে ১৫ সেকেন্ড বড় করে তার নম্বর দেখাবে">🔢 স্ক্রিন নম্বর দেখান</button><button type="button" class="btn sm" data-all="reload">🔄 রিলোড</button></div>
        ${groups.length ? `<h4>গ্রুপ / শাখা — গ্রুপের সব স্ক্রিনে একসাথে</h4><div class="table-wrap"><table class="scr-t"><tr><th>গ্রুপ</th><th>স্ক্রিন</th><th>প্লেলিস্ট</th><th>লেআউট</th><th>ছবি বসানো</th><th>অবস্থান</th><th>ঘোরানো</th><th></th></tr>
          ${groups.map((g) => `<tr data-grp="${esc(g)}"><td><b>${esc(g)}</b></td><td>${rooms.filter((r) => r.floor === g).length}</td>${cfgCells(scr.groups[g] || {}, '— মূল প্লেলিস্ট —')}
            <td class="nowrap"><button type="button" class="btn sm" data-gcmd="screenOn" title="পর্দা চালু">${PWR} চালু</button> <button type="button" class="btn sm danger" data-gcmd="screenOff" title="পর্দা বন্ধ">${PWR} বন্ধ</button> <button type="button" class="btn sm" data-gcmd="reload" title="এই গ্রুপের সব স্ক্রিন রিলোড">🔄 রিলোড</button></td></tr>`).join('')}</table></div>` : ''}
        <h4>প্রতিটি স্ক্রিন — এখানে বাছাই করলে গ্রুপের সেটিংয়ের চেয়ে এটা আগে মানবে</h4>
        <div class="table-wrap"><table class="scr-t"><tr><th>স্ক্রিন</th><th>গ্রুপ</th><th>অবস্থা</th><th>প্লেলিস্ট</th><th>লেআউট</th><th>ছবি বসানো</th><th>অবস্থান</th><th>ঘোরানো</th><th></th></tr>
        ${rooms.map((r) => `<tr data-scr="${esc(r.number)}"><td><b>${esc(r.number)}</b></td><td>${esc(r.floor || '—')}</td><td class="scr-st">${stateCell(r)}</td>${cfgCells(scr.screens[r.number] || {}, '— গ্রুপ / মূল —')}
          <td class="nowrap"><button type="button" class="btn sm" data-cmd="screenOn" title="পর্দা চালু">${PWR}</button> <button type="button" class="btn sm danger" data-cmd="screenOff" title="পর্দা বন্ধ">${PWR}</button>
            <button type="button" class="btn sm" data-cmd="identify" title="এই স্ক্রিনে ১৫ সেকেন্ড বড় করে নম্বর দেখাবে">🔢</button> <button type="button" class="btn sm" data-cmd="reload" title="শুধু এই স্ক্রিন রিলোড">🔄</button> <button type="button" class="btn sm" data-shot title="স্ক্রিনশট">📷</button> <button type="button" class="btn sm" data-sedit="${esc(r.number)}" data-sg="${esc(r.floor || '')}">গ্রুপ</button>
            <button type="button" class="btn sm danger" data-sdel="${esc(r.number)}">✕</button></td></tr>`).join('')}</table></div>
        <div class="row" style="margin-top:10px"><label>নতুন স্ক্রিন নম্বর<input id="sn" placeholder="যেমন 7"></label><label>গ্রুপ / শাখা<input id="sgp" placeholder="যেমন গুলশান / কাউন্টার"></label><button type="button" class="btn" id="sadd">যোগ</button></div>
        <p class="muted">প্লেলিস্ট, লেআউট ইত্যাদি বদলে ওপরের “সব সেভ করুন” চাপুন। কোনো স্ক্রিনে কিছু না বাছলে তার গ্রুপের সেটিং, তাও না থাকলে পুরো অ্যাকাউন্টের সেটিং মানবে। ঘোরানো শুধু “পুরো পর্দা” লেআউটে। টিভি বসানোর সময় টিভি-অ্যাডমিনে (রিমোটে ↑ ↑ ↓ ↓ ← → OK) এই অ্যাকাউন্টের টিভি কোড আর স্ক্রিন নম্বর দিন।</p>`;
      return true;
    }
    const scrBox = $('#screens', el);
    scrBox.addEventListener('click', guard(async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const tr = b.closest('tr');
      const d = await api('/dashboard');
      if (b.dataset.all) await cmd(d.rooms.map((r) => r.number), b.dataset.all, b.textContent.trim());
      else if (b.dataset.gcmd) await cmd(d.rooms.filter((r) => r.floor === tr.dataset.grp).map((r) => r.number), b.dataset.gcmd, `${tr.dataset.grp}: ${b.textContent.trim()}`);
      else if (b.dataset.cmd) await cmd([tr.dataset.scr], b.dataset.cmd, `স্ক্রিন ${tr.dataset.scr}`);
      else if (b.hasAttribute('data-shot')) {
        const room = tr.dataset.scr, before = (d.rooms.find((r) => r.number === room) || {}).shotAt || 0;
        await cmd([room], 'screenshot', 'স্ক্রিনশট চাওয়া হলো');
        for (let i = 0; i < 12; i++) {
          await new Promise((r) => setTimeout(r, 1000));
          const x = (await api('/dashboard')).rooms.find((r) => r.number === room);
          if (x && x.shotAt && x.shotAt > before) { await dialog(`স্ক্রিন ${room} — এখন যা দেখাচ্ছে`, `<img src="/api/signage/shot/${encodeURIComponent(room)}?t=${x.shotAt}" style="width:100%;border-radius:8px" alt="">`, 'ঠিক আছে'); return; }
        }
        toast('স্ক্রিনশট আসেনি — টিভি অফলাইন, নাকি Atithi Signage ১.১-এর আগের ভার্সন?');
      } else if (b.dataset.sedit) {
        const g = prompt(`স্ক্রিন ${b.dataset.sedit}-এর গ্রুপ / শাখা:`, b.dataset.sg);
        if (g !== null) { await api('/rooms', { method: 'POST', body: { number: b.dataset.sedit, floor: g.trim() } }); await drawScreens(); }
      } else if (b.dataset.sdel) {
        if (!(await confirmBox(`স্ক্রিন ${b.dataset.sdel} মুছবেন?`, 'মুছুন'))) return;
        await api('/rooms/' + encodeURIComponent(b.dataset.sdel), { method: 'DELETE' }); await drawScreens();
      } else if (b.id === 'sadd') {
        await api('/rooms', { method: 'POST', body: { number: $('#sn', scrBox).value.trim(), floor: $('#sgp', scrBox).value.trim() } }); await drawScreens();
      }
    }));
    await drawScreens();
    // status refresh every 15 s while this page is open (only the status cells, so choices are not disturbed)
    let shown = false;
    const stTimer = setInterval(async () => {
      if (document.body.contains(scrBox)) shown = true;
      else if (shown) return clearInterval(stTimer); // the page was left
      else return;
      try {
        const d = await api('/dashboard');
        d.rooms.forEach((r) => { const c = $(`tr[data-scr="${CSS.escape(r.number)}"] .scr-st`, scrBox); if (c) c.innerHTML = stateCell(r); });
      } catch (e) { /* offline: try again */ }
    }, 15000);

    // ---- reports: playback (proof of play) and the upload / change log, as Excel
    const rep = $('#sg-reports', el);
    const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
    const weekAgo = new Date(Date.now() + 6 * 3600000 - 6 * 86400000).toISOString().slice(0, 10);
    rep.innerHTML = `<h3>রিপোর্ট</h3><div class="row"><label>থেকে<input type="date" id="rp-from" value="${weekAgo}"></label><label>পর্যন্ত<input type="date" id="rp-to" value="${today}"></label>
      <button type="button" class="btn" id="rp-show">দেখুন</button><button type="button" class="btn" id="rp-plays">⬇ প্লে-ব্যাক রিপোর্ট (Excel)</button><button type="button" class="btn" id="rp-log">⬇ কনটেন্ট আপলোড লগ (Excel)</button></div>
      <div id="rp-out" class="muted">প্লে-ব্যাক রিপোর্ট: কোন কনটেন্ট কোন স্ক্রিনে কতবার, কত মিনিট চলেছে। আপলোড লগ: কে কখন কোন ফাইল আপলোড করেছেন আর কোন প্লেলিস্ট কোন স্ক্রিন/গ্রুপে পাঠিয়েছেন।</div>`;
    const q = () => `from=${$('#rp-from', rep).value}&to=${$('#rp-to', rep).value}`;
    $('#rp-plays', rep).onclick = () => { location.href = '/api/signage/plays.xlsx?' + q(); };
    $('#rp-log', rep).onclick = () => { location.href = '/api/signage/log.xlsx?' + q(); };
    $('#rp-show', rep).onclick = guard(async () => {
      const r = await api('/signage/plays?' + q());
      const TY = { video: 'ভিডিও', image: 'ছবি', slide: 'পণ্য-স্লাইড', text: 'লেখা', web: 'ওয়েব পেজ', pdf: 'PDF' };
      $('#rp-out', rep).innerHTML = r.byContent.length ? `<div class="table-wrap"><table><tr><th>কনটেন্ট</th><th>ধরন</th><th>কতবার</th><th>মোট মিনিট</th><th>স্ক্রিন</th></tr>
        ${r.byContent.map((c) => `<tr><td>${esc(c.name)}</td><td>${TY[c.type] || esc(c.type)}</td><td>${c.plays}</td><td>${Math.round(c.sec / 6) / 10}</td><td>${c.screens}</td></tr>`).join('')}</table></div>`
        : 'এই সময়ে কোনো প্লে-ব্যাক তথ্য নেই।';
    });
    signageTabs(el);
  }

  /** The signage page in five tabs: playlists, layout, schedule, screens, more. The sections keep their own code. */
  function signageTabs(el) {
    const card = (sel) => { const x = $(sel, el); return x ? x.closest('.card') || x : null; };
    const parts = {
      pl: [$('#pls', el)],
      layout: [card('.sg-layouts'), $('#cl-card', el)],
      sched: [card('#rules'), card('#pw-on')],
      scr: [$('#screens', el)],
      more: [$('.now-card', el), $('.wm-card', el), $('.sg-extra', el), card('#sg-clock'), $('.usb-card', el), $('#sg-reports', el)]
    };
    const TABS = [['pl', '🎞️', L('প্লেলিস্ট', 'Playlists'), L('কী দেখাবে', 'what to show')], ['layout', '🗂️', L('লেআউট', 'Layout'), L('কীভাবে দেখাবে', 'how it looks')],
      ['sched', '📅', L('সময়সূচি', 'Schedule'), L('কখন দেখাবে', 'when')], ['scr', '🖥️', L('স্ক্রিন', 'Screens'), L('কোন স্ক্রিনে', 'where')], ['more', '⚙️', L('আরও', 'More'), L('ওয়াটারমার্ক, পেনড্রাইভ…', 'watermark, USB…')]];
    const saveBar = $('#sg-save', el).closest('.toolbar');
    const plAdd = $('#pl-add', el);
    const intro = $('h2 + p.muted', el);
    if (intro) intro.remove();
    const tabs = document.createElement('div');
    tabs.className = 'sg-tabs'; tabs.setAttribute('data-notr', '');
    tabs.innerHTML = TABS.map(([k, ic, t, s]) => `<button type="button" data-tab="${k}"><span class="st-ic">${ic}</span><span><b>${t}</b><small>${s}</small></span></button>`).join('');
    const h2 = $('h2', el);
    h2.after(tabs);
    const panes = {};
    let prev = tabs;
    TABS.forEach(([k]) => {
      const p = document.createElement('div'); p.className = 'sg-pane'; p.dataset.pane = k; panes[k] = p;
      prev.after(p); prev = p;
    });
    // playlists: a list on the left, the chosen playlist on the right
    panes.pl.innerHTML = `<div class="sg-guide card hidden" data-notr></div><div class="pl-wrap"><div class="pl-side card"><h3>${L('প্লেলিস্ট', 'Playlists')}</h3><div class="pl-list" data-notr></div></div><div class="pl-main"></div></div>`;
    const plMain = $('.pl-main', panes.pl), plList = $('.pl-list', panes.pl);
    plMain.appendChild(parts.pl[0]);
    $('.pl-side', panes.pl).appendChild(plAdd);
    plAdd.classList.add('sm');
    Object.keys(parts).forEach((k) => { if (k !== 'pl') parts[k].forEach((x) => { if (x) panes[k].appendChild(x); }); });
    // the save bar stays at the bottom of the window
    saveBar.classList.add('sg-savebar');
    el.appendChild(saveBar);
    saveBar.insertAdjacentHTML('afterbegin', `<span class="sb-state" data-notr></span>`);
    const sbHint = $('span.muted', saveBar); if (sbHint) sbHint.classList.add('sb-hint');
    let sel = '';
    const cards = () => $$('.pl-card', el);
    const thumbOf = (cd) => { const r = $('.media-row[data-type=image], .media-row[data-type=video]', cd); return r ? r.dataset.url : ''; };
    function drawList() {
      const cs = cards();
      if (!cs.some((c2) => c2.dataset.id === sel)) sel = cs[0] ? cs[0].dataset.id : '';
      cs.forEach((c2) => {
        c2.classList.toggle('hidden', c2.dataset.id !== sel);
        // an empty playlist says what to do
        const none = !$('.media-row', c2), hint = $('.pl-empty', c2);
        if (none && !hint) { const ad = $('.media-adds', c2); if (ad) ad.insertAdjacentHTML('beforebegin', `<div class="pl-empty" data-notr>📥 ${L('এই প্লেলিস্ট এখনো খালি। ওপরের “+ ছবি” বা “+ ভিডিও” চাপুন, অথবা কম্পিউটার থেকে ফাইল এখানে টেনে আনুন।', 'This playlist is empty. Press “+ Picture” or “+ Video” above, or drag files here from your computer.')}</div>`); }
        else if (!none && hint) hint.remove();
      });
      plList.innerHTML = cs.map((c2) => {
        const n = $$('.media-row', c2).length, t = thumbOf(c2), def = ($('[name=sg-default]', c2) || {}).checked;
        const isV = t && ($('.media-row[data-type=video]', c2) || {}).dataset && !$('.media-row[data-type=image]', c2);
        return `<button type="button" class="pl-item ${c2.dataset.id === sel ? 'on' : ''}" data-pl="${esc(c2.dataset.id)}">
          <span class="pl-th">${t ? (isV ? `<video src="${esc(t)}#t=1" muted preload="metadata"></video>` : `<img src="${esc(t)}" alt="">`) : '🎞️'}</span>
          <span class="pl-tx"><b>${esc(($('.pl-name', c2) || {}).value || L('নামহীন', 'Untitled'))}</b><small>${n} ${L('টা আইটেম', n === 1 ? 'item' : 'items')}${def ? ` · ⭐ ${L('মূল', 'main')}` : ''}</small></span></button>`;
      }).join('');
      // nothing in any playlist yet: three steps to start
      const empty = cs.every((c2) => !$('.media-row', c2));
      const g = $('.sg-guide', panes.pl);
      g.classList.toggle('hidden', !empty);
      if (empty) g.innerHTML = `<h3>👋 ${L('তিন ধাপে শুরু করুন', 'Start in three steps')}</h3><div class="gd-steps">
        <button type="button" class="gd-step" data-gd="add"><b>1</b><span>${L('ছবি বা ভিডিও দিন', 'Add pictures or videos')}<small>${L('নিচের “+ ছবি” বা “+ ভিডিও”, অথবা ফাইল টেনে আনুন', 'use “+ Picture” / “+ Video” below, or drag files in')}</small></span></button>
        <button type="button" class="gd-step" data-gd="layout"><b>2</b><span>${L('লেআউট বাছুন', 'Choose a layout')}<small>${L('পুরো পর্দা, ভাগ করা, বা নিজের নকশা', 'full screen, split, or your own design')}</small></span></button>
        <button type="button" class="gd-step" data-gd="save"><b>3</b><span>${L('সেভ করে স্ক্রিনে পাঠান', 'Save and send to screens')}<small>${L('নিচের বোতাম — কয়েক সেকেন্ডে স্ক্রিনে দেখাবে', 'the button at the bottom — screens show it in seconds')}</small></span></button></div>`;
    }
    plList.addEventListener('click', (e) => { const b = e.target.closest('[data-pl]'); if (b) { sel = b.dataset.pl; drawList(); } });
    plAdd.addEventListener('click', () => setTimeout(() => { const cs = cards(); if (cs.length) sel = cs[cs.length - 1].dataset.id; drawList(); const n = $('.pl-card:not(.hidden) .pl-name', el); if (n) { n.focus(); n.select(); } }, 0));
    $('.sg-guide', panes.pl).addEventListener('click', (e) => {
      const b = e.target.closest('[data-gd]'); if (!b) return;
      if (b.dataset.gd === 'add') { const i = $('.pl-card:not(.hidden) input[data-media][accept^=image]', el); if (i) i.click(); }
      else if (b.dataset.gd === 'layout') show('layout');
      else $('#sg-save', el).focus();
    });
    let t0 = 0;
    new MutationObserver(() => { clearTimeout(t0); t0 = setTimeout(drawList, 150); }).observe($('#pls', el), { childList: true, subtree: true });
    el.addEventListener('input', (e) => { if (e.target.matches('.pl-name')) { clearTimeout(t0); t0 = setTimeout(drawList, 200); } });
    el.addEventListener('change', (e) => { if (e.target.matches('[name=sg-default]')) drawList(); });
    drawList();
    // tabs
    function show(k) {
      if (!panes[k]) k = 'pl';
      Object.keys(panes).forEach((x) => panes[x].classList.toggle('hidden', x !== k));
      $$('[data-tab]', tabs).forEach((b) => b.classList.toggle('on', b.dataset.tab === k));
      try { sessionStorage.setItem('sgTab', k); } catch (e) { /* ignore */ }
    }
    tabs.addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { show(b.dataset.tab); window.scrollTo({ top: 0 }); } });
    let first = 'pl';
    try { first = sessionStorage.getItem('sgTab') || 'pl'; } catch (e) { /* ignore */ }
    show(first);
    // unsaved changes: shown in the save bar; leaving the page asks first
    let dirty = false;
    const state = $('.sb-state', saveBar);
    const mark = (on) => { dirty = on; saveBar.classList.toggle('dirty', on); state.textContent = on ? `● ${L('কিছু বদল এখনো সেভ হয়নি', 'Unsaved changes')}` : `✓ ${L('সব সেভ করা', 'All saved')}`; window.sgDirty = on; };
    el.sgClean = () => mark(false);
    const skip = (t) => t.closest('.now-card, #screens .scr-st, #sg-reports, .usb-card');
    el.addEventListener('input', (e) => { if (!skip(e.target)) mark(true); });
    el.addEventListener('change', (e) => { if (!skip(e.target) && !e.target.matches('[data-media], [data-pdf]')) mark(true); });
    new MutationObserver((ms) => { if (ms.some((m) => [...m.addedNodes, ...m.removedNodes].some((n) => n.nodeType === 1 && (n.classList.contains('media-row') || n.classList.contains('pl-card') || n.classList.contains('rule-row') || n.classList.contains('prod-row'))))) mark(true); })
      .observe(el, { childList: true, subtree: true });
    mark(false);
  }

  async function pageShowroom(el) {
    const [{ content: c }, { rooms }] = await Promise.all([api('/content'), api('/rooms')]);
    const sr = Object.assign({ playlist: [], idleMinutes: 3, sound: true, fit: 'cover', ticker: '', screens: {} }, c.showroom || {});
    el.innerHTML = `<h2>শোরুম ডেমো</h2>
      <p class="muted">শোরুমের টিভিতে ডেমো ভিডিও চলবে, পাশে মডেল, দাম আর অফার দেখাবে। ক্রেতা রিমোট চাপলে টিভির নিজের ফিচার (হোম, YouTube, লাইভ টিভি) ঘুরে দেখতে পারবেন; কিছুক্ষণ কেউ না চাপলে টিভি নিজে ডেমোতে ফিরে আসবে।</p>
      <div class="card"><h3>ডেমো ভিডিও ও ছবি</h3><div id="sr-media"></div></div>
      <div class="card"><h3>সেটিংস</h3><div class="grid2">
        <label>কত মিনিট রিমোট না চাপলে ডেমোতে ফিরবে<input type="number" id="sr-idle" min="1" max="60" value="${esc(sr.idleMinutes)}"></label>
        <label>চলমান অফারের লেখা (খালি = বন্ধ)<input id="sr-ticker" value="${esc(sr.ticker || '')}" placeholder="যেমন: ঈদ অফার — সব স্মার্ট টিভিতে ১৫% ছাড়, ০% কিস্তি"></label>
        <label>ছবি/ভিডিও বসানো<select id="sr-fit"><option value="cover" ${sr.fit !== 'contain' ? 'selected' : ''}>পুরো স্ক্রিন ভরাট</option><option value="contain" ${sr.fit === 'contain' ? 'selected' : ''}>পুরো ছবি দেখান</option></select></label>
      </div><label><span><input type="checkbox" id="sr-sound" style="width:auto" ${sr.sound !== false ? 'checked' : ''}> ডেমো ভিডিওর শব্দ চালু</span></label></div>
      <div class="card"><h3>প্রতিটি টিভির মডেল ও দাম</h3>
        <div class="table-wrap"><table class="sr-table"><tr><th>স্ক্রিন</th><th>মডেল</th><th>সাইজ</th><th>দাম (৳)</th><th>অফার দাম (৳)</th><th>কিস্তি</th><th>বিশেষ অফার</th><th>ফিচার (কমা দিয়ে)</th></tr>
        ${rooms.map((r) => { const m = sr.screens[r.number] || {}; return `<tr data-screen="${esc(r.number)}"><td><b>${esc(r.number)}</b></td>
          <td><input name="model" value="${esc(m.model || '')}" placeholder="55&quot; 4K Android TV"></td>
          <td><input name="size" value="${esc(m.size || '')}" placeholder="55 ইঞ্চি"></td>
          <td><input name="price" type="number" min="0" value="${esc(m.price || '')}"></td>
          <td><input name="offerPrice" type="number" min="0" value="${esc(m.offerPrice || '')}"></td>
          <td><input name="emi" value="${esc(m.emi || '')}" placeholder="মাসে ৳৪,৯৯৯ × ১২"></td>
          <td><input name="offer" value="${esc(m.offer || '')}" placeholder="ফ্রি ওয়াল মাউন্ট"></td>
          <td><input name="features" value="${esc(m.features || '')}" placeholder="4K, Dolby Vision, Google TV"></td></tr>`; }).join('')}</table></div>
        <p class="muted">স্ক্রিন যোগ বা মুছতে নিচের “স্ক্রিন” অংশ ব্যবহার করুন, তারপর পাতাটা আবার খুলুন।</p></div>
      <div class="toolbar"><button class="btn primary" id="sr-save">সব সেভ করুন</button><span class="muted">সেভ করলে কয়েক সেকেন্ডে সব টিভিতে পৌঁছে যায়।</span></div>
      <div class="card" id="screens"></div>`;
    const getItems = mediaEditor($('#sr-media', el), sr.playlist);
    $('#sr-save', el).onclick = guard(async () => {
      const screens = {};
      $$('.sr-table tr[data-screen]', el).forEach((tr) => {
        const g = (n) => $(`[name=${n}]`, tr).value.trim();
        const m = { model: g('model'), size: g('size'), price: Number(g('price')) || 0, offerPrice: Number(g('offerPrice')) || 0, emi: g('emi'), offer: g('offer'), features: g('features') };
        if (m.model || m.price || m.offerPrice || m.offer) screens[tr.dataset.screen] = m;
      });
      await api('/content', { method: 'PUT', body: { content: { showroom: { playlist: getItems(), idleMinutes: Math.min(60, Math.max(1, Number($('#sr-idle', el).value) || 3)),
        ticker: $('#sr-ticker', el).value.trim(), fit: $('#sr-fit', el).value, sound: $('#sr-sound', el).checked, screens } } } });
      toast('✔ সেভ হয়েছে — টিভিতে পাঠানো হচ্ছে');
    });
    screensCard($('#screens', el), 'শাখা / সারি');
  }

  const KEYN = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Enter: 'OK' };
  async function pageTv(el) {
    const [{ settings: s, apk, apks = {}, hotelCode, canUploadApk }, d] = await Promise.all([api('/tv/settings'), api('/dashboard')]);
    const apkLine = (a) => (a ? `ভার্সন ${esc(a.versionName)} (code ${a.versionCode}) · ${(a.size / 1048576).toFixed(1)} MB · ${dt(a.uploadedAt)}` : 'এখনো আপলোড হয়নি');
    const H = isHotel(), SCR = H ? L('টিভি', 'TV') : L('স্ক্রিন', 'screen'), NUM = H ? L('রুম নম্বর', 'room number') : L('স্ক্রিন নম্বর', 'screen number');
    const app = H ? apks.atithi || apk : apks.signage;
    const appName = H ? 'Atithi TV' : 'Atithi Signage', appFile = H ? '/apk/hotel-launcher.apk' : '/apk/atithi-signage.apk';
    const combo = (s.combo || []).map((k) => KEYN[k] || k).join(' ');
    const st = (r) => (r.tv === 'online' ? (r.screen && r.screen.power === 'off' ? 'dark' : 'online') : r.tv === 'offline' ? 'offline' : 'none');
    const STL = { online: L('চলছে', 'Running'), dark: L('পর্দা বন্ধ', 'Screen off'), offline: L('অফলাইন', 'Offline'), none: L('যুক্ত হয়নি', 'Not set up') };
    const groups = [...new Set(d.rooms.map((r) => r.floor).filter(Boolean))];
    el.innerHTML = `<h2 data-notr>🖥️ ${H ? L('টিভি নিয়ন্ত্রণ', 'TV control') : L('স্ক্রিন নিয়ন্ত্রণ', 'Screen control')}</h2>
      ${s.pinIsDefault ? `<div class="warnbox" data-notr>⚠ ${L('টিভির অ্যাডমিন পিন এখনো ১২৩৪। নিচের “Advanced” থেকে বদলান।', 'The screen admin PIN is still 1234. Change it under “Advanced” below.')}</div>` : ''}
      ${hotelCode ? `<div class="card tv-add" data-notr><h3>➕ ${H ? L('নতুন টিভি যোগ করুন', 'Add a new TV') : L('নতুন স্ক্রিন যোগ করুন', 'Add a new screen')}</h3>
        <div class="tv-steps">
          <div class="tv-step"><b>1</b><div><h4>${L('টিভিতে অ্যাপ বসান', 'Install the app on the TV')}</h4>
            <p>${L(`টিভি বা টিভি বক্সে <b>${appName}</b> অ্যাপ বসান। পেনড্রাইভে নিয়ে বা টেকনিশিয়ানের মাধ্যমে।`, `Install the <b>${appName}</b> app on the TV or TV box, from a pendrive or by a technician.`)}</p>
            ${app ? `<a class="btn sm" href="${appFile}" download>⬇ ${L('অ্যাপ নামান', 'Download the app')} (${esc(app.versionName)})</a>` : `<p class="muted">${L('অ্যাপের ফাইল সেবাদাতার কাছ থেকে নিন।', 'Get the app file from your provider.')}</p>`}</div></div>
          <div class="tv-step"><b>2</b><div><h4>${L('কোড আর নম্বর দিন', 'Enter the code and number')}</h4>
            <p>${L(`অ্যাপ খুলে রিমোটে চাপুন <code>${esc(combo)}</code>, তারপর দিন:`, `Open the app, press <code>${esc(combo)}</code> on the remote, then enter:`)}</p>
            <div class="tv-code"><span>${L('অ্যাকাউন্টের কোড', 'Account code')}</span><b id="tv-code">${esc(hotelCode)}</b><button type="button" class="btn sm" id="tv-copy">📋 ${L('কপি', 'Copy')}</button></div>
            <p class="muted">${L(`আর এই ${SCR}-এর ${NUM} (যেমন 1, 2, 3)। নিরাপত্তার জন্য প্রতিটা ${SCR}-এ একটা ৬ অঙ্কের টোকেনও লাগে — টোকেন দেন সেবাদাতা${isSuper() ? ' (“🔑 TV tokens” পাতা)' : ''}।`, `and this ${SCR}'s ${NUM} (e.g. 1, 2, 3). Each ${SCR} also needs a 6-digit token for security — your provider gives it${isSuper() ? ' (“🔑 TV tokens” page)' : ''}.`)}</p></div></div>
          <div class="tv-step"><b>3</b><div><h4>${L('হয়ে গেছে ✓', 'Done ✓')}</h4>
            <p>${L(`কয়েক সেকেন্ডে ${SCR}টা ড্যাশবোর্ডে “চলছে” দেখাবে আর আপনার কনটেন্ট চালাবে।`, `In a few seconds the ${SCR} shows “Running” on the dashboard and plays your content.`)}</p>
            <a class="btn sm" href="#dashboard">🏠 ${L('ড্যাশবোর্ড', 'Dashboard')}</a></div></div>
        </div></div>` : ''}
      <div class="card" data-notr><h3>📡 ${L('নির্দেশ পাঠান', 'Send a command')}</h3>
        <p class="muted">${L(`কোন ${SCR}-এ পাঠাবেন বেছে নিন, তারপর নিচের বোতাম চাপুন।`, `Pick the ${SCR}s, then press a button below.`)}</p>
        <div class="toolbar"><button class="btn sm" id="selall">✓ ${L('সব', 'All')}</button><button class="btn sm" id="selnone">✕ ${L('কোনোটাই না', 'None')}</button>
          ${groups.map((f) => `<button class="btn sm" data-floor="${esc(f)}">${H ? L('ফ্লোর', 'Floor') : L('গ্রুপ', 'Group')} ${esc(f)}</button>`).join('')}</div>
        <div class="checks tv-chips">${d.rooms.map((r) => `<label class="tv-chip c-${st(r)}"><input type="checkbox" value="${esc(r.number)}" data-f="${esc(r.floor)}"><span class="tc-n">${esc(r.number)}</span><span class="tc-s">${STL[st(r)]}</span></label>`).join('')}</div>
        <div class="tv-cmds">
          <button class="btn" data-cmd="reload">🔄 <span>${L('রিলোড', 'Reload')}</span><small>${L('নতুন কনটেন্ট সাথে সাথে', 'show new content now')}</small></button>
          <button class="btn" data-cmd="restart">♻️ <span>${L('অ্যাপ রিস্টার্ট', 'Restart app')}</span><small>${L('আটকে গেলে', 'if it is stuck')}</small></button>
          <button class="btn" data-cmd="update">⬆️ <span>${L('অ্যাপ আপডেট', 'Update app')}</span><small>${L('নতুন ভার্সন বসাবে', 'installs the new version')}</small></button>
          ${H ? `<button class="btn danger" data-cmd="clearGuestData">🧹 <span>${L('অতিথির লগইন মুছুন', 'Clear guest sign-ins')}</span><small>YouTube, Netflix…</small></button>` : ''}
        </div>
        <p class="muted">${L(`অফলাইন ${SCR} নির্দেশটা পাবে যখন আবার চালু হবে।`, `Offline ${SCR}s get the command when they come back.`)}</p></div>
      <div class="card table-wrap" data-notr><h3>📋 ${H ? L('টিভির তালিকা', 'TV list') : L('স্ক্রিনের তালিকা', 'Screen list')}</h3><table class="tv-list"><tr><th>${H ? L('রুম', 'Room') : L('স্ক্রিন', 'Screen')}</th><th>${L('অবস্থা', 'Status')}</th><th>${L('মডেল', 'Model')}</th><th>${L('অ্যাপ', 'App')}</th><th>IP</th><th>${L('শেষ সংকেত', 'Last seen')}</th></tr>
        ${d.rooms.flatMap((r) => r.devices.map((x) => `<tr><td><b>${esc(r.number)}</b>${r.floor ? `<br><span class="muted">${esc(r.floor)}</span>` : ''}</td><td><span class="tv-dot c-${st(r)}"></span> ${STL[st(r)]}</td><td>${esc(x.model || '—')}</td><td>${esc(x.version || '—')}${app && x.version && x.version !== app.versionName ? ` <span class="pill p-warn" title="${L('নতুন ভার্সন আছে', 'a newer version is available')}">⬆ ${esc(app.versionName)}</span>` : ''}</td>
          <td>${x.lan ? `<b>${esc(x.lan)}</b> <span class="muted">(${L('ভেতরের নেটওয়ার্ক', 'local')})</span><br>` : ''}<span class="muted">${esc(x.ip)}</span></td><td><span>${agoT(x.lastSeen)}</span></td></tr>`)).join('') || `<tr><td colspan="6" class="muted">${L(`এখনো কোনো ${SCR} যুক্ত হয়নি — ওপরের তিন ধাপ দেখুন।`, `No ${SCR} connected yet — see the three steps above.`)}</td></tr>`}</table></div>
      <details class="card tv-adv"><summary><h3>⚙️ ${L('Advanced — টেকনিশিয়ানের জন্য', 'Advanced — for technicians')}</h3><span class="muted">${L('পিন, ভলিউম, লক, অ্যাপের ফাইল', 'PIN, volume, lock, app file')}</span></summary>
      <form id="ts"><h3>টিভি সেটিংস</h3><div class="grid2">
        <label>নতুন টিভি-অ্যাডমিন পিন (৪ অঙ্ক, খালি = বদলাবে না)<input name="pin" inputmode="numeric" pattern="\\d{4}" maxlength="4" autocomplete="off"></label>
        <label>সর্বোচ্চ ভলিউম: <b id="volv">${s.maxVolume}%</b><input type="range" name="maxVolume" min="10" max="100" step="5" value="${s.maxVolume}"></label>
        <label>লুকানো কম্বিনেশন (↑ ↓ ← → OK, ফাঁকা দিয়ে)<input name="combo" value="${esc(s.combo.map((k) => KEYN[k]).join(' '))}"></label>
        <label ${isHotel() ? '' : 'style="display:none"'}>চেক-আউটে যে অ্যাপের ডেটা মোছা হবে (কমা দিয়ে)<input name="clearPackages" value="${esc(s.clearPackages.join(', '))}"></label>
        <label><span><input type="checkbox" name="kiosk" style="width:auto" ${s.kiosk ? 'checked' : ''}> কড়া লক (Kiosk / Lock Task) — শুধু Device Owner টিভিতে কাজ করে</span></label>
      </div><div style="margin-top:12px"><button class="btn primary">সেভ</button></div></form>
      ${canUploadApk === false ? `<div data-notr><h3>${L('অ্যাপ আপডেট', 'App update')}</h3><p class="muted">${L(`সার্ভারে এখনকার অ্যাপ: ${app ? `ভার্সন ${esc(app.versionName)}` : 'নেই'}। নতুন ভার্সন আপলোড করেন সেবাদাতা; ওপরের “অ্যাপ আপডেট” বোতাম দিয়ে ${SCR}-এ বসাতে পারবেন।`, `App on the server: ${app ? `version ${esc(app.versionName)}` : 'none'}. Your provider uploads new versions; install them on your ${SCR}s with the “Update app” button above.`)}</p></div>` : `
      <form id="apkf"><h3>অ্যাপ আপডেট (APK) — সব হোটেলের জন্য</h3>
        <p class="muted">Atithi TV: ${apkLine(apks.atithi || apk)}<br>Atithi Signage: ${apkLine(apks.signage)}<br>
          প্রতিটা টিভি শুধু নিজের অ্যাপের APK নেয় — “নতুন ভার্সন পাঠান” সব ধরনের টিভিতেই ঠিক APK পাঠায়।</p>
        <div class="row"><label>APK ফাইল (Atithi TV বা Signage — সার্ভার নিজে চিনে নেবে)<input type="file" name="file" accept=".apk" required></label><button class="btn primary">আপলোড</button></div>
        <p class="muted">আপলোডের পর ওপরের “অ্যাপ আপডেট” চাপুন। Device Owner টিভিতে নিজে থেকে ইনস্টল হবে, অন্য টিভিতে পর্দায় “Install” চাপতে হবে।</p></form>`}</details>`;
    const cp = $('#tv-copy', el);
    if (cp) cp.onclick = () => { try { navigator.clipboard.writeText(hotelCode); toast(L('✔ কোড কপি হয়েছে', '✔ Code copied')); } catch (e) { /* old browser */ } };
    const boxes = () => $$('.checks input', el);
    $('#selall', el).onclick = () => boxes().forEach((b) => { b.checked = true; });
    $('#selnone', el).onclick = () => boxes().forEach((b) => { b.checked = false; });
    $$('[data-floor]', el).forEach((btn) => { btn.onclick = () => boxes().forEach((b) => { if (b.dataset.f === btn.dataset.floor) b.checked = true; }); });
    $$('[data-cmd]', el).forEach((b) => {
      b.onclick = guard(async () => {
        const rooms = boxes().filter((x) => x.checked).map((x) => x.value);
        if (!rooms.length) throw new Error(L('আগে কোন স্ক্রিনে পাঠাবেন তা বাছুন', 'Pick the screens first'));
        const what = (b.querySelector('span') || b).textContent;
        const many = rooms.length === 1 ? (isHotel() ? 'TV' : 'screen') : (isHotel() ? 'TVs' : 'screens');
        if (!(await confirmBox(L(`${rooms.length}টি ${isHotel() ? 'টিভিতে' : 'স্ক্রিনে'} “${what}” পাঠাবেন?`, `Send “${what}” to ${rooms.length} ${many}?`), L('পাঠান', 'Send')))) return;
        const r = await api('/tv/command', { method: 'POST', body: { rooms, command: b.dataset.cmd } });
        toast(L(`✔ ${r.delivered}টিতে পাঠানো হয়েছে${r.queued ? `, ${r.queued}টি অফলাইন (পরে পাবে)` : ''}`, `✔ Sent to ${r.delivered} ${r.delivered === 1 ? (isHotel() ? 'TV' : 'screen') : (isHotel() ? 'TVs' : 'screens')}${r.queued ? `, ${r.queued} offline (they get it later)` : ''}`), 5000);
      });
    });
    $('#ts [name=maxVolume]', el).oninput = (e) => { $('#volv', el).textContent = e.target.value + '%'; };
    $('#ts', el).onsubmit = guard(async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target).entries());
      const rev = Object.fromEntries(Object.entries(KEYN).map(([k, v]) => [v.toLowerCase(), k]));
      const combo = f.combo.trim().split(/\s+/).map((x) => rev[x.toLowerCase()] || x);
      const body = { maxVolume: Number(f.maxVolume), combo, clearPackages: f.clearPackages.split(',').map((x) => x.trim()).filter(Boolean), kiosk: !!f.kiosk };
      if (f.pin) body.pin = f.pin;
      await api('/tv/settings', { method: 'PUT', body });
      warnings.defaultPin = warnings.defaultPin && !f.pin;
      toast('✔ সব টিভিতে পাঠানো হয়েছে');
      go('tv');
    });
    if ($('#apkf', el)) $('#apkf', el).onsubmit = guard(async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const file = f.get('file');
      toast('আপলোড হচ্ছে…', 20000);
      const buf = await file.arrayBuffer();
      const r = await api('/tv/apk', { method: 'POST', body: buf, raw: true });
      toast(`✔ APK আপলোড হয়েছে: ${r.brand === 'rangs' ? 'Rangs Hotel TV' : 'Atithi TV'} ${r.apk.versionName} (${r.apk.versionCode}) — এবার “নতুন ভার্সন পাঠান” চাপুন`, 9000);
      go('tv');
    });
  }

  // ---------------------------------------------------------------- printing (invoice / report)
  const fmtDT = (ts) => (ts ? new Date(ts).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : '—');
  async function printDoc(title, bodyHtml, issuer) {
    const c = issuer || (await api('/content')).content;
    let area = document.getElementById('print-area');
    if (!area) { area = document.createElement('div'); area.id = 'print-area'; document.body.appendChild(area); }
    const name = c.hotelName?.bn || '';
    const nameEn = c.hotelName?.en && c.hotelName.en !== name ? c.hotelName.en : '';
    area.innerHTML = `<div class="doc">
      <header class="doc-head">
        ${c.logo ? `<img class="doc-logo" src="${esc(c.logo)}" alt="">` : ''}
        <div class="doc-hotel"><div class="doc-name">${esc(name)}</div>${nameEn ? `<div>${esc(nameEn)}</div>` : ''}
          ${c.address ? `<div>${esc(c.address)}</div>` : ''}
          <div>${[c.receptionPhone && c.receptionPhone !== '0' ? 'ফোন: ' + esc(c.receptionPhone) : '', c.email ? esc(c.email) : ''].filter(Boolean).join(' · ')}</div></div>
        <div class="doc-title">${esc(title)}</div>
      </header>
      ${bodyHtml}
      <footer class="doc-foot">${esc(c.invoiceFooter || '')}<div class="muted">প্রিন্টের সময়: ${fmtDT(Date.now())}</div></footer>
    </div>`;
    await Promise.all([...area.querySelectorAll('img')].map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; }))));
    window.print();
  }

  /** Bangladeshi mobile → WhatsApp number (8801XXXXXXXXX); anything else: digits only. */
  const waNumber = (p) => {
    const d = String(p || '').replace(/\D/g, '');
    if (/^01\d{9}$/.test(d)) return '88' + d;
    if (/^8801\d{9}$/.test(d)) return d;
    return d.length >= 8 ? d : '';
  };
  /**
   * After check-out (or a due collected): print, send the invoice link on WhatsApp, or copy the link.
   * The link opens the invoice on the guest's phone (no ID numbers on it). SMS comes later with a gateway account.
   */
  async function shareInvoice(inv, title) {
    if (!inv.share) inv = (await api('/invoices/' + inv.id)).invoice;
    const c = contentCache || (contentCache = (await api('/content')).content);
    const url = location.origin + inv.share;
    const hotelName = (c.hotelName && (c.hotelName.bn || c.hotelName.en)) || (hotel && hotel.name) || '';
    const due = inv.due || 0;
    const msg = `${hotelName}: ধন্যবাদ ${inv.guest_name || ''}। ইনভয়েস ${inv.label} · মোট ${taka(inv.total)} · পরিশোধ ${taka(inv.paid)}${due > 0 ? ` · বাকি ${taka(due)}` : ''}।\nবিল দেখুন: ${url}`;
    const phone = (inv.guest_info && inv.guest_info.phone) || '';
    const wa = `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(msg)}`;
    const pending = dialog(title || `${inv.label} তৈরি হয়েছে`, `
      <p>সর্বমোট <b>${taka(inv.total)}</b> · পরিশোধ <b>${taka(inv.paid)}</b>${due > 0 ? ` · বাকি <b style="color:var(--bad)">${taka(due)}</b>` : ''}</p>
      <div class="share-btns">
        <button type="button" class="btn" id="sh-print">🖨 প্রিন্ট</button>
        <a class="btn wa" id="sh-wa" href="${esc(wa)}" target="_blank" rel="noopener">📲 WhatsApp-এ পাঠান${phone ? ` (${esc(phone)})` : ''}</a>
        <button type="button" class="btn" id="sh-copy">🔗 লিংক কপি</button>
        <a class="btn" href="${esc(url)}" target="_blank" rel="noopener">👁 অতিথি যেমন দেখবেন</a>
      </div>
      ${phone ? '' : '<p class="muted">চেক-ইনে মোবাইল নম্বর দেওয়া ছিল না — WhatsApp খুললে নম্বর বাছতে হবে।</p>'}
      <p class="muted" style="word-break:break-all">${esc(url)}</p>`, 'ঠিক আছে');
    $('#sh-print').onclick = guard(() => printInvoice(inv));
    $('#sh-copy').onclick = guard(async () => {
      try { await navigator.clipboard.writeText(msg); toast('✔ বার্তা আর লিংক কপি হয়েছে'); }
      catch (e) { window.prompt('কপি করুন:', msg); }
    });
    await pending;
  }

  function printInvoice(inv) {
    const gi = inv.guest_info || {};
    const ids = [['মোবাইল', gi.phone], ['NID', gi.nid], ['পাসপোর্ট', gi.passport], ['ড্রাইভিং লাইসেন্স', gi.license]].filter((x) => x[1]);
    let n = 0, last = null;
    const rows = inv.lines.map((l) => {
      let head = '';
      if (l.kind === 'order' && (l.orderId || l.billNo) !== last) {
        last = l.orderId || l.billNo;
        const sum = inv.lines.filter((x) => x.kind === 'order' && (x.orderId || x.billNo) === last).reduce((t, x) => t + x.amount, 0);
        head = `<tr class="grp"><td colspan="4">রুম সার্ভিস · বিল নং <b>${esc(l.billNo || '')}</b> · ${fmtDT(l.at)}</td><td class="num">${taka(sum)}</td></tr>`;
      } else if (l.kind !== 'order') last = null;
      n++;
      return head + `<tr${l.kind === 'order' ? ' class="it"' : ''}><td>${n}</td><td>${esc(l.desc)}</td><td class="num">${l.qty}</td><td class="num">${taka(l.price)}</td><td class="num">${taka(l.amount)}</td></tr>`;
    }).join('');
    const pays = inv.payments || [];
    const due = inv.due == null ? 0 : inv.due;
    return printDoc('ইনভয়েস · INVOICE', `
      <table class="doc-meta"><tr><td>ইনভয়েস নম্বর</td><td><b>${esc(inv.label)}</b></td><td>তারিখ</td><td>${fmtDT(inv.created_at)}</td></tr>
        <tr><td>অতিথি</td><td><b>${esc(inv.guest_name || '—')}</b></td><td>রুম</td><td><b>${esc(inv.room)}</b></td></tr>
        ${ids.length ? `<tr><td>পরিচয়</td><td colspan="3">${ids.map(([k, v]) => `${k}: <b>${esc(v)}</b>`).join(' · ')}</td></tr>` : ''}
        <tr><td>সময়কাল</td><td colspan="3">${fmtDT(inv.period_from)} → ${fmtDT(inv.period_to)}</td></tr></table>
      <table class="doc-lines"><tr><th>#</th><th>বিবরণ</th><th class="num">পরিমাণ</th><th class="num">দর</th><th class="num">টাকা</th></tr>
        ${rows}
        <tr class="sum"><td colspan="4">উপমোট</td><td class="num">${taka(inv.subtotal)}</td></tr>
        ${inv.discount ? `<tr class="sum"><td colspan="4">ছাড়${inv.discount_note ? ` (${esc(inv.discount_note)})` : ''}</td><td class="num">− ${taka(inv.discount)}</td></tr>` : ''}
        ${inv.service_charge ? `<tr class="sum"><td colspan="4">সার্ভিস চার্জ (${inv.service_pct}%)</td><td class="num">${taka(inv.service_charge)}</td></tr>` : ''}
        ${inv.vat ? `<tr class="sum"><td colspan="4">ভ্যাট (${inv.vat_pct}%)</td><td class="num">${taka(inv.vat)}</td></tr>` : ''}
        <tr class="sum total"><td colspan="4">সর্বমোট</td><td class="num">${taka(inv.total)}</td></tr></table>
      ${pays.length ? `<h3>পেমেন্ট</h3><table class="doc-lines"><tr><th>তারিখ ও সময়</th><th>ধরন</th><th>মাধ্যম</th><th class="num">টাকা</th></tr>
        ${pays.map((x) => `<tr><td>${fmtDT(x.created_at)}</td><td>${KIND_PAY[x.kind] || x.kind}</td><td>${esc(PAY_NAMES[x.method] || x.method)}</td><td class="num">${taka(x.amount)}</td></tr>`).join('')}
        <tr class="sum"><td colspan="3">মোট পরিশোধিত</td><td class="num">${taka(inv.paid)}</td></tr>
        <tr class="sum total"><td colspan="3">${due < 0 ? 'ফেরতযোগ্য' : 'বাকি'}</td><td class="num">${taka(Math.abs(due))}</td></tr></table>`
        : (inv.payment ? `<p>পেমেন্ট: <b>${esc(PAY_NAMES[inv.payment] || inv.payment)}</b>${due > 0 ? ` · বাকি <b>${taka(due)}</b>` : ''}</p>` : '')}
      ${inv.note ? `<p>নোট: ${esc(inv.note)}</p>` : ''}
      <div class="doc-sign"><div>অতিথির স্বাক্ষর</div><div>হোটেলের পক্ষে${inv.created_by ? ' · ' + esc(inv.created_by) : ''}</div></div>`);
  }

  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dOnly = (ts) => (ts ? new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
  function rangePreset(k) {
    const t = new Date(), y = t.getFullYear(), m = t.getMonth();
    if (k === 'today') return [ymd(t), ymd(t)];
    if (k === 'week') { const a = new Date(t); a.setDate(a.getDate() - 6); return [ymd(a), ymd(t)]; }
    if (k === 'month') return [ymd(new Date(y, m, 1)), ymd(t)];
    if (k === 'last') return [ymd(new Date(y, m - 1, 1)), ymd(new Date(y, m, 0))];
    if (k === 'year') return [ymd(new Date(y, 0, 1)), ymd(t)];
    return null;
  }

  // ---------------------------------------------------------------- housekeeping
  const HK_NAMES = { ready: 'প্রস্তুত', dirty: 'অপরিষ্কার', cleaning: 'পরিষ্কার হচ্ছে', inspect: 'পরিদর্শন বাকি', ooo: 'মেরামত (বিক্রি বন্ধ)' };
  const HK_ICON = { clean: '🧹', towel: '🛏', soap: '🧴', water: '💧', repair: '🔧', alarm: '⏰', bag: '🧳', dnd: '🚫', bell: '🛎' };
  const SRC_NAMES = { tv: '📺 টিভি', phone: '📱 মোবাইল', staff: '👤 কর্মী', auto: '⚙ চেক-আউট' };
  let hkNewCount = 0;
  let hkFilter = sessionStorage.getItem('hkFilter') || '';
  let hkTab = 'board';
  const minsAgo = (t) => {
    const m = Math.max(0, Math.round((Date.now() - t) / 60000));
    return m < 1 ? 'এইমাত্র' : m < 60 ? `${m} মিনিট আগে` : `${Math.floor(m / 60)} ঘণ্টা ${m % 60} মিনিট আগে`;
  };
  const minsLong = (a, b) => Math.max(0, Math.round((b - a) / 60000));
  async function refreshHkCount() {
    if (!can('housekeeping') || !isHotel()) return;
    try { hkNewCount = (await api('/housekeeping')).requests.filter((q) => q.status === 'new').length; renderNav(); } catch (e) { /* ignore */ }
  }
  let hkTimer = null;
  function hkRefreshSoon() {
    clearTimeout(hkTimer);
    hkTimer = setTimeout(() => {
      // never redraw under someone who is choosing in a dialog or a dropdown
      if (current !== 'housekeeping' || $('#dlg').open || (document.activeElement && document.activeElement.tagName === 'SELECT')) return;
      go('housekeeping');
    }, 400);
  }

  async function pageHousekeeping(el) {
    const d = await api('/housekeeping');
    hkNewCount = d.requests.filter((q) => q.status === 'new').length;
    renderNav();
    if (!hkFilter && me.role === 'technician') hkFilter = 'maint';
    const sla = d.settings.slaMinutes;
    const roomOf = Object.fromEntries(d.rooms.map((r) => [r.number, r]));
    const show = (q) => (hkFilter === 'mine' ? q.status === 'new' || q.assignedTo === d.me
      : hkFilter === 'maint' ? q.maint : true);
    const reqs = d.requests.filter(show);
    const col = (st) => reqs.filter((q) => (st === 'done' ? q.status === 'done' || q.status === 'cancelled' : q.status === st))
      .sort((a, b) => (st === 'new' ? a.createdAt - b.createdAt : (b.doneAt || b.takenAt || 0) - (a.doneAt || a.takenAt || 0)));
    const staffOpts = (sel) => `<option value="">${'কাউকে দিন ▾'}</option>` + d.staff.map((u) => `<option value="${esc(u.username)}" ${u.username === sel ? 'selected' : ''}>${esc(u.name)}</option>`).join('');
    const card = (q) => {
      const late = q.status === 'new' && !q.dueAt && sla > 0 && Date.now() - q.createdAt > sla * 60000;
      const room = roomOf[q.room] || {};
      const meta = [];
      if (q.dueAt && (q.status === 'new' || q.status === 'taken')) meta.push(`<b>⏰ ${esc(q.detail)}-এ ফোন করুন</b>`);
      if (q.status === 'new') meta.push(late ? `<b class="bad">${minsAgo(q.createdAt)} · সময় পার (${sla} মি.)</b>` : minsAgo(q.createdAt));
      if (q.status === 'taken') meta.push(`${esc(q.assignedName || '')} · ${minsLong(q.takenAt, Date.now())} মিনিট ধরে`);
      if (q.status === 'done') meta.push(`✔ ${esc(q.assignedName || '')} · ${minsLong(q.createdAt, q.doneAt)} মিনিটে শেষ`);
      if (q.status === 'cancelled') meta.push('✖ বাতিল হয়েছে');
      meta.push(SRC_NAMES[q.source] || '');
      if (q.guestName) meta.push(esc(q.guestName));
      if (room.dnd && q.status !== 'done') meta.push('🚫 বিরক্ত করবেন না');
      if (q.maint) meta.push('🔧 মেরামত');
      if (q.note) meta.push('“' + esc(q.note) + '”');
      const btns = q.status === 'new' ? `<button class="btn sm primary" data-hk="take" data-id="${q.id}">আমি নিলাম</button>
          <select class="sm" data-as="${q.id}">${staffOpts('')}</select>
          <button class="btn sm" data-hk="done" data-id="${q.id}">✔ সম্পন্ন</button>
          <button class="btn sm ghost" data-hk="cancel" data-id="${q.id}">বাতিল</button>`
        : q.status === 'taken' ? `<button class="btn sm ok" data-hk="done" data-id="${q.id}">✔ সম্পন্ন</button>
          <button class="btn sm" data-hk="release" data-id="${q.id}">ছেড়ে দিন</button>
          <select class="sm" data-as="${q.id}">${staffOpts(q.assignedTo)}</select>` : '';
      return `<div class="hk-card st-${q.status}${late ? ' late' : ''}">
        <div class="hk-t">রুম ${esc(q.room)} · ${HK_ICON[q.icon] || '🛎'} ${esc(q.label)}${q.detail && !q.dueAt ? ' · <span>' + esc(q.detail) + '</span>' : ''}${q.qty > 1 ? ' × ' + q.qty : ''}</div>
        <div class="hk-m">${meta.filter(Boolean).map((x) => `<span>${x}</span>`).join(' · ')}</div>${btns ? `<div class="hk-b">${btns}</div>` : ''}</div>`;
    };
    const cols = [['new', '🟠 নতুন'], ['taken', '🔵 কাজ চলছে'], ['done', '🟢 আজ শেষ']];
    const counts = {};
    for (const r of d.rooms) counts[r.status] = (counts[r.status] || 0) + 1;
    const tabs = `<div class="tabs hk-tabs"><button class="btn ${hkTab === 'board' ? 'primary' : ''}" data-tab="board" type="button">অনুরোধ ও রুম</button>
      ${d.canSettings ? `<button class="btn ${hkTab === 'settings' ? 'primary' : ''}" data-tab="settings" type="button">⚙ সেটিং</button>` : ''}</div>`;
    if (hkTab === 'settings' && d.canSettings) { el.innerHTML = `<h2>🧹 হাউসকিপিং</h2>${tabs}<div id="hk-set"></div>`; hkSettings($('#hk-set', el), d); bindTabs(); return; }
    el.innerHTML = `<h2>🧹 হাউসকিপিং</h2>${tabs}
      <div class="toolbar hk-bar">
        <span class="chips">${[['', 'সব'], ['mine', 'শুধু আমার'], ['maint', '🔧 শুধু মেরামত']].map(([k, v]) => `<button class="chip-b ${hkFilter === k ? 'on' : ''}" data-f="${k}" type="button">${v}</button>`).join('')}</span>
        <button class="btn primary" id="hk-add" type="button">+ নতুন অনুরোধ</button>
        <span class="muted">আজ শেষ: <b>${d.stats.done}</b>${d.stats.avgTake != null ? ` · গড়ে <b>${d.stats.avgTake}</b> মিনিটে নেওয়া` : ''}${d.stats.avgDone != null ? ` · <b>${d.stats.avgDone}</b> মিনিটে শেষ` : ''}</span>
      </div>
      ${d.settings.enabled ? '' : '<div class="warnbox">টিভি / মোবাইল থেকে অনুরোধ পাঠানো এখন বন্ধ (⚙ সেটিং)।</div>'}
      <div class="hk-cols">${cols.map(([st, name]) => { const list = col(st); return `<div class="hk-col"><h4>${name} <span>${list.length}</span></h4>
        ${list.map(card).join('') || '<p class="muted">কিছু নেই</p>'}</div>`; }).join('')}</div>
      <div class="card"><h3>রুমের অবস্থা <span class="muted" style="font-weight:400;font-size:13px">— রুমে চাপ দিয়ে বদলান</span></h3>
        <div class="hk-legend">${Object.entries(HK_NAMES).map(([k, v]) => `<span><i class="hk-${k}"></i>${v} (${counts[k] || 0})</span>`).join('')}<span>▁ = অতিথি আছেন · 🚫 = বিরক্ত করবেন না</span></div>
        <div class="hk-rooms">${d.rooms.map((r) => `<button class="hk-room hk-${r.status}${r.guest ? ' occ' : ''}" data-room="${esc(r.number)}" type="button" title="${esc(r.guest || '')}">
          ${esc(r.number)}<small>${r.dnd ? '🚫 ' : ''}${r.status === 'cleaning' && r.by ? esc(r.by.split(' ')[0]) : r.guest ? 'অতিথি' : HK_NAMES[r.status].split(' ')[0]}</small></button>`).join('')}</div></div>`;
    bindTabs();
    $$('[data-f]', el).forEach((b) => { b.onclick = () => { hkFilter = b.dataset.f; sessionStorage.setItem('hkFilter', hkFilter); go('housekeeping'); }; });
    $$('[data-hk]', el).forEach((b) => {
      b.onclick = guard(async () => {
        if (b.dataset.hk === 'cancel' && !(await confirmBox('অনুরোধটি বাতিল করবেন?', 'বাতিল করুন'))) return;
        b.disabled = true;
        await api(`/housekeeping/requests/${b.dataset.id}`, { method: 'POST', body: { action: b.dataset.hk } });
        go('housekeeping');
      });
    });
    $$('[data-as]', el).forEach((s) => {
      s.onchange = guard(async () => {
        if (!s.value) return;
        await api(`/housekeeping/requests/${s.dataset.as}`, { method: 'POST', body: { action: 'assign', to: s.value } });
        s.blur();
        toast('✔ কাজ দেওয়া হয়েছে');
        go('housekeeping');
      });
    });
    $$('[data-room]', el).forEach((b) => {
      b.onclick = guard(async () => {
        const r = roomOf[b.dataset.room];
        const v = await dialog(`রুম ${r.number}${r.guest ? ' · ' + r.guest : ''}`, `
          <label>রুমের অবস্থা<select name="status">${Object.entries(HK_NAMES).map(([k, n]) => `<option value="${k}" ${k === r.status ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <p class="muted">“অপরিষ্কার” দিলে পরিষ্কারের কাজ তৈরি হয়। “প্রস্তুত” দিলে খোলা পরিষ্কারের কাজ শেষ হয়ে যায়।${r.by ? `<br>শেষ বদল: ${esc(r.by)}${r.at ? ' · ' + fmtDT(r.at) : ''}` : ''}</p>
          ${r.dnd ? '<label class="inline-l"><input type="checkbox" name="dndOff" style="width:auto"> “বিরক্ত করবেন না” বন্ধ করুন</label>' : ''}`, 'সেভ');
        if (!v) return;
        await api(`/housekeeping/rooms/${encodeURIComponent(r.number)}`, { method: 'POST', body: { status: v.status, ...(v.dndOff ? { dnd: false } : {}) } });
        go('housekeeping');
      });
    });
    $('#hk-add', el).onclick = guard(async () => {
      const choices = [];
      for (const def of d.settings.defs.filter((x) => !x.dnd)) {
        if (def.options && def.options.length) def.options.forEach((o) => choices.push({ type: def.id, detail: o.bn, name: `${HK_ICON[def.icon] || '🛎'} ${def.bn} — ${o.bn}`, qty: def.qty }));
        else choices.push({ type: def.id, name: `${HK_ICON[def.icon] || '🛎'} ${def.bn}`, qty: def.qty, wakeup: def.wakeup });
      }
      const v = await dialog('+ নতুন অনুরোধ', `
        <label>রুম<select name="room" required>${d.rooms.map((r) => `<option value="${esc(r.number)}">${esc(r.number)}${r.guest ? ' — ' + esc(r.guest) : ''}</option>`).join('')}</select></label>
        <label>কী লাগবে<select name="c">${choices.map((c, i) => `<option value="${i}">${esc(c.name)}</option>`).join('')}</select></label>
        <div class="grid2"><label>কয়টি<input type="number" name="qty" min="1" max="20" value="1"></label>
          <label>ঘুম ভাঙানোর সময় (শুধু ⏰-এর জন্য)<input type="time" name="time" value="07:00"></label></div>
        <label>নোট<input name="note" maxlength="200" placeholder="ঐচ্ছিক"></label>`, 'তৈরি করুন');
      if (!v) return;
      const c = choices[Number(v.c)];
      await api('/housekeeping/requests', { method: 'POST', body: { room: v.room, type: c.type, detail: c.wakeup ? v.time : c.detail, qty: v.qty, note: v.note } });
      toast('✔ অনুরোধ তৈরি হয়েছে');
      go('housekeeping');
    });
    function bindTabs() { $$('[data-tab]', el).forEach((b) => { b.onclick = () => { hkTab = b.dataset.tab; go('housekeeping'); }; }); }
  }

  function hkSettings(box, d) {
    const s = d.settings;
    const defs = Object.fromEntries(d.settings.defs.map((x) => [x.id, x]));
    let items = s.items.map((x) => ({ ...x }));
    let custom = s.custom.map((x) => ({ ...x }));
    const draw = () => {
      box.innerHTML = `<form class="card" id="hk-sf">
        <label class="inline-l"><input type="checkbox" name="enabled" ${s.enabled ? 'checked' : ''} style="width:auto"> টিভি ও মোবাইল থেকে অতিথির অনুরোধ চালু</label>
        <div class="grid2" style="margin-top:10px">
          <label>কত মিনিটে কেউ না নিলে লাল হবে ও সতর্কবার্তা যাবে (০ = কখনো না)<input type="number" name="sla" min="0" max="600" value="${s.slaMinutes}"></label>
          <label class="inline-l" style="align-self:end"><input type="checkbox" name="inspection" ${s.inspection ? 'checked' : ''} style="width:auto"> পরিষ্কারের পর সুপারভাইজারের পরিদর্শন লাগবে</label>
        </div>
        <h3 style="margin:18px 0 6px">অতিথি যা চাইতে পারবেন <span class="muted" style="font-weight:400;font-size:13px">— টিক তুলে দিলে টিভিতে দেখাবে না · ▲▼ দিয়ে ক্রম</span></h3>
        <table>${items.map((it, i) => { const df = defs[it.id] || custom.find((c) => c.id === it.id) || { bn: it.id }; return `<tr>
          <td style="width:40px"><input type="checkbox" data-on="${i}" ${it.on !== false ? 'checked' : ''} style="width:auto"></td>
          <td>${HK_ICON[df.icon] || '🛎'} ${esc(df.bn)} <span class="muted">${esc(df.en || '')}</span>${df.custom ? ' <span class="pill">নিজের</span>' : ''}</td>
          <td style="white-space:nowrap"><button class="btn sm" type="button" data-up="${i}" ${i ? '' : 'disabled'}>▲</button> <button class="btn sm" type="button" data-down="${i}" ${i < items.length - 1 ? '' : 'disabled'}>▼</button>
          ${df.custom ? ` <button class="btn sm danger" type="button" data-del="${esc(it.id)}">মুছুন</button>` : ''}</td></tr>`; }).join('')}</table>
        <h3 style="margin:18px 0 6px">নিজের অনুরোধ যোগ করুন</h3>
        <div class="grid2"><label>নাম (বাংলা)<input id="hk-cbn" maxlength="40" placeholder="যেমন: ইস্ত্রি করে দিন"></label><label>Name (English)<input id="hk-cen" maxlength="40" placeholder="e.g. Ironing"></label></div>
        <label class="inline-l"><input type="checkbox" id="hk-cm" style="width:auto"> এটা মেরামতের কাজ (টেকনিশিয়ানও দেখবেন)</label>
        <div class="toolbar" style="margin-top:8px"><button class="btn" type="button" id="hk-cadd">+ যোগ করুন</button></div>
        <div class="toolbar" style="margin-top:16px"><button class="btn primary">সেভ করুন</button></div></form>`;
      $$('[data-on]', box).forEach((c) => { c.onchange = () => { items[Number(c.dataset.on)].on = c.checked; }; });
      const swap = (i, j) => { [items[i], items[j]] = [items[j], items[i]]; keep(); draw(); };
      $$('[data-up]', box).forEach((b) => { b.onclick = () => swap(Number(b.dataset.up), Number(b.dataset.up) - 1); });
      $$('[data-down]', box).forEach((b) => { b.onclick = () => swap(Number(b.dataset.down), Number(b.dataset.down) + 1); });
      $$('[data-del]', box).forEach((b) => { b.onclick = () => { custom = custom.filter((c) => c.id !== b.dataset.del); items = items.filter((x) => x.id !== b.dataset.del); keep(); draw(); }; });
      $('#hk-cadd', box).onclick = () => {
        const bn = $('#hk-cbn', box).value.trim();
        if (!bn) return toast('বাংলা নাম দিন');
        const id = 'c' + (Date.now() % 1000000);
        custom.push({ id, bn, en: $('#hk-cen', box).value.trim(), maint: $('#hk-cm', box).checked, custom: true, icon: 'bell' });
        items.push({ id, on: true });
        keep(); draw();
      };
      $('#hk-sf', box).onsubmit = guard(async (e) => {
        e.preventDefault();
        keep();
        await api('/housekeeping/settings', { method: 'PUT', body: { enabled: s.enabled, slaMinutes: s.slaMinutes, inspection: s.inspection, items, custom } });
        toast('✔ সেভ হয়েছে — টিভিগুলোতে এখনই দেখাবে');
        go('housekeeping');
      });
    };
    // remember the checkboxes / numbers before redrawing the list
    const keep = () => {
      const f = $('#hk-sf', box);
      if (!f) return;
      s.enabled = f.enabled.checked; s.inspection = f.inspection.checked; s.slaMinutes = Number(f.sla.value) || 0;
    };
    draw();
  }

  async function pageReports(el) {
    const [defFrom, defTo] = rangePreset('month');
    const from = sessionStorage.getItem('repFrom') || defFrom, to = sessionStorage.getItem('repTo') || defTo;
    const q = new URLSearchParams({ from, to });
    const [sales, r, { rooms }] = await Promise.all([api('/sales?' + q), api('/reports?' + q), api('/rooms')]);
    const T = sales.totals;
    const maxRev = Math.max(1, ...r.byDay.map((x) => x.revenue));
    const maxOff = Math.max(1, ...r.offline.map((x) => x.minutes));
    const toLocal = (ts) => { const d = new Date(ts); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
    const pay = (k) => (k ? PAY_NAMES[k] || k : '—');
    const moneyCells = (x) => `<td class="num">${taka(x.rent)}</td><td class="num">${taka(x.service)}</td><td class="num">${taka(x.other)}</td>
      <td class="num">${x.discount ? '− ' + taka(x.discount) : '—'}</td><td class="num">${x.serviceCharge + x.vat ? taka(x.serviceCharge + x.vat) : '—'}</td><td class="num"><b>${taka(x.total)}</b></td>`;
    const moneyHead = '<th class="num">রুম ভাড়া</th><th class="num">রুম সার্ভিস</th><th class="num">অন্যান্য</th><th class="num">ছাড়</th><th class="num">ভ্যাট + সার্ভিস চার্জ</th><th class="num">সর্বমোট</th>';
    const presets = [['today', 'আজ'], ['week', 'শেষ ৭ দিন'], ['month', 'এই মাস'], ['last', 'গত মাস'], ['year', 'এই বছর']];
    el.innerHTML = `<h2>রিপোর্ট ও ইনভয়েস</h2>
      <form class="card range" id="rangef">
        <label>শুরুর তারিখ<input type="date" name="from" value="${from}" required></label>
        <label>শেষের তারিখ<input type="date" name="to" value="${to}" required></label>
        <button class="btn primary">হিসাব দেখুন</button>
        <span class="chips">${presets.map(([k, v]) => { const p = rangePreset(k); return `<button type="button" class="btn sm ${p[0] === from && p[1] === to ? 'primary' : ''}" data-preset="${k}">${v}</button>`; }).join('')}</span>
        <span class="spacer"></span>
        <button type="button" class="btn" id="rep-xlsx">⬇ এক্সেল</button>
        <button type="button" class="btn" id="rep-pdf">🖨 পিডিএফ / প্রিন্ট</button>
      </form>
      <p class="muted">${dOnly(Number(new Date(from + 'T00:00')))} থেকে ${dOnly(Number(new Date(to + 'T00:00')))} — চেক-আউট ও ইনভয়েস থেকে বিক্রির হিসাব।
        ${sales.unbilled.orders ? `এছাড়া ${sales.unbilled.orders}টি রুম সার্ভিস অর্ডার (${taka(sales.unbilled.amount)}) এখনো বিলে ওঠেনি (অতিথি এখনো আছেন)।` : ''}</p>
      <div class="stats">
        <div class="stat"><div class="v">${taka(T.total)}</div><div class="k">মোট বিক্রি</div></div>
        <div class="stat"><div class="v">${T.count}</div><div class="k">ইনভয়েস</div></div>
        <div class="stat"><div class="v">${taka(T.rent)}</div><div class="k">রুম ভাড়া</div></div>
        <div class="stat"><div class="v">${taka(T.service)}</div><div class="k">রুম সার্ভিস</div></div>
        <div class="stat"><div class="v">${taka(T.other)}</div><div class="k">অন্যান্য</div></div>
        <div class="stat"><div class="v">${taka(T.discount)}</div><div class="k">ছাড়</div></div>
        <div class="stat"><div class="v">${taka(T.serviceCharge + T.vat)}</div><div class="k">ভ্যাট + সার্ভিস চার্জ</div></div>
        <div class="stat"><div class="v">${taka(T.paid)}</div><div class="k">আদায় হয়েছে</div></div>
        <div class="stat"><div class="v" style="color:${T.due > 0 ? 'var(--bad)' : 'inherit'}">${taka(T.due)}</div><div class="k">বাকি</div></div>
      </div>
      <div class="card table-wrap"><h3>রুম অনুযায়ী বিক্রি</h3>
        ${sales.byRoom.length ? `<table><tr><th>রুম</th><th class="num">ইনভয়েস</th>${moneyHead}</tr>
          ${sales.byRoom.map((x) => `<tr><td><b>${esc(x.room)}</b></td><td class="num">${x.count}</td>${moneyCells(x)}</tr>`).join('')}
          <tr class="sum"><td>মোট</td><td class="num">${T.count}</td>${moneyCells(T)}</tr></table>` : '<p class="muted">এই সময়ে কোনো বিক্রি নেই।</p>'}</div>
      <div class="card table-wrap"><h3>অতিথি অনুযায়ী বিক্রি</h3>
        ${sales.byGuest.length ? `<table><tr><th>অতিথি</th><th>রুম</th><th class="num">ইনভয়েস</th><th>তারিখ</th><th class="num">সর্বমোট</th></tr>
          ${sales.byGuest.map((g) => `<tr><td><b>${esc(g.guest)}</b></td><td>${esc(g.room)}</td><td class="num">${g.count}</td><td>${dOnly(g.first)}${g.last !== g.first ? ' – ' + dOnly(g.last) : ''}</td><td class="num"><b>${taka(g.total)}</b></td></tr>`).join('')}</table>` : '<p class="muted">এই সময়ে কোনো বিক্রি নেই।</p>'}</div>
      ${sales.byPayment.length ? `<div class="card table-wrap"><h3>পেমেন্ট অনুযায়ী</h3><table>${sales.byPayment.map((p) => `<tr><td>${esc(pay(p.payment))}</td><td class="num">${p.count}টি</td><td class="num"><b>${taka(p.total)}</b></td></tr>`).join('')}</table></div>` : ''}
      <div class="card table-wrap"><h3>সব ইনভয়েস (${sales.invoices.length}টি)</h3>
        ${sales.invoices.length ? `<input id="inv-search" placeholder="খুঁজুন: রুম, অতিথি বা ইনভয়েস নম্বর" style="margin-bottom:10px">
          <table id="inv-table"><tr><th>নম্বর</th><th>তারিখ</th><th>রুম</th><th>অতিথি</th>${moneyHead}<th class="num">বাকি</th><th>পেমেন্ট</th><th></th></tr>
          ${sales.invoices.slice().reverse().map((i) => `<tr data-s="${esc((i.label + ' ' + i.room + ' ' + i.guest).toLowerCase())}"><td>${esc(i.label)}</td><td>${fmtDT(i.date)}</td><td>${esc(i.room)}</td><td>${esc(i.guest)}</td>${moneyCells(i)}<td class="num" style="color:${i.due > 0 ? 'var(--bad)' : 'inherit'}">${i.due ? taka(i.due) : '—'}</td><td>${esc(pay(i.payment))}</td>
            <td><button class="btn sm" data-print="${i.id}">🖨 প্রিন্ট</button> <button class="btn sm" data-share="${i.id}" title="WhatsApp / লিংক">📲</button>${i.due > 0 && can('checkin') ? ` <button class="btn sm primary" data-collect="${i.id}" data-due="${i.due}">আদায়</button>` : ''}</td></tr>`).join('')}</table>` : '<p class="muted">এই সময়ে কোনো ইনভয়েস নেই।</p>'}</div>
      <div class="grid2">
        <div class="card"><h3>দিনে রুম সার্ভিস আয়</h3><div class="bar-chart">${r.byDay.map((x) => `<div class="bar-row"><span>${esc(x.day.slice(5))} · ${x.orders}টি</span><div class="b" style="width:${(x.revenue / maxRev) * 100}%"></div><span class="v">${taka(x.revenue)}</span></div>`).join('') || '<p class="muted">কোনো অর্ডার নেই</p>'}</div></div>
        <div class="card"><h3>সবচেয়ে বেশি অর্ডার</h3><table>${r.topItems.map((x) => `<tr><td>${esc(x.name)}</td><td class="num">${x.qty}টি</td><td class="num">${taka(x.revenue)}</td></tr>`).join('') || '<tr><td class="muted">—</td></tr>'}</table></div>
        ${r.service && r.service.total ? `<div class="card"><h3>🧹 সেবা অনুরোধ <span class="muted" style="font-weight:400;font-size:13px">— মোট ${r.service.total}টি${r.service.late ? ` · ${r.service.late}টি সময় পার` : ''}${r.service.open ? ` · ${r.service.open}টি এখনো খোলা` : ''}</span></h3>
          <div class="table-wrap"><table><tr><th>অনুরোধ</th><th class="num">মোট</th><th class="num">শেষ</th><th class="num">গড়ে নেওয়া</th><th class="num">গড়ে শেষ</th></tr>
          ${r.service.byType.map((x) => `<tr><td>${esc(x.name)}</td><td class="num">${x.count}</td><td class="num">${x.done}</td><td class="num">${x.avgTake != null ? x.avgTake + ' মিনিট' : '—'}</td><td class="num">${x.avgDone != null ? x.avgDone + ' মিনিট' : '—'}</td></tr>`).join('')}</table></div>
          ${r.service.byStaff.length ? `<h4 style="margin:12px 0 4px">কর্মী অনুযায়ী</h4><div class="table-wrap"><table><tr><th>কর্মী</th><th class="num">শেষ করেছেন</th><th class="num">গড়ে নেওয়া</th><th class="num">গড়ে শেষ</th></tr>
          ${r.service.byStaff.map((x) => `<tr><td>${esc(x.name)}</td><td class="num">${x.done}</td><td class="num">${x.avgTake != null ? x.avgTake + ' মিনিট' : '—'}</td><td class="num">${x.avgDone != null ? x.avgDone + ' মিনিট' : '—'}</td></tr>`).join('')}</table></div>` : ''}</div>` : ''}
        <div class="card"><h3>কোন টিভি কতক্ষণ অফলাইন ছিল</h3><div class="bar-chart">${r.offline.map((x) => `<div class="bar-row"><span>রুম ${esc(x.room)}</span><div class="b" style="width:${(x.minutes / maxOff) * 100}%;background:var(--bad)"></div><span class="v">${x.minutes >= 60 ? (x.minutes / 60).toFixed(1) + ' ঘণ্টা' : x.minutes + ' মিনিট'}</span></div>`).join('') || '<p class="muted">সব টিভি অনলাইন ছিল</p>'}</div></div>
      </div>
      ${can('checkin') ? `<form class="card" id="invf"><h3>আলাদা ইনভয়েস (চেক-আউট ছাড়া)</h3>
        <div class="grid2">
          <label>রুম<select name="room" id="inv-room" required>${rooms.map((x) => `<option value="${esc(x.number)}">${esc(x.number)}${x.guest_name ? ' — ' + esc(x.guest_name) : ''}</option>`).join('')}</select></label>
          <label>অতিথির নাম<input name="guestName" id="inv-guest"></label>
          <label>শুরু<input type="datetime-local" name="from" id="inv-from"></label>
          <label>শেষ<input type="datetime-local" name="to" id="inv-to"></label>
        </div>
        <div id="inv-orders" class="muted" style="margin:10px 0"></div>
        <label>অতিরিক্ত লাইন — প্রতি লাইনে: বিবরণ | পরিমাণ | দর (যেমন: রুম ভাড়া | 2 | 3500)
          <textarea name="extra" rows="3" placeholder="রুম ভাড়া | 2 | 3500&#10;লন্ড্রি | 1 | 300"></textarea></label>
        <div class="grid2"><label>ছাড়<span class="inline"><input type="number" name="discount" min="0" value="0"><select name="discountType"><option value="amount">৳ টাকা</option><option value="pct">% শতাংশ</option></select></span></label>
          <label>পেমেন্ট<select name="payment"><option value="">— বাছুন —</option>${Object.entries(PAY_NAMES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
          <label>নোট<input name="note" maxlength="300"></label></div>
        <div style="margin-top:12px"><button class="btn primary">ইনভয়েস তৈরি ও প্রিন্ট</button></div>
        <p class="muted">থাকার মাঝখানে বিল দিতে চাইলে। রুমের অপরিশোধিত রুম সার্ভিস অর্ডারগুলো নিজে থেকে যোগ হয়। চেক-আউটের বিল “চেক-আউট” পাতা থেকে করুন।</p>
      </form>` : ''}`;

    const setRange = (f, t) => { sessionStorage.setItem('repFrom', f); sessionStorage.setItem('repTo', t); go('reports'); };
    $('#rangef', el).onsubmit = (e) => { e.preventDefault(); const f = new FormData(e.target); if (f.get('to') < f.get('from')) { toast('শেষের তারিখ শুরুর আগে'); return; } setRange(f.get('from'), f.get('to')); };
    $$('[data-preset]', el).forEach((b) => { b.onclick = () => setRange(...rangePreset(b.dataset.preset)); });
    $('#rep-xlsx', el).onclick = () => { location.href = `/api/sales.xlsx?${q}&lang=${window.ADMIN_LANG || 'bn'}`; };
    $$('[data-print]', el).forEach((b) => { b.onclick = guard(async () => printInvoice((await api('/invoices/' + b.dataset.print)).invoice)); });
    $$('[data-share]', el).forEach((b) => { b.onclick = guard(async () => shareInvoice((await api('/invoices/' + b.dataset.share)).invoice, 'ইনভয়েস পাঠান')); });
    $$('[data-collect]', el).forEach((b) => { b.onclick = guard(async () => {
      const v = await dialog('বাকি আদায়', `<p>বাকি: <b>${taka(b.dataset.due)}</b></p>
        <label>টাকা (৳)<input type="number" name="amount" min="1" value="${b.dataset.due}" required></label>
        <label>কীভাবে<select name="method">${Object.entries(PAY_NAMES).filter(([k]) => k !== 'due').map(([k, x]) => `<option value="${k}">${x}</option>`).join('')}</select></label>`, 'আদায় করুন');
      if (!v) return;
      const r = await api(`/invoices/${b.dataset.collect}/payments`, { method: 'POST', body: { amount: Number(v.amount), method: v.method } });
      toast(r.invoice.due > 0 ? `✔ আদায় হয়েছে — এখনো বাকি ${taka(r.invoice.due)}` : '✔ পুরো বাকি আদায় হয়েছে');
      await shareInvoice(r.invoice, 'হালনাগাদ ইনভয়েস');
      go('reports');
    }); });
    const search = $('#inv-search', el);
    if (search) search.oninput = () => { const v = search.value.trim().toLowerCase(); $$('#inv-table tr[data-s]', el).forEach((tr) => { tr.style.display = !v || tr.dataset.s.includes(v) ? '' : 'none'; }); };

    $('#rep-pdf', el).onclick = guard(async () => {
      const st = document.createElement('style');
      st.textContent = '@page { size: A4 landscape; margin: 10mm; }';
      document.head.appendChild(st);
      const mc = (x) => `<td class="num">${taka(x.rent)}</td><td class="num">${taka(x.service)}</td><td class="num">${taka(x.other)}</td><td class="num">${taka(x.discount)}</td><td class="num">${taka(x.serviceCharge + x.vat)}</td><td class="num"><b>${taka(x.total)}</b></td>`;
      await printDoc('বিক্রির রিপোর্ট · SALES REPORT', `
        <table class="doc-meta"><tr><td>সময়কাল</td><td><b>${dOnly(Number(new Date(from + 'T00:00')))} → ${dOnly(Number(new Date(to + 'T00:00')))}</b></td><td>ইনভয়েস</td><td><b>${T.count}</b></td></tr>
          <tr><td>রুম ভাড়া</td><td>${taka(T.rent)}</td><td>রুম সার্ভিস</td><td>${taka(T.service)}</td></tr>
          <tr><td>অন্যান্য</td><td>${taka(T.other)}</td><td>ছাড়</td><td>− ${taka(T.discount)}</td></tr>
          <tr><td>ভ্যাট + সার্ভিস চার্জ</td><td>${taka(T.serviceCharge + T.vat)}</td><td>মোট বিক্রি</td><td><b>${taka(T.total)}</b></td></tr></table>
        <h3>রুম অনুযায়ী</h3><table class="doc-lines"><tr><th>রুম</th><th class="num">ইনভয়েস</th>${moneyHead}</tr>
          ${sales.byRoom.map((x) => `<tr><td>${esc(x.room)}</td><td class="num">${x.count}</td>${mc(x)}</tr>`).join('') || '<tr><td colspan="8">—</td></tr>'}
          <tr class="sum total"><td>মোট</td><td class="num">${T.count}</td>${mc(T)}</tr></table>
        <h3>অতিথি অনুযায়ী</h3><table class="doc-lines"><tr><th>অতিথি</th><th>রুম</th><th class="num">ইনভয়েস</th><th>তারিখ</th><th class="num">সর্বমোট</th></tr>
          ${sales.byGuest.map((g) => `<tr><td>${esc(g.guest)}</td><td>${esc(g.room)}</td><td class="num">${g.count}</td><td>${dOnly(g.first)}</td><td class="num">${taka(g.total)}</td></tr>`).join('') || '<tr><td colspan="5">—</td></tr>'}</table>
        <h3>সব ইনভয়েস</h3><table class="doc-lines"><tr><th>নম্বর</th><th>তারিখ</th><th>রুম</th><th>অতিথি</th>${moneyHead}<th>পেমেন্ট</th></tr>
          ${sales.invoices.map((i) => `<tr><td>${esc(i.label)}</td><td>${fmtDT(i.date)}</td><td>${esc(i.room)}</td><td>${esc(i.guest)}</td>${mc(i)}<td>${esc(pay(i.payment))}</td></tr>`).join('') || '<tr><td colspan="11">—</td></tr>'}</table>`);
      setTimeout(() => st.remove(), 1000);
    });

    const invf = $('#invf', el);
    if (!invf) return;
    const loadDraft = guard(async (keepDates) => {
      const room = $('#inv-room', el).value;
      if (!room) return;
      const dq = new URLSearchParams({ room });
      if (keepDates && $('#inv-from', el).value) dq.set('from', Number(new Date($('#inv-from', el).value)));
      if (keepDates && $('#inv-to', el).value) dq.set('to', Number(new Date($('#inv-to', el).value)) + 59999);
      const d = await api('/invoice-draft?' + dq);
      if (!keepDates) { $('#inv-from', el).value = toLocal(d.from); $('#inv-to', el).value = toLocal(d.to); $('#inv-guest', el).value = d.guestName; }
      $('#inv-orders', el).innerHTML = d.lines.length
        ? 'রুম সার্ভিস: ' + d.lines.map((l) => `${l.qty}× ${esc(l.desc)} = ${taka(l.amount)}`).join(', ') + ` — মোট ${taka(d.lines.reduce((t, l) => t + l.amount, 0))}`
        : 'এই সময়ে অপরিশোধিত রুম সার্ভিস অর্ডার নেই।';
    });
    $('#inv-room', el).onchange = () => loadDraft(false);
    $('#inv-from', el).onchange = () => loadDraft(true);
    $('#inv-to', el).onchange = () => loadDraft(true);
    loadDraft(false);
    invf.onsubmit = guard(async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target).entries());
      const extra = f.extra.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((p2) => p2[0])
        .map(([desc, qty, price]) => ({ desc, qty: Number(qty) || 1, price: Number(price) || 0 }));
      const r2 = await api('/invoices', { method: 'POST', body: {
        room: f.room, guestName: f.guestName, from: f.from ? new Date(f.from).toISOString() : null,
        to: f.to ? new Date(Number(new Date(f.to)) + 59999).toISOString() : null, // the box shows minutes: include the whole minute
        extra, discount: Number(f.discount) || 0, discountType: f.discountType, payment: f.payment, note: f.note } });
      toast(`✔ ${r2.invoice.label} তৈরি হয়েছে`);
      await printInvoice(r2.invoice);
      go('reports');
    });
  }

  const PERM_NAMES = {
    dashboard: ['ড্যাশবোর্ড', 'রুম, টিভি আর অতিথির অবস্থা দেখা', 'স্ক্রিনগুলোর অবস্থা দেখা'],
    queue: ['টোকেন ডিসপ্লে', 'কাউন্টারে পরের টোকেন ডাকা (শুধু সাইনেজ)', 'কাউন্টারে পরের টোকেন ডাকা'],
    checkin: ['চেক-ইন ও চেক-আউট', 'অতিথি তোলা, চেক-আউটের বিল ও ইনভয়েস'],
    'orders.view': ['অর্ডার দেখা', 'রুম সার্ভিস অর্ডার দেখা ও বিল প্রিন্ট'],
    'orders.manage': ['অর্ডার সামলানো', 'অর্ডারের অবস্থা বদলানো, বাতিল'],
    notices: ['বার্তা ও নোটিশ', 'টিভিতে নোটিশ পাঠানো'],
    menu: ['রুম সার্ভিস মেনু', 'খাবার, দাম ও ছবি বদলানো'],
    content: ['কনটেন্ট', 'হোটেলের তথ্য, Wi-Fi, প্রোমো, রুমের তালিকা', 'প্রতিষ্ঠানের নাম, লোগো, আবহাওয়া, স্ক্রিনের তালিকা'],
    tv: ['টিভি নিয়ন্ত্রণ', 'টিভি রিস্টার্ট, পিন, আপডেট'],
    reports: ['রিপোর্ট ও বিক্রির হিসাব', 'বিক্রি, ইনভয়েস, এক্সেল ও পিডিএফ'],
    housekeeping: ['হাউসকিপিং', 'অতিথির সেবা অনুরোধ, রুম পরিষ্কারের অবস্থা'],
    users: ['ইউজার ও লগ', 'ইউজার তৈরি ও কাজের লগ দেখা']
  };

  // the activity log in words: hotel actions for hotels, screen words for signage / showroom accounts
  const ACTIONS = {
    'login': 'লগইন', 'logout': 'লগআউট', 'content.update': 'কনটেন্ট সেভ', 'signage.save': 'প্লেলিস্ট / স্ক্রিন সেটিং সেভ', 'media.upload': 'ফাইল আপলোড',
    'room.save': ['রুম যোগ / বদল', 'স্ক্রিন যোগ / বদল'], 'room.delete': ['রুম মোছা', 'স্ক্রিন মোছা'],
    'notice.create': 'নোটিশ পাঠানো', 'notice.delete': 'নোটিশ মোছা', 'user.create': 'নতুন ইউজার', 'user.update': 'ইউজার বদল',
    'password.change': 'পাসওয়ার্ড বদল', 'login.failed': 'ভুল পাসওয়ার্ডে লগইনের চেষ্টা', 'tv.settings': ['টিভি সেটিং সেভ', 'স্ক্রিন সেটিং সেভ'],
    'tv.apk.upload': 'APK আপলোড', 'hotel.delete': 'কাস্টমার মোছা', 'hotel.create': ['অ্যাকাউন্ট তৈরি', 'অ্যাকাউন্ট তৈরি'], 'hotel.update': 'অ্যাকাউন্ট বদল', 'hotel.payment': 'পেমেন্ট',
    'menu.save': 'মেনু সেভ', 'menu.delete': 'মেনু মোছা', 'order.status': 'অর্ডারের অবস্থা', 'checkin': 'চেক-ইন', 'checkout': 'চেক-আউট',
    'booking.create': 'বুকিং', 'booking.update': 'বুকিং বদল', 'booking.checkin': 'বুকিং থেকে চেক-ইন', 'invoice.create': 'ইনভয়েস',
    'payment.add': 'পেমেন্ট যোগ', 'payment.delete': 'পেমেন্ট মোছা', 'room.hk': 'রুমের পরিষ্কারের অবস্থা', 'service.create': 'সেবা অনুরোধ',
    'service.settings': 'সেবার সেটিং', 'backup.download': 'ব্যাকআপ ডাউনলোড', 'backup.cloud': 'ক্লাউড ব্যাকআপ', 'backup.restore': 'ব্যাকআপ ফেরত',
    'token.create': 'টিভি টোকেন তৈরি', 'token.activate': 'টিভি টোকেন চালু', 'token.limit': 'টোকেনের সীমা',
    'tv.reload': 'রিলোডের নির্দেশ', 'tv.restart': 'রিস্টার্টের নির্দেশ', 'tv.update': 'আপডেটের নির্দেশ', 'tv.screenOff': 'পর্দা বন্ধের নির্দেশ',
    'tv.screenOn': 'পর্দা চালুর নির্দেশ', 'tv.screenshot': 'স্ক্রিনশট', 'tv.usbOff': 'সার্ভারের কন্টেন্টে ফেরানোর নির্দেশ', 'signage.usbExport': 'পেনড্রাইভের ফাইল নামানো', 'tv.identify': 'স্ক্রিন নম্বর দেখানো', 'tv.clearGuestData': 'অতিথির লগইন মোছা'
  };
  const actionName = (a) => { const v = ACTIONS[a]; return v == null ? a : Array.isArray(v) ? v[isHotel() ? 0 : 1] : v; };
  // details: {"rooms":["1"]} → "rooms: 1"; screen accounts read "স্ক্রিন" for rooms
  const detailText = (d) => {
    let o; try { o = JSON.parse(d); } catch (e) { return d || ''; }
    if (!o || typeof o !== 'object') return String(o == null ? '' : o);
    // a list of things (a list of playlists, ...) reads as how many; a list of words as the words
    const val = (v) => Array.isArray(v) ? (v.some((x) => x && typeof x === 'object') ? String(v.length) : v.join(', ')) : v && typeof v === 'object' ? Object.keys(v).join(', ') : v;
    if (Array.isArray(o)) return String(val(o));
    return Object.keys(o).map((k) => {
      const name = /^(rooms?|room_number|number)$/.test(k) ? (isHotel() ? 'রুম' : 'স্ক্রিন') : k;
      return name + ': ' + val(o[k]);
    }).join(' · ');
  };

  async function pageUsers(el) {
    const [{ users, roleDefaults, allPerms }, { log }] = await Promise.all([api('/users'), api('/audit')]);
    const boss = me.role === 'manager' || isSuper();
    const trn = window.adminTr || ((x) => x); // English mode: translate each name before joining them
    const permList = (u) => (u.role === 'manager' ? 'সব অনুমতি' : u.perms.map((p) => trn(PERM_NAMES[p] ? PERM_NAMES[p][0] : p)).join(', '));
    el.innerHTML = `<h2>ইউজার ও লগ</h2>
      <div class="toolbar"><button class="btn primary" id="uadd">+ নতুন ইউজার</button>
        <span class="muted">নতুন ইউজার তৈরির সময় ঠিক করে দিন সে কোন কোন পাতা দেখতে ও কী কী করতে পারবে।</span></div>
      <div class="card table-wrap"><table><tr><th>ইউজারনেম</th><th>নাম</th><th>রোল</th><th>অনুমতি</th><th>অবস্থা</th><th></th></tr>
        ${users.map((u) => `<tr><td>${esc(u.username)}</td><td>${esc(u.display_name)}</td><td>${roleName(u.role)}</td>
          <td class="muted" style="font-size:12.5px;max-width:340px">${esc(permList(u))}</td>
          <td>${u.active ? '<span class="pill p-ok">চালু</span>' : '<span class="pill p-mute">বন্ধ</span>'}</td>
          <td>${!boss && u.role === 'manager' ? '' : `<button class="btn sm" data-u="${u.id}">বদলান</button>`}</td></tr>`).join('')}</table></div>
      <div class="card table-wrap"><h3>কে কখন কী বদলালেন (শেষ ৩০০)</h3><table><tr><th>সময়</th><th>ইউজার</th><th>কাজ</th><th>বিস্তারিত</th></tr>
        ${log.map((l) => `<tr><td>${dt(l.at)}</td><td>${esc(l.username || '')}</td><td>${esc(actionName(l.action))}</td><td class="muted" style="font-size:12px;word-break:break-all">${esc(detailText(l.detail))}</td></tr>`).join('')}</table></div>`;
    const roles = Object.entries(ROLES).filter(([k]) => boss || k !== 'manager');
    const edit = guard(async (u) => {
      const startRole = u?.role || 'reception';
      const pending = dialog(u ? `ইউজার: ${u.username}` : 'নতুন ইউজার', `
        ${u ? '' : '<label>ইউজারনেম<input name="username" required pattern="[a-zA-Z0-9_.\\-]{3,30}"></label>'}
        <label>নাম<input name="displayName" value="${esc(u?.display_name || '')}"></label>
        <label>রোল (শুরুর অনুমতি ঠিক করে দেয়)<select name="role" id="u-role">${roles.map(([k, v]) => `<option value="${k}" ${k === startRole ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <fieldset class="perm-box" id="u-perms"><legend>এই ইউজার কী কী পারবে</legend>
          ${allPerms.map((p) => `<label class="perm"><input type="checkbox" value="${p}">
            <span><b>${esc(PERM_NAMES[p]?.[0] || p)}</b><small>${esc((!isHotel() && PERM_NAMES[p]?.[2]) || PERM_NAMES[p]?.[1] || '')}</small></span></label>`).join('')}
          <p class="muted" id="u-mgr-note">ম্যানেজার / মালিক সব কিছু পারেন।</p>
        </fieldset>
        <label>${u ? 'নতুন পাসওয়ার্ড (খালি = বদলাবে না)' : 'পাসওয়ার্ড'}<input type="password" name="password" minlength="6" ${u ? '' : 'required'}></label>
        ${u ? `<label><span><input type="checkbox" name="active" style="width:auto" ${u.active ? 'checked' : ''}> চালু</span></label>` : ''}`);
      const roleSel = $('#u-role');
      const boxes = $$('#u-perms input[type=checkbox]');
      const setPerms = (list) => boxes.forEach((b) => { b.checked = list.includes('*') || list.includes(b.value); });
      const syncRole = () => {
        const mgr = roleSel.value === 'manager';
        boxes.forEach((b) => { b.disabled = mgr || (!boss && b.value === 'users'); if (mgr) b.checked = true; });
        $('#u-mgr-note').style.display = mgr ? '' : 'none';
      };
      setPerms(u ? u.perms : roleDefaults[startRole] || []);
      syncRole();
      roleSel.onchange = () => { setPerms(roleDefaults[roleSel.value] || []); syncRole(); };
      // Read the boxes before the dialog closes (closing does not clear them, but the form is re-used).
      let chosen = [];
      $('#dlg').addEventListener('close', () => { chosen = boxes.filter((b) => b.checked && !b.disabled).map((b) => b.value); }, { once: true, capture: true });
      const v = await pending;
      if (!v) return;
      if (v.role !== 'manager' && !chosen.length) { toast('অন্তত একটা অনুমতি দিন'); return; }
      await api('/users', { method: 'POST', body: { id: u?.id, ...v, perms: v.role === 'manager' ? undefined : chosen, active: u ? !!v.active : true } });
      toast('✔ সেভ হয়েছে');
      go('users');
    });
    $('#uadd', el).onclick = () => edit(null);
    $$('[data-u]', el).forEach((b) => { b.onclick = () => edit(users.find((u) => u.id === Number(b.dataset.u))); });
  }

  // ---------------------------------------------------------------- boot
  api('/me').then(() => start()).catch(() => showLogin());
})();
