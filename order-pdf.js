/* RAP Catering — the order as a PDF file. No libraries: every page is drawn on a canvas with the site's own fonts
   (so Russian and English both work), saved as a JPEG and wrapped into a minimal PDF, one picture per A4 page.
   Public: window.RAP_PDF.build(order) -> Promise<Blob>. The shape of `order` is described at build(). */
window.RAP_PDF = (() => {
  "use strict";
  const W = 1240, H = 1754, M = 84;                   // A4 at 150 dpi, side margin
  const RED = "#a3201b", RED2 = "#c9342b", INK = "#1e1a17", MUTED = "#7b6f63", LINE = "#e6d9c4", PAPER = "#fffaf1";
  const css = getComputedStyle(document.documentElement);
  const LOGO = () => css.getPropertyValue("--logo").trim() || "Impact,sans-serif";   // the brand name in the header keeps the logo's narrow face
  const TEXT = () => css.getPropertyValue("--text").trim() || "system-ui,sans-serif";
  const f = (w, px, fam) => `${w} ${px}px ${fam || TEXT()}`;

  const loadImg = src => new Promise(res => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  // the mascot is a one-colour drawing: paint it in any colour
  function tinted(img, w, h, color) {
    const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d");
    x.drawImage(img, 0, 0, w, h); x.globalCompositeOperation = "source-in"; x.fillStyle = color; x.fillRect(0, 0, w, h); return c;
  }
  function wrap(x, text, max) {                         // lines of `text` that fit into `max` px with the current font
    const out = [];
    String(text).split("\n").forEach(par => {
      let line = "";
      par.split(/\s+/).forEach(word => {
        const tryLine = line ? line + " " + word : word;
        if (x.measureText(tryLine).width <= max || !line) line = tryLine; else { out.push(line); line = word; }
        while (x.measureText(line).width > max && line.length > 1) {   // one very long word: cut it
          let n = line.length - 1; while (n > 1 && x.measureText(line.slice(0, n)).width > max) n--;
          out.push(line.slice(0, n)); line = line.slice(n);
        }
      });
      out.push(line);
    });
    return out;
  }
  function rr(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

  /* order = { brand, email, title, made,
       blocks: [{ title, rows: [[label, value], …] }, …]   — two columns under the header (the event, the client)
       note: { label, text } | null,
       cols: [dish, amount, price, sum],
       rows: [{ img, name, unit, qty, price, sum }, …],
       totals: [{ label, value, kind }]                    — kind: "" | "disc" | "total" | "muted"
       service: { label, value, note } | null,             — a rough figure that is not part of the total
       page: (a, b) => "Page a of b" } */
  async function build(o) {
    const all = [o.brand, o.title, o.made, o.email, ...o.cols, ...o.blocks.flatMap(b => [b.title, ...b.rows.flat()]), ...o.rows.flatMap(r => [r.name, r.unit, r.qty, r.price, r.sum]),
      ...o.totals.flatMap(t => [t.label, t.value]), o.note ? o.note.label + o.note.text : "", o.service ? o.service.label + o.service.value + o.service.note : ""].join(" ");
    try { await Promise.all([f(900, 60, LOGO()), f(500, 24), f(700, 24)].map(font => document.fonts.load(font, all))); } catch {}
    const [mascot, ...thumbs] = await Promise.all([loadImg("assets/mascot.svg"), ...o.rows.map(r => loadImg(r.img))]);

    const pages = []; let x, y;
    const COL = { name: M + 96, qty: W - M - 430, price: W - M - 215, sum: W - M };     // right edges of the three number columns
    const BOTTOM = H - 120;
    function newPage(first) {
      const c = document.createElement("canvas"); c.width = W; c.height = H; x = c.getContext("2d"); pages.push(c);
      x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.textBaseline = "alphabetic";
      const hh = first ? 176 : 92;                         // the red header: tall on the first page, a thin one on the rest
      x.fillStyle = RED; x.fillRect(0, 0, W, hh);
      for (let i = 0; i * 22 < W; i++) { x.fillStyle = i % 2 ? "#fff" : RED2; x.fillRect(i * 22, hh, 22, 11); x.fillStyle = i % 2 ? RED2 : "#fff"; x.fillRect(i * 22, hh + 11, 22, 11); }
      const mh = first ? 104 : 56, mw = Math.round(mh * 1274 / 1455);
      if (mascot) x.drawImage(tinted(mascot, mw, mh, "#fff"), M, (hh - mh) / 2);
      x.fillStyle = "#fff"; x.font = f(900, first ? 76 : 44, LOGO()); x.textAlign = "left";
      x.fillText(o.brand.toUpperCase(), M + mw + 22, hh / 2 + (first ? 26 : 15));
      x.textAlign = "right";
      if (first) { x.font = f(700, 34); x.fillText(o.title, W - M, 84); x.font = f(500, 21); x.globalAlpha = .85; x.fillText(o.made, W - M, 122); x.globalAlpha = 1; }
      else { x.font = f(700, 24); x.fillText(o.title, W - M, hh / 2 + 9); }
      x.textAlign = "left"; y = hh + 22 + 62;
    }
    const room = h => { if (y + h > BOTTOM) { newPage(false); return true; } return false; };
    function tableHead() {
      x.font = f(700, 17); x.fillStyle = MUTED; x.textAlign = "left"; x.fillText(o.cols[0].toUpperCase(), M, y);
      x.textAlign = "right"; x.fillText(o.cols[1].toUpperCase(), COL.qty, y); x.fillText(o.cols[2].toUpperCase(), COL.price, y); x.fillText(o.cols[3].toUpperCase(), COL.sum, y);
      x.textAlign = "left"; y += 16; x.fillStyle = INK; x.fillRect(M, y, W - 2 * M, 3); y += 3;
    }

    newPage(true);
    // the event and the client, side by side
    const colW = (W - 2 * M - 40) / 2; let yMax = y;
    o.blocks.forEach((b, i) => {
      const bx = M + i * (colW + 40); let by = y;
      x.font = f(700, 29); x.fillStyle = RED; try { x.letterSpacing = "-0.8px"; } catch {} x.fillText(b.title.toUpperCase(), bx, by); by += 44; try { x.letterSpacing = "0px"; } catch {}
      b.rows.filter(r => r[1]).forEach(([label, value]) => {
        x.font = f(700, 16); x.fillStyle = MUTED; x.fillText(label.toUpperCase(), bx, by); by += 30;
        x.font = f(500, 25); x.fillStyle = INK; wrap(x, value, colW).forEach(l => { x.fillText(l, bx, by); by += 32; }); by += 12;
      });
      yMax = Math.max(yMax, by);
    });
    y = yMax + 8;
    if (o.note && o.note.text) {
      x.font = f(500, 23); const lines = wrap(x, o.note.text, W - 2 * M - 56); const h = 62 + lines.length * 31;
      x.fillStyle = PAPER; rr(x, M, y - 30, W - 2 * M, h, 18); x.fill();
      x.font = f(700, 16); x.fillStyle = MUTED; x.fillText(o.note.label.toUpperCase(), M + 28, y + 4);
      x.font = f(500, 23); x.fillStyle = INK; lines.forEach((l, i) => x.fillText(l, M + 28, y + 40 + i * 31)); y += h + 22;
    }
    y += 20; tableHead();
    // the dishes
    o.rows.forEach((r, i) => {
      x.font = f(700, 24); const nameLines = wrap(x, r.name, COL.qty - 150 - COL.name).slice(0, 2); const h = nameLines.length > 1 ? 112 : 92;
      if (room(h + 4)) tableHead();
      const top = y;
      if (thumbs[i]) { x.save(); rr(x, M, top + (h - 72) / 2, 72, 72, 12); x.clip(); x.drawImage(thumbs[i], M, top + (h - 72) / 2, 72, 72); x.restore(); x.strokeStyle = LINE; x.lineWidth = 2; rr(x, M, top + (h - 72) / 2, 72, 72, 12); x.stroke(); }
      const ty = top + (nameLines.length > 1 ? 36 : 42);
      x.textAlign = "left"; x.fillStyle = INK; x.font = f(700, 24); nameLines.forEach((l, k) => x.fillText(l, COL.name, ty + k * 29));
      x.font = f(500, 18); x.fillStyle = MUTED; x.fillText(r.unit, COL.name, ty + nameLines.length * 29 - 2);
      const my = top + h / 2 + 9; x.textAlign = "right"; x.fillStyle = INK;
      x.font = f(500, 24); x.fillText(r.qty, COL.qty, my); x.fillText(r.price, COL.price, my);
      x.font = f(700, 24); x.fillText(r.sum, COL.sum, my); x.textAlign = "left";
      y = top + h; x.fillStyle = LINE; x.fillRect(M, y, W - 2 * M, 2); y += 2;
    });
    // the sums: a narrow column on the right
    const tw = 620, tx = W - M - tw;
    const th = o.totals.reduce((s, t) => s + (t.kind === "total" ? 78 : 42), 0) + 30;
    room(th); y += 46;
    o.totals.forEach(t => {
      if (t.kind === "total") {
        x.fillStyle = INK; x.fillRect(tx, y - 8, tw, 3); y += 44;
        x.font = f(700, 25); x.fillStyle = INK; x.textAlign = "left"; x.fillText(t.label, tx, y);
        x.font = f(700, 46); x.textAlign = "right"; x.fillText(t.value, W - M, y + 6); y += 34;
      } else {
        x.font = f(500, t.kind === "muted" ? 21 : 24); x.fillStyle = t.kind === "disc" ? RED : t.kind === "muted" ? MUTED : INK;
        x.textAlign = "left"; wrap(x, t.label, tw - 190).slice(0, 1).forEach(l => x.fillText(l, tx, y)); x.textAlign = "right"; x.fillText(t.value, W - M, y); y += 42;
      }
    });
    x.textAlign = "left";
    // the service: a rough figure on top of the dishes, set apart so nobody reads it as part of the total
    if (o.service) {
      x.font = f(500, 21); const lines = wrap(x, o.service.note, W - 2 * M - 60); const h = 96 + lines.length * 29;
      room(h + 30); y += 26;
      x.fillStyle = PAPER; rr(x, M, y, W - 2 * M, h, 20); x.fill(); x.strokeStyle = LINE; x.lineWidth = 2; rr(x, M, y, W - 2 * M, h, 20); x.stroke();
      x.font = f(700, 25); x.fillStyle = INK; x.fillText(o.service.label, M + 30, y + 50);
      x.textAlign = "right"; x.font = f(700, 27); x.fillText(o.service.value, W - M - 30, y + 50); x.textAlign = "left";
      x.font = f(500, 21); x.fillStyle = MUTED; lines.forEach((l, i) => x.fillText(l, M + 30, y + 90 + i * 29)); y += h;
    }
    // the footer of every page
    pages.forEach((c, i) => {
      const g = c.getContext("2d"); g.fillStyle = LINE; g.fillRect(M, H - 86, W - 2 * M, 2);
      g.font = f(500, 19); g.fillStyle = MUTED; g.textAlign = "left"; g.fillText(o.brand + (o.email ? " · " + o.email : ""), M, H - 50);
      g.textAlign = "right"; g.fillText(o.page(i + 1, pages.length), W - M, H - 50);
    });
    const jpegs = await Promise.all(pages.map(c => new Promise(res => c.toBlob(async b => res(new Uint8Array(await b.arrayBuffer())), "image/jpeg", 0.9))));
    return new Blob([pdf(jpegs, o.title + " · " + o.brand)], { type: "application/pdf" });
  }

  // a minimal PDF: every page is one full-size JPEG
  function pdf(jpegs, title) {
    const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
    const push = v => { const b = typeof v === "string" ? enc.encode(v) : v; parts.push(b); len += b.length; };
    const obj = (n, dict, stream) => { offs[n] = len; push(`${n} 0 obj\n${dict}\n`); if (stream) { push("stream\n"); push(stream); push("\nendstream\n"); } push("endobj\n"); };
    const n = jpegs.length, info = 3 + 3 * n;
    push("%PDF-1.4\n%âãÏÓ\n");
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    obj(2, `<< /Type /Pages /Count ${n} /Kids [${jpegs.map((_, i) => `${3 + 3 * i} 0 R`).join(" ")}] >>`);
    jpegs.forEach((jpg, i) => {
      const draw = "q 595.28 0 0 841.89 0 0 cm /Im0 Do Q";
      obj(3 + 3 * i, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${5 + 3 * i} 0 R >> >> /Contents ${4 + 3 * i} 0 R >>`);
      obj(4 + 3 * i, `<< /Length ${draw.length} >>`, draw);
      obj(5 + 3 * i, `<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>`, jpg);
    });
    const hex = "FEFF" + [...title].map(ch => ch.codePointAt(0) > 0xffff ? "" : ch.charCodeAt(0).toString(16).padStart(4, "0")).join("").toUpperCase();
    obj(info, `<< /Title <${hex}> /Producer (RAP Catering site) >>`);
    const xref = len;
    push(`xref\n0 ${info + 1}\n0000000000 65535 f \n` + offs.slice(1).map(o => String(o).padStart(10, "0") + " 00000 n \n").join(""));
    push(`trailer\n<< /Size ${info + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts);
  }
  return { build };
})();
