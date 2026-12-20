(function(){
  "use strict";
  const $=id=>document.getElementById(id), esc=noshiEsc;
  const money=n=>`ر.س ${Number(n||0).toFixed(2)}`;
  const when=value=>{const d=new Date(value);if(!value||Number.isNaN(d.getTime()))return "—";const h=d.getHours();
    return `${d.getFullYear()}/${String(d.getMonth()+1).padStart(2,"0")}/${String(d.getDate()).padStart(2,"0")} ${h>=12?"م":"ص"} ${h%12||12}:${String(d.getMinutes()).padStart(2,"0")}`};
  const ERRORS={SALES_TABLES_MISSING:"جداول النظام الجديد غير موجودة. نفّذ ملف SQL أولًا.",LEGACY_CHANGED:"انحفظ طلب من جهاز آخر أثناء النقل. لم يتم الانتقال؛ أوقف التسجيل ثم أعد المحاولة.",
    DATA_TOO_LARGE:"حجم الطلبات أكبر من سعة النظام القديم، لذلك لا يمكن الرجوع له.",BACKUP_FAILED:"لم تكتمل النسخة اليومية. راجع ربط BACKUPS.",REVISION_CONFLICT:"تغيّرت البيانات من جهاز آخر. حدّث الصفحة وأعد المحاولة.",FORBIDDEN:"هذه الصفحة للإدارة فقط."};
  const explain=e=>ERRORS[e?.data?.error]||e?.message||"حدث خطأ";
  const notice=(text,bad)=>{const n=$("notice");n.hidden=false;n.textContent=text;n.classList.toggle("bad",!!bad);n.scrollIntoView({block:"center"})};
  const post=(path,body)=>NoshiAuth.api(path,{method:"POST",body:JSON.stringify(body||{})});
  let file=null;

  async function run(button,work){
    button.disabled=true;
    try{await work()}catch(e){console.error(e);notice(explain(e),true)}finally{button.disabled=false}
  }

  function monthTable(months){
    const rows=Object.entries(months); if(!rows.length) return "";
    const sum=rows.reduce((a,[,m])=>({orders:a.orders+m.orders,total:a.total+m.total,paid:a.paid+m.paid,unpaid:a.unpaid+m.unpaid}),{orders:0,total:0,paid:0,unpaid:0});
    const line=(name,m)=>`<tr><td>${esc(name)}</td><td>${m.orders}</td><td>${money(m.total)}</td><td>${m.paid}</td><td>${m.unpaid}</td></tr>`;
    return `<table><thead><tr><th>الشهر</th><th>الطلبات</th><th>المجموع</th><th>مسدد</th><th>غير مسدد</th></tr></thead><tbody>${rows.reverse().map(([k,m])=>line(k.replace("-","/"),m)).join("")}</tbody><tfoot>${line("الكل",sum)}</tfoot></table>`;
  }

  async function backup(){
    await NoshiDB.exportToFile(`all_data_${noshiToday()}.json`);
  }

  async function load(){
    const state=await NoshiAuth.api("/api/sales/migration");
    const sales=await NoshiDB.get("salesData",{});
    const months=NoshiDB.summarizeSales(sales);
    $("state").innerHTML=[["النظام",state.active?"✅ الجديد (كل طلب لوحده)":"القديم (سجل واحد)"],
      ...(state.active?[["عدد الطلبات",state.count],["المحذوفة",state.deleted]]:[["حجم السجل",`${state.legacyChars} من 2000000 (${Math.round(state.legacyChars/20000)}%)`]]),
      ["النسخة اليومية",state.lastBackupError?"❌ آخر محاولة فشلت":state.lastBackupAt?`✅ ${when(state.lastBackupAt)}`:state.backupConfigured?"لم تعمل بعد":"غير مفعّلة"]]
      .map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("");
    $("months").innerHTML=monthTable(months);
    $("moveCard").hidden=state.active;
    for(const id of ["deletedCard","historyCard","rollbackCard","dailyCard"]) $(id).hidden=!state.active;
    if(state.active) await Promise.all([loadDeleted(),loadHistory(),loadDaily()]);
  }

  const USERS={owner:"المالك",mother:"الأم",maher:"ماهر"}, who=u=>Object.hasOwn(USERS,u)?USERS[u]:u;
  async function loadDeleted(){
    const {rows}=await NoshiAuth.api("/api/sales/history?deleted=1");
    $("deleted").innerHTML=rows.length?"":"<p>لا توجد طلبات محذوفة.</p>";
    rows.forEach(row=>{
      const order=JSON.parse(row.data), el=document.createElement("div");
      el.innerHTML=`<span><b>${esc(row.client||"—")}</b> · ${money(order.totalAfter)}<small>حذفه ${esc(who(row.updated_by))} · ${when(row.updated_at)}</small></span><button class="soft small">استرجاع</button>`;
      const button=el.querySelector("button");
      button.addEventListener("click",()=>run(button,async()=>{
        await post("/api/sales/batch",{changes:[{id:row.id,rev:row.rev,month:row.month,pos:row.pos,order}]});
        notice("✅ رجع الطلب مكانه"); await load();
      }));
      $("deleted").appendChild(el);
    });
  }

  const NAMES={client:"العميلة",items:"المنتجات",paidByEmad:"مسدد من عماد",transferred:"تم التحويل",delivered:"التسليم",deliveryPaid:"سداد المندوب",deliveryDate:"موعد التسليم",paymentMethod:"طريقة الدفع",totalAfter:"الإجمالي",mandoub:"المندوب",globalNote:"الملاحظة",generalDiscount:"الخصم",deliveries:"تقسيم التوصيل"};
  function changedFields(row){
    if(row.action!=="update"||!row.old_data) return "";
    const before=JSON.parse(row.old_data), after=JSON.parse(row.next_data||row.current_data||"{}");
    return Object.keys(NAMES).filter(k=>JSON.stringify(before[k])!==JSON.stringify(after[k])).map(k=>NAMES[k]).join("، ")||"ترتيب أو حقول داخلية";
  }
  async function loadHistory(){
    const {rows}=await NoshiAuth.api("/api/sales/history");
    const ACTIONS={create:"➕ إضافة",update:"✏️ تعديل",delete:"🗑️ حذف",restore:"↩️ استرجاع"};
    $("history").innerHTML=rows.map(row=>{const fields=changedFields(row);
      return `<div><span><b>${ACTIONS[row.action]||esc(row.action)}</b> · ${esc(row.client||"—")}${fields?` · ${esc(fields)}`:""}<small>${esc(who(row.changed_by))} · ${when(row.changed_at)}</small></span></div>`}).join("")||"<p>لا توجد تعديلات بعد.</p>";
  }
  async function loadDaily(){
    const {configured,days}=await NoshiAuth.api("/api/sales/backups");
    $("daily").innerHTML=configured?`<p>${days.length?`محفوظ ${days.length} يوم، آخرها ${esc(days[0].replaceAll("-","/"))}. تُحذف النسخ الأقدم من 60 يومًا.`:"لا توجد نسخ بعد."}</p><button class="soft">أخذ نسخة الآن</button>`:"<p>غير مفعّلة. تحتاج ربط مخزن BACKUPS في Cloudflare.</p>";
    const button=$("daily").querySelector("button");
    button?.addEventListener("click",()=>run(button,async()=>{await post("/api/sales/backups");notice("✅ تم أخذ النسخة");await load()}));
  }

  $("backupFirst").addEventListener("click",e=>run(e.currentTarget,async()=>{await backup();$("moveBtn").disabled=false;notice("نزل ملف النسخة. تأكد إنه موجود عندك ثم اضغط نقل الطلبات.")}));
  $("moveBtn").addEventListener("click",async e=>{
    const button=e.currentTarget;
    if(!await NoshiUI.confirm("هل أوقفتم تسجيل الطلبات في الأجهزة الأخرى؟",{title:"نقل الطلبات",confirmText:"نعم، ابدأ",cancelText:"إلغاء"})) return;
    await run(button,async()=>{
      const result=await NoshiDB.migrateSalesToTable(text=>{$("moveProgress").textContent=text});
      $("moveProgress").textContent=""; await load();
      notice(`✅ تم النقل. ${result.count} طلب مطابقة بالكامل.`);
    });
    $("moveProgress").textContent="";
  });

  $("file").addEventListener("change",async e=>{
    file=null; $("restoreBtn").hidden=true; $("compareResult").innerHTML="";
    const chosen=e.target.files[0]; if(!chosen) return;
    try{
      const data=JSON.parse(await chosen.text()); NoshiDB.verifyBackup(data);
      if(!data.salesData||typeof data.salesData!=="object") throw new Error("الملف لا يحتوي طلبات");
      const now=await NoshiDB.get("salesData",{}), result=NoshiDB.compareSales(data.salesData,now);
      $("compareResult").innerHTML=`<p><b>${result.ok?"✅ الملف مطابق تمامًا":"يوجد اختلاف"}</b></p><dl class="facts"><dt>متطابق</dt><dd>${result.same}</dd><dt>في الملف وغير موجود الآن</dt><dd>${result.missing.length}</dd><dt>موجود الآن وليس في الملف</dt><dd>${result.extra.length}</dd><dt>مختلف</dt><dd>${result.different.length}</dd></dl>`;
      const state=await NoshiAuth.api("/api/sales/migration");
      if(!result.ok&&state.active){file=data;$("restoreBtn").hidden=false}
    }catch(error){notice("الملف غير صالح: "+error.message,true)}
    finally{e.target.value=""}
  });
  $("restoreBtn").addEventListener("click",async e=>{
    const button=e.currentTarget, data=file; if(!data) return;
    const typed=await NoshiUI.prompt("ترجع الطلبات والعملاء والمصروفات كما في الملف، والطلبات الأحدث منه تنتقل للمحذوفة.\nاكتب كلمة: استرجاع",{title:"استرجاع نسخة كاملة"});
    if(String(typed||"").trim()!=="استرجاع") return;
    await run(button,async()=>{
      await backup(); // نسخة من الوضع الحالي قبل أي تغيير
      const wanted={}; for(const key of ["clients","expensesData","expenseItems","salesData"]) if(data[key]!==undefined) wanted[key]=data[key];
      await NoshiDB.importAll(wanted);
      const check=NoshiDB.compareSales(data.salesData,await NoshiDB.get("salesData",{}));
      if(!check.ok) throw new Error("لم يتطابق الاسترجاع بالكامل. استخدم النسخة التي نزلت قبل الاسترجاع.");
      button.hidden=true; $("compareResult").innerHTML=""; await load(); notice("✅ تم الاسترجاع ومطابقته.");
    });
  });
  $("rollbackBtn").addEventListener("click",async e=>{
    const button=e.currentTarget;
    const typed=await NoshiUI.prompt("اكتب كلمة: رجوع",{title:"الرجوع للنظام القديم"});
    if(String(typed||"").trim()!=="رجوع") return;
    await run(button,async()=>{await backup();await post("/api/sales/migration/rollback",{confirm:"رجوع"});await NoshiDB.clearSalesCache();await load();notice("تم الرجوع للنظام القديم، وكل الطلبات موجودة فيه.")});
  });

  NoshiAuth.guard().then(load).catch(e=>{if(e?.status!==401)notice(explain(e),true)});
})();
