/* RAP Catering — menu, order builder, RU/EN and motion. Vanilla JS, no build step. */
(() => {
  document.documentElement.classList.add("js");
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const MENU = window.RAP_MENU || [];
  const RU = window.RAP_MENU_RU || { cats: {}, groups: {}, items: {} };
  const I18N = window.RAP_I18N;
  const PHOTOS = window.RAP_PHOTOS || {};
  const PV = "?v=24";                              // bump when dish photos are replaced, so browsers drop the old ones
  const LOCAL = new Set(window.RAP_LOCAL || []); // dishes with our own catering photos in assets/menu/
  const PROMO = window.RAP_PROMO || {};
  const NO_MEAT = new Set(window.RAP_NO_MEAT || []); // dishes with no meat or fish among the listed ingredients
  const CONTACT_EMAIL = "hello@rapcatering.com"; // TODO: real address
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  // The English version shows dollars, the Russian one roubles. The dollar prices were made from rouble ones at 1 ₽ = $0.012, so they convert back to round numbers.
  const RUB_PER_USD = 1 / 0.012;
  const money = n => lang === "ru" ? String(Math.round(n * RUB_PER_USD)).replace(/\B(?=(\d{3})+$)/g, "\u00a0") + "\u00a0₽" : "$" + n.toFixed(2);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------- storage ---------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };

  /* ---------- language ---------- */
  let lang = store.get("rap-lang", null) || ((navigator.language || "").toLowerCase().startsWith("ru") ? "ru" : "en");
  const qsLang = new URLSearchParams(location.search).get("lang");
  if (qsLang in I18N) lang = qsLang;
  const t = (k, vars) => {
    let s = I18N[lang][k] ?? I18N.en[k] ?? k;
    if (vars && typeof s === "string") Object.entries(vars).forEach(([a, b]) => s = s.replace("{" + a + "}", b));
    return s;
  };

  /* ---------- data ---------- */
  const ITEMS = {};
  MENU.forEach(cat => cat.groups.forEach(g => g.items.forEach(([id, name, desc, price, unit, weight, flag]) => {
    ITEMS[id] = { id, name, desc, price, unit, weight, signature: flag === "signature", cat: cat.id, group: g.title, veg: NO_MEAT.has(id),
      img: LOCAL.has(id) ? `assets/menu/${id}.webp${PV}` : null,          // 960 px
      imgS: LOCAL.has(id) ? `assets/menu/s/${id}.webp${PV}` : null,       // 480 px, what phones and tiles load
      imgT: LOCAL.has(id) ? `assets/menu/t/${id}.webp${PV}` : null };     // 128 px, cart and set thumbnails
  })));
  // what a dish is made of, read from its English name and ingredient list. The menu filters work on these groups.
  const TAGS = [["pork", /mortadella|prosciutto|bacon|\bham\b|coppa|pepperoni|sausage/], ["beef", /beef|pastrami|veal/], ["chicken", /chicken/],
    ["fish", /salmon|trout|tuna|herring|anchov|caviar/], ["seafood", /shrimp|prawn|crab/],
    ["dairy", /chees|mozzarella|stracciatella|cheddar|gorgonzola|brie|camembert|parmesan|feta|mascarpone|cream|milk|butter/], ["nuts", /pistachio|pecan|walnut|almond|peanut|pine nut|pesto/]];
  Object.values(ITEMS).forEach(it => {
    const s = (it.name + " " + it.desc).toLowerCase().replace("peanut butter", "peanut").replace("coconut milk", "coconut");
    it.tags = new Set(TAGS.filter(([, re]) => re.test(s)).map(([k]) => k));
  });
  const nameOf = it => lang === "ru" && RU.items[it.id] ? RU.items[it.id][0] : it.name;
  const descOf = it => lang === "ru" && RU.items[it.id] ? RU.items[it.id][1] : it.desc;
  const catTitle = c => lang === "ru" && RU.cats[c.id] ? RU.cats[c.id][0] : c.title;
  const catNote = c => lang === "ru" && RU.cats[c.id] ? RU.cats[c.id][1] : (c.note || "");
  const groupTitle = g => lang === "ru" && RU.groups[g.title] ? RU.groups[g.title] : g.title;
  const weightOf = it => it.weight ? it.weight.replace(" g", " " + t("g")) : "";
  const unitLabel = it => t("unit." + it.unit) + (it.weight ? " · " + weightOf(it) : "");
  const qtyLabel = (it, q) => it.unit === "100g" ? (q * 100 >= 1000 ? (q / 10).toFixed(1).replace(/\.0$/, "").replace(".", lang === "ru" ? "," : ".") + " " + t("kg") : q * 100 + " " + t("g")) : q;
  const isPiece = it => it.unit !== "100g";

  /* ---------- cart state ---------- */
  let cart = store.get("rap-cart", {});
  Object.keys(cart).forEach(id => { if (!ITEMS[id]) delete cart[id]; });
  let guests = store.get("rap-guests", 20);
  let promo = store.get("rap-promo", null);
  if (promo && !PROMO[promo]) promo = null;
  let setsIn = store.get("rap-sets", {}); // set key → how many times it was added
  function setQty(id, q, from) {
    q = Math.max(0, Math.min(999, q | 0));
    const before = cart[id] || 0;
    if (q) cart[id] = q; else delete cart[id];
    store.set("rap-cart", cart);
    if (q > before && from) flyToCart(from);
    render();
  }
  const defaultQty = it => isPiece(it) ? (it.weight && parseInt(it.weight) < 100 ? 10 : 1) : 5;
  // A set costs SET_OFF % less than its dishes one by one. The discount counts for every complete set still in the order;
  // extra dishes on top are fine, but taking a dish out of the set drops that set's discount.
  function setDeal() {
    const rem = { ...cart }, names = []; let off = 0;
    SETS.forEach(s => {
      let n = setsIn[s.key] || 0; if (!n) return;
      Object.entries(s.items).forEach(([id, q]) => { n = Math.min(n, Math.floor((rem[id] || 0) / q)); });
      if (n <= 0) return;
      Object.entries(s.items).forEach(([id, q]) => { rem[id] -= q * n; });
      off += (setTotal(s) - setPrice(s)) * n; names.push(s[lang][1] + (n > 1 ? " × " + n : ""));
    });
    return { off: Math.round(off * 100) / 100, names };
  }
  const totals = () => {
    const ids = Object.keys(cart);
    const food = ids.reduce((sum, id) => sum + ITEMS[id].price * cart[id], 0);
    const deal = setDeal();
    const pct = promo ? PROMO[promo] : 0;
    const disc = Math.round((food - deal.off) * pct) / 100;
    return { ids, food, pct, disc, setOff: deal.off, setNames: deal.names, total: food - deal.off - disc };
  };

  // The order counts dishes only. The service (delivery, the oven and the crew at the venue) is shown next to it as a rough range and is never added to the total.
  // PLACEHOLDER figures until the real ones are known: a share of the dishes, but not less than a floor. In dollars, like the menu prices.
  const SERVICE = { from: 0.15, to: 0.25, minFrom: 120, minTo: 180 };
  const serviceRange = food => {
    const nice = v => lang === "ru" ? Math.round(v * RUB_PER_USD / 500) * 500 / RUB_PER_USD : Math.round(v / 5) * 5; // round to 500 ₽ or to $5
    const lo = nice(Math.max(SERVICE.minFrom, food * SERVICE.from)), hi = nice(Math.max(SERVICE.minTo, food * SERVICE.to));
    return lang === "ru" ? money(lo).replace(/\u00a0₽$/, "") + "–" + money(hi) : "$" + lo.toFixed(0) + "–$" + hi.toFixed(0);
  };

  /* ---------- sets (5) ---------- */
  const SETS = [
    { key: "lunch", en: ["For the office", "Team lunch", "pizza sandwiches, salad, mini burgers, brownies"], ru: ["В офис", "Обед", "пицца-сэндвичи, салат, мини-бургеры, брауни"],
      items: { "ps-mortadella": 5, "ps-chicken": 5, "salad-caesar-chicken": 20, "mini-burger-classic": 20, "cake-brownie": 20 } },
    { key: "party", star: true, en: ["Standing reception", "Party", "9 bites per guest"], ru: ["Фуршет", "Вечеринка", "9 закусок на гостя"],
      items: { "canape-salmon": 20, "cracker-shrimp": 20, "crostini-tomato": 20, "toast-tartare": 20, "mini-burger-cherry": 20, "mini-hotdog-classic": 20, "taco-shrimp": 20, "cheesecake-classic": 20, "churros-chocolate": 20 } },
    { key: "pizza", en: ["Trays to share", "Pizza night", "pizza, antipasti and tiramisu"], ru: ["Подносы на всех", "Пицца-вечер", "пицца, антипасти и тирамису"],
      items: { "ps-mortadella": 4, "ps-beef": 4, "ps-caprese": 2, "pizza-margherita": 2, "pizza-pepperoni": 2, "pizza-pear": 1, "anti-prosciutto": 5, "anti-olives": 3, "dessert-tiramisu": 20 } },
    { key: "late", en: ["Late night", "Afterparty", "burgers, hot dogs, tacos and churros"], ru: ["Поздний вечер", "Афтепати", "бургеры, хот-доги, тако и чуррос"],
      items: { "mini-burger-classic": 20, "mini-burger-bacon": 20, "mini-hotdog-raspberry": 20, "taco-beef": 20, "ps-beef": 5, "churros-matcha": 20 } },
    { key: "fresh", en: ["Light & green", "Fresh", "salads, skewers and fruit desserts"], ru: ["Легко и свежо", "Фреш", "салаты, шпажки и фруктовые десерты"],
      items: { "salad-blueberry": 20, "salad-yuzu": 15, "veg-beet-hummus": 6, "crostini-veg": 20, "skewer-camembert": 20, "skewer-shrimp": 20, "dessert-pannacotta-mango": 20, "dessert-mochi-coconut": 10 } },
  ];
  const SET_OFF = 10; // % off a ready-made set (figure confirmed by the owner, 2026-12-06)
  const setTotal = s => Object.entries(s.items).reduce((sum, [id, q]) => sum + ITEMS[id].price * q, 0);
  const setPrice = s => Math.round(setTotal(s) * (100 - SET_OFF)) / 100;

  /* ---------- i18n apply ---------- */
  function applyStatic() {
    document.documentElement.lang = lang;
    document.title = t("meta.title");
    $('meta[name="description"]')?.setAttribute("content", t("meta.desc"));
    $$("[data-i18n]").forEach(el => el.textContent = t(el.dataset.i18n));
    $$("[data-i18n-html]").forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); if (el.hasAttribute("data-split")) split(el); });
    $$("[data-i18n-ph]").forEach(el => el.placeholder = t(el.dataset.i18nPh));
    $$("[data-i18n-alt]").forEach(el => el.alt = t(el.dataset.i18nAlt));
    $$("[data-i18n-aria]").forEach(el => el.setAttribute("aria-label", t(el.dataset.i18nAria)));
    $$("[data-lang]").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === lang));
    const facts = $$(".hero-facts b");
    if (facts[1]) facts[1].textContent = Object.keys(ITEMS).length;
    if (facts[2]) facts[2].innerHTML = lang === "ru" ? "24<small>ч</small>" : "24<small>h</small>";
    $$('[data-i18n="sets.p"]').forEach(el => el.textContent = t("sets.p", { n: SET_OFF }));
  }
  function setLang(l) {
    if (l === lang) return;
    lang = l; store.set("rap-lang", l);
    applyStatic(); renderMenu(); renderSets(); renderLofts(); renderEvents(); renderMarquee(); renderKnow(); renderKit(); renderFaq(); render(); measure(); observeReveals();
    $$("[data-split]").forEach(el => el.classList.add("in"));
    window.dispatchEvent(new CustomEvent("rap:lang", { detail: lang }));
  }

  /* split headings into words that slide up from a mask */
  function split(el) {
    const walk = node => [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(p => {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
          const w = document.createElement("span"); w.className = "w";
          const i = document.createElement("span"); i.textContent = p; w.appendChild(i); frag.appendChild(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== "BR") walk(n);
    });
    walk(el);
    $$(".w > span", el).forEach((s, i) => s.style.transitionDelay = i * 55 + "ms");
  }

  /* ---------- marquee ---------- */
  const marqueeIcons = ["sandwich", "burger", "cherry", "churros", "hotdog", "soda"].map(n => `assets/hero/cut-${n}-s.webp${n === "burger" ? PV : ""}`); // half-size stickers are plenty for the ribbon
  function renderMarquee() {
    const m = $("[data-marquee]"); if (!m) return;
    const one = t("marquee").map((w, i) => `<span>${w}</span><img src="${marqueeIcons[i % marqueeIcons.length]}" alt="" decoding="async">`).join("");
    m.innerHTML = one + one + one;
  }

  /* ---------- menu ---------- */
  const tabs = $("[data-tabs]"), body = $("[data-menu]");
  // the pages of the menu: its sections, and the ready-made sets as the last page
  // the delivery van: red with a white roof, a row of checks along its side and the mascot in a round badge. Drawn facing right.
  let vanN = 0;
  const vanHTML = () => `<span class="van" aria-hidden="true"><svg viewBox="0 0 260 140"><defs><clipPath id="vanb${++vanN}"><path d="M22 106V26Q22 16 32 16H168Q178 16 178 26V38H194Q202 38 206 46L214 62Q238 66 242 82V100Q242 106 236 106Z"/></clipPath></defs><g class="van-speed"><path d="M0 54h16M5 73h13M0 92h16"/></g><g class="van-notes"><path d="M128 12v-13l9-3v12.5a3.6 3 0 1 1-2.2-2.8v-6.6l-4.6 1.5v11.6a3.6 3 0 1 1-2.2-2.8z"/><path d="M148 4v-13l9-3v12.5a3.6 3 0 1 1-2.2-2.8v-6.6l-4.6 1.5v11.6a3.6 3 0 1 1-2.2-2.8z"/></g><ellipse class="van-shadow" cx="134" cy="127" rx="112" ry="5"/><path class="van-grip" d="M70 3V-4H102V3"/><rect class="van-box" x="52" y="1" width="68" height="17" rx="3.5"/><circle class="van-spk" cx="64.5" cy="9.5" r="5.6"/><circle class="van-cone" cx="64.5" cy="9.5" r="2.3"/><circle class="van-spk" cx="107.5" cy="9.5" r="5.6"/><circle class="van-cone" cx="107.5" cy="9.5" r="2.3"/><rect class="van-deck" x="76" y="5" width="20" height="8.5" rx="1.5"/><path class="van-body" d="M22 106V26Q22 16 32 16H168Q178 16 178 26V38H194Q202 38 206 46L214 62Q238 66 242 82V100Q242 106 236 106Z"/><g clip-path="url(#vanb${vanN})"><path class="van-drip" d="M14 8H186V26H178V28Q178 32 174 32Q170 32 170 28V26H164V35Q164 40 159.5 40Q155 40 155 35V26H146V29Q146 33 142 33Q138 33 138 29V26H14Z"/></g><path class="van-line" d="M22 106V26Q22 16 32 16H168Q178 16 178 26V38H194Q202 38 206 46L214 62Q238 66 242 82V100Q242 106 236 106Z"/><rect class="van-win" x="44" y="44" width="80" height="34" rx="3"/><path class="van-pend" d="M108 44v6"/><path class="van-shade" d="M102 56q6-9 12 0z"/><rect class="van-b1" x="100" y="66" width="5.4" height="11" rx="1.6"/><rect class="van-b2" x="108.6" y="66" width="5.4" height="11" rx="1.6"/><rect class="van-ctr" x="39" y="77" width="90" height="6.4" rx="2.4"/><path class="van-aw" d="M40 30H128L135 46H33Z"/><path class="van-aws" d="M51 30H62L58.5 46H45.8ZM73 30H84L84.0 46H71.2ZM95 30H106L109.5 46H96.8ZM117 30H128L135.0 46H122.2Z"/><path class="van-awl" d="M40 30H128L135 46H33Z"/><text class="van-tag" x="153" y="72" text-anchor="middle">RAP</text><path class="van-star" d="M153 81l1.9 4 4.4.5-3.3 3 .9 4.3-3.9-2.2-3.9 2.2.9-4.3-3.3-3 4.4-.5z"/><path class="van-glass" d="M184 45H193Q198.5 45 201 50L208 64H184Z"/><path class="van-glint" d="M191 50l-2.5 9"/><path class="van-door" d="M179 40V104"/><path class="van-handle" d="M185 74h8"/><rect class="van-bump" x="234" y="97" width="14" height="9" rx="4.5"/><rect class="van-bump" x="16" y="97" width="12" height="9" rx="4.5"/><path class="van-lamp" d="M235 77q7 2 7 10l-8 1z"/><g class="van-wheel"><circle class="van-tire" cx="60" cy="110" r="17"/><circle class="van-wall" cx="60" cy="110" r="12.6"/><circle class="van-rim" cx="60" cy="110" r="9.4"/><path class="van-spoke" d="M60 110L60.0 101.0M60 110L68.6 107.2M60 110L65.3 117.3M60 110L54.7 117.3M60 110L51.4 107.2"/><circle class="van-hub" cx="60" cy="110" r="2.8"/></g><g class="van-wheel"><circle class="van-tire" cx="206" cy="110" r="17"/><circle class="van-wall" cx="206" cy="110" r="12.6"/><circle class="van-rim" cx="206" cy="110" r="9.4"/><path class="van-spoke" d="M206 110L206.0 101.0M206 110L214.6 107.2M206 110L211.3 117.3M206 110L200.7 117.3M206 110L197.4 107.2"/><circle class="van-hub" cx="206" cy="110" r="2.8"/></g></svg><i class="van-m mask mascot"></i></span>`;
  const SETS_PAGE = { id: "sets", sets: true };
  const PAGES = [...MENU, SETS_PAGE];
  const pageTitle = c => c.sets ? t("sets.tab") : catTitle(c);
  let curCat = MENU[0].id;
  function renderMenu() {
    tabs.innerHTML = PAGES.map(c => `<button class="cat-btn${c.sets ? " is-sets" : ""}" role="tab" aria-selected="${c.id === curCat}" aria-controls="cat-${c.id}" id="tab-${c.id}" data-tab="${c.id}">
      <span class="t">${pageTitle(c)}</span>${c.sets ? `<small class="off">−${SET_OFF}%</small>` : `<small data-n="${c.id}" hidden></small>`}</button>`).join("");
    const lane = `<i class="lane" aria-hidden="true"><b class="lane-road"></b>${vanHTML()}</i>`;
    body.innerHTML = MENU.map(c => `
      <div class="cat${c.id === "ps" ? " feature" : ""}" id="cat-${c.id}" data-cat="${c.id}" role="tabpanel" aria-labelledby="tab-${c.id}">
        <header class="cat-head"><h3 class="cond">${catTitle(c)}</h3>${catNote(c) ? `<p>${catNote(c)}</p>` : ""}</header>
        <div class="cat-none" hidden><p>${t("filter.none")}</p><button class="btn light" type="button" data-filter-reset>${t("filter.reset")}</button></div>
        ${c.groups.map(g => `<div class="group">${c.groups.length > 1 ? `<h4>${groupTitle(g)}</h4>` : ""}<div class="grid">${g.items.map(i => dish(ITEMS[i[0]], c.id === "ps")).join("")}</div></div>`).join("")}
        ${pageFoot(c)}
      </div>${lane}`).join("") + `
      <div class="cat cat-sets" id="cat-sets" data-cat="sets" role="tabpanel" aria-labelledby="tab-sets">
        <header class="cat-head"><h3 class="cond">${t("sets.h2").replace(/<[^>]+>/g, "")}<span class="off cond">−${SET_OFF}%</span></h3><p>${t("sets.p", { n: SET_OFF })}</p></header>
        <div class="set-grid" data-sets="menu"></div>
        ${pageFoot(SETS_PAGE)}
      </div>`;
    $$(".dish .ph img", body).forEach(img => img.addEventListener("error", () => img.replaceWith(Object.assign(document.createElement("div"), { className: "noimg", innerHTML: '<i class="mask mascot"></i>' })), { once: true }));
    renderFilter(); applyFilter();
    lanes = $$(".lane", body); setCur(curCat); placeBook();
  }
  // the foot of a page: where a flip to the left or right leads, like the corners of a printed menu
  function pageFoot(c) {
    const i = PAGES.indexOf(c), prev = PAGES[i - 1], next = PAGES[i + 1];
    return `<footer class="page-foot">
      ${prev ? `<button class="page-nav" type="button" data-tab="${prev.id}" aria-label="${t("page.prev")}"><b aria-hidden="true">←</b><span>${pageTitle(prev)}</span></button>` : "<span></span>"}
      <span class="page-n">${t("page.of", { a: i + 1, b: PAGES.length })}</span>
      ${next ? `<button class="page-nav${next.sets ? " to-deal" : ""}" type="button" data-tab="${next.id}" aria-label="${t("page.next")}"><span>${pageTitle(next)}${next.sets ? ` <i>−${SET_OFF}%</i>` : ""}</span><b aria-hidden="true">→</b></button>` : "<span></span>"}
    </footer>`;
  }

  /* filters act on the whole menu: leave out dishes with some ingredients, or keep only the dishes that have some.
     They read the ingredient lists as printed in the menu (TAGS above): a convenience, not an allergen guarantee, and the panel says so. */
  const filt = { veg: false, no: new Set(), only: new Set() };
  const filtN = () => (filt.veg ? 1 : 0) + filt.no.size + filt.only.size;
  const passes = it => (!filt.veg || it.veg) && ![...filt.no].some(k => it.tags.has(k)) && (!filt.only.size || [...filt.only].some(k => it.tags.has(k)));
  const fPanel = $("[data-filter-panel]"), fBtn = $("[data-filter]");
  const LEAF = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M20 4C10 4 5 9 5 15c0 1.6.4 3 1 4 1-5 4-8 9-10-4 3-6 6-7 11 6 1 12-3 12-16Z" fill="currentColor"/></svg>`;
  function renderFilter() {
    const chips = kind => TAGS.map(([k]) => `<button class="mf-chip" type="button" data-f="${kind}:${k}" aria-pressed="false">${t("f." + k)}</button>`).join("");
    $("[data-filter-body]").innerHTML = `<button class="mf-chip mf-veg" type="button" data-f="veg" aria-pressed="false">${LEAF}<span>${t("veg.toggle")}</span></button>
      <p class="mf-label">${t("filter.no")}</p><div class="mf-chips no">${chips("no")}</div>
      <p class="mf-label">${t("filter.only")}</p><div class="mf-chips only">${chips("only")}</div>
      <p class="mf-note">${t("filter.note")}</p>`;
  }
  function applyFilter() {
    const on = filtN(); let shown = 0;
    $$(".cat:not(.cat-sets)", body).forEach(cat => {
      let n = 0;
      $$(".group", cat).forEach(g => {
        let any = 0;
        $$(".dish", g).forEach(d => { const ok = passes(ITEMS[d.dataset.id]); d.hidden = !ok; any += ok; });
        g.hidden = !any; n += any;
      });
      $(".cat-none", cat).hidden = !!n; shown += n;
      const cnt = $(`[data-n="${cat.dataset.cat}"]`, tabs);   // with a filter on, each tab says how many dishes are left in its section
      if (cnt) { cnt.textContent = n; cnt.hidden = !on; cnt.parentNode.classList.toggle("empty", !n); }
    });
    $$("[data-f]").forEach(b => { const [kind, k] = b.dataset.f.split(":"); b.setAttribute("aria-pressed", kind === "veg" ? filt.veg : filt[kind].has(k)); });
    $$("[data-filter-n]").forEach(b => { b.textContent = on; b.hidden = !on; });
    fBtn.classList.toggle("on", !!on);
    $(".mf-reset").hidden = !on;
    $("[data-filter-count]").textContent = t("filter.count", { n: shown, m: Object.keys(ITEMS).length });
  }
  function toggleFilter(f) {
    const [kind, k] = f.split(":");
    if (kind === "veg") filt.veg = !filt.veg;
    else if (filt[kind].has(k)) filt[kind].delete(k);
    else { filt[kind].add(k); filt[kind === "no" ? "only" : "no"].delete(k); } // the same ingredient cannot be both left out and required
    applyFilter();
  }
  function resetFilter() { filt.veg = false; filt.no.clear(); filt.only.clear(); applyFilter(); }
  function showFilter(on) {
    if (fPanel.hidden === !on) return;
    fPanel.hidden = !on; fBtn.setAttribute("aria-expanded", on);
    document.body.classList.toggle("filter-open", on);
    if (on) fPanel.focus({ preventScroll: true }); else if (fPanel.contains(document.activeElement)) fBtn.focus({ preventScroll: true });
  }
  document.addEventListener("pointerdown", e => { if (!fPanel.hidden && !e.target.closest("[data-filter-panel],[data-filter]")) showFilter(false); });

  // a dish: photo (click adds it), then one row with the name, the price and, once it is in the order, the amount
  function dish(it, big) {
    const name = nameOf(it);
    const sizes = big ? "(max-width:760px) 46vw, (max-width:1180px) 36vw, 520px" : "(max-width:760px) 46vw, (max-width:1180px) 34vw, 340px";
    const ph = it.img ? `<img src="${it.imgS}" srcset="${it.imgS} 480w, ${it.img} 960w" sizes="${sizes}" width="480" height="360" alt="${esc(name)}" loading="lazy" decoding="async">` : `<div class="noimg"><i class="mask mascot"></i></div>`;
    return `<article class="dish${it.veg ? " veg" : ""}" data-id="${it.id}">
      <div class="ph" data-cursor="add" data-id="${it.id}">
        <button class="ph-btn" type="button" data-dish="${it.id}" aria-label="${esc(t("card.addAria", { name }))}">${ph}</button>
        ${it.signature && lang !== "ru" ? `<span class="badge">${t("card.badge")}</span>` : ""}
        ${it.veg ? `<span class="leaf" title="${t("veg.label")}" role="img" aria-label="${t("veg.label")}">${LEAF}</span>` : ""}
        <span class="plus" aria-hidden="true">+</span>
      </div>
      <div class="info">
        <div class="row"><h5>${name}</h5><div class="buy"><span class="price"><b data-price>${money(it.price)}</b><small data-calc></small></span><div class="ctl" data-ctl></div></div></div>
        ${descOf(it) && descOf(it) !== name ? `<p class="desc">${descOf(it)}</p>` : ""}
        <span class="unit"><b data-one></b><i>${t("unit." + it.unit)}${it.weight ? " · " : ""}</i>${weightOf(it)}</span>
      </div></article>`;
  }
  // amount control: − [typed amount + unit] +. Weighed dishes are typed in grams and stored in 100 g steps.
  const amtVal = (it, q) => it.unit === "100g" ? q * 100 : q;
  const amtHTML = (it, q) => `<span class="amt"><button type="button" data-dec="${it.id}" aria-label="${t("card.less")}">−</button><label><input data-qty="${it.id}" inputmode="numeric" autocomplete="off" value="${amtVal(it, q)}" aria-label="${esc(t("card.amount", { name: nameOf(it) }))}"><span>${t("u." + it.unit)}</span></label><button type="button" data-inc="${it.id}" aria-label="${t("card.more")}">+</button></span>`;
  // a card in the menu follows the order: no amount control until the dish is added; then the big figure is the sum for the chosen amount,
  // with the price of one under it. The control is kept in place while the amount changes, so the button under the pointer or the focus stays.
  function syncDish(c) {
    const it = ITEMS[c.dataset.id], q = cart[it.id] || 0, ctl = $("[data-ctl]", c), inp = $("[data-qty]", ctl);
    if (!q) ctl.innerHTML = ""; else if (!inp) ctl.innerHTML = amtHTML(it, q); else if (String(inp.value) !== String(amtVal(it, q))) inp.value = amtVal(it, q);
    $("[data-price]", c).textContent = money(it.price * (q || 1));
    $("[data-calc]", c).textContent = q ? `${money(it.price)} ${t("unit." + it.unit)}` : "";
    $("[data-one]", c).textContent = q ? money(it.price) + " " : "";   // phones show the price of one in the line below instead
    c.classList.toggle("in-cart", !!q);
  }
  function commitAmt(inp) {
    const it = ITEMS[inp.dataset.qty]; if (!it) return;
    let v = parseFloat(String(inp.value).replace(",", ".").replace(/[^\d.]/g, ""));
    if (!isFinite(v)) { render(); return; }
    const q = it.unit === "100g" ? Math.round(v / 100) : Math.round(v);
    setQty(it.id, q); setCursorLabel();
  }
  document.addEventListener("change", e => { if (e.target.matches("[data-qty]")) commitAmt(e.target); });
  document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("[data-qty]")) { e.preventDefault(); e.target.blur(); } });
  document.addEventListener("focusin", e => { if (e.target.matches("[data-qty]")) e.target.select(); });

  const sheet = $("#menu-sheet"), scrimM = $(".mscrim"), ribbon = $(".marquee");
  const catIdx = id => PAGES.findIndex(c => c.id === id);
  const pageOf = id => $("#cat-" + id);
  function setTabs(id) {
    $$(".cat-btn").forEach(tb => { const on = tb.dataset.tab === id; tb.setAttribute("aria-selected", on); if (on && tabs.scrollWidth > tabs.clientWidth) tabs.scrollTo({ left: tb.offsetLeft - 20, behavior: "smooth" }); });
  }

  /* ---------- pages: the sections of the menu stand side by side, and the book scrolls sideways one page at a time ----------
     The browser does the scrolling and the stopping (scroll-snap): a swipe on a trackpad or a mouse, a sideways wheel and a finger on a phone all turn exactly one page,
     and no code here listens to the wheel. Between two pages runs a strip of road with the delivery van on it, so a turn looks like the van bringing the next page in.
     Tabs, arrow keys and the links at the foot of a page move the book with a short drive of our own. Every page scrolls up and down by itself;
     the open one carries data-menu-scroll, the rest are inert until they are the open one. */
  const book = $("[data-book]");
  let lanes = [], slide = null, goal = null, settleT = 0, lastX = 0, spin = 0, scRaf = 0;
  const leftOf = id => pageOf(id).offsetLeft;
  const pageStep = () => { const p = book.children; return p.length > 2 ? p[2].offsetLeft - p[0].offsetLeft : book.clientWidth || 1; };
  const snapOff = on => { book.style.scrollSnapType = on ? "none" : ""; };
  function setCur(id) {                        // this page is the open one now
    curCat = id; setTabs(id);
    $$(".book>.cat").forEach(c => { const on = c.dataset.cat === id; c.toggleAttribute("data-menu-scroll", on); c.inert = !on; if (!on && c.scrollTop) c.scrollTop = 0; });
  }
  function placeBook() {                       // put the open page in the window, no animation
    if (sheet.hidden) return;
    snapOff(true); book.scrollLeft = lastX = leftOf(curCat); snapOff(false);
  }
  function stopSlide() {
    if (slide) { cancelAnimationFrame(slide.raf); slide = null; snapOff(false); }
    goal = null;
  }
  function showCat(id) {                       // straight to a page
    stopSlide(); setCur(id); pageOf(id).scrollTop = 0; placeBook();
  }
  function flipTo(id) {
    if (catIdx(id) < 0) return;
    if (reduced || !menuOpen) { showCat(id); return; }
    const x0 = book.scrollLeft, x1 = leftOf(id), again = !!slide;
    if (!again && id === curCat && Math.abs(x1 - x0) < 2) return;
    if (slide) cancelAnimationFrame(slide.raf);
    goal = id; setTabs(id);                    // the tab switches as the book starts to move
    if (id !== curCat) pageOf(id).scrollTop = 0;
    const n = Math.abs(x1 - x0) / pageStep(), dur = Math.min(1150, 400 + 250 * Math.sqrt(n)), t0 = performance.now();
    const ease = again ? x => 1 - Math.pow(1 - x, 3) : x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    snapOff(true);
    const s = slide = { raf: 0 };
    const tick = now => {
      const k = Math.min(1, Math.max(0, (now - t0) / dur));
      book.scrollLeft = x0 + (x1 - x0) * ease(k);
      if (k < 1) s.raf = requestAnimationFrame(tick);
      else { slide = null; goal = null; snapOff(false); setCur(id); }
    };
    s.raf = requestAnimationFrame(tick);
  }
  const flipBy = d => { const c = PAGES[catIdx(goal || curCat) + d]; if (c) flipTo(c.id); };
  // the book moved: turn the van's wheels, face it the way it goes, and when the reader moved it by hand, note which page is open
  const onBookScroll = () => {
    scRaf = 0;
    const x = book.scrollLeft, vw = book.clientWidth;
    if (push.from !== null && Math.abs(x - push.rest) > Math.abs(push.peak)) push.peak = x - push.rest;
    if (x !== lastX) { book.dataset.dir = x > lastX ? "f" : "b"; spin += Math.abs(x - lastX) * 1.7; lastX = x; book.style.setProperty("--spin", spin.toFixed(0) + "deg"); }
    for (const ln of lanes) { const c = ln.offsetLeft + ln.offsetWidth / 2 - x - vw / 2; if (Math.abs(c) < vw) ln.style.setProperty("--run", (c / vw).toFixed(3)); }
    book.classList.add("moving");
    clearTimeout(settleT);
    settleT = setTimeout(() => { book.classList.remove("moving"); if (!slide && menuOpen) setCur(curCat); }, 150);
    if (!slide) {
      const i = Math.max(0, Math.min(PAGES.length - 1, Math.round(x / pageStep())));
      if (PAGES[i].id !== curCat) { curCat = PAGES[i].id; setTabs(curCat); }
    }
  };
  book.addEventListener("scroll", () => { if (!scRaf) scRaf = requestAnimationFrame(onBookScroll); }, { passive: true });
  // A hand on the book while it drives by itself: the hand wins.
  // And one helping hand of ours. The browser lets a sideways swipe fall back when it stops short of half a page, and a swipe on a trackpad is often shorter.
  // So the swipe is watched (only watched: the scrolling stays the browser's), and when the wheel goes quiet, a swipe that carried the book
  // far enough to be meant, and was not taken back, is finished for the reader: the book drives on to the next page.
  const push = { from: null, rest: 0, peak: 0, dir: 0, t: 0 };
  book.addEventListener("wheel", e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    if (slide) stopSlide();
    if (push.from === null) { push.from = curCat; push.rest = leftOf(curCat); push.peak = 0; }
    push.dir = Math.sign(e.deltaX);
    clearTimeout(push.t); push.t = setTimeout(pushEnd, 60);
  }, { passive: true });
  function pushEnd() {
    const from = push.from, x = book.scrollLeft, peak = Math.abs(x - push.rest) > Math.abs(push.peak) ? x - push.rest : push.peak;
    push.from = null;
    if (slide || !menuOpen || from === null) return;
    const dir = Math.sign(peak), w = pageStep(), near = Math.round(x / w);
    if (!dir || push.dir !== dir || Math.abs(peak) < Math.max(48, book.clientWidth * .07)) return;   // a touch, or taken back: the browser settles it
    let i = catIdx(from) + dir;
    if ((near - i) * dir > 0) i = near;                                         // it has gone further than one page already: keep that
    i = Math.max(0, Math.min(PAGES.length - 1, i));
    if (Math.abs(x - i * w) >= 2) flipTo(PAGES[i].id);
  }
  addEventListener("resize", () => { if (menuOpen && !slide) placeBook(); });

  /* ---------- the menu is a pop-up window over the site ----------
     It unrolls from the ribbon under the first screen (or from where you clicked, when the ribbon is out of sight)
     and rolls back into it. It lives at #menu, so the browser's Back button closes it. */
  let menuOpen = false, menuPushed = false, menuFocus = null, sheetAnim = null, fromRibbon = false;
  const syncLock = () => { document.body.style.overflow = menuOpen || drawer.classList.contains("open") ? "hidden" : ""; };
  const ribbonY = () => { const r = ribbon.getBoundingClientRect(); return r.bottom > 70 && r.top < innerHeight - 50 ? r.top + r.height / 2 : null; };
  function sheetFrames(y) { // the red bar travels from y to its place, then the window unrolls below it
    const r = sheet.getBoundingClientRect(), bar = $(".ms-bar").offsetHeight, rad = getComputedStyle(sheet).borderTopLeftRadius;
    const dy = Math.max(-bar - r.top - 10, Math.min(innerHeight - r.top, y - r.top - bar / 2));
    const band = `inset(0 0 ${Math.max(0, r.height - bar)}px 0 round ${rad})`;
    return [
      { transform: `translateY(${dy}px) rotate(-1deg)`, clipPath: band },
      { transform: "translateY(0) rotate(0deg)", clipPath: band },
      { transform: "translateY(0) rotate(0deg)", clipPath: `inset(0 0 0 0 round ${rad})` },
    ];
  }
  /* The menu's cover. From any button except the ribbon the menu opens like a book: the little booklet on the floating button flies out,
     grows to the size of the window and its cover swings open. Closing plays it back: the cover shuts and drops into the button. */
  const stage = $(".mcover-stage"), cover = $(".mcover"), fab = $(".fab-menu");
  let coverAnims = [], coverTimers = [], viaBook = false;
  const coverStop = () => { coverAnims.forEach(a => a.cancel()); coverAnims = []; coverTimers.forEach(clearTimeout); coverTimers = []; stage.hidden = true; sheet.style.visibility = ""; };
  const coverGeo = () => {
    const ico = $(".fab-ico"), r = ico.getBoundingClientRect(), ty = parseFloat((getComputedStyle(fab).translate || "").split(" ")[1]) || 0;   // the button is on its way back up when the menu closes
    const w = ico.offsetWidth, h = ico.offsetHeight, x = r.left + r.width / 2, y = r.top + r.height / 2 - ty, s = sheet.getBoundingClientRect();
    const small = { left: x - w / 2 + "px", top: y - h / 2 + "px", width: w + "px", height: h + "px", borderRadius: "3px" };
    const big = { left: s.left + "px", top: s.top + "px", width: s.width + "px", height: s.height + "px", borderRadius: getComputedStyle(sheet).borderRadius };
    return { small, big, m0: w * .67, m1: Math.min(s.width, s.height) * .34 };
  };
  const coverPlay = (el, frames, duration) => { const a = el.animate(frames, { duration, fill: "both" }); coverAnims.push(a); return a; };
  function coverOpen() {
    const g = coverGeo(), T = 1180, fly = .4, hold = .44;
    stage.hidden = false; sheet.style.visibility = "hidden";
    coverPlay(cover, [
      { ...g.small, transform: "rotate(-7deg) rotateY(0deg)", opacity: 1, offset: 0, easing: "cubic-bezier(.3,.75,.2,1)" },
      { ...g.big, transform: "rotate(0deg) rotateY(0deg)", opacity: 1, offset: fly },
      { ...g.big, transform: "rotate(0deg) rotateY(0deg)", opacity: 1, offset: hold, easing: "cubic-bezier(.45,0,.25,1)" },
      { ...g.big, transform: "rotate(0deg) rotateY(-78deg)", opacity: 1, offset: .9, easing: "linear" },
      { ...g.big, transform: "rotate(0deg) rotateY(-92deg)", opacity: 0, offset: 1 }], T).onfinish = coverStop;
    coverPlay($("i", cover), [{ width: g.m0 + "px", offset: 0, easing: "cubic-bezier(.3,.75,.2,1)" }, { width: g.m1 + "px", offset: fly }, { width: g.m1 + "px", offset: 1 }], T);
    coverPlay($("b", cover), [{ opacity: 0, transform: "scale(.4)", offset: 0 }, { opacity: 0, transform: "scale(.4)", offset: fly * .45, easing: "cubic-bezier(.2,.8,.2,1)" }, { opacity: 1, transform: "scale(1)", offset: fly }, { opacity: 1, transform: "scale(1)", offset: 1 }], T);
    coverPlay($(".mcover-shade"), [{ opacity: 0, offset: 0 }, { opacity: 0, offset: hold }, { opacity: 1, offset: 1 }], T);
    coverTimers.push(setTimeout(() => { sheet.style.visibility = ""; }, T * fly));
    return T * hold;   // when the pages come into view
  }
  function coverClose(done) {
    const g = coverGeo(), T = 820, shut = .38;
    stage.hidden = false;
    coverPlay(cover, [
      { ...g.big, transform: "rotate(0deg) rotateY(-92deg)", opacity: 0, offset: 0, easing: "linear" },
      { ...g.big, transform: "rotate(0deg) rotateY(-80deg)", opacity: 1, offset: .05, easing: "cubic-bezier(.4,0,.3,1)" },
      { ...g.big, transform: "rotate(0deg) rotateY(0deg)", opacity: 1, offset: shut, easing: "cubic-bezier(.5,0,.3,1)" },
      { ...g.small, transform: "rotate(-7deg) rotateY(0deg)", opacity: 1, offset: .92, easing: "linear" },
      { ...g.small, transform: "rotate(-7deg) rotateY(0deg)", opacity: 0, offset: 1 }], T).onfinish = () => { coverStop(); done(); };
    coverPlay($("i", cover), [{ width: g.m1 + "px", offset: 0 }, { width: g.m1 + "px", offset: shut, easing: "cubic-bezier(.5,0,.3,1)" }, { width: g.m0 + "px", offset: .92 }, { width: g.m0 + "px", offset: 1 }], T);
    coverPlay($("b", cover), [{ opacity: 1, transform: "scale(1)", offset: 0 }, { opacity: 1, transform: "scale(1)", offset: shut }, { opacity: 0, transform: "scale(.4)", offset: shut + .3 }, { opacity: 0, transform: "scale(.4)", offset: 1 }], T);
    coverPlay($(".mcover-shade"), [{ opacity: 1, offset: 0 }, { opacity: 0, offset: shut }, { opacity: 0, offset: 1 }], T);
    coverTimers.push(setTimeout(() => { sheet.style.visibility = "hidden"; }, T * shut));
  }
  function showMenu(on, y, via) {
    if (on === menuOpen) return;
    menuOpen = on;
    document.body.classList.toggle("menu-open", on);
    sheetAnim?.cancel(); sheetAnim = null; coverStop();
    if (on) {
      menuFocus = document.activeElement;
      const ry = ribbonY(); fromRibbon = via === "ribbon" && ry !== null; viaBook = !fromRibbon;
      scrimM.hidden = false; sheet.hidden = false; void sheet.offsetWidth; scrimM.classList.add("on");
      setCur(curCat); placeBook();
      let wait = 420;
      if (!reduced && sheet.animate) {
        if (viaBook) wait = coverOpen() + 60;
        else {
          const f = sheetFrames(ry ?? y ?? 0);
          sheetAnim = sheet.animate([{ ...f[0], offset: 0, easing: "cubic-bezier(.3,.8,.3,1)" }, { ...f[1], offset: .4, easing: "cubic-bezier(.3,.7,.2,1)" }, { ...f[2], offset: 1 }], { duration: 860 });
          ribbon.classList.add("away");
        }
      }
      const cat = $("#cat-" + curCat);
      cat.classList.remove("enter"); void cat.offsetWidth; cat.classList.add("enter");
      $$(".dish", cat).forEach((c, i) => c.style.animationDelay = wait + Math.min(i, 12) * 35 + "ms");
      setTimeout(() => { if (menuOpen) $(".ms-back").focus({ preventScroll: true }); }, 80);
    } else {
      stopSlide();
      scrimM.classList.remove("on");
      const finish = () => { if (menuOpen) return; sheet.hidden = true; scrimM.hidden = true; ribbon.classList.remove("away"); };
      if (!reduced && sheet.animate) {
        const ry = ribbonY();
        if (viaBook || ry === null) coverClose(finish);
        else {
          const f = sheetFrames(ry);
          sheetAnim = sheet.animate([{ ...f[2], offset: 0, easing: "cubic-bezier(.5,0,.3,1)" }, { ...f[1], offset: .55, easing: "cubic-bezier(.5,0,.4,1)" }, { ...f[0], offset: 1 }], { duration: 620, fill: "forwards" });
          const a = sheetAnim; a.onfinish = () => { finish(); a.cancel(); };
        }
      } else finish();
      menuFocus?.focus?.({ preventScroll: true });
    }
    syncLock(); syncBar();
  }
  function openMenu(cat, y, via) {
    if (cat && PAGES.some(c => c.id === cat)) { if (menuOpen) flipTo(cat); else showCat(cat); }
    if (drawer.classList.contains("open")) closeCart();
    if (location.hash !== "#menu") { menuPushed = true; history.pushState({ menu: 1 }, "", "#menu"); }
    showMenu(true, y, via);
  }
  function closeMenu() {
    showFilter(false);
    if (location.hash === "#menu") {
      if (menuPushed) { menuPushed = false; history.back(); }
      else history.replaceState(null, "", location.pathname + location.search);
    }
    showMenu(false);
  }
  const syncHash = () => showMenu(location.hash === "#menu");
  addEventListener("hashchange", syncHash); addEventListener("popstate", syncHash);
  // phones: once something is in the order, a bar with it sits along the bottom; the floating menu button moves up above it
  function syncBar() {
    const has = !!Object.keys(cart).length, bar = $("[data-mbar]");
    bar.hidden = !has;
    const r = bar.getBoundingClientRect();
    if (r.height) document.documentElement.style.setProperty("--fab-bottom", Math.max(0, Math.round(innerHeight - r.top)) + 12 + "px");
    else document.documentElement.style.removeProperty("--fab-bottom");
  }
  addEventListener("resize", () => syncBar());
  function addDish(id, from) {
    const it = ITEMS[id];
    if (cart[id]) setQty(id, cart[id] + 1, from);
    else { setQty(id, defaultQty(it), from); toast(t("toast.added", { name: nameOf(it) })); }
    bumpCart(); setCursorLabel();
  }

  /* ---------- sets ---------- */
  function renderSets() {
    const cards = SETS.map((s, n) => {
      const [tag, title, sub] = s[lang];
      const ids = Object.keys(s.items), full = setTotal(s), price = setPrice(s);
      const thumbs = ids.slice(0, 4).map(id => ITEMS[id].imgT ? `<img src="${ITEMS[id].imgT}" width="54" height="54" alt="" loading="lazy" decoding="async" draggable="false">` : "").join("");
      return `<article class="set ${s.star ? "star" : ""}">
        <div class="set-top"><div class="thumbs">${thumbs}</div><span class="off cond">−${SET_OFF}%</span></div>
        <span class="tag">${tag}${s.star ? ` · <span class="hand">${t("sets.most")}</span>` : ""}</span>
        <h3 class="cond">${title}</h3><span class="g">20 ${t("sets.guests")} · ${sub}</span>
        <ul>${ids.map(id => `<li><span>${nameOf(ITEMS[id])}</span><span>× ${qtyLabel(ITEMS[id], s.items[id])}</span></li>`).join("")}</ul>
        <div class="tot"><span>${money(price / 20)} ${t("sets.per")}<small>${t("sets.save", { sum: money(full - price) })}</small></span><span class="tot-p"><s>${money(full)}</s><b>${money(price)}</b></span></div>
        <button class="btn ${s.star ? "light" : ""} full" data-set="${s.key}">${t("sets.add")}</button>
      </article>`;
    }).join("");
    const own = `<article class="set own">
        <span class="tag">${t("sets.ownTag")}</span><h3 class="cond">${t("sets.own")}</h3>
        <p>${t("sets.ownP", { n: Object.keys(ITEMS).length })}</p>
        <a class="btn full" href="#menu" data-open-menu>${t("menu.open")}</a>
      </article>`;
    $$("[data-sets]").forEach(box => box.innerHTML = cards + (box.dataset.sets === "rail" ? own : ""));
  }

  /* ---------- lofts & events ---------- */
  function renderLofts() {
    const lofts = [["loft-1", "lofts.c1", 760, 1013], ["loft-2", "lofts.c2", 720, 477], ["loft-3", "lofts.c3", 720, 480]];
    $("[data-lofts]").innerHTML = lofts.map(([id, cap, w, h]) => `<figure><div class="px"><img src="${PHOTOS[id]?.src || ""}" alt="${t(cap)}" width="${w}" height="${h}" loading="lazy" decoding="async"></div><figcaption>${t(cap)}</figcaption></figure>`).join("");
  }
  function renderEvents() {
    const ev = t("events"), cls = ["", "r", "", "k", "", "r", "", ""];
    const pill = (w, i) => `<span class="${cls[i]}">${cls[i] === "k" ? `<b>${w}</b>` : w}</span>`;
    const row = list => list.map(w => pill(w, ev.indexOf(w))).join("");
    $("[data-events]").innerHTML = `<div class="ev-row" data-drift="-1">${row(ev.slice(0, 4)).repeat(3)}</div><div class="ev-row" data-drift="1">${row(ev.slice(4)).repeat(3)}</div>`;
  }

  /* ---------- the essentials: four facts ---------- */
  function renderKnow() {
    const box = $("[data-know]"); if (!box) return;
    box.innerHTML = t("know").map(([h, p], i) => `<article class="fact"><b class="stop cond" aria-hidden="true">${i + 1}</b><h3 class="cond">${h}</h3><p>${p}</p></article>`).join("");
    $$("[data-van]").forEach(e => { if (!e.firstChild) e.innerHTML = vanHTML(); });
    routeAt = -1; askRoute();
  }
  // the styling section: captions of the things, names of the example brands
  function renderKit() {
    const caps = t("style.items"); $$("[data-kit-cap]").forEach((e, i) => e.textContent = caps[i] || "");
    $$(".kit-sw").forEach((b, i) => b.setAttribute("aria-label", t("style.sw", { n: i + 1 })));
  }

  /* ---------- questions and answers ---------- */
  function renderFaq() {
    const box = $("[data-faq]"); if (!box) return;
    box.innerHTML = t("faq").map(([q, a], i) => `<details><summary><span>${q}</span><i aria-hidden="true"></i></summary><p>${a}</p></details>`).join("");
  }

  /* ---------- cart render ---------- */
  function render() {
    $$(".dish").forEach(syncDish);
    const { ids, food, pct, disc, setOff, setNames, total } = totals();
    const count = ids.reduce((n, id) => n + (isPiece(ITEMS[id]) ? cart[id] : 1), 0);
    $$("[data-count]").forEach(e => e.textContent = count);
    $$("[data-total]").forEach(e => e.textContent = ids.length ? money(total) : (e.closest(".mbar") ? money(0) : t("cart.label")));
    syncBar();
    $("[data-empty]").hidden = !!ids.length;
    $("[data-summary]").hidden = !ids.length;
    $("[data-lines]").innerHTML = ids.map(id => {
      const it = ITEMS[id], q = cart[id];
      return `<li class="line">${it.imgT ? `<img src="${it.imgT}" width="58" height="58" alt="">` : `<span class="ti"></span>`}
        <div><h6>${nameOf(it)}</h6><span class="u">${money(it.price)} ${t("unit." + it.unit)}</span></div>
        <div class="rt">${amtHTML(it, q)}<b>${money(it.price * q)}</b></div>
        <button class="rm" data-rm="${id}" aria-label="${esc(t("line.remove", { name: nameOf(it) }))}">×</button></li>`;
    }).join("");
    const gi = $("[data-guests-input]"); if (document.activeElement !== gi) gi.value = guests;
    $("[data-subtotal]").textContent = money(food);
    $("[data-set-row]").hidden = !setOff;
    $("[data-set-label]").textContent = setOff ? t("sets.row", { names: setNames.join(", ") }) : "";
    $("[data-set-disc]").textContent = "−" + money(setOff);
    $("[data-disc-row]").hidden = !pct;
    $("[data-disc-label]").textContent = pct ? t("promo.ok", { code: promo, n: pct }) : "";
    $("[data-disc]").textContent = "−" + money(disc);
    $("[data-grand]").textContent = money(total);
    $("[data-per-guest]").textContent = guests ? money(total / guests) : "—";
    const pcs = ids.filter(id => isPiece(ITEMS[id])).reduce((n, id) => n + cart[id], 0);
    const per = guests ? pcs / guests : 0;
    $("[data-pcs-guest]").textContent = guests ? per.toFixed(1) : "—";
    $("[data-hint]").textContent = !ids.length ? "" : per < 6 ? t("hint.low") : per > 16 ? t("hint.high") : t("hint.ok");
    $("[data-service-sum]").textContent = ids.length ? t("drawer.about", { r: serviceRange(food) }) : "";
    const pi = $("[data-promo] input");
    if (document.activeElement !== pi) pi.value = promo || "";
    $("[data-promo]").classList.toggle("applied", !!promo);
    $("[data-promo] button").textContent = promo ? "×" : t("promo.apply");
    $("[data-promo] button").setAttribute("aria-label", promo ? t("promo.remove") : t("promo.apply"));
  }

  /* ---------- interactions ---------- */
  document.addEventListener("click", e => {
    const el = e.target.closest("[data-inc],[data-dec],[data-rm],[data-dish],[data-set],[data-open-cart],[data-close-cart],[data-tab],[data-guests],[data-send],[data-lang],[data-brand-pick],[data-clear],[data-open-chat],[data-sent-back],[data-open-menu],[data-close-menu],[data-f],[data-filter],[data-filter-reset],[data-filter-close]");
    if (!el || dragMoved) return;
    const d = el.dataset;
    if (d.lang) setLang(d.lang);
    else if (d.inc) { setQty(d.inc, (cart[d.inc] || 0) + 1); setCursorLabel(); }
    else if (d.dec) { setQty(d.dec, (cart[d.dec] || 0) - 1); setCursorLabel(); }
    else if (d.rm) setQty(d.rm, 0);
    else if (d.dish) addDish(d.dish, el.closest(".dish")?.querySelector(".ph img"));
    else if (d.set) {
      const s = SETS.find(x => x.key === d.set); const wasEmpty = !Object.keys(cart).length;
      Object.entries(s.items).forEach(([id, q]) => cart[id] = (cart[id] || 0) + q);
      setsIn[s.key] = (setsIn[s.key] || 0) + 1; store.set("rap-sets", setsIn);
      if (wasEmpty) setGuests(20); store.set("rap-cart", cart); render(); bumpCart(); toast(t("toast.set", { name: s[lang][1] })); openCart();
    }
    else if (d.openMenu !== undefined) { e.preventDefault(); openMenu(d.go, e.clientY, el.classList.contains("marquee") ? "ribbon" : "book"); }
    else if (d.f) toggleFilter(d.f);
    else if (d.filter !== undefined) showFilter(fPanel.hidden);
    else if (d.filterReset !== undefined) resetFilter();
    else if (d.filterClose !== undefined) showFilter(false);
    else if (d.closeMenu !== undefined) closeMenu();
    else if (d.openCart !== undefined) { e.preventDefault(); if (d.venue) $("[data-form] [name=venue]").value = d.venue; openCart(); }
    else if (d.closeCart !== undefined) closeCart();
    else if (d.tab) flipTo(d.tab);
    else if (d.guests) setGuests(d.guests === "+" ? Math.floor(guests / 5) * 5 + 5 : Math.max(5, Math.ceil(guests / 5) * 5 - 5));
    else if (d.send) send(d.send, e);
    else if (d.brandPick) { const k = $("[data-kit]"); k.dataset.brand = d.brandPick; k.style.setProperty("--k1", d.brandPick === "rap" ? "" : el.style.getPropertyValue("--c")); k.style.setProperty("--k2", d.brandPick === "rap" ? "" : el.style.getPropertyValue("--c2")); $$("[data-brand-pick]").forEach(b => b.setAttribute("aria-pressed", b === el)); }
    else if (d.clear !== undefined) { cart = {}; setsIn = {}; store.set("rap-sets", setsIn); store.set("rap-cart", cart); render(); toast(t("toast.cleared")); }
    else if (d.openChat !== undefined) window.RAP_CHAT_API?.open?.();
    else if (d.sentBack !== undefined) { $("[data-sent]").hidden = true; form.hidden = false; }
  });
  // keyboard: arrows move between menu sections
  tabs.addEventListener("keydown", e => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const btns = $$(".cat-btn"), i = btns.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault(); e.stopPropagation(); const n = btns[i + (e.key === "ArrowRight" ? 1 : -1)]; // no wrapping: the last page is the last
    if (n) { n.focus({ preventScroll: true }); flipTo(n.dataset.tab); }
  });
  $("[data-guests-input]").addEventListener("input", e => setGuests(+e.target.value || 1, true));
  function setGuests(n, typing) { guests = Math.max(1, Math.min(2000, n | 0)); store.set("rap-guests", guests); if (!typing) $("[data-guests-input]").value = guests; render(); }

  // promo codes
  const promoForm = $("[data-promo]"), promoMsg = $("[data-promo-msg]");
  promoForm.addEventListener("submit", e => {
    e.preventDefault();
    if (promo) { promo = null; store.set("rap-promo", null); promoMsg.textContent = t("promo.removed"); promoMsg.className = "promo-msg"; render(); return; }
    const code = promoForm.code.value.trim().toUpperCase();
    if (!code) return;
    if (PROMO[code]) { promo = code; store.set("rap-promo", code); promoMsg.textContent = ""; promoMsg.className = "promo-msg"; promoForm.code.blur(); render(); bumpCart(); }
    else { promoMsg.textContent = t("promo.bad"); promoMsg.className = "promo-msg bad"; promoForm.classList.remove("shake"); void promoForm.offsetWidth; promoForm.classList.add("shake"); }
  });
  promoForm.code.addEventListener("input", () => { promoMsg.textContent = ""; });

  // drawer
  const drawer = $(".drawer"), scrim = $(".scrim");
  let lastFocus = null;
  function openCart() {
    lastFocus = document.activeElement; scrim.hidden = false; requestAnimationFrame(() => scrim.classList.add("on"));
    drawer.classList.add("open"); drawer.setAttribute("aria-hidden", "false"); syncLock();
    setTimeout(() => $(".x", drawer).focus(), 300);
  }
  function closeCart() {
    scrim.classList.remove("on"); drawer.classList.remove("open"); drawer.setAttribute("aria-hidden", "true"); syncLock();
    setTimeout(() => scrim.hidden = true, 300); lastFocus?.focus?.();
  }
  document.addEventListener("keydown", e => {
    const layer = drawer.classList.contains("open") ? drawer : menuOpen ? sheet : null; // the topmost open layer
    if (!layer || e.target.closest?.(".rc-panel")) return;
    if (e.key === "Escape") { if (e.target.matches?.("[data-qty]")) e.target.blur(); else if (layer === drawer) closeCart(); else if (!fPanel.hidden) showFilter(false); else closeMenu(); return; }
    if (layer === sheet && fPanel.hidden && !e.altKey && !e.metaKey && !e.ctrlKey && !e.target.closest?.("input,textarea,select")) {
      // in the menu: left and right turn the pages, up and down (and Page Up, Page Down, Space, Home, End) move through the open page
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); flipBy(e.key === "ArrowRight" ? 1 : -1); return; }
      const pg = pageOf(curCat), H = pg.clientHeight, onBtn = e.key === " " && e.target.closest?.("button,a,summary");
      const dy = { ArrowDown: e.repeat ? 70 : Math.round(H * .3), ArrowUp: e.repeat ? -70 : -Math.round(H * .3), PageDown: H * .85, PageUp: -H * .85, " ": onBtn ? 0 : (e.shiftKey ? -1 : 1) * H * .85, Home: -1e6, End: 1e6 }[e.key];
      if (dy && !slide) { e.preventDefault(); pg.scrollBy({ top: dy, behavior: e.repeat || reduced ? "auto" : "smooth" }); return; }
    }
    if (e.key !== "Tab") return; // keep Tab inside the open layer
    const f = $$("a[href],button:not([disabled]),input,select,textarea", layer).filter(el => el.offsetParent !== null && !el.closest("[inert]"));
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // request form: goes straight to the team's Telegram when the chat server is up, otherwise the visitor picks a channel
  const form = $("[data-form]");
  { const d = new Date(); form.date.min = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; } // no past dates
  let orderText = "", orderPdf = null, orderPdfName = "";
  const pdfFile = () => new File([orderPdf], orderPdfName, { type: "application/pdf" });
  // the same order as a sheet for the PDF: the event, the client, the dishes with photos, the sums
  function orderDoc(f) {
    const { ids, food, pct, disc, setOff, setNames, total } = totals();
    const d = new Date(), pad = n => String(n).padStart(2, "0");
    return {
      brand: "RAP Catering", email: CONTACT_EMAIL, title: t("pdf.title"),
      made: t("pdf.made", { d: `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}` }),
      blocks: [
        { title: t("pdf.event"), rows: [[t("order.date"), f.date.split("-").reverse().join(".")], [t("pdf.time"), f.time], [t("order.guests"), String(guests)], [t("order.venue"), t("form.v" + f.venue)], [t("pdf.addr"), f.address]] },
        { title: t("pdf.client"), rows: [[t("order.name"), f.name], [t("order.contact"), f.contact]] }],
      note: f.note ? { label: t("order.note"), text: f.note } : null,
      cols: [t("pdf.dish"), t("pdf.qty"), t("pdf.price"), t("pdf.sum")],
      rows: ids.map(id => { const it = ITEMS[id]; return { img: it.imgT, name: nameOf(it), unit: unitLabel(it), qty: qtyLabel(it, cart[id]) + (isPiece(it) ? " " + t("u." + it.unit) : ""), price: money(it.price), sum: money(it.price * cart[id]) }; }),
      totals: [
        { label: t("order.food"), value: money(food), kind: "" },
        setOff ? { label: t("order.set", { names: setNames.join(", ") }), value: "−" + money(setOff), kind: "disc" } : null,
        pct ? { label: t("order.disc", { code: promo }) + ` −${pct}%`, value: "−" + money(disc), kind: "disc" } : null,
        { label: t("order.total"), value: money(total), kind: "total" },
        { label: t("drawer.per"), value: money(total / guests), kind: "muted" }].filter(Boolean),
      service: { label: t("drawer.service"), value: t("drawer.about", { r: serviceRange(food) }), note: t("drawer.serviceNote") },
      page: (a, b) => t("pdf.page", { a, b })
    };
  }
  form.addEventListener("submit", async e => {
    e.preventDefault();
    let ok = true;
    $$("[required]", form).forEach(f => { const bad = !f.value.trim(); f.classList.toggle("invalid", bad); if (bad && ok) { f.focus(); ok = false; } });
    if (!ok) { toast(t("toast.fill")); return; }
    const f = Object.fromEntries(new FormData(form));
    const { ids, food, pct, disc, setOff, setNames, total } = totals();
    orderText = [
      t("order.title"),
      `${t("order.date")}: ${f.date}${f.time ? " " + f.time : ""}`, `${t("order.guests")}: ${guests}`, `${t("order.venue")}: ${t("form.v" + f.venue)}${f.address ? " — " + f.address : ""}`,
      `${t("order.name")}: ${f.name}`, `${t("order.contact")}: ${f.contact}`, "",
      ...ids.map(id => `• ${nameOf(ITEMS[id])} × ${qtyLabel(ITEMS[id], cart[id])} — ${money(ITEMS[id].price * cart[id])}`),
      "", `${t("order.food")}: ${money(food)}`,
      setOff ? `${t("order.set", { names: setNames.join(", ") })}: −${money(setOff)}` : "",
      pct ? `${t("order.disc", { code: promo })}: −${pct}% (−${money(disc)})` : "",
      `${t("order.total")}: ${money(total)} (${money(total / guests)} ${t("order.per")})`,
      `${t("order.service")}: ${serviceRange(food)}`,
      f.note ? `${t("order.note")}: ${f.note}` : ""
    ].filter((l, i, a) => l !== "" || a[i - 1] !== "").join("\n");
    const btn = $("button[type=submit]", form); btn.disabled = true; btn.textContent = t("sent.making");
    // the order is put into a PDF right here in the browser; with the chat server up, the file goes straight to the team
    orderPdf = null; orderPdfName = `${t("pdf.file")}-${f.date}.pdf`;
    try { orderPdf = await window.RAP_PDF.build(orderDoc(f)); } catch { orderPdf = null; }
    let direct = false;
    try { direct = await (window.RAP_CHAT_API?.sendOrder?.(orderText, orderPdf, orderPdfName) ?? false); } catch { direct = false; }
    btn.disabled = false; btn.textContent = t("form.send");
    $("[data-preview]").textContent = orderText;
    $("[data-sent-h]").textContent = direct ? t("sent.hOk") : orderPdf ? t("sent.h") : t("sent.hText");
    $("[data-sent-p]").textContent = direct === "pdf" ? t("sent.pOk") : direct ? t("sent.pOkText") : orderPdf ? t("sent.p") : t("sent.pText");
    let canShare = false; try { canShare = !direct && !!orderPdf && !!navigator.canShare?.({ files: [pdfFile()] }); } catch {}
    $("[data-send=share]").hidden = !canShare;
    $("[data-send=pdf]").hidden = !orderPdf; $("[data-send=pdf]").classList.toggle("light", canShare || direct);
    $("[data-sent-or]").hidden = direct || !orderPdf;
    $("[data-send-btns]").hidden = direct;
    form.hidden = true; $("[data-sent]").hidden = false;
    const enc = encodeURIComponent(orderText);
    $("[data-send=mail]").href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(t("order.subject") + f.date)}&body=${enc}`;
    $("[data-send=wa]").href = `https://wa.me/?text=${enc}`;
    $("[data-send=tg]").href = `https://t.me/share/url?url=${encodeURIComponent(location.href)}&text=${enc}`;
    $$("[data-send=wa],[data-send=tg]").forEach(a => { a.target = "_blank"; a.rel = "noopener"; });
  });
  form.addEventListener("input", e => e.target.classList.remove("invalid"));
  function send(kind, e) {
    if (kind === "share" && orderPdf) {                 // the phone's own "send to" sheet, with the file attached
      e.preventDefault(); navigator.share({ files: [pdfFile()], title: t("order.title") }).catch(() => {}); return;
    }
    if (kind === "pdf" && orderPdf) {
      e.preventDefault(); const a = document.createElement("a"), url = URL.createObjectURL(orderPdf);
      a.href = url; a.download = orderPdfName; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
      if (!$("[data-send-btns]").hidden) toast(t("sent.attach")); return;
    }
    if (kind !== "copy") return;
    e.preventDefault();
    (navigator.clipboard?.writeText(orderText) || Promise.reject()).then(() => toast(t("toast.copied"))).catch(() => toast(t("toast.copyfail")));
  }

  /* ---------- small feedback ---------- */
  function bumpCart() { $$(".cart-btn").forEach(b => { b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); }); }
  let tt;
  function toast(msg) { const el = $("[data-toast]"); el.textContent = msg; el.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => el.classList.remove("on"), 1800); }
  function flyToCart(img) {
    if (!img || reduced) return;
    const vis = el => el && el.offsetParent !== null;
    const target = (vis($(".mbar-order")) ? $(".mbar-order") : menuOpen ? $(".cart-btn", sheet) : $(".cart-btn")).getBoundingClientRect();
    const r = img.getBoundingClientRect();
    const f = Object.assign(img.cloneNode(), { className: "fly" });
    Object.assign(f.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
    document.body.appendChild(f);
    requestAnimationFrame(() => {
      const dx = target.left + target.width / 2 - (r.left + r.width / 2), dy = target.top + target.height / 2 - (r.top + r.height / 2);
      f.style.transform = `translate(${dx}px,${dy}px) scale(.12) rotate(20deg)`; f.style.opacity = ".4";
    });
    setTimeout(() => f.remove(), 750);
  }

  /* ---------- horizontal rails: one axis at a time ----------
     A vertical wheel or swipe always scrolls the page. A sideways swipe moves only the rail,
     and its small vertical drift is dropped so the page does not creep up or down. Mouse users drag or use the arrows. */
  let dragMoved = false;
  function hRail(el) {
    if (!el) return;
    el.addEventListener("wheel", e => {
      if (e.ctrlKey) return;
      const dx = e.deltaMode === 1 ? e.deltaX * 32 : e.deltaX, dy = e.deltaY;
      if (Math.abs(dx) <= Math.abs(dy)) return;          // vertical intent: let the page scroll
      if (el.scrollWidth <= el.clientWidth) return;
      e.preventDefault(); el.scrollLeft += dx;            // sideways intent: rail only, no page drift
    }, { passive: false });
    let down = null;
    el.addEventListener("pointerdown", e => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = { x: e.clientX, left: el.scrollLeft }; dragMoved = false;
    });
    addEventListener("pointermove", e => {
      if (!down) return;
      const dx = e.clientX - down.x;
      if (!dragMoved && Math.abs(dx) > 6) { dragMoved = true; el.classList.add("dragging"); }
      if (dragMoved) { el.scrollLeft = down.left - dx; e.preventDefault(); }
    });
    addEventListener("pointerup", () => {
      if (!down) return; down = null; el.classList.remove("dragging");
      setTimeout(() => dragMoved = false, 0); // swallow the click that ends a drag
    });
  }
  hRail(tabs);

  /* ---------- the road on the home page: the van drives along it as the page scrolls, and each fact lights up as the van reaches it ---------- */
  const route = $("[data-route]");
  let routeAt = -1, routeRaf = 0, routeSpin = 0;
  function syncRoute() {
    routeRaf = 0;
    if (!route) return;
    const road = $(".road", route), van = $(".road-van", route), r = road.getBoundingClientRect(), vh = innerHeight;
    if (routeAt >= 0 && (r.bottom < -300 || r.top > vh + 300)) return;
    const p = reduced ? 1 : Math.max(0, Math.min(1, (vh * .95 - r.top) / (vh * .6)));
    if (p === routeAt) return;
    const span = Math.max(0, road.clientWidth - van.offsetWidth - 28);
    if (routeAt >= 0) { routeSpin += Math.abs(p - routeAt) * span * 1.7; route.dataset.dir = p < routeAt ? "b" : "f"; }
    route.style.setProperty("--x", (p * span).toFixed(1) + "px"); route.style.setProperty("--spin", routeSpin.toFixed(0) + "deg");
    $$(".fact", route).forEach((f, i, a) => f.classList.toggle("on", p >= (i + .28) / a.length));
    routeAt = p;
  }
  function askRoute() { if (!routeRaf) routeRaf = requestAnimationFrame(syncRoute); }
  addEventListener("scroll", askRoute, { passive: true }); addEventListener("resize", () => { routeAt = -1; askRoute(); });

  /* ================= MOTION ================= */
  const io = new IntersectionObserver(es => es.forEach(en => {
    if (!en.isIntersecting) return;
    en.target.classList.add("in"); io.unobserve(en.target);
  }), { rootMargin: "0px 0px -10% 0px" });
  const observeReveals = () => $$(".reveal:not(.in),[data-split]:not(.in):not(.hero-title)").forEach(el => io.observe(el));

  const ptr = { x: innerWidth / 2, y: innerHeight / 2, nx: 0, ny: 0 };
  addEventListener("pointermove", e => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.nx = e.clientX / innerWidth * 2 - 1; ptr.ny = e.clientY / innerHeight * 2 - 1; }, { passive: true });

  // the mascot in the header (and in the bar of the menu window) keeps its eyes on the pointer. Its own eyes are too small to move,
  // so two larger ones are drawn over them, in the mascot's coordinates (1274 x 1455): an oval in the colour behind the logo, a pupil, a lid.
  const EYES = [{ cx: 298, cy: 786, rx: 80, ry: 62, r: 31, tilt: 7 }, { cx: 766, cy: 816, rx: 104, ry: 64, r: 33, tilt: -7 }];
  $$("[data-eyes]").forEach((face, n) => {
    face.insertAdjacentHTML("beforeend", `<svg class="logo-eyes" viewBox="0 0 1274 1455">${EYES.map((e, i) => `<clipPath id="eye${n}${i}"><ellipse cx="${e.cx}" cy="${e.cy}" rx="${e.rx}" ry="${e.ry}"/></clipPath>
      <g clip-path="url(#eye${n}${i})"><rect class="le-w" x="${e.cx - e.rx}" y="${e.cy - e.ry}" width="${e.rx * 2}" height="${e.ry * 2}"/><circle class="le-p" cx="${e.cx}" cy="${e.cy + 6}" r="${e.r}" data-tx="${e.rx - e.r - 8}" data-ty="${e.ry - e.r - 6}"/>
      <rect class="le-lid" x="${e.cx - e.rx - 30}" y="${e.cy - e.ry - 120}" width="${e.rx * 2 + 60}" height="152" transform="rotate(${e.tilt} ${e.cx} ${e.cy})"/></g>`).join("")}</svg>`);
  });
  const pupils = $$(".le-p");
  let lookRaf = 0, lookAt = [innerWidth / 2, innerHeight / 2];
  const look = () => {
    lookRaf = 0;
    pupils.forEach(pp => {
      const box = pp.ownerSVGElement.getBoundingClientRect(); if (!box.width) return;
      const k = box.width / 1274, dx = lookAt[0] - (box.left + pp.cx.baseVal.value * k), dy = lookAt[1] - (box.top + pp.cy.baseVal.value * k);
      const d = Math.hypot(dx, dy) || 1, f = Math.min(1, d / 140);   // right next to the logo the pupils only shift a little
      pp.style.transform = `translate(${(dx / d * f * pp.dataset.tx).toFixed(1)}px,${(dy / d * f * pp.dataset.ty).toFixed(1)}px)`;
    });
  };
  const lookTo = e => { lookAt = [e.clientX, e.clientY]; if (!lookRaf) lookRaf = requestAnimationFrame(look); };
  if (pupils.length) { addEventListener("pointermove", lookTo, { passive: true }); addEventListener("pointerdown", lookTo, { passive: true }); look(); }

  // cursor: a fork; over a dish photo it stabs the food and offers to add it
  const cursor = $(".cursor"), cursorLabel = $("[data-cursor-label]");
  let cursorOver = null;
  function setCursorLabel() {
    const kind = cursorOver?.dataset?.cursor;
    const id = cursorOver?.dataset?.id;
    const txt = kind === "add" ? (cart[id] ? t("cursor.more") : t("cursor.add")) : kind === "menu" ? t("cursor.menu") : "";
    if (cursorLabel.textContent !== txt) cursorLabel.textContent = txt;
    cursor.classList.toggle("food", kind === "add");
    cursor.classList.toggle("tip", kind === "menu");
  }
  if (finePointer && !reduced) {
    document.documentElement.classList.add("has-cursor");
    // Aiming. The pointer is the tip of the middle tine, as the tip of the arrow is with any cursor. But a fork has a body, and it is as natural to put its head
    // or its middle on a button as its tip. So three points of the fork are looked at: the tip, the middle of the head and the middle of the whole fork.
    // What two of them lie on is the target; when all three differ, or two lie on nothing, the tip decides, then the head, then the middle, then the handle.
    // A big target (a dish photo) gives way to a small one (a plus or a minus) that another point is on. The target always gets a frame,
    // so before pressing you see what the press will do.
    const CTL = "a[href],button:not([disabled]),input,select,textarea,label,summary,[role=tab]";
    const AX = [.375, .927], along = d => [AX[0] * d, AX[1] * d];                       // the fork's axis, from the tip to the end of the handle
    const HEAD = along(9), MID = along(20), REST = [[-4, 2.5], [4.6, -1], along(30), along(38)];   // the outer tines and the handle: only when nothing else is hit
    const ring = Object.assign(document.createElement("i"), { className: "aim" });
    ring.setAttribute("aria-hidden", "true"); document.body.appendChild(ring);
    let px = -1, py = -1, aimEl = null, aimSoft = false, aimRaf = 0, downAt = null;
    const ctlAt = (dx, dy) => document.elementFromPoint(px + dx, py + dy)?.closest(CTL) || null;
    const big = el => { const r = el.getBoundingClientRect(); return r.width > 300 || r.height > 110; };
    const aim = () => {
      if (aimRaf) cancelAnimationFrame(aimRaf);
      aimRaf = 0;
      const exact = px < 0 ? null : document.elementFromPoint(px, py);
      const typing = !!exact?.closest("input,textarea,select,[contenteditable]");
      const c0 = exact && exact.closest(CTL);
      let ctl = c0;
      if (exact && !typing) {
        const c1 = ctlAt(HEAD[0], HEAD[1]), c2 = ctlAt(MID[0], MID[1]);
        ctl = (c1 === c2 ? c1 : c0) || c0 || c1 || c2;
        if (!ctl) for (const [dx, dy] of REST) if ((ctl = ctlAt(dx, dy))) break;
        if (ctl && big(ctl)) ctl = [c0, c1, c2].find(c => c && c !== ctl && !big(c)) || ctl;
      }
      const on = ctl || exact;
      cursor.classList.toggle("hide", typing);
      cursorOver = !on || on.closest(".stepper,.amt") ? null : on.closest("[data-cursor]");
      cursor.classList.toggle("link", !cursorOver && !!ctl);
      setCursorLabel();
      aimEl = ctl; aimSoft = !!ctl && ctl !== c0;
      const r = ctl && !typing && !ctl.matches(".ph-btn,.cat-btn[aria-selected=true]") ? ctl.getBoundingClientRect() : null;
      if (r && r.width && r.width < 560 && r.height < 200) {
        const rad = parseFloat(getComputedStyle(ctl).borderTopLeftRadius) || 0, g = 4;
        Object.assign(ring.style, { transform: `translate(${(r.left - g).toFixed(1)}px,${(r.top - g).toFixed(1)}px)`, width: (r.width + g * 2).toFixed(1) + "px", height: (r.height + g * 2).toFixed(1) + "px", borderRadius: Math.min(rad + g, (r.height + g * 2) / 2) + "px" });
        ring.classList.add("on");
      } else ring.classList.remove("on");
    };
    const askAim = () => { if (!aimRaf) aimRaf = requestAnimationFrame(aim); };
    addEventListener("pointermove", e => { px = e.clientX; py = e.clientY; cursor.style.transform = `translate(${px}px,${py}px)`; cursor.classList.remove("gone"); askAim(); }, { passive: true });
    document.addEventListener("scroll", askAim, { passive: true, capture: true });   // the page moved under a still pointer
    document.addEventListener("transitionend", askAim, { passive: true });           // a button finished moving under it
    new MutationObserver(ms => { if (ms.some(m => m.target !== ring && !cursor.contains(m.target))) askAim(); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["hidden", "aria-selected", "class"], childList: true });
    // a press takes aim afresh, at the very point of the press, so the frame and the press never disagree
    document.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") return; px = e.clientX; py = e.clientY; downAt = [px, py]; aim(); }, true);
    // the fork lies on one control and its tip on another: the press must not leave its focus on the wrong one
    document.addEventListener("mousedown", e => { if (aimSoft && aimEl && e.target.closest?.(CTL)) e.preventDefault(); }, true);
    // a click goes to what the frame is on, whatever happens to be under the tip
    document.addEventListener("click", e => {
      if (!e.isTrusted || !aimSoft || !aimEl || !aimEl.isConnected || e.target.closest?.(CTL) === aimEl) return;
      if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;  // that was a drag
      if (!getSelection().isCollapsed) return;                                             // that was a text selection
      e.preventDefault(); e.stopImmediatePropagation();
      if (aimEl.matches("input,select,textarea")) aimEl.focus(); else aimEl.click();
    }, true);
    // every press is a short stab: the fork drives in and springs back, whatever the button does next
    document.addEventListener("pointerdown", () => { cursor.classList.remove("stab"); void cursor.offsetWidth; cursor.classList.add("stab"); });
    cursor.addEventListener("animationend", e => { if (e.target === cursor) cursor.classList.remove("stab"); });
    document.documentElement.addEventListener("mouseleave", () => { cursor.classList.add("gone"); ring.classList.remove("on"); });
    document.documentElement.addEventListener("mouseenter", () => cursor.classList.remove("gone"));
  }

  // magnetic buttons
  if (finePointer && !reduced) {
    document.addEventListener("pointermove", e => {
      $$(".magnetic").forEach(b => {
        const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const dx = e.clientX - cx, dy = e.clientY - cy, dist = Math.hypot(dx, dy);
        b.style.translate = dist < 110 ? `${dx * .2}px ${dy * .28}px` : "";
      });
    }, { passive: true });
  }

  const hero = $("[data-hero]");
  const depthEls = $$("[data-depth]", hero);
  const follow = $("[data-follow]");
  const sm = { x: 0, y: 0 };
  const track2 = $(".marquee-track");
  // widths are measured after each render and on resize, never inside the frame loop (that forced a layout every frame)
  let pxEls = [], driftRows = [], marqueeThird = 0;
  function measure() {
    pxEls = $$(".loft-photos .px");
    driftRows = $$("[data-drift]").map(row => ({ row, third: row.scrollWidth / 3, dir: +row.dataset.drift }));
    marqueeThird = track2 ? track2.scrollWidth / 3 : 0;
  }
  addEventListener("resize", measure); addEventListener("load", measure);
  let mx = 0, lastY = scrollY, speed = 1, dir = 1, lastT = performance.now();
  function frame(now) {
    if (document.hidden) { lastT = now; requestAnimationFrame(frame); return; }
    const dt = Math.min(64, now - lastT); lastT = now;
    const y = scrollY, vh = innerHeight;
    sm.x += (ptr.nx - sm.x) * .07; sm.y += (ptr.ny - sm.y) * .07;

    if (y < vh * 1.2) {
      depthEls.forEach(el => {
        const d = +el.dataset.depth;
        el.style.translate = `${(-sm.x * d * 26).toFixed(1)}px ${(-sm.y * d * 18 - y * d * .18).toFixed(1)}px`;
      });
      if (track2 && marqueeThird) {
        const dy = y - lastY; if (Math.abs(dy) > 1) dir = dy > 0 ? 1 : -1;
        const v = Math.min(6, 1 + Math.abs(dy) / 18); speed += (v - speed) * .08;
        mx -= .07 * speed * dir * dt;
        if (-mx >= marqueeThird * 2) mx += marqueeThird; if (mx > -marqueeThird * .1) mx -= marqueeThird;
        track2.style.transform = `translateX(${mx.toFixed(1)}px)`;
      }
    }
    pxEls.forEach(px => {
      const r = px.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) return;
      px.style.transform = `translateY(${((r.top + r.height / 2 - vh / 2) / vh * -40).toFixed(1)}px)`;
    });
    // event pills drift sideways in opposite directions, looping
    driftRows.forEach(({ row, third, dir: d }) => {
      const r = row.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh || !third) return;
      const shift = ((vh - r.top) * .35) % third;
      row.style.transform = `translateX(${(d > 0 ? shift - third : -shift).toFixed(1)}px)`;
    });
    if (follow) {
      const r = follow.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) {
        const ax = ptr.x - (r.left + r.width / 2), ay = ptr.y - (r.top + r.height / 2);
        follow.style.transform = `rotate(${Math.max(-18, Math.min(18, ax / 30)).toFixed(1)}deg) translate(${(ax / 40).toFixed(1)}px,${(ay / 50).toFixed(1)}px)`;
      }
    }
    lastY = y;
    requestAnimationFrame(frame);
  }

  const navEl = $(".nav");
  const onScroll = () => {
    navEl.classList.toggle("scrolled", scrollY > 10);
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // intro cloth: once per session, then the hero title rises
  const intro = $(".intro");
  let seen = false; try { seen = sessionStorage.getItem("rap-intro"); sessionStorage.setItem("rap-intro", 1); } catch {}
  const skip = seen || new URLSearchParams(location.search).has("nointro") || reduced;
  if (skip) intro.classList.add("done"); else setTimeout(() => intro.classList.add("done"), 1200);
  // somebody who comes back finds the order where they left it: say so once per visit
  let greeted = false; try { greeted = sessionStorage.getItem("rap-back"); sessionStorage.setItem("rap-back", 1); } catch {}
  if (!greeted && Object.keys(cart).length && !new URLSearchParams(location.search).has("nointro")) setTimeout(() => { toast(t("toast.back")); bumpCart(); }, skip ? 900 : 2200);

  /* ---------- boot ---------- */
  applyStatic(); renderMenu(); renderSets(); renderLofts(); renderEvents(); renderMarquee(); renderKnow(); renderKit(); renderFaq(); render();
  if (location.hash === "#menu") showMenu(true, 0);
  setTimeout(() => hero.classList.add("ready"), skip ? 80 : 800);
  observeReveals();
  addEventListener("load", () => { routeAt = -1; askRoute(); });
  measure();
  if (!reduced) requestAnimationFrame(frame); // with reduced motion nothing on the page moves by script
})();
