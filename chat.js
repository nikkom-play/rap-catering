/* RAP Catering — live chat widget. Vanilla JS, no build step.
   Talks to chat-server/server.py; the team answers from a Telegram group.
   Needs: chat-config.js (window.RAP_CHAT) before this file, chat.css, styles.css (for the mascot icon).
   Public: window.RAP_CHAT_API = { open(text?), close(), sendOrder(text, pdf?, fileName?) -> Promise<"pdf" | "text" | false> } */
(() => {
  "use strict";
  if (window.RAP_CHAT_API) return;

  const CFG = Object.assign({ api: "", telegram: "" }, window.RAP_CHAT || {});
  const API = String(CFG.api || "").trim().replace(/\/+$/, "");
  const TG = String(CFG.telegram || "").trim().replace(/^@/, "");
  const TG_URL = TG ? "https://t.me/" + encodeURIComponent(TG) : "";
  const KEY = "rap-chat-v1";
  const MAX = 2000;
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- copy ---------- */
  const T = {
    ru: {
      label: "Чат", open: "Открыть чат с командой", openNew: "Открыть чат: пришёл ответ", close: "Закрыть чат",
      title: "RAP Catering", sub: "Ответ придёт прямо сюда",
      hello: "Привет! Спросите про меню, дату, количество гостей или цену.",
      waiting: "Сообщение у нас. Ответ появится здесь, даже если вы закроете страницу.",
      name: "Как к вам обращаться? (можно пропустить)", nameLabel: "Ваше имя",
      ph: "Напишите сообщение…", input: "Сообщение", send: "Отправить",
      sending: "Отправляем…", failed: "Не отправилось.", rate: "Много сообщений подряд. Подождите минутку.",
      retry: "Повторить", you: "Вы", team: "RAP Catering",
      off: "Чат на сайте сейчас выключен, но мы на связи в Telegram. Напишите туда, ответим там же.",
      down: "Не получается связаться с чатом. Попробуйте ещё раз или напишите нам в Telegram.",
      downNoTg: "Не получается связаться с чатом. Попробуйте ещё раз чуть позже.",
      tg: "Написать в Telegram", again: "Попробовать снова", checking: "Подключаемся…"
    },
    en: {
      label: "Chat", open: "Chat with the team", openNew: "Open chat: you have a reply", close: "Close chat",
      title: "RAP Catering", sub: "Our reply will show up right here",
      hello: "Hi! Ask us about the menu, a date, guest count or price.",
      waiting: "Got it. Our reply will show up here, even if you close the page.",
      name: "Your name (optional)", nameLabel: "Your name",
      ph: "Type a message…", input: "Message", send: "Send",
      sending: "Sending…", failed: "Didn't send.", rate: "That's a lot of messages at once. Give it a minute.",
      retry: "Try again", you: "You", team: "RAP Catering",
      off: "The chat is off right now, but we're on Telegram. Message us there and we'll reply.",
      down: "We can't reach the chat right now. Try again, or message us on Telegram.",
      downNoTg: "We can't reach the chat right now. Please try again a bit later.",
      tg: "Message us on Telegram", again: "Try again", checking: "Connecting…"
    }
  };
  const lang = () => (document.documentElement.lang || "").toLowerCase().startsWith("ru") ? "ru" : "en";
  const t = k => T[lang()][k] ?? T.en[k];

  /* ---------- state (localStorage) ---------- */
  let mem = null;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return mem; } };
  const write = v => { mem = v; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode */ } };
  function load(fresh = true) {
    const s = read() || {};
    const msgs = Array.isArray(s.msgs) ? s.msgs.filter(m => m && typeof m.text === "string") : [];
    if (fresh) msgs.forEach(m => { if (m.status === "sending") m.status = "failed"; });   // page reloaded mid-send
    return { session: typeof s.session === "string" ? s.session : "", name: s.name || "", msgs, after: +s.after || 0, unread: !!s.unread };
  }
  let st = load();
  const save = () => write(st);
  const newId = () => {
    const b = new Uint8Array(16);
    (window.crypto || window.msCrypto).getRandomValues(b);
    return Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
  };
  let cidSeq = 0;
  const cid = () => Date.now().toString(36) + (cidSeq++).toString(36);

  /* ---------- network ---------- */
  async function req(path, { body, timeout = 12000 } = {}) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeout);
    try {
      // text/plain keeps it a "simple" CORS request (no preflight); the server parses JSON anyway
      const r = await fetch(API + path, {
        method: body ? "POST" : "GET", cache: "no-store", credentials: "omit", signal: ctl.signal,
        headers: body ? { "Content-Type": "text/plain;charset=UTF-8" } : undefined,
        body: body ? JSON.stringify(body) : undefined
      });
      let data = null;
      try { data = await r.json(); } catch { /* not JSON */ }
      if (!r.ok || !data || data.ok === false) { const e = new Error("http " + r.status); e.status = r.status; e.data = data; throw e; }
      return data;
    } finally { clearTimeout(timer); }
  }

  /* ---------- DOM ---------- */
  const h = (tag, cls, attrs) => { const el = document.createElement(tag); if (cls) el.className = cls; if (attrs) for (const k in attrs) el.setAttribute(k, attrs[k]); return el; };
  const ICON_SEND = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6l-.01 6.53L15 12 3.39 13.87z" fill="currentColor"/></svg>';
  const ICON_X = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
  const ICON_TG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M21.9 4.6 18.7 19.7c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.3 13.4l-4.8-1.5c-1-.3-1.1-1 .2-1.5L20.5 3.2c.9-.3 1.6.2 1.4 1.4z"/></svg>';

  // a support headset for the mascot: band over the hat, two ear cups and a microphone at the mouth. Drawn in the mascot's own coordinates (1274 x 1455) with room around.
  const HEADSET = '<svg class="rc-headset" viewBox="-130 -120 1534 1575"><g fill="none" stroke-linecap="round"><path class="k" d="M20 730A617 810 0 0 1 1254 730" stroke-width="164"/><path d="M20 730A617 810 0 0 1 1254 730" stroke-width="92"/><path class="k" d="M8 930C8 1190 120 1292 350 1292" stroke-width="136"/><path d="M8 930C8 1190 120 1292 350 1292" stroke-width="68"/></g><g class="f"><rect x="-96" y="640" width="210" height="330" rx="86"/><rect x="1160" y="640" width="210" height="330" rx="86"/><rect x="300" y="1232" width="210" height="122" rx="61"/></g></svg>';

  let root, launch, dot, panel, logEl, intro, waitNote, off, offText, offTg, offRetry, form, nameIn, ta, sendBtn, titleEl, subEl, closeBtn;
  const nodes = new Map();   // message key -> element
  let isOpen = false, mode = API ? "unknown" : "off", lastFocus = null;

  function build() {
    root = h("div", "rc-root");
    launch = h("button", "rc-launch", { type: "button", "aria-expanded": "false", "aria-controls": "rc-panel" });
    launch.innerHTML = '<span class="rc-launch-ico" aria-hidden="true"><span class="rc-agent"><i class="mask mascot"></i>' + HEADSET + '</span><span class="rc-launch-x">' + ICON_X + '</span></span><span class="rc-launch-t"></span>';
    dot = h("span", "rc-dot", { "aria-hidden": "true" }); dot.hidden = true;
    launch.append(dot);

    panel = h("div", "rc-panel", { id: "rc-panel", role: "dialog", "aria-modal": "false", "aria-labelledby": "rc-title", "aria-describedby": "rc-sub" });
    const head = h("header", "rc-head");
    const who = h("div", "rc-who");
    titleEl = h("h2", "rc-title", { id: "rc-title" });
    subEl = h("p", "rc-sub", { id: "rc-sub" });
    who.append(titleEl, subEl);
    const badge = h("span", "rc-badge", { "aria-hidden": "true" }); badge.innerHTML = '<i class="mask mascot"></i>';
    closeBtn = h("button", "rc-close", { type: "button" }); closeBtn.innerHTML = ICON_X;
    head.append(badge, who, closeBtn);

    logEl = h("div", "rc-log", { role: "log", "aria-live": "polite", "aria-relevant": "additions", tabindex: "-1" });
    intro = h("div", "rc-msg rc-team rc-intro"); intro.append(h("div", "rc-bubble"));
    waitNote = h("p", "rc-note"); waitNote.hidden = true;
    logEl.append(intro, waitNote);

    off = h("div", "rc-off", { role: "status" }); off.hidden = true;
    offText = h("p");
    const offBtns = h("div", "rc-off-btns");
    offTg = h("a", "rc-btn", { target: "_blank", rel: "noopener" }); offTg.hidden = !TG_URL; if (TG_URL) offTg.href = TG_URL;
    offRetry = h("button", "rc-btn rc-light", { type: "button" });
    offBtns.append(offTg, offRetry);
    off.append(offText, offBtns);

    form = h("form", "rc-form", { novalidate: "" });
    nameIn = h("input", "rc-name", { type: "text", maxlength: "60", autocomplete: "name", enterkeyhint: "next" });
    const row = h("div", "rc-row");
    ta = h("textarea", "rc-input", { rows: "1", maxlength: String(MAX), enterkeyhint: "send" });
    sendBtn = h("button", "rc-send", { type: "submit" }); sendBtn.innerHTML = ICON_SEND;
    row.append(ta, sendBtn);
    form.append(nameIn, row);

    panel.append(head, h("div", "rc-check", { "aria-hidden": "true" }), logEl, off, form);
    root.append(panel, launch);
    document.body.append(root);

    nameIn.value = st.name;
    launch.addEventListener("click", () => isOpen ? close() : open());
    closeBtn.addEventListener("click", () => close());
    offRetry.addEventListener("click", () => { checkHealth(true); kickPoll(); });
    form.addEventListener("submit", e => { e.preventDefault(); submit(); });
    ta.addEventListener("keydown", e => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); submit(); }
    });
    ta.addEventListener("input", () => { autosize(); sendBtn.disabled = !ta.value.trim(); });
    nameIn.addEventListener("input", () => { st.name = nameIn.value.trim().slice(0, 60); save(); });
    nameIn.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); ta.focus(); } });
    logEl.addEventListener("click", e => { const b = e.target.closest("[data-retry]"); if (b) retry(b.dataset.retry); });
    document.addEventListener("keydown", e => {
      if (e.key !== "Escape" || !isOpen) return;
      const drawerOpen = document.querySelector(".drawer.open");
      if (panel.contains(document.activeElement) || !drawerOpen) close();
    });

    applyLang();
    new MutationObserver(applyLang).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    sendBtn.disabled = true;
    render();
  }

  function applyLang() {
    if (!root) return;
    titleEl.textContent = t("title");
    subEl.textContent = t("sub");
    closeBtn.setAttribute("aria-label", t("close"));
    intro.firstChild.textContent = t("hello");
    waitNote.textContent = t("waiting");
    nameIn.placeholder = t("name"); nameIn.setAttribute("aria-label", t("nameLabel"));
    ta.placeholder = t("ph"); ta.setAttribute("aria-label", t("input"));
    sendBtn.setAttribute("aria-label", t("send")); sendBtn.title = t("send");
    offTg.innerHTML = ICON_TG + "<span></span>"; offTg.lastChild.textContent = t("tg");
    offRetry.textContent = t("again");
    updateLauncher();
    render();
  }

  function updateLauncher() {
    launch.setAttribute("aria-label", isOpen ? t("close") : st.unread ? t("openNew") : t("open"));
    launch.setAttribute("aria-expanded", String(isOpen));
    launch.querySelector(".rc-launch-t").textContent = t("label");
    dot.hidden = !st.unread || isOpen;
  }

  /* ---------- rendering ---------- */
  const timeOf = ts => { try { return new Date(ts).toLocaleTimeString(lang() === "ru" ? "ru-RU" : "en-US", { hour: "numeric", minute: "2-digit" }); } catch { return ""; } };
  const keyOf = m => m.i ? "s" + m.i : "l" + m.cid;
  const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"»])/g;

  function fillText(el, text) {
    el.textContent = "";
    text.split(URL_RE).forEach((part, n) => {
      if (n % 2) { const a = h("a", "", { href: part, target: "_blank", rel: "noopener nofollow" }); a.textContent = part; el.append(a); }
      else if (part) el.append(document.createTextNode(part));
    });
  }

  function render() {
    if (!root) return;
    const ordered = st.msgs;
    const seen = new Set();
    let prev = intro;
    for (const m of ordered) {
      const k = keyOf(m);
      seen.add(k);
      let el = nodes.get(k) || (m.cid && nodes.get("l" + m.cid));
      if (el && nodes.get("l" + m.cid) === el && m.i) { nodes.delete("l" + m.cid); nodes.set(k, el); }
      if (!el) {
        el = h("div", "rc-msg " + (m.from === "team" ? "rc-team" : "rc-me"));
        const b = h("div", "rc-bubble"); fillText(b, m.text);
        el.append(b, h("div", "rc-meta"));
        nodes.set(k, el);
      }
      const sig = [m.status || "", m.err || "", m.ts, lang()].join("|");
      if (el.dataset.rendered !== sig) {
        el.dataset.rendered = sig;
        el.classList.toggle("rc-sending", m.status === "sending");
        el.classList.toggle("rc-failed", m.status === "failed");
        const meta = el.lastChild; meta.textContent = "";
        const who = m.from === "team" ? t("team") : t("you");
        if (m.status === "sending") {
          meta.append(h("span", "rc-dots", { "aria-hidden": "true" }), document.createTextNode(t("sending")));
        } else if (m.status === "failed") {
          meta.append(document.createTextNode(m.err === "rate" ? t("rate") + " " : t("failed") + " "));
          const r = h("button", "rc-retry", { type: "button", "data-retry": m.cid }); r.textContent = t("retry");
          meta.append(r);
        } else {
          meta.textContent = who + " · " + timeOf(m.ts);
        }
      }
      if (prev.nextSibling !== el) prev.after(el);
      prev = el;
    }
    nodes.forEach((el, k) => { if (!seen.has(k)) { el.remove(); nodes.delete(k); } });
    if (waitNote.previousSibling !== prev) prev.after(waitNote);
    const sent = st.msgs.some(m => m.from === "me" && m.i);
    waitNote.hidden = !sent || st.msgs.some(m => m.from === "team");
    nameIn.hidden = sent;
    // panel state
    const showOff = mode === "off" || mode === "down";
    off.hidden = !showOff;
    form.hidden = showOff;
    intro.hidden = showOff && !st.msgs.length;   // "write to us here" would contradict the offline note
    panel.classList.toggle("rc-compact", showOff && !st.msgs.length);
    if (showOff) {
      offText.textContent = mode === "off" ? t("off") : TG_URL ? t("down") : t("downNoTg");
      offRetry.hidden = mode === "off";
      if (mode === "off" && !TG_URL) offText.textContent = t("downNoTg");
    }
    panel.classList.toggle("rc-checking", mode === "unknown");
  }

  function scrollDown(smooth) {
    requestAnimationFrame(() => logEl.scrollTo({ top: logEl.scrollHeight, behavior: smooth && !reduced() ? "smooth" : "auto" }));
  }
  function autosize() { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 132) + "px"; }

  /* ---------- open / close ---------- */
  function open(text) {
    if (!root) return;
    if (!isOpen) {
      lastFocus = document.activeElement;
      isOpen = true;
      root.classList.add("rc-open");
      document.documentElement.classList.add("rc-lock");
      st.unread = false; save();
      updateLauncher();
      checkHealth();
      render();
      scrollDown(false);
    }
    if (typeof text === "string" && text) { ta.value = text.slice(0, MAX); autosize(); sendBtn.disabled = !ta.value.trim(); }
    setTimeout(focusInside, reduced() ? 0 : 60);
  }
  function focusInside() {
    if (!isOpen) return;
    if (!form.hidden) ta.focus({ preventScroll: true });
    else (offTg.hidden ? (offRetry.hidden ? closeBtn : offRetry) : offTg).focus({ preventScroll: true });
  }
  function close() {
    if (!isOpen) return;
    const inside = panel.contains(document.activeElement);
    isOpen = false;
    root.classList.remove("rc-open");
    document.documentElement.classList.remove("rc-lock");
    updateLauncher();
    if (inside || document.activeElement === document.body) (lastFocus && lastFocus !== document.body && document.contains(lastFocus) ? lastFocus : launch).focus({ preventScroll: true });
  }

  /* ---------- health ---------- */
  let healthAt = 0, healthBusy = false;
  async function checkHealth(force) {
    if (!API) { mode = "off"; render(); return; }
    if (healthBusy || (!force && mode === "ok" && Date.now() - healthAt < 60000)) return;
    healthBusy = true;
    if (force) { mode = "unknown"; render(); }
    try {
      const r = await req("/api/chat/health", { timeout: 7000 });
      mode = r.telegram ? "ok" : "down";
    } catch { mode = "down"; }
    healthBusy = false; healthAt = Date.now();
    render();
    if (isOpen && (force || document.activeElement === document.body)) focusInside();
  }

  /* ---------- sending ---------- */
  function submit() {
    const text = ta.value.replace(/\s+$/, "").replace(/^\s*\n/, "");
    if (!text.trim() || mode === "off") return;
    ta.value = ""; autosize(); sendBtn.disabled = true;
    const m = { cid: cid(), from: "me", text: text.slice(0, MAX), ts: Date.now(), status: "sending" };
    st.msgs.push(m); save(); render(); scrollDown(true);
    deliver(m);
  }
  function retry(id) {
    const m = st.msgs.find(x => x.cid === id && x.status === "failed");
    if (!m) return;
    m.status = "sending"; delete m.err; save(); render();
    deliver(m);
  }
  async function deliver(m) {
    if (!st.session) { st.session = newId(); save(); }
    try {
      const r = await req("/api/chat/send", { body: { session: st.session, text: m.text, name: st.name || undefined, lang: lang() }, timeout: 15000 });
      if (!st.msgs.some(x => x !== m && x.i === r.i)) m.i = r.i; else st.msgs.splice(st.msgs.indexOf(m), 1);
      m.ts = r.ts || m.ts; delete m.status; delete m.err;
      if (mode !== "ok") { mode = "ok"; healthAt = Date.now(); }
      sortMsgs(); save(); render();
      kickPoll();
    } catch (e) {
      m.status = "failed"; m.err = e.status === 429 ? "rate" : "net";
      save(); render(); scrollDown(true);
      if (!e.status || e.status === 503) checkHealth(true);
    }
  }
  function sortMsgs() {
    const known = st.msgs.filter(m => m.i).sort((a, b) => a.i - b.i);
    st.msgs = known.concat(st.msgs.filter(m => !m.i));
  }

  /* ---------- receiving (long poll) ---------- */
  let polling = false, wake = null, fails = 0;
  const sleep = ms => new Promise(res => { const tm = setTimeout(res, ms); wake = () => { clearTimeout(tm); res(); }; });
  function kickPoll() { if (wake) wake(); pollLoop(); }

  function merge(list, last) {
    let gotTeam = false, changed = false;
    if (last < st.after) {
      // the server lost its data: keep our history on screen, but stop matching by old numbers
      st.msgs.forEach(m => { if (m.i) { m.cid = m.cid || "o" + m.i; delete m.i; } });
      st.after = 0; changed = true;
    }
    for (const s of list || []) {
      if (!s || typeof s.i !== "number" || st.msgs.some(m => m.i === s.i)) continue;
      const pending = s.from === "me" && st.msgs.find(m => !m.i && m.status === "sending" && m.text === s.text);
      if (pending) { pending.i = s.i; pending.ts = s.ts; delete pending.status; }
      else st.msgs.push({ i: s.i, from: s.from === "team" ? "team" : "me", text: String(s.text || ""), ts: s.ts || Date.now() });
      if (s.from === "team") gotTeam = true;
      st.after = Math.max(st.after, s.i); changed = true;
    }
    if (!changed) return;
    if (gotTeam && (!isOpen || document.hidden)) st.unread = true;
    sortMsgs(); save(); updateLauncher(); render();
    if (isOpen) scrollDown(true);
  }

  async function pollLoop() {
    if (polling || !API || !st.session || !st.msgs.some(m => m.i)) return;
    polling = true;
    while (true) {
      try {
        const r = await req("/api/chat/poll?session=" + encodeURIComponent(st.session) + "&after=" + st.after, { timeout: 35000 });
        fails = 0;
        if (mode === "down") { mode = "ok"; render(); }
        merge(r.messages, typeof r.last === "number" ? r.last : st.after);
        if (document.hidden) await sleep(1000);   // gentle on background tabs
      } catch (e) {
        fails++;
        if (fails === 2 && mode === "ok") { mode = "down"; render(); }
        await sleep(Math.min(30000, 1500 * 2 ** Math.min(fails, 5)) + (e.status === 429 ? 5000 : 0));
      }
    }
  }

  /* ---------- keep the launcher above the mobile order bar ---------- */
  function place() {
    const bar = document.querySelector(".mbar");
    let bottom = "";
    if (bar && !bar.hidden && getComputedStyle(bar).display !== "none") {
      const r = bar.getBoundingClientRect();
      if (r.height) bottom = Math.max(0, Math.round(innerHeight - r.top)) + 12 + "px";
    }
    if (bottom) root.style.setProperty("--rc-bottom", bottom);
    else root.style.removeProperty("--rc-bottom");
  }

  /* ---------- order requests ---------- */
  // the order goes to the team as text and, when there is one, as a PDF file (base64 inside the same JSON)
  const b64 = blob => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(",")[1] || ""); fr.onerror = rej; fr.readAsDataURL(blob); });
  async function sendOrder(text, pdf, file) {
    if (!API || typeof text !== "string" || !text.trim()) return false;
    try {
      const body = { text: text.slice(0, 6000), lang: lang() };
      if (pdf && pdf.size && pdf.size <= 6e6) { body.pdf = await b64(pdf); body.file = String(file || "order.pdf").slice(0, 80); }
      const r = await req("/api/order", { body, timeout: 30000 });
      return r.ok === true ? (r.pdf === true ? "pdf" : "text") : false;   // "pdf": the team has the file too; "text": only the text went through
    } catch { return false; }
  }

  window.RAP_CHAT_API = { open: text => open(text), close: () => close(), sendOrder };

  function init() {
    build();
    place();
    const bar = document.querySelector(".mbar");
    if (bar) new MutationObserver(place).observe(bar, { attributes: true, attributeFilter: ["hidden", "style", "class"] });
    addEventListener("resize", place);
    if (window.visualViewport) visualViewport.addEventListener("resize", place);
    addEventListener("storage", e => {
      if (e.key !== KEY) return;
      const fresh = load(false);   // another tab changed the chat: take its delivered messages, keep our in-flight ones
      st.msgs = fresh.msgs.filter(m => m.i).concat(st.msgs.filter(m => !m.i)); st.after = Math.max(st.after, fresh.after); st.session = fresh.session || st.session; st.unread = isOpen ? false : fresh.unread;
      updateLauncher(); render(); pollLoop();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) return;
      if (wake) wake();
      if (isOpen && st.unread) { st.unread = false; save(); updateLauncher(); }
    });
    updateLauncher();
    pollLoop();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
