/* ===== v0.19.0: Bảng điều khiển tùy chỉnh trên trang Tổng quan =====
   Được build_app.py chèn vào app.js (cùng phạm vi với $, S, esc, key, guess, provOf, VNMAP, stat, notify, askConfirm, savePrefsSoon…).
   Lõi tính toán và vẽ biểu đồ nằm ở dash-core.js (có kiểm thử riêng). Ở đây: bố cục lưới 12 cột, chế độ chỉnh sửa, thư viện biểu đồ,
   hộp cấu hình, bộ lọc báo cáo, lọc chéo khi bấm vào biểu đồ, bản đồ khu vực. Bố cục lưu trong S.prefs.dash (nằm trong tệp sao lưu). */
const DC = window.DashCore;
S.dash = { edit: false, xf: [], open: "" };
let dashL = null, dashSrc = null, fcS = null, dashDrag = null;
const dashLayout = () => { const src = S.prefs && S.prefs.dash; if (!dashL || dashSrc !== src) { dashL = DC.normalizeLayout(src); dashSrc = src; } return dashL; };
const dashSave = () => { S.prefs.dash = dashL; dashSrc = dashL; savePrefsSoon(); };
const DKEY2 = { line: "ln", pn: "pn", po: "po", cu: "cu", rg: "rg", st: "st" };
const WLAB = { 3: "1/4", 4: "1/3", 6: "1/2", 8: "2/3", 12: "Toàn dòng" };

/* ----- Dữ liệu ----- */
const regionOfName = name => { const ov = (S.prefs && S.prefs.regOv) || {}, r = ov[key(name)] || guess(name); return provOf(r) || r || "Khác"; };
function dashFacts(src) {
  if (src === "sales") { const ov = S.prefs && S.prefs.regOv; if (!fcS || fcS.ref !== S.sales || fcS.ov !== ov) fcS = { ref: S.sales, ov, f: DC.factsSales(S.sales, regionOfName) }; return fcS.f; }
  const rg = ($("#ov-region") || {}).value || "", sel = new Set(S.ovSel || []);
  const pool = S.cus.filter(c => !c.archived && (!rg || (c.region || "Khác") === rg) && (!sel.size || sel.has(c.id)));
  return DC.factsCus(pool.map(c => ({ ...c, region: provOf(c.region || "Khác") || c.region || "Khác" })), c => stat(c)[0]);
}
const salesYears = () => [...new Set(S.sales.map(r => r.year))].sort();
const lastSalesYear = () => { const y = salesYears(); return y.length ? y[y.length - 1] : new Date().getFullYear(); };
/* Bộ lọc áp dụng cho một biểu đồ: bộ lọc báo cáo + lọc chéo (bỏ lọc chéo cùng chiều với chính biểu đồ để biểu đồ không tự thu hẹp) */
function dashFlt(w) {
  const f = dashLayout().filters, c = w.cfg, o = {};
  o.y = c.year !== "auto" ? (c.year === "all" ? "all" : +c.year) : c.src === "sales" ? (f.y === "auto" || f.y == null ? lastSalesYear() : f.y) : "all";
  if (c.src === "sales") { if (f.ln.length) o.ln = f.ln.slice(); if (f.pn.length) o.pn = f.pn.slice(); }
  if (f.rg.length) o.rg = f.rg.slice();
  for (const x of S.dash.xf) {
    if (x.dim === c.dim || !DC.DIMS[x.dim] || !DC.DIMS[x.dim].src.includes(c.src)) continue;
    if (x.dim === "month") o.mo = [+x.key, +x.key]; else if (x.dim === "quarter") o.mo = [3 * x.key - 2, 3 * x.key]; else if (x.dim === "year") o.y = +x.key;
    else { const d = DKEY2[x.dim]; (o[d] = o[d] || []).push(x.key); }
  }
  return o;
}
const measureFmt = m => m === "prog" ? (v => DC.pct(v, 0)) : m === "cust" ? DC.full : DC.short;

/* ----- Thân biểu đồ ----- */
function emptySales() { return `<div class="dempty-card"><p class="muted small" style="margin:0 0 8px">Chưa có dữ liệu “Doanh số bán hàng”. Hãy nhập file tổng hợp bán hàng hằng tháng.</p><button type="button" class="btn" data-page="import">Nhập file tổng hợp</button></div>`; }
function mapBody(agg, w) {
  const V = VNMAP, by = new Map(); let any = false;
  agg.cats.forEach(c => { const p = provOf(c.label) || (V.prov.find(x => x.n === c.label) ? c.label : null); if (p) { by.set(p, (by.get(p) || 0) + c.v); any = true; } });
  if (!any) return DC.emptyMsg("Chưa xác định được khu vực của dữ liệu. Dùng “Gán khu vực” ở thanh bộ lọc.");
  const vals = [...by.values()].filter(v => v > 0).sort((a, b) => a - b), q = p => vals.length ? vals[Math.min(vals.length - 1, Math.floor(p * vals.length))] : 0, cut = [q(.25), q(.5), q(.75)];
  const lvl = v => !v ? 0 : v <= cut[0] ? 1 : v <= cut[1] ? 2 : v <= cut[2] ? 3 : 4, fmt = measureFmt(w.cfg.measure);
  const sel = new Set(S.dash.xf.filter(x => x.dim === "rg").map(x => x.key));
  const paths = V.prov.map(p => { const v = by.get(p.n) || 0; return `<path class="pv dm l${lvl(v)}${sel.has(p.n) ? " sel" : ""}" ${v ? `data-xf="rg:${esc(p.n)}" tabindex="0"` : ""} d="${p.d}"><title>${esc(p.n)}${v ? ": " + esc(fmt(v)) : ": chưa có dữ liệu"}</title></path>`; }).join("");
  const top = [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5), mx = top[0] ? top[0][1] : 1;
  return `<div class="dmap"><svg class="vmap" viewBox="270 30 600 940" role="img" aria-label="Bản đồ Việt Nam tô màu theo ${esc(DC.MEASURES[w.cfg.measure].label.toLowerCase())}">${paths}</svg><div class="dmap-side"><div class="dmap-leg">${[0, 1, 2, 3, 4].map(i => `<i class="lg l${i}"></i>`).join("")}<span>ít → nhiều</span></div><ol class="dtop">${top.map(([n, v]) => `<li data-xf="rg:${esc(n)}" tabindex="0"><span>${esc(n)}</span><b>${esc(fmt(v))}</b><i style="width:${Math.max(4, 100 * v / mx).toFixed(0)}%"></i></li>`).join("")}</ol></div></div>`;
}
function widgetBody(w) {
  const c = w.cfg, src = c.src;
  if (src === "sales" && !S.sales.length) return emptySales();
  const facts = DC.filterFacts(dashFacts(src), dashFlt(w)), fmt = measureFmt(c.measure), top = +c.top || 0;
  const sp = { dim: c.dim, series: ["column", "stacked", "line", "area", "table"].includes(w.type) ? c.series : "", measure: c.measure, top, sort: c.sort, others: !["bar", "treemap"].includes(w.type) };   // xếp hạng/treemap: không gộp “Khác” (sẽ lấn át các nhóm đứng đầu)
  switch (w.type) {
    case "card": {
      let val, sub = "", delta = null;
      const byM = DC.aggregate(facts, { dim: "month", measure: c.measure === "prog" || c.measure === "t26" ? "rev" : c.measure, sort: "natural" }), cs = byM.cats;
      if (c.monthOnly && cs.length) { const l = cs[cs.length - 1]; val = l.v; sub = "Tháng " + l.key; } else val = DC.scalar(facts, c.measure);
      let sub2 = "";
      if (!sub && cs.length && c.measure === "rev") sub = "Lũy kế đến tháng " + cs[cs.length - 1].key;
      if (c.delta === "mom" && cs.length >= 2 && !["prog", "t26"].includes(c.measure)) { const a = cs[cs.length - 1].v, b = cs[cs.length - 2].v; if (b) delta = (a - b) / Math.abs(b); sub2 = "Tháng " + cs[cs.length - 1].key + " so với tháng " + cs[cs.length - 2].key; }
      return DC.card(val, { fmt, sub, sub2, delta });
    }
    case "gauge": {
      if (c.measure === "prog") return DC.gauge(DC.scalar(facts, "prog"), 1, { fmt: v => DC.pct(v, 0) });
      const tg = +c.target > 0 ? +c.target : (src === "cus" ? DC.scalar(facts, "t26") : 0);
      return DC.gauge(DC.scalar(facts, c.measure), tg, { fmt, label: +c.target > 0 ? "Chỉ tiêu do bạn đặt" : src === "cus" ? "Mục tiêu năm 2026 của khách hàng" : "" });
    }
    case "map": return mapBody(DC.aggregate(facts, { dim: "rg", measure: c.measure }), w);
    default: {
      const a = DC.aggregate(facts, sp), o = { dim: c.dim, sdim: c.series, fmt, dimLabel: DC.DIMS[c.dim].label };
      switch (w.type) {
        case "column": return DC.column(a, o); case "stacked": return DC.column(a, { ...o, stacked: true });
        case "bar": return DC.bar(a, o); case "line": return DC.line(a, o); case "area": return DC.line(a, { ...o, area: true });
        case "donut": return DC.donut(a, o); case "pie": return DC.donut(a, { ...o, hole: 0 });
        case "treemap": return DC.treemap(a, o); case "table": return DC.table(a, { ...o, fmt: c.measure === "prog" ? fmt : DC.full });
      }
    }
  }
  return "";
}
function widgetSub(w) { const c = w.cfg, f = dashFlt(w), y = f.y === "all" ? "mọi năm" : f.y; return (c.src === "sales" ? "Doanh số bán hàng" : "Khách hàng & KPI") + " · " + y; }

/* ----- Áp dụng bố cục lên trang ----- */
const ICON = {
  card: '<rect x="4" y="6" width="16" height="12" rx="2"/><path d="M7 12h6M7 15h3"/>', gauge: '<path d="M4 17a8 8 0 0 1 16 0"/><path d="M12 17l4-5"/>',
  column: '<path d="M5 19V11M10 19V6M15 19v-9M20 19V13"/>', stacked: '<path d="M6 19v-4M6 11V8M12 19v-6M12 9V5M18 19v-3M18 12V9"/>', bar: '<path d="M5 6h12M5 12h8M5 18h14"/>',
  line: '<path d="M4 17l5-6 4 3 7-9"/>', area: '<path d="M4 18l5-6 4 3 7-8v11z"/>', donut: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/>', pie: '<circle cx="12" cy="12" r="8"/><path d="M12 12V4M12 12l6 5"/>',
  treemap: '<rect x="4" y="5" width="9" height="14"/><rect x="13" y="5" width="7" height="7"/><rect x="13" y="12" width="7" height="7"/>', table: '<rect x="4" y="5" width="16" height="14" rx="1"/><path d="M4 10h16M10 5v14"/>',
  map: '<path d="M12 3c-3 0-5 2-5 5 0 4 5 11 5 11s5-7 5-11c0-3-2-5-5-5z"/><circle cx="12" cy="8" r="1.8"/>'
};
const ico = t => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[t] || ""}</svg>`;
const BUILT = Object.fromEntries(DC.BUILTINS.map(b => [b.id, b]));
function dashTools(it) {
  const t = it.kind === "b" ? BUILT[it.id].label : (it.title || DC.TYPES[it.type].label);
  return `<div class="dw-tools" role="toolbar" aria-label="Công cụ cho ${esc(t)}"><span class="dw-grip" title="Kéo để di chuyển" aria-hidden="true">⠿</span><span class="dw-name">${esc(clip40(t))}</span>`
    + `<button type="button" data-da="left" title="Chuyển lên trước" aria-label="Chuyển lên trước">◀</button><button type="button" data-da="right" title="Chuyển ra sau" aria-label="Chuyển ra sau">▶</button>`
    + `<button type="button" data-da="narrow" title="Thu hẹp" aria-label="Thu hẹp">−</button><span class="dw-w" title="Độ rộng">${WLAB[it.span] || it.span}</span><button type="button" data-da="wide" title="Mở rộng" aria-label="Mở rộng">+</button>`
    + (it.kind === "c" ? `<button type="button" data-da="cfg" title="Cấu hình" aria-label="Cấu hình">⚙</button><button type="button" data-da="dup" title="Nhân đôi" aria-label="Nhân đôi">⧉</button>` : "")
    + `<button type="button" data-da="rm" class="dw-x" title="${it.kind === "b" ? "Ẩn khỏi Tổng quan" : "Xóa biểu đồ"}" aria-label="${it.kind === "b" ? "Ẩn" : "Xóa"}">✕</button></div>`;
}
const clip40 = s => DC.clip(s, 34);
function dashRender() {
  const g = $("#dash-grid"); if (!g) return;
  const L = dashLayout();
  /* 1) bảo đảm có phần tử cho mọi biểu đồ tùy chỉnh; xóa phần tử của biểu đồ đã bị xóa */
  const ids = new Set(L.items.map(i => i.id));
  [...g.children].forEach(el => { if (el.dataset.custom && !ids.has(el.dataset.w)) el.remove(); });
  for (const it of L.items) {
    let el = g.querySelector(`:scope > [data-w="${CSS.escape(it.id)}"]`);
    if (!el && it.kind === "c") { el = document.createElement("div"); el.className = "dw"; el.dataset.w = it.id; el.dataset.custom = "1"; el.innerHTML = `<article class="card dcard"><div class="card-title-row"><div><h3></h3><div class="muted small dsub"></div></div></div><div class="dbody"></div></article>`; g.appendChild(el); }
  }
  /* 2) thứ tự, độ rộng, ẩn/hiện, công cụ chỉnh sửa */
  g.classList.toggle("editing", S.dash.edit); document.body.classList.toggle("dash-edit", S.dash.edit);
  for (const it of L.items) {
    const el = g.querySelector(`:scope > [data-w="${CSS.escape(it.id)}"]`); if (!el) continue;
    el.style.setProperty("--span", it.span); el.hidden = !!it.hidden; el.draggable = S.dash.edit && !it.hidden; g.appendChild(el);
    const old = el.querySelector(":scope > .dw-tools"); if (old) old.remove();
    if (S.dash.edit && !it.hidden) el.insertAdjacentHTML("afterbegin", dashTools(it));
    if (it.kind === "c" && !it.hidden) {
      el.querySelector("h3").textContent = it.title || DC.TYPES[it.type].label; el.querySelector(".dsub").textContent = widgetSub(it);
      const b = el.querySelector(".dbody"); b.className = "dbody t-" + it.type;
      try { b.innerHTML = widgetBody(it); } catch (e) { b.innerHTML = `<p class="muted small">Không vẽ được biểu đồ này: ${esc(e.message)}</p>`; }
      const mine = new Set(S.dash.xf.filter(x => x.dim === it.cfg.dim).map(x => x.dim + ":" + x.key)); b.classList.toggle("has-sel", mine.size > 0);
      b.querySelectorAll("[data-xf]").forEach(n => { if (mine.has(n.dataset.xf)) n.classList.add("xsel"); n.setAttribute("role", "button"); });
    }
  }
  dashBar(); dashFilters();
}

/* ----- Thanh công cụ và bộ lọc báo cáo ----- */
function dashBar() {
  const el = $("#dash-bar"); if (!el) return; const L = dashLayout(), hid = L.items.filter(i => i.hidden).length;
  el.innerHTML = S.dash.edit
    ? `<div class="dash-bar-in editing"><strong>Đang chỉnh sửa báo cáo</strong><span class="muted small">Kéo thả các ô để sắp xếp, dùng nút trên từng ô để đổi cỡ, cấu hình hoặc xóa.</span><span class="grow"></span><button type="button" class="btn primary" id="dash-add">＋ Thêm biểu đồ</button><button type="button" class="btn" id="dash-presets">Mẫu báo cáo</button><button type="button" class="btn" id="dash-reset">Khôi phục mặc định</button><button type="button" class="btn" id="dash-done">✓ Xong</button></div>`
    : `<div class="dash-bar-in"><span class="muted small">Bảng điều khiển${hid ? ` · ${hid} mục đang ẩn` : ""}</span><span class="grow"></span><button type="button" class="btn" id="dash-edit">✎ Chỉnh sửa báo cáo</button></div>`;
}
const salesLists = () => ({ ln: [...new Set(S.sales.map(r => r.line))].sort((a, b) => a.localeCompare(b, "vi")), pn: [...new Set(S.sales.map(r => r.ptNew || DC.NONE.pn))].sort((a, b) => a.localeCompare(b, "vi")), rg: [...new Set(S.sales.map(r => regionOfName(r.name)))].sort((a, b) => a.localeCompare(b, "vi")) });
function slicer(id, label, all, sel) {
  const n = sel.length, txt = !n ? "Tất cả" : n === 1 ? sel[0] : n + " đã chọn";
  return `<details class="dslicer" data-sl="${id}"${S.dash.open === id ? " open" : ""}><summary><span class="muted small">${label}</span> ${esc(DC.clip(txt, 22))}</summary><div class="dsl-panel">${all.map(v => `<label class="chk"><input type="checkbox" data-slv="${id}" value="${esc(v)}"${sel.includes(v) ? " checked" : ""}> ${esc(DC.clip(v, 34))}</label>`).join("") || '<span class="muted small">Chưa có dữ liệu</span>'}${n ? `<button type="button" class="msel-act" data-slclear="${id}">Bỏ chọn tất cả</button>` : ""}</div></details>`;
}
function dashFilters() {
  const el = $("#dash-filters"); if (!el) return; const L = dashLayout(), f = L.filters, hasS = S.sales.length > 0, xf = S.dash.xf;
  if (!hasS && !xf.length) { el.innerHTML = ""; return; }
  const ys = salesYears(), lists = salesLists(), unk = hasS ? salesUnknownRegion().length : 0;
  el.innerHTML = `<div class="dash-filters-in"><span class="muted small">Bộ lọc báo cáo</span>`
    + (hasS ? `<label class="dslicer-y"><span class="muted small">Năm</span> <select id="dash-year" aria-label="Năm"><option value="auto"${f.y === "auto" ? " selected" : ""}>Mới nhất (${lastSalesYear()})</option>${ys.map(y => `<option value="${y}"${f.y === y ? " selected" : ""}>${y}</option>`).join("")}<option value="all"${f.y === "all" ? " selected" : ""}>Tất cả các năm</option></select></label>${slicer("ln", "Mảng", lists.ln, f.ln)}${slicer("pn", "Nhân viên", lists.pn, f.pn)}${slicer("rg", "Khu vực", lists.rg, f.rg)}` : "")
    + xf.map((x, i) => `<button type="button" class="chip" data-xfx="${i}" title="Bỏ lọc này">${esc(DC.DIMS[x.dim].label)}: ${esc(DC.clip(x.label, 24))} <span aria-hidden="true">✕</span></button>`).join("")
    + ((xf.length || f.ln.length || f.pn.length || f.rg.length) ? `<button type="button" class="msel-act" id="dash-clear">Xóa mọi bộ lọc</button>` : "")
    + (unk ? `<button type="button" class="msel-act" id="dash-region" title="Khách chưa suy ra được khu vực từ tên">Gán khu vực (${unk} khách)</button>` : "")
    + `<span class="muted tiny">Áp dụng cho biểu đồ tùy chỉnh. Bấm vào cột, lát cắt hoặc tỉnh trên biểu đồ để lọc chéo.</span></div>`;
}

/* ----- Thao tác bố cục ----- */
const itemOf = id => dashLayout().items.find(i => i.id === id);
function dashMove(id, dir) {
  const L = dashLayout(), vis = L.items.filter(i => !i.hidden), i = vis.findIndex(x => x.id === id), j = i + dir; if (i < 0 || j < 0 || j >= vis.length) return;
  const a = L.items.indexOf(vis[i]), b = L.items.indexOf(vis[j]); [L.items[a], L.items[b]] = [L.items[b], L.items[a]];
}
function dashAct(act, id) {
  const L = dashLayout(), it = itemOf(id); if (!it) return;
  if (act === "left") dashMove(id, -1); else if (act === "right") dashMove(id, 1);
  else if (act === "narrow" || act === "wide") { const w = DC.WIDTHS, i = w.indexOf(it.span); it.span = w[Math.max(0, Math.min(w.length - 1, i + (act === "wide" ? 1 : -1)))]; }
  else if (act === "rm") { if (it.kind === "b") it.hidden = true; else L.items.splice(L.items.indexOf(it), 1); }
  else if (act === "dup" && it.kind === "c") { const c = { ...it, id: DC.newId(), title: it.title + " (bản sao)", cfg: { ...it.cfg } }; L.items.splice(L.items.indexOf(it) + 1, 0, c); }
  else if (act === "cfg" && it.kind === "c") { dashCfgDlg(it); return; }
  dashSave(); dashRender();
}
function dashDrop(srcId, dstId) {
  const L = dashLayout(), a = itemOf(srcId), b = itemOf(dstId); if (!a || !b || a === b) return;
  L.items.splice(L.items.indexOf(a), 1); L.items.splice(L.items.indexOf(b), 0, a); dashSave(); dashRender();
}
function dashAddWidget(type, src) {
  const L = dashLayout(), w = DC.makeWidget(type, src); L.items.push(w); dashSave(); S.dash.edit = true; dashRender();
  const el = $(`#dash-grid > [data-w="${CSS.escape(w.id)}"]`); if (el) el.scrollIntoView({ block: "center", behavior: "smooth" });
  dashCfgDlg(w);
}
function dashApplyPreset(p, replace) {
  const L = dashLayout(), add = p.items.map(it => DC.makeWidget(it.type, it.src, it));
  if (replace) L.items = [...L.items.filter(i => i.kind === "b").map(i => ({ ...i, hidden: true })), ...add]; else L.items.push(...add);
  dashSave(); dashRender(); notify(`Đã ${replace ? "thay bố cục bằng" : "thêm"} mẫu “${p.label}”`);
}

/* ----- Hộp thoại ----- */
function dashDlg(html, width) { const f = $("#dlg-form"); f.onsubmit = null; f.onclick = null; f.oninput = null; f.onchange = null; f.innerHTML = html; $("#dlg").style.width = width || "min(720px,94vw)"; $("#dlg").showModal(); return f; }
function dashGallery(tab) {
  tab = tab || "chart"; const L = dashLayout(), hid = L.items.filter(i => i.hidden && i.kind === "b"), hasS = S.sales.length > 0;
  const f = dashDlg(`<h3 id="dlg-title" style="margin:0 0 10px">Thêm vào Tổng quan</h3><div class="seg" role="tablist" style="margin-bottom:12px"><button type="button" data-gt="chart" aria-pressed="${tab === "chart"}">Biểu đồ</button><button type="button" data-gt="preset" aria-pressed="${tab === "preset"}">Mẫu báo cáo</button><button type="button" data-gt="builtin" aria-pressed="${tab === "builtin"}">Mục có sẵn đã ẩn (${hid.length})</button></div><div id="gal-body"></div><div class="dlg-actions"><span style="flex:1"></span><button type="button" class="btn" id="gal-x">Đóng</button></div>`, "min(860px,95vw)");
  const body = f.querySelector("#gal-body");
  const render = () => {
    if (tab === "chart") {
      const srcs = Object.entries(DC.SOURCES), cur = f.dataset.src || (hasS ? "sales" : "cus"), cats = [...new Set(Object.values(DC.TYPES).map(t => t.cat))];
      body.innerHTML = `<div class="gal-src" style="margin:0 0 10px"><span class="muted small">Nguồn dữ liệu:</span>${srcs.map(([k, v]) => `<label class="chk"><input type="radio" name="gsrc" value="${k}"${cur === k ? " checked" : ""}> ${esc(v)}</label>`).join("")}</div>${cur === "sales" && !hasS ? '<div class="notice" style="margin-bottom:10px">Chưa có dữ liệu “Doanh số bán hàng”. Bạn vẫn thêm được biểu đồ; chúng sẽ hiển thị khi đã nhập file tổng hợp.</div>' : ""}`
        + cats.map(cat => `<div class="gal-cat"><div class="flabel" style="margin:10px 0 6px">${esc(cat)}</div><div class="gal-grid">${Object.entries(DC.TYPES).filter(([, t]) => t.cat === cat).map(([k, t]) => `<button type="button" class="gal-tile" data-gtype="${k}">${ico(k)}<strong>${esc(t.label)}</strong><span>${esc(t.desc)}</span></button>`).join("")}</div></div>`).join("");
    } else if (tab === "preset") {
      body.innerHTML = `<p class="muted small" style="margin:0 0 10px">Mẫu báo cáo thêm nhiều biểu đồ cùng lúc, giống một trang báo cáo trong Power BI. Sau khi thêm vẫn sửa, xóa, đổi cỡ từng biểu đồ được.</p>` + DC.PRESETS.map(p => `<div class="gal-preset"><div><strong>${esc(p.label)}</strong><div class="muted small">${esc(p.desc)}</div><div class="muted tiny">${p.items.length} biểu đồ · nguồn: ${esc(DC.SOURCES[p.src])}${p.src === "sales" && !hasS ? " · cần nhập file tổng hợp" : ""}</div></div><div class="gal-acts"><button type="button" class="btn primary" data-gp="${p.id}" data-mode="add">Thêm vào cuối</button><button type="button" class="btn" data-gp="${p.id}" data-mode="replace">Thay bố cục</button></div></div>`).join("");
    } else {
      body.innerHTML = hid.length ? hid.map(i => `<div class="gal-preset"><div><strong>${esc(BUILT[i.id].label)}</strong><div class="muted small">Mục có sẵn của Tổng quan</div></div><div class="gal-acts"><button type="button" class="btn primary" data-gb="${i.id}">Thêm lại</button></div></div>`).join("") : '<p class="muted small">Không có mục có sẵn nào đang ẩn.</p>';
    }
    f.querySelectorAll("[data-gt]").forEach(b => b.setAttribute("aria-pressed", b.dataset.gt === tab));
  };
  render();
  f.onclick = e => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.dataset.gt) { tab = t.dataset.gt; render(); }
    else if (t.id === "gal-x") $("#dlg").close();
    else if (t.dataset.gtype) { const src = (f.querySelector("[name=gsrc]:checked") || {}).value || "sales"; $("#dlg").close(); dashAddWidget(t.dataset.gtype, src); }
    else if (t.dataset.gp) { const p = DC.PRESETS.find(x => x.id === t.dataset.gp); const go = () => { $("#dlg").close(); dashApplyPreset(p, t.dataset.mode === "replace"); }; if (t.dataset.mode === "replace") { $("#dlg").close(); askConfirm(`Thay toàn bộ bố cục Tổng quan bằng mẫu “${p.label}”? Các biểu đồ tùy chỉnh hiện tại sẽ bị xóa, các mục có sẵn được ẩn (thêm lại được).`, { ok: "Thay bố cục", title: "Thay bố cục" }).then(ok => { if (ok) dashApplyPreset(p, true); }); } else go(); }
    else if (t.dataset.gb) { const it = itemOf(t.dataset.gb); if (it) { it.hidden = false; dashSave(); dashRender(); } render(); }
  };
  f.onchange = e => { if (e.target.name === "gsrc") { f.dataset.src = e.target.value; render(); } };
}
const OPT = (map, cur, filter) => Object.entries(map).filter(([k, v]) => !filter || filter(k, v)).map(([k, v]) => `<option value="${k}"${String(cur) === String(k) ? " selected" : ""}>${esc(typeof v === "string" ? v : v.label)}</option>`).join("");
function dashCfgDlg(it) {
  const tmp = JSON.parse(JSON.stringify({ title: it.title, type: it.type, span: it.span, cfg: it.cfg }));
  const needSeries = t => ["column", "stacked", "line", "area", "table"].includes(t), isCat = t => !["card", "gauge", "map"].includes(t);
  const f = dashDlg(`<h3 id="dlg-title" style="margin:0 0 8px">Cấu hình biểu đồ</h3><div class="dcfg"><div class="dcfg-form"><div class="fgrid dcfg-grid"></div></div><div class="dcfg-prev"><div class="flabel" style="margin:0 0 6px">Xem trước</div><div class="card dcard" id="dc-prev"><div class="dbody"></div></div></div></div><div class="dlg-actions"><button type="button" class="btn" id="dc-x">Hủy</button><span style="flex:1"></span><button type="submit" class="btn primary">Áp dụng</button></div>`, "min(980px,96vw)");
  const grid = f.querySelector(".dcfg-grid");
  const draw = () => {
    const c = tmp.cfg, t = tmp.type, srcOK = (d) => d.src.includes(c.src);
    grid.innerHTML = `<div class="span2"><label class="flabel" for="dc-title">Tiêu đề</label><input id="dc-title" value="${esc(tmp.title)}" maxlength="80" autocomplete="off"></div>`
      + `<div><label class="flabel" for="dc-type">Loại biểu đồ</label><select id="dc-type">${OPT(DC.TYPES, t)}</select></div><div><label class="flabel" for="dc-src">Nguồn dữ liệu</label><select id="dc-src">${OPT(DC.SOURCES, c.src)}</select></div>`
      + (isCat(t) ? `<div><label class="flabel" for="dc-dim">Phân tích theo</label><select id="dc-dim">${OPT(DC.DIMS, c.dim, (k, d) => srcOK(d))}</select></div>` : t === "map" ? '<div><label class="flabel">Phân tích theo</label><input value="Khu vực (tỉnh/thành)" disabled></div>' : "")
      + (needSeries(t) ? `<div><label class="flabel" for="dc-ser">Chia nhóm theo</label><select id="dc-ser"><option value="">(không chia)</option>${OPT(DC.DIMS, c.series, (k, d) => srcOK(d) && k !== c.dim)}</select></div>` : "")
      + `<div><label class="flabel" for="dc-mea">Đại lượng</label><select id="dc-mea">${OPT(DC.MEASURES, c.measure, (k, m) => m.src.includes(c.src))}</select></div>`
      + `<div><label class="flabel" for="dc-year">Năm</label><select id="dc-year"><option value="auto"${c.year === "auto" ? " selected" : ""}>Theo bộ lọc báo cáo</option><option value="2025"${c.year == 2025 ? " selected" : ""}>2025</option><option value="2026"${c.year == 2026 ? " selected" : ""}>2026</option><option value="all"${c.year === "all" ? " selected" : ""}>Tất cả các năm</option></select></div>`
      + (isCat(t) && !["month", "quarter", "year"].includes(c.dim) ? `<div><label class="flabel" for="dc-top">Số nhóm hiển thị (0 = tất cả)</label><input id="dc-top" type="number" min="0" max="60" value="${+c.top || 0}"></div><div><label class="flabel" for="dc-sort">Sắp xếp</label><select id="dc-sort"><option value=""${!c.sort ? " selected" : ""}>Mặc định (giá trị giảm dần)</option><option value="asc"${c.sort === "asc" ? " selected" : ""}>Giá trị tăng dần</option><option value="label"${c.sort === "label" ? " selected" : ""}>A → Z</option></select></div>` : "")
      + (t === "gauge" && c.measure !== "prog" ? `<div class="span2"><label class="flabel" for="dc-target">Chỉ tiêu để so sánh (đồng; để 0 = dùng mục tiêu có sẵn nếu có)</label><input id="dc-target" type="number" min="0" step="1000000" value="${+c.target || 0}"></div>` : "")
      + (t === "card" ? `<div><label class="flabel" for="dc-delta">So sánh</label><select id="dc-delta"><option value="none"${c.delta !== "mom" ? " selected" : ""}>Không</option><option value="mom"${c.delta === "mom" ? " selected" : ""}>Với tháng trước</option></select></div><div><label class="flabel" for="dc-mo">Giá trị hiển thị</label><select id="dc-mo"><option value=""${!c.monthOnly ? " selected" : ""}>Lũy kế cả kỳ</option><option value="1"${c.monthOnly ? " selected" : ""}>Chỉ tháng gần nhất</option></select></div>` : "")
      + `<div><label class="flabel" for="dc-span">Độ rộng</label><select id="dc-span">${DC.WIDTHS.map(w => `<option value="${w}"${tmp.span === w ? " selected" : ""}>${WLAB[w]}</option>`).join("")}</select></div>`;
    prev();
  };
  const prev = () => { const b = f.querySelector("#dc-prev .dbody"); try { b.className = "dbody t-" + tmp.type; b.innerHTML = widgetBody({ id: it.id, kind: "c", type: tmp.type, cfg: tmp.cfg, title: tmp.title }); } catch (e) { b.innerHTML = `<p class="muted small">${esc(e.message)}</p>`; } };
  const fix = () => { // giữ cấu hình hợp lệ khi đổi nguồn/loại
    const c = tmp.cfg; if (!DC.DIMS[c.dim] || !DC.DIMS[c.dim].src.includes(c.src)) c.dim = DC.defaults(tmp.type, c.src).dim;
    if (c.series && (!DC.DIMS[c.series] || !DC.DIMS[c.series].src.includes(c.src) || c.series === c.dim)) c.series = "";
    if (!DC.MEASURES[c.measure] || !DC.MEASURES[c.measure].src.includes(c.src)) c.measure = "rev";
    if (tmp.type === "map") c.dim = "rg";
  };
  draw();
  const handle = (id, v) => {
    const c = tmp.cfg;
    if (id === "dc-type") { const same = tmp.title === DC.defaultTitle(tmp.type, c); tmp.type = v; if (same) tmp.title = DC.defaultTitle(v, c); }
    else if (id === "dc-src") c.src = v; else if (id === "dc-dim") c.dim = v; else if (id === "dc-ser") c.series = v; else if (id === "dc-mea") c.measure = v;
    else if (id === "dc-year") c.year = v === "auto" || v === "all" ? v : +v; else if (id === "dc-top") c.top = Math.max(0, Math.min(60, +v || 0)); else if (id === "dc-sort") c.sort = v;
    else if (id === "dc-target") c.target = Math.max(0, +v || 0); else if (id === "dc-delta") c.delta = v; else if (id === "dc-mo") c.monthOnly = !!v; else if (id === "dc-span") tmp.span = +v;
    else return false;
    return true;
  };
  f.oninput = e => { const id = e.target.id; if (id === "dc-title") { tmp.title = e.target.value; return; } if (e.target.tagName === "INPUT" && handle(id, e.target.value)) prev(); };
  f.onchange = e => {
    const id = e.target.id; if (!id || id === "dc-title" || !handle(id, e.target.value)) return;
    if (["dc-type", "dc-src", "dc-dim", "dc-mea", "dc-ser"].includes(id)) { fix(); const t0 = tmp.title; draw(); const ti = f.querySelector("#dc-title"); if (ti) ti.value = t0; } else prev();
  };
  f.querySelector("#dc-x").onclick = () => $("#dlg").close();
  f.onsubmit = e => { e.preventDefault(); it.type = tmp.type; it.cfg = tmp.cfg; it.span = tmp.span; it.title = (tmp.title || "").trim() || DC.defaultTitle(it.type, it.cfg); $("#dlg").close(); dashSave(); dashRender(); };
}
/* Khách chưa suy ra được khu vực (từ tên) → cho gán tay, lưu trong S.prefs.regOv */
const salesUnknownRegion = () => { const m = new Map(); S.sales.forEach(r => { if (regionOfName(r.name) === "Khác") m.set(r.name, (m.get(r.name) || 0) + r.m.reduce((t, v) => t + (v || 0), 0)); }); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
function dashRegionDlg() {
  const list = salesUnknownRegion().slice(0, 60);
  const f = dashDlg(`<h3 id="dlg-title" style="margin:0 0 6px">Gán khu vực cho khách hàng</h3><p class="muted small" style="margin:0 0 8px">BG đoán khu vực từ tên khách hàng (ví dụ “Hyundai Thái Bình”). Các khách dưới đây chưa đoán được, sắp theo doanh số. Chọn tỉnh/thành để bản đồ và biểu đồ theo khu vực chính xác hơn. Lưu trong cài đặt, không đổi dữ liệu gốc.</p><datalist id="dr-prov">${VNMAP.prov.map(p => `<option value="${esc(p.n)}">`).join("")}</datalist><div class="table-wrap" style="max-height:380px"><table class="stbl"><thead><tr><th style="text-align:left">Khách hàng</th><th>Doanh số</th><th style="text-align:left">Tỉnh/thành</th></tr></thead><tbody>${list.map(([n, v], i) => `<tr><td style="text-align:left">${esc(n)}</td><td class="num">${esc(DC.short(v))}</td><td style="text-align:left"><input data-rn="${i}" list="dr-prov" placeholder="Chọn tỉnh/thành" autocomplete="off"></td></tr>`).join("")}</tbody></table></div><div class="dlg-actions"><button type="button" class="btn" id="dr-x">Đóng</button><span style="flex:1"></span><button type="submit" class="btn primary">Lưu</button></div>`, "min(720px,95vw)");
  f.querySelector("#dr-x").onclick = () => $("#dlg").close();
  f.onsubmit = e => { e.preventDefault(); const ov = { ...((S.prefs && S.prefs.regOv) || {}) }; let n = 0; f.querySelectorAll("[data-rn]").forEach(inp => { const v = inp.value.trim(), p = VNMAP.prov.find(x => key(x.n) === key(v)); if (v && p) { ov[key(list[+inp.dataset.rn][0])] = p.n; n++; } }); S.prefs.regOv = ov; savePrefsSoon(); $("#dlg").close(); dashRender(); notify(n ? `Đã gán khu vực cho ${n} khách hàng` : "Chưa chọn tỉnh/thành hợp lệ nào"); };
}

/* ----- Sự kiện ----- */
function dashXf(dim, k, label) {
  const i = S.dash.xf.findIndex(x => x.dim === dim && String(x.key) === String(k));
  if (i >= 0) S.dash.xf.splice(i, 1); else S.dash.xf.push({ dim, key: DC.DIMS[dim] && ["month", "quarter", "year"].includes(dim) ? +k : k, label: label || (dim === "month" ? "T" + k : dim === "quarter" ? "Q" + k : String(k)) });
  dashRender();
}
function dashInit() {
  const g = $("#dash-grid"); if (!g || g.dataset.bound) return; g.dataset.bound = "1";
  const root = $("[data-view=overview]");
  root.addEventListener("click", e => {
    const t = e.target;
    if (t.closest("#dash-edit")) { S.dash.edit = true; dashRender(); return; }
    if (t.closest("#dash-done")) { S.dash.edit = false; dashRender(); return; }
    if (t.closest("#dash-add")) { dashGallery("chart"); return; }
    if (t.closest("#dash-presets")) { dashGallery("preset"); return; }
    if (t.closest("#dash-reset")) { askConfirm("Khôi phục Tổng quan về bố cục mặc định? Các biểu đồ tùy chỉnh sẽ bị xóa.", { ok: "Khôi phục", title: "Khôi phục mặc định" }).then(ok => { if (ok) { dashL = DC.defaultLayout(); S.dash.xf = []; dashSave(); dashRender(); notify("Đã khôi phục bố cục mặc định"); } }); return; }
    if (t.closest("#dash-clear")) { dashLayout().filters = { y: "auto", ln: [], pn: [], rg: [] }; S.dash.xf = []; dashSave(); dashRender(); return; }
    if (t.closest("#dash-region")) { dashRegionDlg(); return; }
    const xx = t.closest("[data-xfx]"); if (xx) { S.dash.xf.splice(+xx.dataset.xfx, 1); dashRender(); return; }
    const sc = t.closest("[data-slclear]"); if (sc) { dashLayout().filters[sc.dataset.slclear] = []; S.dash.open = sc.dataset.slclear; dashSave(); dashRender(); return; }
    const da = t.closest("[data-da]"); if (da) { const w = da.closest(".dw"); dashAct(da.dataset.da, w && w.dataset.w); return; }
    const x = t.closest("#dash-grid [data-xf]"); if (x && !S.dash.edit && x.closest(".dw[data-custom]")) { const [d, ...r] = x.dataset.xf.split(":"); dashXf(d, r.join(":")); }
  });
  root.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("#dash-grid [data-xf]") && !S.dash.edit) { e.preventDefault(); const [d, ...r] = e.target.dataset.xf.split(":"); dashXf(d, r.join(":")); } });
  root.addEventListener("change", e => {
    const t = e.target;
    if (t.id === "dash-year") { dashLayout().filters.y = t.value === "auto" || t.value === "all" ? t.value : +t.value; dashSave(); dashRender(); }
    else if (t.dataset && t.dataset.slv) { const id = t.dataset.slv, f = dashLayout().filters, s = new Set(f[id]); t.checked ? s.add(t.value) : s.delete(t.value); f[id] = [...s]; S.dash.open = id; dashSave(); dashRender(); }
  });
  root.addEventListener("toggle", e => { const d = e.target; if (d.classList && d.classList.contains("dslicer")) { if (d.open) S.dash.open = d.dataset.sl; else if (S.dash.open === d.dataset.sl) S.dash.open = ""; } }, true);
  /* kéo thả sắp xếp (chỉ khi đang chỉnh sửa) */
  g.addEventListener("dragstart", e => { const w = e.target.closest && e.target.closest(".dw"); if (!S.dash.edit || !w) { e.preventDefault(); return; } dashDrag = w.dataset.w; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", dashDrag); w.classList.add("dragging"); });
  g.addEventListener("dragend", () => { dashDrag = null; g.querySelectorAll(".dragging,.dropt").forEach(n => n.classList.remove("dragging", "dropt")); });
  g.addEventListener("dragover", e => { if (!S.dash.edit || !dashDrag) return; const w = e.target.closest(".dw"); if (!w || w.dataset.w === dashDrag) return; e.preventDefault(); g.querySelectorAll(".dropt").forEach(n => n.classList.remove("dropt")); w.classList.add("dropt"); });
  g.addEventListener("drop", e => { if (!S.dash.edit || !dashDrag) return; const w = e.target.closest(".dw"); if (!w) return; e.preventDefault(); const s = dashDrag; dashDrag = null; dashDrop(s, w.dataset.w); });
  dashRender();
}
