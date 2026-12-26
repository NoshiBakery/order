/* =========================================================
   TIME DISPLAY CONTRACT — NOSHI
   User-facing times must always use the 12-hour clock (ص / م).
   Keep stored date/time values unchanged; format only when displaying.
========================================================= */
/* =========================================================
   FILE: js/order.js
   SOURCE: inline script #1 from order.html
   REFACTOR RULE: extracted in the SAME parser position.
   No business logic, storage key, or execution order changed.
========================================================= */
// إعدادات حجم الخط
  const MIN_FONT_SIZE = 6;
  const MAX_FONT_SIZE = 30;
  const DEFAULT_FONT_SIZE = 16;
  let currentFontSize = DEFAULT_FONT_SIZE;

  // بيانات التطبيق المشتركة من التخزين السحابي
  let salesData = {};
  let clients = [];
  let backupBaseData = {};

  // العناصر الأساسية
  const container = document.getElementById("ordersContainer");
  const clickSound = document.getElementById("clickSound");
  const deleteSound = document.getElementById("deleteSound");
  const currentMonthTitle = document.getElementById("currentMonthTitle");
  const noOrdersMessage = document.getElementById("noOrdersMessage");
  const prevMonthBtn = document.getElementById("prevMonthBtn");
  const nextMonthBtn = document.getElementById("nextMonthBtn");
  
  // تحميل بيانات الصفحة من التخزين السحابي
  async function initStorageData() {
    if (!window.NoshiDB) {
      throw new Error("ملف db.js غير مربوط أو لم يتم تحميله");
    }

    const live = NoshiDB.getMany
      ? await NoshiDB.getMany(["salesData", "clients", "ordersTableFontSize"], {
          salesData: {}, clients: [], ordersTableFontSize: DEFAULT_FONT_SIZE
        })
      : {
          salesData: await NoshiDB.get("salesData", {}),
          clients: await NoshiDB.get("clients", []),
          ordersTableFontSize: await NoshiDB.get("ordersTableFontSize", DEFAULT_FONT_SIZE)
        };

    salesData = live.salesData && typeof live.salesData === "object" && !Array.isArray(live.salesData) ? live.salesData : {};
    clients = Array.isArray(live.clients) ? live.clients : [];
    currentFontSize = parseInt(live.ordersTableFontSize) || DEFAULT_FONT_SIZE;

    // لا نجلب النسخة الكاملة عند فتح الصفحة. النسخة الاحتياطية الكاملة
    // تُقرأ من السحابة فقط عند تنفيذ عملية السداد نفسها.
    backupBaseData = {};

  }

  // حفظ بيانات الطلبات في التخزين السحابي
  async function saveSalesData() {
    await NoshiDB.set("salesData", salesData);
  }

// تعديل حقول الدفع فقط دون إعادة إرسال سجل المبيعات بالكامل.
// تسلسل الطلبات يمنع سباق النقرات؛ إعادة القراءة تُحدّث revision الخاص بـNoshiDB.
let orderPaymentWriteQueue = Promise.resolve();
let pendingOrderPaymentWrites = 0;
let orderPaymentBatchHadError = false;

// حالة مستقلة عن العرض المؤقت: لا تعني هذه الرسالة أن الحفظ نجح.
function showOrderPaymentSaving() {
  let node = document.getElementById("noshiOrderPaymentSaving");
  if (!node) {
    node = document.createElement("div");
    node.id = "noshiOrderPaymentSaving";
    node.setAttribute("role", "status");
    node.setAttribute("aria-live", "polite");
    node.style.cssText = "position:fixed;bottom:16px;left:16px;z-index:9998;background:#343a40;color:white;padding:8px 12px;border-radius:8px;font-size:13px;box-shadow:0 2px 8px #0003";
    document.body.appendChild(node);
  }
  node.textContent = "⏳ جارٍ حفظ تغييرات الدفع…";
}
function hideOrderPaymentSaving() {
  document.getElementById("noshiOrderPaymentSaving")?.remove();
}

function persistOrderPaymentChange(month, index, patch) {
  const order = salesData[month]?.[index];
  if (!order) return Promise.reject(new Error("ORDER_NOT_FOUND"));
  const payload = {
    sourceMonth: month,
    sourceIndex: index,
    orderId: String(order.id || order.orderNumber || order.externalOrderNumber || ""),
    ...patch
  };
  pendingOrderPaymentWrites++;
  showOrderPaymentSaving();
  const task = orderPaymentWriteQueue.catch(() => {}).then(async () => {
    // المحافظة على دعم التخزين المحلي عندما يكون الوضع السحابي معطّلًا.
    if (window.NOSHI_CONFIG?.CLOUD_ENABLED === false) {
      await NoshiDB.set("salesData", salesData);
      return { ok: true };
    }
    if (!window.NoshiAuth || typeof NoshiAuth.api !== "function") {
      throw new Error("خدمة الحفظ غير متاحة");
    }
    const result = await NoshiAuth.api("/api/data/salesData/order-payment", {
      method: "POST", body: JSON.stringify(payload)
    });
    // أعاد الخادم نجاح الحفظ. فشل إعادة القراءة اللاحقة لا يعني فشل الحفظ.
    // ننعش revision في NoshiDB قبل عمليات الحفظ الكامل الأخرى عندما يمكن ذلك.
    if (pendingOrderPaymentWrites === 1) {
      try {
        const latest = await NoshiDB.get("salesData", {});
        if (pendingOrderPaymentWrites === 1 && latest && typeof latest === "object") {
          salesData = latest;
        }
      } catch (refreshError) {
        console.warn("تم حفظ الدفع لكن تعذرت مزامنة نسخة الصفحة:", refreshError);
      }
    }
    return result;
  });
  orderPaymentWriteQueue = task.catch(() => {}).finally(() => {
    pendingOrderPaymentWrites--;
    if (pendingOrderPaymentWrites === 0) hideOrderPaymentSaving();
  });
  return task;
}

function cloneForBackup(data) {
  return JSON.parse(JSON.stringify(data || {}));
}

function createBackupFile(label, baseData = backupBaseData, salesSnapshot = salesData) {
  const allData = cloneForBackup(baseData);

  // نضمن أن النسخة تستخدم آخر بيانات موجودة في الذاكرة بعد التحميل
  allData.salesData = cloneForBackup(salesSnapshot);
  allData.clients = cloneForBackup(clients);

  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");

  const fileName = `${label}_${yyyy}-${mm}-${dd}_${hh}${min}.json`;

  const text = JSON.stringify(allData, null, 2);
  const blob = new Blob([text], { type: "application/json" });

  return new File([blob], fileName, { type: "application/json" });
}

function downloadBackupFiles(beforeFile, afterFile) {
  [beforeFile, afterFile].forEach(file => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
  });
}

  // حفظ حجم الخط كإعداد محلي للجهاز
  async function saveFontSizeToDB() {
    await NoshiDB.set("ordersTableFontSize", currentFontSize.toString());
  }
  // أسماء الشهور العربية
  const monthNames = [
    "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
    "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
  ];

  // متغيرات حالة التطبيق
  let currentDisplayYear = new Date().getFullYear();
  let currentDisplayMonth = new Date().getMonth() + 1;
  let totalOrders = 0;
  let grossSales = 0;
  let netSales = 0;
  let deliveryCost = 0;
  let unpaidAmount = 0;
let clientTransferredNotCheckedAmount = 0;
let clientTransferredNotCheckedCount = 0;
let phraseStripAmount = 0;
let phraseStripQuantity = 0;
let autoUpdateEnabled = true;
  let showingOnlyUnpaidMonthly = false;
  
  // الكرت يُحاسب مثل الشريط تمامًا: لعماد، وخارج الخصم العام.
  const PHRASE_STRIP_NAMES = new Set(["شريط عبارة", "كرت رسالة"]);

function isPhraseStripItem(item) {
  return PHRASE_STRIP_NAMES.has(String(
    item && item.name ? item.name : ""
  ).trim());
}

function getPhraseStripInfo(order) {
  // شريط العبارة مستثنى من الخصم العام؛ يبقى الخصم فقط.
  const generalMultiplier = 1;

  let amount = 0;
  let quantity = 0;

  const items = Array.isArray(order && order.items)
    ? order.items
    : [];

  items.forEach(item => {
    if (!isPhraseStripItem(item)) {
      return;
    }

    const qty = Number(item.qty || 0);
    const price = Number(item.price || 0);

    const itemMultiplier =
      1 - (Number(item.discount || 0) / 100);

    quantity += qty;

    /*
      نحسب مبلغ الشريط الفعلي بعد خصم المنتج
      وبعد الخصم العام للفاتورة.
    */
    amount +=
      qty *
      price *
      itemMultiplier *
      generalMultiplier;
  });

  return {
    quantity,
    amount
  };
}
  
  function getClientPhone(clientName) {
    const client = clients.find(c => c.name === clientName);
    return client && client.phone ? client.phone : null;
  }
  
function sendWhatsAppToClient(clientName, monthKey, orderIndex) {
  const phone = getClientPhone(clientName);
  if (!phone) {
    alert(`⚠️ لا يوجد رقم هاتف مسجل للعميلة: ${clientName}\nالرجاء إضافة الرقم في صفحة العملاء`);
    return;
  }
  
  // تنظيف الرقم
  let cleanPhone = phone.replace(/[^0-9]/g, '');
  if (cleanPhone.startsWith('05')) cleanPhone = '966' + cleanPhone.substring(1);
  if (cleanPhone.startsWith('5')) cleanPhone = '966' + cleanPhone;
  
  // جلب بيانات الطلب
  const monthOrders = salesData[monthKey];
  const order = monthOrders[orderIndex];
  
  const message = `السلام عليكم الله يسعدك💕\nماحولتي حق الطلبية🙏`;
  const encodedMsg = encodeURIComponent(message);
  
  // ✅ الطريقة الذهبية: استخدام عنصر <a> مخفي والضغط عليه برمجياً
  const link = document.createElement('a');
  link.href = `whatsapp://send?phone=${cleanPhone}&text=${encodedMsg}`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  playSound('clickSound');
}

  // دالة لفتح نافذة ضبط الخط
  function openFontSizeModal() {
    const modal = document.getElementById('fontSizeModal');
    modal.style.display = 'flex';
    updateFontSizeDisplay();
    playSound('clickSound');
  }

  // دالة لإغلاق نافذة ضبط الخط
  function closeFontSizeModal() {
    const modal = document.getElementById('fontSizeModal');
    modal.style.display = 'none';
    playSound('clickSound');
  }

  // دالة لتحديث عرض حجم الخط
  function updateFontSizeDisplay() {
    document.getElementById('currentFontSizeDisplay').textContent = currentFontSize;
    
    // تحديث معاينة النص
    const preview = document.getElementById('fontPreview');
    preview.style.fontSize = currentFontSize + 'px';
    
    // تحديث حجم الخط في الجدول مباشرة
    applyFontSizeToTable();
  }

  // دالة لتقليل حجم الخط
  function decreaseFontSize() {
    if (currentFontSize > MIN_FONT_SIZE) {
      currentFontSize--;
      saveFontSize();
      updateFontSizeDisplay();
      playSound('clickSound');
    }
  }

  // دالة لزيادة حجم الخط
  function increaseFontSize() {
    if (currentFontSize < MAX_FONT_SIZE) {
      currentFontSize++;
      saveFontSize();
      updateFontSizeDisplay();
      playSound('clickSound');
    }
  }

  // دالة لإعادة ضبط حجم الخط
  function resetFontSize() {
    currentFontSize = DEFAULT_FONT_SIZE;
    saveFontSize();
    updateFontSizeDisplay();
    playSound('clickSound');
  }

  // دالة لحفظ حجم الخط كإعداد محلي للجهاز
  async function saveFontSize() {
    try {
      await saveFontSizeToDB();
    } catch (error) {
      console.error("فشل حفظ حجم الخط:", error);
    }
  }

  // دالة لتطبيق حجم الخط على الجدول
  function applyFontSizeToTable() {
    const orderBoard = document.querySelector(".order-board");
    const tableCells = document.querySelectorAll("table td, table th");

    tableCells.forEach(cell => {
      cell.style.fontSize = currentFontSize + "px";
    });

    if (orderBoard) {
      orderBoard.style.setProperty("--order-board-font-size", currentFontSize + "px");
      orderBoard.classList.toggle("order-board-large-font", currentFontSize >= 24);
    }

    // Keep the existing client-name sizing behavior outside the order board.
    document.querySelectorAll(".client-name").forEach(name => {
      if (orderBoard && orderBoard.contains(name)) return;
      name.style.fontSize = (currentFontSize + 2) + "px";
    });

    document.querySelectorAll(".action-btn").forEach(button => {
      button.style.fontSize = (currentFontSize - 2) + "px";
    });
  }

  // دالة تشغيل الصوت
  function playSound(id) {
    const sound = document.getElementById(id);
    if (sound) {
      sound.currentTime = 0;
      sound.play();
    }
  }

  function getMonthlyOrderEntries(monthKey, data = salesData) {
    const entries = [];
    for (const [sourceMonth, orders] of Object.entries(data)) {
      if (!Array.isArray(orders)) continue;
      orders.forEach((order, index) => {
        if (order && getOrderDisplayMonth(order, sourceMonth) === monthKey) {
          entries.push({ order, sourceMonth, index });
        }
      });
    }
    return entries;
  }

  function loadData() {
    // مسح محتوى الطلبات فقط (لا تمسح عناصر التحكم)
    container.innerHTML = '';
    
    // تحديث عنوان الشهر
    currentMonthTitle.textContent = `${monthNames[currentDisplayMonth - 1]} ${currentDisplayYear}`;
    
    // ✅ التحقق من التحديث التلقائي فقط إذا كان مفعلاً
    if (autoUpdateEnabled) {
      checkMonthAutoUpdate();
    }

    const monthKey = `${currentDisplayYear}-${currentDisplayMonth.toString().padStart(2, '0')}`;
    const monthEntries = getMonthlyOrderEntries(monthKey);
    const originalMonthOrders = monthEntries.map(entry => entry.order);

    // إعادة تعيين الإحصائيات
    totalOrders = 0;
    grossSales = 0;
    netSales = 0;
    deliveryCost = 0;
    unpaidAmount = 0;
clientTransferredNotCheckedAmount = 0;
clientTransferredNotCheckedCount = 0;
phraseStripAmount = 0;
phraseStripQuantity = 0;

    // حساب الإحصائيات
originalMonthOrders.forEach(order => {
  const stripInfo = getPhraseStripInfo(order);

  phraseStripAmount += stripInfo.amount;
  phraseStripQuantity += stripInfo.quantity;

  const filteredItems = order.items.filter(
    item => item.name !== "مندوب"
  );
      const orderGross = filteredItems.reduce((sum, item) => sum + (item.qty * item.price), 0);
      grossSales += orderGross;

      const deliveryCostItem = order.items.find(item => item.name === "مندوب");
      const deliveryAmount = deliveryCostItem ? (deliveryCostItem.qty * deliveryCostItem.price) : 0;
      netSales += (parseFloat(order.totalAfter) - deliveryAmount);

      if (deliveryCostItem) {
        deliveryCost += deliveryAmount;
      }

      if (order.paymentMethod === "transfer" && !order.paidByEmad) {
        unpaidAmount += parseFloat(order.totalAfter);
      }
	  // ✅ العميل محوّل + ما عليها تشيك بوكس (غير مُقفَل عندك)
if (
  order.paymentMethod === "transfer" &&
  order.transferred === true &&
  !order.paidByEmad
) {
  clientTransferredNotCheckedCount++;
  clientTransferredNotCheckedAmount += parseFloat(order.totalAfter || 0);
}
    });

    totalOrders = originalMonthOrders.length;

    // تحديث عداد الطلبات غير المحولة هنا - قبل displayOrders
    updateUnpaidOrdersCount();

    // رسالة إذا ما فيه طلبات
    if (originalMonthOrders.length === 0) {
      noOrdersMessage.style.display = "block";
    } else {
      noOrdersMessage.style.display = "none";
    }

    displayOrders(monthEntries);
	updateTodayDeliverySummaryUI();
    
    // تطبيق حجم الخط بعد تحميل البيانات
    setTimeout(() => {
      applyFontSizeToTable();
    }, 50);
  }

  // التاريخ والوقت في الجدول فقط: عرض 12 ساعة، دون تحويل توقيت أو تغيير القيمة المخزنة.
  function formatOrderTableDate(value) {
    if (value == null || value === "") return "-";
    const raw = String(value).trim();
    const match = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::\d{2})?)?$/);
    if (!match) return raw;
    const [, year, month, day, hourText, minuteText] = match;
    const date = `${year}/${month.padStart(2, '0')}/${day.padStart(2, '0')}`;
    if (hourText === undefined) return date;
    const hour = Number(hourText);
    if (hour > 23 || Number(minuteText) > 59) return raw;
    return `${date} ${hour >= 12 ? 'م' : 'ص'} ${hour % 12 || 12}:${minuteText}`;
  }

  // مكوّن موحد لعرض الطلبات العادية والطلبات غير المحوّلة.
  // يعتمد على عناصر Grid مستقلة عن تنسيقات HTML table العامة في الصفحة.
  function renderOrderBoard(entries, options = {}) {
    const newestFirst = options.newestFirst === true;
    const visibleEntries = newestFirst
      ? [...entries].reverse().map((entry, index) => ({
          ...entry,
          displaySequence: entries.length - index
        }))
      : entries.map((entry, index) => ({
          ...entry,
          displaySequence: index + 1
        }));

    const rows = visibleEntries.map(({ order, sourceMonth, index, displaySequence }) => {
      const orderDate = formatOrderTableDate(order.date);
      const dateParts = orderDate.match(/^(\d{4}\/\d{2}\/\d{2})\s+([مص])\s+(.+)$/);
      const orderDateMarkup = dateParts
        ? `<span class="order-board-date-value" dir="ltr">${escapePaymentHtml(dateParts[1])}</span><span class="order-board-date-time"><span class="order-board-date-period" dir="rtl">${escapePaymentHtml(dateParts[2])}</span><bdi class="order-board-date-clock" dir="ltr">${escapePaymentHtml(dateParts[3])}</bdi></span>`
        : `<bdi class="order-board-date-value" dir="ltr">${escapePaymentHtml(orderDate)}</bdi>`;
      const totalAfter = parseFloat(order.totalAfter);
      const paymentMethod = order.paymentMethod || "not-set";
      const paymentClass = paymentMethod === "transfer"
        ? (order.transferred ? "payment-transfer" : "payment-transfer-pending")
        : paymentMethod === "cash" ? "payment-cash" : "payment-not-set";

      const paymentText = paymentMethod === "transfer"
        ? (order.transferred ? "تم التحويل" : "لم يتم التحويل")
        : paymentMethod === "cash" ? "كاش" : "غير محدد";

      return `
        <article
          class="order-board-row order-quick-row ${paymentClass}"
          data-order-month="${escapePaymentHtml(sourceMonth)}"
          data-order-index="${index}"
          data-order-sequence="${displaySequence}"
          tabindex="0"
          aria-label="طلب رقم ${displaySequence} للعميل ${escapePaymentHtml(order.client || "—")}"
        >
          <div class="order-board-cell order-board-paid">
            <input
              type="checkbox"
              class="checkbox"
              aria-label="مسدد من عماد"
              ${order.paidByEmad ? "checked" : ""}
              onchange="updatePaymentStatus('${sourceMonth}', ${index}, this.checked, event)"
            >
          </div>
          <div class="order-board-cell order-board-sequence">${displaySequence}</div>
          <div class="order-board-cell order-board-client client-name">${escapePaymentHtml(order.client || "—")}</div>
          <div class="order-board-cell order-board-date">${orderDateMarkup}</div>
          <div class="order-board-cell order-board-amount"><bdi dir="ltr"><span dir="rtl">ريال</span>&nbsp;<span dir="ltr">${totalAfter.toFixed(2)}</span></bdi></div>
          <div class="order-board-cell order-board-payment">
            <span class="order-board-payment-badge">${paymentText}</span>
          </div>
        </article>`;
    }).join("");

    return `
      <section class="order-board" aria-label="${newestFirst ? "سجل الطلبات" : "الطلبات غير المحوّلة"}">
        <div class="order-board-header" aria-hidden="true">
          <span class="order-board-heading order-board-heading-paid"></span>
          <span class="order-board-heading order-board-heading-sequence">#</span>
          <span class="order-board-heading order-board-heading-client">العميل</span>
          <span class="order-board-heading order-board-heading-date">التاريخ</span>
          <span class="order-board-heading order-board-heading-amount">المبلغ</span>
          <span class="order-board-heading order-board-heading-payment">الدفع</span>
        </div>
        <div class="order-board-list">${rows}</div>
      </section>`;
  }

  // عرض الطلبات في سجل الشهر.
  function displayOrders(monthEntries) {
    let html = renderOrderBoard(monthEntries, { newestFirst: true });

    // ملخص مبيعات الشهر
    html += `
      <div class="orange-line"></div>
      <section class="order-sales-summary order-sales-summary-month">
        <h3 class="order-sales-summary-title">ملخص مبيعات الشهر</h3>

        <div class="order-sales-summary-grid">
          <div class="order-sales-summary-card tone-orange">
            <div class="order-sales-summary-label">عدد الطلبات</div>
            <div class="order-sales-summary-value">${totalOrders}</div>
          </div>

          <div class="order-sales-summary-card tone-green">
            <div class="order-sales-summary-label">إجمالي المبيعات</div>
            <div class="order-sales-summary-value">${grossSales.toFixed(2)} ريال</div>
          </div>

          <div class="order-sales-summary-card tone-orange">
            <div class="order-sales-summary-label">صافي المبيعات</div>
            <div class="order-sales-summary-value">${netSales.toFixed(2)} ريال</div>
          </div>

          <div class="order-sales-summary-card tone-blue">
            <div class="order-sales-summary-label">تكاليف التوصيل</div>
            <div class="order-sales-summary-value">${deliveryCost.toFixed(2)} ريال</div>
          </div>

          <div class="order-sales-summary-card tone-red">
            <div class="order-sales-summary-label">المبالغ المحولة والغير محولة</div>
            <div class="order-sales-summary-value">${unpaidAmount.toFixed(2)} ريال</div>
          </div>

          <div class="order-sales-summary-card tone-purple">
            <div class="order-sales-summary-label">المبالغ المحولة من العملاء</div>
            <div class="order-sales-summary-value">${clientTransferredNotCheckedAmount.toFixed(2)} ريال</div>
            <div class="order-sales-summary-meta">عددها: ${clientTransferredNotCheckedCount}</div>
          </div>

          <div class="order-sales-summary-card tone-purple order-sales-summary-ribbon">
            <div class="order-sales-summary-label">🎀 مبالغ الشريط والكرت — عماد</div>
            <div class="order-sales-summary-value">${phraseStripAmount.toFixed(2)} ريال</div>
            <div class="order-sales-summary-meta">العدد: ${phraseStripQuantity}</div>
          </div>
        </div>
      </section>
    `;

    container.innerHTML = html;

    // تطبيق حجم الخط بعد عرض مكوّن الطلبات.
    setTimeout(() => {
      applyFontSizeToTable();
    }, 50);
  }

  // تحديث عنوان الشهر
  function updateMonthTitle() {
    currentMonthTitle.textContent = `${monthNames[currentDisplayMonth - 1]} ${currentDisplayYear}`;
  }

  // التحقق من التحديث التلقائي للشهر - معدلة
  function checkMonthAutoUpdate() {
    const now = new Date();
    const isNewMonth = now.getDate() === 1 && 
                      (now.getMonth() + 1 !== currentDisplayMonth || 
                       now.getFullYear() !== currentDisplayYear);
    
    // فقط إذا كان المستخدم يشهر الشهر الحالي، نحدث تلقائياً
    const isCurrentMonth = currentDisplayMonth === (now.getMonth() + 1) && 
                          currentDisplayYear === now.getFullYear();
    
    if (isNewMonth && isCurrentMonth) {
      currentDisplayMonth = now.getMonth() + 1;
      currentDisplayYear = now.getFullYear();
      showMessage(`تم التحديث تلقائياً لشهر ${monthNames[currentDisplayMonth - 1]}`);
    }
  }

  // دالة للتبديل بين التبويبات
  function switchTab(tabName, sourceButton) {
    // إخفاء جميع المحتويات
    document.querySelectorAll('.tab-content').forEach(tab => {
      tab.classList.remove('active');
    });
    
    // إزالة النشاط من جميع الأزرار
    document.querySelectorAll('.order-view-tab-btn').forEach(btn => {
      btn.classList.remove('active');
    });
    
    // إظهار المحتوى المحدد وإضافة النشاط للزر
    document.getElementById(tabName + 'Tab').classList.add('active');
    if (sourceButton) sourceButton.classList.add('active');
    
    // ✅ التحكم في إظهار زر الفلترة
    const filterBtn = document.getElementById('filterUnpaidBtn');
    if (filterBtn) {
      if (tabName === 'monthly') {
        // إظهار الزر في تبويب طلبات الشهر
        filterBtn.style.display = 'block';
        // إعادة تعيين الفلترة إذا كنا في وضع الفلترة
        if (showingOnlyUnpaidMonthly) {
          filterUnpaidMonthlyOrders();
        }
      } else {
        // إخفاء الزر في التبويبات الأخرى
        filterBtn.style.display = 'none';
        // إعادة تعيين حالة الفلترة
        if (showingOnlyUnpaidMonthly) {
          showingOnlyUnpaidMonthly = false;
          document.getElementById("openBulkPayModalBtn")?.removeAttribute("hidden");
          // إعادة تعيين نص الزر
          filterBtn.innerHTML = "⚠️ عرض الطلبات غير المحولة (<span id=\"unpaidCountText\" style=\"color:#ffeb3b; font-weight:bold;\">0</span>)";
          filterBtn.style.background = "#c0392b";
        }
      }
    }
    
    // إذا كان التبويب هو الطلبات القادمة، نحمله
    if (tabName === 'upcoming') {
      loadUpcomingOrders();
    }
  }

  // دالة لتحميل وعرض الطلبات القادمة
  async function loadUpcomingOrders() {
    const container = document.getElementById('upcomingOrdersContainer');
    const noMessage = document.getElementById('noUpcomingMessage');
    
    container.innerHTML = '';
    
    // جمع جميع الطلبات من جميع الأشهر
    const allOrders = [];
    
    Object.keys(salesData).forEach(monthKey => {
      salesData[monthKey].forEach((order, index) => {
        const slots = Array.isArray(order.deliveries) && order.deliveries.length ? order.deliveries : null;
        if (slots) {
          slots.forEach((slot, deliveryIndex) => {
            if (!slot.deliveryDate) return;
            allOrders.push({
              ...order,
              deliveryDate: slot.deliveryDate,
              mandoub: slot.mandoub || slot.deliveryPerson || null,
              delivered: !!slot.delivered,
              deliveryPaid: !!slot.deliveryPaid,
              deliveryItems: Array.isArray(slot.items) ? slot.items : [],
              monthKey,
              originalIndex: index,
              deliveryIndex
            });
          });
          return;
        }
        // طلب قديم بلا موعد: لا يظهر في القادمة، ولا نغيّر بياناته لمجرد فتح الصفحة.
        if (!order.deliveryDate) return;
        allOrders.push({ ...order, monthKey, originalIndex: index, deliveryIndex: -1 });
      });
    });
    
    // ترتيب الطلبات حسب وقت التسليم (من الأقرب إلى الأبعد)
    allOrders.sort((a, b) => new Date(a.deliveryDate) - new Date(b.deliveryDate));
    
    // فلترة فقط الطلبات اللي لم يتم تسليمها بعد
    const upcomingOrders = allOrders.filter(order => !order.delivered);
    
    if (upcomingOrders.length === 0) {
      noMessage.style.display = 'block';
      container.style.display = 'none';
      return;
    }
    
    noMessage.style.display = 'none';
    container.style.display = 'block';
    
    // تصنيف الطلبات حسب الفترة الزمنية
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    
    const nextWeek = new Date(now);
    nextWeek.setDate(nextWeek.getDate() + 7);
    nextWeek.setHours(0, 0, 0, 0);
    
    const todayOrders = [];
    const tomorrowOrders = [];
    const thisWeekOrders = [];
    const futureOrders = [];
    
    upcomingOrders.forEach(order => {
      const deliveryDate = new Date(order.deliveryDate);
      
      if (deliveryDate.toDateString() === now.toDateString()) {
        todayOrders.push(order);
      } else if (deliveryDate.toDateString() === tomorrow.toDateString()) {
        tomorrowOrders.push(order);
      } else if (deliveryDate < nextWeek) {
        thisWeekOrders.push(order);
      } else {
        futureOrders.push(order);
      }
    });
    
    // عرض الطلبات حسب التصنيف
    if (todayOrders.length > 0) {
      container.innerHTML += `<h3 style="color: #e74c3c; margin: 20px 0 10px; font-size: 1.3em;">📅 اليوم</h3>`;
      todayOrders.forEach(order => renderUpcomingOrder(order, container));
    }
    
    if (tomorrowOrders.length > 0) {
      container.innerHTML += `<h3 style="color: #e67e22; margin: 20px 0 10px; font-size: 1.3em;">📅 غداً</h3>`;
      tomorrowOrders.forEach(order => renderUpcomingOrder(order, container));
    }
    
    if (thisWeekOrders.length > 0) {
      container.innerHTML += `<h3 style="color: #f39c12; margin: 20px 0 10px; font-size: 1.3em;">📅 خلال الأسبوع</h3>`;
      thisWeekOrders.forEach(order => renderUpcomingOrder(order, container));
    }
    
    if (futureOrders.length > 0) {
      container.innerHTML += `<h3 style="color: #3498db; margin: 20px 0 10px; font-size: 1.3em;">📅 مستقبلاً</h3>`;
      futureOrders.forEach(order => renderUpcomingOrder(order, container));
    }
    
  }

  // دالة لعرض طلب فردي في قائمة الطلبات القادمة
  function renderUpcomingOrder(order, container) {
    const deliveryDate = new Date(order.deliveryDate);
    const now = new Date();
    const timeDiff = deliveryDate - now;
    
    // حساب الوقت المتبقي
    const days = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((timeDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
    
    let countdownText = '';
    if (order.delivered) {
      countdownText = '✅ تم التسليم';
    } else if (timeDiff <= 0) {
      countdownText = '⏰ انتهى وقت التسليم';
    } else if (days > 0) {
      countdownText = `⏳ متبقي: ${days} يوم ${hours} ساعة`;
    } else if (hours > 0) {
      countdownText = `⏳ متبقي: ${hours} ساعة ${minutes} دقيقة`;
    } else {
      countdownText = `⏳ متبقي: ${minutes} دقيقة`;
    }
    
    const orderDiv = document.createElement('div');
    orderDiv.className = `upcoming-order ${order.delivered ? 'delivered' : ''}`;
    orderDiv.innerHTML = `
      <div class="order-header">
        <div class="client-name ${order.delivered ? 'delivered' : 'pending'}">
          ${noshiEsc(order.client)}
        </div>
<div class="delivery-time">
  <span class="delivery-time-label">موعد التسليم</span>
  <strong>${deliveryDate.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { weekday:'long' })} <bdi dir="ltr">${deliveryDate.getFullYear()}/${String(deliveryDate.getMonth()+1).padStart(2,'0')}/${String(deliveryDate.getDate()).padStart(2,'0')}</bdi></strong>
  <span class="delivery-time-clock"><bdi dir="ltr">${deliveryDate.getHours() >= 12 ? 'م' : 'ص'} ${deliveryDate.getHours() % 12 || 12}:${String(deliveryDate.getMinutes()).padStart(2,'0')}</bdi></span>
</div>
      </div>
      
      <div class="order-info">
        <div>المبلغ: ${order.totalAfter} ريال</div>
        <div>طريقة الدفع: ${getPaymentMethodDisplay(order)}</div>
        <div>المندوب: ${noshiEsc(order.mandoub || 'غير محدد')}</div>
      </div>
      
      <div class="countdown ${order.delivered ? 'delivered' : (timeDiff <= 2 * 60 * 60 * 1000 ? 'urgent' : '')}">
        ${countdownText}
      </div>
      
      <div class="order-actions">
        <button class="action-btn details-btn" onclick="playSound('clickSound'); showDetails('${order.monthKey}', ${order.originalIndex}, event)">
          عرض الفاتورة
        </button>
        <button class="action-btn edit-btn" onclick="editDeliveryTime('${order.monthKey}', ${order.originalIndex}, ${order.deliveryIndex ?? -1})">
          تعديل الوقت
        </button>
        <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
          <input type="checkbox" class="delivery-checkbox" 
            ${order.delivered ? 'checked' : ''}
            onchange="toggleDeliveryStatus('${order.monthKey}', ${order.originalIndex}, this.checked, ${order.deliveryIndex ?? -1})">
          ${order.delivered ? 'تم التسليم ✅' : 'تسليم'}
        </label>
      </div>
    `;
    
    container.appendChild(orderDiv);
  }

  // دالة لتعديل وقت التسليم
  function editDeliveryTime(monthKey, index, deliveryIndex = -1) {
    const parent = salesData[monthKey][index];
    const slot = deliveryIndex >= 0 && Array.isArray(parent?.deliveries) ? parent.deliveries[deliveryIndex] : null;
    const order = slot || parent;
    
    const modal = document.createElement('div');
    modal.id = 'deliveryTimeModal';
    modal.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      background: rgba(0,0,0,0.5); display: flex; justify-content: center;
      align-items: center; z-index: 10000;
    `;
    
    modal.innerHTML = `
      <div style="background: white; padding: 20px; border-radius: 10px; width: 90%; max-width: 400px;">
        <h3 style="margin-top: 0; color: #e67e22;">تعديل وقت التسليم</h3>
        
        <label style="display: block; margin: 15px 0 5px;">وقت التسليم الجديد:</label>
        <input type="datetime-local" id="newDeliveryTime" 
               value="${order.deliveryDate ? order.deliveryDate.replace(' ', 'T') : new Date().toISOString().slice(0, 16)}" 
               style="width: 100%; padding: 10px; border: 1px solid #ddd; border-radius: 5px;">
        
        <div style="display: flex; gap: 10px; margin-top: 20px;">
          <button id="cancelDeliveryBtn" style="flex: 1; padding: 10px; background: #e74c3c; color: white; border: none; border-radius: 5px; cursor: pointer;">
            إلغاء
          </button>
          <button id="saveDeliveryBtn" style="flex: 1; padding: 10px; background: #27ae60; color: white; border: none; border-radius: 5px; cursor: pointer;">
            حفظ
          </button>
        </div>
      </div>
    `;
    
    document.body.appendChild(modal);

    document.getElementById('cancelDeliveryBtn').addEventListener('click', function() {
      document.getElementById('deliveryTimeModal').remove();
    });

    document.getElementById('saveDeliveryBtn').addEventListener('click', function() {
      saveDeliveryTime(monthKey, index, deliveryIndex);
    });

    modal.addEventListener('click', function(e) {
      if (e.target === modal) {
        modal.remove();
      }
    });
  }

async function saveDeliveryTime(monthKey, index, deliveryIndex = -1) {
  const newTime = document.getElementById('newDeliveryTime').value;
  const parent = salesData[monthKey][index];
  if (deliveryIndex >= 0 && Array.isArray(parent?.deliveries) && parent.deliveries[deliveryIndex]) {
    parent.deliveries[deliveryIndex].deliveryDate = newTime.replace('T', ' ');
    if (deliveryIndex === 0) parent.deliveryDate = parent.deliveries[deliveryIndex].deliveryDate;
  } else {
    parent.deliveryDate = newTime.replace('T', ' ');
  }

  try {
    await saveSalesData();
  } catch (error) {
    console.error("فشل حفظ وقت التسليم:", error);
    showMessage("❌ حدث خطأ أثناء حفظ وقت التسليم");
    return;
  }

  var modal = document.getElementById('deliveryTimeModal');
  if (modal) modal.remove();

  await loadUpcomingOrders();
  updateTodayDeliverySummaryUI();
  showMessage('تم تحديث وقت التسليم بنجاح');
}

  // دالة لتغيير حالة التسليم
async function toggleDeliveryStatus(monthKey, index, isDelivered, deliveryIndex = -1) {
  const parent = salesData[monthKey][index];
  if (deliveryIndex >= 0 && Array.isArray(parent?.deliveries) && parent.deliveries[deliveryIndex]) {
    parent.deliveries[deliveryIndex].delivered = isDelivered;
    if (deliveryIndex === 0) parent.delivered = isDelivered;
  } else {
    parent.delivered = isDelivered;
  }

  try {
    await saveSalesData();
  } catch (error) {
    console.error("فشل حفظ حالة التسليم:", error);
    showMessage("❌ حدث خطأ أثناء حفظ حالة التسليم");
    return;
  }

  updateTodayDeliverySummaryUI();
  await loadUpcomingOrders();
  showMessage(isDelivered ? 'تم تسليم الطلب بنجاح' : 'تم إلغاء حالة التسليم');
}

  function changeMonth(offset) {
    if (showingOnlyUnpaidMonthly) {
      showingOnlyUnpaidMonthly = false;
      document.getElementById("openBulkPayModalBtn")?.removeAttribute("hidden");
      const filterBtn = document.getElementById("filterUnpaidBtn");
      if (filterBtn) {
        filterBtn.innerHTML = '⚠️ عرض الطلبات غير المحولة (<span id="unpaidCountText" style="color:#ffeb3b; font-weight:bold;">0</span>)';
        filterBtn.style.background = "#e74c3c";
      }
    }
    autoUpdateEnabled = false;
    
    currentDisplayMonth += offset;
    
    if (currentDisplayMonth > 12) {
      currentDisplayMonth = 1;
      currentDisplayYear++;
    } else if (currentDisplayMonth < 1) {
      currentDisplayMonth = 12;
      currentDisplayYear--;
    }
    
    loadData();
  }

  // عرض رسالة للمستخدم
  function showMessage(text) {
    const msg = document.createElement('div');
    msg.style.position = 'fixed';
    msg.style.top = '20px';
    msg.style.left = '50%';
    msg.style.transform = 'translateX(-50%)';
    msg.style.backgroundColor = '#27ae60';
    msg.style.color = 'white';
    msg.style.padding = '10px 20px';
    msg.style.borderRadius = '5px';
    msg.style.zIndex = '1000';
    msg.textContent = text;
    
    document.body.appendChild(msg);
    
    setTimeout(() => {
      document.body.removeChild(msg);
    }, 3000);
  }

  // تحديث حالة الدفع
async function updatePaymentStatus(month, index, isChecked, event) {
  playSound('clickSound');
  const order = salesData[month]?.[index];
  if (!order) return;
  // لا نعطّل مربع الاختيار أثناء الشبكة؛ تُرسل النقرات بترتيبها.
  const previousPaid = !!order.paidByEmad;
  const previousCheckbox = order.checkboxStatus;
  order.paidByEmad = isChecked;
  order.checkboxStatus = isChecked;

  try {
    await persistOrderPaymentChange(month, index, {
      mode: "paidByEmad",
      paidByEmad: isChecked,
      expectedPaidByEmad: previousPaid
    });
    // إظهار أحدث حالة مؤكدة فقط؛ لا تعيد رسم الجدول وسط نقرات معلّقة.
    if (pendingOrderPaymentWrites <= 1) {
      changeMonth(0);
      if (orderPaymentBatchHadError) {
        showMessage("⚠️ بعض تغييرات الدفع لم تُحفظ؛ عُرضت حالة الخادم");
        orderPaymentBatchHadError = false;
      }
    }
  } catch (error) {
    orderPaymentBatchHadError = true;
    console.error("فشل حفظ حالة الدفع:", error);
    // قد يكون هناك تعديل أحدث في طابور الحفظ؛ لا تكتب فوقه بحالة قديمة.
    if (pendingOrderPaymentWrites <= 1) {
      try {
        const latest = await NoshiDB.get("salesData", {});
        if (pendingOrderPaymentWrites <= 1) {
          salesData = latest;
          changeMonth(0);
        }
      } catch (refreshError) {
        console.error("فشل إعادة تحميل حالة الدفع:", refreshError);
        // عند عدم إمكان معرفة حالة الخادم لا نؤكد الحفظ.
        if (pendingOrderPaymentWrites <= 1) {
          order.paidByEmad = previousPaid;
          order.checkboxStatus = previousCheckbox;
          changeMonth(0);
        }
      }
      orderPaymentBatchHadError = false;
      showMessage("❌ تعذر تأكيد الحفظ؛ راجع حالة الطلب بعد تحديث الصفحة");
    }
  }
}

  // الطلب المحذوف لا يبقى مفتوحًا للتعديل في صفحة المنتجات.
  // لو تعذر المسح فالحذف نفسه ناجح، وصفحة المنتجات تتأكد من وجود الطلب عند الفتح.
  async function clearEditingMarkFor(order) {
    try {
      const mark = await NoshiDB.get("editingOrder", null);
      if (mark && quickOrderIdentity(mark.order) === quickOrderIdentity(order)) await NoshiDB.remove("editingOrder");
    } catch (error) {
      console.warn("تعذر مسح علامة التعديل:", error);
    }
  }

  // حذف الطلب
  function deleteOrder(monthKey, orderIndex, event) {
    event.preventDefault();
    event.stopPropagation();
    if (pendingOrderPaymentWrites) return showMessage("انتظر اكتمال حفظ الدفع ثم أعد المحاولة");
    const order = salesData[monthKey]?.[orderIndex];
    if (!order) return;
    const baseline = JSON.parse(JSON.stringify(order));
    const confirmModal = document.createElement('div');
    confirmModal.className = 'noshi-delete-overlay';
    confirmModal.setAttribute('role', 'presentation');
    confirmModal.innerHTML = `
      <section class="noshi-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="noshiDeleteTitle" aria-describedby="noshiDeleteDescription">
        <div class="noshi-delete-icon" aria-hidden="true">🗑️</div>
        <h2 id="noshiDeleteTitle">تأكيد حذف الطلب</h2>
        <p id="noshiDeleteDescription">هل تريد حذف طلب العميل التالي؟</p>
        <div class="noshi-delete-client">
          <span class="noshi-delete-client-label">اسم العميل</span>
          <strong id="noshiDeleteClientName"></strong>
        </div>
        <p class="noshi-delete-warning">يمكن استرجاعه من صفحة «البيانات والنسخ».</p>
        <div class="noshi-delete-actions">
          <button id="cancelBtn" type="button">إلغاء</button>
          <button id="confirmBtn" type="button">حذف الطلب</button>
        </div>
      </section>
    `;

    document.body.appendChild(confirmModal);
    confirmModal.querySelector('#noshiDeleteClientName').textContent = String(order.client || "عميل غير محدد");
    confirmModal.querySelector('#cancelBtn').focus();

    document.getElementById('cancelBtn').addEventListener('click', function() {
      document.body.removeChild(confirmModal);
    });

document.getElementById('confirmBtn').addEventListener('click', function() {
  document.body.removeChild(confirmModal);

  setTimeout(async function() {
    playSound('deleteSound');

    try {
      if (pendingOrderPaymentWrites) throw new Error("PAYMENT_WRITE_PENDING");
      const latest = await NoshiDB.get("salesData", {});
      const target = findQuickOrder(latest, monthKey, baseline);
      if (!target || JSON.stringify(target.order) !== JSON.stringify(baseline)) throw new Error("ORDER_CHANGED");
      latest[monthKey].splice(target.index, 1);
      if (!latest[monthKey].length) delete latest[monthKey];
      await NoshiDB.set("salesData", latest);
      await clearEditingMarkFor(baseline);
      salesData = latest;
      changeMonth(0);
    } catch (error) {
      console.error("فشل حذف الطلب:", error);
      showMessage("❌ لم يتأكد الحذف؛ حدّث الصفحة وراجع الطلب");
    }
  }, 300);
});
  }
  
  function escapePaymentHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// نافذة إجراءات الصف: لا تتداخل مع أزرار الجدول الحالية.
function quickOrderIdentity(order) {
  return String(order?.id || order?.orderNumber || order?.externalOrderNumber || "");
}

function findQuickOrder(data, sourceMonth, original) {
  const rows = data[sourceMonth] || [];
  const id = quickOrderIdentity(original);
  const matches = rows.map((order, index) => ({ order, index })).filter(({ order }) =>
    id ? quickOrderIdentity(order) === id : JSON.stringify(order) === JSON.stringify(original));
  return matches.length === 1 ? matches[0] : null;
}

// Rename the existing customer, never relink to a different customer by a new name.
function renameQuickClient(data, customerRows, current, name) {
  const hasId = value => value != null && String(value) !== "";
  const sameId = (a,b) => hasId(a) && hasId(b) && String(a) === String(b);
  const matches = customerRows.filter(c => hasId(current.clientId) ? sameId(c.id,current.clientId) : c.name === current.client);
  if (matches.length !== 1 || !hasId(matches[0].id) || customerRows.some(c => c !== matches[0] && c.name === name)) throw new Error("CLIENT_RENAME_AMBIGUOUS");
  const owner = matches[0], oldName = owner.name;
  const changed = oldName !== name;
  const uniqueOldName = customerRows.filter(c => c.name === oldName).length === 1;
  for (const rows of Object.values(data)) {
    if (!Array.isArray(rows)) continue;
    for (const order of rows) {
      if (!order) continue;
      if (sameId(order.clientId,owner.id) || (!hasId(order.clientId) && uniqueOldName && order.client === oldName)) {
        order.client = name;
        order.clientId = owner.id;
      }
    }
  }
  current.client = name;
  current.clientId = owner.id;
  owner.name = name;
  return {changed};
}

function openQuickOrder(sourceMonth, index) {
  if (document.getElementById("orderQuickDialog")) return;
  if (pendingOrderPaymentWrites) return showMessage("انتظر اكتمال حفظ الدفع ثم أعد المحاولة");
  const order = salesData[sourceMonth]?.[index];
  if (!order) return showMessage("لم يتم العثور على الطلب؛ حدّث الصفحة");
  const baseline = JSON.parse(JSON.stringify(order));
  const esc = escapePaymentHtml;
  const number = order.externalOrderNumber ? String(order.externalOrderNumber).padStart(4, "0") : (order.id || order.orderNumber || "غير متوفر");
  const method = ["cash", "transfer", "not-set"].includes(order.paymentMethod) ? order.paymentMethod : "not-set";
  const needsTransferReminder = method === "transfer" && !order.transferred;
  const slots = Array.isArray(order.deliveries) ? order.deliveries : [];
  const dialog = document.createElement("dialog");
  dialog.id = "orderQuickDialog";
  dialog.className = "order-quick-dialog";
  dialog.setAttribute("aria-labelledby", "orderQuickTitle");
  dialog.innerHTML = `
    <header class="nm-header">
      <div>
        <span class="nm-kicker">🧁 NOSHI · الطلب <bdi dir="ltr">#${esc(number)}</bdi></span>
        <h2 class="nm-title" id="orderQuickTitle">${esc(order.client || "عميلة غير محددة")}</h2>
        <span class="nm-date"><bdi dir="ltr">${esc(formatOrderTableDate(order.date))}</bdi></span>
      </div>
      <button type="button" class="nm-close" data-quick="close" aria-label="إغلاق">×</button>
    </header>
    <div class="nm-body">
      <div class="nm-overview">
        <div>
          <span class="nm-total-label">إجمالي الطلب</span>
          <strong class="nm-total-value" dir="ltr" data-noshi-display-skip><span>ر.س</span><span>${esc(Number(order.totalAfter || 0).toFixed(2))}</span></strong>
        </div>
        <div class="nm-quick-actions">
          <button type="button" class="nm-btn" data-quick="invoice">🧾 الفاتورة</button>
          <button type="button" class="nm-btn nm-btn-edit" data-quick="edit">✏️ تعديل الطلب</button>
          ${needsTransferReminder ? '<button type="button" class="nm-btn nm-btn-whatsapp" data-quick="whatsapp">📱 واتساب</button>' : ""}
        </div>
      </div>

      <section class="nm-section">
        <button type="button" class="nm-btn" data-quick="rename" style="justify-content:flex-start;">👤 تعديل اسم العميلة</button>
        <div class="nm-name-box" data-quick-name-box hidden>
          <label class="nm-label" for="orderQuickName">اسم العميلة في سجل العملاء</label>
          <input class="nm-input" id="orderQuickName" type="text" value="${esc(order.client || "")}">
          <span class="nm-hint">يغيّر الاسم في ملف العميلة وجميع طلباتها المرتبطة. لا يدمج عميلتين.</span>
          <button type="button" class="nm-btn nm-btn-primary" data-quick="save-name">حفظ الاسم</button>
        </div>
      </section>

      <section class="nm-section">
        <h3 class="nm-section-title">💳 الدفع</h3>
        <div class="nm-payment-row">
          <label class="nm-label" for="orderQuickPayment">طريقة الدفع</label>
          <select class="nm-select" id="orderQuickPayment">
            <option value="cash">كاش</option>
            <option value="transfer">تحويل</option>
            <option value="not-set">غير محدد</option>
          </select>
        </div>
        <label class="nm-check" data-quick-transfer>
          <input type="checkbox" id="orderQuickTransferred" ${order.transferred ? "checked" : ""}>
          <span>تم التحويل من العميلة</span>
        </label>
        <button type="button" class="nm-btn nm-btn-primary" data-quick="save-payment">حفظ الدفع</button>
      </section>

      <section class="nm-section">
        <h3 class="nm-section-title">🚚 التسليم</h3>
        ${(slots.length ? slots : [order]).map((slot, i) => `
          <div class="nm-delivery-row">
            <div class="nm-delivery-info">
              <span>${slots.length > 1 ? `التسليم ${i + 1} · ` : ""}${slot.delivered ? "تم التسليم" : "لم يتم التسليم"}</span>
              <small><bdi dir="ltr">${esc(formatOrderTableDate(slot.deliveryDate))}</bdi></small>
            </div>
            <button type="button" class="nm-btn" data-quick="delivery" data-slot="${slots.length ? i : -1}">${slot.delivered ? "إلغاء التسليم" : "تسليم الطلب"}</button>
          </div>
        `).join("")}
      </section>

      <div class="nm-danger-zone">
        <button type="button" class="nm-btn nm-btn-danger" data-quick="delete">🗑️ حذف الطلب</button>
        <div class="nm-confirm-box" data-quick-confirm hidden>
          <p>تأكيد حذف طلب ${esc(order.client || "العميلة")}؟ يمكن استرجاعه من صفحة «البيانات والنسخ».</p>
          <div class="nm-confirm-actions">
            <button type="button" class="nm-btn" data-quick="cancel-delete">إلغاء</button>
            <button type="button" class="nm-btn nm-btn-danger-solid" data-quick="confirm-delete">تأكيد الحذف</button>
          </div>
        </div>
      </div>
      <p class="nm-status" role="status" aria-live="polite"></p>
    </div>`;
  document.body.appendChild(dialog);
  const payment = dialog.querySelector("#orderQuickPayment");
  const transferred = dialog.querySelector("#orderQuickTransferred");
  const status = dialog.querySelector(".nm-status");
  const nameInput = dialog.querySelector("#orderQuickName");
  const confirmBox = dialog.querySelector("[data-quick-confirm]");
  payment.value = method;
  function showTransfer() {
    dialog.querySelector("[data-quick-transfer]").hidden = payment.value !== "transfer";
  }
  showTransfer();
  payment.addEventListener("change", showTransfer);
  let busy = false;
  let needsRefresh = false;
  function close() { if (!busy) dialog.close(); }
  dialog.addEventListener("close", () => dialog.remove());
  dialog.addEventListener("cancel", e => { if (busy) e.preventDefault(); });
  dialog.addEventListener("click", e => { if (e.target === dialog) close(); });
  function redraw() {
    // إبقاء فلتر غير المحولة إن كان نشطًا، مع إعادة حساب الشهر والعدادات.
    if (showingOnlyUnpaidMonthly) {
      showingOnlyUnpaidMonthly = false;
      filterUnpaidMonthlyOrders();
    } else loadData();
  }
  async function save(action, slotIndex) {
    if (busy || needsRefresh || pendingOrderPaymentWrites) return;
    const name = nameInput.value.trim();
    const newMethod = payment.value;
    const newTransferred = newMethod === "transfer" && transferred.checked;
    if (action === "save-name" && !name) { status.textContent = "اكتب اسم العميلة أولًا"; return; }
    busy = true;
    dialog.querySelectorAll("button,input,select").forEach(el => el.disabled = true);
    status.textContent = "جارٍ الحفظ…";
    let latest, target, saved = false;
    try {
      if (window.NOSHI_CONFIG?.CLOUD_ENABLED === true) {
        const result = await NoshiDB.saveQuickOrder({ sourceMonth, baseline, action,
          ...(action === "save-name" ? { name } : {}),
          ...(action === "save-payment" ? { paymentMethod: newMethod, transferred: newTransferred } : {}),
          ...(action === "delivery" ? { slotIndex } : {}) });
        salesData = result.salesData;
        if (result.clients) clients = result.clients;
        saved = true;
      } else {
        // نسخة حديثة مرتبطة بمراجعتها في db.js؛ لا نرسل نسخة العرض أو نعيد الحفظ تلقائيًا عند التعارض.
        latest = await NoshiDB.get("salesData", {});
        target = findQuickOrder(latest, sourceMonth, baseline);
        if (!target || JSON.stringify(target.order) !== JSON.stringify(baseline)) throw new Error("ORDER_CHANGED");
        const current = target.order;
        if (action === "save-name") {
          const latestClients = await NoshiDB.get("clients", []);
          const owner = renameQuickClient(latest, latestClients, current, name);
          if (owner.changed) {
            // المسار المحلي يحافظ على آلية الحفظ السابقة.
            await NoshiDB.set("clients", latestClients);
            clients = latestClients;
          }
        } else if (action === "save-payment") {
          current.paymentMethod = newMethod;
          current.transferred = newTransferred;
        } else if (action === "delivery") {
          if (slotIndex >= 0) {
            const slot = current.deliveries[slotIndex];
            slot.delivered = !slot.delivered;
            if (slotIndex === 0) current.delivered = slot.delivered;
          } else current.delivered = !current.delivered;
        } else if (action === "confirm-delete") {
          latest[sourceMonth].splice(target.index, 1);
          if (!latest[sourceMonth].length) delete latest[sourceMonth];
        }
        await NoshiDB.set("salesData", latest);
        saved = true;
        salesData = latest;
      }
    } catch (error) {
      console.error("تعذر حفظ إجراءات الطلب:", error);
      needsRefresh = true;
      status.textContent = (error.message === "CLIENT_RENAME_AMBIGUOUS" || error.data?.error === "CLIENT_RENAME_AMBIGUOUS") ? "تعذر تحديد العميلة أو الاسم مستخدم؛ راجعي صفحة العملاء." : "لم يتأكد الحفظ الكامل. راجعي الطلب وصفحة العملاء بعد التحديث.";
      try { salesData = await NoshiDB.get("salesData", {}); clients = await NoshiDB.get("clients", []); redraw(); } catch (refreshError) { console.error(refreshError); }
    } finally {
      busy = false;
      dialog.querySelectorAll("button,input,select").forEach(el => el.disabled = needsRefresh && el.dataset.quick !== "close");
    }
    if (saved) {
      if (action === "confirm-delete") await clearEditingMarkFor(baseline);
      dialog.close();
      dialog.remove();
      try {
        redraw();
        if (action === "confirm-delete") showMessage("تم حذف الطلب");
        else showMessage("تم الحفظ بنجاح");
      } catch (displayError) {
        console.error("تم الحفظ لكن تعذر تحديث العرض:", displayError);
        showMessage("تم الحفظ؛ حدّث الصفحة لإظهار النتيجة");
      }
    }
  }
  dialog.addEventListener("click", event => {
    const button = event.target.closest("button[data-quick]");
    if (!button || busy) return;
    const action = button.dataset.quick;
    if (action === "close") return close();
    if (needsRefresh) return;
    if (action === "invoice") {
      const target = findQuickOrder(salesData, sourceMonth, baseline);
      if (!target) { status.textContent = "تعذر تحديد الطلب؛ حدّثي الصفحة"; return; }
      close();
      return showDetails(sourceMonth, target.index, event);
    }
    if (action === "edit") {
      const target = findQuickOrder(salesData, sourceMonth, baseline);
      if (!target) { status.textContent = "تعذر تحديد الطلب؛ حدّثي الصفحة"; return; }
      if (typeof window.editInvoice !== "function") {
        status.textContent = "تعذر فتح تعديل الطلب";
        return;
      }
      close();
      return window.editInvoice(sourceMonth, target.index, { preventDefault() {} });
    }
    if (action === "whatsapp") {
      const target = findQuickOrder(salesData, sourceMonth, baseline);
      if (!target) { status.textContent = "تعذر تحديد الطلب؛ حدّثي الصفحة"; return; }
      close();
      return sendWhatsAppToClient(order.client || "", sourceMonth, target.index);
    }
    if (action === "rename") { dialog.querySelector("[data-quick-name-box]").hidden = false; nameInput.focus(); return; }
    if (action === "delete") { confirmBox.hidden = false; confirmBox.querySelector('[data-quick="cancel-delete"]').focus(); return; }
    if (action === "cancel-delete") { confirmBox.hidden = true; return; }
    if (["save-name", "save-payment", "delivery", "confirm-delete"].includes(action)) save(action, Number(button.dataset.slot));
  });
  dialog.showModal();
}

function handleQuickOrderRow(event) {
  const row = event.target.closest(".order-quick-row");
  if (!row || event.target.closest("button,input,select,textarea,a,label")) return;
  if (event.type === "keydown") {
    if (event.target !== row || !["Enter", " "].includes(event.key)) return;
    event.preventDefault();
  }
  openQuickOrder(row.dataset.orderMonth, Number(row.dataset.orderIndex));
}
container.addEventListener("click", handleQuickOrderRow);
container.addEventListener("keydown", handleQuickOrderRow);

// تعديل طريقة الدفع بتصميم بسيط ومرتب
function editPaymentMethod(month, index, event) {
  if (event) {
    event.preventDefault();
  }

  playSound('clickSound');

  const monthOrders = salesData[month];

  if (!Array.isArray(monthOrders) || !monthOrders[index]) {
    showMessage("❌ لم يتم العثور على الطلب");
    return;
  }

  const order = monthOrders[index];

  const clientName = escapePaymentHtml(
    order.client || "عميلة غير محددة"
  );

  const amountNumber = Number.parseFloat(order.totalAfter);

  const totalAmount = Number.isFinite(amountNumber)
    ? amountNumber
    : 0;

  const validMethods = [
    "cash",
    "transfer",
    "not-set"
  ];

  const currentMethod = validMethods.includes(order.paymentMethod)
    ? order.paymentMethod
    : "not-set";

  const modal = document.createElement("div");
  modal.className = "payment-simple-overlay";

  modal.innerHTML = `
    <div
      class="payment-simple-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paymentSimpleTitle"
    >
      <div class="payment-simple-header">
        <button
          type="button"
          class="payment-simple-close"
          id="paymentSimpleClose"
          aria-label="إغلاق"
        >
          ×
        </button>

        <h2 id="paymentSimpleTitle">
          💳 تعديل الدفع
        </h2>
      </div>

      <div class="payment-simple-body">

        <div class="payment-client-box">
          <div class="payment-client-header">
		  
		  
		             <div class="payment-order-number">
              الطلب #${index + 1}
            </div>
          </div>
		  
		  
            <div>
              <span class="payment-client-label">
                اسم العميلة:  
              </span>

              <strong class="payment-client-name">
                ${noshiEsc(clientName)}
              </strong>
            </div>


          <div class="payment-amount-box">
            <span class="payment-amount-label">
              مبلغ الطلب
            </span>

            <strong class="payment-amount-value">
              ${totalAmount.toFixed(2)} ريال
            </strong>
          </div>
        </div>

        <div class="payment-simple-field">
          <label for="paymentSimpleSelect">
            طريقة الدفع
          </label>

          <select
            class="payment-simple-select"
            id="paymentSimpleSelect"
          >
            <option
              value="cash"
              ${currentMethod === "cash" ? "selected" : ""}
            >
              💵 كاش
            </option>

            <option
              value="transfer"
              ${currentMethod === "transfer" ? "selected" : ""}
            >
              🏦 تحويل
            </option>

            <option
              value="not-set"
              ${currentMethod === "not-set" ? "selected" : ""}
            >
              ❓ غير محدد
            </option>
          </select>
        </div>

        <div
          class="payment-simple-check-box transfer-box"
          id="paymentSimpleTransferBox"
          style="${
            currentMethod === "transfer"
              ? ""
              : "display:none;"
          }"
        >
          <label class="payment-simple-check-label">
            <input
              type="checkbox"
              id="paymentSimpleTransferred"
              ${order.transferred ? "checked" : ""}
            >

            <span>
              تم التحويل من العميلة
            </span>
          </label>
        </div>

        <div class="payment-simple-check-box">
          <label class="payment-simple-check-label">
            <input
              type="checkbox"
              id="paymentSimpleDelivered"
              ${order.delivered ? "checked" : ""}
            >

            <span>
              تم تسليم الطلب
            </span>
          </label>
        </div>

        <div class="payment-simple-actions">
          <button
            type="button"
            class="payment-simple-button payment-simple-cancel"
            id="paymentSimpleCancel"
          >
            إلغاء
          </button>

          <button
            type="button"
            class="payment-simple-button payment-simple-save"
            id="paymentSimpleSave"
          >
            حفظ
          </button>
        </div>

      </div>
    </div>
  `;

  const previousBodyOverflow =
    document.body.style.overflow;

document.body.classList.add("payment-modal-open");
document.body.style.overflow = "hidden";
document.body.appendChild(modal);

  const closeButton =
    modal.querySelector("#paymentSimpleClose");

  const cancelButton =
    modal.querySelector("#paymentSimpleCancel");

  const saveButton =
    modal.querySelector("#paymentSimpleSave");

  const paymentSelect =
    modal.querySelector("#paymentSimpleSelect");

  const transferBox =
    modal.querySelector("#paymentSimpleTransferBox");

  const transferredCheck =
    modal.querySelector("#paymentSimpleTransferred");

  const deliveredCheck =
    modal.querySelector("#paymentSimpleDelivered");


function closePaymentSimpleModal() {
  document.removeEventListener(
    "keydown",
    closePaymentByEscape
  );

  document.body.classList.remove("payment-modal-open");

  document.body.style.overflow =
    previousBodyOverflow;

  modal.remove();
}

  function closePaymentByEscape(keyEvent) {
    if (keyEvent.key === "Escape") {
      closePaymentSimpleModal();
    }
  }


  paymentSelect.addEventListener("change", function () {
    transferBox.style.display =
      this.value === "transfer"
        ? "block"
        : "none";
  });


  closeButton.addEventListener(
    "click",
    closePaymentSimpleModal
  );

  cancelButton.addEventListener(
    "click",
    closePaymentSimpleModal
  );

  document.addEventListener(
    "keydown",
    closePaymentByEscape
  );


  saveButton.addEventListener("click", async function () {
    const newMethod = paymentSelect.value;
    const newTransferred = newMethod === "transfer" ? transferredCheck.checked : false;
    const newDelivered = deliveredCheck.checked;
    const previousMethod = order.paymentMethod;
    const previousTransferred = order.transferred;
    const previousDelivered = order.delivered;

    saveButton.disabled = true;
    order.paymentMethod = newMethod;
    order.transferred = newTransferred;
    order.delivered = newDelivered;
    // إغلاق النافذة وتحديث العرض فورًا؛ لا نعلن نجاح الحفظ قبل تأكيد الخادم.
    closePaymentSimpleModal();
    const upcoming = document.getElementById("upcomingTab")?.classList.contains("active");
    if (upcoming) loadUpcomingOrders();
    else changeMonth(0);
    updateTodayDeliverySummaryUI();

    try {
      await persistOrderPaymentChange(month, index, {
        mode: "paymentDetails",
        paymentMethod: newMethod,
        transferred: newTransferred,
        delivered: newDelivered,
        expectedPaymentMethod: previousMethod || "not-set",
        expectedTransferred: !!previousTransferred,
        expectedDelivered: !!previousDelivered
      });
      if (pendingOrderPaymentWrites <= 1) {
        if (upcoming) await loadUpcomingOrders();
        else changeMonth(0);
        updateTodayDeliverySummaryUI();
        if (orderPaymentBatchHadError) {
          showMessage("⚠️ بعض تغييرات الدفع لم تُحفظ؛ عُرضت حالة الخادم");
          orderPaymentBatchHadError = false;
        } else {
          showMessage("✅ تم حفظ تعديل الدفع");
        }
      }
    } catch (error) {
      orderPaymentBatchHadError = true;
      console.error("فشل حفظ تعديل الدفع:", error);
      if (pendingOrderPaymentWrites <= 1) {
        try {
          const latest = await NoshiDB.get("salesData", {});
          if (pendingOrderPaymentWrites <= 1) salesData = latest;
        } catch (refreshError) {
          console.error("فشل إعادة تحميل حالة الدفع:", refreshError);
          if (pendingOrderPaymentWrites <= 1) {
            order.paymentMethod = previousMethod;
            order.transferred = previousTransferred;
            order.delivered = previousDelivered;
          }
        }
        if (upcoming) await loadUpcomingOrders();
        else changeMonth(0);
        updateTodayDeliverySummaryUI();
        orderPaymentBatchHadError = false;
        showMessage("❌ تعذر تأكيد حفظ التعديل؛ تحقق من الحالة بعد تحديث الصفحة");
      }
    }
  });
}

// =====================================================
// NOSHI PRINT - إعادة طباعة الفواتير المحفوظة
// =====================================================

let noshiReprintBusy = false;

async function openNoshiReprint(monthKey, orderIndex, event) {
  if (event) event.preventDefault();

  const order = salesData?.[monthKey]?.[orderIndex];

  if (!order || order.id === undefined || order.id === null) {
    alert("تعذر تحديد الفاتورة المطلوبة.");
    return;
  }

  document.getElementById("noshiReprintModal")?.remove();

  const modal = document.createElement("div");
  modal.id = "noshiReprintModal";

  modal.style.cssText = `
    position:fixed;
    inset:0;
    z-index:1000000;
    background:rgba(0,0,0,.60);
    display:flex;
    align-items:center;
    justify-content:center;
    padding:15px;
    box-sizing:border-box;
    direction:rtl;
  `;

  const panel = document.createElement("div");

  panel.style.cssText = `
    background:#fff;
    color:#222;
    border-radius:18px;
    padding:22px;
    width:100%;
    max-width:390px;
    box-sizing:border-box;
    font-family:Tahoma,Arial,sans-serif;
    text-align:center;
    box-shadow:0 15px 45px rgba(0,0,0,.25);
  `;

  const title = document.createElement("h3");
  title.textContent = "إعادة طباعة الفاتورة";
  title.style.margin = "0 0 12px";

  const info = document.createElement("p");
  info.textContent =
    "العميل: " + (order.client || "غير محدد");
  info.style.cssText = "font-size:14px;color:#555;margin-bottom:20px";

  const message = document.createElement("p");
  message.style.cssText = "font-size:13px;color:#555;min-height:18px";

  const buttons = [];

  function makeButton(label, target, background) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = label;

    btn.style.cssText = `
      display:block;
      width:100%;
      padding:13px;
      margin:9px 0;
      border:none;
      border-radius:11px;
      background:${background};
      color:#fff;
      font-size:14px;
      font-weight:bold;
      cursor:pointer;
    `;

    if (target) {
      buttons.push(btn);
      btn.addEventListener("click", () => submitReprint(target));
    } else {
      btn.addEventListener("click", () => {
        if (!noshiReprintBusy) modal.remove();
      });
    }

    panel.appendChild(btn);
  }

  async function submitReprint(target) {
    if (noshiReprintBusy) return;

    if (!window.NoshiAuth || !NoshiAuth.enabled()) {
      message.textContent = "يتطلب إعادة الطباعة اتصالًا بنوشي الداخلي.";
      return;
    }

    const requestId = "rp-" + crypto.randomUUID();

    noshiReprintBusy = true;
    buttons.forEach(btn => btn.disabled = true);
    message.textContent = "جاري إرسال طلب إعادة الطباعة...";

    try {
      const result = await NoshiAuth.api("/api/print/reprint", {
        method: "POST",
        body: JSON.stringify({
          internalId: String(order.id),
          requestId,
          target
        })
      });

      if (result?.ok !== true || result?.print?.success !== true) {
        throw new Error("REPRINT_NOT_CONFIRMED");
      }

      message.textContent = "تم إدراج الفاتورة في قائمة الطباعة.";

      setTimeout(() => modal.remove(), 1300);

    } catch (error) {
      console.error("NOSHI REPRINT ERROR:", error);

      message.textContent =
        "تعذر تأكيد وصول الطلب. تحقق من سجل الطباعة قبل المحاولة مجددًا.";

      // عند نتيجة اتصال غير مؤكدة لا نرسل طلبًا جديدًا تلقائيًا.
      // إعادة المحاولة تحتاج معالجة بنفس requestId.
    } finally {
      noshiReprintBusy = false;
      buttons.forEach(btn => btn.disabled = false);
    }
  }

  panel.appendChild(title);
  panel.appendChild(info);

  makeButton("فاتورة العميل", "customer", "#2980b9");
  makeButton("تذكرة المطبخ", "kitchen", "#8e44ad");
  makeButton("الفاتورتان معًا", "both", "#27ae60");
  makeButton("إلغاء", null, "#777");

  panel.appendChild(message);
  modal.appendChild(panel);
  document.body.appendChild(modal);
}

// عرض تفاصيل الطلب - تصميم صغير ومرتب
function showDetails(month, index, event) {
  if (event) event.preventDefault();
  const order = salesData?.[month]?.[index];
  if (!order) {
    NoshiUI.alert("لم يتم العثور على الطلب المطلوب", { title: "الفاتورة" });
    return;
  }
  if (!window.NoshiInvoice) {
    NoshiUI.alert("تعذر تحميل ملف الفاتورة الموحد invoice.js", { title: "الفاتورة" });
    return;
  }

  NoshiInvoice.open(order, {
    onEdit: () => editInvoice(month, index, { preventDefault() {} })
  });
  playSound('clickSound');
}

async function editInvoice(monthKey, orderIndex, event) {
  event.preventDefault();

  const order = salesData[monthKey][orderIndex];

  try {
    await NoshiDB.set("editingOrder", {
      order: order,
      monthKey: monthKey,
      orderIndex: orderIndex
    });
  } catch (error) {
    console.error("فشل تجهيز الفاتورة للتحرير:", error);
    showMessage("❌ حدث خطأ أثناء فتح تحرير الفاتورة");
    return;
  }

  window.location.href = "index.html";
}

  // حساب المبلغ الأصلي
  function calculateOriginalTotal(items) {
    return items.reduce((sum, item) => sum + (item.price * item.qty), 0);
  }

  // الحصول على حالة الطلب
  function getOrderStatus(order) {
    if (order.delivered) return 'تم التوصيل';
    if (order.paymentMethod === 'cash' && order.cashReceived) return 'مدفوع';
    if (order.paymentMethod === 'transfer' && order.transferred) return 'تم التحويل';
    return 'قيد المعالجة';
  }

function updateTodayDateText() {
  var el = document.getElementById("todayDateText");
  if (!el) return;

  var d = summarySelectedDate || new Date();
  var day = String(d.getDate()).padStart(2, "0");
  var month = String(d.getMonth() + 1).padStart(2, "0");
  var year = d.getFullYear();

  el.textContent = year + "/" + month + "/" + day;
  el.dir = "ltr";

  var label = document.getElementById("summaryDayLabel");
  if (label) {
    label.textContent = dateKey(d) === dateKey(new Date())
      ? "طلبات اليوم"
      : "طلبات التاريخ";
  }
}

function changeSummaryDay(offset) {
  var d = new Date(summarySelectedDate);
  d.setDate(d.getDate() + Number(offset || 0));
  summarySelectedDate = d;
  updateTodayDeliverySummaryUI();
}

function resetSummaryDay() {
  summarySelectedDate = new Date();
  updateTodayDeliverySummaryUI();
}


  // الحصول على طريقة الدفع
  function getPaymentMethodDisplay(order) {
    const methods = {
      'cash': 'نقدي',
      'transfer': 'تحويل',
      'not-set': 'غير محدد'
    };
    return methods[order.paymentMethod] || 'غير محدد';
  }

  // دالة لحساب وتحديث عدد الطلبات غير المحولة
  function updateUnpaidOrdersCount() {
    const monthKey = `${currentDisplayYear}-${currentDisplayMonth.toString().padStart(2, '0')}`;
    const monthOrders = getMonthlyOrderEntries(monthKey).map(entry => entry.order);
    
    const unpaidCount = monthOrders.filter(
      order => order.paymentMethod === "transfer" && !order.transferred
    ).length;
    
    const countElement = document.getElementById("unpaidCountText");
    if (countElement) {
      countElement.textContent = unpaidCount;
    }
  }

  function filterUnpaidMonthlyOrders() {
    const btn = document.getElementById("filterUnpaidBtn");
    const container = document.getElementById("ordersContainer");

    if (!showingOnlyUnpaidMonthly) {
      const monthKey = `${currentDisplayYear}-${currentDisplayMonth.toString().padStart(2, '0')}`;
      const unpaidOrders = getMonthlyOrderEntries(monthKey).filter(
        ({ order }) => order.paymentMethod === "transfer" && !order.transferred
      );

      if (unpaidOrders.length === 0) {
        container.innerHTML = `
          <div style="text-align:center; color:#27ae60; font-size:1.2em; margin:20px 0;">
            ✅ لا توجد طلبات غير محولة
          </div>
        `;
      } else {
        displayUnpaidOrders(unpaidOrders);
      }

      btn.innerHTML = "↩️ عرض جميع الطلبات";
      btn.style.background = "#27ae60";
      showingOnlyUnpaidMonthly = true;
      document.getElementById("openBulkPayModalBtn")?.setAttribute("hidden", "");
      
    } else {
      loadData();
      btn.innerHTML = "⚠️ عرض الطلبات غير المحولة (<span id=\"unpaidCountText\" style=\"color:#ffeb3b; font-weight:bold;\">0</span>)";
      btn.style.background = "#e74c3c";
      showingOnlyUnpaidMonthly = false;
      document.getElementById("openBulkPayModalBtn")?.removeAttribute("hidden");
    }
    
    updateUnpaidOrdersCount();
  }

  // عرض الطلبات غير المحوّلة باستخدام مكوّن سجل الطلبات نفسه.
  // إجراءات الفاتورة/الدفع/الحذف/واتساب متاحة من نافذة تفاصيل الصف.
  function displayUnpaidOrders(unpaidOrders) {
    let html = renderOrderBoard(unpaidOrders);

    const totalUnpaidAmount = unpaidOrders.reduce((sum, { order }) => {
      return sum + parseFloat(order.totalAfter);
    }, 0);

    html += `
      <div class="orange-line"></div>
      <section class="order-sales-summary order-sales-summary-unpaid">
        <h3 class="order-sales-summary-title danger">ملخص المبالغ غير المحوّلة</h3>
        <div class="order-sales-summary-grid order-sales-summary-grid-two">
          <div class="order-sales-summary-card tone-red centered">
            <div class="order-sales-summary-label">عدد الطلبات غير المحوّلة</div>
            <div class="order-sales-summary-value large">${unpaidOrders.length}</div>
          </div>
          <div class="order-sales-summary-card tone-red centered">
            <div class="order-sales-summary-label">إجمالي المبالغ غير المحوّلة</div>
            <div class="order-sales-summary-value large">${totalUnpaidAmount.toFixed(2)} ريال</div>
          </div>
        </div>
      </section>`;

    container.innerHTML = html;

    setTimeout(() => {
      applyFontSizeToTable();
    }, 50);
  }


  // تهيئة التطبيق عند تحميل الصفحة
  document.addEventListener("DOMContentLoaded", async () => {
    // تهيئة الشهر الحالي
    const now = new Date();
    currentDisplayYear = now.getFullYear();
    currentDisplayMonth = now.getMonth() + 1;
	    
    try {
      if (window.NoshiAuth && typeof NoshiAuth.guard === "function") {
        await NoshiAuth.guard();
      }
      await initStorageData();
    } catch (error) {
      console.error("فشل تحميل بيانات الطلبات:", error);
      if (error && (error.status === 401 || error.message === "unauthorized")) return;
      alert("تعذر تحميل بيانات الطلبات الآن. لم يتم تعديل أي بيانات. تحقق من الاتصال ثم أعد المحاولة.");
      return;
    }
    
    loadData();
    
    document.getElementById("prevMonthBtn").addEventListener("click", () => changeMonth(-1));
    document.getElementById("nextMonthBtn").addEventListener("click", () => changeMonth(1));
    
    // إغلاق نافذة ضبط الخط عند الضغط خارجها
    const modal = document.getElementById('fontSizeModal');
    modal.addEventListener('click', function(event) {
      if (event.target === modal) {
        closeFontSizeModal();
      }
    });
    
    // تطبيق حجم الخط عند التحميل
    setTimeout(() => {
      applyFontSizeToTable();
    }, 100);
  });
  
  // ===============================
// ✅ حساب ملخص طلبات اليوم (حسب تاريخ التوصيل)
// ===============================

// قراءة التاريخ بصيغة آمنة (عشان Safari)
function parseLocalDateTime(str) {
  if (!str) return null;

  var s = String(str).replace("T", " ");
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/);
  if (!m) return null;

  return new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5])
  );
}

function dateKey(d) {
  var y = d.getFullYear();
  var m = String(d.getMonth() + 1).padStart(2, "0");
  var day = String(d.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + day;
}

var summarySelectedDate = new Date();

function computeTodayDeliverySummary(selectedDate) {
  var data = salesData || {};
  var today = dateKey(selectedDate || summarySelectedDate);
  var count = 0, totalBefore = 0, totalAfter = 0, totalDeliveryCost = 0, totalPhraseStrip = 0;

  function accumulate(order, deliveryDate, items, deliveryFee) {
    var dt = parseLocalDateTime(deliveryDate);
    if (!dt || dateKey(dt) !== today) return;
    count++;
    var generalDiscount = Math.max(0, Math.min(100, parseFloat(order.generalDiscount) || 0));
    var before = 0, after = 0, phrase = 0;
    (items || []).forEach(function(item) {
      var name = String(item.originalName || item.name || '').trim();
      var price = parseFloat(item.price) || 0;
      var qty = parseFloat(item.qty ?? item.quantity) || 0;
      var line = price * qty;
      if (name === 'مندوب') { totalDeliveryCost += line; return; }
      var itemDiscount = Math.max(0, Math.min(100, parseFloat(item.discount) || 0));
      var lineAfter = line * (1 - itemDiscount / 100);
      if (PHRASE_STRIP_NAMES.has(name)) { phrase += lineAfter; return; }
      before += line;
      if (name !== 'صحن تقديم') lineAfter *= (1 - generalDiscount / 100);
      after += lineAfter;
    });
    totalBefore += before;
    totalAfter += after;
    totalPhraseStrip += phrase;
    totalDeliveryCost += Math.max(0, Number(deliveryFee || 0));
  }

  Object.values(data).forEach(function(monthOrders) {
    (monthOrders || []).forEach(function(order) {
      var slots = Array.isArray(order.deliveries) && order.deliveries.length ? order.deliveries : null;
      if (slots) {
        slots.forEach(function(slot) {
          accumulate(order, slot.deliveryDate, slot.items || [], slot.deliveryFee || 0);
        });
      } else {
        accumulate(order, order.deliveryDate, order.items || [], 0);
      }
    });
  });

  var discount = Math.max(0, totalBefore - totalAfter);
  var excludedTotal = totalDeliveryCost + totalPhraseStrip;
  return {
    count,
    totalBefore: totalBefore.toFixed(2),
    totalAfter: totalAfter.toFixed(2),
    discount: discount.toFixed(2),
    deliveryCost: totalDeliveryCost.toFixed(2),
    phraseStrip: totalPhraseStrip.toFixed(2),
    excludedTotal: excludedTotal.toFixed(2)
  };
}

function updateTodayDeliverySummaryUI() {
  var elCount =
    document.getElementById("td_count");

  if (!elCount) return;

  var elBefore =
    document.getElementById("td_before");

  var elAfter =
    document.getElementById("td_after");

  var elDisc =
    document.getElementById("td_discount");

  var s = computeTodayDeliverySummary(summarySelectedDate);

  elCount.textContent =
    s.count;

  elBefore.textContent =
    s.totalBefore + " ريال";

  elAfter.textContent =
    s.totalAfter + " ريال";

  elDisc.textContent =
    s.discount + " ريال";

  if (parseFloat(s.discount) > 0) {
    elDisc.style.color = "#c0392b";
    elDisc.style.fontWeight = "bold";
  } else {
    elDisc.style.color = "#27ae60";
    elDisc.style.fontWeight = "bold";
  }

  /*
    ملاحظة صغيرة تحت بوكس الخصم:
    تعرض المندوب والشريط المستثنيين.
  */
  var excludedNote =
    document.getElementById("excludedItemsNote");

  var excludedAmount =
    parseFloat(s.excludedTotal) || 0;

  if (excludedAmount > 0) {
    if (!excludedNote) {
      excludedNote =
        document.createElement("div");

      excludedNote.id =
        "excludedItemsNote";

      excludedNote.style.cssText = `
        font-size:0.66em;
        color:#7f8c8d;
        text-align:center;
        margin-top:4px;
        line-height:1.6;
      `;

      elDisc.parentNode.appendChild(
        excludedNote
      );
    }

    excludedNote.innerHTML = `
      <div>
        المستثنى من الحساب:
        المندوب ${s.deliveryCost} ريال
        — الشريط والكرت ${s.phraseStrip} ريال
      </div>

      <div style="
        color:#8e44ad;
        font-weight:bold;
      ">
        الإجمالي المستثنى:
        ${s.excludedTotal} ريال
      </div>
    `;

  } else if (excludedNote) {
    excludedNote.remove();
  }

  /*
    حذف الملاحظة القديمة إن كانت باقية.
  */
  var oldDeliveryNote =
    document.getElementById("deliveryNote");

  if (oldDeliveryNote) {
    oldDeliveryNote.remove();
  }

  updateTodayDateText();
}

function ensureOrderHasTotals(order) {
  if (!order.totalBefore || order.totalBefore === 0) {
    order.totalBefore = 0;
    (order.items || []).forEach(item => {
      if (item.name !== "مندوب") {
        order.totalBefore += (item.qty * item.price);
      }
    });
  }
  
  if (!order.totalAfter || order.totalAfter === 0) {
    order.totalAfter = order.totalBefore || 0;
  }
}

/* ====== ميزة السداد الجماعي + التراجع ====== */
(function () {
  const BULK_PAY_KEY = "bulk_pay_undo_history_v1";
  const TTL_MS = 60 * 24 * 60 * 60 * 1000;
  const MAX_UNDOS_PER_MONTH = 10;

  function ensureToastEl() {
    let el = document.getElementById("toast");
    if (el) return el;

    el = document.createElement("div");
    el.id = "toast";
    el.style.cssText = `
      position: fixed;
      left: 50%;
      transform: translateX(-50%);
      top: calc(16px + env(safe-area-inset-top));
      background: rgba(39,174,96,0.95);
      color: #fff;
      padding: 12px 16px;
      border-radius: 12px;
      font-size: 16px;
      font-weight: 800;
      box-shadow: 0 8px 20px rgba(0,0,0,.25);
      z-index: 999999;
      display: none;
      max-width: 90vw;
      text-align: center;
      direction: rtl;
    `;
    document.body.appendChild(el);
    return el;
  }

  function toast(msg, ms = 2200) {
    const el = ensureToastEl();
    el.textContent = msg;
    el.style.display = "block";
    clearTimeout(el._t);
    el._t = setTimeout(() => (el.style.display = "none"), ms);
  }

  function ensureConfirmModal() {
    let modal = document.getElementById("confirmModal");
    if (modal) return modal;

    modal = document.createElement("div");
    modal.id = "confirmModal";
    modal.style.cssText = `
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,.6);
      display: none;
      align-items: center;
      justify-content: center;
      z-index: 1000000;
      padding: 16px;
    `;

    modal.innerHTML = `
      <div style="
        background:#fff;
        width:min(420px, 95vw);
        border-radius:16px;
        padding:18px 16px;
        box-shadow:0 12px 30px rgba(0,0,0,.25);
        text-align:center;
        font-family: 'Cairo', sans-serif;
      ">
<div id="confirmText" style="
  font-size:16px;
  font-weight:400;
  color:#2c3e50;
  margin-bottom:14px;
  text-align:right;
">          هل أنت متأكد؟
        </div>
        <div style="display:flex; gap:10px;">
          <button id="confirmNoBtn" style="
            flex:1; padding:12px 14px; border:none; border-radius:12px;
            background:#e74c3c; color:#fff; font-size:16px; font-weight:900; cursor:pointer;
          ">إلغاء</button>
          <button id="confirmYesBtn" style="
            flex:1; padding:12px 14px; border:none; border-radius:12px;
            background:#27ae60; color:#fff; font-size:16px; font-weight:900; cursor:pointer;
          ">تأكيد</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.style.display = "none";
    });

    return modal;
  }

function confirmUI(content, onYes, useHtml = false) {
  const modal = ensureConfirmModal();
  const confirmText = modal.querySelector("#confirmText");
  const yesBtn = modal.querySelector("#confirmYesBtn");
  const noBtn = modal.querySelector("#confirmNoBtn");

  if (!confirmText || !yesBtn || !noBtn) {
    const plainText = useHtml
      ? "هل تريد تأكيد عملية السداد؟"
      : content;

    NoshiUI.confirm(plainText, { title: "تأكيد العملية" }).then((confirmed) => {
      if (confirmed) onYes();
    });

    return;
  }

  if (useHtml) {
    confirmText.innerHTML = content;
  } else {
    confirmText.textContent = content;
  }

  modal.style.display = "flex";

  const cleanup = () => {
    modal.style.display = "none";
    yesBtn.onclick = null;
    noBtn.onclick = null;
  };

  yesBtn.onclick = () => {
    cleanup();
    onYes();
  };

  noBtn.onclick = cleanup;
}

  async function loadStore() {
    let data = { entries: [] };

    try {
      data = await NoshiDB.get(BULK_PAY_KEY, { entries: [] });
    } catch (error) {
      console.error("فشل قراءة سجل التراجع:", error);
      data = { entries: [] };
    }

    if (!data || typeof data !== "object") data = { entries: [] };
    if (!Array.isArray(data.entries)) data.entries = [];

    const now = Date.now();
    const beforeCount = data.entries.length;

    data.entries = data.entries.filter(
      (e) => e && typeof e.expiresAt === "number" && now <= e.expiresAt
    );

    if (data.entries.length !== beforeCount) {
      await saveStore(data);
    }

    return data;
  }

  async function saveStore(data) {
    await NoshiDB.set(BULK_PAY_KEY, data);
  }

  async function upsertEntry(entry) {
    const data = await loadStore();

    data.entries.push(entry);
    data.entries.sort((a, b) => (a.atMs || 0) - (b.atMs || 0));

    const sameMonth = data.entries.filter(e => e.monthKey === entry.monthKey);

    if (sameMonth.length > MAX_UNDOS_PER_MONTH) {
      const overflow = sameMonth.length - MAX_UNDOS_PER_MONTH;
      let removed = 0;

      data.entries = data.entries.filter(e => {
        if (e.monthKey === entry.monthKey && removed < overflow) {
          removed++;
          return false;
        }
        return true;
      });
    }

    await saveStore(data);
  }

  async function findEntry(monthKey) {
    const data = await loadStore();
    const list = data.entries.filter(e => e.monthKey === monthKey);

    if (!list.length) return null;

    list.sort((a, b) => (a.atMs || 0) - (b.atMs || 0));
    return list[list.length - 1];
  }

  async function removeEntry(monthKey) {
    const data = await loadStore();

    const idxs = data.entries
      .map((e, i) => ({ e, i }))
      .filter(x => x.e.monthKey === monthKey)
      .map(x => x.i);

    if (!idxs.length) return;

    const lastIndex = idxs[idxs.length - 1];
    data.entries.splice(lastIndex, 1);

    await saveStore(data);
  }

  async function countMonthEntries(monthKey) {
    const data = await loadStore();
    return data.entries.filter(e => e.monthKey === monthKey).length;
  }

  function getCurrentMonthKey() {
    return `${currentDisplayYear}-${currentDisplayMonth.toString().padStart(2, "0")}`;
  }

function bulkOrderIdentity(order) {
  const { paidByEmad, checkboxStatus, ...rest } = order || {};
  return JSON.stringify(rest);
}

function getBulkPayCandidates(mode) {
  const monthKey = getCurrentMonthKey();
  const candidates = [];

  for (const { order, sourceMonth, index } of getMonthlyOrderEntries(monthKey)) {

    /*
      يمنع سداد الطلب وخصم شريطه مرتين.
    */
    if (order.paidByEmad) {
      continue;
    }

    /*
      خيار باستثناء غير المحولة:
      نستبعد طلب التحويل الذي لم تحوّل عميلته.
      طلبات الكاش تبقى داخلة مثل النظام الحالي.
    */
    if (mode === "exceptNotTransferred") {
      if (
        order.paymentMethod === "transfer" &&
        !order.transferred
      ) {
        continue;
      }
    }

    candidates.push({
      index,
      sourceMonth,
      order
    });
  }

  return candidates;
}


function getBulkPaySummary(mode) {
  const candidates = getBulkPayCandidates(mode);

  let transferAmount = 0;
  let transferStripAmount = 0;
  let cashStripAmount = 0;

  candidates.forEach(({ order }) => {
    const stripAmount =
      getPhraseStripInfo(order).amount;

    if (order.paymentMethod === "transfer") {
      /*
        في خيار all تدخل المحولة وغير المحولة.
        وفي الخيار الآخر تكون غير المحولة مستبعدة مسبقًا.
      */
      transferAmount += Number(
        order.totalAfter || 0
      );

      transferStripAmount += stripAmount;

    } else if (order.paymentMethod === "cash") {
      /*
        لا نضيف مبلغ طلب الكاش للتحويل.
        نأخذ فقط حق عماد من الشريط.
      */
      cashStripAmount += stripAmount;
    }
  });

  const totalStripAmount =
    transferStripAmount +
    cashStripAmount;

  const rawTransferAmount =
    transferAmount -
    totalStripAmount;

  return {
    candidates,
    transferAmount,
    transferStripAmount,
    cashStripAmount,
    totalStripAmount,

    amountToTransfer:
      Math.max(0, rawTransferAmount),

    emadBalance:
      Math.max(0, -rawTransferAmount)
  };
}


function buildBulkPayMessage(mode, summary) {
  const title =
    mode === "all"
      ? "سداد المحولة وغير المحولة"
      : "سداد المحولة فقط";

  const transferLabel =
    mode === "all"
      ? "مبالغ طلبات التحويل"
      : "المبالغ المحولة من العملاء";

  const balanceHtml =
    summary.emadBalance > 0
      ? `
        <div style="
          margin-top:10px;
          padding:10px;
          background:#fff3e0;
          border:1px solid #ffcc80;
          border-radius:11px;
          text-align:center;
        ">
          <div style="font-size:0.75rem;color:#8a5a00;">
            رصيد متبقٍ لعماد
          </div>

          <strong style="
            display:block;
            margin-top:3px;
            color:#d35400;
            font-size:1.05rem;
          ">
            ${summary.emadBalance.toFixed(2)} ريال
          </strong>
        </div>
      `
      : "";

  return `
    <div style="
      font-family:'Cairo',sans-serif;
      direction:rtl;
    ">
      <div style="
        text-align:center;
        margin-bottom:13px;
      ">
        <div style="font-size:1.1rem;font-weight:900;color:#d35400;">
          💳 ${title}
        </div>

        <div style="
          margin-top:3px;
          font-size:0.72rem;
          color:#888;
        ">
          راجع المبلغ قبل تأكيد السداد
        </div>
      </div>

      <div style="
        padding:12px;
        background:#f7f8fa;
        border-radius:13px;
      ">
        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:10px;
        ">
          <span style="color:#555;font-size:0.82rem;">
            ${transferLabel}
          </span>

          <strong style="
            color:#2c3e50;
            white-space:nowrap;
          ">
            ${summary.transferAmount.toFixed(2)} ريال
          </strong>
        </div>
      </div>

      <div style="
        margin-top:10px;
        padding:12px;
        background:#f5efff;
        border:1px solid #dfcff1;
        border-radius:13px;
      ">
        <div style="
          margin-bottom:8px;
          color:#6c3483;
          font-size:0.82rem;
          font-weight:900;
        ">
          🎀 مبالغ الشريط والكرت — عماد
        </div>

        <div style="
          display:grid;
          grid-template-columns:1fr 1fr;
          gap:7px;
        ">
          <div style="
            padding:8px;
            background:#fff;
            border-radius:9px;
            text-align:center;
          ">
            <div style="font-size:0.7rem;color:#777;">
              طلبات تحويل
            </div>

            <strong style="color:#8e44ad;font-size:0.92rem;">
              ${summary.transferStripAmount.toFixed(2)} ريال
            </strong>
          </div>

          <div style="
            padding:8px;
            background:#fff;
            border-radius:9px;
            text-align:center;
          ">
            <div style="font-size:0.7rem;color:#777;">
              طلبات كاش
            </div>

            <strong style="color:#8e44ad;font-size:0.92rem;">
              ${summary.cashStripAmount.toFixed(2)} ريال
            </strong>
          </div>
        </div>

        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:10px;
          margin-top:8px;
          padding-top:8px;
          border-top:1px dashed #cdb5e3;
        ">
          <span style="font-size:0.78rem;color:#6c3483;">
            إجمالي الخصم
          </span>

          <strong style="color:#8e44ad;">
            - ${summary.totalStripAmount.toFixed(2)} ريال
          </strong>
        </div>
      </div>

      <div style="
        margin-top:11px;
        padding:13px;
        background:#eaf8ef;
        border:1px solid #b9e4c8;
        border-radius:13px;
        text-align:center;
      ">
        <div style="
          font-size:0.76rem;
          color:#55745f;
        ">
          المبلغ النهائي الذي سيُحوّل
        </div>

        <strong style="
          display:block;
          margin-top:3px;
          color:#219150;
          font-size:1.45rem;
        ">
          ${summary.amountToTransfer.toFixed(2)} ريال
        </strong>
      </div>

      ${balanceHtml}
    </div>
  `;
}

async function bulkPay(mode) {
  const snapshot = salesData;
  const snapshotText = JSON.stringify(snapshot);
  const monthKey = getCurrentMonthKey();
  const summary = getBulkPaySummary(mode);

  if (!summary.candidates.length) {
    toast(
      "لا توجد طلبات جديدة داخلة في هذا السداد."
    );
    return;
  }

  // النسخة الكاملة تُقرأ لايف فقط وقت السداد، وليس عند فتح صفحة الطلبات.
  // هذا يحافظ على النسخ الاحتياطية الكاملة بدون إبطاء فتح الصفحة.
  let liveBackupBase = {};
  try {
    liveBackupBase = await NoshiDB.exportAll();
  } catch (error) {
    console.error("تعذر تجهيز النسخة الاحتياطية قبل السداد:", error);
    toast("❌ تعذر قراءة النسخة الاحتياطية من السحابة");
    return;
  }

  if (salesData !== snapshot || JSON.stringify(snapshot) !== snapshotText || pendingOrderPaymentWrites > 0) {
    toast("تغيرت بيانات الطلبات؛ راجع السداد وحاول مرة أخرى");
    return;
  }
  const beforeFile = createBackupFile("نسخة_قبل_السداد", liveBackupBase, snapshot);
  const afterSales = cloneForBackup(snapshot);
  const changes = [];

  summary.candidates.forEach(({ index, sourceMonth, order }) => {
    // نخزن هوية الطلب الثابتة مع الشهر. index يبقى فقط لدعم السجلات القديمة.
    changes.push({
      orderId: String(order.id ?? ""),
      sourceMonth,
      index,
      // Legacy orders without IDs are matched by their unchanged non-payment fields.
      ...(order.id == null || order.id === "" ? { orderIdentity: bulkOrderIdentity(order) } : {}),
      prevPaidByEmad: !!order.paidByEmad,
      prevCheckboxStatus: !!order.checkboxStatus
    });
    afterSales[sourceMonth][index].paidByEmad = true;
    afterSales[sourceMonth][index].checkboxStatus = true;
  });

  const now = Date.now();
  const afterFile = createBackupFile("نسخة_بعد_السداد", liveBackupBase, afterSales);

  /*
    لم نغيّر آلية المشاركة أو تنزيل النسخ.
  */
  try {
    if (
      navigator.canShare &&
      navigator.canShare({
        files: [beforeFile, afterFile]
      })
    ) {
      await navigator.share({
        title: "نسخ احتياطية السداد",
        text: "نسخة قبل وبعد السداد",
        files: [beforeFile, afterFile]
      });
    } else {
      throw new Error(
        "share not supported"
      );
    }
  } catch (err) {
    downloadBackupFiles(
      beforeFile,
      afterFile
    );
  }

  let salesSaved = false;
  try {
    if (salesData !== snapshot || JSON.stringify(snapshot) !== snapshotText || pendingOrderPaymentWrites > 0) {
      const error = new Error("REVISION_CONFLICT");
      error.code = "REVISION_CONFLICT";
      throw error;
    }
    summary.candidates.forEach(({ order }) => {
      order.paidByEmad = true;
      order.checkboxStatus = true;
    });
    await NoshiDB.set("salesData", snapshot);
    salesSaved = true;
    // A rejected sales write must not leave a new undo entry behind.
    await upsertEntry({
      monthKey,
      atMs: now,
      expiresAt: now + TTL_MS,
      mode,
      changes
    });

    backupBaseData.salesData =
      cloneForBackup(salesData);

    backupBaseData.clients =
      cloneForBackup(clients);

    toast("تم السداد ✅");

    closeBulkPayModal();
    changeMonth(0);

  } catch (error) {
    console.error(
      "فشل حفظ السداد في IndexedDB:",
      error
    );

    try {
      salesData = await NoshiDB.get("salesData", {});
      changeMonth(0);
    } catch (refreshError) {
      console.error("تعذرت إعادة قراءة الطلبات:", refreshError);
    }
    toast(salesSaved
      ? "تم حفظ السداد، لكن تعذر حفظ سجل التراجع"
      : "❌ لم يتأكد حفظ السداد؛ حدّث الصفحة وراجع الطلبات قبل المحاولة");
  }
}

async function undoBulkPayCore() {
  const monthKey = getCurrentMonthKey();
  const entry = await findEntry(monthKey);

  if (!entry) {
    toast("لا توجد عملية سداد للتراجع لهذا الشهر.");
    await updateUndoUI();
    return;
  }

  if (Date.now() > entry.expiresAt) {
    await removeEntry(monthKey);
    toast("انتهت مدة التراجع (60 يوم).");
    await updateUndoUI();
    return;
  }

  if (pendingOrderPaymentWrites) { toast("انتظر اكتمال حفظ الدفع"); return; }
  try { salesData = await NoshiDB.get("salesData", {}); }
  catch (error) { toast("تعذر قراءة الطلبات؛ لم يتم التراجع"); return; }
  const targets = (entry.changes || []).map(ch => {
    const rows = salesData[ch.sourceMonth || monthKey] || [];
    const matches = rows.filter(order => ch.orderId
      ? String(order?.id ?? "") === String(ch.orderId)
      : ch.orderIdentity && bulkOrderIdentity(order) === ch.orderIdentity);
    return matches.length === 1 ? matches[0] : null;
  });
  if (targets.some(target => !target) || new Set(targets).size !== targets.length) {
    toast("تعذر تحديد أحد الطلبات الأصلية للسداد؛ لم يتم التراجع");
    return;
  }
  (entry.changes || []).forEach((ch, i) => {
    const target = targets[i];
    if (!target) return;
    target.paidByEmad = !!ch.prevPaidByEmad;
    target.checkboxStatus = !!ch.prevCheckboxStatus;
  });

  let salesSaved = false;
  try {
    await saveSalesData();
    salesSaved = true;
    await removeEntry(monthKey);

    backupBaseData.salesData = cloneForBackup(salesData);
    backupBaseData.clients = cloneForBackup(clients);

    toast("تم التراجع ↩️");
    closeBulkPayModal();
    changeMonth(0);

  } catch (error) {
    console.error("فشل التراجع عن السداد:", error);
    try {
      salesData = await NoshiDB.get("salesData", {});
      changeMonth(0);
    } catch (refreshError) {
      console.error("تعذرت إعادة قراءة الطلبات:", refreshError);
    }
    toast(salesSaved
      ? "تم حفظ التراجع لكن تعذر تحديث سجله؛ لا تكرره قبل المراجعة"
      : "❌ لم يتأكد التراجع؛ حدّث الصفحة وراجع الطلبات");
  }
}

  const modal = document.getElementById("bulkPayModal");
  const openBtn = document.getElementById("openBulkPayModalBtn");
  const closeBtn = document.getElementById("closeBulkPayModalBtn");
  const payAllBtn = document.getElementById("bulkPayAllBtn");
  const payExceptBtn = document.getElementById("bulkPayExceptNotTransferredBtn");
  const undoBtn = document.getElementById("bulkPayUndoBtn");
  const hint = document.getElementById("bulkPayHint");

  if (!modal || !openBtn || !closeBtn || !payAllBtn || !payExceptBtn || !undoBtn || !hint) {
    return;
  }

  async function openBulkPayModal() {
    modal.style.display = "flex";
    await updateUndoUI();
  }

  function closeBulkPayModal() {
    modal.style.display = "none";
  }

  window.closeBulkPayModal = closeBulkPayModal;

  async function updateUndoUI() {
    const monthKey = getCurrentMonthKey();
    const entry = await findEntry(monthKey);
    const count = await countMonthEntries(monthKey);

    if (!entry) {
      undoBtn.style.display = "none";
      hint.textContent = `الشهر الحالي: ${monthKey.replace("-", "/")}`;
      return;
    }

    const remaining = entry.expiresAt - Date.now();

    if (remaining <= 0) {
      await removeEntry(monthKey);
      undoBtn.style.display = "none";
      hint.textContent = `الشهر الحالي: ${monthKey.replace("-", "/")} — انتهت مدة التراجع.`;
      return;
    }

    const days = Math.ceil(remaining / (24 * 60 * 60 * 1000));
    undoBtn.style.display = "block";
    hint.textContent = `الشهر الحالي: ${monthKey.replace("-", "/")} — التراجع متاح لمدة ${days} يوم/أيام (متبقي ${count} عملية).`;
  }

  openBtn.addEventListener("click", () => {
    openBulkPayModal();
  });

  closeBtn.addEventListener("click", closeBulkPayModal);

  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeBulkPayModal();
  });

function openBulkPayConfirmation(mode) {
  const summary =
    getBulkPaySummary(mode);

  if (!summary.candidates.length) {
    toast(
      "لا توجد طلبات جديدة داخلة في هذا السداد."
    );
    return;
  }

confirmUI(
  buildBulkPayMessage(mode, summary),
  () => bulkPay(mode),
  true
);
}


payAllBtn.addEventListener("click", () => {
  openBulkPayConfirmation("all");
});


payExceptBtn.addEventListener("click", () => {
  openBulkPayConfirmation(
    "exceptNotTransferred"
  );
});

  undoBtn.addEventListener("click", () => {
    confirmUI("هل أنت متأكد من التراجع عن آخر عملية سداد لهذا الشهر؟", () => undoBulkPayCore());
  });
})();

// عرض عملاء اليوم (نسخة منقحة)
function showTodayCustomers() {
  const modal = document.getElementById('todayCustomersModal');
  const listContainer = document.getElementById('todayCustomersList');
  
  if (!modal) {
    console.error("modal not found");
    alert("حدث خطأ: لم يتم العثور على نافذة عرض العملاء");
    return;
  }
  if (!listContainer) {
    console.error("list container not found");
    alert("حدث خطأ: لم يتم العثور على حاوية القائمة");
    return;
  }
  
  const data = salesData || {};
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
  
  const customers = [];
  
  function convertTo12HourFormat(time24) {
    if (!time24 || time24 === "وقت غير محدد") return "وقت غير محدد";
    
    const [hours, minutes] = time24.split(':');
    let h = parseInt(hours);
    const m = minutes;
    const period = h >= 12 ? 'م' : 'ص';
    h = h % 12;
    h = h ? h : 12;
    return `${h}:${m} ${period}`;
  }
  
Object.keys(data).forEach(monthKey => {
  (data[monthKey] || []).forEach(order => {
      const slots = Array.isArray(order.deliveries) && order.deliveries.length ? order.deliveries : [{ deliveryDate: order.deliveryDate, items: order.items || [] }];
      slots.forEach((slot, slotIndex) => {
        const deliveryDate = slot.deliveryDate;
        if (!deliveryDate) return;
        const orderDateStr = String(deliveryDate).split(' ')[0];
        const time24 = String(deliveryDate).split(' ')[1] || "وقت غير محدد";
        if (orderDateStr === todayStr) {
          customers.push({
            name: order.client || "بدون اسم",
            time: convertTo12HourFormat(time24),
            total: Array.isArray(order.deliveries) && order.deliveries.length > 1
              ? (slot.items || []).reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || item.quantity || 0), 0) + Number(slot.deliveryFee || 0)
              : (order.totalAfter || 0),
            payment: order.paymentMethod || "غير محدد",
            part: Array.isArray(order.deliveries) && order.deliveries.length > 1 ? ` (${slotIndex + 1}/${order.deliveries.length})` : ""
          });
        }
      });
    });
  });
  
  if (customers.length === 0) {
    listContainer.innerHTML = '<div style="text-align:center; padding:20px;">📭 لا يوجد طلبات اليوم</div>';
  } else {
    let html = '<ul style="list-style:none; padding:0; margin:0;">';
    customers.forEach((c, i) => {
      html += `
        <li style="
          border-bottom:1px solid #eee; padding:12px 0;
          display:flex; justify-content:space-between; align-items:center;
        ">
          <div>
            <strong style="font-size:1.1em;">${i+1}. ${noshiEsc(c.name)}${c.part || ""}</strong><br>
            <small>🕒 ${c.time} | 💰 ${c.total} ريال</small>
          </div>
          <span style="
            background:${c.payment === 'cash' ? '#27ae60' : (c.payment === 'transfer' ? '#3498db' : '#e67e22')};
            color:#fff; padding:4px 8px; border-radius:8px; font-size:0.8em;
          ">
            ${c.payment === 'cash' ? 'كاش' : (c.payment === 'transfer' ? 'تحويل' : 'غير محدد')}
          </span>
        </li>
      `;
    });
    html += '</ul>';
    html += `<div style="background:#f39c12; color:#fff; padding:8px; border-radius:10px; margin-top:15px; text-align:center; font-weight:bold;">
      📊 عدد العملاء اليوم: ${customers.length}
    </div>`;
    listContainer.innerHTML = html;
  }
  
  modal.style.display = 'flex';
  if (typeof playSound === 'function') playSound('clickSound');
}

function closeTodayCustomersModal() {
  const modal = document.getElementById('todayCustomersModal');
  if (modal) modal.style.display = 'none';
}
