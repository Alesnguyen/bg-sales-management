/* ===== v0.20.0: Lưu trữ hàng loạt và Thùng rác khách hàng =====
   Được build_app.py chèn vào app.js (cùng phạm vi với $, S, esc, key, fmt, run, put, load, render, notify, askConfirm, sbIds, amResettle…).

   - Lưu trữ: khách tạm ngừng theo dõi (c.archived = true), vẫn nằm trong danh sách khi bật “Hiện đã lưu trữ”.
   - Xóa: khách được CHUYỂN sang kho IndexedDB riêng “trash” (không còn nằm trong S.cus), nên mọi số liệu chung (Tổng quan, bảng khách hàng,
     biểu đồ, SaleBoots…) tự động không tính khách đã xóa. Khôi phục đưa lại nguyên vẹn. Xóa lần nữa trong Thùng rác = xóa sạch khỏi ứng dụng.
   - Đi kèm khách khi xóa/khôi phục: các chương trình SaleBoots chỉ còn gắn với khách đó, và liên kết AMIS của khách (đơn AMIS của khách không còn được cộng
     vào doanh số, không làm hiện thêm khách “chờ xác nhận”). Xóa vĩnh viễn thì xóa luôn các dữ liệu đi kèm này. */
const nowT = () => Date.now();
const selIds = () => [...S.sel].filter(id => S.cus.some(c => c.id === id));
const dmyT = t => new Date(t).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });

/* ----- Thanh thao tác khi có khách được tích chọn ----- */
function selBar() {
  const el = $("#sel-bar"); if (!el) return;
  const ids = selIds();
  if (!ids.length) { el.hidden = true; el.innerHTML = ""; return; }
  const allArch = ids.every(id => (S.cus.find(c => c.id === id) || {}).archived);
  el.hidden = false;
  el.innerHTML = `<strong>Đã chọn ${ids.length} khách hàng</strong><span class="muted small selbar-hint">Lưu trữ khi tạm ngừng theo dõi. Xóa khi khách dừng bán hoặc đổi người phụ trách: khách vào thùng rác, không còn được tính vào số liệu chung và khôi phục được.</span><span class="grow"></span><button type="button" class="btn" id="sel-arch">${allArch ? "Bỏ lưu trữ" : "Lưu trữ"}</button><button type="button" class="btn btn-danger" id="sel-del">🗑 Xóa (vào thùng rác)</button><button type="button" class="btn" id="sel-none">Bỏ chọn</button>`;
}

/* ----- Lưu trữ ----- */
async function custArchive(ids, on) {
  const cs = ids.map(id => S.cus.find(c => c.id === id)).filter(Boolean); if (!cs.length) return;
  const old = cs.map(c => ({ ...c })), nw = cs.map(c => ({ ...c, archived: on, updated: nowT() }));
  await put("c", nw); S.sel.clear(); await load(); render();
  notify(on ? `Đã lưu trữ ${cs.length} khách hàng` : `Đã bỏ lưu trữ ${cs.length} khách hàng`, () => put("c", old));
}

/* ----- Chuyển vào thùng rác ----- */
function trashEntries(cs) {
  const gone = new Set(cs.map(c => c.id)), active = new Set(S.cus.map(c => c.id).filter(i => !gone.has(i))), at = nowT(), used = new Set();
  return cs.map(c => {
    /* chương trình SaleBoots không còn khách nào đang hoạt động → đi theo khách (gán cho khách đầu tiên của nó trong lượt xóa) */
    const sb = S.sb.filter(p => { const ids = sbIds(p); if (!ids.includes(c.id) || ids.some(i => active.has(i)) || used.has(p.id)) return false; if (ids.find(i => gone.has(i)) !== c.id) return false; used.add(p.id); return true; });
    const links = (S.am.links || []).filter(l => l.cid === c.id).map(l => ({ ...l }));
    const pend = links.map(l => ({ id: l.id, name: l.name || c.name, code: l.code || "", state: "ignored", ignoredAt: at, by: "trash", firstSeen: at, lastSeen: at, candidates: [] }));
    return { id: c.id, c: { ...c }, at, sb: sb.map(p => ({ ...p })), amis: { links, pend } };
  });
}
async function trashWrite(es) {
  await run(["c", "trash", "s", "amisLinks", "amisPending"], "readwrite", (c, t, sb, al, ap) => { es.forEach(e => { c.delete(e.id); t.put(e); e.sb.forEach(p => sb.delete(p.id)); e.amis.links.forEach(l => al.delete(l.id)); e.amis.pend.forEach(p => ap.put(p)); }); });
}
async function trashBack(es) {
  await run(["c", "trash", "s", "amisLinks", "amisPending"], "readwrite", (c, t, sb, al, ap) => { es.forEach(e => { c.put(e.c); t.delete(e.id); (e.sb || []).forEach(p => sb.put(p)); e.amis.links.forEach(l => al.put(l)); e.amis.pend.forEach(p => ap.delete(p.id)); }); });
}
async function custTrash(ids, fromEdit) {
  const cs = ids.map(id => S.cus.find(c => c.id === id)).filter(Boolean); if (!cs.length) return;
  const names = cs.slice(0, 3).map(c => "“" + c.name + "”").join(", ") + (cs.length > 3 ? ` và ${cs.length - 3} khách khác` : "");
  const ok = await askConfirm(`Chuyển ${names} vào thùng rác? ${cs.length > 1 ? "Các khách này" : "Khách này"} sẽ không còn được tính vào số liệu ở Tổng quan và các báo cáo. Bạn có thể khôi phục trong mục Thùng rác.`, { ok: "Chuyển vào thùng rác", title: "Xóa khách hàng", danger: true });
  if (!ok) return;
  const es = trashEntries(cs);
  try {
    await trashWrite(es); S.sel.clear(); S.dirty = false; await load(); await amResettle();
    if (fromEdit) go("customers"); else render();
    const extra = es.reduce((t, e) => t + e.sb.length, 0);
    notify(`Đã chuyển ${cs.length} khách hàng vào thùng rác` + (extra ? ` (kèm ${extra} chương trình SaleBoots)` : ""), async () => { await trashBack(es); await amResettle(); });
  } catch (e) { notify("Không xóa được, dữ liệu không bị thay đổi: " + vi(e.message)); }
}

/* ----- Khôi phục / xóa vĩnh viễn ----- */
async function trashRestore(ids) {
  const es = S.trash.filter(t => ids.includes(t.id)); if (!es.length) return;
  const clash = [], ok = [];
  es.forEach(e => { (S.cus.some(c => c.id === e.id || key(c.name) === key(e.c.name)) ? clash : ok).push(e); });
  if (ok.length) { await trashBack(ok); await load(); await amResettle(); S.trSel.clear(); render(); }
  if (clash.length) notify(`${clash.length} khách chưa khôi phục được vì đã có khách hàng trùng tên trong danh sách (${clash.slice(0, 2).map(e => "“" + e.c.name + "”").join(", ")}). Hãy đổi tên hoặc xóa khách trùng đó trước.`);
  else notify(`Đã khôi phục ${ok.length} khách hàng`, async () => { await trashWrite(ok); await amResettle(); });
}
async function trashPurge(ids, all) {
  const es = S.trash.filter(t => ids.includes(t.id)); if (!es.length) return;
  const nSb = es.reduce((t, e) => t + (e.sb || []).length, 0), msg = all ? `Dọn sạch thùng rác: xóa vĩnh viễn ${es.length} khách hàng?` : `Xóa vĩnh viễn ${es.length} khách hàng đã chọn?`;
  const ok = await askConfirm(`${msg} Toàn bộ số liệu của ${es.length > 1 ? "các khách này" : "khách này"}${nSb ? `, ${nSb} chương trình SaleBoots đi kèm` : ""} và các đơn AMIS liên quan sẽ bị xóa sạch khỏi ứng dụng, không thể khôi phục. Dung lượng được giải phóng.`, { ok: "Xóa vĩnh viễn", title: "Xóa vĩnh viễn", danger: true });
  if (!ok) return;
  const acc = new Set(es.flatMap(e => e.amis.links.map(l => l.id)));
  try {
    await run(["trash", "amisOrders", "amisPending", "amisLinks"], "readwrite", (t, ao, ap, al) => { es.forEach(e => t.delete(e.id)); (S.am.orders || []).filter(o => acc.has(o.accountId)).forEach(o => ao.delete(o.id)); acc.forEach(a => { ap.delete(a); al.delete(a); }); });
    S.trSel.clear(); await load(); render(); notify(`Đã xóa vĩnh viễn ${es.length} khách hàng`);
  } catch (e) { notify("Không xóa được: " + vi(e.message)); }
}

/* ----- Trang Thùng rác ----- */
S.trSel = new Set(); S.trQ = "";
function trashBadge() { const b = $("#trash-badge"); if (!b) return; const n = S.trash.length; b.hidden = !n; b.textContent = n > 99 ? "99+" : n; }
function trashRender() {
  const body = $("#tr-rows"); if (!body) return;
  S.trSel.forEach(id => { if (!S.trash.some(t => t.id === id)) S.trSel.delete(id); });
  const q = key(S.trQ || ""), list = S.trash.filter(t => !q || key([t.c.name, t.c.code, t.c.region].join(" ")).includes(q)).sort((a, b) => b.at - a.at);
  const bytes = new Blob([JSON.stringify(S.trash)]).size, kb = bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB";
  $("#tr-count").textContent = S.trash.length ? S.trash.length + " khách hàng" : "Trống";
  $("#tr-size").textContent = S.trash.length ? "Dung lượng ước tính: " + kb : "";
  $("#tr-restore").disabled = !S.trSel.size; $("#tr-purge").disabled = !S.trSel.size; $("#tr-empty").disabled = !S.trash.length;
  body.innerHTML = list.map(t => { const c = t.c, ex = [(t.sb || []).length ? (t.sb.length + " SaleBoots") : "", t.amis.links.length ? "AMIS" : ""].filter(Boolean).join(" · ");
    return `<tr data-trid="${esc(t.id)}"><td><input type="checkbox" class="selbox" data-trsel="${esc(t.id)}"${S.trSel.has(t.id) ? " checked" : ""} aria-label="Chọn ${esc(c.name)}"></td><td style="text-align:left"><div class="cname">${esc(c.name)}</div><div class="cmeta"><span class="ccode">${c.code ? "Mã · " + esc(c.code) : "Chưa có mã"}</span></div></td><td style="text-align:left">${esc(c.region || "Khác")}</td><td class="num">${fmt(c.a25)}</td><td class="num">${fmt(c.t26)}</td><td class="num">${fmt(c.a26)}</td><td style="text-align:left">${esc(dmyT(t.at))}</td><td style="text-align:left" class="small muted">${esc(ex) || "—"}</td><td style="text-align:left;white-space:nowrap"><button type="button" class="btn" data-trres="${esc(t.id)}">Khôi phục</button> <button type="button" class="btn btn-danger" data-trdel="${esc(t.id)}">Xóa vĩnh viễn</button></td></tr>`; }).join("")
    || `<tr><td colspan="9" class="muted" style="text-align:center;padding:24px">${S.trash.length ? "Không có khách hàng nào khớp tìm kiếm." : "Thùng rác trống. Khách hàng bị xóa sẽ nằm ở đây cho đến khi bạn khôi phục hoặc xóa vĩnh viễn."}</td></tr>`;
  const all = $("#tr-all"); if (all) { all.checked = list.length > 0 && list.every(t => S.trSel.has(t.id)); all.indeterminate = !all.checked && list.some(t => S.trSel.has(t.id)); }
}
function trashInit() {
  const bar = $("#sel-bar"); if (bar) bar.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; const ids = selIds();
    if (b.id === "sel-none") { S.sel.clear(); selPaint(); }
    else if (b.id === "sel-arch") custArchive(ids, !ids.every(id => (S.cus.find(c => c.id === id) || {}).archived));
    else if (b.id === "sel-del") custTrash(ids);
  });
  const v = $("[data-view=trash]"); if (!v) return;
  v.addEventListener("change", e => {
    const t = e.target;
    if (t.dataset.trsel) { t.checked ? S.trSel.add(t.dataset.trsel) : S.trSel.delete(t.dataset.trsel); trashRender(); }
    else if (t.id === "tr-all") { const q = key(S.trQ || ""); S.trash.filter(x => !q || key([x.c.name, x.c.code, x.c.region].join(" ")).includes(q)).forEach(x => t.checked ? S.trSel.add(x.id) : S.trSel.delete(x.id)); trashRender(); }
  });
  v.addEventListener("input", e => { if (e.target.id === "tr-q") { S.trQ = e.target.value; trashRender(); } });
  v.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.trres) trashRestore([b.dataset.trres]); else if (b.dataset.trdel) trashPurge([b.dataset.trdel]);
    else if (b.id === "tr-restore") trashRestore([...S.trSel]); else if (b.id === "tr-purge") trashPurge([...S.trSel]);
    else if (b.id === "tr-empty") trashPurge(S.trash.map(t => t.id), true);
  });
}
