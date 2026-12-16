/* REL Stock Display — Layout 2 (brand columns).
 * The Android app fetches the Google Sheet and calls:
 *   window.onConfig(isConfigured)
 *   window.onSheetData({stock, ticker, settings, fetchedAt}, fromCache)
 *   window.onFetchError(message)
 *   window.onOkPress(count, needed)
 */
(function () {
  'use strict';

  var BRANDS = [
    { key: 'RANGS', color: '#C8102E' },
    { key: 'DAEWOO', color: '#1D4ED8' },
    { key: 'SONY', color: '#1F2937' },
    { key: 'LG', color: '#A50034' },
    { key: 'TCL', color: '#D9480F' }
  ];
  var EXTRA_COLORS = ['#047857', '#6D28D9', '#0E7490', '#B45309', '#374151'];

  var DEFAULTS = {
    board_title: 'ফিনিশড গুডস স্টক বোর্ড',
    factory_name: 'REL TV Factory',
    show_welcome: 'YES',
    welcome_title: 'আজকের বিশেষ অতিথি',
    guest_name: '',
    guest_org: '',
    ticker_label: 'নোটিশ',
    ticker_speed: '120',
    low_stock: '50'
  };

  var $ = function (id) { return document.getElementById(id); };
  var state = { lastOk: 0, tickerKey: '', configured: true };

  // ---------- scaling: design is 1920x1080 ----------
  function fit() {
    var s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    var st = $('stage');
    st.style.transform = 'scale(' + s + ')';
    st.style.left = ((window.innerWidth - 1920 * s) / 2) + 'px';
    st.style.top = ((window.innerHeight - 1080 * s) / 2) + 'px';
  }
  window.addEventListener('resize', function () { fit(); layoutRows(); restartTicker(true); });

  // ---------- clock ----------
  var dateFmt;
  try { dateFmt = new Intl.DateTimeFormat('bn-BD', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { dateFmt = null; }
  function fmtTime(d) {
    var h = d.getHours(), m = d.getMinutes(), ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return h + ':' + (m < 10 ? '0' : '') + m + ' ' + ap;
  }
  function tick() {
    var d = new Date();
    $('time').textContent = fmtTime(d);
    $('date').textContent = dateFmt ? dateFmt.format(d) : d.toDateString();
  }

  // ---------- CSV ----------
  function parseCsv(text) {
    // A quote only opens a quoted cell at the start of the cell, so 32" HD works unquoted.
    var rows = [], row = [], cell = '', i = 0, q = false, started = false, c;
    text = String(text || '').replace(/^﻿/, '');
    while (i < text.length) {
      c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') { cell += '"'; i++; } else { q = false; }
        } else { cell += c; }
      } else if (c === '"' && cell === '' && !started) { q = true; started = true; }
      else if (c === ',') { row.push(cell); cell = ''; started = false; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = ''; started = false;
      } else { cell += c; started = true; }
      i++;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.map(function (r) { return r.map(function (x) { return x.trim(); }); })
      .filter(function (r) { return r.some(function (x) { return x !== ''; }); });
  }

  var BN_DIGITS = '০১২৩৪৫৬৭৮৯';
  function toNumber(s) {
    s = String(s || '').replace(/[০-৯]/g, function (d) { return BN_DIGITS.indexOf(d); }).replace(/[,\s]/g, '');
    var n = parseFloat(s);
    return isFinite(n) ? Math.round(n) : 0;
  }
  function fmtNum(n) { return n.toLocaleString('en-US'); }
  function norm(s) { return String(s || '').toLowerCase().replace(/[\s_\-]/g, ''); }

  function findCol(header, names, fallback) {
    for (var i = 0; i < header.length; i++) {
      var h = norm(header[i]);
      for (var j = 0; j < names.length; j++) if (h === names[j] || h.indexOf(names[j]) === 0) return i;
    }
    return fallback;
  }

  // ---------- sheet tabs ----------
  function parseStock(csv) {
    var rows = parseCsv(csv);
    if (!rows.length) return [];
    var h = rows[0];
    var cb = findCol(h, ['brand', 'ব্র্যান্ড', 'ব্রান্ড'], 0);
    var cm = findCol(h, ['model', 'মডেল', 'size', 'সাইজ'], 1);
    var cq = findCol(h, ['qty', 'quantity', 'stock', 'স্টক', 'পরিমাণ', 'সংখ্যা'], 2);
    var out = [];
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i], brand = (r[cb] || '').trim();
      if (!brand) continue;
      out.push({ brand: brand, model: r[cm] || '', qty: toNumber(r[cq]) });
    }
    return out;
  }

  function parseTicker(csv) {
    var rows = parseCsv(csv);
    return rows.slice(1).map(function (r) { return r[0]; }).filter(Boolean);
  }

  function parseSettings(csv) {
    var rows = parseCsv(csv), out = {}, k;
    for (k in DEFAULTS) out[k] = DEFAULTS[k];
    if (!rows.length) return out;
    var header = rows[0].map(norm);
    var known = Object.keys(DEFAULTS).map(norm);
    var horizontal = header.some(function (h) { return known.indexOf(h) >= 0; });
    function set(key, val) {
      var nk = norm(key);
      for (var d in DEFAULTS) if (norm(d) === nk && val !== undefined && val !== '') out[d] = val;
    }
    if (horizontal) {
      // Row 1 = setting names, row 2 = values (one column per setting).
      var vals = rows[1] || [];
      rows[0].forEach(function (key, i) { set(key, vals[i]); });
    } else {
      // Column A = setting name, column B = value.
      rows.forEach(function (r) { set(r[0], r[1]); });
    }
    return out;
  }

  function isYes(v) { return /^(y|yes|true|1|হ্যাঁ|হা|on)$/i.test(String(v).trim()); }

  // ---------- render ----------
  function brandInfo(name, extraIndex) {
    var up = name.toUpperCase();
    for (var i = 0; i < BRANDS.length; i++) if (BRANDS[i].key === up) return { order: i, color: BRANDS[i].color };
    return { order: 100 + extraIndex, color: EXTRA_COLORS[extraIndex % EXTRA_COLORS.length] };
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function renderColumns(items, lowLimit) {
    var groups = {}, order = [];
    items.forEach(function (it) {
      var key = it.brand.toUpperCase();
      if (!groups[key]) { groups[key] = { name: key, items: [], total: 0 }; order.push(key); }
      groups[key].items.push(it);
      groups[key].total += it.qty;
    });
    // Always show the five house brands, even with no rows yet.
    BRANDS.forEach(function (b) { if (!groups[b.key]) { groups[b.key] = { name: b.key, items: [], total: 0 }; order.push(b.key); } });

    var extra = 0;
    var list = order.map(function (k) {
      var g = groups[k], info = brandInfo(k, BRANDS.some(function (b) { return b.key === k; }) ? 0 : extra++);
      g.order = info.order; g.color = info.color;
      return g;
    }).sort(function (a, b) { return a.order - b.order; });

    var cols = $('cols');
    cols.innerHTML = '';
    cols.style.gridTemplateColumns = 'repeat(' + list.length + ', minmax(0, 1fr))';
    var grand = 0;
    list.forEach(function (g) {
      grand += g.total;
      var col = el('section', 'col');
      var head = el('div', 'col-head');
      head.style.background = g.color;
      head.appendChild(el('div', 'col-name', g.name));
      var tot = el('div', 'col-total');
      tot.appendChild(document.createTextNode('মোট '));
      tot.appendChild(el('b', 'num', fmtNum(g.total)));
      tot.appendChild(document.createTextNode(' পিস'));
      head.appendChild(tot);
      col.appendChild(head);

      var body = el('div', 'col-body');
      var inner = el('div', 'col-inner');
      if (!g.items.length) inner.appendChild(el('div', 'empty', 'কোনো তথ্য নেই'));
      g.items.forEach(function (it) {
        var row = el('div', 'row' + (it.qty <= lowLimit ? ' low' : ''));
        row.appendChild(el('span', 'm', it.model));
        row.appendChild(el('span', 'q num', fmtNum(it.qty)));
        inner.appendChild(row);
      });
      body.appendChild(inner);
      col.appendChild(body);
      cols.appendChild(col);
    });
    $('grandTotal').textContent = fmtNum(grand);
    layoutRows();
  }

  // Fit rows to the column height; columns with too many rows scroll slowly up and down.
  function layoutRows() {
    var cols = $('cols');
    var bodies = cols.querySelectorAll('.col-body');
    if (!bodies.length) return;
    var avail = bodies[0].clientHeight - 8;
    var maxRows = 1;
    bodies.forEach(function (b) { maxRows = Math.max(maxRows, b.querySelectorAll('.row').length); });
    var rowH = Math.max(40, Math.min(66, Math.floor(avail / maxRows)));
    cols.style.setProperty('--row-h', rowH + 'px');
    cols.style.setProperty('--model-fs', Math.round(rowH * 0.4) + 'px');
    cols.style.setProperty('--qty-fs', Math.round(rowH * 0.48) + 'px');
    bodies.forEach(function (b) {
      var inner = b.firstChild;
      if (inner._anim) { inner._anim.cancel(); inner._anim = null; }
      var over = inner.scrollHeight - avail;
      if (over > 4 && inner.animate) {
        var ms = Math.max(8000, over * 60);
        inner._anim = inner.animate([
          { transform: 'translateY(0)', offset: 0 },
          { transform: 'translateY(0)', offset: 0.2 },
          { transform: 'translateY(-' + over + 'px)', offset: 0.8 },
          { transform: 'translateY(-' + over + 'px)', offset: 1 }
        ], { duration: ms * 1.6, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
      }
    });
  }

  // ---------- ticker ----------
  var tickerAnim = null, tickerSpeed = 120;
  function setTicker(lines, label, speed) {
    $('tickerLabel').textContent = label;
    tickerSpeed = Math.max(30, Math.min(600, toNumber(speed) || 120));
    var key = lines.join('\u0001') + '|' + tickerSpeed;
    if (key === state.tickerKey) return;
    state.tickerKey = key;
    var t = $('tickerText');
    t.innerHTML = '';
    if (!lines.length) lines = ['REL TV Factory'];
    lines.forEach(function (line, i) {
      if (i) t.appendChild(el('span', 'sep', '◆'));
      t.appendChild(el('span', '', line));
    });
    restartTicker(false);
  }
  function restartTicker() {
    var t = $('tickerText'), track = t.parentNode;
    if (tickerAnim) { tickerAnim.cancel(); tickerAnim = null; }
    var from = track.clientWidth, to = -t.scrollWidth;
    if (!t.animate) return;
    tickerAnim = t.animate(
      [{ transform: 'translateX(' + from + 'px)' }, { transform: 'translateX(' + to + 'px)' }],
      { duration: (from - to) / tickerSpeed * 1000, iterations: Infinity, easing: 'linear' });
  }

  // ---------- status ----------
  function setStatus(ok, text) {
    $('status').className = 'status' + (ok ? '' : ' warn');
    $('statusText').textContent = text;
  }

  // ---------- bridge from Android ----------
  window.onConfig = function (configured) {
    state.configured = !!configured;
    $('setup').hidden = state.configured;
    if (!configured) setStatus(false, 'সেটআপ দরকার');
  };

  window.onSheetData = function (data, fromCache) {
    var items = parseStock(data.stock);
    var cfg = parseSettings(data.settings);
    $('boardTitle').textContent = cfg.board_title;
    $('factory').textContent = cfg.factory_name;
    var showWelcome = isYes(cfg.show_welcome);
    $('welcome').hidden = !showWelcome;
    $('welcomeTitle').textContent = cfg.welcome_title;
    $('guestName').textContent = cfg.guest_name || 'অতিথি';
    $('guestOrg').textContent = cfg.guest_org;
    renderColumns(items, toNumber(cfg.low_stock));
    setTicker(parseTicker(data.ticker), cfg.ticker_label, cfg.ticker_speed);
    var when = fmtTime(new Date(data.fetchedAt || Date.now()));
    if (fromCache) setStatus(false, 'সংযোগ হচ্ছে… (শেষ তথ্য ' + when + ')');
    else { state.lastOk = data.fetchedAt; setStatus(true, 'শেষ আপডেট ' + when); }
  };

  window.onFetchError = function () {
    var when = state.lastOk ? fmtTime(new Date(state.lastOk)) : '';
    setStatus(false, when ? 'অফলাইন — শেষ আপডেট ' + when : 'শিট পড়া যাচ্ছে না');
  };

  var hintTimer;
  window.onOkPress = function (count, needed) {
    var h = $('hint');
    var bn = function (n) { return String(n).replace(/\d/g, function (d) { return BN_DIGITS[d]; }); };
    h.textContent = 'সেটিংস খুলতে আরও ' + bn(needed - count) + ' বার OK চাপুন';
    h.className = 'hint show';
    clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { h.className = 'hint'; }, 1500);
  };

  // ---------- start ----------
  fit();
  tick();
  setInterval(tick, 1000);
  renderColumns([], 50);
  setTicker([], DEFAULTS.ticker_label, DEFAULTS.ticker_speed);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { layoutRows(); restartTicker(); });

  // Opened in a normal browser (not the app)? Show sample data so the layout can be checked.
  if (!/; wv\)/.test(navigator.userAgent) && location.search.indexOf('demo') >= 0) {
    window.onSheetData({
      stock: 'Brand,Model,Qty\nRangs,24" HD,180\nRangs,32" HD Smart,420\nRangs,43" FHD,380\nRangs,50" 4K,240\nRangs,55" 4K,160\nRangs,65" 4K,40\n' +
             'Daewoo,24" HD,150\nDaewoo,32" HD,300\nDaewoo,43" FHD,220\nDaewoo,50" 4K,130\nDaewoo,55" 4K,60\n' +
             'Sony,32" HD,190\nSony,43" FHD,260\nSony,50" 4K,230\nSony,55" 4K,210\nSony,65" 4K,12\nSony,75" 4K,30\n' +
             'LG,32" HD,240\nLG,43" FHD,450\nLG,50" 4K,200\nLG,55" 4K,290\nLG,65" OLED,45\nLG,75" 4K,85\n' +
             'TCL,32" HD,280\nTCL,43" FHD,310\nTCL,50" QLED,330\nTCL,55" QLED,190\nTCL,65" QLED,95',
      ticker: 'Message\nআজ বিকেল ৪টায় TCL শিপমেন্ট লোড হবে\nসবাই সেফটি শু পরিধান করুন\nRangs 43" নতুন লট এসেছে',
      settings: 'guest_name,guest_org\nজনাব [অতিথির নাম],[প্রতিষ্ঠানের নাম]',
      fetchedAt: Date.now()
    }, false);
  }
})();
