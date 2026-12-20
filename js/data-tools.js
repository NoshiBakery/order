(function(){
  "use strict";
  const $=id=>document.getElementById(id), esc=noshiEsc;
  const money=n=>`${Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})} ر.س`;
  const dayOf=d=>`${d.getFullYear()}/${String(d.getMonth()+1).padStart(2,"0")}/${String(d.getDate()).padStart(2,"0")}`;
  const when=value=>{
    const d=new Date(value); if(!value||Number.isNaN(d.getTime())) return "—";
    const h=d.getHours(), now=new Date(), yesterday=new Date(now.getFullYear(),now.getMonth(),now.getDate()-1);
    const day=dayOf(d)===dayOf(now)?"اليوم":dayOf(d)===dayOf(yesterday)?"أمس":dayOf(d);
    return `${day}، ${h%12||12}:${String(d.getMinutes()).padStart(2,"0")} ${h>=12?"م":"ص"}`;
  };
  const ERRORS={BACKUP_FAILED:"لم تكتمل النسخة. راجع ربط BACKUPS في Cloudflare.",REVISION_CONFLICT:"تغيّرت البيانات من جهاز آخر. حدّث الصفحة وأعد المحاولة.",FORBIDDEN:"هذه الصفحة للإدارة فقط."};
  const explain=e=>ERRORS[e?.data?.error]||e?.message||"حدث خطأ";
  const notice=(text,bad)=>{const n=$("notice");n.hidden=false;n.textContent=text;n.classList.toggle("bad",!!bad);n.scrollIntoView({block:"center"})};
  const post=(path,body)=>NoshiAuth.api(path,{method:"POST",body:JSON.stringify(body||{})});
  const STALE_MS=36*3600000;
  let file=null;

  async function run(button,work){
    button.disabled=true;
    try{await work()}catch(e){console.error(e);notice(explain(e),true)}finally{button.disabled=false}
  }
  const backup=()=>NoshiDB.exportToFile(`all_data_${noshiToday()}.json`);

  /** يعرض أول العناصر، والباقي داخل زر «عرض». */
  function fill(box,nodes,limit,empty){
    box.innerHTML="";
    if(!nodes.length){const p=document.createElement("p");p.className="empty";p.textContent=empty;box.appendChild(p);return}
    box.append(...nodes.slice(0,limit));
    if(nodes.length<=limit) return;
    const more=document.createElement("details"), title=document.createElement("summary");
    title.textContent=`عرض الباقي (${nodes.length-limit})`;
    more.append(title,...nodes.slice(limit));
    more.addEventListener("toggle",()=>{title.textContent=more.open?"إخفاء":`عرض الباقي (${nodes.length-limit})`});
    box.appendChild(more);
  }
  const line=html=>{const el=document.createElement("div");el.className="line";el.innerHTML=html;return el};
  const tiles=items=>items.map(([value,label])=>`<div><b>${esc(value)}</b><span>${esc(label)}</span></div>`).join("");

  function showStatus(state){
    const late=state.lastBackupAt&&Date.now()-new Date(state.lastBackupAt).getTime()>STALE_MS;
    const last=state.lastBackupAt?`آخر نسخة: ${when(state.lastBackupAt)}`:"";
    const [kind,face,title,text]=!state.backupConfigured?["bad","⚠️","النسخ اليومي غير مفعّل","ينقص ربط BACKUPS في Cloudflare."]
      :state.lastBackupError?["bad","⚠️","آخر نسخة لم تكتمل",last||"جرّب «أخذ نسخة الآن»."]
      :!state.lastBackupAt?["warn","🕒","لا توجد نسخة بعد","اضغط «أخذ نسخة الآن»."]
      :late?["warn","🕒","النسخة اليومية متأخرة",last]
      :["ok","✅","بياناتك محفوظة",last];
    $("status").className=`status ${kind}`;
    $("statusFace").textContent=face; $("statusTitle").textContent=title; $("statusText").textContent=text;
    $("cloudBtn").disabled=!state.backupConfigured;
  }

  function showOrders(state,sales){
    const months=Object.entries(NoshiDB.summarizeSales(sales)).sort((a,b)=>b[0].localeCompare(a[0]));
    const total=months.reduce((sum,[,m])=>sum+m.total,0), unpaid=months.reduce((sum,[,m])=>sum+m.unpaid,0);
    const count=months.reduce((sum,[,m])=>sum+m.orders,0);
    $("totals").innerHTML=tiles([[count.toLocaleString("en-US"),"🧾 طلب"],[money(total).replace(" ر.س",""),"💰 ريال"],[unpaid,"⏳ غير مسدد"]]);
    fill($("months"),months.map(([key,m])=>line(`<span><b>${esc(key.replace("-","/"))}</b><small>${m.orders} ${m.orders>2&&m.orders<11?"طلبات":"طلب"} · ✅ ${m.paid} مسدد${m.unpaid?` · ⏳ ${m.unpaid} غير مسدد`:""}</small></span><b>${money(m.total)}</b>`)),3,"لا توجد طلبات.");
  }

  const size=bytes=>bytes>=1e9?`${Math.floor(bytes/1e7)/100} قيقا`:bytes>=1e6?`${(bytes/1e6).toFixed(1)} ميجا`:`${Math.ceil(bytes/1000)} كيلو`;
  async function loadStorage(){
    const box=$("storage"), title="<h2>📦 مساحة التخزين</h2>";
    try{
      const [data,{days=[]}]=await Promise.all([NoshiAuth.api("/api/sales/storage"),NoshiAuth.api("/api/sales/backups")]);
      if(!data.configured){box.innerHTML=`${title}<p>غير مفعّلة. ينقص ربط BACKUPS في Cloudflare.</p>`;return}
      const percent=Math.min(100,data.used/data.limit*100), left=Math.max(0,data.limit-data.used);
      const tiny=percent>0&&percent<0.01, shown=tiny?"0.01":percent===0?"0":percent<1?percent.toFixed(2):percent.toFixed(1);
      box.innerHTML=`${title}
        <div class="percent"><b dir="ltr">${shown}%</b><span>${tiny?"أو أقل، ":""}مستخدم من 100%</span></div>
        <div class="meter ${percent>=90?"bad":percent>=70?"warn":""}" role="progressbar" aria-label="المستخدم من التخزين" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent.toFixed(2)}"><i style="width:${percent}%"></i></div>
        <div class="scale"><span>0%</span><span>100%</span></div>
        <div class="tiles">${tiles([[size(data.used),"📁 المستخدم"],[size(left),"🟢 الباقي"],[days.length,"🗓️ الأيام"]])}</div>
        <p class="hint">المساحة المجانية ${size(data.limit)}. النسخ الأقدم من 60 يومًا تنحذف لحالها.</p>`;
    }catch(e){
      console.error(e);
      box.innerHTML=`${title}<p>${e?.status===404?"حدّث كود noshi-internal-api عشان يظهر العداد.":"تعذر حساب المساحة الآن. حدّث الصفحة."}</p>`;
    }
  }

  const USERS={owner:"المالك",mother:"الأم",maher:"ماهر"}, who=u=>Object.hasOwn(USERS,u)?USERS[u]:u;
  async function loadDeleted(){
    const {rows}=await NoshiAuth.api("/api/sales/history?deleted=1");
    fill($("deleted"),rows.map(row=>{
      const order=JSON.parse(row.data);
      const el=line(`<span><b>${esc(row.client||"—")}</b> · ${money(order.totalAfter)}<small>حذفه ${esc(who(row.updated_by))} · ${when(row.updated_at)}</small></span><button class="soft">↩️ استرجاع</button>`);
      const button=el.querySelector("button");
      button.addEventListener("click",()=>run(button,async()=>{
        await post("/api/sales/batch",{changes:[{id:row.id,rev:row.rev,month:row.month,pos:row.pos,order}]});
        await load(); notice("✅ رجع الطلب مكانه");
      }));
      return el;
    }),3,"✨ لا توجد طلبات محذوفة");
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
    fill($("history"),rows.map(row=>{const fields=changedFields(row);
      return line(`<span><b>${ACTIONS[row.action]||esc(row.action)}</b> · ${esc(row.client||"—")}${fields?` · ${esc(fields)}`:""}<small>${esc(who(row.changed_by))} · ${when(row.changed_at)}</small></span>`)}),5,"لا توجد تعديلات بعد");
  }

  async function load(){
    const [state,sales]=await Promise.all([NoshiAuth.api("/api/sales/migration"),NoshiDB.get("salesData",{})]);
    showStatus(state); showOrders(state,sales);
    await Promise.all([loadStorage(),loadDeleted(),loadHistory()]);
  }

  $("cloudBtn").addEventListener("click",e=>run(e.currentTarget,async()=>{
    try{await post("/api/sales/backups")}finally{await load()}
    notice("✅ تم أخذ النسخة");
  }));
  $("deviceBtn").addEventListener("click",e=>run(e.currentTarget,async()=>{await backup();notice("✅ نزل ملف النسخة على جهازك")}));

  function setupCompare(){
    $("compareCard").hidden=false;
    $("file").addEventListener("change",async e=>{
      file=null; $("restoreBtn").hidden=true; $("compareResult").innerHTML="";
      const chosen=e.target.files[0]; if(!chosen) return;
      try{
        const data=JSON.parse(await chosen.text()); NoshiDB.verifyBackup(data);
        if(!data.salesData||typeof data.salesData!=="object") throw new Error("الملف لا يحتوي طلبات");
        const result=NoshiDB.compareSales(data.salesData,await NoshiDB.get("salesData",{}));
        $("compareResult").innerHTML=`<div class="result ${result.ok?"":"bad"}">${result.ok?"✅ الملف مطابق تمامًا":"⚠️ يوجد اختلاف"}</div><div class="tiles four">${tiles([[result.same,"✅ متطابق"],[result.different.length,"✏️ مختلف"],[result.missing.length,"📄 في الملف فقط"],[result.extra.length,"🆕 في النظام فقط"]])}</div>`;
        if(!result.ok){file=data;$("restoreBtn").hidden=false}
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
  }

  NoshiAuth.guard().then(user=>{
    // مطابقة الملف والاسترجاع الكامل للمالك فقط.
    if(user?.username==="owner") setupCompare(); else $("compareCard").remove();
    return load();
  }).catch(e=>{if(e?.status!==401)notice(explain(e),true)});
})();
