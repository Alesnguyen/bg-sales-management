// Kết nối MISA AMIS CRM (chạy trong tiến trình chính của Electron; giao diện KHÔNG bao giờ thấy khóa bí mật hay token).
// - Khóa (API Key, Client ID, Client Secret) được mã hóa bằng safeStorage của hệ điều hành (Windows DPAPI) và lưu ở thư mục dữ liệu ứng dụng,
//   không nằm trong IndexedDB, không nằm trong tệp sao lưu, không đi vào nhật ký.
// - Chỉ gọi tới máy chủ MISA đã cho phép (https, tên miền *.misa.vn), không theo chuyển hướng.
// - Chỉ ĐỌC dữ liệu (GET danh sách đơn hàng). Không ghi ngược lại AMIS.
const fs = require("fs");
const path = require("path");
const core = require("./amis-core");

/* Địa chỉ API đã biết. Địa chỉ đầu tiên là “APICrmUrl” ghi trong tài liệu Open API tích hợp MISA CRM của MISA (lấy token: POST {địa chỉ}/Account với client_id = AppID,
   client_secret = Mã bảo mật; gọi dữ liệu: {địa chỉ}/SaleOrders, header Authorization và Clientid = AppID). Hai địa chỉ sau để “Tự dò” thử khi địa chỉ đầu không dùng được. */
const KNOWN_BASES = [
  { id: "crm", url: "https://amisapp.misa.vn/crm/gc/api/public/api/v2", label: "AMIS CRM (địa chỉ trong tài liệu hướng dẫn của MISA)" },
  { id: "connect", url: "https://crmconnect.misa.vn/api/v2", label: "crmconnect.misa.vn (thử)" },
  { id: "dev", url: "https://developer.misa.vn/apis/amiscrm/v1", label: "MISA Developer (theo file đặc tả)" }
];
const DEFAULT_BASE = KNOWN_BASES[0].url;
const HEADER_MODES = ["bearer", "raw", "misa"];   // Authorization: Bearer <token> | Authorization: <token> | X-MISA-AccessToken: <token>
const hostOk = (h) => h === "misa.vn" || h.endsWith(".misa.vn");
const ENDPOINTS = { SaleOrders: "/SaleOrders", Customers: "/Customers" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function fail(code, message) { const e = new Error(message); e.code = code; return e; }

function create({ safeStorage, dir, fetchImpl, baseUrl = DEFAULT_BASE, minGapMs = 250, now = () => Date.now() }) {
  const doFetch = fetchImpl || ((...a) => fetch(...a));
  const file = path.join(dir, "amis-secrets.bin");
  let secrets = null, tok = null, busy = false, lastCall = 0;

  const validBase = (b) => {
    const u = new URL(b);
    if (u.protocol !== "https:" && !fetchImpl) throw new Error("Địa chỉ AMIS phải dùng https.");
    if (!fetchImpl && !hostOk(u.hostname)) throw new Error("Tên miền AMIS không nằm trong danh sách cho phép (chỉ *.misa.vn).");
    return String(b).replace(/\/+$/, "");
  };
  // Cấu hình kết nối (không bí mật): địa chỉ API, cách gửi token, có gửi kèm API Key hay không. Lưu cạnh tệp khóa, ngoài sao lưu.
  const cfgFile = path.join(dir, "amis-config.json");
  let cfg = { base: validBase(baseUrl), header: "bearer", sendKey: false };
  try {
    if (fs.existsSync(cfgFile)) {
      const j = JSON.parse(fs.readFileSync(cfgFile, "utf8"));
      cfg = { base: j.base ? validBase(j.base) : cfg.base, header: HEADER_MODES.includes(j.header) ? j.header : cfg.header, sendKey: !!j.sendKey };
    }
  } catch (_) { /* tệp lỗi hoặc địa chỉ không hợp lệ: dùng mặc định */ }
  function saveCfg(next) {
    const n = { base: validBase(next.base || cfg.base), header: HEADER_MODES.includes(next.header) ? next.header : cfg.header, sendKey: next.sendKey == null ? cfg.sendKey : !!next.sendKey };
    fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(cfgFile, JSON.stringify(n)); cfg = n; tok = null;
  }

  // ---- Lưu khóa bí mật ----
  const encOk = () => { try { return !!safeStorage && safeStorage.isEncryptionAvailable(); } catch (_) { return false; } };
  function loadSecrets() {
    if (secrets) return secrets;
    if (!fs.existsSync(file)) return (secrets = {});
    try {
      if (!encOk()) return (secrets = {});
      secrets = JSON.parse(safeStorage.decryptString(fs.readFileSync(file)));
    } catch (_) { secrets = {}; }
    return secrets;
  }
  function writeSecrets(o) {
    if (!encOk()) throw fail("NO_ENCRYPTION", "Máy này không hỗ trợ mã hóa khóa bí mật (Windows DPAPI), nên ứng dụng không lưu khóa để tránh lộ.");
    fs.mkdirSync(dir, { recursive: true });
    const tmp = file + ".tmp";
    fs.writeFileSync(tmp, safeStorage.encryptString(JSON.stringify(o)));
    fs.renameSync(tmp, file);
    secrets = o; tok = null;
  }
  const FIELDS = ["apiKey", "clientId", "clientSecret"];
  const tail = (s) => (s ? "••••" + String(s).slice(-4) : "");
  function status() {
    const s = loadSecrets();
    return {
      encryption: encOk(), complete: FIELDS.every((k) => !!s[k]),
      saved: Object.fromEntries(FIELDS.map((k) => [k, !!s[k]])), hint: { apiKey: tail(s.apiKey), clientId: tail(s.clientId) }, base: cfg.base,
      config: { ...cfg }, bases: KNOWN_BASES, headers: HEADER_MODES
    };
  }
  function setConfig(input) { const i = input || {}; saveCfg({ base: typeof i.base === "string" ? i.base.trim() : undefined, header: i.header, sendKey: i.sendKey }); return status(); }
  function saveSecrets(input) {
    const cur = { ...loadSecrets() }, inp = input || {};
    for (const k of FIELDS) { const v = inp[k]; if (typeof v === "string" && v.trim()) cur[k] = v.trim().slice(0, 500); }
    writeSecrets(cur);
    return status();
  }
  function clearSecrets() { try { fs.unlinkSync(file); } catch (_) { /* chưa có */ } secrets = {}; tok = null; return status(); }

  // Che mọi giá trị bí mật khỏi thông báo lỗi
  function scrub(msg) {
    let m = String(msg == null ? "" : msg);
    [...FIELDS.map((k) => loadSecrets()[k]), tok && tok.value].forEach((v) => { if (v && String(v).length >= 4) m = m.split(String(v)).join("***"); });
    return m.slice(0, 300);
  }
  const serverMsg = (j) => { const c = j && typeof j === "object" ? (j.message || j.Message || j.error || j.error_description || j.description) : null; return typeof c === "string" ? scrub(c) : ""; };

  // Tóm tắt an toàn một phản hồi (không lộ khóa/token): mã HTTP, loại nội dung, các khóa JSON hoặc vài chữ đầu của trang
  const maskLong = (t) => String(t).replace(/[A-Za-z0-9_\-.]{24,}/g, "…");
  function diag(r) {
    let d = "HTTP " + r.status + (r.ct ? ", " + r.ct.split(";")[0].trim() : "");
    if (r.json !== null && typeof r.json === "object") {
      const ks = Object.keys(r.json).slice(0, 8), m = serverMsg(r.json);
      d += ", JSON có các khóa: " + (ks.join(", ") || "(rỗng)") + (m ? ", thông báo: " + maskLong(m) : "");
    } else {
      const t = maskLong(scrub(String(r.text || "").replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim())).slice(0, 140);
      d += t ? ", nội dung bắt đầu: “" + t + "”" : ", nội dung rỗng";
    }
    return d;
  }
  const keyHeaders = (c, s) => (c.sendKey && s.apiKey ? { "api-key": s.apiKey, "X-API-Key": s.apiKey } : {});
  const authHeaders = (c, t, s) => ({
    ...(c.header === "raw" ? { Authorization: t } : c.header === "misa" ? { "X-MISA-AccessToken": t } : { Authorization: "Bearer " + t }),
    ClientId: s.clientId, Accept: "application/json", ...keyHeaders(c, s)
  });

  // ---- HTTP ----
  async function http(method, url, { headers, body, timeout = 30000 } = {}) {
    const gap = minGapMs - (now() - lastCall); if (gap > 0) await sleep(gap);
    lastCall = now();
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout);
    try {
      const r = await doFetch(url, { method, headers, body, signal: ctl.signal, redirect: "error" });
      const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch (_) { /* không phải JSON */ }
      const h = r.headers && r.headers.get ? (k) => r.headers.get(k) : () => null;
      return { status: r.status, retry: h("retry-after"), json, ct: String(h("content-type") || ""), text: String(text).slice(0, 800) };
    } catch (e) {
      if (e && e.name === "AbortError") throw fail("TIMEOUT", "MISA không phản hồi kịp (quá " + Math.round(timeout / 1000) + " giây).");
      const why = String((e && e.cause && (e.cause.message || e.cause.code)) || (e && e.message) || "");
      if (/redirect/i.test(why)) throw fail("REDIRECT", "Địa chỉ API đang chuyển hướng sang nơi khác (thường là sai địa chỉ API).");
      throw fail("OFFLINE", "Không kết nối được tới MISA. Hãy kiểm tra mạng.");
    } finally { clearTimeout(t); }
  }

  /* Lấy token theo cấu hình c (không ghi nhớ). Theo MISA: POST {địa chỉ}/Account, body client_id = AppID, client_secret = Mã bảo mật. */
  async function requestToken(c, timeout) {
    const s = loadSecrets();
    if (!FIELDS.every((k) => s[k])) throw fail("NOT_CONFIGURED", "Chưa nhập đủ API Key, Client ID và Client Secret.");
    const r = await http("POST", c.base + "/Account", {
      headers: { "Content-Type": "application/json", Accept: "application/json", ...keyHeaders(c, s) },
      body: JSON.stringify({ client_id: s.clientId, client_secret: s.clientSecret }), timeout
    });
    if (r.status === 401 || r.status === 403) throw fail("AUTH", "MISA từ chối thông tin đăng nhập (" + diag(r) + "). Hãy kiểm tra Client ID (AppID) và Client Secret (Mã bảo mật).");
    if (r.status === 404) throw fail("HTTP", "Không có đường dẫn lấy token ở địa chỉ này (" + diag(r) + "): địa chỉ API có thể sai.");
    if (r.status < 200 || r.status >= 300) throw fail("HTTP", "MISA trả lỗi khi lấy token (" + diag(r) + ").");
    const f = core.findToken(r.json);
    if (!f) throw fail("BAD_RESPONSE", "Phản hồi lấy token không có access token (" + diag(r) + "). Địa chỉ API hoặc cách gọi có thể chưa đúng: hãy bấm “Tự dò cách kết nối”.");
    return f;
  }
  async function token(force) {
    if (!force && tok && tok.exp > now() + 30000) return tok.value;
    const f = await requestToken(cfg, 30000);
    tok = { value: f.token, exp: now() + (f.ttl ? Math.max(60, f.ttl - 60) : 20 * 60) * 1000 };
    return tok.value;
  }

  const qsOf = (query) => Object.entries(query || {}).map(([k, v]) => encodeURIComponent(k) + "=" + encodeURIComponent(v)).join("&");
  async function get(endpoint, query) {
    const qs = qsOf(query), url = cfg.base + ENDPOINTS[endpoint] + (qs ? "?" + qs : "");
    let refreshed = false, retries = 0;
    for (;;) {
      const t = await token(false), s = loadSecrets();
      const r = await http("GET", url, { headers: authHeaders(cfg, t, s) });
      if (r.status === 401 && !refreshed) { refreshed = true; tok = null; continue; }
      if (r.status === 401) throw fail("AUTH", "Token bị từ chối sau khi làm mới. Hãy kiểm tra lại thông tin đăng nhập.");
      if (r.status === 403) throw fail("FORBIDDEN", "Tài khoản API chưa được cấp quyền đọc " + endpoint + (serverMsg(r.json) ? ": " + serverMsg(r.json) : "."));
      if (r.status === 429 && retries < 3) { retries++; await sleep(Math.min(30000, (Number(r.retry) || 2 * retries) * 1000)); continue; }
      if (r.status === 429) throw fail("RATE_LIMIT", "MISA giới hạn số lần gọi. Hãy thử lại sau.");
      if (r.status >= 500 && retries < 2) { retries++; await sleep(2000 * retries); continue; }
      if (r.status < 200 || r.status >= 300) throw fail("HTTP", "MISA trả lỗi (" + diag(r) + ").");
      if (r.json == null) throw fail("BAD_RESPONSE", "MISA trả về nội dung không phải JSON (" + diag(r) + ").");
      return r.json;
    }
  }

  const guard = async (fn) => {
    if (busy) throw fail("BUSY", "Đang có một lượt đồng bộ khác, hãy đợi xong.");
    busy = true;
    try { return await fn(); } finally { busy = false; }
  };
  const wrap = (fn) => async (...a) => {
    try { return { ok: true, ...(await fn(...a)) }; }
    catch (e) { return { ok: false, code: e.code || "ERROR", message: scrub(e.message), ...(e.attempts ? { attempts: e.attempts } : {}) }; }
  };

  // ---- Chức năng cho giao diện ----
  /* Kiểm tra kết nối: lấy token rồi đọc thử 1 đơn hàng, để biết cả cách gửi token lẫn quyền đọc đều đúng */
  const test = () => guard(async () => {
    await token(true);
    const j = await get("SaleOrders", { page: 1, pageSize: 1 }), f = core.findList(j);
    return { detail: f ? "Lấy token thành công và đọc được danh sách đơn hàng." : "Lấy token thành công, MISA trả JSON nhưng chưa thấy danh sách đơn hàng (các khóa: " + Object.keys(j || {}).slice(0, 6).join(", ") + ")." };
  });

  /* Tự dò: thử lần lượt các địa chỉ API đã biết × (có/không gửi kèm API Key) × cách gửi token; cách nào lấy được danh sách đơn hàng thì ghi nhớ */
  const autoDetect = () => guard(async () => {
    const s = loadSecrets();
    if (!FIELDS.every((k) => s[k])) throw fail("NOT_CONFIGURED", "Chưa nhập đủ API Key, Client ID và Client Secret.");
    const attempts = [], plan = [];
    for (const b of KNOWN_BASES) for (const sendKey of b.id === "dev" ? [true, false] : [false, true]) plan.push({ base: b.url, sendKey, host: new URL(b.url).host + new URL(b.url).pathname });
    const note = (o) => attempts.push({ ...o, note: scrub(o.note || "") });
    for (const c of plan) {
      let f;
      try { f = await requestToken({ ...c, header: "bearer" }, 15000); note({ where: c.host, step: "lấy token", sendKey: c.sendKey, ok: true, note: "lấy được token" }); }
      catch (e) { note({ where: c.host, step: "lấy token", sendKey: c.sendKey, ok: false, note: e.message }); if (e.code === "OFFLINE") { e.attempts = attempts; throw e; } continue; }
      for (const header of HEADER_MODES) {
        const cc = { ...c, header };
        try {
          const r = await http("GET", cc.base + ENDPOINTS.SaleOrders + "?" + qsOf({ page: 1, pageSize: 1 }), { headers: authHeaders(cc, f.token, s), timeout: 15000 });
          if (r.status < 200 || r.status >= 300) throw fail("HTTP", "MISA trả lỗi (" + diag(r) + ")");
          const list = r.json && core.findList(r.json);
          if (!list) throw fail("BAD_RESPONSE", "Không thấy danh sách đơn hàng trong phản hồi (" + diag(r) + ")");
          note({ where: c.host, step: "đọc đơn hàng", header, sendKey: c.sendKey, ok: true, note: "đọc được danh sách đơn hàng" });
          saveCfg({ base: c.base, header, sendKey: c.sendKey }); tok = { value: f.token, exp: now() + (f.ttl ? Math.max(60, f.ttl - 60) : 20 * 60) * 1000 };
          return { attempts, config: { ...cfg } };
        } catch (e) { note({ where: c.host, step: "đọc đơn hàng", header, sendKey: c.sendKey, ok: false, note: e.message }); if (e.code === "OFFLINE") { e.attempts = attempts; throw e; } }
      }
    }
    const e = fail("AUTODETECT", "Đã thử " + attempts.length + " cách nhưng chưa cách nào lấy được danh sách đơn hàng. Xem chi tiết từng lần thử bên dưới (không chứa khóa bí mật) và gửi cho người hỗ trợ.");
    e.attempts = attempts; throw e;
  });

  /* Xem cấu trúc thật của phản hồi để người dùng chọn đúng trường (không đoán tên trường) */
  const probe = (endpoint, orderBy) => guard(async () => {
    if (!ENDPOINTS[endpoint]) throw fail("BAD_INPUT", "Chức năng không hợp lệ.");
    const j = await get(endpoint, { page: 1, pageSize: 3, orderBy: orderBy || "modified_date", isDescending: true });
    const f = core.findList(j);
    if (!f) throw fail("BAD_RESPONSE", "Không tìm thấy danh sách dữ liệu trong phản hồi. Các khóa cấp cao: " + (j && typeof j === "object" ? Object.keys(j).join(", ") : typeof j));
    return { listPath: f.path, count: f.list.length, total: core.findTotal(j), fields: f.list.length ? core.flatten(f.list[0]) : [], topKeys: Object.keys(j || {}) };
  });

  /* Kéo đơn hàng (đã sắp theo ngày sửa đổi giảm dần), chuẩn hóa theo bảng ánh xạ. Dừng sớm khi đã qua mốc đã đồng bộ. */
  const fetchOrders = (o) => guard(async () => {
    const map = { ...core.DEFAULT_MAP, ...((o && o.map) || {}) }, ps = Math.min(200, Math.max(10, +(o && o.pageSize) || 100));
    const maxPages = Math.min(1000, Math.max(1, +(o && o.maxPages) || 500)), stop = o && Number.isFinite(o.stopBefore) ? o.stopBefore : null;
    const orderBy = (o && typeof o.orderBy === "string" && /^[A-Za-z0-9_.]{1,60}$/.test(o.orderBy)) ? o.orderBy : "modified_date";
    const byId = new Map(), invalid = [], statuses = {}, owners = {}, consigns = {};
    let pages = 0, raw = 0, maxMod = null, stopped = false;
    for (let page = 1; page <= maxPages; page++) {
      const j = await get("SaleOrders", { page, pageSize: ps, orderBy, isDescending: true });
      const f = core.findList(j);
      if (!f) { if (page === 1) throw fail("BAD_RESPONSE", "Không tìm thấy danh sách đơn hàng trong phản hồi."); break; }
      pages++; raw += f.list.length;
      let lastMod = null;
      for (const r of f.list) {
        const n = core.normalizeOrder(r, map);
        if (!n.ok) { if (invalid.length < 20) invalid.push({ ref: n.ref, errors: n.errors }); continue; }
        const x = n.order; if (x.status) statuses[x.status] = (statuses[x.status] || 0) + 1;
        if (x.owner) owners[x.owner] = (owners[x.owner] || 0) + 1;
        if (x.consign) consigns[x.consign] = (consigns[x.consign] || 0) + 1;
        if (x.modified != null) { lastMod = x.modified; if (maxMod == null || x.modified > maxMod) maxMod = x.modified; }
        const p = byId.get(x.id); if (!p || (x.modified || 0) >= (p.modified || 0)) byId.set(x.id, x);
      }
      if (f.list.length < ps) break;
      if (stop != null && lastMod != null && lastMod < stop) { stopped = true; break; }
      if (page === maxPages) stopped = "max";
    }
    return { orders: [...byId.values()], pages, raw, invalid, statuses, owners, consigns, maxModified: maxMod, stoppedEarly: stopped === true, hitMax: stopped === "max" };
  });

  return { status, saveSecrets: wrap(saveSecrets), clearSecrets: wrap(clearSecrets), setConfig: wrap(setConfig), autoDetect: wrap(autoDetect), test: wrap(test), probe: wrap(probe), fetchOrders: wrap(fetchOrders), statusSafe: wrap(status), _scrub: scrub };
}

module.exports = { create, DEFAULT_BASE, KNOWN_BASES, HEADER_MODES, ENDPOINTS };
