/* BG Sales Management — Bộ đọc file “Tổng hợp bán hàng” hằng tháng (v0.19.0)
   Module thuần (không DOM, không IndexedDB): chạy trong giao diện (build_app.py chèn vào index.html) và bằng Node để kiểm thử.

   Cấu trúc file (đã phân tích từ “Tổng hợp bán hàng BG-10_2026”):
   - Mỗi MẢNG bán hàng có một sheet tổng hợp “doanh thu bán hàng”: mỗi dòng là một (khách hàng × người phụ trách), 12 cột Tháng 1…Tháng 12 (lũy kế từ đầu năm),
     cột Tổng; cột “PT mới” = người phụ trách hiện tại, “PT cũ” = người phụ trách trước khi chuyển. Có 1-2 dòng TỔNG (công thức SUBTOTAL ở đầu bảng, số cứng ở cuối bảng).
     Mảng: Thaco (sheet “Thaco”), 3S Trí Việt (“TV 3s”), Carpla, TST (Hyundai), MMV (Mitsubishi).
   - Sheet chi tiết gốc của tháng (THACO TỔNG T10, TV 3s-T10.2026, BH CARPLA…, TST_SL, SL_MMV…) là dữ liệu nguồn của cột tháng hiện tại; sheet tra cứu (DL, DL TV…) và sheet ẩn không nhập.
   - Bộ lọc của Excel được dùng để ẨN các dòng của người ngoài nhóm (“Kinh doanh khác”). Hàm SUBTOTAL bỏ qua dòng bị lọc nên dòng TỔNG chỉ gồm các dòng đang hiện.
     Vì vậy mặc định bỏ qua dòng ẩn để khớp tổng của file; có tùy chọn nhập cả dòng ẩn. */
(function (root) {
"use strict";

const key = s => String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/\s+/g, " ").trim();
const txt = v => v == null ? "" : String(v).replace(/\s+/g, " ").trim();
const num = v => typeof v === "number" && isFinite(v) ? v : (typeof v === "string" && /^-?\d+([.,]\d+)?$/.test(v.trim()) ? Number(v.trim().replace(",", ".")) : null);
const isErr = s => /^#(N\/A|REF!|VALUE!|NAME\?|DIV\/0!|NULL!|NUM!)/i.test(String(s));
const clean = v => { const t = txt(v); return !t || isErr(t) ? "" : t; };
const colL = i => { let s = "", n = i + 1; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };

/* Tên mảng mặc định theo tên sheet (người dùng sửa được) */
const LINE_NAMES = { "thaco": "Thaco", "tv 3s": "3S Trí Việt", "carpla": "Carpla", "tst": "TST (Hyundai)", "mmv": "MMV (Mitsubishi)" };
/* Sheet người dùng đã chọn bỏ qua: tổng theo nhân viên, cấp thực tế, 3S Hóa dầu, các bảng tra cứu DL */
const SKIP_SHEETS = [/^tong ds nv$/, /^thaco cap thuc te/, /^hd 3s/, /^dl( tv| thaco| kh)?$/];
const MAX_SHEET_BYTES = 12 * 1024 * 1024;

const RE_M = /^(?:thang|th|t)\s*0?(\d{1,2})$/;
const RE_CODE = /^(ma(\s*(kh|khach\s*hang|don\s*vi|dai\s*ly))?|kh)$/;
const RE_NAME = /^(ten\s*)?(khach\s*hang|don\s*vi|dai\s*ly)$/;
const RE_NEW = /^(pt\s*moi|kd\s*moi|kinh\s*doanh\s*pt\s*moi|nvkd\s*moi)$/;
const RE_OLD = /^(pt\s*cu|kd\s*cu|kinh\s*doanh\s*pt\s*cu|nvkd\s*cu)$/;
const RE_TOT = /^tong( cong)?$/;
const isTotLabel = s => RE_TOT.test(key(s));

/* Tìm dòng tiêu đề của một sheet tổng hợp: ≥6 cột “Tháng n”, có cột tên khách và cột PT mới */
function findHeader(rows) {
  for (let N = 0; N < Math.min(rows.length, 15); N++) {
    const row = rows[N] || [], months = Array(12).fill(null); let nm = 0;
    row.forEach((v, c) => { if (typeof v !== "string") return; const m = RE_M.exec(key(v)); if (m && +m[1] >= 1 && +m[1] <= 12 && months[+m[1] - 1] == null) { months[+m[1] - 1] = c; nm++; } });
    if (nm < 6) continue;
    const h = { N, months, nameCol: -1, codeCol: -1, ptNew: -1, ptOld: -1, totalCol: -1 };
    row.forEach((v, c) => {
      if (typeof v !== "string") return; const k = key(v);
      if (RE_NEW.test(k)) h.ptNew = c; else if (RE_OLD.test(k)) h.ptOld = c;
      else if (RE_CODE.test(k)) { if (h.codeCol < 0) h.codeCol = c; }
      else if (RE_NAME.test(k)) { if (h.nameCol < 0) h.nameCol = c; }
      else if (RE_TOT.test(k) && h.totalCol < 0 && c > Math.max(...months.filter(x => x != null))) h.totalCol = c;
    });
    if (h.nameCol < 0 && h.codeCol >= 0) { h.nameCol = h.codeCol; }
    if (h.nameCol >= 0 && h.ptNew >= 0) return h;
  }
  return null;
}

/* Phân loại sheet: summary (bảng tổng hợp theo tháng) | skip (người dùng bỏ qua) | hidden | huge | raw (chi tiết gốc) */
function classifySheet(sh) {
  const k = key(sh.name);
  if (sh.skipped === "huge") return { role: "skip", reason: "Sheet quá lớn (" + Math.round((sh.size || 0) / 1048576) + " MB), không đọc để tránh treo máy" };
  if (SKIP_SHEETS.some(r => r.test(k))) return { role: "skip", reason: "Sheet bạn đã chọn bỏ qua" };
  if (sh.state && sh.state !== "visible") return { role: "skip", reason: "Sheet đang ẩn (bảng làm việc nội bộ)" };
  if (sh.skipped) return { role: "skip", reason: sh.skipped };
  const h = findHeader(sh.rows || []);
  if (!h) return { role: "raw", reason: "Không phải bảng tổng hợp theo tháng (dữ liệu chi tiết gốc hoặc bảng khác)" };
  return { role: "summary", header: h };
}

/* Đọc các dòng của một sheet tổng hợp. Trả về {rows, totals (các dòng TỔNG), hiddenN, notes} */
function parseSummary(sh, h) {
  const R = sh.rows, hid = new Set(sh.hidden || []), out = [], totals = [], notes = { noName: 0, noPT: 0, textInMonths: 0 };
  const lead = Math.min(...[h.nameCol, h.codeCol, h.ptOld, h.ptNew].filter(x => x >= 0), h.months.find(x => x != null));
  for (let r = h.N + 1; r < R.length; r++) {
    const row = R[r]; if (!row) continue;
    const ms = h.months.map(c => c == null ? null : num(row[c]));
    const labels = []; for (let c = 0; c < Math.max(...h.months.filter(x => x != null)); c++) { if (h.months.includes(c)) continue; const t = row[c]; if (typeof t === "string" && txt(t)) labels.push(txt(t)); }
    if (labels.some(isTotLabel) && !clean(row[h.nameCol]).length || isTotLabel(row[h.nameCol] || "") || isTotLabel(row[h.codeCol] || "")) { totals.push({ r: r + 1, m: ms.map(v => v || 0), hidden: hid.has(r) }); continue; }
    const name = clean(row[h.nameCol]) || (h.codeCol >= 0 ? clean(row[h.codeCol]) : "");
    const code = h.codeCol >= 0 && h.codeCol !== h.nameCol ? clean(row[h.codeCol]) : "";
    if (!name && ms.every(v => !v)) continue;              // dòng mẫu trống
    if (!name) notes.noName++;
    const ptNew = clean(row[h.ptNew]), ptOld = h.ptOld >= 0 ? clean(row[h.ptOld]) : "";
    if (!ptNew) notes.noPT++;
    out.push({ r: r + 1, name: name || (code ? code : "(không tên, dòng " + (r + 1) + ")"), code, ptNew, ptOld, m: ms, hidden: hid.has(r) });
  }
  return { rows: out, totals, notes };
}

/* Tháng/năm của báo cáo từ tên file: “…BG-10_2026…” → {month:10, year:2026} */
function periodFromFile(fileName) {
  const m = /(?:^|[^\d])(\d{1,2})\s*[_.\-\/ ]\s*(20\d\d)(?!\d)/.exec(String(fileName || ""));
  if (m && +m[1] >= 1 && +m[1] <= 12) return { month: +m[1], year: +m[2] };
  const y = /(20\d\d)/.exec(String(fileName || ""));
  return { month: null, year: y ? +y[1] : null };
}

function defaultLine(name) { return LINE_NAMES[key(name)] || name; }

/* Phân tích toàn bộ workbook (book.sheets: [{name, state, size, skipped, rows, hidden:[chỉ số dòng 0-based], merges}]) */
function analyze(book, fileName) {
  const sheets = book.sheets.map((sh, i) => {
    const c = classifySheet(sh), o = { index: i, name: sh.name, role: c.role, reason: c.reason || "", size: sh.size || 0 };
    if (c.role === "summary") { o.header = c.header; o.line = defaultLine(sh.name); o.parsed = parseSummary(sh, c.header); }
    return o;
  });
  const summ = sheets.filter(s => s.role === "summary");
  if (!summ.length) return { ok: false, reason: "Không tìm thấy bảng tổng hợp theo tháng (sheet có cột “Khách hàng”, “PT mới” và Tháng 1…Tháng 12)." };
  const p = periodFromFile(fileName), warnings = [];
  const last = (() => { let mo = 0; summ.forEach(s => s.parsed.rows.forEach(r => r.m.forEach((v, j) => { if (v) mo = Math.max(mo, j + 1); }))); return mo; })();
  const month = p.month || last || null;
  if (p.month && last && last > p.month) warnings.push("Tên file ghi tháng " + p.month + " nhưng có số liệu tới tháng " + last + ".");
  return { ok: true, fileName: fileName || "", year: p.year || new Date().getFullYear(), month, lastDataMonth: last, sheets, warnings };
}

/* Dựng các dòng doanh số theo lựa chọn: opts = { year, includeHidden, include:{tênSheet:bool}, labels:{tênSheet:tênMảng} } */
function build(an, opts) {
  const o = { year: an.year, includeHidden: false, include: {}, labels: {}, ...(opts || {}) }, rows = [], per = [];
  for (const s of an.sheets.filter(x => x.role === "summary")) {
    const on = o.include[s.name] !== false, line = clean(o.labels[s.name]) || s.line;
    const all = s.parsed.rows, vis = all.filter(r => !r.hidden), hidn = all.filter(r => r.hidden);
    const use = o.includeHidden ? all : vis;
    const sums = Array.from({ length: 12 }, (_, j) => use.reduce((t, r) => t + (r.m[j] || 0), 0));
    const sumsVis = Array.from({ length: 12 }, (_, j) => vis.reduce((t, r) => t + (r.m[j] || 0), 0));
    const hidAmt = hidn.reduce((t, r) => t + r.m.reduce((a, v) => a + (v || 0), 0), 0);
    const checks = s.parsed.totals.map(t => { const diffs = t.m.map((v, j) => Math.round((v - sums[j]) * 100) / 100).map((d, j) => Math.abs(d) >= 1 ? { month: j + 1, diff: d } : null).filter(Boolean); return { row: t.r, ok: !diffs.length, diffs, file: t.m.reduce((a, v) => a + v, 0) }; });
    per.push({ name: s.name, line, on, n: use.length, hiddenN: hidn.filter(r => r.m.some(v => v)).length, hiddenAmt: Math.round(hidAmt), hiddenTemplate: hidn.filter(r => !r.m.some(v => v)).length, sums, ytd: sums.reduce((a, v) => a + v, 0), ytdVisible: sumsVis.reduce((a, v) => a + v, 0), checks, notes: s.parsed.notes });
    if (!on) continue;
    use.forEach((r, i) => rows.push({ id: o.year + "|" + line + "|" + (i + 1), year: o.year, line, code: r.code, name: r.name, ptNew: r.ptNew, ptOld: r.ptOld, m: r.m.map(v => v == null ? null : Math.round(v * 100) / 100), hid: !!r.hidden, sheet: s.name, row: r.r }));
  }
  return { rows, per };
}

/* So sánh với dữ liệu đã có (cùng năm, cùng mảng): tổng cũ/mới theo mảng và các tháng thay đổi */
function diff(existing, built, year) {
  const lines = [...new Set(built.rows.map(r => r.line))], out = [];
  for (const line of lines) {
    const mk = a => Array.from({ length: 12 }, (_, j) => a.reduce((t, r) => t + (r.m[j] || 0), 0));
    const oldM = mk(existing.filter(r => r.year === year && r.line === line)), newM = mk(built.rows.filter(r => r.line === line));
    const had = existing.some(r => r.year === year && r.line === line);
    out.push({ line, had, oldTotal: oldM.reduce((a, v) => a + v, 0), newTotal: newM.reduce((a, v) => a + v, 0), changedMonths: newM.map((v, j) => Math.abs(v - oldM[j]) >= 1 ? { month: j + 1, from: oldM[j], to: v } : null).filter(Boolean) });
  }
  return out;
}

const api = { key, clean, colL, findHeader, classifySheet, parseSummary, periodFromFile, defaultLine, analyze, build, diff, LINE_NAMES, SKIP_SHEETS, MAX_SHEET_BYTES };
if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SalesImport = api;
})(typeof window !== "undefined" ? window : globalThis);
