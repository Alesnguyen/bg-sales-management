/* BG Sales Management — Lõi bảng điều khiển tùy chỉnh (v0.19.0)
   Module thuần (không DOM, không IndexedDB): dựng bảng dữ kiện (facts), gom nhóm theo chiều × đại lượng như Power BI, vẽ biểu đồ SVG/HTML dạng chuỗi,
   mô hình bố cục (thêm/xóa/đổi cỡ biểu đồ) và các mẫu báo cáo. Chạy trong giao diện (build_app.py chèn vào index.html) và bằng Node để kiểm thử.

   Nguồn dữ liệu:
   - sales: “Doanh số bán hàng” (file tổng hợp hằng tháng): chiều Mảng, Nhân viên (PT mới/PT cũ), Khách hàng, Khu vực, Tháng/Quý/Năm.
   - cus:   “Khách hàng & KPI” (file Excel cá nhân): chiều Khu vực, Khách hàng, Tình trạng, Tháng/Quý/Năm; có thêm Mục tiêu năm 2026 theo khách. */
(function (root) {
"use strict";

const key = s => String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/\s+/g, " ").trim();
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const full = v => Math.round(v).toLocaleString("vi-VN");
const dec = (v, n) => v.toLocaleString("vi-VN", { minimumFractionDigits: n, maximumFractionDigits: n });
/* Số rút gọn: 1,5 tỷ · 320 tr · 12.500 */
const short = v => { const a = Math.abs(v), s = v < 0 ? "−" : ""; if (a >= 1e9) return s + dec(a / 1e9, a >= 1e11 ? 0 : 1) + " tỷ"; if (a >= 1e6) return s + dec(a / 1e6, a >= 1e8 ? 0 : 1) + " tr"; return s + full(a); };
const pct = (v, n = 1) => dec(v * 100, n) + "%";
const shortName = s => { s = String(s); const w = s.split(" "); return s.length > 10 && w.length > 2 ? w.slice(-2).join(" ") : s; };
const clip = (s, n) => { s = String(s); return s.length > n ? s.slice(0, n - 1) + "…" : s; };

/* ===== Chiều, đại lượng, nguồn ===== */
const SOURCES = { sales: "Doanh số bán hàng (file tổng hợp)", cus: "Khách hàng & KPI (Excel cá nhân)" };
const DIMS = {
  month: { label: "Tháng", src: ["sales", "cus"] }, quarter: { label: "Quý", src: ["sales", "cus"] }, year: { label: "Năm", src: ["sales", "cus"] },
  line: { label: "Mảng", src: ["sales"] }, pn: { label: "Nhân viên (PT mới)", src: ["sales"] }, po: { label: "Nhân viên (PT cũ)", src: ["sales"] },
  cu: { label: "Khách hàng", src: ["sales", "cus"] }, rg: { label: "Khu vực", src: ["sales", "cus"] }, st: { label: "Tình trạng khách hàng", src: ["cus"] }
};
const MEASURES = {
  rev: { label: "Doanh số", src: ["sales", "cus"] }, cust: { label: "Số khách hàng có doanh số", src: ["sales", "cus"] },
  t26: { label: "Mục tiêu năm 2026", src: ["cus"] }, prog: { label: "% hoàn thành mục tiêu 2026", src: ["cus"] }
};
const NONE = { line: "(chưa rõ mảng)", pn: "(chưa phân công)", po: "(không có PT cũ)", cu: "(không tên)", rg: "Khác", st: "(chưa rõ)" };

/* ===== Bảng dữ kiện =====  k: r = doanh số theo tháng, t = mục tiêu năm (chỉ nguồn cus) */
function factsSales(rows, regionOf) {
  const out = [];
  for (const r of rows || []) {
    const rg = regionOf ? regionOf(r.name) : "Khác";
    for (let i = 0; i < 12; i++) { const v = r.m && r.m[i]; if (v == null) continue; out.push({ k: "r", y: r.year, mo: i + 1, q: Math.floor(i / 3) + 1, ln: r.line || "", pn: r.ptNew || "", po: r.ptOld || "", cu: r.name || "", rg, st: "", v }); }
  }
  return out;
}
function factsCus(cus, statusOf) {
  const out = [];
  for (const c of cus || []) {
    if (c.archived) continue;
    const st = statusOf ? statusOf(c) : "", rg = c.region || "Khác";
    for (let yi = 0; yi < 2; yi++) for (let i = 0; i < 12; i++) { const v = c.m && c.m[i] && c.m[i][yi]; if (v == null) continue; out.push({ k: "r", y: 2025 + yi, mo: i + 1, q: Math.floor(i / 3) + 1, ln: "", pn: "", po: "", cu: c.name, rg, st, v }); }
    if (c.t26 != null) out.push({ k: "t", y: 2026, mo: 0, q: 0, ln: "", pn: "", po: "", cu: c.name, rg, st, v: c.t26 });
  }
  return out;
}

/* ===== Bộ lọc: {y, ln:[], pn:[], po:[], rg:[], cu:[], st:[], mo:[từ,đến]} ===== */
function pass(f, flt) {
  if (!flt) return true;
  if (flt.y != null && flt.y !== "all" && f.y !== flt.y) return false;
  if (flt.mo && f.k === "r" && (f.mo < flt.mo[0] || f.mo > flt.mo[1])) return false;
  for (const d of ["ln", "pn", "po", "rg", "cu", "st"]) if (flt[d] && flt[d].length && !flt[d].includes(f[d] || NONE[d])) return false;
  return true;
}
const filterFacts = (facts, flt) => flt ? facts.filter(f => pass(f, flt)) : facts;
const years = facts => [...new Set(facts.filter(f => f.k === "r").map(f => f.y))].sort((a, b) => a - b);
const lastMonth = (facts, y) => { let m = 0; for (const f of facts) if (f.k === "r" && (y == null || f.y === y) && f.v) m = Math.max(m, f.mo); return m; };

/* ===== Gom nhóm ===== */
const dimKey = (f, d) => d === "mo" || d === "month" ? f.mo : d === "quarter" ? f.q : d === "year" ? f.y : (f[d] || NONE[d] || "");
const dimLabel = (d, k) => d === "month" ? "T" + k : d === "quarter" ? "Q" + k : String(k);
const DKEY = { month: "mo", quarter: "q", year: "y", line: "ln", pn: "pn", po: "po", cu: "cu", rg: "rg", st: "st" };
const NATURAL = new Set(["month", "quarter", "year"]);

/* spec: { dim, series, measure, top, sort: desc|asc|natural, allMonths, others } → { cats:[{key,label,v,share}], series:[{key,label,vals}], total, empty } */
function aggregate(facts, spec) {
  const s = { dim: "month", series: "", measure: "rev", top: 0, sort: "", others: true, ...spec }, ms = s.measure;
  const kindOK = f => ms === "t26" ? f.k === "t" : ms === "prog" ? true : f.k === "r";
  const F = facts.filter(kindOK), dk = DKEY[s.dim] || "cu", sk = s.series ? DKEY[s.series] : null;
  const cell = () => ({ r: 0, t: 0, cu: new Set() });
  const add = (c, f) => { if (f.k === "t") c.t += f.v; else { c.r += f.v; if (f.v) c.cu.add(f.cu); } };
  const val = c => ms === "rev" ? c.r : ms === "cust" ? c.cu.size : ms === "t26" ? c.t : (c.t ? c.r / c.t : 0);
  const cats = new Map(), ser = new Map();
  for (const f of F) {
    const ck = f[dk] != null && f[dk] !== "" ? f[dk] : (NONE[s.dim] || ""), c = cats.get(ck) || cats.set(ck, { key: ck, ...cell(), s: new Map() }).get(ck);
    if (ms === "prog" && f.k === "r" && f.y !== 2026) continue;                                   // % hoàn thành chỉ tính doanh số 2026
    add(c, f);
    if (sk) { const kk = f[sk] != null && f[sk] !== "" ? f[sk] : (NONE[s.series] || ""), sc = c.s.get(kk) || c.s.set(kk, cell()).get(kk); add(sc, f); const t = ser.get(kk) || ser.set(kk, cell()).get(kk); add(t, f); }
  }
  let list = [...cats.values()];
  if (s.dim === "month" && !s.allMonths) { const lm = Math.max(0, ...list.filter(c => c.r).map(c => +c.key)); if (lm) { list = list.filter(c => +c.key <= lm); for (let m = 1; m <= lm; m++) if (!list.some(c => +c.key === m)) list.push({ key: m, ...cell(), s: new Map() }); } }
  const natural = NATURAL.has(s.dim), mode = s.sort || (natural ? "natural" : "desc");
  if (mode === "natural") list.sort((a, b) => (+a.key || 0) - (+b.key || 0)); else if (mode === "asc") list.sort((a, b) => val(a) - val(b)); else if (mode === "label") list.sort((a, b) => String(a.key).localeCompare(String(b.key), "vi")); else list.sort((a, b) => val(b) - val(a) || String(a.key).localeCompare(String(b.key), "vi"));
  let rest = null;
  if (s.top > 0 && list.length > s.top && !natural) {
    const keep = list.slice(0, s.top), others = list.slice(s.top);
    if (s.others && ms !== "prog") { rest = cell(); rest.s = new Map(); others.forEach(c => { rest.r += c.r; rest.t += c.t; c.cu.forEach(x => rest.cu.add(x)); c.s.forEach((v, k) => { const e = rest.s.get(k) || rest.s.set(k, cell()).get(k); e.r += v.r; e.t += v.t; v.cu.forEach(x => e.cu.add(x)); }); }); }
    list = keep;
  }
  const sNat = !!s.series && NATURAL.has(s.series);          // năm/quý/tháng: giữ đủ và theo thứ tự thời gian; nhóm khác: 7 nhóm lớn nhất + “Khác”
  const sl = s.series ? [...ser.entries()].sort((a, b) => sNat ? (+a[0] || 0) - (+b[0] || 0) : val(b[1]) - val(a[1])).map(([k]) => k) : [];
  const keepS = sNat ? sl : sl.slice(0, 7), extra = !sNat && sl.length > 7;
  const out = { cats: [], series: [], total: 0, empty: !list.length };
  const push = (key, label, c) => out.cats.push({ key, label, v: val(c), cell: c });
  list.forEach(c => push(c.key, dimLabel(s.dim, c.key), c));
  if (rest) push("__other", "Khác (" + (cats.size - s.top) + ")", rest);
  out.total = ms === "prog" ? val(list.reduce((a, c) => { a.r += c.r; a.t += c.t; return a; }, { r: 0, t: 0 })) : out.cats.reduce((t, c) => t + c.v, 0);
  out.cats.forEach(c => { c.share = out.total && ms !== "prog" ? c.v / out.total : 0; });
  if (s.series) {
    keepS.forEach(k => out.series.push({ key: k, label: dimLabel(s.series, k), vals: out.cats.map(c => val(c.cell.s.get(k) || cell())) }));
    if (extra) out.series.push({ key: "__other", label: "Khác", vals: out.cats.map(c => { let t = 0; c.cell.s.forEach((v, k) => { if (!keepS.includes(k)) t += val(v); }); return t; }) });
  }
  out.cats.forEach(c => { delete c.cell; });
  return out;
}
/* Giá trị đơn (thẻ chỉ số, đồng hồ) */
const scalar = (facts, measure) => aggregate(facts, { dim: "year", measure, sort: "natural" }).total;

/* ===== Màu và trục ===== */
const PAL = ["var(--dc1)", "var(--dc2)", "var(--dc3)", "var(--dc4)", "var(--dc5)", "var(--dc6)", "var(--dc7)", "var(--dc8)"];
const col = i => PAL[i % PAL.length];
function niceMax(v) { if (!(v > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }
const svg = (w, h, inner, cls) => `<svg class="dch ${cls || ""}" viewBox="0 0 ${w} ${h}" role="img" preserveAspectRatio="xMidYMid meet">${inner}</svg>`;
const xfAttr = (dim, k) => `data-xf="${esc(dim)}:${esc(k)}" tabindex="0"`;
const legend = (items, dim) => `<ul class="dlegend2">${items.map((x, i) => `<li ${dim ? xfAttr(dim, x.key) : ""}><i style="background:${col(i)}"></i><span>${esc(clip(x.label, 26))}</span>${x.extra ? `<em>${esc(x.extra)}</em>` : ""}</li>`).join("")}</ul>`;
const emptyMsg = t => `<p class="muted small dempty">${esc(t || "Không có dữ liệu để hiển thị.")}</p>`;

/* ===== Biểu đồ cột / cột chồng ===== */
function column(a, o) {
  if (a.empty || !a.cats.length) return emptyMsg();
  o = { stacked: false, dim: "month", sdim: "", fmt: short, ...o };
  const W = 560, H = 270, L = 52, R = 10, T = 18, B = 34, hasS = a.series.length > 0, n = a.cats.length;
  const vals = hasS ? a.series.map(s => s.vals) : [a.cats.map(c => c.v)];
  const mx = niceMax(o.stacked && hasS ? Math.max(...a.cats.map((_, i) => vals.reduce((t, v) => t + Math.max(0, v[i]), 0))) : Math.max(...vals.flat(), 0));
  const mn = Math.min(0, ...vals.flat()), rng = (mx - mn) || 1, y = v => T + (H - T - B) * (1 - (v - mn) / rng), pw = (W - L - R) / n, y0 = y(0);
  let g = "";
  for (let t = 0; t <= 4; t++) { const v = mn + rng * t / 4, yy = y(v); g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" class="gr"/><text x="${L - 6}" y="${yy + 3}" text-anchor="end" class="ax">${esc(o.fmt(v))}</text>`; }
  a.cats.forEach((c, i) => {
    const x0 = L + pw * i, bw = Math.min(46, pw * 0.74), gx = x0 + (pw - bw) / 2;
    g += `<text x="${x0 + pw / 2}" y="${H - B + 14}" text-anchor="middle" class="ax">${esc(clip(["month", "quarter", "year"].includes(o.dim) ? c.label : shortName(c.label), n > 8 ? 9 : 14))}<title>${esc(c.label)}</title></text>`;
    if (!hasS) { const v = c.v, yy = y(v), top = Math.min(yy, y0), hh = Math.abs(yy - y0); g += `<rect ${xfAttr(o.dim, c.key)} x="${gx}" y="${top}" width="${bw}" height="${Math.max(hh, v ? 1 : 0)}" rx="3" style="fill:${col(0)}"><title>${esc(c.label)}: ${esc(full(v))}</title></rect>`; if (n <= 12 && v) g += `<text x="${gx + bw / 2}" y="${top - 4}" text-anchor="middle" class="vl">${esc(o.fmt(v))}</text>`; }
    else if (o.stacked) { let acc = 0; a.series.forEach((s, si) => { const v = Math.max(0, s.vals[i]); if (!v) return; const y1 = y(acc), y2 = y(acc + v); acc += v; g += `<rect ${xfAttr(o.sdim, s.key)} x="${gx}" y="${y2}" width="${bw}" height="${Math.max(y1 - y2, .5)}" style="fill:${col(si)}"><title>${esc(c.label)} · ${esc(s.label)}: ${esc(full(s.vals[i]))}</title></rect>`; }); }
    else { const m = a.series.length, sw = Math.min(22, (pw * 0.8) / m); a.series.forEach((s, si) => { const v = s.vals[i], yy = y(v), xx = x0 + (pw - sw * m) / 2 + sw * si; g += `<rect ${xfAttr(o.sdim, s.key)} x="${xx}" y="${Math.min(yy, y0)}" width="${sw - 1}" height="${Math.max(Math.abs(yy - y0), v ? 1 : 0)}" rx="2" style="fill:${col(si)}"><title>${esc(c.label)} · ${esc(s.label)}: ${esc(full(v))}</title></rect>`; }); }
  });
  g += `<line x1="${L}" x2="${W - R}" y1="${y0}" y2="${y0}" class="ax-line"/>`;
  return svg(W, H, g, "col") + (hasS ? legend(a.series.map(s => ({ key: s.key, label: s.label })), o.sdim) : "");
}
/* ===== Thanh ngang (xếp hạng) ===== */
function bar(a, o) {
  if (a.empty || !a.cats.length) return emptyMsg();
  o = { dim: "cu", fmt: short, ...o };
  const n = a.cats.length, rowH = 26, W = 560, L = 150, R = 86, H = Math.max(80, n * rowH + 10), mx = Math.max(...a.cats.map(c => c.v), 1);
  let g = ""; a.cats.forEach((c, i) => { const yy = 5 + i * rowH, w = Math.max(0, (W - L - R) * c.v / mx); g += `<text x="${L - 8}" y="${yy + 16}" text-anchor="end" class="ax lbl">${esc(clip(c.label, 24))}<title>${esc(c.label)}</title></text><rect ${xfAttr(o.dim, c.key)} x="${L}" y="${yy + 3}" width="${w}" height="${rowH - 8}" rx="3" style="fill:${col(0)}"><title>${esc(c.label)}: ${esc(full(c.v))}</title></rect><text x="${L + w + 6}" y="${yy + 16}" class="vl">${esc(o.fmt(c.v))}${c.share ? " · " + esc(pct(c.share, 0)) : ""}</text>`; });
  return svg(W, H, g, "bar");
}
/* ===== Đường / vùng ===== */
function line(a, o) {
  if (a.empty || !a.cats.length) return emptyMsg();
  o = { area: false, dim: "month", sdim: "", fmt: short, ...o };
  const W = 560, H = 270, L = 52, R = 14, T = 18, B = 34, n = a.cats.length, hasS = a.series.length > 0, S = hasS ? a.series : [{ key: "_", label: "", vals: a.cats.map(c => c.v) }];
  const mx = niceMax(Math.max(...S.flatMap(s => s.vals), 0)), mn = Math.min(0, ...S.flatMap(s => s.vals)), rng = (mx - mn) || 1, y = v => T + (H - T - B) * (1 - (v - mn) / rng), x = i => L + (n === 1 ? (W - L - R) / 2 : (W - L - R) * i / (n - 1));
  let g = "";
  for (let t = 0; t <= 4; t++) { const v = mn + rng * t / 4, yy = y(v); g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" class="gr"/><text x="${L - 6}" y="${yy + 3}" text-anchor="end" class="ax">${esc(o.fmt(v))}</text>`; }
  a.cats.forEach((c, i) => { g += `<text x="${x(i)}" y="${H - B + 14}" text-anchor="middle" class="ax">${esc(clip(c.label, n > 10 ? 5 : 9))}</text>`; });
  S.forEach((s, si) => {
    const pts = s.vals.map((v, i) => [x(i), y(v)]), d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
    if (o.area) g += `<path d="${d} L${x(n - 1).toFixed(1)} ${y(0).toFixed(1)} L${x(0).toFixed(1)} ${y(0).toFixed(1)}Z" style="fill:${col(si)};opacity:.22"/>`;
    g += `<path d="${d}" fill="none" style="stroke:${col(si)}" stroke-width="2.4" stroke-linejoin="round"/>`;
    pts.forEach((p, i) => { g += `<circle ${xfAttr(o.dim, a.cats[i].key)} cx="${p[0]}" cy="${p[1]}" r="3.6" style="fill:${col(si)}"><title>${esc(a.cats[i].label)}${hasS ? " · " + esc(s.label) : ""}: ${esc(full(s.vals[i]))}</title></circle>`; });
    if (!hasS && n <= 12) pts.forEach((p, i) => { g += `<text x="${p[0]}" y="${p[1] - 8}" text-anchor="middle" class="vl">${esc(o.fmt(s.vals[i]))}</text>`; });
  });
  return svg(W, H, g, "line") + (hasS ? legend(a.series.map(s => ({ key: s.key, label: s.label })), o.sdim) : "");
}
/* ===== Bánh / vòng ===== */
function donut(a, o) {
  if (a.empty || !a.cats.length || !(a.total > 0)) return emptyMsg();
  o = { hole: .62, dim: "line", fmt: short, ...o };
  const W = 200, H = 200, cx = 100, cy = 100, r = 92, r0 = r * o.hole, tot = a.cats.reduce((t, c) => t + Math.max(0, c.v), 0);
  let ang = -Math.PI / 2, g = "";
  const pt = (rr, th) => [cx + rr * Math.cos(th), cy + rr * Math.sin(th)];
  a.cats.forEach((c, i) => {
    const v = Math.max(0, c.v); if (!v) return; const a2 = ang + 2 * Math.PI * v / tot, big = a2 - ang > Math.PI ? 1 : 0;
    if (v === tot) g += `<circle ${xfAttr(o.dim, c.key)} cx="${cx}" cy="${cy}" r="${(r + r0) / 2}" fill="none" stroke-width="${r - r0}" style="stroke:${col(i)}"><title>${esc(c.label)}: ${esc(full(v))}</title></circle>`;
    else { const p1 = pt(r, ang), p2 = pt(r, a2), p3 = pt(r0, a2), p4 = pt(r0, ang); g += `<path ${xfAttr(o.dim, c.key)} d="M${p1[0].toFixed(2)} ${p1[1].toFixed(2)}A${r} ${r} 0 ${big} 1 ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}L${p3[0].toFixed(2)} ${p3[1].toFixed(2)}A${r0} ${r0} 0 ${big} 0 ${p4[0].toFixed(2)} ${p4[1].toFixed(2)}Z" style="fill:${col(i)}" stroke-width="1.5" class="sl"><title>${esc(c.label)}: ${esc(full(v))} (${esc(pct(v / tot))})</title></path>`; }
    ang = a2;
  });
  if (o.hole > 0) g += `<text x="${cx}" y="${cy - 2}" text-anchor="middle" class="big">${esc(o.fmt(tot))}</text><text x="${cx}" y="${cy + 16}" text-anchor="middle" class="ax">Tổng</text>`;
  return `<div class="dsplit">${svg(W, H, g, "donut")}${legend(a.cats.map(c => ({ key: c.key, label: c.label, extra: pct(c.v / tot, 1) })), o.dim)}</div>`;
}
/* ===== Treemap (squarify) ===== */
function squarify(items, x, y, w, h) {
  const out = [], tot = items.reduce((t, i) => t + i.v, 0); if (!(tot > 0)) return out;
  let arr = items.filter(i => i.v > 0).map(i => ({ ...i, a: i.v / tot * w * h })), cx = x, cy = y, cw = w, ch = h;
  const worst = (row, side) => { const s = row.reduce((t, r) => t + r.a, 0), mxA = Math.max(...row.map(r => r.a)), mnA = Math.min(...row.map(r => r.a)); return Math.max(side * side * mxA / (s * s), s * s / (side * side * mnA)); };
  while (arr.length) {
    const side = Math.min(cw, ch), row = [arr[0]]; let i = 1;
    while (i < arr.length && worst(row.concat(arr[i]), side) <= worst(row, side)) { row.push(arr[i]); i++; }
    const s = row.reduce((t, r) => t + r.a, 0);
    if (cw >= ch) { const rw = s / ch; let yy = cy; row.forEach(r => { const hh = r.a / rw; out.push({ ...r, x: cx, y: yy, w: rw, h: hh }); yy += hh; }); cx += rw; cw -= rw; }
    else { const rh = s / cw; let xx = cx; row.forEach(r => { const ww = r.a / rh; out.push({ ...r, x: xx, y: cy, w: ww, h: rh }); xx += ww; }); cy += rh; ch -= rh; }
    arr = arr.slice(row.length);
  }
  return out;
}
function treemap(a, o) {
  if (a.empty || !a.cats.length || !(a.total > 0)) return emptyMsg();
  o = { dim: "cu", fmt: short, ...o };
  const W = 560, H = 280, rects = squarify(a.cats.map((c, i) => ({ key: c.key, label: c.label, v: Math.max(0, c.v), i })), 0, 0, W, H);
  let g = "";
  rects.forEach(r => { const big = r.w > 70 && r.h > 34; g += `<g ${xfAttr(o.dim, r.key)}><rect x="${r.x.toFixed(1)}" y="${r.y.toFixed(1)}" width="${Math.max(r.w - 2, 0).toFixed(1)}" height="${Math.max(r.h - 2, 0).toFixed(1)}" rx="3" style="fill:${col(r.i)}"><title>${esc(r.label)}: ${esc(full(r.v))} (${esc(pct(r.v / a.total))})</title></rect>${big ? `<text x="${(r.x + 7).toFixed(1)}" y="${(r.y + 17).toFixed(1)}" class="tm">${esc(clip(r.label, Math.max(6, Math.floor(r.w / 7))))}</text><text x="${(r.x + 7).toFixed(1)}" y="${(r.y + 33).toFixed(1)}" class="tm2">${esc(o.fmt(r.v))}</text>` : ""}</g>`; });
  return svg(W, H, g, "tree");
}
/* ===== Đồng hồ đo: value so với target ===== */
function gauge(value, target, o) {
  o = { fmt: short, label: "", ...o };
  if (!(target > 0)) return `<div class="dgauge-wrap"><div class="big dnum">${esc(o.fmt(value))}</div>${emptyMsg("Chưa có chỉ tiêu để so sánh. Hãy nhập “Chỉ tiêu” trong phần cấu hình.")}</div>`;
  const p = Math.max(0, value / target), pp = Math.min(p, 1), W = 240, H = 140, cx = 120, cy = 120, r = 90;
  const pt = t => [cx + r * Math.cos(Math.PI * (1 - t)), cy - r * Math.sin(Math.PI * (1 - t))], a0 = pt(0), a1 = pt(pp), a2 = pt(1);
  const g = `<path d="M${a0[0]} ${a0[1]}A${r} ${r} 0 0 1 ${a2[0]} ${a2[1]}" fill="none" class="gbg" stroke-width="18" stroke-linecap="round"/>` + (pp > 0 ? `<path d="M${a0[0]} ${a0[1]}A${r} ${r} 0 0 1 ${a1[0].toFixed(2)} ${a1[1].toFixed(2)}" fill="none" style="stroke:${p >= 1 ? "var(--success)" : "var(--dc1)"}" stroke-width="18" stroke-linecap="round"/>` : "")
    + `<text x="${cx}" y="${cy - 26}" text-anchor="middle" class="big">${esc(pct(p, 1))}</text><text x="${cx}" y="${cy - 6}" text-anchor="middle" class="ax">${esc(o.fmt(value))} / ${esc(o.fmt(target))}</text><text x="${cx - r}" y="${cy + 16}" text-anchor="middle" class="ax">0</text><text x="${cx + r}" y="${cy + 16}" text-anchor="middle" class="ax">${esc(o.fmt(target))}</text>`;
  return svg(W, H, g, "gauge") + (o.label ? `<p class="small muted" style="text-align:center;margin:0">${esc(o.label)}</p>` : "");
}
/* ===== Bảng ===== */
function table(a, o) {
  if (a.empty || !a.cats.length) return emptyMsg();
  o = { dim: "cu", fmt: full, ...o };
  const hasS = a.series.length > 0, mx = Math.max(...a.cats.map(c => c.v), 1);
  const head = `<tr><th>${esc(o.dimLabel || "")}</th>${hasS ? a.series.map(s => `<th class="num">${esc(clip(s.label, 14))}</th>`).join("") + '<th class="num">Tổng</th>' : '<th class="num">Giá trị</th><th class="num">Tỷ trọng</th>'}</tr>`;
  const body = a.cats.map((c, i) => `<tr ${xfAttr(o.dim, c.key)}><td>${esc(clip(c.label, 40))}</td>${hasS ? a.series.map(s => `<td class="num">${s.vals[i] ? esc(o.fmt(s.vals[i])) : "–"}</td>`).join("") + `<td class="num"><strong>${esc(o.fmt(c.v))}</strong></td>` : `<td class="num"><span class="dbar" style="width:${Math.max(2, 100 * c.v / mx).toFixed(0)}%"></span>${esc(o.fmt(c.v))}</td><td class="num">${c.share ? esc(pct(c.share)) : "–"}</td>`}</tr>`).join("");
  const foot = hasS ? `<tr class="tf"><td>Tổng cộng</td>${a.series.map(s => `<td class="num">${esc(o.fmt(s.vals.reduce((t, v) => t + v, 0)))}</td>`).join("")}<td class="num">${esc(o.fmt(a.total))}</td></tr>` : `<tr class="tf"><td>Tổng cộng</td><td class="num">${esc(o.fmt(a.total))}</td><td class="num">100%</td></tr>`;
  return `<div class="table-wrap dtable"><table class="stbl"><thead>${head}</thead><tbody>${body}</tbody><tfoot>${foot}</tfoot></table></div>`;
}
/* ===== Thẻ chỉ số ===== */
function card(value, o) {
  o = { fmt: short, label: "", sub: "", delta: null, ...o };
  const d = o.delta == null ? "" : `<span class="ddelta ${o.delta >= 0 ? "up" : "down"}">${o.delta >= 0 ? "▲" : "▼"} ${esc(pct(Math.abs(o.delta), 1))}</span>`;
  return `<div class="dcardv"><div class="big dnum">${esc(o.fmt(value))}</div>${o.sub ? `<div class="small muted">${esc(o.sub)}</div>` : ""}${d}${o.sub2 ? `<div class="small muted">${esc(o.sub2)}</div>` : ""}</div>`;
}

/* ===== Loại biểu đồ (thư viện mẫu) ===== */
const TYPES = {
  card:    { label: "Thẻ chỉ số", cat: "Chỉ số", desc: "Một con số lớn, có thể so với tháng trước." },
  gauge:   { label: "Đồng hồ đo", cat: "Chỉ số", desc: "Tiến độ so với chỉ tiêu." },
  column:  { label: "Biểu đồ cột", cat: "So sánh", desc: "So sánh giá trị giữa các nhóm hoặc các tháng." },
  stacked: { label: "Cột chồng", cat: "So sánh", desc: "Cột chồng theo nhóm con (ví dụ mảng trong từng tháng)." },
  bar:     { label: "Thanh ngang xếp hạng", cat: "So sánh", desc: "Top N khách hàng, nhân viên, khu vực…" },
  line:    { label: "Biểu đồ đường", cat: "Xu hướng", desc: "Xu hướng theo tháng/quý, nhiều đường." },
  area:    { label: "Biểu đồ vùng", cat: "Xu hướng", desc: "Đường có tô vùng." },
  donut:   { label: "Biểu đồ vòng", cat: "Tỷ trọng", desc: "Tỷ trọng các nhóm, có tổng ở giữa." },
  pie:     { label: "Biểu đồ tròn", cat: "Tỷ trọng", desc: "Tỷ trọng các nhóm." },
  treemap: { label: "Treemap", cat: "Tỷ trọng", desc: "Diện tích ô theo giá trị, hợp với nhiều nhóm." },
  table:   { label: "Bảng / ma trận", cat: "Bảng", desc: "Bảng số liệu có thể chia cột theo tháng/mảng." },
  map:     { label: "Bản đồ khu vực", cat: "Bản đồ", desc: "Tô màu các tỉnh/thành theo giá trị." }
};
/* Cấu hình mặc định khi thêm một loại biểu đồ */
function defaults(type, src) {
  const sales = src !== "cus", base = { src: src || "sales", dim: "month", series: "", measure: "rev", year: "auto", top: 0, sort: "", target: 0, delta: "none" };
  switch (type) {
    case "card": return { ...base, dim: "year", delta: sales ? "mom" : "none", year: sales ? "auto" : 2026 };
    case "gauge": return { ...base, dim: "year", year: sales ? "auto" : 2026 };
    case "column": return { ...base, dim: "month", series: sales ? "line" : "year", year: sales ? "auto" : "all" };
    case "stacked": return { ...base, dim: sales ? "pn" : "rg", series: sales ? "line" : "year", top: 10, year: sales ? "auto" : "all" };
    case "bar": return { ...base, dim: sales ? "pn" : "cu", top: 10, year: sales ? "auto" : 2026 };
    case "line": return { ...base, dim: "month", series: sales ? "line" : "year", year: sales ? "auto" : "all" };
    case "area": return { ...base, dim: "month", year: sales ? "auto" : "all", series: sales ? "" : "year" };
    case "donut": case "pie": return { ...base, dim: sales ? "line" : "rg", top: 8, year: sales ? "auto" : 2026 };
    case "treemap": return { ...base, dim: "cu", top: 24, year: sales ? "auto" : 2026 };
    case "table": return { ...base, dim: sales ? "line" : "rg", series: "quarter", year: sales ? "auto" : 2026 };
    case "map": return { ...base, dim: "rg", year: sales ? "auto" : 2026 };
  }
  return base;
}
const WIDTHS = [3, 4, 6, 8, 12];
const DEF_SPAN = { card: 3, gauge: 4, column: 6, stacked: 6, bar: 6, line: 6, area: 6, donut: 4, pie: 4, treemap: 6, table: 12, map: 6 };
const TITLE_DIM = { month: "tháng", quarter: "quý", year: "năm", line: "mảng", pn: "nhân viên", po: "nhân viên (PT cũ)", cu: "khách hàng", rg: "khu vực", st: "tình trạng" };
const defaultTitle = (type, cfg) => {
  const m = MEASURES[cfg.measure] ? MEASURES[cfg.measure].label : "Doanh số", d = TITLE_DIM[cfg.dim] || "";
  if (type === "card") return m + (cfg.src === "sales" ? " lũy kế" : "");
  if (type === "gauge") return "Tiến độ " + m.toLowerCase();
  return m + " theo " + d + (cfg.series && TITLE_DIM[cfg.series] ? ", chia theo " + TITLE_DIM[cfg.series] : "");
};

/* ===== Bố cục =====  item: { id, kind: "b" (có sẵn) | "c" (tùy chỉnh), span, hidden, type, title, cfg } */
const BUILTINS = [
  { id: "kpis", label: "Chỉ số tổng quan (KPI)", span: 12 }, { id: "map", label: "Bản đồ khách hàng theo khu vực", span: 12 },
  { id: "region", label: "Tiến độ theo khu vực", span: 6 }, { id: "follow", label: "Việc cần theo dõi", span: 6 },
  { id: "trend", label: "Doanh số theo tháng (2025 so với 2026)", span: 6 }, { id: "top5", label: "Top 5 khách hàng", span: 6 },
  { id: "quarter", label: "Doanh số theo quý", span: 6 }, { id: "qtable", label: "Bảng tổng hợp theo quý", span: 6 }, { id: "note", label: "Ghi chú dữ liệu đã nhập", span: 12 }
];
const defaultLayout = () => ({ v: 1, items: BUILTINS.map(b => ({ id: b.id, kind: "b", span: b.span, hidden: false })), filters: { y: "auto", ln: [], pn: [], rg: [] } });
let uid = 0; const newId = () => "w" + Date.now().toString(36) + (++uid).toString(36) + Math.floor(Math.random() * 1296).toString(36);
function makeWidget(type, src, over) {
  const cfg = { ...defaults(type, src), ...((over && over.cfg) || {}) };
  return { id: newId(), kind: "c", type, span: (over && over.span) || DEF_SPAN[type] || 6, hidden: false, title: (over && over.title) || defaultTitle(type, cfg), cfg };
}
/* Làm sạch bố cục đọc từ dữ liệu lưu: bỏ phần tử lạ, bù các mục có sẵn còn thiếu (ẩn) để có thể thêm lại */
function normalizeLayout(l) {
  const base = defaultLayout();
  if (!l || !Array.isArray(l.items)) return base;
  const seen = new Set(), items = [];
  for (const it of l.items) {
    if (!it || typeof it.id !== "string" || seen.has(it.id)) continue;
    const span = WIDTHS.includes(it.span) ? it.span : 6;
    if (it.kind === "b") { const b = BUILTINS.find(x => x.id === it.id); if (!b) continue; seen.add(it.id); items.push({ id: it.id, kind: "b", span, hidden: !!it.hidden }); }
    else if (it.kind === "c" && TYPES[it.type]) { seen.add(it.id); items.push({ id: it.id, kind: "c", type: it.type, span, hidden: false, title: String(it.title || "").slice(0, 80), cfg: { ...defaults(it.type, it.cfg && it.cfg.src), ...(it.cfg || {}) } }); }
  }
  BUILTINS.forEach(b => { if (!seen.has(b.id)) items.push({ id: b.id, kind: "b", span: b.span, hidden: true }); });
  const f = l.filters || {};
  return { v: 1, items, filters: { y: f.y === "all" || Number.isInteger(f.y) ? f.y : "auto", ln: Array.isArray(f.ln) ? f.ln : [], pn: Array.isArray(f.pn) ? f.pn : [], rg: Array.isArray(f.rg) ? f.rg : [] } };
}

/* ===== Mẫu báo cáo (nhiều biểu đồ cùng lúc) ===== */
const W = (type, src, title, cfg, span) => ({ type, src, title, cfg, span });
const PRESETS = [
  { id: "sales-exec", label: "Điều hành doanh số bán hàng", src: "sales", desc: "Thẻ chỉ số, doanh số theo tháng chia theo mảng, tỷ trọng mảng, xếp hạng nhân viên và khách hàng, bản đồ, bảng mảng theo quý.", items: [
    W("card", "sales", "Doanh số lũy kế", { dim: "year", measure: "rev", delta: "mom" }, 3), W("card", "sales", "Số khách hàng có doanh số", { dim: "year", measure: "cust" }, 3),
    W("card", "sales", "Tháng gần nhất", { dim: "year", measure: "rev", delta: "mom", monthOnly: true }, 3), W("gauge", "sales", "Tiến độ so với chỉ tiêu", { dim: "year", measure: "rev", target: 0 }, 3),
    W("stacked", "sales", "Doanh số theo tháng, chia theo mảng", { dim: "month", series: "line" }, 8), W("donut", "sales", "Tỷ trọng theo mảng", { dim: "line" }, 4),
    W("bar", "sales", "Top 10 nhân viên", { dim: "pn", top: 10 }, 6), W("bar", "sales", "Top 10 khách hàng", { dim: "cu", top: 10 }, 6),
    W("map", "sales", "Doanh số theo khu vực", { dim: "rg" }, 6), W("table", "sales", "Mảng × quý", { dim: "line", series: "quarter" }, 6)] },
  { id: "sales-pt", label: "Doanh số theo nhân viên", src: "sales", desc: "So sánh nhân viên: xếp hạng, cơ cấu mảng, xu hướng theo tháng và bảng chi tiết nhân viên × tháng.", items: [
    W("bar", "sales", "Doanh số theo nhân viên (PT mới)", { dim: "pn", top: 15 }, 6), W("stacked", "sales", "Cơ cấu mảng của từng nhân viên", { dim: "pn", series: "line", top: 10 }, 6),
    W("line", "sales", "Xu hướng theo tháng, top nhân viên", { dim: "month", series: "pn" }, 12), W("table", "sales", "Nhân viên × tháng", { dim: "pn", series: "month", top: 0 }, 12)] },
  { id: "sales-line", label: "Doanh số theo mảng", src: "sales", desc: "Mỗi mảng (Thaco, 3S, Carpla, TST, MMV): tỷ trọng, xu hướng, khách hàng lớn nhất.", items: [
    W("donut", "sales", "Tỷ trọng các mảng", { dim: "line" }, 4), W("column", "sales", "Doanh số từng tháng theo mảng", { dim: "month", series: "line" }, 8),
    W("treemap", "sales", "Khách hàng lớn nhất (treemap)", { dim: "cu", top: 30 }, 12), W("table", "sales", "Mảng × tháng", { dim: "line", series: "month" }, 12)] },
  { id: "sales-region", label: "Doanh số theo khu vực", src: "sales", desc: "Bản đồ và xếp hạng khu vực, khách hàng trong khu vực.", items: [
    W("map", "sales", "Bản đồ doanh số", { dim: "rg" }, 6), W("bar", "sales", "Top khu vực", { dim: "rg", top: 12 }, 6), W("table", "sales", "Khu vực × mảng", { dim: "rg", series: "line", top: 15 }, 12)] },
  { id: "cus-kpi", label: "Khách hàng & KPI (Excel cá nhân)", src: "cus", desc: "Doanh số và mục tiêu từ file Excel cá nhân: đồng hồ tiến độ, so sánh năm, xếp hạng.", items: [
    W("gauge", "cus", "Hoàn thành mục tiêu 2026", { dim: "year", measure: "prog", year: 2026 }, 4), W("column", "cus", "Doanh số từng tháng, 2025 so với 2026", { dim: "month", series: "year", year: "all" }, 8),
    W("bar", "cus", "Top 10 khách hàng", { dim: "cu", top: 10, year: 2026 }, 6), W("donut", "cus", "Tỷ trọng theo khu vực", { dim: "rg", top: 8, year: 2026 }, 6)] }
];
const api = { key, esc, full, short, pct, clip, SOURCES, DIMS, MEASURES, NONE, TYPES, WIDTHS, DEF_SPAN, BUILTINS, PRESETS, PAL, col,
  factsSales, factsCus, pass, filterFacts, years, lastMonth, aggregate, scalar, niceMax, squarify,
  column, bar, line, donut, treemap, gauge, table, card, legend, emptyMsg,
  defaults, defaultTitle, defaultLayout, normalizeLayout, makeWidget, newId };
if (typeof module !== "undefined" && module.exports) module.exports = api; else root.DashCore = api;
})(typeof window !== "undefined" ? window : globalThis);
