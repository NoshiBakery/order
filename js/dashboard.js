/* =========================================================
   FILE: js/dashboard.js
   SOURCE: inline script #1 from dashboard.html
   REFACTOR RULE: extracted in the SAME parser position.
   No business logic, storage key, or execution order changed.
========================================================= */
(function(){
  'use strict';
  let orders=[], clients=[], selected=null;
  const phoneReviewDone=new Set();
  function nearPhoneMatches(order){
    const incoming=NoshiIncoming.normalizeSaudiPhone(order.gift?.senderPhone || order.phone);
    if(!incoming.valid) return [];
    return clients.map(c=>{
      const saved=NoshiIncoming.normalizeSaudiPhone(c.phone);
      if(!saved.valid || saved.normalized.length!==incoming.normalized.length) return null;
      let diff=0;
      for(let i=0;i<saved.normalized.length;i++) if(saved.normalized[i]!==incoming.normalized[i]) diff++;
      return diff>=1 && diff<=2 ? {client:c,diff,incoming,saved} : null;
    }).filter(Boolean).sort((a,b)=>a.diff-b.diff);
  }
  function potential(order){
    if(match(order) || phoneReviewDone.has(String(order.id))) return null;
    return nearPhoneMatches(order)[0] || null;
  }
  const list=document.getElementById('list'), cloudState=document.getElementById('cloudState');
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=n=>Number(n||0).toFixed(2)+' ر.س';
  const today=()=>noshiToday();
  function openSheet(id){const el=document.getElementById(id);el.classList.add('show');el.setAttribute('aria-hidden','false')}
  function closeSheet(id){const el=document.getElementById(id);el.classList.remove('show');el.setAttribute('aria-hidden','true')}
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>closeSheet(b.dataset.close)));
  document.querySelectorAll('.sheet').forEach(s=>s.addEventListener('click',e=>{if(e.target===s)closeSheet(s.id)}));
  logoutBtn.addEventListener('click',()=>NoshiAuth.logout());
  refreshBtn.addEventListener('click',load);

  async function getClients(){
    clients=await NoshiDB.get('clients',[]); if(!Array.isArray(clients)) clients=[];
  }
  function match(order){return NoshiIncoming.findClientByPhone(clients,order.gift?.senderPhone || order.phone)}
  function deliveryDT(o){return NoshiIncoming.formatDeliveryDateTime12(o)}
  function render(){
    if(!orders.length){list.innerHTML='<div class="state empty">لا توجد طلبات جديدة تحتاج قرارًا حاليًا.</div>';return}
    list.innerHTML=orders.map(o=>{
      const c=match(o), p=NoshiIncoming.normalizeSaudiPhone(o.gift?.senderPhone || o.phone), pot=potential(o);
      const items=Array.isArray(o.items)?o.items:[];
      const qty=items.reduce((n,i)=>n+Number(i.qty||i.quantity||1),0);
      const subtotal=items.reduce((n,i)=>n+(Number(i.price||0)*Number(i.qty||i.quantity||1)),0);
      const fee=NoshiIncoming.deliveryFee(o.deliveryArea);
      const grand=Number(o.total||subtotal+fee);
      return `<article class="card ${o.gift?'gift-order':''}" data-id="${esc(o.id)}">
        <div class="head"><div class="customer-block"><div class="customer-label">${o.gift?'🎁 المُهدية · صاحبة الطلب':'العميلة'}</div><div class="customer-name ${c?'registered':''}">${o.gift?esc(o.gift.senderName):(c?esc(c.name):'عميلة جديدة')}</div><div class="phone">${esc(p.valid?p.formatted:o.phone)}</div></div><div class="order-side"><div class="orderno">طلب #${esc(o.orderNumber||o.id)}</div><span class="badge ${c?'known':'new'}">${c?'مسجلة':'جديدة'}</span></div></div>
        ${o.gift?`<div class="gift-status"><b>${o.gift.confirmed?'✅ المستلمة أكدت موعد الاستلام':'🎁 بانتظار تأكيد موعد الاستلام'}</b><p><strong>صاحبة الطلب والدفع:</strong> ${esc(o.gift.senderName)} · ${esc(o.gift.senderPhone)}</p><p><strong>التوصيل إلى المستلمة:</strong> ${esc(o.gift.recipientName)} · ${esc(o.gift.recipientPhone)}</p><p>💌 ${esc(o.gift.message)}</p><p>القالب: ${esc(({rose:'🌸 ورد',luxury:'✨ فخامة',joy:'🎉 فرح'})[o.gift.theme]||o.gift.theme)}</p><p>الموعد المقترح: ${esc(o.gift.proposedDate?deliveryDT({deliveryDate:o.gift.proposedDate,deliveryTime:o.gift.proposedTime}):'تختاره المستلمة')}</p><p>الموعد المؤكد: ${esc(o.gift.confirmed?deliveryDT({deliveryDate:o.gift.confirmedDate,deliveryTime:o.gift.confirmedTime}):'بانتظار المستلمة')}</p><p>رابط الهدية: <a target="_blank" rel="noopener noreferrer" href="${esc(o.gift.link)}">فتح الرابط الخاص</a></p><button type="button" data-action="contact-sender">💬 التواصل مع المُهدية</button> <button type="button" data-action="whatsapp">🎁 إرسال للمستلمة</button>${!o.gift.confirmed && new Date(o.gift.expiresAt).getTime()<=Date.now()?'<button type="button" data-action="reissue">🔄 إعادة إصدار رابط منتهي</button>':''}</div>`:''}
        <div class="order-summary">
          <div class="summary-line"><span>🕒 موعد التسليم</span><b>${esc(deliveryDT(o))}</b></div>
          <div class="summary-line"><span>🚚 التوصيل</span><b>${NoshiIncoming.deliveryAreaLabel(o.deliveryArea)} · ${money(fee)}</b></div>
          <div class="summary-line note-row ${(o.notes||o.note)?'has-note':''}"><span>📝 الملاحظات</span><b>${(o.notes||o.note)?esc(o.notes||o.note):'لا توجد ملاحظات'}</b></div>
        </div>
${Number(o.couponDiscount || 0) > 0 ? `
  <div class="summary-line">
    <span>🎟️ كود الخصم: ${esc(o.couponCode || "—")}</span>
    <b>− ${money(o.couponDiscount)}</b>
  </div>
` : ""}
<div class="order-total-chip"><span>إجمالي الطلب</span><b>${money(grand)}</b></div>        ${pot?`<div class="phone-check-alert"><span>!</span><div><b>تحقق من رقم الجوال</b><small>قد تكون العميلة: ${esc(pot.client.name)}</small></div></div>`:''}
        <div class="actions"><button class="details" data-action="details">🧾 عرض الفاتورة</button>${o.gift&&!o.gift.confirmed?'<button class="accept" disabled title="لا يمكن قبول الهدية قبل تأكيد المستلمة لموعد الاستلام">🔒 بانتظار تأكيد المستلمة</button>':c?'<button class="accept" data-action="accept">✓ قبول</button>':pot?'<button class="create" data-action="verify-phone">⚠️ التحقق من الجوال</button>':'<button class="create" data-action="create">＋ إنشاء العميلة</button>'}<button class="reject" data-action="reject">رفض</button></div>
      </article>`
    }).join('');
  }
  list.addEventListener('click',async e=>{const b=e.target.closest('button[data-action]');if(!b)return;const card=b.closest('[data-id]');const o=orders.find(x=>String(x.id)===String(card.dataset.id));if(!o)return;selected=o; if(b.dataset.action==='whatsapp')sendGiftWhatsApp(o); if(b.dataset.action==='contact-sender')contactGiftSender(o); if(b.dataset.action==='reissue')await reissueGift(o); if(b.dataset.action==='details')showDetails(o); if(b.dataset.action==='create')showCreate(o); if(b.dataset.action==='verify-phone')showPhoneReview(o); if(b.dataset.action==='accept')await acceptOrder(o); if(b.dataset.action==='reject')await rejectOrder(o)});

  async function reissueGift(o){
    if(!o.gift || o.gift.confirmed)return;
    const yes=await NoshiUI.confirm('سيُلغى الرابط القديم ويُنشأ رابط جديد. هل تريدين المتابعة؟',{title:'إعادة إصدار رابط الهدية',confirmText:'إصدار الرابط',cancelText:'إلغاء'});
    if(!yes)return;
    try{await NoshiAuth.api(`/api/incoming-orders/${encodeURIComponent(o.id)}/gift/reissue`,{method:'POST'});await load();NoshiUI.alert('تم إصدار الرابط. افتحي الطلب وأرسليه للمستلمة يدويًا.',{title:'رابط جديد'});}
    catch(e){NoshiUI.alert('تعذّرت إعادة إصدار الرابط: '+(e.message||e),{title:'رابط الهدية'});}
  }
  function contactGiftSender(o){
    if(!o.gift)return;
    const phone=NoshiIncoming.normalizeSaudiPhone(o.gift.senderPhone || o.phone);
    if(!phone.valid){NoshiUI.alert('رقم المُهدية غير صالح');return;}
    const sender=String(o.gift.senderName||'').replace(/[*_~`]/g,'').trim();
    const orderNumber=String(o.orderNumber||o.id||'');
    const msg=`السلام عليكم ورحمة الله وبركاته ..\nيا أهلًا وسهلًا يا *${sender}* 💗\nمعك فريق نوشي بيكري 🙏🏻\n\nنتواصل معك بخصوص طلب الهدية رقم #${orderNumber} 🎁`;
    window.open(`https://wa.me/${phone.normalized}?text=${encodeURIComponent(msg)}`,'_blank','noopener,noreferrer');
  }
  function sendGiftWhatsApp(o){
    if(!o.gift?.link)return;
    const phone=NoshiIncoming.normalizeSaudiPhone(o.gift.recipientPhone);
    if(!phone.valid){NoshiUI.alert('رقم المستلمة غير صالح');return;}
    // WhatsApp bold syntax: keep user-supplied names as plain bold text.
    const waName = value => String(value || '').replace(/[*_~`]/g, '').trim();
    const msg=`السلام عليكم ورحمة الله وبركاته ..\nيا اهلاً وسهلاً يا *${waName(o.gift.recipientName)}*💕\nمعك فريق نوشي بيكري 🙏🏻\n\nعندنا هدية لك من *${waName(o.gift.senderName)}* 😍\n\nافتحي هديتك و حددي وقت التوصيل\nمن خلال الرابط التالي:\n${o.gift.link}`;
    // Opens a prefilled message; the employee must press Send manually.
    const url=`https://wa.me/${phone.normalized}?text=${encodeURIComponent(msg)}`;
    window.open(url,'_blank','noopener,noreferrer');
  }
  function showDetails(o){
    if (!window.NoshiInvoice) {
      NoshiUI.alert('تعذر تحميل الفاتورة الموحدة invoice.js', { title: 'الفاتورة' });
      return;
    }
    const c = match(o);
    const items = Array.isArray(o.items) ? o.items.map(i => {
      const productId = String(i.productId || i.id || '').trim();
      const incomingName = String(i.name || i.productName || 'منتج').trim();
      const [namePart,...choiceNotes] = incomingName.split(' | ');
      const sizeMatch = ['p18','p19','p20'].includes(productId)
        ? namePart.match(/^(.*)\s+—\s+(صغير|وسط)$/)
        : null;
      return {
        ...i,
        name: sizeMatch ? sizeMatch[1].trim() : namePart,
        qty: Number(i.qty || i.quantity || 1),
        price: Number(i.originalUnitPrice ?? i.originalPrice ?? i.original_unit_price ?? i.price ?? i.unitPrice ?? i.unit_price ?? 0),
        originalPrice: Number(i.originalUnitPrice ?? i.originalPrice ?? i.original_unit_price ?? i.price ?? i.unitPrice ?? i.unit_price ?? 0),
        discount: Math.max(0, Math.min(100, Number(i.discountPercent ?? i.discount ?? i.discount_percent ?? 0))),
        notes: [sizeMatch ? `الحجم: ${sizeMatch[2]}` : '',
          ...choiceNotes.filter(n=>/^(نوع الدقيق|مستوى السكر): /.test(n))].filter(Boolean).join(' · ')
      };
    }) : [];
    const originalSubtotal = items.reduce((sum, i) => {
      return sum + Number(i.price || 0) * Number(i.qty || 0);
    }, 0);
    const discountedSubtotal = items.reduce((sum, i) => {
      const before = Number(i.price || 0) * Number(i.qty || 0);
      return sum + before * (1 - Number(i.discount || 0) / 100);
    }, 0);
    const fee = NoshiIncoming.deliveryFee(o.deliveryArea);
    const invoiceItems = items.slice();
    if (fee > 0) invoiceItems.push({ name:'مندوب', originalName:'مندوب', qty:1, price:fee, discount:0 });
    const invoiceOrder = {
      date: o.date || o.createdAt || today(),
      deliveryDate: NoshiIncoming.combineDeliveryDate(o) || '',
      client: o.gift?.senderName || c?.name || 'عميلة جديدة',
      items: invoiceItems,
      generalDiscount: 0,
      // IMPORTANT: preserve website per-item discount in invoice totals.
      // Delivery is never discounted and is included equally in before/after totals.
      totalBefore: originalSubtotal + fee,
totalAfter: Number(o.total ?? (discountedSubtotal + fee)),
couponCode: String(o.couponCode || ""),
couponDiscount: Number(o.couponDiscount || 0),      notes: ''
    };
    NoshiInvoice.open(invoiceOrder, { showDeliveryInfo: true });
  }

  function showPhoneReview(o){
    const pot=potential(o);
    if(!pot){render();return}
    const incoming=NoshiIncoming.normalizeSaudiPhone(o.gift?.senderPhone || o.phone);
    reviewCandidate.textContent=pot.client.name;
    reviewIncoming.querySelector('b').textContent=incoming.formatted||o.phone;
    reviewSaved.textContent=pot.saved.formatted||pot.client.phone;
    const inDigits=incoming.normalized, savedDigits=pot.saved.normalized, diffs=[];
    for(let i=0;i<Math.min(inDigits.length,savedDigits.length);i++){
      if(inDigits[i]!==savedDigits[i]) diffs.push(`الخانة ${i+1}: ${inDigits[i]} بدل ${savedDigits[i]}`);
    }
    reviewDiff.textContent=`الاختلاف في ${pot.diff===1?'رقم واحد':'رقمين'} — ${diffs.join('، ')}`;
    reviewEditPhone.value=incoming.formatted||o.phone;
    reviewEditWrap.classList.add('hidden');
    reviewMsg.textContent='';
    reviewSameBtn.dataset.clientId=String(pot.client.id);
    openSheet('phoneReviewSheet');
  }
  reviewIncoming.addEventListener('click',()=>{
    reviewEditWrap.classList.toggle('hidden');
    if(!reviewEditWrap.classList.contains('hidden')){reviewEditPhone.focus();reviewEditPhone.select();}
  });
  reviewSameBtn.addEventListener('click',()=>{
    if(!selected)return;
    const c=clients.find(x=>String(x.id)===String(reviewSameBtn.dataset.clientId));
    if(!c)return;
    selected.phone=c.phone;
    phoneReviewDone.delete(String(selected.id));
    closeSheet('phoneReviewSheet'); render();
  });
  reviewNewBtn.addEventListener('click',()=>{
    if(!selected)return;
    // لا نعتبرها عميلة جديدة بمجرد فتح نموذج الإنشاء.
    // إذا أُغلق النموذج بدون حفظ، يبقى الطلب "محتمل" ويظهر التحقق مرة أخرى.
    closeSheet('phoneReviewSheet');
    showCreate(selected);
  });
  reviewEditBtn.addEventListener('click',()=>{
    if(!selected)return;
    const n=NoshiIncoming.normalizeSaudiPhone(reviewEditPhone.value);
    if(!n.valid){reviewMsg.textContent='اكتب رقم جوال سعودي صحيح';return}
    selected.phone=n.formatted;
    phoneReviewDone.delete(String(selected.id));
    closeSheet('phoneReviewSheet');
    if(match(selected)){render();return}
    render();
    if(potential(selected)) showPhoneReview(selected); else showCreate(selected);
  });

  function showCreate(o){const p=NoshiIncoming.normalizeSaudiPhone(o.gift?.senderPhone || o.phone);newPhone.value=p.formatted||o.phone;newName.value=o.gift?.senderName||'';joinDate.value=today();clientMsg.textContent='';openSheet('clientSheet');setTimeout(()=>newName.focus(),80)}
createClientBtn.addEventListener('click', async () => {
  if (!selected) return;

  clientMsg.textContent = '';

  try {
    const c = NoshiIncoming.makeClient(
      newName.value,
      newPhone.value,
      joinDate.value
    );

    // أولاً: الرقم لا يجوز أن يكون مرتبطًا بعميلة أخرى
    const clientWithSamePhone = NoshiIncoming.findClientByPhone(
      clients,
      c.phone
    );

    if (clientWithSamePhone) {
      throw new Error(
        `هذا الرقم مرتبط مسبقًا بالعميلة "${clientWithSamePhone.name}"`
      );
    }

    // البحث عن عميلة موجودة بنفس الاسم
    const existingClient = clients.find(
      x => (x.name || '').trim() === c.name
    );

    if (existingClient) {

      // الاسم موجود ولديها رقم بالفعل:
      // ممنوع تغيير رقمها من الـ Dashboard
      const existingPhone = String(existingClient.phone || '').trim();

      if (existingPhone) {
        throw new Error(
          `العميلة "${existingClient.name}" مسجلة مسبقًا ولديها رقم جوال. لا يمكن تغيير رقمها من صفحة الطلبات.`
        );
      }

      // الاسم موجود ولكن بدون رقم:
      // نطلب تأكيد إضافة الرقم إلى نفس العميلة
      const yes = await NoshiUI.confirm(
        `العميلة "${existingClient.name}" مسجلة مسبقًا بدون رقم جوال.\n\nهل تريد إضافة الرقم ${c.phone} إلى العميلة ${existingClient.name}؟`,
        {
          title: 'إضافة رقم للعميلة',
          confirmText: 'نعم، إضافة الرقم',
          cancelText: 'إلغاء'
        }
      );

      if (!yes) return;

      // تحديث نفس سجل العميلة فقط
      existingClient.phone = c.phone;

      await NoshiDB.set('clients', clients);

      closeSheet('clientSheet');
      render();
      showDetails(selected);
      return;
    }

    // الاسم غير موجود والرقم غير موجود:
    // إنشاء عميلة جديدة بالطريقة المعتادة
    clients.push(c);

    await NoshiDB.set('clients', clients);

    closeSheet('clientSheet');
    render();
    showDetails(selected);

  } catch (e) {
    clientMsg.textContent = e.message;
  }
});
   
  async function acceptOrder(o){
    if(o.gift&&!o.gift.confirmed){NoshiUI.alert('🔒 لا يمكن قبول الهدية قبل تأكيد المستلمة لموعد الاستلام.');return;}
    const pot=potential(o); if(pot){showPhoneReview(o);return}
    const c=match(o); if(!c){showCreate(o);return}
    const orderNo=o.orderNumber||o.id;
    const yes=await NoshiUI.confirm(`هل أنت متأكد؟\n\nمن قبول طلب رقم #${orderNo}\nللعميلة ${c.name}`,{title:'تأكيد قبول الطلب',confirmText:'نعم، تجهيز الطلب',cancelText:'إلغاء'});
    if(!yes)return;
    const draft=NoshiIncoming.toInternalDraft(o,c);
    try{
      // IMPORTANT: this is only a local preparation step. The external order
      // remains New until the internal order is actually saved successfully.
      // This makes the Back button on index.html a true safe cancel.
      // تعديل قديم معلّق يحجب طلب الموقع في صفحة المنتجات؛ نلغيه والطلب الأصلي يبقى كما هو.
      await NoshiDB.remove('editingOrder');
      await NoshiDB.set('incomingOrderDraft',draft);
      location.href='index.html?incoming='+encodeURIComponent(o.id);
    }catch(e){NoshiUI.alert('تعذر تجهيز الطلب: '+(e.message||e),{title:'قبول الطلب'})}
  }
  async function rejectOrder(o){
    const yes=await NoshiUI.confirm('هل تريد رفض الطلب #'+(o.orderNumber||o.id)+'؟',{title:'رفض الطلب',confirmText:'رفض',cancelText:'إلغاء'}); if(!yes)return;
    try{if(NoshiAuth.enabled()) await NoshiAuth.api(`/api/incoming-orders/${encodeURIComponent(o.id)}/reject`,{method:'POST'});orders=orders.filter(x=>String(x.id)!==String(o.id));closeSheet('detailsSheet');render()}catch(e){alert('تعذر رفض الطلب: '+(e.message||e))}
  }
  async function load(){
    list.innerHTML='<div class="state">جاري تحميل الطلبات…</div>';
    try{
      await NoshiAuth.guard(); if(who) who.textContent='';
      if(!NoshiAuth.enabled()){
        await getClients();
        cloudState.classList.remove('hidden');cloudState.textContent='الواجهة جاهزة. الطلبات الخارجية ستظهر هنا فور تفعيل Cloudflare في config.js وربط الـWorker.';orders=[];render();return;
      }
      cloudState.classList.add('hidden');
      const [clientRows,data]=await Promise.all([NoshiDB.get('clients',[]),NoshiAuth.api('/api/incoming-orders')]);
      clients=Array.isArray(clientRows)?clientRows:[];
      orders=Array.isArray(data)?data:(data.orders||[]);render();
    }catch(e){list.innerHTML='<div class="state">تعذر تحميل الطلبات. '+esc(e.message||e)+'</div>'}
  }
  load();
})();
