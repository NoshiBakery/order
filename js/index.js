/* =========================================================
   FILE: js/index.js
   SOURCE: inline script #1 from index.html
   REFACTOR RULE: extracted in the SAME parser position.
   No business logic, storage key, or execution order changed.
========================================================= */
// البيانات الأساسية
  const cakes = [
    {name: "كيكة ليمون", price: 34, img:"images/thumbs/lemon.webp"},
    {name: "كيكة سينابون", price: 38, img:"images/thumbs/cinnamon1.webp"},
    {name: "كيكة برتقال", price: 36, img:"images/thumbs/orange.webp"},
    {name: "كيكة رمل", price: 45, img:"images/thumbs/sand.webp"},
    {name: "كيكة كوكيز", price: 60, img:"images/thumbs/cookies.webp"},
    {name: "كيكة ماربل", price: 50, img:"images/thumbs/marble.webp"},
    {name: "كيكة دايجستف", price: 50, img:"images/thumbs/digestive.webp"},
    {name: "كيك دايجستف ميني", price: 60, img:"images/thumbs/digestive-mini.webp"},		
    {name: "كيكة تمر", price: 45, img:"images/thumbs/dates.webp"},
    {name: "قرص عقيلي", price: 39, img:"images/thumbs/aqeeli.webp"},
    {name: "كيكة شوكليت", price: 50, img:"images/thumbs/choco.webp"},
    {name: "ميني كيك ليمون", price: 60, img:"images/thumbs/minilemon.webp"},
    {name: "كيكة الكيري", price: 45, img:"images/thumbs/kiri.webp"},
    {name: "ماتيلدا كيك", price: 75, img:"images/thumbs/mitlda.webp"},
    {name: "كيكة الدخن", price: 60, img:"images/thumbs/dukhn.webp"}
  ];

  const sweets = [
    {name: "خلية قرفة", price: 28, img:"images/thumbs/honey1.webp"},
    {name: "خلية سمسم", price: 28, img:"images/thumbs/honey2.webp"},
    {name: "خلية سميد", price: 28, img:"images/thumbs/honey3.webp"},
    {name: "تاوة نوشي", price: 38, img:"images/thumbs/tawa.webp"},
    {name: "تاوة نوشي ميني", price: 45, img:"images/thumbs/tawamini.webp"},
    {name: "سينابون", price: 60, img:"images/thumbs/cinnabon.webp"},
    {name: "كرات الشعيرية", price: 65, img:"images/thumbs/shariya.webp"},
    {name: "فطيرة حلزونية", price: 40, img:"images/thumbs/spiral.webp"},
    {name: "تارت تفاح", price: 60, img:"images/thumbs/tart.webp"},
    {name: "تارت تشيز التمر", price: 60, img:"images/thumbs/tartdate.webp"},
    {name: "بوب كيك ليمون", price: 50, img:"images/thumbs/popcakelemon.webp"},
    {name: "بوب كيك شوكليت", price: 50, img:"images/thumbs/popcakechoco.webp"},
    {name: "بسبوسة", price: 60, img:"images/thumbs/basbousa.webp"},
    {name: "تشيز القشد", price: 55, img:"images/thumbs/chesedate.webp"},
    {name: "فطيرة المربى", price: 50, img:"images/thumbs/jam.webp"},
    {name: "وردات الشوكولاتة", price: 60, img:"images/thumbs/rose.webp"},
    {name: "تارت البيكان", price: 65, img:"images/thumbs/bekan.webp"},		
  ];

  const extras = [
    {name: "صحن تقديم", price: 10, img:"images/thumbs/plate.webp"},
    {name: "مندوب", price: 10, img:"images/thumbs/delivery.webp"},	    
	{name: "مندوب", price: 25, img:"images/thumbs/delivery.webp"},
	{name: "شريط عبارة", price: 5, img: "images/thumbs/phrase.webp"},
	{name: "كرت رسالة", price: 5, img: "images/thumbs/card.webp"},
    {name: "تكلفة إضافية", price: 5, img: "images/thumbs/extra.webp"}
  ];
  // البيانات الأساسية
  const mandoubs = [
    {name: "ماهر", id: 1},
    {name: "اياد", id: 2},
    {name: "عماد", id: 3},
    {name: "عبد الملك", id: 4},
    {name: "عبدالرحمن", id: 5}
  ];

  // المتغيرات العامة
  let globalNote = "";
  let lastGlobalNoteApplied = "";
  let cart = [];
  let total = 0;
  let generalDiscount = 0;
  let activeCoupon = null;
  let preparingCouponCode = "";
  let preparingCouponDiscount = 0;
  let paymentMethod = null;
  let currentEditIndex = null;
  let clients = [];
  let selectedMandoub = null; // هنا مرة واحدة فقط
  let deliveryPlan = null;
  let deliveryPlanSignature = "";

async function initIndexStorage() {
  if (!window.NoshiDB) {
    throw new Error("ملف db.js غير مربوط أو لم يتم تحميله");
  }

  clients = await NoshiDB.get("clients", []);

  if (!Array.isArray(clients)) {
    clients = [];
  }
}

  // العناصر الرئيسية
  const cakesContainer = document.getElementById("cakesContainer");
  const sweetsContainer = document.getElementById("sweetsContainer");
  const extrasContainer = document.getElementById("extrasContainer");
  const cartList = document.getElementById("cartList");
  const totalElAmount = document.querySelector("#total .amount");
  const msgBox = document.getElementById("msgBox");
  const clearCartBtn = document.getElementById("clearCartBtn");
  const copyOrderBtn = document.getElementById("copyOrderBtn");
  const discountInput = document.getElementById("discountInput");
  const applyDiscountBtn = document.getElementById("applyDiscountBtn");
  const editModal = document.getElementById("editModal");
  const editQtyInput = document.getElementById("editQty");
  const editPriceInput = document.getElementById("editPrice");
  const editDiscountInput = document.getElementById("editDiscount");
  const editNotesInput = document.getElementById("editNotes");
  const clientSelect = document.getElementById("clientSelect");

  // الأصوات
  const addSound = document.getElementById("addSound");
  const removeSound = document.getElementById("removeSound");
  const copySound = document.getElementById("copySound");
  const discountSound = document.getElementById("discountSound");
  const approveSound = document.getElementById("approveSound");
  const paymentSound = document.getElementById("paymentSound");
  const noteSound = document.getElementById("noteSound");

// الطلب الذي فتحته هذه الصفحة للتعديل. الحفظ يعتمد عليه، لا على علامة قديمة في التخزين.
let activeEditingOrder = null;
// طلب الموقع الذي تجهّزه هذه الصفحة. لا يرتبط بطلب آخر يُسجّل بعد مسح السلة.
let activeIncomingDraft = null;
let orderSaveStarted = false;

// نمسح علامة التعديل فقط إذا كانت لنفس الطلب؛ قد يكون تبويب آخر يعدّل طلبًا غيره.
async function clearEditingMark(order) {
  const mark = await NoshiDB.get("editingOrder", null);
  if (mark && String(mark.order?.id ?? "") === String(order?.id ?? "")) await NoshiDB.remove("editingOrder");
}

// خروج من التعديل بصفحة نظيفة. الطلب الأصلي لا يتغير.
async function leaveEditing() {
  try {
    await clearEditingMark(activeEditingOrder?.order);
  } catch (error) {
    console.error("تعذر إلغاء التعديل:", error);
    alert("تعذر إلغاء التعديل الآن. حدّث الصفحة ثم أعد المحاولة.");
    return;
  }
  window.location.replace("index.html");
}

async function clearIncomingMark(draft) {
  const mark = await NoshiDB.get("incomingOrderDraft", null);
  if (mark && String(mark.externalRequestId || "") === String(draft?.externalRequestId || "")) await NoshiDB.remove("incomingOrderDraft");
}

// مسح السلة أثناء تجهيز طلب موقع: الطلب يبقى جديدًا في طلبات الموقع، والصفحة تفتح نظيفة.
async function clearIncomingOrder() {
  if (orderSaveStarted) return;
  const yes = await NoshiUI.confirm(
    `طلب ${activeIncomingDraft.clientName || "العميلة"} ما راح ينقبل، ويبقى في طلبات الموقع.`,
    { title: "إلغاء تجهيز طلب الموقع؟", confirmText: "إلغاء التجهيز", cancelText: "متابعة التجهيز" }
  );
  if (!yes || orderSaveStarted) return;
  try {
    await clearIncomingMark(activeIncomingDraft);
  } catch (error) {
    console.error("تعذر إلغاء تجهيز طلب الموقع:", error);
    alert("تعذر إلغاء التجهيز الآن. لم تتغير حالة طلب الموقع.");
    return;
  }
  window.location.replace("index.html");
}

async function cancelEditing() {
  if (orderSaveStarted) return;
  const yes = await NoshiUI.confirm(
    `لن تُحفظ تغييراتك، وطلب ${activeEditingOrder.order.client || "العميلة"} الأصلي يبقى كما هو.`,
    { title: "إلغاء التعديل؟", confirmText: "إلغاء التعديل", cancelText: "متابعة التعديل" }
  );
  if (yes && !orderSaveStarted) await leaveEditing();
}

let editedOrderGoneShown = false;
async function handleEditedOrderGone() {
  if (editedOrderGoneShown) return;
  editedOrderGoneShown = true;
  await NoshiUI.alert("هذا الطلب محذوف، فلا يمكن تعديله. ستفتح لك صفحة المنتجات من جديد.", { title: "الطلب محذوف" });
  await leaveEditing();
}

// قد يكون الطلب حُذف من هذا الجهاز أو غيره. فشل القراءة لا يعني أنه محذوف.
async function checkEditedOrderExists() {
  const id = String(activeEditingOrder?.order?.id ?? "");
  if (!id) return;
  try {
    const sales = await NoshiDB.get("salesData", null);
    if (!sales || typeof sales !== "object" || orderSaveStarted) return;
    const exists = Object.values(sales).some(rows => Array.isArray(rows) && rows.some(o => String(o?.id ?? "") === id));
    if (!exists) await handleEditedOrderGone();
  } catch (error) {
    console.warn("تعذر التأكد من وجود الطلب:", error);
  }
}

// تهيئة الصفحة
document.addEventListener("DOMContentLoaded", async () => {
  try {
    await NoshiAuth.guard();
    await initIndexStorage();
  } catch (error) {
    console.error("فشل تحميل بيانات الصفحة:", error);
    if (error && (error.status === 401 || error.message === "unauthorized")) return;
    alert("تعذر تحميل بيانات الصفحة الآن. لم يتم تعديل أي بيانات. تحقق من الاتصال ثم أعد المحاولة.");
    return;
  }
  renderProducts(cakes, cakesContainer);
  renderProducts(sweets, sweetsContainer);
  renderProducts(extras, extrasContainer);
  loadClientsToSelect();
  setupEventListeners();
  clientPhoneModal = createClientPhoneModal();
  clientSelect.addEventListener("change", checkClientPhone);
  
  // ✅ إذا فيه طلب قديم يتم تحريره
  const editingOrder = await NoshiDB.get("editingOrder", null);
  activeEditingOrder = editingOrder;
  if (editingOrder) {
    document.getElementById("editingOrderBarText").textContent = editingOrder.order.client || "";
    document.getElementById("cancelEditingBtn").addEventListener("click", cancelEditing);
    document.getElementById("editingOrderBar").hidden = false;
    checkEditedOrderExists();
    cart = editingOrder.order.items.map(i => ({
      name: i.name,
      originalName: i.originalName || i.name,
      price: i.price,
      originalPrice: i.price,
      qty: i.qty,
      discount: i.discount || 0,
      notes: i.notes || "",
      // Preserve product selections in the item note during invoice edits.
      notesLocked: /(?:نوع الدقيق|مستوى السكر):/.test(String(i.notes || "")),
      customName: i.customName || "",
      img: i.img || ([...cakes, ...sweets, ...extras].find(p => p.name === (i.originalName || i.name))?.img || "")
    }));
    activeCoupon = editingOrder.order.couponCode
      ? {
          code: String(editingOrder.order.couponCode),
          type: String(editingOrder.order.couponDiscountType || ""),
          value: Number(editingOrder.order.couponDiscountValue || 0),
          allowStacking: Boolean(editingOrder.order.couponAllowStacking),
          originalDiscount: Number(
            editingOrder.order.couponOriginalDiscount ??
            editingOrder.order.couponDiscount ??
            0
          ),
          originalSignature: String(
            editingOrder.order.couponOriginalSignature || ""
          )
        }
      : null;
    // ✅ العميل + الدفع + المندوب
    clientSelect.value = editingOrder.order.client || "";
    paymentMethod = editingOrder.order.paymentMethod || null;
    selectedMandoub = editingOrder.order.mandoub || null;
    if (Array.isArray(editingOrder.order.deliveries) && editingOrder.order.deliveries.length > 1) {
      // نحفظ التوزيع القديم ونحوّله إلى وحدات عند فتح مخطط التقسيم.
      const units = expandDeliveryUnits();
      const availableByItem = new Map();
      units.forEach(u => {
        if (!availableByItem.has(u.itemIndex)) availableByItem.set(u.itemIndex, []);
        availableByItem.get(u.itemIndex).push(u.key);
      });
      deliveryPlan = editingOrder.order.deliveries.map((slot, slotIndex) => {
        const keys = [];
        (slot.items || []).forEach(si => {
          const itemIndex = cart.findIndex(ci => String(ci.originalName || ci.name) === String(si.originalName || si.name));
          const pool = availableByItem.get(itemIndex) || [];
          const take = Math.max(0, Math.floor(Number(si.qty || si.quantity || 0)));
          keys.push(...pool.splice(0, take));
        });
        return {
          id: slot.id || `slot-${slotIndex}`,
          deliveryDate: String(slot.deliveryDate || '').replace(' ', 'T'),
          mandoub: slot.mandoub || slot.deliveryPerson || '__UNASSIGNED__',
          deliveryFee: Number(slot.deliveryFee || 0),
          delivered: !!slot.delivered,
          deliveryPaid: !!slot.deliveryPaid,
          unitKeys: keys
        };
      });
      deliveryPlanSignature = cartDeliverySignature();
      updateSplitDeliverySummary();
    }

    if (selectedMandoub) {
      document.getElementById("selectMandoubBtn").textContent = "🚚 " + selectedMandoub;
    }

    // ✅ استرجاع الخصم العام
    generalDiscount = Number(editingOrder.order.generalDiscount || 0);
    if (typeof discountInput !== "undefined" && discountInput) {
      discountInput.value = generalDiscount > 0 ? generalDiscount : "";
    }

// ✅ استرجاع الملاحظة العامة عند تحرير الفاتورة
var noteVal = (editingOrder.order && editingOrder.order.globalNote) ? editingOrder.order.globalNote : "";
var globalNoteInputEl2 = document.getElementById("globalNoteInput");
if (globalNoteInputEl2) globalNoteInputEl2.value = noteVal;

// نخلي المتغير نفسه يتحدث (إذا تستخدمه لاحقًا)
if (typeof globalNote !== "undefined") {
  globalNote = noteVal;
}


    // ✅ تحديث السلة بعد استرجاع الخصم/الملاحظة
    updateCart();

    // ✅ تثبيت وقت/تاريخ التسليم عند التعديل (تعبئة تلقائية)
const deliveryInputEl = document.getElementById("deliveryDateInput");
if (deliveryInputEl && editingOrder.order && editingOrder.order.deliveryDate) {
  deliveryInputEl.value = String(editingOrder.order.deliveryDate).replace(" ", "T");
}

// ✅ مهم بعد تعبئة وقت التسليم تلقائياً
updateApproveButtonState();
  } else {
    // طلب مقبول من لوحة الموقع الخارجي: نعبّي النموذج فقط، ويبقى المندوب وطريقة الدفع للمستخدم.
    const incomingDraft = await NoshiDB.get("incomingOrderDraft", null);
	  preparingCouponCode = String(incomingDraft?.couponCode || "");
preparingCouponDiscount = Math.max(
  0,
  Number(incomingDraft?.couponDiscount || 0)
);
    if (incomingDraft && Array.isArray(incomingDraft.items)) {
      activeIncomingDraft = incomingDraft;
      const incomingBar=document.getElementById('incomingDraftBar');
      const incomingBarText=document.getElementById('incomingDraftBarText');
      if(incomingBar){
        incomingBar.hidden=false;
if (incomingBarText) {
  const couponAmount = Number(incomingDraft.couponDiscount || 0);
  const couponInfo = couponAmount > 0
    ? ` · 🎟️ كود ${incomingDraft.couponCode || "خصم"}: −${couponAmount.toFixed(2)} ر.س`
    : "";

  incomingBarText.textContent =
    `#${incomingDraft.externalOrderNumber || incomingDraft.externalRequestId || ""} · ${incomingDraft.clientName || ""}${couponInfo}`;
}      }
      const cancelIncomingBtn=document.getElementById('cancelIncomingDraftBtn');
      if(cancelIncomingBtn && !cancelIncomingBtn.dataset.bound){
        cancelIncomingBtn.dataset.bound='1';
        cancelIncomingBtn.addEventListener('click',async()=>{
          const yes=window.NoshiUI ? await NoshiUI.confirm('سيتم إلغاء تجهيز هذا الطلب والعودة لطلبات الموقع بدون قبول الطلب أو حفظه داخليًا.',{title:'رجوع بدون قبول',confirmText:'رجوع',cancelText:'متابعة التجهيز'}) : confirm('الرجوع بدون حفظ؟');
          if(!yes)return;
          try{await NoshiDB.remove('incomingOrderDraft');location.href='dashboard.html';}
          catch(error){console.error(error);window.NoshiUI?NoshiUI.alert('تعذر إلغاء التجهيز الآن. لم يتم تغيير حالة الطلب الخارجي.',{title:'تعذر الرجوع'}):alert('تعذر الرجوع');}
        });
      }
      cart = incomingDraft.items.map(i => ({
        name: i.name, originalName: i.originalName || i.name,
        price: Number(i.price || 0), originalPrice: Number(i.originalPrice ?? i.price ?? 0),
        qty: Math.max(1, Number(i.qty || 1)), discount: Number(i.discount || 0),
        notes: i.notes || "",
        notesLocked: Boolean(i.notesLocked || /(?:نوع الدقيق|مستوى السكر):/.test(String(i.notes || ""))),
        customName: i.customName || "",
        img: i.img || ([...cakes, ...sweets, ...extras].find(p => p.name === (i.originalName || i.name))?.img || "")
      }));
	activeCoupon = incomingDraft.couponCode
  ? {
      code: String(incomingDraft.couponCode),
      type: String(incomingDraft.couponDiscountType || ""),
      value: Number(incomingDraft.couponDiscountValue || 0),
      allowStacking: Boolean(incomingDraft.couponAllowStacking),
      originalDiscount: Number(incomingDraft.couponDiscount || 0),
      originalSignature: ""
    }
  : null;

if (activeCoupon) {
  activeCoupon.originalSignature = couponCartSignature();
}	
      clientSelect.value = incomingDraft.clientName || "";
      const deliveryInput = document.getElementById("deliveryDateInput");
      if (deliveryInput && incomingDraft.deliveryDate) deliveryInput.value = String(incomingDraft.deliveryDate).replace(" ", "T");
      const noteInput = document.getElementById("globalNoteInput");
      if (noteInput) noteInput.value = incomingDraft.globalNote || "";
      globalNote = incomingDraft.globalNote || "";
      paymentMethod = null;
      selectedMandoub = null;
      updateCart();
      updateApproveButtonState();
    }
  }
});



  // دوال العرض
  function renderProducts(products, container) {
    container.innerHTML = "";
    products.forEach((p) => {
      const prodDiv = document.createElement("div");
      prodDiv.className = "product";
      prodDiv.innerHTML = `
        <img src="${p.img}" alt="${p.name}" loading="lazy" decoding="async">
        <button onclick="addToCart(this, '${p.name}', ${p.price})">
          <span class="name">${p.name}</span>
          <span class="price">${p.price} ريال</span>
        </button>
      `;
      container.appendChild(prodDiv);
    });
  }

  function updateProductButtons() {
    document.querySelectorAll('.product button').forEach(btn => {
      const btnName = btn.querySelector('.name').textContent;
      btn.classList.toggle('added', cart.some(item => item.name === btnName));
    });
  }

  // دوال العمليات
function addToCart(button, name, price) {
    let item = cart.find(i => i.name === name);
    if (item && name === "مندوب" && Number(item.price) !== Number(price)) {
        // رسوم التوصيل 10 أو 25 بنفس الاسم: الضغط على الثانية يبدّل السعر ولا يجمعهما.
        item.price = price;
        item.originalPrice = price;
        showMessage(`🚚 رسوم التوصيل صارت ${price} ريال`);
    } else if (item) {
        item.qty++;
    } else {
cart.push({
  name: name,
  originalName: name,
  price: price,
  originalPrice: price,
  qty: 1,
  discount: 0,
  notes: "",
  notesLocked: false,
  customName: "",
  img: ([...cakes, ...sweets, ...extras].find(p => p.name === name)?.img || "")
});

    }

    updateCart();

    // ✅ تشغيل صوت جديد في كل مرة
    const sound = new Audio('add.mp3');
    sound.play();

    showMessage(`تمت إضافة ${name}`);
}

  function removeFromCart(index) {
    cart.splice(index, 1);
    updateCart();
    removeSound.currentTime = 0;
    removeSound.play();
  }

  function openEditModal(index) {
    currentEditIndex = index;
    const item = cart[index];

    const editNameInput = document.getElementById("editName");
    const editNameLabel = document.getElementById("editNameLabel");

    if (item.originalName === "تكلفة إضافية") {
      editNameInput.style.display = "block";
      editNameLabel.style.display = "block";
      editNameInput.value = item.customName || item.originalName;
    } else {
      editNameInput.style.display = "none";
      editNameLabel.style.display = "none";
    }

    editQtyInput.value = item.qty;
    editPriceInput.value = item.price.toFixed(2);
    editDiscountInput.value = item.discount;
    editNotesInput.value = item.notes || "";

    editModal.style.display = "flex";
  }

  function saveEdit() {
    const qty = Number(editQtyInput.value);
    const price = Number(editPriceInput.value);
    const discount = Number(editDiscountInput.value);
    const notes = editNotesInput.value.trim();
    const customNameInput = document.getElementById("editName").value.trim();

    if (qty <= 0 || price < 0) {
      alert("يرجى إدخال كمية وسعر صحيحين.");
      return;
    }

    const item = cart[currentEditIndex];
    item.qty = qty;
    item.price = price;
    item.discount = discount;
    item.notes = notes;
	// إذا المستخدم كتب ملاحظة لهذا المنتج يدويًا، نقفلها ضد الملاحظة العامة
item.notesLocked = (notes.trim() !== "" && notes.trim() !== globalNote);


    if (item.originalName === "تكلفة إضافية") {
      item.customName = customNameInput || item.originalName;
      item.name = item.customName;
    } else {
      item.name = item.originalName;
    }

    updateCart();
    closeEditModal();
  }

  function closeEditModal() {
    editModal.style.display = "none";
  }

function loadClientsToSelect() {
  const input = document.getElementById("clientSelect");
  const list  = document.getElementById("clientsList");

  if (!input || !list) return;

  list.innerHTML = "";

  if (clients.length === 0) {
    input.placeholder = "لا يوجد عملاء مسجلين";
    input.disabled = true;
    return;
  }

  input.disabled = false;
  input.placeholder = "ابحث عن العميل...";

  clients.forEach(client => {
    const option = document.createElement("option");
    option.value = (client.name || "").trim();
    list.appendChild(option);
  });
}


  function showMessage(text) {
    msgBox.textContent = text;
    msgBox.classList.add("show");
    
    setTimeout(() => {
      msgBox.classList.remove("show");
    }, 2000);
  }
  
  
function normalizeSaudiPhone(phone) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return { valid: true, normalized: "", formatted: "" };
  if (digits.startsWith("00966")) digits = digits.slice(5);
  else if (digits.startsWith("966")) digits = digits.slice(3);
  else if (digits.startsWith("0")) digits = digits.slice(1);
  if (!/^5\d{8}$/.test(digits)) return { valid: false, normalized: "", formatted: "" };
  return { valid: true, normalized: "+966" + digits, formatted: `+966 ${digits.slice(0,2)} ${digits.slice(2,5)} ${digits.slice(5)}` };
}
function normalizePhoneForMatch(phone) {
  const result = normalizeSaudiPhone(phone);
  return result.valid ? result.normalized : "";
}
function formatSaudiPhone(phone) {
  const result = normalizeSaudiPhone(phone);
  return result.valid ? result.formatted : null;
}
function quickClientPhoneExists(phone) {
  const normalized = normalizePhoneForMatch(phone);
  return normalized && clients.some(c => normalizePhoneForMatch(c.phone) === normalized);
}

function openQuickClientModal() {
  document.getElementById("quickClientModal").style.display = "flex";

  document.getElementById("quickClientName").value = "";
  document.getElementById("quickClientPhone").value = "";

  const today = noshiToday();
  document.getElementById("quickClientDate").value = today;
}

function closeQuickClientModal() {
  document.getElementById("quickClientModal").style.display = "none";
}

async function saveQuickClient() {
  const name = document.getElementById("quickClientName").value.trim();
  let phone = document.getElementById("quickClientPhone").value.trim();
  const formattedPhone = formatSaudiPhone(phone);
  if (formattedPhone === null) {
    alert("رقم الجوال غير صحيح. استخدم رقم سعودي مثل 0501234567");
    return;
  }
  phone = formattedPhone;
  const date = document.getElementById("quickClientDate").value;

  if (!name) {
    alert("يرجى إدخال اسم العميل");
    return;
  }

  const exists = clients.some(
    c => c.name.trim().toLowerCase() === name.toLowerCase()
  );

  if (exists) {
    alert("هذا العميل موجود مسبقًا");
    return;
  }

  if (quickClientPhoneExists(phone)) {
    alert("رقم الجوال مسجل لعميل آخر");
    return;
  }

  const newClient = {
    id: Date.now().toString(),
    name: name,
    phone: phone,
    date: date
  };

  clients.push(newClient);

  try {
  await NoshiDB.set("clients", clients);
} catch (error) {
  console.error("فشل حفظ العميل في IndexedDB:", error);
  alert("حدث خطأ أثناء حفظ العميل");
  return;
}

  loadClientsToSelect();

  document.getElementById("clientSelect").value = name;

  closeQuickClientModal();

  showMessage("✅ تم إضافة العميل: " + name);
}
  
// دوال المودال
function openMandoubModal() {
  document.getElementById('mandoubModal').style.display = 'flex';
}

function closeMandoubModal() {
  document.getElementById('mandoubModal').style.display = 'none';
}

function selectMandoub(name) {
  selectedMandoub = name;
  document.getElementById('selectMandoubBtn').textContent =
    name === "__UNASSIGNED__" ? "⚪ لم يتم تحديد المندوب" : `🚚 ${name}`;
  document.getElementById('mandoubSelectError').style.display = 'none';
  closeMandoubModal();
  updateApproveButtonState();
}

  // دوال الأحداث
  function setupEventListeners() {
  document.getElementById("pasteGlobalNoteBtn").addEventListener("click", pasteGlobalNote);
  document.getElementById("applyGlobalNoteBtn").addEventListener("click", applyGlobalNote);
  document.getElementById("clearGlobalNoteBtn").addEventListener("click", clearGlobalNote);

    clearCartBtn.addEventListener("click", clearCart);
//  copyOrderBtn.addEventListener("click", copyOrder);
    applyDiscountBtn.addEventListener("click", applyDiscount);
clientSelect.addEventListener("input", () => {
  document.getElementById("clientSelectError").style.display = "none";

  const v = clientSelect.value.trim();
  clientSelect.classList.remove("is-valid","is-invalid");

  if (v) {
    const ok = clients.some(c => (c.name || "").trim() === v);
    clientSelect.classList.add(ok ? "is-valid" : "is-invalid");
  }

  updateApproveButtonState();
});

    
    document.querySelectorAll('.payment-method-btn').forEach(btn => {
      btn.addEventListener('click', function() {
        document.querySelectorAll('.payment-method-btn').forEach(b => {
          b.style.background = '#f0f0f0';
          b.style.color = '#333';
        });
        
        this.style.background = '#e67e22';
        this.style.color = 'white';
        paymentMethod = this.dataset.method;
        document.getElementById("paymentError").style.display = "none";
        updateApproveButtonState();
        
        paymentSound.currentTime = 0;
        paymentSound.play().catch(e => console.log("Error playing sound:", e));
      });
    });
    
    document.getElementById("approveOrderBtn").addEventListener("click", approveOrder);
  }

  function clearCart() {
    // أثناء تعديل فاتورة: مسح السلة وحدها يجعل الطلب التالي يُحفظ فوق الطلب القديم.
    if (activeEditingOrder) return cancelEditing();
    // ومثله طلب الموقع: الطلب التالي كان يُسجّل على أنه طلب الموقع.
    if (activeIncomingDraft) return clearIncomingOrder();
    cart = [];
    generalDiscount = 0;
    paymentMethod = null;
    
    discountInput.value = "";
    clientSelect.value = "";
    
    document.querySelectorAll('.payment-method-btn').forEach(b => {
      b.style.background = '#f0f0f0';
      b.style.color = '#333';
    });

    updateCart();
    removeSound.currentTime = 0;
    removeSound.play();

    clearCartBtn.classList.add("active");
    clearCartBtn.textContent = "تم حذف الطلب!";

    setTimeout(() => {
      clearCartBtn.classList.remove("active");
      clearCartBtn.textContent = "🗑️ حذف كل الطلب";
    }, 2000);
  }

  function copyOrder() {
    if (cart.length === 0) {
      alert("السلة فارغة!");
      return;
    }

    let message = `*🧾 طلبك من نوشي بيكري 💕:*\n\n`;
    let originalTotal = 0;
    let individualDiscounts = [];
    let allNotes = [];

    cart.forEach(item => {
      const qty = item.qty;
      const originalUnitPrice = item.originalPrice;
      const originalSubtotal = originalUnitPrice * qty;
      originalTotal += originalSubtotal;

      message += `* ${item.name} × ${qty} = ${originalSubtotal.toFixed(2)} ريال\n`;

      if (item.discount > 0) {
        individualDiscounts.push({ name: item.name, discount: item.discount });
      }

      if (item.notes && item.notes.trim() !== "") {
        allNotes.push(`- ${item.name}: ${item.notes.trim()}`);
      }
    });

    if (generalDiscount > 0 || individualDiscounts.length > 0) {
      message += `\n`;

      if (generalDiscount > 0) {
        message += `🏷️ تم تطبيق خصم عام ${generalDiscount}% على جميع المنتجات.\n`;
      }

      if (individualDiscounts.length > 0) {
        message += individualDiscounts.length === 1 ? 
          `🏷️ تم تطبيق خصم على المنتج التالي:\n` : 
          `🏷️ وتم تطبيق خصومات على المنتجات التالية:\n`;

        individualDiscounts.forEach(d => {
          message += `• ${d.name}: ${d.discount}%\n`;
        });
      }

      message += `\n💰 السعر قبل الخصم: ${originalTotal.toFixed(2)} ريال\n`;
      message += `✅ الإجمالي النهائي: ${total.toFixed(2)} ريال\n`;
    } else {
      message += `\n✅ الإجمالي النهائي: ${total.toFixed(2)} ريال\n`;
    }

    if (allNotes.length > 0) {
      message += `\n💬 ملاحظات الطلب:\n${allNotes.join('\n')}\n`;
    }


    message += `\n\n*شكراً لثِقتكم في نوشي بيكري!*\n*نسعد بخدمتكم دائمًا بأطيب النكهات وبـجودة مميزة 💖🍰!*`;

    navigator.clipboard.writeText(message).then(() => {
      showMessage("تم نسخ الطلب!");
      copySound.currentTime = 0;
      copySound.play();

      copyOrderBtn.classList.add("active");
      const originalText = copyOrderBtn.textContent;
      copyOrderBtn.textContent = "تم النسخ!✅";
      setTimeout(() => {
        copyOrderBtn.classList.remove("active");
        copyOrderBtn.textContent = originalText;
      }, 1500);
    });
  }

  function applyDiscount() {
    const val = Number(discountInput.value);
    if (val < 0 || val > 100 || isNaN(val)) {
      alert("يرجى إدخال نسبة خصم صحيحة بين 0 و 100.");
      return;
    }
    generalDiscount = val;
    updateCart();
    discountSound.currentTime = 0;
    discountSound.play();

    applyDiscountBtn.classList.add("added");
    const originalText = applyDiscountBtn.textContent;
    applyDiscountBtn.textContent = "تم التطبيق ✅️";
    setTimeout(() => {
      applyDiscountBtn.classList.remove("added");
      applyDiscountBtn.textContent = originalText;
    }, 2000);
  }
// =====================================================
// NOSHI PRINT - إرسال الطلبات المعتمدة للطباعة
// =====================================================

function buildNoshiPrintPayload(order) {
  const rawDelivery = String(order.deliveryDate || "").trim();

  // التاريخ والوقت مفصولان بالشكل الذي يفهمه Worker الطباعة
  const match = rawDelivery.match(
    /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?/
  );

  const items = (Array.isArray(order.items) ? order.items : [])
    .map(item => ({
      id: String(
        item.productId ||
        item.originalName ||
        item.name ||
        ""
      ).trim() + (
        /(?:نوع الدقيق|مستوى السكر):/.test(String(item.notes || ""))
          ? ` | ${String(item.notes).trim().slice(0,75)}` : ""
      ),

      // NOSHI option notes accompany this item's name on both print copies.
      // Other legacy item notes remain unchanged (no new printing behavior).
      name: String(item.name || "").trim() + (
        /(?:نوع الدقيق|مستوى السكر):/.test(String(item.notes || ""))
          ? ` | ${String(item.notes).trim().slice(0,90)}` : ""
      ),
      qty: Number(item.qty || 0),
      price: Number(item.price || 0),
      discount: Number(item.discount || 0),
      notes: String(item.notes || "")
    }));

  return {
    // نفس معرف الطلب عند إنشائه وتعديله
    internalId: String(order.id),

// رقم الطلب الظاهر على الفاتورة: نفس رقم الموقع الخارجي
invoiceNumber: order.externalOrderNumber
  ? String(order.externalOrderNumber).padStart(4, "0")
  : String(order.id),

    client: String(order.client || ""),
    deliveryDate: match ? match[1] : rawDelivery,
    deliveryTime: match ? (match[2] || "") : "",

    globalNote: String(order.globalNote || ""),
    items,

generalDiscount: Number(order.generalDiscount || 0),

couponCode: String(order.couponCode || ""),
couponDiscount: Math.max(0, Number(order.couponDiscount || 0)),
gift: order.gift ? {senderName:String(order.gift.senderName||'').slice(0,80),recipientName:String(order.gift.recipientName||'').slice(0,80)} : null,

totalBefore: Number(order.totalBefore || 0),
totalAfter: Number(order.totalAfter || 0),
  };
}

async function sendApprovedOrderToNoshiPrint(order, target) {
  if (!window.NoshiAuth || !NoshiAuth.enabled()) {
    throw new Error("PRINT_REQUIRES_CLOUD_CONNECTION");
  }

  const payload = buildNoshiPrintPayload(order);
  if (target) payload.printTarget = target;

  if (!payload.internalId || !payload.invoiceNumber) {
    throw new Error("PRINT_ORDER_ID_MISSING");
  }

  if (!payload.deliveryDate || !payload.deliveryTime) {
    throw new Error("PRINT_DELIVERY_DATE_MISSING");
  }

  return await NoshiAuth.api("/api/print/order", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

// Only edits ask; new orders keep the existing automatic two-copy path.
function chooseEditedOrderPrint() {
  return new Promise(resolve => {
    const dialog = document.createElement("dialog");
    dialog.className = "noshi-edit-print-dialog";
    dialog.setAttribute("aria-labelledby", "noshiEditPrintTitle");
    dialog.innerHTML = `<h2 id="noshiEditPrintTitle">🧾 تم حفظ التعديل</h2><p>تبغى تطبع أي فاتورة؟</p>
      <button type="button" data-target="customer">👤 فاتورة العميلة</button>
      <button type="button" data-target="kitchen">👩‍🍳 فاتورة المطبخ</button>
      <button type="button" data-target="both">🖨️ الفاتورتين</button>
      <button type="button" data-target="none" autofocus>حفظ بدون طباعة</button>`;
    const finish = target => { dialog.close(); dialog.remove(); resolve(target); };
    dialog.addEventListener("click", e => { const button = e.target.closest("button[data-target]"); if (button) finish(button.dataset.target); });
    dialog.addEventListener("cancel", e => { e.preventDefault(); finish("none"); });
    document.body.appendChild(dialog);
    dialog.showModal();
  });
}

// =====================================================
let approveOrderInFlight = false;
// إذا انقطع الرد أثناء الحفظ، إعادة الضغط تستخدم نفس رقم الطلب فلا يتكرر.
let pendingNewOrder = null;

// الحقول التي تتغير من صفحة الفاتورة. غيرها (السداد، التحويل، التسليم...) يبقى من آخر نسخة محفوظة.
const INVOICE_FIELDS = ["client", "clientId", "items", "paymentMethod", "deliveryPerson", "mandoub", "mandoubId",
  "generalDiscount", "couponCode", "couponDiscount", "globalNote", "totalBefore", "totalAfter", "deliveryDate", "deliveries"];
const KEEP_ON_EDIT = ["id", "date", "transferred", "cashReceived", "status", "delivered", "deliveryPaid", "paidByEmad", "checkboxStatus",
  "externalRequestId", "externalOrderNumber", "source", "gift"];

function mergeEditedOrder(saved, edited) {
  const merged = { ...saved, ...edited };
  for (const key of KEEP_ON_EDIT) {
    if (Object.prototype.hasOwnProperty.call(saved, key)) merged[key] = saved[key];
    else delete merged[key];
  }
  return merged;
}

async function approveOrder() {
	
  if (approveOrderInFlight) return;
  if (!validateBeforeApprove()) return;

  approveOrderInFlight = true;
  const approveButton = document.getElementById("approveOrderBtn");
  if (approveButton) approveButton.disabled = true;

  try {
    // ✅ وضع التعديل كما فُتح في هذه الصفحة
    var editingOrder = activeEditingOrder;

    // ✅ وقت/تاريخ التسليم (قفل أمان عند التعديل)
    var deliveryInputEl = document.getElementById("deliveryDateInput");
    var deliveryDateValue = deliveryInputEl ? deliveryInputEl.value : "";

    // وقت قديم (إذا كنا نعدّل فاتورة)
    var oldDeliveryDate = "";
    if (editingOrder && editingOrder.order && editingOrder.order.deliveryDate) {
      oldDeliveryDate = editingOrder.order.deliveryDate;
    }

    // النهائي: الجديد إذا موجود، وإلا القديم
    var finalDeliveryDateRaw = deliveryDateValue || oldDeliveryDate;

    // تحقق
    if (!finalDeliveryDateRaw) {
      document.getElementById("deliveryDateError").style.display = "block";
      return;
    } else {
      document.getElementById("deliveryDateError").style.display = "none";
    }

    // نخزنها بصيغة موحدة: "YYYY-MM-DD HH:MM" (بدون T)
    var finalDeliveryDate = String(finalDeliveryDateRaw).replace("T", " ");

    const now = new Date();
    if (!editingOrder && !pendingNewOrder) pendingNewOrder = { id: Date.now(), at: now };
    const orderId = editingOrder ? Date.now() : pendingNewOrder.id;
    const chosenClient = clientSelect.value.trim();
    const selectedClient = clients.find(c => (c.name || "").trim() === chosenClient);
    const activePlan = hasValidDeliveryPlan() ? deliveryPlanToSavedSlots(deliveryPlan) : null;
    if (activePlan && activePlan.length) {
      finalDeliveryDate = activePlan[0].deliveryDate;
      selectedMandoub = activePlan[0].mandoub || "__UNASSIGNED__";
    }
    const selectedMandoubObj = mandoubs.find(m => m.name === selectedMandoub);

    

    // حساب المبالغ
    const originalTotal = calculateOriginalTotal();

    // نحدد كود الخصم للطلب
    const couponCodeForOrder = activeCoupon?.code || "";

    // حماية عند تعديل طلب عليه كوبون ناقص البيانات
    if (
      activeCoupon &&
      couponCartSignature() !== activeCoupon.originalSignature &&
      (
        !["percent", "fixed"].includes(activeCoupon.type) ||
        !Number.isFinite(activeCoupon.value) ||
        activeCoupon.value <= 0
      )
    ) {
      alert(
        "تعذر إعادة حساب الكوبون لأن شروطه الأصلية غير متوفرة. لا يمكن اعتماد الطلب بعد التعديل."
      );
      return;
    }

    // حساب الخصم حسب الكميات الحالية
    const couponDiscountForOrder = activeCoupon
      ? calculateActiveCouponDiscount()
      : 0;

    // الإجمالي بعد خصم الكوبون مرة واحدة
    const totalAfterDiscounts = couponMoney(
      Math.max(0, total - couponDiscountForOrder)
    );

    // ✅ جلب الملاحظة العامة من الخانة مباشرة (الأدق)
    var globalNoteInputEl = document.getElementById("globalNoteInput");
    var savedGlobalNote = globalNoteInputEl ? (globalNoteInputEl.value || "").trim() : "";

    // تاريخ إنشاء الطلب ثابت ولا يتغير عند تعديل الفاتورة.
    // تاريخ التسليم مستقل عنه ولا يتغير إلا إذا غيّره المستخدم صراحة.
    const createdAt = (editingOrder && editingOrder.order && editingOrder.order.date)
      ? String(editingOrder.order.date)
      : `${now.getFullYear()}-${(now.getMonth()+1).toString().padStart(2,"0")}-${now.getDate().toString().padStart(2,"0")} ${now.getHours().toString().padStart(2,"0")}:${now.getMinutes().toString().padStart(2,"0")}`;

    const orderData = {
      id: orderId,
      date: createdAt,
      client: chosenClient,
      clientId: selectedClient ? selectedClient.id : null,
      deliveryPerson: selectedMandoub === "__UNASSIGNED__" ? null : selectedMandoub,
      mandoub: selectedMandoub === "__UNASSIGNED__" ? null : selectedMandoub,
      mandoubId: selectedMandoubObj ? selectedMandoubObj.id : null,
      items: [...cart],
      paymentMethod: paymentMethod,
      transferred: editingOrder?.order?.transferred ?? false,
      cashReceived: editingOrder?.order?.cashReceived ?? false,

      generalDiscount: generalDiscount,

      couponCode: couponCodeForOrder,
      couponDiscount: couponDiscountForOrder,
      couponDiscountType: activeCoupon?.type || "",
      couponDiscountValue: activeCoupon?.value || 0,
      couponAllowStacking: activeCoupon?.allowStacking || false,
      couponOriginalDiscount: activeCoupon?.originalDiscount || 0,
      couponOriginalSignature: activeCoupon?.originalSignature || "",

      globalNote: savedGlobalNote,

      totalBefore: originalTotal.toFixed(2),
      totalAfter: totalAfterDiscounts.toFixed(2),
      status: editingOrder?.order?.status || "pending",
      deliveryDate: finalDeliveryDate,
      delivered: editingOrder?.order?.delivered ?? false,
      deliveryPaid: editingOrder?.order?.deliveryPaid ?? false,
      deliveries: activePlan || undefined
    };

    // عند تعديل طلب موجود نحافظ على هويته الخارجية كما هي.
    if (editingOrder?.order) {
      if (editingOrder.order.externalRequestId) orderData.externalRequestId = editingOrder.order.externalRequestId;
      if (editingOrder.order.externalOrderNumber) orderData.externalOrderNumber = editingOrder.order.externalOrderNumber;
      if (editingOrder.order.source) orderData.source = editingOrder.order.source;
      if (editingOrder.order.gift) orderData.gift = editingOrder.order.gift;
    }

    // إذا كان الطلب قادمًا من الموقع الخارجي نحفظ معرفه لمنع التكرار لاحقًا في D1.
const incomingDraft = !editingOrder ? activeIncomingDraft : null;
	  if (incomingDraft && incomingDraft.externalRequestId) {
      orderData.externalRequestId = incomingDraft.externalRequestId;
      orderData.externalOrderNumber = incomingDraft.externalOrderNumber || incomingDraft.externalRequestId;
      orderData.source = "website";
      if(incomingDraft.gift){orderData.gift = incomingDraft.gift;}
    }

    let salesData = await NoshiDB.get("salesData", {});
    if (!salesData || typeof salesData !== "object" || Array.isArray(salesData)) {
      salesData = {};
    }

    // حماية من تكرار طلب الموقع: لو تم الحفظ داخليًا ثم فشل تحديث حالة الطلب الخارجي،
    // إعادة المحاولة لا تنشئ فاتورة ثانية؛ فقط تحاول إغلاق الطلب الخارجي من جديد.
    if (!editingOrder && incomingDraft?.externalRequestId) {
      let existingExternal = null;
      for (const [existingMonth, monthOrders] of Object.entries(salesData)) {
        if (!Array.isArray(monthOrders)) continue;
        const existingIndex = monthOrders.findIndex(o => String(o?.externalRequestId || "") === String(incomingDraft.externalRequestId));
        if (existingIndex >= 0) { existingExternal = { month: existingMonth, index: existingIndex, order: monthOrders[existingIndex] }; break; }
      }
      if (existingExternal) {
        try {
          if (NoshiAuth.enabled()) {
            await NoshiAuth.api(`/api/incoming-orders/${encodeURIComponent(incomingDraft.externalRequestId)}/accept`, { method: 'POST' });
          }
        } catch (e) {
          if (!(e?.status === 409 && e?.data?.error === 'ORDER_ALREADY_DECIDED')) throw e;
        }
        await clearIncomingMark(incomingDraft);
        showMessage("✅ هذا الطلب محفوظ مسبقًا ولم يتم تكراره");
        setTimeout(() => { window.location.href = `order.html#order-${existingExternal.order.id}`; }, 700);
        return;
      }
    }

    const createdNow = pendingNewOrder?.at || now;
    const monthKey = `${createdNow.getFullYear()}-${(createdNow.getMonth() + 1)
      .toString()
      .padStart(2, "0")}`;

    if (!salesData[monthKey]) {
      salesData[monthKey] = [];
    }

    // ✅ التحقق إذا كنا نعدل فاتورة قديمة
    if (editingOrder) {
      const originalId = editingOrder?.order?.id;
      orderData.id = originalId || orderData.id;

      // لا نعتمد على index قديم فقط؛ نبحث عن نفس الطلب بهويته الأصلية.
      let editTarget = null;
      for (const [existingMonth, monthOrders] of Object.entries(salesData)) {
        if (!Array.isArray(monthOrders)) continue;
        const existingIndex = monthOrders.findIndex(o => String(o?.id ?? "") === String(originalId ?? ""));
        if (existingIndex >= 0) {
          editTarget = { month: existingMonth, index: existingIndex };
          break;
        }
      }

      // لو لم نجد الأصل نوقف الحفظ بدل إنشاء نسخة ثانية بأي حال.
      if (!editTarget) {
        throw Object.assign(new Error("EDIT_ORDER_NOT_FOUND"), { code: "EDIT_ORDER_NOT_FOUND" });
      }

      const savedOrder = salesData[editTarget.month][editTarget.index];
      const changedElsewhere = INVOICE_FIELDS.some(key => JSON.stringify(savedOrder[key]) !== JSON.stringify(editingOrder.order[key]));
      if (changedElsewhere) throw Object.assign(new Error("ORDER_CHANGED"), { code: "ORDER_CHANGED" });
      const mergedOrder = mergeEditedOrder(savedOrder, orderData);
      // التوصيلات المقسمة تحمل حالة التسليم والسداد بداخلها، فنبقيها من آخر نسخة.
      if (Array.isArray(mergedOrder.deliveries) && Array.isArray(savedOrder.deliveries)) {
        mergedOrder.deliveries.forEach(slot => {
          const before = savedOrder.deliveries.find(item => item && slot && item.id === slot.id);
          if (before) { slot.delivered = !!before.delivered; slot.deliveryPaid = !!before.deliveryPaid; }
        });
      }
      Object.keys(orderData).forEach(key => { delete orderData[key]; });
      Object.assign(orderData, mergedOrder);
      salesData[editTarget.month][editTarget.index] = orderData;
    } else {
      // إنشاء طلب جديد، أو إكمال محاولة سابقة انقطع ردها.
      const already = salesData[monthKey].findIndex(o => String(o?.id ?? "") === String(orderId));
      if (already >= 0) salesData[monthKey][already] = orderData;
      else salesData[monthKey].push(orderData);
    }

    // نحفظ أولًا. لا نحذف وضع التعديل إلا بعد نجاح الحفظ السحابي.
    orderSaveStarted = true;
    await NoshiDB.set("salesData", salesData);
    pendingNewOrder = null;
    if (editingOrder) {
      await clearEditingMark(editingOrder.order);
    }

// صفحة المناديب تعتمد على salesData مباشرة؛ لا نكرر نفس الطلب في mandoubOrders.
// إزالة النسخة المكررة تقلل حجم الكتابة وتمنع حالة نجاح salesData وفشل النسخة الثانية.

    if (!editingOrder && incomingDraft && incomingDraft.externalRequestId) {
      try {
        if (NoshiAuth.enabled()) {
          await NoshiAuth.api(`/api/incoming-orders/${encodeURIComponent(incomingDraft.externalRequestId)}/accept`, { method: 'POST' });
        }
        await clearIncomingMark(incomingDraft);
      } catch (externalError) {
        // الطلب الداخلي محفوظ بالفعل. نبقي الـdraft محليًا حتى تعيد المحاولة؛
        // فحص externalRequestId أدناه يمنع إنشاء نسخة داخلية ثانية.
        console.error("تم حفظ الطلب داخليًا وتعذر إغلاق الطلب الخارجي:", externalError);
        showMessage("⚠️ تم حفظ الطلب، لكن تعذر تحديث حالة طلب الموقع. أعد المحاولة عند توفر الاتصال.");
      }
    }
    // =====================================================
    // NOSHI PRINT - بعد نجاح حفظ الفاتورة داخليًا
    // =====================================================

    try {
      const printTarget = editingOrder ? await chooseEditedOrderPrint() : undefined;
      if (printTarget !== "none") {
        const printResult =
          await sendApprovedOrderToNoshiPrint(orderData, printTarget);

        if (printResult.ok && printResult.print?.changed === false) {
          console.log(
            "NOSHI PRINT: لا توجد تغييرات تستدعي الطباعة"
          );
        } else {
          console.log(
            "NOSHI PRINT: تم إرسال مهمة الطباعة",
            printResult
          );
        }

      }
    } catch (printError) {

      // مهم: الطلب محفوظ مسبقًا، لذلك لا نعيد حفظه
      // ولا نعتبر فشل الطباعة فشلًا في حفظ الطلب.

      console.error(
        "NOSHI PRINT: تعذر تأكيد إرسال الفاتورة",
        printError
      );

      alert(
        "تم حفظ الطلب بنجاح في نوشي الداخلي، " +
        "لكن تعذر تأكيد إرسال الفاتورة للطابعة.\n\n" +
        "تحقق من سجل NOSHI Print قبل إعادة الطباعة " +
        "حتى لا تتكرر الفاتورة."
      );

    }

    // =====================================================
    approveSound.currentTime = 0;
    approveSound.play();

    resetSystem();

    showMessage("تم حفظ الطلب بنجاح ✅");

    setTimeout(() => {
      window.location.href = `order.html#order-${orderData.id}`;
    }, 1000);

  } catch (error) {
    console.error("فشل حفظ الطلب في IndexedDB:", error);
    approveOrderInFlight = false;
    orderSaveStarted = false;
    if (approveButton) approveButton.disabled = false;
    if (error.code === "EDIT_ORDER_NOT_FOUND") {
      await handleEditedOrderGone();
    } else if (error.code === "REVISION_CONFLICT") {
      alert("تم تعديل الطلبات من جهاز آخر. لم يُحفظ هذا الطلب؛ اضغط الحفظ مرة أخرى لإعادة قراءة البيانات.");
    } else if (error.code === "ORDER_CHANGED") {
      alert("تغيّرت هذه الفاتورة من جهاز آخر بعد ما فتحتها للتعديل. لم يُحفظ تعديلك؛ ارجع لصفحة الطلبات وافتح التعديل من جديد.");
    } else if (error.code === "EXTERNAL_ORDER_EXISTS") {
      alert("طلب الموقع هذا محفوظ مسبقًا من جهاز آخر. لم يتكرر.");
    } else {
      alert("❌ لم يتأكد حفظ الطلب. اضغط الحفظ مرة أخرى؛ لن يتكرر الطلب.");
    }
  }
}

// دالة لصق الملاحظة من الحافظة
async function pasteGlobalNote() {
  try {
    const text = await navigator.clipboard.readText();
    if (text && text.trim() !== "") {
      document.getElementById("globalNoteInput").value = text.trim();
      showMessage("تم لصق الملاحظة 📋");
      
      // صوت تأكيد
      const sound = new Audio('add.mp3');
      sound.play().catch(e => console.log("Error playing sound:", e));
    } else {
      showMessage("الحافظة فارغة أو لا تحتوي على نص");
    }
  } catch (err) {
    console.error("فشل قراءة الحافظة:", err);
    // بديل يدوي للمتصفحات التي لا تدعم Clipboard API
    const text = await NoshiUI.prompt("الرجاء لصق الملاحظة هنا:", { title: "لصق الملاحظة", multiline: true, placeholder: "الصق الملاحظة هنا" });
    if (text && text.trim() !== "") {
      document.getElementById("globalNoteInput").value = text.trim();
      showMessage("تم لصق الملاحظة 📋");
    }
  }
}
function applyGlobalNote() {
  const input = document.getElementById("globalNoteInput");
  const val = (input.value || "").trim();
  globalNote = val;

  applyGlobalNoteToCart();

  showMessage(val ? "تم تطبيق الملاحظة ✅" : "الملاحظة فارغة");
  
  // تشغيل صوت التأكيد
  if (noteSound) {
    noteSound.currentTime = 0;
    noteSound.play().catch(e => console.log("Error playing note sound:", e));
  }
}

function clearGlobalNote() {
  document.getElementById("globalNoteInput").value = "";
  globalNote = "";

  // نحذفها من المنتجات اللي كانت ماخذتها من الملاحظة العامة فقط
  // ما عدا "مندوب" و "صحن تقديم"
  cart.forEach(item => {
    if (
      item.originalName !== "مندوب" && 
      item.originalName !== "صحن تقديم" &&
      item.originalName !== "شريط عبارة" &&
      item.originalName !== "كرت رسالة" &&
      !item.notesLocked && 
      item.notes === lastGlobalNoteApplied
    ) {
      item.notes = "";
    }
  });

  lastGlobalNoteApplied = "";
  updateCart();
  showMessage("تم مسح الملاحظة ✅");
  
  // تشغيل صوت المسح
  if (removeSound) {
    removeSound.currentTime = 0;
    removeSound.play().catch(e => console.log("Error playing remove sound:", e));
  }
}

function applyGlobalNoteToCart() {
  // نطبقها على كل المنتجات ما عدا "مندوب" و "صحن تقديم"
  cart.forEach(item => {
    if (item.originalName === "مندوب" || item.originalName === "صحن تقديم" || item.originalName === "شريط عبارة" || item.originalName === "كرت رسالة") return;

    // إذا المنتج عليه ملاحظة خاصة (من التعديل اليدوي) ما نلمسه
    if (item.notesLocked) return;

    // نحدث الملاحظة
    item.notes = globalNote;
  });

  lastGlobalNoteApplied = globalNote;
  updateCart();
}



function cartDeliverySignature() {
  return JSON.stringify(cart.map((item, index) => ({
    index,
    name: item.originalName || item.name || "",
    qty: Number(item.qty || 0),
    price: Number(item.price || 0),
    discount: Number(item.discount || 0),
    notes: String(item.notes || ""),
    customName: String(item.customName || "")
  })));
}

function splitEligibleIndexes() {
  const out = [];
  cart.forEach((item, index) => {
    const name = String(item.originalName || item.name || "").trim();
    if (name !== "مندوب" && Number(item.qty || 0) > 0) out.push(index);
  });
  return out;
}

function expandDeliveryUnits() {
  const units = [];
  splitEligibleIndexes().forEach(itemIndex => {
    const item = cart[itemIndex];
    const qty = Math.max(0, Math.floor(Number(item.qty || 0)));
    for (let unitNo = 1; unitNo <= qty; unitNo++) {
      const knownProduct = [...cakes, ...sweets, ...extras].find(p => p.name === (item.originalName || item.name));
      units.push({
        key: `i${itemIndex}-u${unitNo}`,
        itemIndex,
        unitNo,
        label: String(item.customName || item.name || "منتج"),
        image: String(item.img || knownProduct?.img || "")
      });
    }
  });
  return units;
}

function currentDeliveryFeeTotal() {
  const item = cart.find(i => String(i.originalName || i.name || "").trim() === "مندوب");
  if (!item) return 0;
  return Math.max(0, Number(item.price || 0) * Math.max(1, Number(item.qty || 1)));
}

function currentDeliveryFeeUnit() {
  const item = cart.find(i => String(i.originalName || i.name || "").trim() === "مندوب");
  if (!item) return 0;
  return Math.max(0, Number(item.price || 0));
}

/* =========================================================
   DELIVERY FEE DISTRIBUTION CONTRACT
   - No separate "smart distribution" button exists.
   - The total delivery amount already present in the cart is the budget.
   - New automatic slots share the remaining budget equally.
   - A fee edited by the user becomes manual and is never overwritten.
   - Legacy saved split fees without feeManual are preserved as manual.
========================================================= */
function rebalanceDeliveryFees(plan){
  if(!Array.isArray(plan)||!plan.length)return;
  const budgetCents=Math.max(0,Math.round(currentDeliveryFeeTotal()*100));
  const manual=plan.filter(s=>s.feeManual);
  const automatic=plan.filter(s=>!s.feeManual);
  if(!automatic.length)return;
  const manualCents=manual.reduce((sum,s)=>sum+Math.max(0,Math.round(Number(s.deliveryFee||0)*100)),0);
  const remaining=Math.max(0,budgetCents-manualCents);
  const base=Math.floor(remaining/automatic.length);
  let extra=remaining-base*automatic.length;
  automatic.forEach(slot=>{
    const cents=base+(extra>0?1:0);
    if(extra>0)extra--;
    slot.deliveryFee=cents/100;
  });
}

function normalizePlanForCurrentCart(existing) {
  const units = expandDeliveryUnits();
  const allKeys = new Set(units.map(u => u.key));
  const firstDate = document.getElementById('deliveryDateInput')?.value || '';
  const firstMandoub = selectedMandoub || '__UNASSIGNED__';
  const baseFee = currentDeliveryFeeUnit();
  const plan = Array.isArray(existing) ? existing.map((slot, idx) => ({
    id: String(slot.id || `slot-${Date.now()}-${idx}`),
    deliveryDate: String(slot.deliveryDate || '').replace(' ', 'T'),
    mandoub: slot.mandoub || slot.deliveryPerson || '__UNASSIGNED__',
    deliveryFee: Math.max(0, Number(slot.deliveryFee || 0)),
    // Old multi-slot orders predate feeManual; preserve those saved fees.
    feeManual: Object.prototype.hasOwnProperty.call(slot,'feeManual') ? !!slot.feeManual : (Array.isArray(existing) && existing.length > 1),
    unitKeys: Array.isArray(slot.unitKeys) ? slot.unitKeys.filter(k => allKeys.has(k)) : []
  })) : [];

  if (!plan.length) {
    plan.push({
      id: `slot-${Date.now()}-0`,
      deliveryDate: firstDate,
      mandoub: firstMandoub,
      deliveryFee: currentDeliveryFeeTotal(),
      feeManual: false,
      unitKeys: units.map(u => u.key)
    });
  }

  const assigned = new Set(plan.flatMap(s => s.unitKeys));
  const missing = units.map(u => u.key).filter(k => !assigned.has(k));
  plan[0].unitKeys.push(...missing);
  return plan;
}

function deliveryPlanToSavedSlots(plan) {
  const units = expandDeliveryUnits();
  const unitMap = new Map(units.map(u => [u.key, u]));
  return plan.map((slot, slotIndex) => {
    const grouped = new Map();
    (slot.unitKeys || []).forEach(key => {
      const unit = unitMap.get(key);
      if (!unit) return;
      grouped.set(unit.itemIndex, (grouped.get(unit.itemIndex) || 0) + 1);
    });
    const items = [...grouped.entries()].map(([itemIndex, qty]) => ({
      ...cart[itemIndex],
      qty
    }));
    return {
      id: slot.id || `delivery-${slotIndex + 1}`,
      deliveryDate: String(slot.deliveryDate || '').replace('T', ' '),
      mandoub: slot.mandoub === '__UNASSIGNED__' ? null : slot.mandoub,
      deliveryPerson: slot.mandoub === '__UNASSIGNED__' ? null : slot.mandoub,
      deliveryFee: Math.max(0, Number(slot.deliveryFee || 0)),
      feeManual: !!slot.feeManual,
      items,
      delivered: !!slot.delivered,
      deliveryPaid: !!slot.deliveryPaid
    };
  });
}

function updateDeliveryFeeItemFromPlan(plan) {
  const totalFee = plan.reduce((sum, slot) => sum + Math.max(0, Number(slot.deliveryFee || 0)), 0);
  const idx = cart.findIndex(i => String(i.originalName || i.name || '').trim() === 'مندوب');
  if (idx >= 0) {
    cart[idx].qty = 1;
    cart[idx].price = totalFee;
    cart[idx].originalPrice = totalFee;
  } else if (totalFee > 0) {
    cart.push({
      name: 'مندوب', originalName: 'مندوب', price: totalFee, originalPrice: totalFee,
      qty: 1, discount: 0, notes: '', customName: ''
    });
  }
  updateCart();
}

function hasValidDeliveryPlan() {
  return Array.isArray(deliveryPlan) && deliveryPlan.length > 1 && deliveryPlanSignature === cartDeliverySignature();
}

function updateSplitDeliverySummary() {
  const el = document.getElementById('splitDeliverySummary');
  const btn = document.getElementById('splitDeliveryBtn');
  if (!el || !btn) return;
  if (!hasValidDeliveryPlan()) {
    el.style.display = 'none';
    btn.textContent = '🧩 تقسيم الطلب على أكثر من موعد / مندوب';
    return;
  }
  const pieces = deliveryPlan.reduce((n, s) => n + (s.unitKeys?.length || 0), 0);
  el.style.display = 'block';
  el.textContent = `✅ مقسّم على ${deliveryPlan.length} مواعيد — ${pieces} قطعة موزعة`;
  btn.textContent = '🧩 تعديل تقسيم التسليم';
}

function openSplitDeliveryPlanner() {
  const units = expandDeliveryUnits();
  if (!units.length) {
    NoshiUI.alert('أضف منتجات للسلة أولًا.', { title: 'تقسيم التسليم' });
    return;
  }

  let working = normalizePlanForCurrentCart(hasValidDeliveryPlan() ? deliveryPlan : null);
  document.getElementById('splitDeliveryPlanner')?.remove();
  document.getElementById('splitPlannerStyles')?.remove();

  const style = document.createElement('style');
  style.id = 'splitPlannerStyles';
  style.textContent = `
    #splitDeliveryPlanner{position:fixed;inset:0;z-index:1000000;background:rgba(20,20,24,.58);display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;direction:rtl}
    #splitDeliveryPlanner *{box-sizing:border-box}
    #splitDeliveryPlanner .sp-panel{width:min(96vw,840px);max-height:94dvh;overflow:auto;background:#f7f7f9;border-radius:24px;box-shadow:0 24px 70px rgba(0,0,0,.30);padding:14px;-webkit-overflow-scrolling:touch}
    #splitDeliveryPlanner .sp-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;position:sticky;top:-14px;z-index:20;background:#f7f7f9;padding:12px 2px 10px}
    #splitDeliveryPlanner .sp-title{font-size:20px;font-weight:950;color:#241f2b}
    #splitDeliveryPlanner .sp-close{width:44px;height:44px;min-width:44px;border:0;border-radius:13px;background:#fff;color:#d63031;font-size:24px;box-shadow:0 2px 10px rgba(0,0,0,.08);cursor:pointer}
    #splitDeliveryPlanner .sp-slot{background:#fff;border:1px solid #e5e1ea;border-radius:18px;padding:12px;margin:10px 0;box-shadow:0 3px 14px rgba(31,25,39,.045)}
    #splitDeliveryPlanner .sp-slot-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px}.sp-slot-title{font-size:16px;font-weight:950;color:#332b3d}.sp-count{font-size:12px;color:#777;background:#f2f0f4;padding:5px 8px;border-radius:999px}
    #splitDeliveryPlanner .sp-remove{border:0;background:#fff0ee;color:#c0392b;border-radius:10px;padding:8px 10px;font-weight:850;cursor:pointer}
    #splitDeliveryPlanner .sp-fields{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr) minmax(74px,.45fr);gap:7px;align-items:end}.sp-field{min-width:0;font-size:10px;font-weight:850;color:#615969}.sp-field input,.sp-field select{display:block;width:100%;min-width:0;height:34px;margin-top:4px;border:1px solid #ddd8e2;border-radius:9px;background:#fff;padding:3px 6px;font:700 10.5px -apple-system,BlinkMacSystemFont,'Segoe UI',Tahoma,Arial,sans-serif;color:#27232c;outline:none}.sp-field input[type=datetime-local]{font-size:9.5px;padding-inline:3px}.sp-field input:focus,.sp-field select:focus{border-color:#8b78e6;box-shadow:0 0 0 2px rgba(139,120,230,.10)}
    #splitDeliveryPlanner .sp-drop{min-height:108px;margin-top:9px;padding:8px;border:2px dashed #d8d1e8;border-radius:14px;background:#fbfaff;transition:.15s;cursor:pointer}.sp-drop.is-target{border-color:#6c5ce7;background:#f0edff}.sp-drop.has-selection{border-color:#6c5ce7;background:#f6f3ff}
    #splitDeliveryPlanner .sp-drop-label{font-size:11px;color:#6f6680;margin:0 2px 7px;font-weight:800}.sp-empty{display:grid;place-items:center;min-height:70px;color:#766a84;font-size:12px;font-weight:800}
    #splitDeliveryPlanner .sp-products{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px;align-items:start}
    #splitDeliveryPlanner .sp-unit{position:relative;min-width:0;background:#fff;border:1px solid #e3dfe7;border-radius:13px;padding:6px;box-shadow:0 2px 8px rgba(0,0,0,.055);cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}.sp-unit.selected{border:2px solid #2f80ed;background:#eaf4ff;box-shadow:0 0 0 4px rgba(47,128,237,.16),0 4px 12px rgba(47,128,237,.13);transform:translateY(-1px)}.sp-unit.selected .sp-unit-name{color:#1559a6}.sp-unit img{display:block;width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:9px;background:#f1f1f1;pointer-events:none}.sp-unit-name{font-size:11px;font-weight:900;color:#332c38;text-align:center;line-height:1.3;margin-top:6px;min-height:29px;display:flex;align-items:center;justify-content:center;pointer-events:none}
        #splitDeliveryPlanner .sp-add{width:100%;min-height:50px;border:1.5px dashed #8170d4;border-radius:14px;background:#f0edff;color:#5746b3;font-weight:950;font-size:14px;margin:7px 0;cursor:pointer}
    #splitDeliveryPlanner .sp-actions{display:flex;gap:8px;position:sticky;bottom:-14px;z-index:20;background:#f7f7f9;padding:10px 0 3px}.sp-cancel,.sp-save{min-height:50px;border:0;border-radius:14px;font-weight:950;font-size:15px;cursor:pointer}.sp-cancel{flex:1;background:#e9e7eb;color:#514b58}.sp-save{flex:1.5;background:#27ae60;color:#fff}
    @media(max-width:640px){#splitDeliveryPlanner{padding:0;align-items:flex-end}#splitDeliveryPlanner .sp-panel{width:100%;max-width:none;max-height:96dvh;border-radius:24px 24px 0 0;padding:12px 10px max(12px,env(safe-area-inset-bottom))}.sp-fields{grid-template-columns:minmax(0,1.35fr) minmax(82px,.65fr)!important;gap:6px!important}.sp-fields .sp-field:first-child{grid-column:1/-1}.sp-field{font-size:9.5px!important}.sp-field input,.sp-field select{height:32px!important;font-size:10px!important;padding:3px 5px!important}.sp-field input[type=datetime-local]{font-size:9px!important}.sp-products{grid-template-columns:repeat(3,minmax(0,1fr))!important}.sp-unit-name{font-size:10.5px!important}.sp-drop{min-height:102px!important}}
  `;
  document.head.appendChild(style);

  const overlay = document.createElement('div');
  overlay.id = 'splitDeliveryPlanner';
  const panel = document.createElement('div');
  panel.className = 'sp-panel';
  panel.innerHTML = `
    <div class="sp-top">
      <div><div class="sp-title">تقسيم التسليم</div></div>
      <button type="button" class="sp-close" data-close aria-label="إغلاق">×</button>
    </div>
    <div id="plannerSlots"></div>
    <button type="button" id="plannerAddSlot" class="sp-add">＋ إضافة موعد تسليم</button>
    <div class="sp-actions"><button type="button" id="plannerCancel" class="sp-cancel">إلغاء</button><button type="button" id="plannerSave" class="sp-save">حفظ التقسيم</button></div>`;
  overlay.appendChild(panel);
  document.body.appendChild(overlay);

  const slotsEl = panel.querySelector('#plannerSlots');
  const unitMap = new Map(units.map(u => [u.key, u]));
  const mandoubOptions = ['ماهر','اياد','عماد','عبد الملك','عبدالرحمن','__UNASSIGNED__'];
  let selectedUnitKey = null;

  function moveUnit(key, targetId) {
    if (!unitMap.has(key)) return;
    const source = working.find(slot => (slot.unitKeys || []).includes(key));
    const target = working.find(slot => slot.id === targetId);
    if (!target) return;
    if (source === target) { render(); return; }
    working.forEach(slot => { slot.unitKeys = (slot.unitKeys || []).filter(k => k !== key); });
    target.unitKeys.push(key);
    render();
  }

  function makeUnitCard(key) {
    const u = unitMap.get(key);
    if (!u) return null;
    const card = document.createElement('div');
    card.className = 'sp-unit' + (selectedUnitKey === key ? ' selected' : '');
    card.dataset.unit = key;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-pressed', selectedUnitKey === key ? 'true' : 'false');
    card.setAttribute('aria-label', `اختيار ${u.label}`);

    if (u.image) {
      const img = document.createElement('img');
      img.src = u.image;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      card.appendChild(img);
    } else {
      const placeholder = document.createElement('div');
      placeholder.style.cssText = 'width:100%;aspect-ratio:1/1;border-radius:9px;background:#f3f1f5;display:grid;place-items:center;font-size:28px;pointer-events:none';
      placeholder.textContent = '🍰';
      card.appendChild(placeholder);
    }
    const name = document.createElement('div');
    name.className = 'sp-unit-name';
    name.textContent = u.label;
    card.appendChild(name);

    const choose = () => {
      selectedUnitKey = selectedUnitKey === key ? null : key;
      render();
    };
    card.addEventListener('click', choose);
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); }
    });
    return card;
  }

  function render() {
    slotsEl.innerHTML = '';
    working.forEach((slot, idx) => {
      const section = document.createElement('section');
      section.className = 'sp-slot';
      section.dataset.slotId = slot.id;

      const head = document.createElement('div');
      head.className = 'sp-slot-head';
      const headInfo = document.createElement('div');
      headInfo.style.cssText = 'display:flex;align-items:center;gap:7px;min-width:0';
      const title = document.createElement('strong');
      title.className = 'sp-slot-title';
      title.textContent = `التسليم ${idx + 1}`;
      const count = document.createElement('span');
      count.className = 'sp-count';
      count.textContent = `${(slot.unitKeys || []).length} قطعة`;
      headInfo.append(title, count);
      head.appendChild(headInfo);
      if (working.length > 1) {
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'sp-remove';
        remove.textContent = 'حذف';
        remove.addEventListener('click', () => {
          const removed = working.splice(idx, 1)[0];
          if (working[0]) working[0].unitKeys.push(...(removed.unitKeys || []));
          if (selectedUnitKey && (removed.unitKeys || []).includes(selectedUnitKey)) selectedUnitKey = null;
          rebalanceDeliveryFees(working);
          render();
        });
        head.appendChild(remove);
      }
      section.appendChild(head);

      const fields = document.createElement('div');
      fields.className = 'sp-fields';
      const dateLabel = document.createElement('label');
      dateLabel.className = 'sp-field';
      dateLabel.textContent = 'التاريخ والوقت';
      const dateInput = document.createElement('input');
      dateInput.type = 'datetime-local';
      dateInput.value = slot.deliveryDate || '';
      dateInput.addEventListener('change', () => { slot.deliveryDate = dateInput.value; });
      dateLabel.appendChild(dateInput);

      const mandoubLabel = document.createElement('label');
      mandoubLabel.className = 'sp-field';
      mandoubLabel.textContent = 'المندوب';
      const mandoubSelect = document.createElement('select');
      mandoubOptions.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m;
        opt.textContent = m === '__UNASSIGNED__' ? 'لم يتم تحديد المندوب' : m;
        opt.selected = slot.mandoub === m;
        mandoubSelect.appendChild(opt);
      });
      mandoubSelect.addEventListener('change', () => { slot.mandoub = mandoubSelect.value; });
      mandoubLabel.appendChild(mandoubSelect);

      const feeLabel = document.createElement('label');
      feeLabel.className = 'sp-field';
      feeLabel.textContent = 'التوصيل';
      const feeInput = document.createElement('input');
      feeInput.type = 'number'; feeInput.min = '0'; feeInput.step = '0.5'; feeInput.inputMode = 'decimal';
      feeInput.value = String(Number(slot.deliveryFee || 0));
      feeInput.addEventListener('input', () => { slot.deliveryFee = Math.max(0, Number(feeInput.value || 0)); });
      feeInput.addEventListener('change', () => {
        slot.deliveryFee = Math.max(0, Number(feeInput.value || 0));
        slot.feeManual = true;
        rebalanceDeliveryFees(working);
        render();
      });
      feeLabel.appendChild(feeInput);
      fields.append(dateLabel, mandoubLabel, feeLabel);
      section.appendChild(fields);

      const drop = document.createElement('div');
      drop.className = 'sp-drop';
      drop.dataset.dropSlot = slot.id;
      const label = document.createElement('div');
      label.className = 'sp-drop-label';
      label.textContent = 'اسحب منتجًا هنا';
      drop.appendChild(label);
      const productGrid = document.createElement('div');
      productGrid.className = 'sp-products';
      (slot.unitKeys || []).forEach(key => {
        const unitCard = makeUnitCard(key);
        if (unitCard) productGrid.appendChild(unitCard);
      });
      if (!productGrid.children.length) {
        const empty = document.createElement('div');
        empty.className = 'sp-empty';
        empty.textContent = selectedUnitKey ? 'اضغط هنا لنقل المنتج المحدد' : 'اختر منتجًا أولًا';
        drop.appendChild(empty);
      } else {
        drop.appendChild(productGrid);
      }
      if (selectedUnitKey) drop.classList.add('has-selection');
      drop.addEventListener('click', e => {
        if (e.target.closest('.sp-unit')) return;
        if (!selectedUnitKey) return;
        const movingKey = selectedUnitKey;
        selectedUnitKey = null;
        moveUnit(movingKey, slot.id);
      });
      section.appendChild(drop);
      slotsEl.appendChild(section);
    });
  }

  panel.querySelector('#plannerAddSlot').addEventListener('click', () => {
    const first = working[0] || {};
    working.push({
      id: `slot-${Date.now()}-${working.length}`,
      deliveryDate: first.deliveryDate || document.getElementById('deliveryDateInput')?.value || '',
      mandoub: first.mandoub || selectedMandoub || '__UNASSIGNED__',
      deliveryFee: 0,
      feeManual: false,
      unitKeys: []
    });
    rebalanceDeliveryFees(working);
    render();
    panel.scrollTo({ top: panel.scrollHeight, behavior: 'smooth' });
  });


  const close = () => { overlay.remove(); style.remove(); };
  panel.querySelector('[data-close]').addEventListener('click', close);
  panel.querySelector('#plannerCancel').addEventListener('click', close);
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });

  panel.querySelector('#plannerSave').addEventListener('click', async () => {
    const all = expandDeliveryUnits().map(u => u.key);
    const assigned = working.flatMap(s => s.unitKeys || []);
    if (working.length < 2) {
      await NoshiUI.alert('أضف موعدًا ثانيًا على الأقل لاستخدام التقسيم.', { title: 'تقسيم التسليم' }); return;
    }
    if (working.some(s => !s.deliveryDate || !s.mandoub || !(s.unitKeys || []).length)) {
      await NoshiUI.alert('كل موعد يجب أن يحتوي تاريخًا ومندوبًا ومنتجًا واحدًا على الأقل.', { title: 'تقسيم التسليم' }); return;
    }
    if (assigned.length !== all.length || new Set(assigned).size !== all.length) {
      await NoshiUI.alert('يجب توزيع كل قطعة مرة واحدة فقط.', { title: 'تقسيم التسليم' }); return;
    }
    const expectedFee = Math.round(currentDeliveryFeeTotal() * 100);
    const splitFee = working.reduce((sum, slot) => sum + Math.max(0, Math.round(Number(slot.deliveryFee || 0) * 100)), 0);
    if (expectedFee !== splitFee) {
      await NoshiUI.alert(`مجموع التوصيل في التقسيم (${(splitFee/100).toFixed(2)} ر.س) يجب أن يساوي إجمالي التوصيل الموجود في السلة (${(expectedFee/100).toFixed(2)} ر.س). عدّل القيم ثم احفظ.`, { title: 'مراجعة رسوم التوصيل' });
      return;
    }
    deliveryPlan = working.map(s => ({ ...s, unitKeys: [...(s.unitKeys || [])] }));
    updateDeliveryFeeItemFromPlan(deliveryPlan);
    deliveryPlanSignature = cartDeliverySignature();
    const first = deliveryPlan[0];
    const input = document.getElementById('deliveryDateInput');
    if (input) input.value = first.deliveryDate;
    selectedMandoub = first.mandoub;
    document.getElementById('selectMandoubBtn').textContent = first.mandoub === '__UNASSIGNED__' ? '⏳ لم يتم تحديد المندوب' : '🚚 ' + first.mandoub;
    updateSplitDeliverySummary();
    updateApproveButtonState();
    close();
  });
  render();
}

document.getElementById('splitDeliveryBtn')?.addEventListener('click', openSplitDeliveryPlanner);
function validateBeforeApprove() {
    document.getElementById("paymentError").style.display = "none";
    document.getElementById("clientSelectError").style.display = "none";
    document.getElementById("mandoubSelectError").style.display = "none";
    
    if (cart.length === 0) {
        alert("❗ السلة فارغة! يرجى إضافة منتجات أولاً");
        return false;
    }
    
const chosenClient = clientSelect.value.trim();

if (!chosenClient || !clients.some(c => (c.name || "").trim() === chosenClient)) {
  document.getElementById("clientSelectError").style.display = "block";
  clientSelect.focus();
  return false;
}

    if (!hasValidDeliveryPlan() && !selectedMandoub) {
        document.getElementById("mandoubSelectError").style.display = "block";
        return false;
    }
    
if (paymentMethod === null) {
    document.getElementById("paymentError").style.display = "block";
    return false;
}
    
    return true;
}

function calculateOriginalTotal() {
    let sum = 0;
    cart.forEach(item => {
        sum += item.price * item.qty;
    });
    return sum; // تأكد من إرجاع رقم (Number) وليس نصًا (String)
}

function resetSystem() {
    cart = [];
	activeCoupon = null;
    generalDiscount = 0;
    paymentMethod = null;
    selectedMandoub = null;
    deliveryPlan = null;
    deliveryPlanSignature = "";
    updateSplitDeliverySummary();
    
    discountInput.value = "";
    clientSelect.value = "";
    document.getElementById('selectMandoubBtn').textContent = '-- اختر المندوب --';
    
    document.querySelectorAll('.payment-method-btn').forEach(b => {
        b.style.background = '#f0f0f0';
        b.style.color = '#333';
    });

    updateCart();
}

function updateApproveButtonState() {
  const approveBtn = document.getElementById("approveOrderBtn");

  const hasItems = cart.length > 0;

  const chosenClient = (clientSelect.value || "").trim();
  const hasClient =
    chosenClient !== "" &&
    clients.some(c => (c.name || "").trim() === chosenClient);

  const planValid = hasValidDeliveryPlan();
  const hasMandoub = planValid || selectedMandoub !== null;
  const hasPaymentMethod = paymentMethod !== null;

  const deliveryInput = document.getElementById("deliveryDateInput");
  const hasDeliveryDate = planValid || (deliveryInput && deliveryInput.value !== "");

  approveBtn.disabled = !(hasItems && hasClient && hasMandoub && hasPaymentMethod && hasDeliveryDate);
}


// إضافة المستمع لوقت التسليم
document.getElementById("deliveryDateInput").addEventListener("change", function() {
  document.getElementById("deliveryDateError").style.display = "none";
  updateApproveButtonState();
});


const productImageMap = (() => {
  const map = {};
  [...cakes, ...sweets, ...extras].forEach(p => {
    map[p.name] = p.img;
  });
  return map;
})();


function isGeneralDiscountExcluded(item) {
  const name = String(item?.originalName || item?.name || "").trim();
  return name === "مندوب" || name === "صحن تقديم" || name === "شريط عبارة" || name === "كرت رسالة";
}

function clampDiscountPercent(value) {
  const n = Number(value || 0);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

function calculateItemFinancials(item) {
  const qty = Math.max(0, Number(item.qty || 0));
  const unitHalalas = Math.round(Number(item.price || 0) * 100);
  const before = unitHalalas * qty;

  const individualBp = Math.round(clampDiscountPercent(item.discount) * 100);
  const individualDiscount = Math.round(before * individualBp / 10000);
  const afterIndividual = before - individualDiscount;

  const generalBp = isGeneralDiscountExcluded(item)
    ? 0
    : Math.round(clampDiscountPercent(generalDiscount) * 100);

  const generalDiscountAmount = Math.round(afterIndividual * generalBp / 10000);
  const finalHalalas = afterIndividual - generalDiscountAmount;

  return {
    before,
    individualDiscount,
    generalDiscountAmount,
    finalHalalas
  };
}

function calculateCartFinancials() {
  return cart.reduce((sum, item) => {
    const x = calculateItemFinancials(item);
    sum.before += x.before;
    sum.individualDiscount += x.individualDiscount;
    sum.generalDiscount += x.generalDiscountAmount;
    sum.final += x.finalHalalas;
    return sum;
  }, { before: 0, individualDiscount: 0, generalDiscount: 0, final: 0 });
}

function couponMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

// وصف محتويات الطلب المالي، لمعرفة هل تغير منذ وصوله.
function couponCartSignature() {
  return JSON.stringify({
    generalDiscount: Number(generalDiscount || 0),
    items: cart.map(item => ({
      name: String(item.originalName || item.name || ""),
      price: Number(item.price || 0),
      qty: Number(item.qty || 0),
      discount: Number(item.discount || 0)
    }))
  });
}

// استثناء الإضافات غير المشمولة بالكوبون.
function couponItemExcluded(item) {
  const name = String(item.originalName || item.name || "")
    .trim()
    .replace(/\s+/g, " ");

  return [
    "صحن تقديم",
    "صحن التقديم",
    "شريط عبارة",
    "شريط العبارة",
    "كرت رسالة",
    "مندوب"
  ].includes(name);
}

// قيمة خصم الكوبون بعد التعديل.
function calculateActiveCouponDiscount() {
  if (!activeCoupon || !activeCoupon.code) return 0;

  // لم تتغير محتويات الطلب: نحافظ على الخصم الأصلي.
  if (
    activeCoupon.originalSignature &&
    couponCartSignature() === activeCoupon.originalSignature
  ) {
    return couponMoney(activeCoupon.originalDiscount);
  }

  // الطلب تغير: نعيد الحساب من شروط الكوبون الأصلية.
  let eligibleHalalas = 0;

  for (const item of cart) {
    if (couponItemExcluded(item)) continue;

    const financials = calculateItemFinancials(item);

    if (!activeCoupon.allowStacking) {
      const hasProductDiscount =
        Number(item.discount || 0) > 0 ||
        Number(generalDiscount || 0) > 0;

      if (hasProductDiscount) continue;
    }

    eligibleHalalas += Math.max(0, financials.finalHalalas);
  }

  const eligibleSubtotal = eligibleHalalas / 100;
  const value = Number(activeCoupon.value || 0);

  if (activeCoupon.type === "percent") {
    return couponMoney(
      Math.min(eligibleSubtotal, eligibleSubtotal * value / 100)
    );
  }

  if (activeCoupon.type === "fixed") {
    return couponMoney(Math.min(eligibleSubtotal, value));
  }

  // إذا بيانات الكوبون ناقصة، لا نخمن نسبة الخصم.
  return 0;
}

function updateCart() {
  cartList.innerHTML = "";
  total = 0;
  let originalTotal = 0;
  let totalDiscountAmount = 0;

  cart.forEach((item, index) => {
    const originalPrice = Number(item.price || 0);
    const qty = Number(item.qty || 0);
    const financials = calculateItemFinancials(item);
    const subtotalBeforeDiscount = financials.before / 100;
    const subtotalAfterDiscount = financials.finalHalalas / 100;

    // تجميع الإجماليات
    total += subtotalAfterDiscount;
    originalTotal += subtotalBeforeDiscount;

    // حساب الخصومات
    if (subtotalAfterDiscount < subtotalBeforeDiscount) {
      totalDiscountAmount += subtotalBeforeDiscount - subtotalAfterDiscount;
    }

    // النص بجانب كل منتج
    let discountText = "";
    if (subtotalAfterDiscount < subtotalBeforeDiscount) {
      const appliedDiscountPercent = (
        (1 - subtotalAfterDiscount / subtotalBeforeDiscount) * 100
      ).toFixed(0);
      discountText = `بعد الخصم ${appliedDiscountPercent}٪ ← ${subtotalAfterDiscount.toFixed(2)} ريال`;
    }

    // بناء العنصر
    let li = document.createElement("li");
const imgSrc =
  productImageMap[item.originalName] ||
  productImageMap[item.name] ||
  "images/thumbs/extra.webp";


li.innerHTML = `
  <div class="cart-row">

    <!-- الصورة (يمين) -->
    <img class="cart-thumb" src="${imgSrc}" alt="${noshiEsc(item.name)}" loading="lazy" decoding="async">

    <!-- الخط الفاصل -->
    <div class="cart-divider"></div>

<div class="cart-mid">
  <div class="cart-title">${noshiEsc(item.name)}</div>

  <div class="cart-line">
    ${qty} × ${originalPrice.toFixed(2)} = ${subtotalBeforeDiscount.toFixed(2)} ريال
  </div>

  ${discountText ? `<div class="cart-sub">${discountText}</div>` : ``}
</div>


    <!-- الأزرار (يسار) -->
    <div class="cart-actions-vert">
      <button class="edit-btn" onclick="openEditModal(${index})">✏️</button>
      <button class="remove-btn" onclick="removeFromCart(${index})">❌</button>
    </div>

  </div>
`;


    cartList.appendChild(li);
  });

// حساب خصم الكوبون حسب محتويات السلة الحالية
const couponDataMissing = Boolean(
  activeCoupon &&
  couponCartSignature() !== activeCoupon.originalSignature &&
  (
    !["percent", "fixed"].includes(activeCoupon.type) ||
    !Number.isFinite(activeCoupon.value) ||
    activeCoupon.value <= 0
  )
);

const couponAmount = couponDataMissing
  ? couponMoney(activeCoupon.originalDiscount)
  : calculateActiveCouponDiscount();

// إجمالي السلة بعد خصومات المنتجات والكوبون
const displayedTotal = couponMoney(
  Math.max(0, total - couponAmount)
);

totalElAmount.textContent = displayedTotal.toFixed(2);

  // تفاصيل الخصم
  const discountDetailsEl = document.getElementById("discountDetails");
if (totalDiscountAmount > 0 || couponAmount > 0) {
	discountDetailsEl.style.display = "block";
discountDetailsEl.innerHTML = `
  ${totalDiscountAmount > 0
    ? `خصومات المنتجات: −${totalDiscountAmount.toFixed(2)} ريال.<br>`
    : ""}

  ${couponAmount > 0
? `🎟️ كود الخصم (${activeCoupon?.code || ""}):
−${couponAmount.toFixed(2)} ريال.<br>`
    : ""}

  السعر قبل الخصومات: ${originalTotal.toFixed(2)} ريال.<br>
  الإجمالي بعد الخصومات: ${displayedTotal.toFixed(2)} ريال.
`;
  } else {
    discountDetailsEl.style.display = "none";
  }

  updateApproveButtonState();
  updateProductButtons();
}


const deliveryInput = document.getElementById("deliveryDateInput");
const countdownDiv = document.getElementById("deliveryCountdown");
let countdownInterval;

deliveryInput.addEventListener("change", () => {
  if (countdownInterval) clearInterval(countdownInterval);
  updateCountdown();
  // نحدّث العد التنازلي كل دقيقة
  countdownInterval = setInterval(updateCountdown, 60000);
});

function updateCountdown() {
  const val = deliveryInput.value;
  if (!val) {
    countdownDiv.textContent = "";
    return;
  }

  const deliveryTime = new Date(val);
  const now = new Date();
  const diff = deliveryTime - now;

  if (diff <= 0) {
    countdownDiv.textContent = "⏰ انتهى وقت التسليم";
    countdownDiv.style.color = "red";
    return;
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

  let result = "متبقي: ";
  if (days > 0) result += `${days} يوم `;
  if (hours > 0) result += `${hours} ساعة `;
  result += `${minutes} دقيقة`;

  countdownDiv.textContent = result;
  countdownDiv.style.color = "#27ae60"; // أخضر
}


function fillReceipt() {
  if (!window.NoshiInvoice) {
    throw new Error("invoice.js لم يتم تحميله");
  }

  const couponDiscount = activeCoupon
    ? calculateActiveCouponDiscount()
    : 0;

  const totals = calculateCartFinancials();

  NoshiInvoice.render(document.getElementById("receipt"), {
    date: noshiToday(),
    items: cart,
    generalDiscount: generalDiscount,

    couponCode: activeCoupon?.code || "",
    couponDiscount: couponDiscount,

    totalBefore: totals.before / 100,
    totalAfter: couponMoney(
      Math.max(0, totals.final / 100 - couponDiscount)
    )
  });
}


let preparedInvoiceBlob = null;

function invoiceShareFile(blob) {
  return new File([blob], 'طلب.png', { type: 'image/png' });
}

function canShareInvoiceFile(file) {
  return !!(navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] })));
}

async function shareInvoiceBlob(blob) {
  const file = invoiceShareFile(blob);
  if (!canShareInvoiceFile(file)) {
    throw new Error('FILE_SHARE_UNSUPPORTED');
  }
  await navigator.share({
    title: 'طلب من نوشي بيكري',
    text: 'تفاصيل الطلب 💕',
    files: [file]
  });
}

function closeInvoiceShareReady() {
  document.getElementById('invoiceShareReady')?.remove();
}

function showInvoiceShareReady(blob) {
  closeInvoiceShareReady();
  const overlay = document.createElement('div');
  overlay.id = 'invoiceShareReady';
  overlay.dir = 'rtl';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(28,20,24,.62);display:grid;place-items:center;padding:18px;box-sizing:border-box';

  const box = document.createElement('div');
  box.style.cssText = 'width:min(92vw,360px);background:#fff;border-radius:22px;padding:18px;box-shadow:0 18px 45px rgba(0,0,0,.28);text-align:center';
  box.innerHTML = '<div style="font-size:40px;margin-bottom:8px">📤</div><strong style="display:block;font-size:18px;color:#3b2730;margin-bottom:6px">الفاتورة جاهزة للمشاركة</strong><div style="font-size:13px;color:#786a70;margin-bottom:14px">لن يتم حفظ الصورة في الجهاز.</div>';

  const shareBtn = document.createElement('button');
  shareBtn.type = 'button';
  shareBtn.textContent = 'مشاركة الآن';
  shareBtn.style.cssText = 'width:100%;min-height:52px;border:0;border-radius:14px;background:#3498db;color:white;font-size:17px;font-weight:900;cursor:pointer';
  shareBtn.addEventListener('click', async () => {
    try {
      await shareInvoiceBlob(blob);
      closeInvoiceShareReady();
    } catch (error) {
      if (error?.name === 'AbortError') return;
      console.error('Invoice share failed:', error);
      await NoshiUI.alert('تعذر فتح نافذة المشاركة على هذا المتصفح.', { title: 'مشاركة الفاتورة' });
    }
  });

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.textContent = 'إلغاء';
  cancelBtn.style.cssText = 'width:100%;min-height:46px;margin-top:8px;border:0;border-radius:14px;background:#eee;color:#555;font-size:15px;font-weight:800;cursor:pointer';
  cancelBtn.addEventListener('click', closeInvoiceShareReady);
  box.append(shareBtn, cancelBtn);
  overlay.appendChild(box);
  overlay.addEventListener('click', e => { if (e.target === overlay) closeInvoiceShareReady(); });
  document.body.appendChild(overlay);
}

async function buildInvoiceBlob() {
  fillReceipt();
  const receipt = document.getElementById('receipt');
  receipt.style.display = 'block';
  const productStrikeLine = receipt.querySelector('.invoice-old-total [aria-hidden="true"]');
  if (productStrikeLine) productStrikeLine.style.background = '#ef9a9a';
  try {
    const canvas = await html2canvas(receipt, {
      scale: Math.min(2, window.devicePixelRatio || 1.5),
      logging: false,
      useCORS: true,
      allowTaint: true,
      backgroundColor: null
    });
    return await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  } finally {
    receipt.style.display = 'none';
  }
}

document.getElementById('shareBtn').addEventListener('click', async function() {
  const btn = this;
  if (btn.disabled) return;
  btn.disabled = true;
  const oldText = btn.textContent;
  btn.textContent = 'جاري تجهيز الفاتورة…';
  try {
    const blob = preparedInvoiceBlob || await buildInvoiceBlob();
    preparedInvoiceBlob = null;
    if (!blob) throw new Error('BLOB_FAILED');
    try {
      // المحاولة الأولى مباشرة: لا معاينة ولا حفظ ولا تنزيل.
      await shareInvoiceBlob(blob);
    } catch (error) {
      if (error?.name === 'AbortError') return;
      // بعض إصدارات Safari تفقد صلاحية المشاركة أثناء إنشاء الصورة async.
      // نعرض زر مشاركة وسطي فقط؛ الضغطة التالية تفتح Share Sheet مباشرة.
      showInvoiceShareReady(blob);
    }
  } catch (error) {
    console.error('Error generating receipt image:', error);
    await NoshiUI.alert('حدث خطأ أثناء إنشاء صورة الفاتورة.', { title: 'مشاركة الفاتورة' });
  } finally {
    btn.disabled = false;
    btn.textContent = oldText;
  }
});

/* تحويل الأرقام العربية إلى إنجليزية (لجميع الحقول الرقمية) */
document.addEventListener("input", e => {
  const el = e.target;

  // أضف #discountInput هنا عشان يشتغل مع الخصم العام
  if (el.matches("#editQty, #editPrice, #editDiscount, #discountInput")) {
    let val = el.value;
    
    // تحويل الأرقام العربية
    val = val.replace(/[٠-٩]/g, d => "0123456789"["٠١٢٣٤٥٦٧٨٩".indexOf(d)]);
    
    // تحويل الأرقام الفارسية/الهندية (إذا وجدت)
    val = val.replace(/[۰-۹]/g, d => "0123456789"["۰۱۲۳۴۵۶۷۸۹".indexOf(d)]);
    
    // السماح بالأرقام + النقطة فقط
    val = val.replace(/[^0-9.]/g, "");
    
    // منع أكثر من نقطة
    val = val.replace(/(\..*)\./g, "$1");
    
    el.value = val;
  }
});

// ========== زر الإعدادات ونسخ البيانات ==========
const settingsBtn = document.getElementById('settingsBtn');
const settingsModal = document.getElementById('settingsModal');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const backupDataBtn = document.getElementById('backupDataBtn');
const themeSettingBtn = document.getElementById('themeSettingBtn');
function syncThemeSettingButton(){
  if(!themeSettingBtn || !window.NoshiTheme) return;
  const dark = NoshiTheme.current() === 'dark';
  themeSettingBtn.textContent = dark ? '☀️ تفعيل النمط النهاري' : '🌙 تفعيل النمط الليلي';
}
if(themeSettingBtn){
  themeSettingBtn.addEventListener('click',()=>{ if(window.NoshiTheme) NoshiTheme.toggle(); syncThemeSettingButton(); });
  window.addEventListener('noshi:themechange',syncThemeSettingButton);
  syncThemeSettingButton();
}

// فتح المودال
if (settingsBtn) {
  settingsBtn.addEventListener('click', () => {
    syncThemeSettingButton();
    settingsModal.style.display = 'flex';
  });
}

// إغلاق المودال
function closeSettingsModal() {
  settingsModal.style.display = 'none';
}

if (closeSettingsBtn) {
  closeSettingsBtn.addEventListener('click', closeSettingsModal);
}

// إغلاق المودال عند الضغط خارج المحتوى
if (settingsModal) {
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) closeSettingsModal();
  });
}

// دالة النسخ الاحتياطي والمشاركة - نسخة 100% مثل الكود المستقل
async function downloadAndShareAllData() {
  try {
    const allData = await NoshiDB.exportAll();
    // لا ننشئ ملفًا صامتًا أو ناقصًا: تحقق بنيوي قبل التنزيل.
    const backupSummary = NoshiDB.verifyBackup ? NoshiDB.verifyBackup(allData) : null;
    if (!allData.salesData || typeof allData.salesData !== "object") {
      throw new Error("النسخة الاحتياطية لا تحتوي salesData");
    }

    const text = JSON.stringify(allData, null, 2);
    // تحقق ثانٍ بعد التسلسل لضمان أن الملف الذي سينزل قابل للقراءة فعلًا.
    const parsedBack = JSON.parse(text);
    if (NoshiDB.verifyBackup) NoshiDB.verifyBackup(parsedBack);
    const blob = new Blob([text], { type: "application/json" });
    const fileName = "all_data.json";

    // تحميل الملف أولاً
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // محاولة فتح قائمة المشاركة
    try {
      const file = new File([blob], fileName, { type: "application/json" });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({
          title: "نسخة احتياطية للبيانات",
          text: backupSummary ? `نسخة نوشي الكاملة — ${backupSummary.orders} طلب` : "نسخة نوشي الكاملة",
          files: [file],
        }).then(() => {
          showMessage("✅ تم فتح نافذة المشاركة");
        }).catch(() => {
          showMessage("✅ تم تحميل الملف! يمكنك مشاركته لاحقاً");
        });
      } else {
        showMessage("✅ تم تحميل الملف!");
      }
    } catch (err) {
      showMessage("✅ تم تحميل الملف!");
    }

  } catch (error) {
    console.error("فشل إنشاء النسخة الاحتياطية من IndexedDB:", error);
    alert("❌ حدث خطأ أثناء إنشاء النسخة الاحتياطية");
  }
}

function downloadBackup(blob, fileName) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}

if (backupDataBtn) {
  backupDataBtn.addEventListener('click', () => {
    downloadAndShareAllData();
  });
}

// ----------------------------------------------
// مودال إلزامي لإدخال رقم الجوال للعميل القديم
// ----------------------------------------------

let clientPhoneModal = null;
let pendingClientName = null;
let pendingClientIndex = null;

function createClientPhoneModal() {
  const existingModal = document.getElementById("clientPhoneModal");
  if (existingModal) existingModal.remove();

  const modalDiv = document.createElement("div");
  modalDiv.id = "clientPhoneModal";
  modalDiv.style.cssText = `
    display: none;
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.7);
    z-index: 1000000;
    align-items: center;
    justify-content: center;
    font-family: 'Cairo', sans-serif;
  `;
  modalDiv.innerHTML = `
    <div style="background: white; width: 90%; max-width: 350px; border-radius: 20px; padding: 20px; text-align: center; direction: rtl;">
      <h3 style="color: #d35400; margin-bottom: 15px;">📞 إضافة رقم الجوال</h3>
      <p style="margin-bottom: 15px; font-size: 0.95rem;">العميل <strong id="modalClientName"></strong> ليس لديه رقم جوال مسجل.</p>
      <label style="display: block; text-align: right; margin-bottom: 5px; font-weight: bold;">رقم الجوال (واتساب):</label>
      <div style="display: flex; gap: 10px; margin-bottom: 15px;">
        <input type="tel" id="modalClientPhone" placeholder="مثال: 05xxxxxxxx" style="flex: 3; padding: 10px; border-radius: 12px; border: 2px solid #e67e22; font-size: 16px;" />
        <button id="pastePhoneBtn" style="flex: 1; background: #8e44ad; color: white; border: none; border-radius: 12px; padding: 10px; font-weight: bold; cursor: pointer; font-size: 0.9rem;">📋 لصق</button>
      </div>
      <div style="display: flex; gap: 10px;">
        <button id="saveClientPhoneBtn" style="flex: 1; background: #27ae60; color: white; border: none; border-radius: 12px; padding: 10px; font-weight: bold; cursor: pointer;">💾 حفظ</button>
        <button id="cancelClientPhoneBtn" style="flex: 1; background: #e74c3c; color: white; border: none; border-radius: 12px; padding: 10px; font-weight: bold; cursor: pointer;">إلغاء</button>
      </div>
    </div>
  `;
  document.body.appendChild(modalDiv);

  // زر لصق
  document.getElementById("pastePhoneBtn").onclick = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim()) {
        document.getElementById("modalClientPhone").value = text.trim();
        showMessage("📋 تم لصق رقم الجوال");
      } else {
        showMessage("الحافظة فارغة");
      }
    } catch (err) {
      const text = await NoshiUI.prompt("الرجاء لصق رقم الجوال هنا:", { title: "رقم الجوال", type: "tel", inputMode: "tel", placeholder: "05xxxxxxxx" });
      if (text && text.trim()) {
        document.getElementById("modalClientPhone").value = text.trim();
        showMessage("📋 تم لصق رقم الجوال");
      }
    }
  };

  // زر حفظ
  document.getElementById("saveClientPhoneBtn").onclick = async () => {
    let phone = document.getElementById("modalClientPhone").value.trim();
    const formattedPhone = formatSaudiPhone(phone);
    if (formattedPhone === null) {
      alert("رقم الجوال غير صحيح. استخدم رقم سعودي مثل 0501234567");
      return;
    }
    phone = formattedPhone;
    if (!phone) {
      alert("يرجى إدخال رقم الجوال");
      return;
    }
    if (pendingClientIndex !== null && clients[pendingClientIndex]) {
      clients[pendingClientIndex].phone = phone;
      try {
  await NoshiDB.set("clients", clients);
} catch (error) {
  console.error("فشل حفظ رقم جوال العميل في IndexedDB:", error);
  alert("حدث خطأ أثناء حفظ رقم الجوال");
  return;
}
      loadClientsToSelect();
      document.getElementById("clientSelectError").style.display = "none";
      clientSelect.value = pendingClientName;
      showMessage(`✅ تم حفظ رقم الجوال للعميل ${pendingClientName}`);
    }
    modalDiv.style.display = "none";
    pendingClientName = null;
    pendingClientIndex = null;
    updateApproveButtonState();
  };

  // زر إلغاء
  document.getElementById("cancelClientPhoneBtn").onclick = () => {
    modalDiv.style.display = "none";
    pendingClientName = null;
    pendingClientIndex = null;
    clientSelect.value = "";
    showMessage("❌ لم يتم إدخال رقم الجوال، يرجى اختيار عميل آخر");
    updateApproveButtonState();
  };

  return modalDiv;
}

function showClientPhoneModal(clientName, clientIndex) {
  if (!clientPhoneModal) {
    clientPhoneModal = createClientPhoneModal();
  }
  pendingClientName = clientName;
  pendingClientIndex = clientIndex;
  document.getElementById("modalClientName").textContent = clientName;
  document.getElementById("modalClientPhone").value = "";
  clientPhoneModal.style.display = "flex";
}

function checkClientPhone() {
  const selectedName = clientSelect.value.trim();
  if (!selectedName) return;

  const clientIndex = clients.findIndex(c => (c.name || "").trim() === selectedName);
  if (clientIndex === -1) return;

  const client = clients[clientIndex];
  if (!client.phone || client.phone.trim() === "") {
    showClientPhoneModal(client.name, clientIndex);
  } else {
    document.getElementById("clientSelectError").style.display = "none";
  }
}
async function pasteQuickClientName() {
  try {
    const text = await navigator.clipboard.readText();
    document.getElementById("quickClientName").value = text;
  } catch {
    alert("تعذر الوصول للحافظة");
  }
}

async function pasteQuickClientPhone() {
  try {
    const text = await navigator.clipboard.readText();
    document.getElementById("quickClientPhone").value = text;
  } catch {
    alert("تعذر الوصول للحافظة");
  }
}
