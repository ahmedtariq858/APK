/* built from server/tv-src/templates.js — edit that file, then: npm run build:tv */
(() => {
  // tv-src/templates.js
  var THEMES = {
    dark: { bn: "\u0997\u09BE\u09A2\u09BC \u0995\u09CD\u09AF\u09BE\u09AB\u09C7", en: "Dark caf\xE9", bg: "#14100e", bg2: "#2c201a", ink: "#f6efe9", muted: "#c9b7ab", accent: "#d9a35a", card: "rgba(255,255,255,.06)", line: "rgba(217,163,90,.35)", disp: "'Playfair Display','Noto Serif Bengali',serif" },
    cream: { bn: "\u0995\u09CD\u09B0\u09BF\u09AE \u09AC\u09C7\u0995\u09BE\u09B0\u09BF", en: "Cream bakery", bg: "#f7efe3", bg2: "#ead8bf", ink: "#2b1d14", muted: "#7b6556", accent: "#b4532a", card: "#ffffff", line: "rgba(180,83,42,.3)", disp: "'Playfair Display','Noto Serif Bengali',serif" },
    red: { bn: "\u09B2\u09BE\u09B2 \u0985\u09AB\u09BE\u09B0", en: "Hot red", bg: "#b0121c", bg2: "#e0352b", ink: "#ffffff", muted: "#ffd9cf", accent: "#ffd23f", card: "rgba(0,0,0,.2)", line: "rgba(255,210,63,.45)", disp: "'Bebas Neue','Anek Bangla',sans-serif" },
    green: { bn: "\u09B8\u09AC\u09C1\u099C \u09A4\u09BE\u099C\u09BE", en: "Fresh green", bg: "#0e3b2c", bg2: "#1e6a4e", ink: "#ffffff", muted: "#cde8da", accent: "#f2c14e", card: "rgba(255,255,255,.08)", line: "rgba(242,193,78,.4)", disp: "'Poppins','Hind Siliguri',sans-serif" },
    navy: { bn: "\u09A8\u09C0\u09B2 \u09AC\u09CD\u09AF\u09BE\u0982\u0995", en: "Corporate navy", bg: "#0b1f44", bg2: "#1c3f7a", ink: "#ffffff", muted: "#c8d5ee", accent: "#f5b301", card: "rgba(255,255,255,.08)", line: "rgba(245,179,1,.4)", disp: "'Montserrat','Hind Siliguri',sans-serif" },
    white: { bn: "\u09B8\u09BE\u09A6\u09BE \u09AA\u09B0\u09BF\u09B7\u09CD\u0995\u09BE\u09B0", en: "Clean white", bg: "#ffffff", bg2: "#eef1f5", ink: "#151a22", muted: "#5e6776", accent: "#e4572e", card: "#f3f5f8", line: "rgba(228,87,46,.3)", disp: "'Oswald','Anek Bangla',sans-serif" }
  };
  var I = (name, price, old, desc) => ({ name, price, old: old || "", desc: desc || "" });
  var TEMPLATES = [
    {
      id: "menu",
      icon: "\u{1F4CB}",
      bn: "\u09AE\u09C7\u09A8\u09C1 \u09A4\u09BE\u09B2\u09BF\u0995\u09BE",
      en: "Menu list",
      theme: "dark",
      uses: ["title", "sub", "items", "footer"],
      sample: { title: "Coffee & Tea", sub: "Freshly brewed, every cup", footer: "All prices include VAT", items: [I("Espresso", "150", "", "Double shot"), I("Cappuccino", "220", "", "Foamed milk"), I("Caf\xE9 Latte", "230"), I("Masala Tea", "60", "", "Ginger & cardamom"), I("Cold Coffee", "250"), I("Iced Americano", "200"), I("Hot Chocolate", "240"), I("Lemon Tea", "70")] }
    },
    {
      id: "menuPhoto",
      icon: "\u{1F37D}\uFE0F",
      bn: "\u099B\u09AC\u09BF\u09B8\u09B9 \u09AE\u09C7\u09A8\u09C1",
      en: "Menu with photo",
      theme: "cream",
      uses: ["title", "sub", "image", "items", "footer"],
      sample: { title: "Bakery", sub: "Baked fresh every morning", footer: "Order at the counter", items: [I("Butter Croissant", "180"), I("Chocolate Croissant", "220"), I("Danish Pastry", "200"), I("Red Velvet Cake", "320", "", "per slice"), I("Blueberry Cheesecake", "380")] }
    },
    {
      id: "offer",
      icon: "\u{1F3F7}\uFE0F",
      bn: "\u0985\u09AB\u09BE\u09B0 / \u099B\u09BE\u09A1\u09BC",
      en: "Offer / sale",
      theme: "red",
      uses: ["badge", "title", "sub", "image", "price", "footer"],
      sample: { badge: "30% OFF", title: "Weekend Feast", sub: "Family platter for four", footer: "Friday & Saturday only", items: [I("", "1,490", "2,100")] }
    },
    {
      id: "combo",
      icon: "\u{1F371}",
      bn: "\u0995\u09AE\u09CD\u09AC\u09CB \u0985\u09AB\u09BE\u09B0",
      en: "Combo deals",
      theme: "navy",
      uses: ["title", "sub", "items", "footer"],
      sample: { title: "Combo Deals", sub: "Better together, better price", footer: "Offer valid till 31 December", items: [I("Burger Combo", "420", "520", "Burger, fries, drink"), I("Pizza Combo", "790", "950", '10" pizza, garlic bread, 2 drinks'), I("Coffee Break", "360", "450", "Cappuccino & cake")] }
    },
    {
      id: "special",
      icon: "\u2B50",
      bn: "\u0986\u099C\u0995\u09C7\u09B0 \u09B8\u09CD\u09AA\u09C7\u09B6\u09BE\u09B2",
      en: "Today's special",
      theme: "dark",
      uses: ["badge", "title", "sub", "image", "price", "footer"],
      sample: { badge: "TODAY'S SPECIAL", title: "Kacchi Biryani", sub: "Slow-cooked mutton, aromatic rice, borhani", footer: "Served 12 PM \u2013 4 PM", items: [I("", "399", "")] }
    },
    {
      id: "rates",
      icon: "\u{1F4B1}",
      bn: "\u09B0\u09C7\u099F \u09AC\u09CB\u09B0\u09CD\u09A1 (\u09AC\u09CD\u09AF\u09BE\u0982\u0995 / \u09AE\u09C1\u09A6\u09CD\u09B0\u09BE / \u09B8\u09CB\u09A8\u09BE)",
      en: "Rate board (bank / currency / gold)",
      theme: "navy",
      uses: ["title", "sub", "cols", "items", "footer"],
      sample: { title: "Exchange Rates", sub: "Updated today, 10:00 AM", col1: "Buy", col2: "Sell", footer: "Rates may change without notice", items: [I("US Dollar (USD)", "121.50", "122.50"), I("Euro (EUR)", "131.20", "133.00"), I("British Pound (GBP)", "153.40", "155.80"), I("Saudi Riyal (SAR)", "32.10", "32.70"), I("Indian Rupee (INR)", "1.42", "1.48")] }
    },
    {
      id: "notice",
      icon: "\u{1F4E2}",
      bn: "\u09A8\u09CB\u099F\u09BF\u09B6 / \u0998\u09CB\u09B7\u09A3\u09BE",
      en: "Notice / announcement",
      theme: "white",
      uses: ["badge", "title", "sub", "footer"],
      sample: { badge: "\u{1F4E2}", title: "Notice", sub: "The branch will remain closed on 16 December\nfor Victory Day.\n\nOnline service is open as usual.", footer: "Thank you for your understanding" }
    },
    {
      id: "hours",
      icon: "\u{1F558}",
      bn: "\u0996\u09CB\u09B2\u09BE\u09B0 \u09B8\u09AE\u09AF\u09BC",
      en: "Opening hours",
      theme: "green",
      uses: ["title", "sub", "items", "footer"],
      sample: { title: "Opening Hours", sub: "We are open every day", footer: "Kitchen closes 30 minutes earlier", items: [I("Saturday \u2013 Thursday", "8:00 AM \u2013 11:00 PM"), I("Friday", "2:00 PM \u2013 11:00 PM"), I("Public holidays", "10:00 AM \u2013 10:00 PM")] }
    },
    {
      id: "welcome",
      icon: "\u{1F44B}",
      bn: "\u09B8\u09CD\u09AC\u09BE\u0997\u09A4\u09AE",
      en: "Welcome",
      theme: "cream",
      uses: ["badge", "title", "sub", "image", "footer"],
      sample: { badge: "WELCOME TO", title: "Indulge", sub: "Food & Beverage", footer: "Free Wi-Fi \xB7 Ask our staff for the password" }
    },
    {
      id: "happy",
      icon: "\u{1F389}",
      bn: "\u09B9\u09CD\u09AF\u09BE\u09AA\u09BF \u0986\u0993\u09AF\u09BC\u09BE\u09B0 / \u09B8\u09AE\u09AF\u09BC\u09B8\u09C0\u09AE\u09BF\u09A4",
      en: "Happy hour / limited time",
      theme: "green",
      uses: ["badge", "title", "sub", "image", "footer"],
      sample: { badge: "4 PM \u2013 7 PM", title: "Happy Hour", sub: "Buy 1 coffee, get 1 free", footer: "Every day this week" }
    }
  ];
  var TEMPLATE_BY_ID = {};
  TEMPLATES.forEach((t) => {
    TEMPLATE_BY_ID[t.id] = t;
  });
  var esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  var br = (s) => esc(s).replace(/\n/g, "<br>");
  var fitK = (n, few, many) => n <= few ? 1 : Math.max(0.55, 1 - (n - few) / (many - few) * 0.45);
  function tplHtml(it, src, remote) {
    const t = TEMPLATE_BY_ID[it.tpl] || TEMPLATES[0];
    const th = THEMES[it.theme] || THEMES[t.theme] || THEMES.dark;
    const v = `--bg:${th.bg};--bg2:${th.bg2};--ink:${th.ink};--muted:${th.muted};--ac:${th.accent};--card:${th.card};--line:${th.line};--disp:${th.disp}`;
    const items = (it.items || []).filter((x) => x && (x.name || x.price || x.desc)).slice(0, 16);
    const cur = it.cur == null ? "\u09F3" : String(it.cur);
    const money = (p) => p === "" || p == null ? "" : /^[\d.,\s]+$/.test(String(p)) ? `${esc(cur)}${cur && !/\s$/.test(cur) ? " " : ""}${esc(p)}` : esc(p);
    const img = (u, cls) => {
      if (!u) return "";
      const s = src ? src(u) : u, r = remote ? remote(u) : "";
      return `<img class="${cls}" src="${esc(s)}"${r && r !== s ? ` data-remote="${esc(r)}"` : ""} alt="">`;
    };
    const head = `<div class="tp-head">${it.badge && t.uses.indexOf("badge") >= 0 ? `<div class="tp-badge">${esc(it.badge)}</div>` : ""}<div class="tp-title">${esc(it.title)}</div>${it.sub ? `<div class="tp-sub">${br(it.sub)}</div>` : ""}<div class="tp-rule"></div></div>`;
    const foot = it.footer ? `<div class="tp-foot">${esc(it.footer)}</div>` : "";
    const row = (x) => `<div class="tp-row"><div class="tp-rl"><span class="tp-name">${esc(x.name)}</span><span class="tp-dots"></span><span class="tp-price">${money(x.price)}</span></div>${x.desc ? `<div class="tp-desc">${esc(x.desc)}</div>` : ""}</div>`;
    const first = items[0] || {};
    let body = "";
    switch (t.id) {
      case "menu": {
        const k = fitK(items.length, 8, 16), half = Math.ceil(items.length / 2);
        body = `<div class="tp-pad">${head}<div class="tp-cols" style="font-size:${Math.round(60 * k)}px"><div class="tp-col">${items.slice(0, half).map(row).join("")}</div><div class="tp-col">${items.slice(half).map(row).join("")}</div></div><div class="tp-col1" style="font-size:${Math.round(58 * fitK(items.length, 9, 16))}px">${items.map(row).join("")}</div>${foot}</div>`;
        break;
      }
      case "menuPhoto": {
        const k = fitK(items.length, 5, 12);
        body = `<div class="tp-split"><div class="tp-ph">${img(it.image, "tp-cover") || '<div class="tp-noimg">\u{1F37D}\uFE0F</div>'}</div><div class="tp-side">${head}<div class="tp-col1 tp-show" style="font-size:${Math.round(54 * k)}px">${items.map(row).join("")}</div>${foot}</div></div>`;
        break;
      }
      case "offer":
        body = `${img(it.image, "tp-bgimg")}<div class="tp-shade"></div><div class="tp-offer">${it.badge ? `<div class="tp-burst">${esc(it.badge)}</div>` : ""}<div class="tp-title">${esc(it.title)}</div>${it.sub ? `<div class="tp-sub">${br(it.sub)}</div>` : ""}
        <div class="tp-prices">${first.price ? `<span class="tp-now">${money(first.price)}</span>` : ""}${first.old ? `<span class="tp-was">${money(first.old)}</span>` : ""}</div>${foot}</div>`;
        break;
      case "combo":
        body = `<div class="tp-pad">${head}<div class="tp-cards">${items.slice(0, 3).map((x, i) => `<div class="tp-card"><div class="tp-cn">${i + 1}</div><div class="tp-name">${esc(x.name)}</div>${x.desc ? `<div class="tp-desc">${esc(x.desc)}</div>` : ""}<div class="tp-cp">${x.old ? `<span class="tp-was">${money(x.old)}</span>` : ""}<span class="tp-now">${money(x.price)}</span></div></div>`).join("")}</div>${foot}</div>`;
        break;
      case "special":
        body = `<div class="tp-spec"><div class="tp-st">${it.badge ? `<div class="tp-badge">${esc(it.badge)}</div>` : ""}<div class="tp-title">${esc(it.title)}</div>${it.sub ? `<div class="tp-sub">${br(it.sub)}</div>` : ""}
        ${first.price ? `<div class="tp-tag"><span>${money(first.price)}</span></div>` : ""}${foot}</div><div class="tp-sp">${img(it.image, "tp-round") || '<div class="tp-round tp-noimg">\u2B50</div>'}</div></div>`;
        break;
      case "rates": {
        const k = fitK(items.length, 6, 14);
        body = `<div class="tp-pad">${head}<div class="tp-table" style="font-size:${Math.round(56 * k)}px"><div class="tp-tr tp-th"><span></span><b>${esc(it.col1 || "")}</b><b>${esc(it.col2 || "")}</b></div>
        ${items.map((x) => `<div class="tp-tr"><span>${esc(x.name)}</span><b>${esc(x.price)}</b><b>${esc(x.old)}</b></div>`).join("")}</div>${foot}</div>`;
        break;
      }
      case "notice":
        body = `<div class="tp-band"></div><div class="tp-pad tp-note">${it.badge ? `<div class="tp-icon">${esc(it.badge)}</div>` : ""}<div class="tp-title">${esc(it.title)}</div><div class="tp-rule"></div>${it.sub ? `<div class="tp-body">${br(it.sub)}</div>` : ""}${foot}</div>`;
        break;
      case "hours":
        body = `<div class="tp-pad">${head}<div class="tp-hours">${items.map((x) => `<div class="tp-hr"><span>${esc(x.name)}</span><b>${esc(x.price)}</b></div>`).join("")}</div>${foot}</div>`;
        break;
      case "welcome":
        body = `<div class="tp-wel">${img(it.image, "tp-logo")}${it.badge ? `<div class="tp-badge">${esc(it.badge)}</div>` : ""}<div class="tp-title">${esc(it.title)}</div>${it.sub ? `<div class="tp-sub">${br(it.sub)}</div>` : ""}<div class="tp-rule"></div>${foot}</div>`;
        break;
      case "happy":
        body = `${img(it.image, "tp-bgimg")}<div class="tp-shade"></div><div class="tp-happy"><div class="tp-title">${esc(it.title)}</div>${it.badge ? `<div class="tp-time">${esc(it.badge)}</div>` : ""}${it.sub ? `<div class="tp-sub">${br(it.sub)}</div>` : ""}${foot}</div>`;
        break;
      default:
    }
    return `<div class="tp tpl-${t.id}${it.image ? " tp-hasimg" : ""}" style="${v}">${body}</div>`;
  }
  var TPL_CSS = `
.tp{position:relative;width:1920px;height:1080px;overflow:hidden;background:var(--bg);background-image:radial-gradient(1400px 900px at 30% 20%,var(--bg2),var(--bg) 70%);color:var(--ink);font-family:'Poppins','Hind Siliguri',sans-serif;transform-origin:0 0;line-height:1.2}
.tp.sl-port{width:1080px;height:1920px}
.tp *{box-sizing:border-box}
.tp-pad{position:absolute;top:0;left:0;right:0;bottom:0;padding:80px 110px 70px;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column}
.sl-port .tp-pad{padding:110px 80px 90px}
.tp-head{text-align:center;margin-bottom:46px}
.tp-badge{display:inline-block;font-family:'Montserrat','Hind Siliguri',sans-serif;font-weight:700;letter-spacing:.22em;font-size:30px;color:var(--ac);border:2px solid var(--line);border-radius:60px;padding:10px 30px;margin-bottom:22px}
.tp-title{font-family:var(--disp);font-weight:700;font-size:120px;line-height:1.02;color:var(--ink)}
.sl-port .tp-title{font-size:110px}
.tp-sub{font-size:40px;color:var(--muted);margin-top:16px}
.tp-rule{width:200px;height:4px;margin:32px auto 0;background:var(--ac);border-radius:4px}
.tp-foot{margin-top:auto;text-align:center;font-size:32px;color:var(--muted);padding-top:30px}
.tp-cols{margin:auto 0;-webkit-box-align:start;-webkit-align-items:flex-start;align-items:flex-start;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-pack:justify;-webkit-justify-content:space-between;justify-content:space-between}
.tp-col{width:47%}
.tp-col1{display:none}
.sl-port .tp-cols{display:none}
.sl-port .tp-col1,.tp-col1.tp-show{display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center;-webkit-box-flex:1;-webkit-flex:1;flex:1}
.tp-row{margin-bottom:.62em}
.tp-rl{display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-align:end;-webkit-align-items:flex-end;align-items:flex-end}
.tp-name{font-weight:600;color:var(--ink)}
.tp-dots{-webkit-box-flex:1;-webkit-flex:1;flex:1;border-bottom:3px dotted var(--line);margin:0 .4em .28em}
.tp-price{font-weight:700;color:var(--ac);white-space:nowrap}
.tp-desc{font-size:.62em;color:var(--muted);margin-top:.15em}
.tp-split{position:absolute;top:0;left:0;right:0;bottom:0;display:-webkit-box;display:-webkit-flex;display:flex}
.tp-ph{width:44%;height:100%;position:relative;overflow:hidden;background:var(--bg2)}
.tp-side{-webkit-box-flex:1;-webkit-flex:1;flex:1;padding:80px 90px 70px;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column}
.sl-port .tp-split{-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column}
.sl-port .tp-ph{width:100%;height:38%}
.sl-port .tp-side{padding:70px 80px 80px}
.tp-cover,.tp-bgimg{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover}
.tp-noimg{position:absolute;top:0;left:0;width:100%;height:100%;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-align:center;-webkit-align-items:center;align-items:center;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center;font-size:220px;opacity:.5}
.tp-shade{position:absolute;top:0;left:0;right:0;bottom:0;background:-webkit-linear-gradient(left,var(--bg) 0%,rgba(0,0,0,.55) 55%,rgba(0,0,0,0) 100%);background:linear-gradient(90deg,var(--bg) 0%,rgba(0,0,0,.55) 55%,rgba(0,0,0,0) 100%)}
.tp:not(.tp-hasimg) .tp-shade{display:none}
.sl-port .tp-shade{background:-webkit-linear-gradient(bottom,var(--bg) 0%,rgba(0,0,0,.5) 55%,rgba(0,0,0,0) 100%);background:linear-gradient(0deg,var(--bg) 0%,rgba(0,0,0,.5) 55%,rgba(0,0,0,0) 100%)}
.tp-offer,.tp-happy{position:absolute;left:120px;top:0;bottom:0;width:980px;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center}
.sl-port .tp-offer,.sl-port .tp-happy{left:80px;right:80px;width:auto;top:auto;bottom:110px;-webkit-box-pack:end;-webkit-justify-content:flex-end;justify-content:flex-end}
.tp-offer .tp-title{font-size:170px}
.tp-burst{-webkit-align-self:flex-start;align-self:flex-start;background:var(--ac);color:#1b1205;font-family:'Montserrat','Hind Siliguri',sans-serif;font-weight:800;font-size:54px;padding:18px 40px;border-radius:20px;margin-bottom:30px;-webkit-transform:rotate(-3deg);transform:rotate(-3deg)}
.tp-prices{margin-top:36px;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-align:baseline;-webkit-align-items:baseline;align-items:baseline}
.tp-now{font-family:'Montserrat','Hind Siliguri',sans-serif;font-weight:800;font-size:140px;color:var(--ac);line-height:1}
.tp-was{font-size:60px;color:var(--muted);text-decoration:line-through;margin-left:30px}
.tp-offer .tp-foot,.tp-happy .tp-foot{margin-top:40px;text-align:left;padding-top:0}
.tp-cards{-webkit-box-flex:1;-webkit-flex:1;flex:1;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-pack:justify;-webkit-justify-content:space-between;justify-content:space-between}
.tp-card{width:31.5%;background:var(--card);border:2px solid var(--line);border-radius:40px;padding:46px 40px;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column;position:relative}
.sl-port .tp-cards{-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column}
.sl-port .tp-card{width:100%;margin-bottom:34px;-webkit-box-flex:1;-webkit-flex:1;flex:1}
.tp-cn{position:absolute;top:-28px;left:40px;width:62px;height:62px;border-radius:50%;background:var(--ac);color:#1b1205;font-weight:800;font-size:34px;text-align:center;line-height:62px}
.tp-card .tp-name{font-size:56px;line-height:1.1}
.tp-card .tp-desc{font-size:32px;margin-top:14px}
.tp-cp{margin-top:auto;padding-top:24px}
.tp-card .tp-now{font-size:96px}
.tp-card .tp-was{font-size:44px;margin:0 0 0 0;display:block}
.tp-spec{position:absolute;top:0;left:0;right:0;bottom:0;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-align:center;-webkit-align-items:center;align-items:center;padding:0 110px}
.tp-st{width:50%}
.tp-sp{width:50%;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center}
.tp-round{width:780px;height:780px;border-radius:50%;object-fit:cover;border:14px solid var(--line);box-shadow:0 40px 90px rgba(0,0,0,.45);position:relative}
.sl-port .tp-spec{-webkit-box-orient:vertical;-webkit-flex-direction:column-reverse;flex-direction:column-reverse;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center;padding:80px;text-align:center}
.sl-port .tp-st,.sl-port .tp-sp{width:100%}
.sl-port .tp-round{width:760px;height:760px;margin-bottom:70px}
.tp-spec .tp-title{font-size:130px}
.tp-tag{display:inline-block;margin-top:46px;background:var(--ac);color:#1b1205;border-radius:30px;padding:16px 46px}
.tp-tag span{font-family:'Montserrat','Hind Siliguri',sans-serif;font-weight:800;font-size:100px}
.tp-spec .tp-foot{text-align:left;margin-top:40px}
.sl-port .tp-spec .tp-foot{text-align:center}
.tp-table{-webkit-box-flex:1;-webkit-flex:1;flex:1}
.tp-tr{display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-align:center;-webkit-align-items:center;align-items:center;padding:.42em .7em;border-radius:.3em}
.tp-tr:nth-child(even){background:var(--card)}
.tp-tr span{-webkit-box-flex:1;-webkit-flex:1;flex:1;font-weight:600}
.tp-tr b{width:22%;text-align:right;color:var(--ac);font-family:'Montserrat','Hind Siliguri',sans-serif}
.sl-port .tp-tr b{width:26%}
.tp-th{background:none!important;font-size:.7em}
.tp-th b{color:var(--muted)}
.tp-band{position:absolute;left:0;top:0;bottom:0;width:36px;background:var(--ac)}
.sl-port .tp-band{width:auto;right:0;bottom:auto;height:30px}
.tp-note{text-align:center;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center}
.tp-icon{font-size:140px;margin-bottom:10px}
.tp-body{font-size:58px;line-height:1.45;margin-top:46px;color:var(--ink)}
.tp-note .tp-foot{margin-top:60px}
.tp-hours{-webkit-box-flex:1;-webkit-flex:1;flex:1;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center;max-width:1300px;width:100%;margin:0 auto}
.tp-hr{display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-pack:justify;-webkit-justify-content:space-between;justify-content:space-between;font-size:58px;padding:28px 0;border-bottom:3px solid var(--line)}
.sl-port .tp-hr{display:block;text-align:center;font-size:56px}
.sl-port .tp-hr b{display:block;margin-top:10px}
.tp-hr b{color:var(--ac)}
.tp-wel{position:absolute;top:0;left:0;right:0;bottom:0;display:-webkit-box;display:-webkit-flex;display:flex;-webkit-box-orient:vertical;-webkit-flex-direction:column;flex-direction:column;-webkit-box-align:center;-webkit-align-items:center;align-items:center;-webkit-box-pack:center;-webkit-justify-content:center;justify-content:center;text-align:center;padding:80px}
.tp-logo{max-width:640px;max-height:300px;object-fit:contain;margin-bottom:50px}
.tp-wel .tp-title{font-size:200px}
.tp-wel .tp-sub{font-size:58px}
.tp-wel .tp-foot{margin-top:60px}
.tp-happy .tp-title{font-size:190px}
.tp-time{-webkit-align-self:flex-start;align-self:flex-start;font-family:'Montserrat','Hind Siliguri',sans-serif;font-weight:800;font-size:76px;color:#1b1205;background:var(--ac);border-radius:24px;padding:14px 40px;margin:26px 0 10px}
.tp-happy .tp-sub{font-size:60px;color:var(--ink)}
`;
  function ensureTplCss(doc) {
    const d = doc || document;
    if (d.getElementById("tp-css")) return;
    const s = d.createElement("style");
    s.id = "tp-css";
    s.textContent = TPL_CSS;
    (d.head || d.documentElement).appendChild(s);
  }

  // tv-src/tpl-admin.js
  window.AtithiTpl = { THEMES, TEMPLATES, TEMPLATE_BY_ID, tplHtml, ensureTplCss };
})();
