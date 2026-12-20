/* =========================================================
   Noshi Bakery Storage — Cloud D1 + local private drafts
   - Shared business data is stored through the authenticated Worker/D1.
   - Temporary per-device drafts stay in IndexedDB and are never shared.
   - Same NoshiDB API is preserved so existing pages do not need rewrites.
========================================================= */

// أي نص جاي من العميلات يمر من هنا قبل عرضه داخل HTML.
window.noshiEsc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// تاريخ اليوم حسب الجهاز، وليس UTC الذي يتأخر 3 ساعات عن السعودية.
window.noshiToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

(function () {
  "use strict";

  const DB_NAME = "noshi_bakery_db";
  const DB_VERSION = 1;
  const STORE_NAME = "app_data";

  const CLOUD_KEYS = [
    "clients",
    "salesData",
    "mandoubOrders",
    "expensesData",
    "expenseItems",
    "chocotime_data",
    "chocochips_data",
    "ramz_data",
    "alsafra_data",
    "order_products_checkboxes_final",
    "bulk_pay_undo_history_v1",
    "clientsTableFontSize",
    "mandoubsTableFontSize",
    "ordersTableFontSize",
    "salesTableFontSize",
    "lastUpdateDay"
  ];

  const LOCAL_ONLY_KEYS = new Set([
    "editingOrder",
    "incomingOrderDraft"
  ]);

  // UI preferences are device-local by design. They must never block
  // business-data loading/saving or cause cloud revision conflicts.
  const LOCAL_PREFERENCE_KEYS = new Set([
    "clientsTableFontSize",
    "mandoubsTableFontSize",
    "ordersTableFontSize",
    "salesTableFontSize"
  ]);

  const KNOWN_KEYS = CLOUD_KEYS.slice();
  const revisions = new Map();
  // A salesData revision belongs to the actual object read, not the latest
  // request in this tab (backup exports and background reads are independent).
  const salesSnapshots = new WeakMap();
  function rememberSalesSnapshot(key, value, revision) {
    if (key === "salesData" && value && typeof value === "object") {
      salesSnapshots.set(value, revision);
    }
    return value;
  }
  let dbPromise = null;

  function cloudEnabled() {
    return !!(window.NOSHI_CONFIG && window.NOSHI_CONFIG.CLOUD_ENABLED === true);
  }

  function isSalesMonthStorageKey(key) {
    return /^salesData_\d{4}_\d{2}$/.test(String(key || ""));
  }

  function isCloudKey(key) {
    const value = String(key || "");
    return cloudEnabled() && !LOCAL_PREFERENCE_KEYS.has(value) && (CLOUD_KEYS.includes(value) || isSalesMonthStorageKey(value));
  }

  function salesMonthStorageKey(monthKey) {
    const value = String(monthKey || "");
    if (!/^\d{4}-\d{2}$/.test(value)) throw new Error("مفتاح الشهر غير صحيح");
    return `salesData_${value.replace("-", "_")}`;
  }

  async function cloudApi(path, options) {
    if (!window.NoshiAuth || typeof window.NoshiAuth.api !== "function") {
      throw new Error("تعذر الاتصال بالتخزين السحابي. حدّث الصفحة وحاول مرة أخرى.");
    }
    return window.NoshiAuth.api(path, options || {});
  }

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("التخزين المحلي غير مدعوم في هذا المتصفح"));
        return;
      }
      let settled = false;
      const timeoutId = setTimeout(() => {
        if (settled) return;
        settled = true;
        dbPromise = null;
        reject(new Error("تأخر فتح التخزين المحلي. أغلق الصفحة وافتحها من جديد."));
      }, 8000);
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = function (event) {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "key" });
        }
      };
      request.onsuccess = event => {
        if (settled) { try { event.target.result.close(); } catch (_) {} return; }
        settled = true; clearTimeout(timeoutId);
        const db = event.target.result;
        db.onversionchange = () => { try { db.close(); } catch (_) {} dbPromise = null; };
        resolve(db);
      };
      request.onerror = () => { if(settled)return; settled=true; clearTimeout(timeoutId); dbPromise=null; reject(request.error || new Error("فشل فتح التخزين المحلي")); };
      request.onblocked = () => { if(settled)return; settled=true; clearTimeout(timeoutId); dbPromise=null; reject(new Error("التخزين المحلي محجوب. أغلق الصفحات الأخرى ثم حاول مرة أخرى.")); };
    });
    return dbPromise;
  }

  async function localTransaction(mode, callback) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      const store = tx.objectStore(STORE_NAME);
      let callbackResult;
      tx.oncomplete = () => resolve(callbackResult);
      tx.onerror = () => reject(tx.error || new Error("حدث خطأ أثناء التخزين المحلي"));
      tx.onabort = () => reject(tx.error || new Error("تم إلغاء عملية التخزين المحلي"));
      try { callbackResult = callback(store, tx); }
      catch (error) {
        try { tx.abort(); } catch (_) {}
        reject(error);
      }
    });
  }

  async function localSet(key, value) {
    await localTransaction("readwrite", store => {
      store.put({ key, value, updatedAt: new Date().toISOString() });
    });
    return true;
  }

  async function localGet(key, defaultValue = null) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const request = tx.objectStore(STORE_NAME).get(key);
      request.onsuccess = () => {
        const row = request.result;
        resolve(row && Object.prototype.hasOwnProperty.call(row, "value") ? row.value : defaultValue);
      };
      request.onerror = () => reject(request.error || new Error("فشل قراءة البيانات المحلية"));
    });
  }

  async function localRemove(key) {
    await localTransaction("readwrite", store => store.delete(key));
    return true;
  }

  async function localKeys() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAllKeys();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error || new Error("فشل جلب مفاتيح البيانات المحلية"));
    });
  }

  async function localGetAll() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).getAll();
      request.onsuccess = () => {
        const output = {};
        (request.result || []).forEach(row => { output[row.key] = row.value; });
        resolve(output);
      };
      request.onerror = () => reject(request.error || new Error("فشل جلب البيانات المحلية"));
    });
  }


  function shouldRetryRead(error) {
    if (!error) return true;
    const status = Number(error.status || 0);
    if (status === 401 || status === 403 || status === 409) return false;
    return !status || status === 408 || status === 425 || status === 429 || status >= 500;
  }

  async function readWithRetry(operation) {
    const delays = [0, 250, 700];
    let lastError;
    for (let i = 0; i < delays.length; i++) {
      if (delays[i]) await new Promise(resolve => setTimeout(resolve, delays[i]));
      try { return await operation(); }
      catch (error) {
        lastError = error;
        if (!shouldRetryRead(error) || i === delays.length - 1) throw error;
      }
    }
    throw lastError;
  }

  function conflictError(key) {
    const err = new Error("تم تعديل البيانات من جهاز آخر. حدّث الصفحة قبل الحفظ حتى لا تُستبدل التغييرات الجديدة.");
    err.code = "REVISION_CONFLICT";
    err.key = key;
    return err;
  }

  /* =========================================================
     جدول الطلبات: كل طلب في سطر مستقل.
     - الصفحات تستقبل نفس شكل salesData القديم { شهر: [طلبات] }.
     - القراءة: نسخة محلية على الجهاز + ما تغير بعدها فقط من السيرفر.
     - الحفظ: نقارن بما قرأته الصفحة ونرسل الطلبات المتغيرة فقط،
       ومعها رقم إصدار كل طلب حتى لا نكتب فوق تعديل أحدث.
  ========================================================= */
  const SALES_CACHE_KEY = "salesTableCache";
  const SALES_BATCH = 1000;
  let salesReadInFlight = null;

  const bySalesOrder = (a, b) => a.pos - b.pos || Number(a.id) - Number(b.id) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

  async function fetchSalesSince(after) {
    const rows = [];
    for (;;) {
      const page = await readWithRetry(() => cloudApi(`/api/sales/changes?after=${after}`));
      if (!page.active) return { active: false };
      rows.push(...page.rows);
      if (!page.more) return { active: true, epoch: page.epoch, seq: page.seq, count: page.count, rows };
      after = page.rows[page.rows.length - 1].seq;
    }
  }

  async function syncSalesRows() {
    const cached = await localGet(SALES_CACHE_KEY, null).catch(() => null);
    for (const base of cached?.epoch && Array.isArray(cached.rows) ? [cached, null] : [null]) {
      const fresh = await fetchSalesSince(base ? base.seq : 0);
      if (!fresh.active) return null;
      if (base && base.epoch !== fresh.epoch) continue;
      const rows = new Map((base ? base.rows : []).map(row => [row.id, row]));
      for (const row of fresh.rows) {
        if (row.deleted) rows.delete(row.id);
        else rows.set(row.id, { id: row.id, month: row.month, pos: row.pos, rev: row.rev, data: row.data });
      }
      // إذا لم يطابق العدد السيرفر فالنسخة المحلية ناقصة: نعيد القراءة من البداية.
      if (rows.size !== fresh.count) continue;
      if (!base || fresh.rows.length || base.seq !== fresh.seq) {
        localSet(SALES_CACHE_KEY, { epoch: fresh.epoch, seq: fresh.seq, rows: [...rows.values()] })
          .catch(error => console.warn("تعذر حفظ النسخة المحلية للطلبات:", error));
      }
      return rows;
    }
    throw new Error("لم تكتمل قراءة الطلبات. حدّث الصفحة وحاول مرة أخرى.");
  }

  async function clearSalesCache() {
    return localRemove(SALES_CACHE_KEY).catch(() => false);
  }

  // يرجع null إذا لم يتم النقل إلى الجدول بعد.
  async function readSalesTable() {
    if (!salesReadInFlight) salesReadInFlight = syncSalesRows().finally(() => { salesReadInFlight = null; });
    const rows = await salesReadInFlight;
    if (!rows) return null;
    const sales = {};
    for (const row of [...rows.values()].sort((a, b) => a.month < b.month ? -1 : a.month > b.month ? 1 : bySalesOrder(a, b))) {
      (sales[row.month] ||= []).push(JSON.parse(row.data));
    }
    salesSnapshots.set(sales, { table: true, base: new Map(rows) });
    return sales;
  }

  async function readSales(defaultValue = null) {
    const sales = await readSalesTable();
    if (sales) return sales;
    return cloudGetLegacy("salesData", defaultValue);
  }

  function diffSales(value, base, removed = null) {
    const changes = [], seen = new Set();
    for (const [month, orders] of Object.entries(value)) {
      if (!Array.isArray(orders)) continue;
      let previous = null;
      for (const order of orders) {
        const id = String(order?.id ?? "");
        if (!/^[A-Za-z0-9._-]{1,64}$/.test(id)) throw new Error("يوجد طلب بدون رقم؛ لم يتم الحفظ.");
        if (seen.has(id)) throw new Error("يوجد طلب مكرر بنفس الرقم؛ لم يتم الحفظ.");
        seen.add(id);
        const old = base.get(id);
        let pos = old && old.month === month ? old.pos : null;
        if (pos === null || (previous && bySalesOrder({ id, pos }, previous) < 0)) pos = previous ? Math.floor(previous.pos) + 1 : 0;
        previous = { id, pos };
        const data = JSON.stringify(order);
        if (!old || old.month !== month || old.pos !== pos || old.data !== data) {
          changes.push({ send: { id, rev: old ? old.rev : (removed?.get(id) || 0), month, pos, order: JSON.parse(data) }, row: { id, month, pos, rev: 0, data } });
        }
      }
    }
    for (const [id, old] of base) if (!seen.has(id)) changes.push({ send: { id, rev: old.rev, deleted: true }, row: null });
    return changes;
  }

  async function writeSalesTable(value, snapshot, options = {}) {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("بيانات الطلبات غير صحيحة");
    const changes = diffSales(value, snapshot.base, options.removed);
    if (!changes.length && !options.clients) return true;
    const groups = [];
    for (let i = 0; i < Math.max(1, changes.length); i += SALES_BATCH) groups.push(changes.slice(i, i + SALES_BATCH));
    if (groups.length > 1 && options.allowBulk !== true) throw new Error("عدد التغييرات كبير جدًا؛ لم يتم الحفظ.");
    for (const [index, group] of groups.entries()) {
      const payload = { changes: group.map(change => change.send) };
      if (options.allowBulk === true) payload.allowBulkDelete = true;
      if (options.clients && index === 0) payload.clients = { rows: options.clients, revision: Number(revisions.get("clients")) };
      const send = () => cloudApi("/api/sales/batch", { method: "POST", body: JSON.stringify(payload) });
      let result;
      try {
        // انقطاع الرد: نعيد نفس الطلب مرة واحدة. السيرفر يتعرف عليه إن كان محفوظًا ولا يكرره.
        try { result = await send(); }
        catch (error) { if (options.clients || !shouldRetryRead(error)) throw error; result = await send(); }
      } catch (error) {
        if (error?.data?.error === "EXTERNAL_ORDER_EXISTS") {
          salesSnapshots.delete(value);
          const duplicate = new Error("طلب الموقع هذا محفوظ مسبقًا. حدّث الصفحة.");
          duplicate.code = "EXTERNAL_ORDER_EXISTS";
          throw duplicate;
        }
        if (error?.status === 409) { salesSnapshots.delete(value); if (options.clients) revisions.delete("clients"); throw conflictError("salesData"); }
        throw error;
      }
      const revs = new Map(result.changes.map(change => [change.id, change.rev]));
      for (const { send: sent, row } of group) {
        if (row) snapshot.base.set(row.id, { ...row, rev: revs.get(row.id) });
        else snapshot.base.delete(sent.id);
      }
      if (options.clients && index === 0) revisions.set("clients", Number(result.clientsRevision));
    }
    return true;
  }

  // استرجاع نسخة JSON كاملة داخل الجدول. كل نسخة سابقة من أي طلب تبقى في سجل التغييرات.
  async function restoreSales(sales) {
    const current = await readSalesTable();
    if (!current) throw new Error("لم يتم نقل الطلبات إلى الجدول بعد.");
    const value = JSON.parse(JSON.stringify(sales));
    // الطلب المحذوف ما زال له سطر ورقم إصدار، فنحتاجه حتى يرجع مكانه.
    const removed = new Map((await fetchSalesSince(0)).rows.filter(row => row.deleted).map(row => [row.id, row.rev]));
    return writeSalesTable(value, salesSnapshots.get(current), { allowBulk: true, removed });
  }

  const money2 = value => Math.round(Number(value || 0) * 100) / 100;
  function summarizeSales(sales) {
    const months = {};
    for (const [month, orders] of Object.entries(sales || {})) {
      if (!Array.isArray(orders) || !orders.length) continue;
      months[month] = {
        orders: orders.length,
        total: money2(orders.reduce((sum, o) => sum + Number(o.totalAfter || 0), 0)),
        paid: orders.filter(o => o.paidByEmad).length,
        unpaid: orders.filter(o => !o.paidByEmad).length
      };
    }
    return months;
  }

  /** مقارنة طلب بطلب بين مصدرين، وترجع الفروقات فقط. */
  function compareSales(first, second) {
    const flat = sales => new Map(Object.entries(sales || {}).flatMap(([month, orders]) =>
      (Array.isArray(orders) ? orders : []).map(order => [String(order.id), `${month}#${JSON.stringify(order)}`])));
    const a = flat(first), b = flat(second);
    const result = { missing: [], extra: [], different: [], same: 0 };
    for (const [id, text] of a) {
      if (!b.has(id)) result.missing.push(id);
      else if (b.get(id) !== text) result.different.push(id);
      else result.same++;
    }
    for (const id of b.keys()) if (!a.has(id)) result.extra.push(id);
    result.ok = !result.missing.length && !result.extra.length && !result.different.length;
    return result;
  }

  /** نقل salesData القديمة إلى الجدول ثم مطابقتها قبل التفعيل. */
  async function migrateSalesToTable(onProgress = () => {}) {
    const state = await cloudApi("/api/sales/migration");
    if (state.active) throw new Error("الطلبات منقولة مسبقًا.");
    onProgress("قراءة السجل الحالي…");
    const legacy = await cloudGetLegacy("salesData", null);
    const revision = salesSnapshots.get(legacy);
    if (!legacy || typeof legacy !== "object" || Array.isArray(legacy)) throw new Error("السجل الحالي غير موجود أو غير صالح.");
    const parts = ((await cloudApi("/api/data/status")).keys || []).map(row => String(row.key)).filter(isSalesMonthStorageKey)
      .filter(key => !Array.isArray(legacy[key.slice(10).replace("_", "-")]));
    if (parts.length) throw new Error(`توجد أشهر محفوظة خارج السجل الرئيسي: ${parts.join("، ")}. لم يتم النقل.`);
    const changes = diffSales(legacy, new Map());
    const total = changes.length;
    if (!total) throw new Error("لا توجد طلبات للنقل.");

    await cloudApi("/api/sales/migration/begin", { method: "POST", body: "{}" });
    for (let i = 0; i < total; i += 100) {
      onProgress(`نسخ الطلبات: ${Math.min(i + 100, total)} من ${total}`);
      await cloudApi("/api/sales/migration/import", { method: "POST", body: JSON.stringify({
        rows: changes.slice(i, i + 100).map(({ send }) => ({ id: send.id, month: send.month, pos: send.pos, order: send.order })) }) });
    }
    onProgress("المطابقة طلبًا بطلب…");
    const stored = new Map();
    for (let after = 0; ;) {
      const page = await cloudApi(`/api/sales/changes?after=${after}`);
      page.rows.forEach(row => stored.set(row.id, row));
      if (!page.more) break;
      after = page.rows[page.rows.length - 1].seq;
    }
    const wrong = changes.filter(({ row }) => {
      const saved = stored.get(row.id);
      return !saved || saved.month !== row.month || saved.pos !== row.pos || saved.data !== row.data;
    });
    if (wrong.length || stored.size !== total) throw new Error(`المطابقة فشلت (${wrong.length} طلب مختلف). لم يتم الانتقال، والنظام باقٍ على القديم.`);
    onProgress("تفعيل النظام الجديد…");
    await cloudApi("/api/sales/migration/activate", { method: "POST", body: JSON.stringify({ legacyRevision: revision, count: total }) });
    await clearSalesCache();
    return { count: total, months: summarizeSales(legacy) };
  }

  async function cloudGet(key, defaultValue = null) {
    return key === "salesData" ? readSales(defaultValue) : cloudGetLegacy(key, defaultValue);
  }

  async function cloudGetLegacy(key, defaultValue = null) {
    const result = await readWithRetry(() => cloudApi(`/api/data/${encodeURIComponent(key)}`));
    revisions.set(key, Number(result.revision || 0));
    return rememberSalesSnapshot(key, result.exists ? result.value : defaultValue, Number(result.revision || 0));
  }

  async function cloudSet(key, value, options = {}) {
    if (key === "salesData") {
      const snapshot = value && typeof value === "object" ? salesSnapshots.get(value) : undefined;
      if (snapshot?.table) return writeSalesTable(value, snapshot);
    }
    const payload = { value };
    if (key === "salesData") payload.salesSnapshotVersion = 1;
    if (options.expectedRevision !== undefined) {
      payload.expectedRevision = Number(options.expectedRevision);
    } else if (key === "salesData") {
      if (!salesSnapshots.has(value)) throw conflictError(key);
      payload.expectedRevision = salesSnapshots.get(value);
    } else if (!revisions.has(key) && ["clients", "expensesData", "expenseItems"].includes(key)) {
      // لا نستبدل قائمة كاملة لم تُقرأ أولًا.
      throw conflictError(key);
    } else if (revisions.has(key)) {
      payload.expectedRevision = Number(revisions.get(key));
    }
    try {
      const result = await cloudApi(`/api/data/${encodeURIComponent(key)}`, {
        method: "PUT",
        body: JSON.stringify(payload)
      });
      revisions.set(key, Number(result.revision || 0));
      rememberSalesSnapshot(key, value, Number(result.revision || 0));
      return true;
    } catch (error) {
      if (error && (error.status === 409 || error.data?.error === "REVISION_CONFLICT")) {
        revisions.delete(key);
        if (key === "salesData" && value && typeof value === "object") salesSnapshots.delete(value);
        throw conflictError(key);
      }
      throw error;
    }
  }

  async function saveQuickOrder(payload) {
    const result = await cloudApi("/api/data/salesData/quick-order", {
      method: "POST", body: JSON.stringify(payload)
    });
    if (result?.ok && result.stored) {
      if (Array.isArray(result.clients)) revisions.set("clients", result.clientsRevision);
      return { ...result, salesData: await readSales({}) };
    }
    if (!result?.ok || !result.salesData || typeof result.salesData !== "object" ||
        Array.isArray(result.salesData) || !Number.isSafeInteger(result.revision)) throw new Error("INVALID_QUICK_ORDER_RESPONSE");
    revisions.set("salesData", result.revision);
    rememberSalesSnapshot("salesData", result.salesData, result.revision);
    if (Array.isArray(result.clients) && Number.isSafeInteger(result.clientsRevision)) {
      revisions.set("clients", result.clientsRevision);
    }
    return result;
  }

  async function set(key, value) {
    if (!key || typeof key !== "string") throw new Error("مفتاح التخزين غير صحيح");
    if (LOCAL_ONLY_KEYS.has(key) || !isCloudKey(key)) return localSet(key, value);
    return cloudSet(key, value);
  }

  async function get(key, defaultValue = null) {
    if (!key || typeof key !== "string") throw new Error("مفتاح التخزين غير صحيح");
    if (LOCAL_ONLY_KEYS.has(key) || !isCloudKey(key)) return localGet(key, defaultValue);
    return cloudGet(key, defaultValue);
  }

  async function cloudGetMany(keys, defaults = {}, options = {}) {
    const uniqueKeys = [...new Set(keys.map(k => String(k || "")).filter(key => CLOUD_KEYS.includes(key) || isSalesMonthStorageKey(key)))];
    if (!uniqueKeys.length) return {};
    const result = await readWithRetry(() => cloudApi(`/api/data?keys=${encodeURIComponent(uniqueKeys.join(","))}`));
    const rows = result && result.values && typeof result.values === "object" ? result.values : {};
    const output = {};
    uniqueKeys.forEach(key => {
      const row = rows[key];
      const fallback = Object.prototype.hasOwnProperty.call(defaults, key) ? defaults[key] : null;
      if (row && row.exists) {
        revisions.set(key, Number(row.revision || 0));
        output[key] = rememberSalesSnapshot(key, row.value, Number(row.revision || 0));
      } else {
        revisions.set(key, Number(row?.revision || 0));
        if (options.includeMissing !== false) output[key] = rememberSalesSnapshot(key, fallback, Number(row?.revision || 0));
      }
    });
    return output;
  }

  async function getMany(keys, defaults = {}) {
    if (!Array.isArray(keys)) throw new Error("قائمة مفاتيح القراءة غير صحيحة");
    const uniqueKeys = [...new Set(keys.map(k => String(k || "")).filter(Boolean))];
    if (!cloudEnabled()) {
      const pairs = await Promise.all(uniqueKeys.map(async key => {
        const fallback = Object.prototype.hasOwnProperty.call(defaults, key) ? defaults[key] : null;
        return [key, await localGet(key, fallback)];
      }));
      return Object.fromEntries(pairs);
    }

    const wantsSales = uniqueKeys.includes("salesData");
    const cloudKeys = uniqueKeys.filter(key => isCloudKey(key) && key !== "salesData");
    const localKeysWanted = uniqueKeys.filter(key => !isCloudKey(key));
    const [cloudValues, localPairs, sales] = await Promise.all([
      cloudGetMany(cloudKeys, defaults),
      Promise.all(localKeysWanted.map(async key => {
        const fallback = Object.prototype.hasOwnProperty.call(defaults, key) ? defaults[key] : null;
        try {
          return [key, await localGet(key, fallback)];
        } catch (error) {
          if (LOCAL_PREFERENCE_KEYS.has(key)) {
            console.warn(`تعذر قراءة تفضيل الواجهة ${key}; تم استخدام القيمة الافتراضية.`, error);
            return [key, fallback];
          }
          throw error;
        }
      })),
      wantsSales ? readSales(defaults.salesData ?? null) : null
    ]);
    return Object.assign({}, cloudValues, Object.fromEntries(localPairs), wantsSales ? { salesData: sales } : {});
  }

  async function has(key) {
    const value = await get(key, undefined);
    return value !== undefined;
  }

  async function remove(key) {
    if (!key || typeof key !== "string") throw new Error("مفتاح التخزين غير صحيح");
    // Shared business keys are intentionally not deletable from the browser API.
    // Existing app only removes temporary draft keys, which stay local.
    if (LOCAL_ONLY_KEYS.has(key) || !isCloudKey(key)) return localRemove(key);
    throw new Error("حذف بيانات النظام السحابية مباشرة غير مسموح للحماية من الحذف بالخطأ");
  }

  async function status() {
    if (!cloudEnabled()) {
      const ks = await localKeys();
      return { ok: true, count: ks.length, keys: ks.map(key => ({ key })) };
    }
    return cloudApi("/api/data/status");
  }

  async function keys() {
    if (!cloudEnabled()) return localKeys();
    const remote = await status();
    const cloud = (remote.keys || []).map(x => x.key);
    const local = (await localKeys()).filter(k => LOCAL_ONLY_KEYS.has(k) || LOCAL_PREFERENCE_KEYS.has(k));
    return [...new Set([...cloud, ...local])];
  }

  async function getAll() {
    if (!cloudEnabled()) return localGetAll();

    // Backup is intentionally allowed to be heavier than normal page reads.
    // It discovers monthly partitions, downloads them in batches, then rebuilds
    // one canonical salesData object so all_data.json stays portable forever.
    const [remoteStatus, local] = await Promise.all([status(), localGetAll()]);
    const remoteKeys = (remoteStatus.keys || []).map(x => String(x.key || "")).filter(Boolean);
    const tableSales = await readSalesTable();
    const wanted = [...new Set([...CLOUD_KEYS, ...remoteKeys.filter(isSalesMonthStorageKey)])]
      .filter(key => !tableSales || (key !== "salesData" && !isSalesMonthStorageKey(key)));
    const output = {};
    for (let i = 0; i < wanted.length; i += 20) {
      Object.assign(output, await cloudGetMany(wanted.slice(i, i + 20), {}, { includeMissing: false }));
    }

    const mergedSales = output.salesData && typeof output.salesData === "object" && !Array.isArray(output.salesData)
      ? JSON.parse(JSON.stringify(output.salesData)) : {};
    Object.keys(output).filter(isSalesMonthStorageKey).forEach(storageKey => {
      const monthKey = storageKey.slice("salesData_".length).replace("_", "-");
      const rows = output[storageKey];
      if (
  Array.isArray(rows) &&
  !Array.isArray(mergedSales[monthKey])
) {
  mergedSales[monthKey] = JSON.parse(JSON.stringify(rows));
}
      delete output[storageKey];
    });
    output.salesData = tableSales || mergedSales;

    [...LOCAL_ONLY_KEYS, ...LOCAL_PREFERENCE_KEYS].forEach(key => {
      if (Object.prototype.hasOwnProperty.call(local, key)) output[key] = local[key];
    });
    return output;
  }

  async function getSalesMonth(monthKey, fallbackLegacy = true) {
    const storageKey = salesMonthStorageKey(monthKey);
    const monthRows = await get(storageKey, null);
    if (Array.isArray(monthRows)) return monthRows;
    if (!fallbackLegacy) return [];
    const legacy = await get("salesData", {});
    return Array.isArray(legacy?.[monthKey]) ? legacy[monthKey] : [];
  }

  async function setSalesMonth(monthKey, rows, options = {}) {
    if (!Array.isArray(rows)) throw new Error("بيانات مبيعات الشهر يجب أن تكون قائمة طلبات");
    const storageKey = salesMonthStorageKey(monthKey);
    await set(storageKey, rows);
    if (options.updateLegacy === true) {
      const legacy = await get("salesData", {});
      const next = legacy && typeof legacy === "object" && !Array.isArray(legacy) ? legacy : {};
      next[monthKey] = rows;
      await set("salesData", next);
    }
    return true;
  }

  async function migrateSalesDataToMonthly() {
    const legacy = await get("salesData", {});
    if (!legacy || typeof legacy !== "object" || Array.isArray(legacy)) throw new Error("salesData القديمة غير صالحة");
    const months = Object.keys(legacy).filter(k => /^\d{4}-\d{2}$/.test(k)).sort();
    const result = { months: 0, orders: 0, verified: true };
    for (const monthKey of months) {
      const rows = Array.isArray(legacy[monthKey]) ? legacy[monthKey] : [];
      await setSalesMonth(monthKey, rows);
      const check = await getSalesMonth(monthKey, false);
      if (JSON.stringify(check) !== JSON.stringify(rows)) throw new Error(`فشل التحقق من شهر ${monthKey}`);
      result.months += 1; result.orders += rows.length;
    }
    return result;
  }

  function verifyBackup(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("النسخة الاحتياطية غير صالحة");
    const sales = data.salesData && typeof data.salesData === "object" && !Array.isArray(data.salesData) ? data.salesData : {};
    const months = Object.keys(sales);
    const orders = months.reduce((n, key) => n + (Array.isArray(sales[key]) ? sales[key].length : 0), 0);
    return { ok: true, keys: Object.keys(data).length, months: months.length, orders, clients: Array.isArray(data.clients) ? data.clients.length : 0 };
  }

  async function setMany(dataObject, options = {}) {
    if (!dataObject || typeof dataObject !== "object" || Array.isArray(dataObject)) {
      throw new Error("بيانات الاستيراد يجب أن تكون كائن JSON صحيح");
    }

    if (options.initialOnly && cloudEnabled()) {
      const remote = await status();
      if (Number(remote.count || 0) > 0) {
        const err = new Error("قاعدة البيانات السحابية تحتوي بيانات مسبقًا. تم إيقاف الاستيراد لحمايتها من الاستبدال.");
        err.code = "CLOUD_NOT_EMPTY";
        throw err;
      }
    }

    // تغيير اسم العميلة يعدّل قائمة العملاء وطلباتها معًا في عملية واحدة.
    const salesSnapshot = dataObject.salesData && typeof dataObject.salesData === "object" ? salesSnapshots.get(dataObject.salesData) : undefined;
    if (cloudEnabled() && salesSnapshot?.table && !options.explicitImport) {
      const others = Object.keys(dataObject).filter(key => key !== "salesData" && key !== "clients");
      if (others.length) throw new Error("حفظ مجمّع غير مدعوم");
      if (dataObject.clients && !revisions.has("clients")) throw conflictError("clients");
      await writeSalesTable(dataObject.salesData, salesSnapshot, dataObject.clients ? { clients: dataObject.clients } : {});
      return { success: true, importedKeys: Object.keys(dataObject), importedCount: Object.keys(dataObject).length, skippedKeys: [] };
    }

    const incomingKeys = Object.keys(dataObject);
    const importedKeys = [];
    const skippedKeys = [];

    for (const key of incomingKeys) {
      if (LOCAL_ONLY_KEYS.has(key)) {
        await localSet(key, dataObject[key]);
        importedKeys.push(key);
        continue;
      }
      if (cloudEnabled()) {
        if (!CLOUD_KEYS.includes(key)) {
          skippedKeys.push(key);
          continue;
        }
        let writeOptions = options.initialOnly ? { expectedRevision: 0 } : {};
        if (options.explicitImport && !options.initialOnly && key !== "salesData") {
          await cloudGetLegacy(key, null);
        }
        if (key === "salesData" && options.explicitImport && !options.initialOnly) {
          const current = await cloudGet(key, {});
          if (salesSnapshots.get(current)?.table) {
            await restoreSales(dataObject[key]);
            importedKeys.push(key);
            continue;
          }
          writeOptions = { expectedRevision: salesSnapshots.get(current) };
        }
        await cloudSet(key, dataObject[key], writeOptions);
        importedKeys.push(key);
      } else {
        await localSet(key, dataObject[key]);
        importedKeys.push(key);
      }
    }

    return {
      success: true,
      importedKeys,
      importedCount: importedKeys.length,
      skippedKeys
    };
  }

  async function importAll(dataObject, options = {}) {
    const result = await setMany(dataObject, { ...options, explicitImport: true });
    if (cloudEnabled() && options.initialOnly && dataObject.salesData && typeof dataObject.salesData === "object" && !Array.isArray(dataObject.salesData)) {
      for (const monthKey of Object.keys(dataObject.salesData).filter(k => /^\d{4}-\d{2}$/.test(k))) {
        const rows = Array.isArray(dataObject.salesData[monthKey]) ? dataObject.salesData[monthKey] : [];
        await setSalesMonth(monthKey, rows);
        const check = await getSalesMonth(monthKey, false);
        if (JSON.stringify(check) !== JSON.stringify(rows)) throw new Error(`فشل التحقق من استيراد شهر ${monthKey}`);
      }
    }
    if (cloudEnabled()) {
      const remote = await status();
      result.cloudStoredCount = Number(remote.count || 0);
    }
    return result;
  }

  async function exportAll() {
    return getAll();
  }

  async function importFromFile(file, options = {}) {
    if (!file) throw new Error("لم يتم اختيار ملف");
    const text = await file.text();
    const jsonData = JSON.parse(text);
    if (!jsonData || typeof jsonData !== "object" || Array.isArray(jsonData)) {
      throw new Error("ملف JSON غير صحيح");
    }
    return importAll(jsonData, options);
  }

  async function exportToFile(filename) {
    const data = await exportAll();
    const safeFilename = filename || "all_data.json";
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = safeFilename;
    document.body.appendChild(link);
    link.click();
    setTimeout(() => { URL.revokeObjectURL(url); link.remove(); }, 500);
    return true;
  }

  function countSummary(dataObject) {
    const data = dataObject || {};
    return {
      clients: Array.isArray(data.clients) ? data.clients.length : 0,
      salesMonths: data.salesData && typeof data.salesData === "object" ? Object.keys(data.salesData).length : 0,
      mandoubGroups: data.mandoubOrders && typeof data.mandoubOrders === "object" ? Object.keys(data.mandoubOrders).length : 0,
      expensesMonths: data.expensesData && typeof data.expensesData === "object" ? Object.keys(data.expensesData).length : 0,
      allKeys: Object.keys(data).length
    };
  }

  window.NoshiDB = Object.freeze({
    DB_NAME,
    DB_VERSION,
    STORE_NAME,
    KNOWN_KEYS,
    CLOUD_KEYS: CLOUD_KEYS.slice(),
    LOCAL_ONLY_KEYS,
    LOCAL_PREFERENCE_KEYS,
    openDB,
    set,
    get,
    getMany,
    saveQuickOrder,
    migrateSalesToTable,
    restoreSales,
    compareSales,
    summarizeSales,
    clearSalesCache,
    getSalesMonth,
    setSalesMonth,
    migrateSalesDataToMonthly,
    verifyBackup,
    has,
    remove,
    keys,
    getAll,
    setMany,
    importAll,
    importFromFile,
    exportAll,
    exportToFile,
    countSummary,
    status
  });
})();
