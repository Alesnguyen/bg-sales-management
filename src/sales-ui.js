/* ===== v0.19.0: Nhập file “Tổng hợp bán hàng” hằng tháng (khách hàng × người phụ trách × tháng, theo mảng) =====
   Được build_app.py chèn vào app.js. Logic đọc/kiểm tra nằm ở sales-import.js (có kiểm thử riêng). Mỗi lần nhập là bản LŨY KẾ từ đầu năm nên dữ liệu
   của năm đó và các mảng đã chọn được THAY THẾ hoàn toàn (nhập lại hằng tháng không bị cộng trùng). Dữ liệu lưu ở kho IndexedDB “sales”. */
const SI = window.SalesImport;
const slMoney = v => fmt(Math.round(v));
const MON = ["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8", "T9", "T10", "T11", "T12"];

async function salesFlow(f, book, sa) {
  const b = $("#imp-body");
  const st = { f, book, sa, opts: { year: sa.year, includeHidden: false, include: {}, labels: {} } };
  b.innerHTML = '<div id="imp-conv"></div><div id="imp-pair"></div><div id="imp-prev"></div>';
  salesPanel(st); salesPreview(st);
}
function salesPanel(st) {
  const sa = st.sa, o = st.opts, sum = sa.sheets.filter(s => s.role === "summary"), oth = sa.sheets.filter(s => s.role !== "summary");
  const yrs = [...new Set([sa.year - 1, sa.year, sa.year + 1])];
  $("#imp-conv").innerHTML = `<div class="notice"><strong>Đây là file “Tổng hợp bán hàng” theo tháng.</strong> BG tìm thấy <strong>${sum.length} bảng tổng hợp</strong> (khách hàng × người phụ trách × Tháng 1…12) và chỉ đọc các sheet đó; các sheet chi tiết gốc, bảng tra cứu, sheet ẩn và sheet bạn đã chọn bỏ qua không được nhập.${sa.month ? ` Kỳ báo cáo: <strong>tháng ${sa.month}/${sa.year}</strong>.` : ""} Chưa có gì được ghi.</div>${sa.warnings.map(w => `<div class="notice" style="border-left-color:var(--danger);margin-top:8px">${esc(w)}</div>`).join("")}
  <div class="card" style="margin-top:12px;padding:16px"><div class="table-wrap"><table><thead><tr><th>Nhập</th><th>Sheet</th><th>Tên mảng</th><th>Cột nhận diện</th></tr></thead><tbody>${sum.map(s => { const h = s.header, cl = k => k < 0 ? "—" : SI.colL(k); return `<tr><td><input type="checkbox" data-sl-on="${esc(s.name)}" checked aria-label="Nhập sheet ${esc(s.name)}"></td><td>${esc(s.name)}</td><td><input data-sl-lab="${esc(s.name)}" value="${esc(s.line)}" autocomplete="off" aria-label="Tên mảng của sheet ${esc(s.name)}"></td><td class="small muted">Tên ${cl(h.nameCol)} · Mã ${cl(h.codeCol)} · PT cũ ${cl(h.ptOld)} · PT mới ${cl(h.ptNew)} · Tháng 1–12 ${cl(h.months[0])}…${cl(h.months[11])} · tiêu đề dòng ${h.N + 1}</td></tr>`; }).join("")}</tbody></table></div>
  <div class="fgrid" style="margin-top:12px"><div><label class="flabel" for="sl-year">Năm của dữ liệu</label><select id="sl-year">${yrs.map(y => `<option value="${y}"${y === o.year ? " selected" : ""}>${y}</option>`).join("")}</select></div></div>
  <div class="toolbar" style="margin:10px 0 0"><label class="chk"><input type="checkbox" id="sl-hid"${o.includeHidden ? " checked" : ""}> Nhập cả các dòng đang bị ẩn bởi bộ lọc Excel (thường là nhân viên ngoài nhóm, “Kinh doanh khác”)</label></div>
  <div class="small muted" style="margin-top:6px">Mặc định BG theo đúng bộ lọc trong file nên tổng khớp với dòng TỔNG. Mỗi lần nhập là số lũy kế từ đầu năm, nên dữ liệu năm này của các mảng đã chọn sẽ được <strong>thay thế</strong> (không cộng dồn).</div>
  ${oth.length ? `<details class="how" style="margin-top:10px"><summary>${oth.length} sheet không nhập</summary><div class="small" style="margin-top:6px">${oth.map(s => `<div>• <strong>${esc(s.name)}</strong>: ${esc(s.reason)}</div>`).join("")}</div></details>` : ""}</div>`;
  const P = $("#imp-conv");
  P.onchange = e => {
    const t = e.target;
    if (t.dataset.slOn) o.include[t.dataset.slOn] = t.checked; else if (t.dataset.slLab) o.labels[t.dataset.slLab] = t.value.trim();
    else if (t.id === "sl-year") o.year = +t.value; else if (t.id === "sl-hid") o.includeHidden = t.checked; else return;
    salesPreview(st);
  };
}
function salesPreview(st) {
  const b = SI.build(st.sa, st.opts), el = $("#imp-prev"), o = st.opts, rows = b.rows;
  st.built = b; st.res = b;
  const diff = SI.diff(S.sales, b, o.year), dm = new Map(diff.map(d => [d.line, d]));
  const tot = b.per.filter(p => p.on).reduce((t, p) => t + p.ytd, 0), lm = Math.max(0, ...b.per.filter(p => p.on).flatMap(p => p.sums.map((v, j) => v ? j + 1 : 0)));
  steps(3); $("#imp-tag").textContent = rows.length ? "Chờ xác nhận" : "Chưa có dòng nào";
  const chk = p => { if (!p.checks.length) return '<span class="muted small">file không có dòng TỔNG</span>'; return p.checks.map(c => c.ok ? `<span style="color:var(--success)" title="Dòng TỔNG ở dòng ${c.row} của file">✓ khớp dòng ${c.row}</span>` : `<span style="color:var(--danger)" title="${esc(c.diffs.slice(0, 6).map(d => "T" + d.month + ": file hơn " + fmt(d.diff)).join("; "))}">⚠ lệch dòng ${c.row} (${c.diffs.length} tháng)</span>`).join("<br>"); };
  const pt = new Map(); rows.forEach(r => { const k = r.ptNew || "(chưa phân công)"; pt.set(k, (pt.get(k) || 0) + r.m.reduce((t, v) => t + (v || 0), 0)); });
  const ptL = [...pt.entries()].sort((a, c) => c[1] - a[1]);
  const top = rows.map(r => ({ ...r, t: r.m.reduce((s, v) => s + (v || 0), 0) })).sort((a, c) => c.t - a.t).slice(0, 15);
  const noName = b.per.reduce((t, p) => t + (p.on ? p.notes.noName : 0), 0), noPT = b.per.reduce((t, p) => t + (p.on ? p.notes.noPT : 0), 0);
  el.innerHTML = `<div class="notice">${rows.length ? `<strong>${rows.length}</strong> dòng (khách × người phụ trách) từ <strong>${b.per.filter(p => p.on).length}</strong> mảng · doanh số lũy kế năm ${o.year}${lm ? ` đến tháng ${lm}` : ""}: <strong>${slMoney(tot)}</strong> đ.` : "Chưa chọn sheet nào có dữ liệu."}</div>
  <div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>Mảng</th><th>Số dòng</th><th>Doanh số lũy kế (đ)</th><th>Đối chiếu dòng TỔNG của file</th><th>Dòng ẩn bởi bộ lọc</th><th>So với dữ liệu đã nhập</th></tr></thead><tbody>${b.per.map(p => { const d = dm.get(p.line); return `<tr${p.on ? "" : ' style="opacity:.5"'}><td>${esc(p.line)}${p.on ? "" : " (không nhập)"}</td><td class="num">${p.n}</td><td class="num">${slMoney(p.ytd)}</td><td>${chk(p)}</td><td class="small">${p.hiddenN ? `${p.hiddenN} dòng · ${slMoney(p.hiddenAmt)} đ ${o.includeHidden ? "(đã gồm)" : "(bỏ qua)"}` : "—"}</td><td class="small">${!p.on || !d ? "—" : !d.had ? "Mới" : d.changedMonths.length ? `<span style="color:var(--warning)">${d.changedMonths.length} tháng thay đổi (${d.newTotal >= d.oldTotal ? "+" : "−"}${slMoney(Math.abs(d.newTotal - d.oldTotal))} đ)</span>` : "Không đổi"}</td></tr>`; }).join("")}</tbody></table></div>
  ${b.per.some(p => p.on && d2(dm, p) && d2(dm, p).had && d2(dm, p).changedMonths.some(c => c.month < lm)) ? `<div class="notice" style="margin-top:8px"><strong>Có số liệu của các tháng cũ bị thay đổi so với lần nhập trước</strong> (ví dụ chỉnh lại doanh số tháng trước). Rê chuột vào từng mảng ở bảng trên hoặc xem chi tiết bên dưới.</div><details class="how" style="margin-top:8px"><summary>Chi tiết các tháng thay đổi</summary><div class="small" style="margin-top:6px">${diff.filter(d => d.had).flatMap(d => d.changedMonths.map(c => `${esc(d.line)} · tháng ${c.month}: ${slMoney(c.from)} → ${slMoney(c.to)} đ`)).slice(0, 60).join("<br>")}</div></details>` : ""}
  ${b.per.some(p => p.on && p.checks.some(c => !c.ok)) ? `<div class="notice" style="margin-top:8px;border-left-color:var(--warning)"><strong>Dòng TỔNG của file không khớp tổng các dòng ở một số sheet.</strong> Thường do dòng TỔNG ở cuối bảng là số cứng cũ chưa cập nhật, hoặc do bạn chọn nhập cả dòng ẩn. Dòng TỔNG ở đầu bảng (công thức SUBTOTAL) mới là số chuẩn; nếu cột “Đối chiếu” có ✓ ở dòng đầu bảng thì dữ liệu nhập vào đã đúng.</div>` : ""}
  ${noName || noPT ? `<div class="notice" style="margin-top:8px">${noName ? `<strong>${noName} dòng không có tên khách hàng</strong> (mã khách chưa có trong bảng tra của file): BG dùng mã khách hàng để thay tên. ` : ""}${noPT ? `<strong>${noPT} dòng chưa có người phụ trách (PT mới)</strong>: hiển thị là “(chưa phân công)”.` : ""}</div>` : ""}
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;margin-top:12px"><div><div class="flabel" style="margin:0 0 6px">Doanh số theo người phụ trách (PT mới), ${ptL.length} người</div><div class="table-wrap" style="max-height:260px"><table><tbody>${ptL.map(([n, v]) => `<tr><td>${esc(n)}</td><td class="num">${slMoney(v)}</td></tr>`).join("")}</tbody></table></div></div>
  <div><div class="flabel" style="margin:0 0 6px">15 dòng lớn nhất</div><div class="table-wrap" style="max-height:260px"><table><tbody>${top.map(r => `<tr><td>${esc(DC.clip(r.name, 34))}<div class="small muted">${esc(r.line)} · ${esc(r.ptNew || "—")}</div></td><td class="num">${slMoney(r.t)}</td></tr>`).join("")}</tbody></table></div></div></div>
  <div class="notice" style="margin-top:12px">Dữ liệu năm ${o.year} của ${b.per.filter(p => p.on).map(p => "“" + esc(p.line) + "”").join(", ") || "các mảng đã chọn"} sẽ được thay bằng ${rows.length} dòng trên. Các mảng và năm khác giữ nguyên. Có thể hoàn tác ngay sau khi nhập.</div>
  <div class="toolbar" style="margin-top:12px"><button class="btn primary" id="sl-go"${rows.length ? "" : " disabled"}>Xác nhận nhập ${rows.length} dòng</button><button class="btn" id="sl-no">Hủy</button></div>`;
  $("#sl-no").onclick = () => { $("#excel-file").value = ""; pick(null); $("#imp-tag").textContent = "Sẵn sàng"; };
  $("#sl-go").onclick = e => { e.target.disabled = true; salesApply(st); };
}
const d2 = (dm, p) => dm.get(p.line);
async function salesApply(st) {
  const b = st.built, o = st.opts, lines = [...new Set(b.rows.map(r => r.line))], year = o.year;
  const old = S.sales.filter(r => r.year === year && lines.includes(r.line)), prevMeta = JSON.parse(JSON.stringify(S.salesMeta || { id: "salesMeta", history: [] }));
  const per = {}; b.per.filter(p => p.on).forEach(p => { per[p.line] = { rows: p.n, total: Math.round(p.ytd) }; });
  const lastM = Math.max(0, ...b.per.filter(p => p.on).flatMap(p => p.sums.map((v, j) => v ? j + 1 : 0)));
  const entry = { at: Date.now(), file: st.f.name, year, month: st.sa.month || lastM || null, total: Math.round(Object.values(per).reduce((t, x) => t + x.total, 0)), hidden: o.includeHidden, lines: per };
  const meta = { id: "salesMeta", history: [entry, ...(prevMeta.history || [])].slice(0, 24) };
  try {
    await run(["sales", "m"], "readwrite", (sl, m) => { old.forEach(r => sl.delete(r.id)); b.rows.forEach(r => sl.put(r)); m.put(meta); });
    await load(); steps(5); $("#imp-tag").textContent = "Đã nhập"; $("#excel-file").value = "";
    $("#imp-body").innerHTML = `<div class="notice" style="border-left-color:var(--success)"><strong>Đã nhập doanh số bán hàng.</strong> ${b.rows.length} dòng, ${lines.length} mảng, năm ${year}${entry.month ? `, đến tháng ${entry.month}` : ""}; tổng ${slMoney(entry.total)} đ. Lần sau chỉ cần chọn file tháng mới, BG tự thay số liệu lũy kế.<div class="toolbar" style="margin-top:10px"><button class="btn primary" id="sl-rep">Thêm báo cáo doanh số vào Tổng quan</button><button class="btn" data-page="overview">Mở Tổng quan</button></div></div>`;
    $("#sl-rep").onclick = () => { go("overview"); dashApplyPreset(DC.PRESETS[0], false); };
    render(); salesInfo();
    notify("Nhập doanh số bán hàng thành công", async () => { await run(["sales", "m"], "readwrite", (sl, m) => { b.rows.forEach(r => sl.delete(r.id)); old.forEach(r => sl.put(r)); m.put(prevMeta); }); });
  } catch (er) { notify("Nhập thất bại, dữ liệu không bị thay đổi: " + vi(er.message)); const g = $("#sl-go"); if (g) g.disabled = false; }
}
/* Thẻ thông tin dữ liệu doanh số đã nhập (trang Nhập dữ liệu) */
function salesInfo() {
  const el = $("#sales-info"); if (!el) return;
  if (!S.sales.length) { el.innerHTML = `<p class="small muted" style="margin:10px 0 0">Có file “Tổng hợp bán hàng” hằng tháng (Thaco, 3S, Carpla, TST, MMV…)? Chọn file ở trên, BG tự nhận ra và nhập doanh số theo khách hàng, người phụ trách, mảng.</p>`; return; }
  const m = S.salesMeta && S.salesMeta.history && S.salesMeta.history[0], by = new Map();
  S.sales.forEach(r => { const k = r.year + "|" + r.line, e = by.get(k) || by.set(k, { year: r.year, line: r.line, n: 0, t: 0 }).get(k); e.n++; e.t += r.m.reduce((s, v) => s + (v || 0), 0); });
  el.innerHTML = `<div class="notice" style="margin-top:12px"><strong>Doanh số bán hàng đã nhập:</strong> ${S.sales.length} dòng${m ? `. Lần nhập gần nhất: ${esc(m.file)} (${m.month ? "đến tháng " + m.month + "/" : "năm "}${m.year}) lúc ${esc(new Date(m.at).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }))}` : ""}.<details class="how" style="margin-top:8px"><summary>Chi tiết theo năm và mảng</summary><div class="table-wrap" style="margin-top:6px"><table class="stbl"><thead><tr><th style="text-align:left">Năm</th><th style="text-align:left">Mảng</th><th>Số dòng</th><th>Doanh số (đ)</th></tr></thead><tbody>${[...by.values()].sort((a, c) => c.year - a.year || a.line.localeCompare(c.line, "vi")).map(e => `<tr><td style="text-align:left">${e.year}</td><td style="text-align:left">${esc(e.line)}</td><td class="num">${e.n}</td><td class="num">${slMoney(e.t)}</td></tr>`).join("")}</tbody></table></div></details><div class="toolbar" style="margin-top:8px"><button type="button" class="btn" id="sl-clear" style="color:var(--danger)">Xóa dữ liệu doanh số bán hàng</button></div></div>`;
  $("#sl-clear").onclick = async () => { if (!await askConfirm("Xóa toàn bộ dữ liệu “Doanh số bán hàng” đã nhập? Dữ liệu khách hàng và KPI từ Excel cá nhân không bị ảnh hưởng.", { ok: "Xóa", danger: true, title: "Xóa doanh số bán hàng" })) return; const snap = [...S.sales], sm = S.salesMeta; await run(["sales", "m"], "readwrite", (sl, m) => { sl.clear(); m.delete("salesMeta"); }); await load(); render(); salesInfo(); notify("Đã xóa dữ liệu doanh số bán hàng", async () => { await run(["sales", "m"], "readwrite", (sl, m) => { snap.forEach(r => sl.put(r)); if (sm && sm.id) m.put(sm); }); }); };
}
