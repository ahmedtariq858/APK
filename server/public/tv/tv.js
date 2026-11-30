/* built from server/tv-src/tv.js — edit that file, then: npm run build:tv */
var __defProp = Object.defineProperty;
var __defProps = Object.defineProperties;
var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __propIsEnum = Object.prototype.propertyIsEnumerable;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __spreadValues = (a, b) => {
  for (var prop in b || (b = {}))
    if (__hasOwnProp.call(b, prop))
      __defNormalProp(a, prop, b[prop]);
  if (__getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(b)) {
      if (__propIsEnum.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    }
  return a;
};
var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
var __async = (__this, __arguments, generator) => {
  return new Promise((resolve, reject) => {
    var fulfilled = (value) => {
      try {
        step(generator.next(value));
      } catch (e) {
        reject(e);
      }
    };
    var rejected = (value) => {
      try {
        step(generator.throw(value));
      } catch (e) {
        reject(e);
      }
    };
    var step = (x) => x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
    step((generator = generator.apply(__this, __arguments)).next());
  });
};
(function() {
  "use strict";
  if (!Object.entries) Object.entries = (o) => Object.keys(o).map((k) => [k, o[k]]);
  if (!Object.values) Object.values = (o) => Object.keys(o).map((k) => o[k]);
  if (!String.prototype.padStart) {
    String.prototype.padStart = function(n, c) {
      let s = String(this);
      c = c == null ? " " : String(c);
      while (s.length < n) s = c + s;
      return s.slice(-Math.max(n, String(this).length));
    };
  }
  if (window.NodeList && !NodeList.prototype.forEach) NodeList.prototype.forEach = Array.prototype.forEach;
  const qs = (o) => Object.keys(o).map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(o[k] == null ? "" : o[k])).join("&");
  const A = window.Android || null;
  const useBridgeStore = !!(A && A.storeGet);
  const store = {
    get(k, d) {
      try {
        const v = useBridgeStore ? A.storeGet(k) : localStorage.getItem("htv." + k);
        return v == null || v === "" ? d : JSON.parse(v);
      } catch (e) {
        return d;
      }
    },
    set(k, v) {
      try {
        if (useBridgeStore) A.storeSet(k, JSON.stringify(v));
        else localStorage.setItem("htv." + k, JSON.stringify(v));
      } catch (e) {
      }
    },
    del(k) {
      try {
        if (useBridgeStore) A.storeSet(k, "");
        else localStorage.removeItem("htv." + k);
      } catch (e) {
      }
    }
  };
  function loadConfig() {
    if (A) {
      try {
        return JSON.parse(A.getConfig());
      } catch (e) {
      }
    }
    const q = new URLSearchParams(location.search);
    let id = store.get("browserId");
    if (!id) {
      id = "browser-" + Math.random().toString(36).slice(2, 10);
      store.set("browserId", id);
    }
    return {
      serverUrl: location.protocol.startsWith("http") ? location.origin : "",
      room: q.get("room") || store.get("browserRoom", "101"),
      hotelCode: q.get("hotel") || store.get("browserHotel", ""),
      deviceId: id,
      versionName: "web",
      versionCode: 0,
      model: navigator.userAgent.slice(0, 60),
      isDeviceOwner: false,
      ip: "",
      standalone: q.get("standalone") === "1"
      // browser test of a TV that is its own server
    };
  }
  let cfg = loadConfig();
  const apiBase = () => (cfg.serverUrl || "").replace(/\/+$/, "");
  const T = {
    bn: {
      welcome: "\u09B8\u09CD\u09AC\u09BE\u0997\u09A4\u09AE",
      guestDefault: "\u09B8\u09AE\u09CD\u09AE\u09BE\u09A8\u09BF\u09A4 \u0985\u09A4\u09BF\u09A5\u09BF",
      room: "\u09B0\u09C1\u09AE",
      wifi: "Wi-Fi",
      password: "\u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1",
      checkout: "\u099A\u09C7\u0995-\u0986\u0989\u099F",
      liveTv: "\u09B2\u09BE\u0987\u09AD \u099F\u09BF\u09AD\u09BF",
      roomService: "\u09B0\u09C1\u09AE \u09B8\u09BE\u09B0\u09CD\u09AD\u09BF\u09B8",
      services: "\u09B9\u09CB\u099F\u09C7\u09B2 \u09B8\u09C7\u09AC\u09BE",
      nearby: "\u0986\u09B6\u09AA\u09BE\u09B6\u09C7 \u0998\u09C1\u09B0\u09C1\u09A8",
      language: "English",
      settings: "\u09B8\u09C7\u099F\u09BF\u0982\u09B8",
      back: "Back \u099A\u09BE\u09AA\u09B2\u09C7 \u09AB\u09BF\u09B0\u09C7 \u09AF\u09BE\u09AC\u09C7\u09A8",
      notice: "\u09A8\u09CB\u099F\u09BF\u09B6",
      ok: "\u09A0\u09BF\u0995 \u0986\u099B\u09C7",
      cart: "\u0986\u09AA\u09A8\u09BE\u09B0 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0",
      total: "\u09AE\u09CB\u099F",
      send: "\u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u09AA\u09BE\u09A0\u09BE\u09A8",
      emptyCart: "\u0996\u09BE\u09AC\u09BE\u09B0 \u09AC\u09C7\u099B\u09C7 + \u099A\u09BE\u09AA\u09C1\u09A8",
      myOrders: "\u0986\u0997\u09C7\u09B0 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0",
      noOrders: "\u098F\u0996\u09A8\u09CB \u0995\u09CB\u09A8\u09CB \u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u09A8\u09C7\u0987",
      unavailable: "\u098F\u0996\u09A8 \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u099A\u09CD\u099B\u09C7 \u09A8\u09BE",
      sent: "\u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u09AA\u09BE\u09A0\u09BE\u09A8\u09CB \u09B9\u09AF\u09BC\u09C7\u099B\u09C7",
      queued: "\u09B8\u0982\u09AF\u09CB\u0997 \u09A8\u09C7\u0987 \u2014 \u09B8\u0982\u09AF\u09CB\u0997 \u09AB\u09BF\u09B0\u09B2\u09C7 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u09A8\u09BF\u099C\u09C7 \u099A\u09B2\u09C7 \u09AF\u09BE\u09AC\u09C7",
      st_new: "\u09A8\u09A4\u09C1\u09A8",
      st_preparing: "\u09A4\u09C8\u09B0\u09BF \u09B9\u099A\u09CD\u099B\u09C7",
      st_delivered: "\u09AA\u09CC\u0981\u099B\u09BE\u09A8\u09CB \u09B9\u09AF\u09BC\u09C7\u099B\u09C7",
      st_cancelled: "\u09AC\u09BE\u09A4\u09BF\u09B2",
      st_pending: "\u09AA\u09BE\u09A0\u09BE\u09A8\u09CB\u09B0 \u0985\u09AA\u09C7\u0995\u09CD\u09B7\u09BE\u09AF\u09BC",
      reception: "\u09B0\u09BF\u09B8\u09C7\u09AA\u09B6\u09A8",
      distance: "\u09A6\u09C2\u09B0\u09A4\u09CD\u09AC",
      noApp: "\u098F\u0987 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u0985\u09CD\u09AF\u09BE\u09AA\u099F\u09BF \u09AA\u09BE\u0993\u09AF\u09BC\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF",
      pinTitle: "\u099F\u09BF\u09AD\u09BF-\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8",
      pinHint: "\u09EA \u0985\u0999\u09CD\u0995\u09C7\u09B0 \u09AA\u09BF\u09A8 \u09A6\u09BF\u09A8",
      pinWrong: "\u09AA\u09BF\u09A8 \u09AD\u09C1\u09B2 \u2014 \u0986\u09B0 {n} \u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09BE \u09AF\u09BE\u09AC\u09C7",
      pinLocked: "\u09EB \u09AC\u09BE\u09B0 \u09AD\u09C1\u09B2 \u09B9\u09AF\u09BC\u09C7\u099B\u09C7\u0964 {m} \u09AE\u09BF\u09A8\u09BF\u099F \u09AA\u09B0\u09C7 \u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8",
      channels: "\u099A\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2",
      noChannels: "\u0995\u09CB\u09A8\u09CB \u099A\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \u09AF\u09CB\u0997 \u0995\u09B0\u09BE \u09B9\u09AF\u09BC\u09A8\u09BF",
      chooseInput: "\u0987\u09A8\u09AA\u09C1\u099F \u09AC\u09BE\u099B\u09C1\u09A8",
      tvChannels: "\u099F\u09BF\u09AD\u09BF \u099A\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2",
      sourceMenu: "\u099F\u09BF\u09AD\u09BF\u09B0 Source \u09AE\u09C7\u09A8\u09C1",
      moreInputs: "\u0986\u09B0\u0993 \u0987\u09A8\u09AA\u09C1\u099F (HDMI, AV)",
      inputHint: "\u09A1\u09BF\u09B6 \u09AC\u09BE \u09B8\u09C7\u099F-\u099F\u09AA \u09AC\u0995\u09CD\u09B8 \u09B8\u09BE\u09A7\u09BE\u09B0\u09A3\u09A4 HDMI-\u09A4\u09C7 \u09A5\u09BE\u0995\u09C7",
      noInputs: "\u098F\u0987 \u099F\u09BF\u09AD\u09BF \u0987\u09A8\u09AA\u09C1\u099F\u09C7\u09B0 \u09A4\u09BE\u09B2\u09BF\u0995\u09BE \u09A6\u09C7\u09AF\u09BC \u09A8\u09BE \u2014 Source \u09AE\u09C7\u09A8\u09C1 \u09A5\u09C7\u0995\u09C7 \u09AC\u09BE\u099B\u09C1\u09A8",
      oldApp: "\u099F\u09BF\u09AD\u09BF\u09B0 \u0985\u09CD\u09AF\u09BE\u09AA \u09AA\u09C1\u09B0\u09A8\u09CB (\u09E8.\u09E7.\u09E6-\u098F\u09B0 \u0986\u0997\u09C7\u09B0) \u2014 \u09A8\u09A4\u09C1\u09A8 APK \u0987\u09A8\u09B8\u09CD\u099F\u09B2 \u0995\u09B0\u09B2\u09C7 \u09B8\u09AC \u0987\u09A8\u09AA\u09C1\u099F \u09A6\u09C7\u0996\u09BE\u09AC\u09C7",
      clearItem: "\u09AC\u09BE\u09A6"
    },
    en: {
      welcome: "Welcome",
      guestDefault: "Valued Guest",
      room: "Room",
      wifi: "Wi-Fi",
      password: "Password",
      checkout: "Check-out",
      liveTv: "Live TV",
      roomService: "Room Service",
      services: "Hotel Services",
      nearby: "Explore Nearby",
      language: "\u09AC\u09BE\u0982\u09B2\u09BE",
      settings: "Settings",
      back: "Press Back to return",
      notice: "Notice",
      ok: "OK",
      cart: "Your order",
      total: "Total",
      send: "Place order",
      emptyCart: "Pick a dish and press +",
      myOrders: "Earlier orders",
      noOrders: "No orders yet",
      unavailable: "Not available now",
      sent: "Order sent",
      queued: "Offline \u2014 the order will be sent when the connection returns",
      st_new: "New",
      st_preparing: "Preparing",
      st_delivered: "Delivered",
      st_cancelled: "Cancelled",
      st_pending: "Waiting to send",
      reception: "Reception",
      distance: "Distance",
      noApp: "This app is not installed on the TV",
      pinTitle: "TV admin",
      pinHint: "Enter the 4-digit PIN",
      pinWrong: "Wrong PIN \u2014 {n} tries left",
      pinLocked: "Locked after 5 wrong tries. Try again in {m} min",
      channels: "Channels",
      noChannels: "No channels added",
      chooseInput: "Choose input",
      tvChannels: "TV channels",
      sourceMenu: "TV Source menu",
      moreInputs: "More inputs (HDMI, AV)",
      inputHint: "Satellite / set-top boxes are usually on HDMI",
      noInputs: "This TV does not list its inputs \u2014 pick one in the Source menu",
      oldApp: "The TV app is older than 2.1.0 \u2014 install the new APK to list every input",
      clearItem: "Remove"
    }
  };
  let lang = store.get("lang", "bn");
  const t = (k, vars) => {
    let s = T[lang] && T[lang][k] || T.bn[k] || k;
    if (vars) for (const v in vars) s = s.replace("{" + v + "}", vars[v]);
    return s;
  };
  const tr = (obj) => obj == null ? "" : typeof obj === "string" ? obj : obj[lang] || obj.bn || obj.en || "";
  const BN = "\u09E6\u09E7\u09E8\u09E9\u09EA\u09EB\u09EC\u09ED\u09EE\u09EF";
  const num = (n) => lang === "bn" ? String(n).replace(/\d/g, (d) => BN[d]) : String(n);
  const taka = (n) => "\u09F3 " + num(Number(n).toLocaleString("en-IN"));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const abs = (u) => !u ? "" : /^(https?:|data:)/.test(u) ? u : apiBase() + u;
  let state = store.get("state", null);
  let serverOffset = 0;
  const now = () => Date.now() + serverOffset;
  let cart = {};
  let outbox = store.get("outbox", []);
  let dismissed = store.get("dismissed", []);
  const $ = (s, el = document) => el.querySelector(s);
  const homeEl = $("#home"), viewEl = $("#view"), popupEl = $("#popup");
  let viewName = null;
  let viewRender = null;
  function toast(msg, ms = 3500) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.add("hidden"), ms);
  }
  const activeLayer = () => !popupEl.classList.contains("hidden") ? popupEl : !viewEl.classList.contains("hidden") ? viewEl : homeEl;
  const focusables = () => Array.from(activeLayer().querySelectorAll(".f")).filter((e) => !e.disabled && e.offsetParent !== null);
  let focused = null;
  function setFocus(el) {
    if (!el) return;
    if (focused) focused.classList.remove("focus");
    focused = el;
    el.classList.add("focus");
    if (el.tagName === "INPUT") el.focus();
    else if (document.activeElement && document.activeElement.tagName === "INPUT") document.activeElement.blur();
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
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
      if (dir === "left") {
        if (b.right > a.left + 2) continue;
        primary = -dx;
        cross = Math.abs(dy);
      } else if (dir === "right") {
        if (b.left < a.right - 2) continue;
        primary = dx;
        cross = Math.abs(dy);
      } else if (dir === "up") {
        if (b.bottom > a.top + 2) continue;
        primary = -dy;
        cross = Math.abs(dx);
      } else {
        if (b.top < a.bottom - 2) continue;
        primary = dy;
        cross = Math.abs(dx);
      }
      const score = primary + cross * 2.5;
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }
    if (best) setFocus(best);
  }
  const TILES = [
    { id: "livetv", ic: "\u{1F4FA}", k: "liveTv" },
    { id: "youtube", ic: "\u25B6\uFE0F", label: "YouTube" },
    { id: "netflix", ic: "\u{1F3AC}", label: "Netflix" },
    { id: "prime", ic: "\u{1F3A5}", label: "Prime Video" },
    { id: "roomservice", ic: "\u{1F37D}", k: "roomService" },
    { id: "services", ic: "\u{1F6CE}", k: "services" },
    { id: "nearby", ic: "\u{1F5FA}", k: "nearby" },
    { id: "lang", ic: "\u{1F310}", k: "language" },
    { id: "settings", ic: "\u2699", k: "settings" }
  ];
  function fmtTime(ts) {
    const d = new Date(ts);
    return num(d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true }));
  }
  function fmtDate(ts, withTime) {
    const d = new Date(ts);
    const s = d.toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { weekday: "long", day: "numeric", month: "long" });
    return withTime ? s + ", " + fmtTime(ts) : s;
  }
  function renderHome() {
    const c = state && state.content || {};
    const g = state && state.guest;
    const active = (state && state.orders || []).filter((o) => o.status === "new" || o.status === "preparing").length + outbox.length;
    const checkout = g && g.checkoutAt ? fmtDate(g.checkoutAt, true) : c.checkoutTime ? num(c.checkoutTime) : "\u2014";
    homeEl.innerHTML = `
      <div class="top">
        <div class="brand">${c.logo ? `<img src="${esc(abs(c.logo))}" alt="">` : ""}<div class="name">${esc(tr(c.hotelName) || "Hotel")}</div></div>
        <div class="clock"><div class="clock-row"><span class="wx" id="wx"></span><span class="time" id="clk-t"></span></div><div class="date" id="clk-d"></div></div>
      </div>
      <div class="welcome">
        <div class="hello">${esc(t("welcome"))}</div>
        <h1>${esc(g ? g.name : t("guestDefault"))}</h1>
        <p>${esc(tr(c.welcome))}</p>
        <div class="chips">
          <div class="chip"><div class="k">${t("room")}</div><div class="v">${esc(num(cfg.room || "\u2014"))}</div></div>
          ${c.wifi && c.wifi.ssid ? `<div class="chip"><div class="k">${t("wifi")}</div><div class="v">${esc(c.wifi.ssid)}</div></div>
          <div class="chip"><div class="k">${t("password")}</div><div class="v">${esc(c.wifi.password || "\u2014")}</div></div>` : ""}
          <div class="chip"><div class="k">${t("checkout")}</div><div class="v">${esc(checkout)}</div></div>
        </div>
      </div>
      ${cfg.standalone && cfg.adminUrl ? `<div class="adminlink">\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \xB7 Admin: <b>${esc(cfg.adminUrl)}</b></div>` : ""}
      <div class="tiles">
        ${TILES.map((x) => `<button class="tile f" data-tile="${x.id}">
          ${x.id === "roomservice" && active ? `<span class="badge">${num(active)}</span>` : ""}
          <span class="ic">${x.ic}</span><span class="lb">${esc(x.label || t(x.k))}</span></button>`).join("")}
      </div>`;
    const bg = $("#bg");
    if (c.background) {
      bg.style.backgroundImage = `url("${abs(c.background)}")`;
      bg.classList.add("has-image");
    } else {
      bg.style.backgroundImage = "";
      bg.classList.remove("has-image");
    }
    tickClock();
    const prev = focused && focused.dataset && focused.dataset.tile;
    focused = null;
    if (activeLayer() === homeEl) ensureFocus(prev ? `[data-tile="${prev}"]` : '[data-tile="livetv"]');
  }
  function tickClock() {
    const tEl = $("#clk-t"), dEl = $("#clk-d");
    if (tEl) tEl.textContent = fmtTime(now());
    if (dEl) dEl.textContent = fmtDate(now());
    renderWeather();
  }
  const DEFAULT_WEATHER = { city: { bn: "\u09A2\u09BE\u0995\u09BE", en: "Dhaka" }, lat: 23.8103, lon: 90.4125 };
  let weather = store.get("weather", null);
  function weatherPlace() {
    const w = state && state.content && state.content.weather || DEFAULT_WEATHER;
    const lat = Number(w.lat), lon = Number(w.lon);
    return Number.isFinite(lat) && Number.isFinite(lon) && (lat || lon) ? __spreadProps(__spreadValues({}, w), { lat, lon }) : null;
  }
  function weatherIcon(code) {
    if (code === 0) return "\u2600\uFE0F";
    if (code <= 2) return "\u{1F324}\uFE0F";
    if (code === 3) return "\u2601\uFE0F";
    if (code === 45 || code === 48) return "\u{1F32B}\uFE0F";
    if (code >= 95) return "\u26C8\uFE0F";
    if (code >= 80) return "\u{1F326}\uFE0F";
    if (code >= 71 && code <= 77) return "\u2744\uFE0F";
    if (code >= 51) return "\u{1F327}\uFE0F";
    return "\u{1F321}\uFE0F";
  }
  function renderWeather() {
    const el = $("#wx");
    if (!el) return;
    const place = weatherPlace();
    const fresh = weather && place && Math.abs(weather.lat - place.lat) < 0.01 && Math.abs(weather.lon - place.lon) < 0.01 && Date.now() - weather.at < 3 * 3600 * 1e3;
    el.textContent = fresh ? `${weatherIcon(weather.code)} ${num(Math.round(weather.temp))}\xB0C` : "";
    el.title = place ? tr(place.city) : "";
  }
  function loadWeather() {
    return __async(this, null, function* () {
      const place = weatherPlace();
      if (!place) {
        renderWeather();
        return;
      }
      try {
        const u = `https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&current=temperature_2m,weather_code&timezone=auto`;
        const r = yield fetch(u, { cache: "no-store" });
        if (!r.ok) throw new Error(r.status);
        const d = yield r.json();
        if (d.current && typeof d.current.temperature_2m === "number") {
          weather = { temp: d.current.temperature_2m, code: d.current.weather_code, at: Date.now(), lat: place.lat, lon: place.lon };
          store.set("weather", weather);
        }
      } catch (e) {
      }
      renderWeather();
    });
  }
  function openView(name, render) {
    viewName = name;
    viewRender = render;
    viewEl.classList.remove("hidden");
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
    viewEl.classList.add("hidden");
    viewEl.innerHTML = "";
    viewName = null;
    viewRender = null;
    clearTimeout(pinIdle);
    focused = null;
    ensureFocus('[data-tile="livetv"]');
  }
  const head = (title) => `<div class="view-head"><h2>${esc(title)}</h2><div class="hint">${esc(t("back"))}</div></div>`;
  function launch(pkg) {
    if (A && A.launchApp(pkg)) return;
    toast(t("noApp"));
  }
  function openLiveTv() {
    const lt = state && state.content && state.content.liveTv || { mode: "tuner" };
    if (lt.mode === "iptv") {
      openView("livetv", () => {
        const ch = lt.channels || [];
        viewEl.innerHTML = head(t("liveTv")) + `<div class="view-body"><div class="scroll"><div class="cards">
          ${ch.length ? ch.map((c, i) => `<button class="card f" data-key="ch${i}" data-act="play" data-i="${i}">
            <span class="ic">\u{1F4E1}</span><span><div class="t">${num(i + 1)}. ${esc(c.name)}</div></span></button>`).join("") : `<div class="empty">${t("noChannels")}</div>`}</div></div></div>`;
      });
      return;
    }
    if (lt.mode === "direct") {
      if (A && A.openLiveTv(lt.package || "")) return;
      toast(t("noApp"));
      return;
    }
    openInputs(lt);
  }
  const INPUT_ICON = { hdmi: "\u{1F50C}", tuner: "\u{1F4E1}", av: "\u{1F39B}", component: "\u{1F39B}", pc: "\u{1F5A5}", other: "\u{1F4FA}" };
  function tvInputs() {
    if (!A || !A.getTvInputs) return [];
    try {
      return JSON.parse(A.getTvInputs()) || [];
    } catch (e) {
      return [];
    }
  }
  function openInputs(lt) {
    openView("inputs", () => {
      const list = tvInputs();
      const hasTuner = list.some((i) => i.type === "tuner");
      const cards = [];
      if (!hasTuner) cards.push(`<button class="card f" data-key="in-tuner" data-act="tuner">
        <span class="ic">\u{1F4E1}</span><span><div class="t">${t("tvChannels")}</div><div class="s">TV / ATV / DTV</div></span></button>`);
      list.forEach((inp, i) => cards.push(`<button class="card f" data-key="in${i}" data-act="input" data-id="${esc(inp.id)}">
        <span class="ic">${INPUT_ICON[inp.type] || "\u{1F4FA}"}</span><span><div class="t">${esc(inp.label)}</div>
        <div class="s">${inp.type === "hdmi" ? "HDMI" : inp.type === "tuner" ? "TV" : esc(inp.type.toUpperCase())}</div></span></button>`));
      cards.push(`<button class="card f" data-key="in-menu" data-act="inputmenu">
        <span class="ic">\u2630</span><span><div class="t">${t(list.length ? "sourceMenu" : "moreInputs")}</div><div class="s">${t("sourceMenu")}</div></span></button>`);
      viewEl.innerHTML = head(t("chooseInput")) + `<div class="view-body"><div class="scroll">
        <div class="empty" style="padding-top:0">${t(list.length ? "inputHint" : A && !A.getTvInputs ? "oldApp" : "noInputs")}</div>
        <div class="cards">${cards.join("")}</div></div></div>`;
    });
  }
  function playChannel(i) {
    const ch = state.content.liveTv.channels[i];
    const v = $("#player");
    v.src = ch.url;
    v.classList.remove("hidden");
    v.play().catch(() => toast(t("noApp")));
    playing = true;
  }
  let playing = false;
  function stopPlayer() {
    const v = $("#player");
    v.pause();
    v.removeAttribute("src");
    v.load();
    v.classList.add("hidden");
    playing = false;
  }
  function openServices() {
    openView("services", () => {
      const c = state && state.content || {};
      viewEl.innerHTML = head(t("services")) + `<div class="view-body"><div class="scroll"><div class="cards">
        ${(c.services || []).map((s, i) => `<div class="card f" data-key="s${i}" tabindex="-1">
          <span class="ic">${esc(s.icon || "\u2022")}</span>
          <span><div class="t">${esc(tr(s.name))}</div><div class="s">${esc(tr(s.note))}</div></span>
          <span class="big">${esc(num(s.hours || ""))}</span></div>`).join("")}
        <div class="card f" data-key="rec" tabindex="-1"><span class="ic">\u260E</span><span><div class="t">${t("reception")}</div></span>
          <span class="big">${esc(num(c.receptionPhone || ""))}</span></div>
      </div></div></div>`;
    });
  }
  function openNearby() {
    openView("nearby", () => {
      const c = state && state.content || {};
      viewEl.innerHTML = head(t("nearby")) + `<div class="view-body"><div class="scroll"><div class="cards">
        ${(c.nearby || []).map((s, i) => `<div class="card f" data-key="n${i}" tabindex="-1">
          <span class="ic">${esc(s.icon || "\u{1F4CD}")}</span>
          <span><div class="t">${esc(tr(s.name))}</div><div class="s">${esc(tr(s.note))}</div></span>
          <span class="big">${esc(num(s.distance || ""))}</span></div>`).join("")}
      </div></div></div>`;
    });
  }
  const menuById = (id) => (state && state.menu || []).find((m) => m.id === Number(id));
  function cartLines() {
    return Object.entries(cart).filter(([, q]) => q > 0).map(([id, q]) => ({ item: menuById(id), qty: q })).filter((l) => l.item);
  }
  function allOrders() {
    const pend = outbox.filter((o) => o.room === cfg.room).map((o) => ({
      id: o.clientId,
      status: "pending",
      items: o.items.map((i) => {
        const m = menuById(i.id) || {};
        return __spreadProps(__spreadValues({}, i), { name_bn: m.name_bn, name_en: m.name_en, price: m.price || 0 });
      }),
      total: o.items.reduce((s, i) => s + ((menuById(i.id) || {}).price || 0) * i.qty, 0),
      created_at: o.createdAt
    }));
    return pend.concat(state && state.orders || []);
  }
  function openRoomService() {
    openView("roomservice", () => {
      const menu = state && state.menu || [];
      const cats = [];
      for (const m of menu) {
        if (!cats.includes(m.category)) cats.push(m.category);
      }
      const lines = cartLines();
      const total = lines.reduce((s, l) => s + l.item.price * l.qty, 0);
      const orders = allOrders();
      viewEl.innerHTML = head(t("roomService")) + `<div class="view-body">
        <div class="scroll">
          ${cats.map((cat) => `<div class="cat">${esc(cat)}</div>` + menu.filter((m) => m.category === cat).map((m) => `
            <div class="item ${m.available ? "" : "na"}">
              ${m.image ? `<img src="${esc(abs(m.image))}" alt="">` : ""}
              <div class="nm"><div class="t">${esc(lang === "en" && m.name_en ? m.name_en : m.name_bn)}</div>
                <div class="s">${esc(m.available ? (lang === "en" ? m.description_en : m.description_bn) || "" : t("unavailable"))}</div></div>
              <div class="price">${taka(m.price)}</div>
              <div class="qty">
                <button class="btn sq f" data-key="m${m.id}-" data-act="dec" data-id="${m.id}" ${m.available && cart[m.id] ? "" : "disabled"}>\u2212</button>
                <span class="n">${num(cart[m.id] || 0)}</span>
                <button class="btn sq f" data-key="m${m.id}+" data-act="inc" data-id="${m.id}" ${m.available ? "" : "disabled"}>+</button>
              </div>
            </div>`).join("")).join("")}
        </div>
        <div class="side">
          <div class="box"><h3>${t("cart")}</h3>
            ${lines.length ? lines.map((l) => `<div class="line"><b>${num(l.qty)} \xD7 ${esc(lang === "en" && l.item.name_en ? l.item.name_en : l.item.name_bn)}</b><span>${taka(l.item.price * l.qty)}</span></div>`).join("") : `<div class="empty">${t("emptyCart")}</div>`}
            <div class="total"><span>${t("total")}</span><span>${taka(total)}</span></div>
            <div style="margin-top:2vh"><button class="btn primary f" data-key="send" data-act="send" ${lines.length && state && state.guest ? "" : "disabled"}>${t("send")}</button></div>
          </div>
          <div class="box scroll" style="flex:1"><h3>${t("myOrders")}</h3>
            ${orders.length ? orders.slice(0, 8).map((o) => `<div class="line"><b>${o.items.map((i) => num(i.qty) + "\xD7 " + esc(lang === "en" && i.name_en ? i.name_en : i.name_bn)).join(", ")}</b>
              <span class="status st-${o.status}">${t("st_" + o.status)}</span></div>`).join("") : `<div class="empty">${t("noOrders")}</div>`}
          </div>
        </div></div>`;
    });
  }
  function placeOrder() {
    const lines = cartLines();
    if (!lines.length || !state || !state.guest) return;
    const order = {
      clientId: cfg.deviceId + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      hotel: cfg.hotelCode || "",
      room: cfg.room,
      items: lines.map((l) => ({ id: l.item.id, qty: l.qty })),
      createdAt: Date.now()
    };
    outbox.push(order);
    store.set("outbox", outbox);
    cart = {};
    rerenderView('[data-key="send"]');
    flushOutbox().then((sentAll) => toast(sentAll ? t("sent") : t("queued")));
  }
  let flushing = false;
  function flushOutbox() {
    return __async(this, null, function* () {
      if (flushing || !apiBase()) return outbox.length === 0;
      flushing = true;
      try {
        while (outbox.length) {
          const o = outbox[0];
          let res;
          try {
            res = yield fetch(apiBase() + "/api/tv/orders", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(o)
            });
          } catch (e) {
            return false;
          }
          if (!res.ok && res.status >= 500) return false;
          if (!res.ok) {
            const body = yield res.json().catch(() => ({}));
            toast(body.error || "Error");
          }
          outbox.shift();
          store.set("outbox", outbox);
        }
        return true;
      } finally {
        flushing = false;
        if (viewName === "roomservice") rerenderView();
        else if (!viewName) renderHome();
      }
    });
  }
  const LOCK_MS = 5 * 60 * 1e3;
  let pinEntry = "";
  let pinIdle = null;
  function resetPinIdle() {
    clearTimeout(pinIdle);
    pinIdle = setTimeout(() => {
      if (viewName === "pin") closeView();
    }, 3e4);
  }
  function openPin() {
    if (!cfg.room || !state || !state.tv || cfg.serverLocked && !cfg.hotelCode) return openTvAdmin();
    pinEntry = "";
    openView("pin", renderPin);
    resetPinIdle();
  }
  function renderPin(msg, err) {
    const lock = store.get("pinLock", { fails: 0, until: 0 });
    const locked = lock.until > Date.now();
    viewEl.innerHTML = `<div class="pin">
      <h2>${t("pinTitle")}</h2>
      <div class="s ${err || locked ? "err" : ""}">${esc(locked ? t("pinLocked", { m: num(Math.ceil((lock.until - Date.now()) / 6e4)) }) : msg || t("pinHint"))}</div>
      <div class="dots">${[0, 1, 2, 3].map((i) => `<span class="${i < pinEntry.length ? "on" : ""}"></span>`).join("")}</div>
      <div class="pad">${["1", "2", "3", "4", "5", "6", "7", "8", "9", "\u232B", "0", "OK"].map((k) => `<button class="btn f" data-key="p${k}" data-act="pin" data-k="${k}" ${locked ? "disabled" : ""}>${k}</button>`).join("")}</div>
    </div>`;
  }
  function pinKey(k) {
    resetPinIdle();
    const lock = store.get("pinLock", { fails: 0, until: 0 });
    if (lock.until > Date.now()) return;
    if (k === "\u232B") pinEntry = pinEntry.slice(0, -1);
    else if (k === "OK") {
    } else if (pinEntry.length < 4) pinEntry += k;
    if (pinEntry.length === 4 || k === "OK" && pinEntry.length) {
      const ok = sha256(state.tv.pinSalt + pinEntry) === state.tv.pinHash;
      pinEntry = "";
      if (ok) {
        store.set("pinLock", { fails: 0, until: 0 });
        return openTvAdmin();
      }
      lock.fails++;
      if (lock.fails >= 5) {
        lock.until = Date.now() + LOCK_MS;
        lock.fails = 0;
        reportAlert("pin_lockout");
      }
      store.set("pinLock", lock);
      viewRender = () => renderPin(t("pinWrong", { n: num(5 - lock.fails) }), true);
      return rerenderView();
    }
    viewRender = () => renderPin();
    rerenderView();
  }
  function reportAlert(kind, message) {
    if (!apiBase()) return;
    fetch(apiBase() + "/api/tv/alert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hotel: cfg.hotelCode || "", room: cfg.room, kind, message })
    }).catch(() => {
    });
  }
  function openTvAdmin() {
    clearTimeout(pinIdle);
    openView("tvadmin", renderTvAdmin);
  }
  function renderTvAdmin(msg) {
    const info = A ? safeJson(A.getAppInfo()) : {};
    const lastSync = store.get("lastSync", 0);
    viewEl.innerHTML = `${head("\u099F\u09BF\u09AD\u09BF-\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \xB7 TV admin")}
      <div class="form">
        <div class="field"><label>\u09B9\u09CB\u099F\u09C7\u09B2 \u0995\u09CB\u09A1 \xB7 Hotel code <span style="color:var(--gold)">(\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \u2192 \u099F\u09BF\u09AD\u09BF \u09A8\u09BF\u09AF\u09BC\u09A8\u09CD\u09A4\u09CD\u09B0\u09A3)</span></label><input class="f" data-key="hcode" id="in-hotel" value="${esc(cfg.hotelCode || "")}" placeholder="\u09AF\u09C7\u09AE\u09A8 K7Q2MX" style="text-transform:uppercase"></div>
        <div class="field"><label>\u09B0\u09C1\u09AE \u09A8\u09AE\u09CD\u09AC\u09B0 \xB7 Room</label><input class="f" data-key="room" id="in-room" value="${esc(cfg.room || "")}" inputmode="numeric"></div>
        ${cfg.serverLocked ? "" : `<div class="field"><label>\u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0\u09C7\u09B0 \u09A0\u09BF\u0995\u09BE\u09A8\u09BE \xB7 Server <span style="color:var(--gold)">(\u0996\u09BE\u09B2\u09BF = \u098F\u0987 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7\u0987 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0)</span></label><input class="f" data-key="srv" id="in-srv" value="${esc(cfg.standalone ? "" : cfg.serverUrl || "")}" placeholder="\u0996\u09BE\u09B2\u09BF \u09B0\u09BE\u0996\u09C1\u09A8 \xB7 or http://192.168.1.10:8080"></div>`}
      </div>
      ${cfg.serverLocked ? `<div style="color:var(--muted);margin-top:1.5vh">\u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0: ${esc(cfg.serverUrl)} (\u0985\u09CD\u09AF\u09BE\u09AA\u09C7 \u09AC\u09B8\u09BE\u09A8\u09CB) \u2014 \u09B6\u09C1\u09A7\u09C1 \u09B9\u09CB\u099F\u09C7\u09B2 \u0995\u09CB\u09A1 \u0986\u09B0 \u09B0\u09C1\u09AE \u09A8\u09AE\u09CD\u09AC\u09B0 \u09A6\u09BF\u09A8, \u09A4\u09BE\u09B0\u09AA\u09B0 \u201C\u09B8\u09C7\u09AD \u0993 \u09B8\u0982\u09AF\u09CB\u0997 \u09AA\u09B0\u09C0\u0995\u09CD\u09B7\u09BE\u201D\u0964</div>` : ""}
      ${cfg.standalone ? `<div class="box" style="margin-top:2.5vh;max-width:70vw"><div style="color:var(--muted)">\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \u2014 \u098F\u0995\u0987 Wi-Fi-\u09A4\u09C7 \u09AB\u09CB\u09A8\u09C7\u09B0 \u09AC\u09CD\u09B0\u09BE\u0989\u099C\u09BE\u09B0\u09C7 \u0996\u09C1\u09B2\u09C1\u09A8 \xB7 Admin panel (same Wi-Fi):</div>
        <div style="font-size:2rem;font-weight:700;color:var(--gold);margin-top:1vh">${esc(cfg.adminUrl || "")}</div>
        <div style="color:var(--muted);margin-top:0.6vh">\u09B2\u0997\u0987\u09A8: admin / admin123 (\u09AA\u09CD\u09B0\u09A5\u09AE\u09AC\u09BE\u09B0) \u2014 \u09AA\u09B0\u09C7 \u09AA\u09BE\u09B8\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09A1 \u09AC\u09A6\u09B2\u09BE\u09A8</div></div>` : ""}
      <div class="actions">
        <button class="btn primary f" data-key="save" data-act="save">\u09B8\u09C7\u09AD \u0993 \u09B8\u0982\u09AF\u09CB\u0997 \u09AA\u09B0\u09C0\u0995\u09CD\u09B7\u09BE</button>
        <button class="btn f" data-key="net" data-act="net">Wi-Fi / LAN</button>
        <button class="btn f" data-key="set" data-act="settings">\u099F\u09BF\u09AD\u09BF\u09B0 \u09B8\u09C7\u099F\u09BF\u0982\u09B8</button>
        <button class="btn f" data-key="reload" data-act="reload">\u09AA\u09C7\u099C \u09B0\u09BF\u09B2\u09CB\u09A1</button>
        <button class="btn danger f" data-key="exit" data-act="exit">\u0985\u09CD\u09AF\u09BE\u09AA \u09A5\u09C7\u0995\u09C7 \u09AC\u09C7\u09B0 \u09B9\u09A8</button>
        ${info.homeEnabled === false ? '<button class="btn f" data-key="enable" data-act="enable">\u09B2\u099E\u09CD\u099A\u09BE\u09B0 \u0986\u09AC\u09BE\u09B0 \u099A\u09BE\u09B2\u09C1</button>' : ""}
      </div>
      ${setupBox()}
      <div class="info">${msg ? `<div style="color:var(--gold)">${esc(msg)}</div>` : ""}
        \u09AD\u09BE\u09B0\u09CD\u09B8\u09A8: ${esc(cfg.versionName)} (${esc(cfg.versionCode)}) \xB7 \u0986\u0987\u09AA\u09BF: ${esc(info.ip || cfg.ip || "\u2014")} \xB7 \u09A1\u09BF\u09AD\u09BE\u0987\u09B8: ${esc(cfg.deviceId)}<br>
        \u09B6\u09C7\u09B7 \u09B8\u09BF\u0999\u09CD\u0995: ${lastSync ? esc(new Date(lastSync).toLocaleString("en-GB")) : "\u2014"} \xB7 \u09B8\u0982\u09AF\u09CB\u0997: ${wsOk ? "WebSocket" : lastPollOk ? "polling" : "\u09A8\u09C7\u0987"}
        \xB7 Device Owner: ${info.isDeviceOwner ? "\u09B9\u09CD\u09AF\u09BE\u0981" : "\u09A8\u09BE"} \xB7 ${esc(info.model || "")} \xB7 Android ${esc(info.sdk || "")}
      </div>`;
  }
  function setupStatus() {
    if (!A || !A.getSetupStatus) return null;
    return safeJson(A.getSetupStatus());
  }
  function setupBox() {
    const st = setupStatus();
    if (!st) return "";
    const row = (ok, label, act, btn) => `<div class="line" style="align-items:center"><b>${ok ? "\u2714" : "\u2716"} ${label}</b>
      ${ok ? '<span style="color:var(--ok)">\u099A\u09BE\u09B2\u09C1</span>' : `<button class="btn primary f" data-key="${act}" data-act="${act}">${btn}</button>`}</div>`;
    const homeOk = st.isDefaultHome || st.homeGuard;
    const all = homeOk && st.canAutoStart;
    return `<div class="box" style="margin-top:2.5vh;max-width:86vw">
      <h3>${all ? "\u2714 \u09B9\u09CB\u099F\u09C7\u09B2 \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8\u0987 \u099F\u09BF\u09AD\u09BF\u09B0 \u09AE\u09C2\u09B2 \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8" : "\u099F\u09BF\u09AD\u09BF\u09B0 \u09AE\u09C2\u09B2 \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8 \u09AC\u09BE\u09A8\u09BE\u09A4\u09C7 \u09AC\u09BE\u0995\u09BF \u0986\u099B\u09C7"}</h3>
      ${row(st.homeGuard, "Home \u09AC\u09CB\u09A4\u09BE\u09AE \u2192 \u09B9\u09CB\u099F\u09C7\u09B2 \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8 (Accessibility \u2192 Hotel Launcher \u099A\u09BE\u09B2\u09C1 \u0995\u09B0\u09C1\u09A8)", "setguard", "Accessibility \u0996\u09C1\u09B2\u09C1\u09A8")}
      ${row(st.canAutoStart, "\u099F\u09BF\u09AD\u09BF \u099A\u09BE\u09B2\u09C1 \u09B9\u09B2\u09C7 \u09A8\u09BF\u099C\u09C7 \u0996\u09C1\u09B2\u09AC\u09C7", "setauto", "\u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09A6\u09BF\u09A8")}
      ${st.homeGuard ? "" : row(st.isDefaultHome, "Home \u0985\u09CD\u09AF\u09BE\u09AA (\u0995\u09BF\u099B\u09C1 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u098F\u099F\u09BE \u0995\u09BE\u099C \u0995\u09B0\u09C7 \u09A8\u09BE, \u09A4\u0996\u09A8 \u0989\u09AA\u09B0\u09C7\u09B0\u099F\u09BE \u099A\u09BE\u09B2\u09C1 \u0995\u09B0\u09C1\u09A8)", "sethome", "Home \u0985\u09CD\u09AF\u09BE\u09AA \u09AC\u09BE\u09A8\u09BE\u09A8")}
      ${all ? "" : `<div style="color:var(--muted);margin-top:1vh;line-height:1.6">Accessibility-\u09A4\u09C7 Hotel Launcher \u09A7\u09C2\u09B8\u09B0 (\u09AC\u09A8\u09CD\u09A7 \u0995\u09B0\u09BE) \u09A6\u09C7\u0996\u09BE\u09B2\u09C7: Settings \u2192 Apps \u2192 Hotel Launcher \u2192 \u22EE \u2192 <b>Allow restricted settings</b>, \u09A4\u09BE\u09B0\u09AA\u09B0 \u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8\u0964<br>
        \u09B8\u09AC\u099A\u09C7\u09AF\u09BC\u09C7 \u09B8\u09B9\u099C: \u09B2\u09CD\u09AF\u09BE\u09AA\u099F\u09AA \u09A5\u09C7\u0995\u09C7 <b>tools/tv-setup/setup-tv.bat</b> \u099A\u09BE\u09B2\u09BE\u09A8 \u2014 \u09B8\u09AC \u09A8\u09BF\u099C\u09C7 \u0995\u09B0\u09C7 \u09A6\u09C7\u09AC\u09C7\u0964 \u0985\u09A5\u09AC\u09BE \u09B9\u09BE\u09A4\u09C7:<br>
        <code>adb shell settings put secure enabled_accessibility_services com.atithitv.launcher/.HomeGuardService</code><br>
        <code>adb shell settings put secure accessibility_enabled 1</code></div>`}
    </div>`;
  }
  const safeJson = (s) => {
    try {
      return JSON.parse(s);
    } catch (e) {
      return {};
    }
  };
  function saveTvConfig() {
    return __async(this, null, function* () {
      const room = $("#in-room").value.trim();
      const hotelCode = $("#in-hotel").value.trim().toUpperCase();
      if (cfg.serverLocked && !hotelCode) {
        viewRender = () => renderTvAdmin("\u2716 \u09B9\u09CB\u099F\u09C7\u09B2 \u0995\u09CB\u09A1 \u09A6\u09BF\u09A8 \u2014 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \u2192 \u099F\u09BF\u09AD\u09BF \u09A8\u09BF\u09AF\u09BC\u09A8\u09CD\u09A4\u09CD\u09B0\u09A3 \u09AA\u09BE\u09A4\u09BE\u09AF\u09BC \u0986\u099B\u09C7");
        return rerenderView('[data-key="hcode"]');
      }
      if (!room) {
        viewRender = () => renderTvAdmin("\u2716 \u09B0\u09C1\u09AE \u09A8\u09AE\u09CD\u09AC\u09B0 \u09A6\u09BF\u09A8");
        return rerenderView('[data-key="room"]');
      }
      let srv = cfg.serverLocked ? cfg.serverUrl : $("#in-srv").value.trim().replace(/\/+$/, "");
      if (srv && !/^https?:\/\//.test(srv)) srv = "http://" + srv;
      if (/^http:\/\/\d+\.\d+\.\d+\.\d+$/.test(srv)) srv += ":8080";
      if (A) {
        A.setConfig(JSON.stringify({ room, serverUrl: srv, hotelCode }));
        cfg = loadConfig();
      } else {
        cfg.room = room;
        cfg.hotelCode = hotelCode;
        store.set("browserHotel", hotelCode);
        if (srv) cfg.serverUrl = srv;
        store.set("browserRoom", room);
      }
      const target = apiBase();
      if (cfg.standalone) yield new Promise((r) => setTimeout(r, 400));
      let msg;
      try {
        const r = yield fetch(target + "/api/tv/state?hotel=" + encodeURIComponent(hotelCode) + "&room=" + encodeURIComponent(room) + "&device=" + encodeURIComponent(cfg.deviceId), { cache: "no-store" });
        const s = yield r.json();
        const hn = s.hotelName ? ` (${s.hotelName})` : "";
        msg = r.ok ? s.known ? `\u2714 \u09B8\u0982\u09AF\u09CB\u0997 \u09A0\u09BF\u0995 \u0986\u099B\u09C7 \u2014 ${hn ? "\u09B9\u09CB\u099F\u09C7\u09B2" + hn + ", " : ""}\u09B0\u09C1\u09AE ${room}` : `\u26A0 \u09B8\u0982\u09AF\u09CB\u0997 \u09A0\u09BF\u0995 \u0986\u099B\u09C7${hn}, \u0995\u09BF\u09A8\u09CD\u09A4\u09C1 \u09B0\u09C1\u09AE ${room} \u098F\u0987 \u09B9\u09CB\u099F\u09C7\u09B2\u09C7\u09B0 \u09A4\u09BE\u09B2\u09BF\u0995\u09BE\u09AF\u09BC \u09A8\u09C7\u0987` : "\u2716 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0 \u0989\u09A4\u09CD\u09A4\u09B0 \u09A6\u09BF\u09AF\u09BC\u09C7\u099B\u09C7: " + (s.error || r.status);
        if (r.ok && cfg.standalone) msg += " (\u098F\u0987 \u099F\u09BF\u09AD\u09BF\u0987 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0)";
      } catch (e) {
        msg = cfg.serverLocked ? "\u2716 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0\u09C7 \u09AA\u09CC\u0981\u099B\u09BE\u09A8\u09CB \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF \u2014 \u099F\u09BF\u09AD\u09BF\u09B0 \u0987\u09A8\u09CD\u099F\u09BE\u09B0\u09A8\u09C7\u099F \u09A6\u09C7\u0996\u09C1\u09A8\u0964 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0 \u0998\u09C1\u09AE\u09BF\u09AF\u09BC\u09C7 \u09A5\u09BE\u0995\u09B2\u09C7 \u09E7 \u09AE\u09BF\u09A8\u09BF\u099F \u09AA\u09B0 \u0986\u09AC\u09BE\u09B0 \u099A\u09BE\u09AA\u09C1\u09A8\u0964" : "\u2716 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0\u09C7 \u09AA\u09CC\u0981\u099B\u09BE\u09A8\u09CB \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF: " + target + " \u2014 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0\u09C7\u09B0 \u0998\u09B0 \u0996\u09BE\u09B2\u09BF \u09B0\u09BE\u0996\u09B2\u09C7 \u098F\u0987 \u099F\u09BF\u09AD\u09BF\u0987 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0 \u09B9\u09AC\u09C7";
      }
      reconnect();
      viewRender = () => renderTvAdmin(msg);
      rerenderView('[data-key="save"]');
    });
  }
  function renderNotices() {
    const list = state && state.notices || [];
    const ticker = list.filter((n) => n.style === "ticker").map((n) => tr(n.text)).filter(Boolean);
    const tk = $("#ticker");
    if (ticker.length) {
      const text = ticker.join("     \u2726     ");
      $(".ticker-label", tk).textContent = t("notice");
      const span = $("#ticker-text");
      if (span.textContent !== text) {
        span.textContent = text;
        span.style.setProperty("--dur", Math.max(15, text.length * 0.25) + "s");
      }
      tk.classList.remove("hidden");
    } else tk.classList.add("hidden");
    showNextPopup();
  }
  function showNextPopup() {
    if (!popupEl.classList.contains("hidden")) return;
    const n = (state && state.notices || []).find((x) => x.style === "popup" && !dismissed.includes(x.id));
    if (!n) return;
    popupEl.innerHTML = `<div class="notice-card"><div class="tag">${t("notice")}</div><p>${esc(tr(n.text))}</p>
      <button class="btn primary f" data-act="dismiss" data-id="${n.id}">${t("ok")}</button></div>`;
    popupEl.classList.remove("hidden");
    focused = null;
    ensureFocus();
  }
  function dismissPopup(id) {
    dismissed.push(Number(id));
    dismissed = dismissed.slice(-100);
    store.set("dismissed", dismissed);
    popupEl.classList.add("hidden");
    popupEl.innerHTML = "";
    focused = null;
    ensureFocus();
    showNextPopup();
  }
  function activate(el) {
    if (!el) return;
    if (el.tagName === "INPUT") {
      el.focus();
      return;
    }
    const tile = el.dataset.tile;
    if (tile) {
      if (tile === "livetv") openLiveTv();
      else if (tile === "youtube") launch("com.google.android.youtube.tv");
      else if (tile === "netflix") launch("com.netflix.ninja");
      else if (tile === "prime") launch("com.amazon.amazonvideo.livingroom");
      else if (tile === "roomservice") openRoomService();
      else if (tile === "services") openServices();
      else if (tile === "nearby") openNearby();
      else if (tile === "lang") {
        lang = lang === "bn" ? "en" : "bn";
        store.set("lang", lang);
        document.documentElement.lang = lang;
        renderAll();
      } else if (tile === "settings") openPin();
      return;
    }
    const act = el.dataset.act;
    if (act === "inc" || act === "dec") {
      const id = Number(el.dataset.id);
      cart[id] = Math.max(0, Math.min(20, (cart[id] || 0) + (act === "inc" ? 1 : -1)));
      rerenderView(cart[id] === 0 && act === "dec" ? `[data-key="m${id}+"]` : null);
    } else if (act === "send") placeOrder();
    else if (act === "pin") pinKey(el.dataset.k);
    else if (act === "dismiss") dismissPopup(el.dataset.id);
    else if (act === "play") playChannel(Number(el.dataset.i));
    else if (act === "tuner") {
      const lt = state && state.content && state.content.liveTv || {};
      if (!(A && A.openLiveTv(lt.package || ""))) toast(t("noApp"));
    } else if (act === "input") {
      const lt = state && state.content && state.content.liveTv || {};
      if (!(A && A.openTvInput(el.dataset.id, lt.package || ""))) toast(t("noApp"));
    } else if (act === "inputmenu") {
      if (!(A && A.openInputMenu && A.openInputMenu())) toast(t("noApp"));
    } else if (act === "save") saveTvConfig();
    else if (act === "net") {
      if (!(A && A.openNetworkSettings())) toast("\u09B6\u09C1\u09A7\u09C1 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u0995\u09BE\u099C \u0995\u09B0\u09C7");
    } else if (act === "settings") {
      if (!(A && A.openSettings())) toast("\u09B6\u09C1\u09A7\u09C1 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u0995\u09BE\u099C \u0995\u09B0\u09C7");
    } else if (act === "reload") location.reload();
    else if (act === "sethome") {
      if (!A.requestHomeRole()) toast("\u098F\u0987 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u09B8\u09C7\u099F\u09BF\u0982\u09B8 \u0996\u09CB\u09B2\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF \u2014 \u09A8\u09BF\u099A\u09C7\u09B0 adb \u0995\u09AE\u09BE\u09A8\u09CD\u09A1 \u09A6\u09BF\u09A8");
    } else if (act === "setguard") {
      if (!A.requestHomeGuard()) toast("\u098F\u0987 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u09B8\u09C7\u099F\u09BF\u0982\u09B8 \u0996\u09CB\u09B2\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF \u2014 \u09A8\u09BF\u099A\u09C7\u09B0 adb \u0995\u09AE\u09BE\u09A8\u09CD\u09A1 \u09A6\u09BF\u09A8");
    } else if (act === "setauto") {
      if (!A.requestAutoStart()) toast("\u098F\u0987 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u09B8\u09C7\u099F\u09BF\u0982\u09B8 \u0996\u09CB\u09B2\u09BE \u09AF\u09BE\u09AF\u09BC\u09A8\u09BF \u2014 \u09A8\u09BF\u099A\u09C7\u09B0 adb \u0995\u09AE\u09BE\u09A8\u09CD\u09A1 \u09A6\u09BF\u09A8");
    } else if (act === "exit") {
      reportAlert("exit", "\u0985\u09CD\u09AF\u09BE\u09AA \u09A5\u09C7\u0995\u09C7 \u09AC\u09C7\u09B0 \u09B9\u0993\u09AF\u09BC\u09BE (\u099F\u09BF\u09AD\u09BF \u09B0\u09BF\u09B8\u09CD\u099F\u09BE\u09B0\u09CD\u099F\u09C7 \u09AB\u09BF\u09B0\u09AC\u09C7)");
      if (!(A && A.exitLauncher())) toast("\u09B6\u09C1\u09A7\u09C1 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u0995\u09BE\u099C \u0995\u09B0\u09C7");
    } else if (act === "disable") {
      if (!A) toast("\u09B6\u09C1\u09A7\u09C1 \u099F\u09BF\u09AD\u09BF\u09A4\u09C7 \u0995\u09BE\u099C \u0995\u09B0\u09C7");
      else if (A.disableLauncherPermanently()) reportAlert("exit", "\u09B2\u099E\u09CD\u099A\u09BE\u09B0 \u09B8\u09CD\u09A5\u09BE\u09AF\u09BC\u09C0\u09AD\u09BE\u09AC\u09C7 \u09AC\u09A8\u09CD\u09A7 \u0995\u09B0\u09BE \u09B9\u09AF\u09BC\u09C7\u099B\u09C7");
      else {
        viewRender = () => renderTvAdmin("\u2716 \u099F\u09BF\u09AD\u09BF\u09B0 \u09A8\u09BF\u099C\u09C7\u09B0 \u09B9\u09CB\u09AE \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8 \u09AC\u09A8\u09CD\u09A7 \u0986\u099B\u09C7, \u09A4\u09BE\u0987 \u09B9\u09CB\u099F\u09C7\u09B2 \u09B2\u099E\u09CD\u099A\u09BE\u09B0 \u09AC\u09A8\u09CD\u09A7 \u0995\u09B0\u09B2\u09C7 \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8 \u0995\u09BE\u09B2\u09CB \u09B9\u09AF\u09BC\u09C7 \u09AF\u09BE\u09AC\u09C7\u0964 \u0986\u0997\u09C7 \u09B2\u09CD\u09AF\u09BE\u09AA\u099F\u09AA \u09A5\u09C7\u0995\u09C7 restore-tv.bat \u099A\u09BE\u09B2\u09BE\u09A8, \u09A4\u09BE\u09B0\u09AA\u09B0 \u098F\u099F\u09BE \u099A\u09BE\u09AA\u09C1\u09A8\u0964");
        rerenderView('[data-key="disable"]');
      }
    } else if (act === "enable") {
      if (A) A.enableLauncher();
      viewRender = () => renderTvAdmin("\u09B2\u099E\u09CD\u099A\u09BE\u09B0 \u0986\u09AC\u09BE\u09B0 Home \u0985\u09CD\u09AF\u09BE\u09AA \u09B9\u09BF\u09B8\u09C7\u09AC\u09C7 \u099A\u09BE\u09B2\u09C1 \u09B9\u09AF\u09BC\u09C7\u099B\u09C7");
      rerenderView();
    }
  }
  function back() {
    if (playing) {
      stopPlayer();
      return true;
    }
    if (!popupEl.classList.contains("hidden")) {
      const b = popupEl.querySelector('[data-act="dismiss"]');
      if (b) dismissPopup(b.dataset.id);
      return true;
    }
    if (viewName) {
      closeView();
      return true;
    }
    return false;
  }
  function goHome() {
    if (playing) stopPlayer();
    if (viewName) closeView();
    ensureFocus('[data-tile="livetv"]');
  }
  let seq = [];
  document.addEventListener("keydown", (e) => {
    const k = e.key;
    const inInput = document.activeElement && document.activeElement.tagName === "INPUT";
    const combo = state && state.tv && state.tv.combo || ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter"];
    if (!viewName && popupEl.classList.contains("hidden")) {
      seq.push(k === "Select" ? "Enter" : k);
      seq = seq.slice(-combo.length);
      if (seq.join() === combo.join()) {
        seq = [];
        e.preventDefault();
        openPin();
        return;
      }
    }
    if (viewName === "pin" && /^\d$/.test(k)) {
      e.preventDefault();
      pinKey(k);
      return;
    }
    switch (k) {
      case "ArrowUp":
        e.preventDefault();
        move("up");
        break;
      case "ArrowDown":
        e.preventDefault();
        move("down");
        break;
      case "ArrowLeft":
        if (inInput) return;
        e.preventDefault();
        move("left");
        break;
      case "ArrowRight":
        if (inInput) return;
        e.preventDefault();
        move("right");
        break;
      case "Enter":
      case "Select":
      case " ":
        if (inInput && k === " ") return;
        e.preventDefault();
        if (inInput) {
          document.activeElement.blur();
          move("down");
        } else activate(focused);
        break;
      case "Escape":
      case "GoBack":
      case "BrowserBack":
        e.preventDefault();
        back();
        break;
      case "Backspace":
        if (inInput) return;
        e.preventDefault();
        back();
        break;
      default:
    }
    if (viewName === "pin") resetPinIdle();
  });
  document.addEventListener("click", (e) => {
    const el = e.target.closest(".f");
    if (el) {
      setFocus(el);
      activate(el);
    }
  });
  let ws = null, wsOk = false, lastPollOk = false, reconnectTimer = null;
  function wsUrl() {
    const q = qs({ hotel: cfg.hotelCode || "", room: cfg.room, device: cfg.deviceId, version: String(cfg.versionName || ""), model: String(cfg.model || "") });
    return apiBase().replace(/^http/, "ws") + "/ws/tv?" + q;
  }
  function connect() {
    clearTimeout(reconnectTimer);
    if (!apiBase() || !cfg.room || cfg.standalone) {
      setConn();
      return;
    }
    try {
      ws = new WebSocket(wsUrl());
    } catch (e) {
      reconnectTimer = setTimeout(connect, 1e4);
      return;
    }
    const me = ws;
    ws.onopen = () => {
      wsOk = true;
      setConn();
      flushOutbox();
    };
    ws.onmessage = (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch (e) {
        return;
      }
      if (msg.type === "state") applyState(msg.state);
      else if (msg.type === "command") runCommand(msg);
    };
    ws.onclose = () => {
      if (me !== ws) return;
      wsOk = false;
      setConn();
      reconnectTimer = setTimeout(connect, 5e3);
    };
    ws.onerror = () => {
    };
  }
  function reconnect() {
    if (ws) {
      const old = ws;
      ws = null;
      try {
        old.close();
      } catch (e) {
      }
    }
    wsOk = false;
    connect();
    poll();
  }
  function poll() {
    return __async(this, null, function* () {
      if (!apiBase() || !cfg.room) return;
      try {
        const q = qs({ hotel: cfg.hotelCode || "", room: cfg.room, device: cfg.deviceId, version: String(cfg.versionName || ""), model: String(cfg.model || "") });
        const r = yield fetch(apiBase() + "/api/tv/state?" + q, { cache: "no-store" });
        if (!r.ok) throw new Error(r.status);
        const s = yield r.json();
        lastPollOk = true;
        applyState(s);
        for (const c of s.commands || []) runCommand(c);
        flushOutbox();
      } catch (e) {
        lastPollOk = false;
      }
      setConn();
    });
  }
  function setConn() {
    const el = $("#conn");
    el.className = wsOk || lastPollOk ? "on" : apiBase() ? "off" : "";
  }
  function applyState(s) {
    if (!s || String(s.room) !== String(cfg.room)) return;
    const prevGuestKey = state && state.guest ? state.guest.name + "|" + state.guest.checkinAt : "";
    const nextGuestKey = s.guest ? s.guest.name + "|" + s.guest.checkinAt : "";
    serverOffset = (s.serverTime || Date.now()) - Date.now();
    state = s;
    store.set("state", s);
    store.set("lastSync", Date.now());
    const prevPlace = weather ? weather.lat + "," + weather.lon : "";
    const place = weatherPlace();
    if (place && prevPlace !== place.lat + "," + place.lon) setTimeout(loadWeather, 0);
    if (prevGuestKey !== nextGuestKey) {
      cart = {};
      dismissed = [];
      store.set("dismissed", dismissed);
      lang = s.guest && s.guest.language || "bn";
      store.set("lang", lang);
    }
    if (A && s.tv) {
      try {
        A.applyTvSettings(JSON.stringify({ maxVolume: s.tv.maxVolume, kiosk: s.tv.kiosk }));
      } catch (e) {
      }
    }
    if (A && location.protocol === "file:" && apiBase() && !switchedToServer && Date.now() - store.get("liveTryAt", 0) > 6e5) {
      switchedToServer = true;
      store.set("liveTryAt", Date.now());
      location.replace(apiBase() + "/tv/");
      return;
    }
    renderAll();
  }
  let switchedToServer = false;
  function renderAll() {
    document.documentElement.lang = lang;
    renderHome();
    if (viewRender && viewName !== "pin" && viewName !== "tvadmin") rerenderView();
    renderNotices();
  }
  function runCommand(c) {
    let ok = true, message = "";
    try {
      if (c.command === "reload") {
        setTimeout(() => location.reload(), 300);
      } else if (c.command === "restart") {
        if (A) setTimeout(() => A.restartApp(), 300);
        else setTimeout(() => location.reload(), 300);
      } else if (c.command === "update") {
        if (!A) {
          ok = false;
          message = "browser";
        } else if (Number(c.args.versionCode) <= Number(cfg.versionCode)) {
          message = "already up to date";
        } else message = A.installUpdate(abs(c.args.url), Number(c.args.versionCode), c.args.sha256 || "");
      } else if (c.command === "clearGuestData") {
        cart = {};
        dismissed = [];
        store.set("dismissed", dismissed);
        outbox = outbox.filter((o) => o.room !== cfg.room);
        store.set("outbox", outbox);
        if (A) {
          message = A.clearGuestData(JSON.stringify(c.args.packages || []));
          ok = message === "ok";
        } else {
          ok = false;
          message = "browser";
        }
        goHome();
      } else {
        ok = false;
        message = "unknown";
      }
    } catch (e) {
      ok = false;
      message = String(e && e.message || e);
    }
    if (ws && wsOk) ws.send(JSON.stringify({ type: "commandResult", id: c.id, command: c.command, ok, message }));
    else if (apiBase()) fetch(apiBase() + "/api/tv/result", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hotel: cfg.hotelCode || "", room: cfg.room, id: c.id, command: c.command, ok, message }) }).catch(() => {
    });
  }
  function sha256(ascii) {
    const rr = (v, a) => v >>> a | v << 32 - a;
    const K = [], H = [];
    let p = 2, n = 0;
    const isPrime = (x) => {
      for (let i = 2; i * i <= x; i++) if (x % i === 0) return false;
      return true;
    };
    while (n < 64) {
      if (isPrime(p)) {
        if (n < 8) H[n] = Math.pow(p, 1 / 2) * 4294967296 | 0;
        K[n++] = Math.pow(p, 1 / 3) * 4294967296 | 0;
      }
      p++;
    }
    const bytes = unescape(encodeURIComponent(ascii));
    const words = [];
    const bitLen = bytes.length * 8;
    let str = bytes + "\x80";
    while (str.length % 64 - 56) str += "\0";
    for (let i = 0; i < str.length; i++) words[i >> 2] |= str.charCodeAt(i) << (3 - i) % 4 * 8;
    words[words.length] = bitLen / 4294967296 | 0;
    words[words.length] = bitLen;
    let hash = H.slice(0, 8);
    for (let j = 0; j < words.length; ) {
      const w = words.slice(j, j += 16);
      const old = hash.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = hash[0], e = hash[4];
        const t1 = hash[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + (e & hash[5] ^ ~e & hash[6]) + K[i] + (w[i] = i < 16 ? w[i] : w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ w15 >>> 3) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ w2 >>> 10) | 0);
        const t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + (a & hash[1] ^ a & hash[2] ^ hash[1] & hash[2]);
        hash = [t1 + t2 | 0].concat(hash);
        hash[4] = hash[4] + t1 | 0;
        hash.length = 8;
      }
      for (let i = 0; i < 8; i++) hash[i] = hash[i] + old[i] | 0;
    }
    let out = "";
    for (let i = 0; i < 8; i++) for (let j = 3; j + 1; j--) {
      const b = hash[i] >> j * 8 & 255;
      out += (b < 16 ? "0" : "") + b.toString(16);
    }
    return out;
  }
  window.HotelTV = {
    back,
    home: goHome,
    configChanged() {
      cfg = loadConfig();
      reconnect();
      renderAll();
    },
    resumed() {
      if (viewName === "tvadmin") {
        viewRender = () => renderTvAdmin();
        rerenderView();
      }
    },
    _sha256: sha256
  };
  renderAll();
  loadWeather();
  setInterval(loadWeather, 15 * 60 * 1e3);
  if (!cfg.room || !apiBase() || cfg.serverLocked && !cfg.hotelCode) openTvAdmin();
  else {
    const st = setupStatus();
    if (st && !((st.isDefaultHome || st.homeGuard) && st.canAutoStart) && !store.get("setupShown2", false)) {
      store.set("setupShown2", true);
      openTvAdmin();
    }
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && viewName === "tvadmin") {
      viewRender = () => renderTvAdmin();
      rerenderView();
    }
  });
  connect();
  poll();
  setInterval(() => {
    if (!wsOk) poll();
  }, cfg.standalone ? 3e3 : 3e4);
  setInterval(() => {
    if (ws && wsOk) ws.send(JSON.stringify({ type: "heartbeat", version: cfg.versionName }));
    flushOutbox();
  }, 6e4);
  setInterval(() => {
    tickClock();
    const lock = store.get("pinLock", { until: 0 });
    if (viewName === "pin" && lock.until && lock.until < Date.now() + 1e3) {
      viewRender = () => renderPin();
      rerenderView();
    }
  }, 2e4);
})();
