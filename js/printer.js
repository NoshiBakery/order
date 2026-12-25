(function(){
  "use strict";
  // صفحة الطابعة. المالك والأم يشوفون الحالة والورق والفواتير.
  // التشخيص والإحصائيات والإعدادات المتقدمة للمالك فقط، والوركر نفسه هو اللي يقرر هذا من الجلسة.
  const $=id=>document.getElementById(id), esc=noshiEsc;
  const ESP="القطعة الصغيرة (ESP)";
  const REFRESH_MS=10000;
  const num=n=>Number(n||0).toLocaleString("en-US");
  const dec=(n,d=1)=>Number(n||0).toLocaleString("en-US",{maximumFractionDigits:d});
  const bdi=v=>`<bdi dir="ltr">${esc(String(v))}</bdi>`;
  const dayOf=d=>`${d.getFullYear()}/${String(d.getMonth()+1).padStart(2,"0")}/${String(d.getDate()).padStart(2,"0")}`;
  const clock=d=>`${d.getHours()%12||12}:${String(d.getMinutes()).padStart(2,"0")} ${d.getHours()>=12?"م":"ص"}`;
  const when=ms=>{
    const d=new Date(ms); if(!ms||Number.isNaN(d.getTime())) return "—";
    const now=new Date(), yesterday=new Date(now.getFullYear(),now.getMonth(),now.getDate()-1);
    const day=dayOf(d)===dayOf(now)?"اليوم":dayOf(d)===dayOf(yesterday)?"أمس":dayOf(d);
    return `${day}، ${clock(d)}`;
  };
  const ago=ms=>{
    const s=Math.max(0,Math.round((Date.now()-ms)/1000));
    if(s<60) return "قبل لحظات";
    const m=Math.round(s/60); if(m<60) return `قبل ${m} ${m>2&&m<11?"دقائق":"دقيقة"}`;
    const h=Math.round(m/60); if(h<24) return `قبل ${h} ${h>2&&h<11?"ساعات":"ساعة"}`;
    return when(ms);
  };
  // تمييز العدد بالعربي: مرة، مرتين، 3 مرات، 11 مرة
  const times=n=>{n=Number(n||0);return n===1?"مرة وحدة":n===2?"مرتين":`${bdi(num(n))} ${n>=3&&n<=10?"مرات":"مرة"}`};
  // نقبل الأرقام العربية (٢٠) والإنجليزية (20) في الخانات
  const readNum=v=>{const t=String(v??"").trim().replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[٫,]/g,".");return t?Number(t):NaN};
  const hourText=h=>`${h%12||12} ${h>=12?"م":"ص"}`;
  const ERRORS={
    FORBIDDEN:"هذه الصفحة للإدارة فقط.",
    OWNER_ONLY:"هذا الإعداد للمالك فقط.",
    PRINT_BRIDGE_NOT_CONFIGURED:"ربط الطابعة غير مكتمل في Cloudflare.",
    PRINTER_PANEL_UNREACHABLE:"ما قدرنا نوصل لسيرفر الطابعة. جرّب بعد شوي.",
    JOB_NOT_REPRINTABLE:"هذه الفاتورة ما تنفع لها إعادة طباعة الحين.",
    JOB_NOT_RETRYABLE:"حالة الفاتورة تغيّرت. حدّث الصفحة.",
    JOB_NOT_REVIEWABLE:"حالة الفاتورة تغيّرت. حدّث الصفحة.",
    ORDER_NOT_FOUND:"ما لقينا الطلب الأصلي لهذه الفاتورة.",
    BAD_ROLL_LENGTH:"اكتب طول الرول بين 1 و 500 متر.",
    BAD_LOW_PAPER:"اكتب رقم التنبيه بين 0.5 و 50 متر.",
    TELEGRAM_NOT_CONFIGURED:"ينقص مفتاح البوت TELEGRAM_BOT_TOKEN في وركر الطابعة.",
    TELEGRAM_UNREACHABLE:"ما قدرنا نوصل للتيليجرام. جرّب بعد شوي.",
    WEBHOOK_TAKEN:"البوت مربوط بمكان ثاني، فما غيّرنا شي عشان ما يخرب.",
    WEBHOOK_REJECTED:"التيليجرام رفض الربط.",
    FW_BAD_SIZE:"حجم الملف غير مناسب. اختر ملف ‎.bin‎ حق القطعة.",
    FW_NOT_ESP32_IMAGE:"هذا مو ملف كود للقطعة الصغيرة (ESP).",
    FW_CHECKSUM_MISMATCH:"الملف ما وصل كامل. جرّب مرة ثانية.",
    FW_VERSION_MARKER_MISSING:"الملف ما فيه رقم النسخة. استخدم كود نوشي الجديد.",
    FW_NOT_NEWER:"هذه النسخة مو أحدث من اللي على القطعة.",
    FW_CHUNK_MISSING:"جزء من الملف ما وصل. جرّب مرة ثانية."
  };
  const explain=e=>ERRORS[e?.data?.error]||(e?.data?.error==="WEBHOOK_TAKEN"&&e?.data?.host?ERRORS.WEBHOOK_TAKEN:null)||e?.message||"حدث خطأ";
  let noticeTimer=0;
  const notice=(text,bad)=>{
    const n=$("notice"); n.hidden=false; n.textContent=text; n.classList.toggle("bad",!!bad);
    clearTimeout(noticeTimer); if(!bad) noticeTimer=setTimeout(()=>{n.hidden=true},6000);
    n.scrollIntoView({block:"center",behavior:"smooth"});
  };
  const act=body=>NoshiAuth.api("/api/printer/action",{method:"POST",body:JSON.stringify(body)});
  const rid=()=>{const a=new Uint8Array(12);crypto.getRandomValues(a);return Array.from(a,b=>b.toString(16).padStart(2,"0")).join("")};

  let state=null, owner=false, loading=false, timer=0, rollStep="ask";

  async function run(button,work){
    if(button) button.disabled=true;
    try{await work()}catch(e){console.error(e);notice(explain(e),true)}finally{if(button) button.disabled=false}
  }
  const line=(html,cls="")=>{const el=document.createElement("div");el.className="line "+cls;el.innerHTML=html;return el};
  const tiles=items=>`<div class="tiles">${items.map(([v,l])=>`<div><b>${v}</b><span>${esc(l)}</span></div>`).join("")}</div>`;
  function fill(box,nodes,limit,empty){
    box.innerHTML="";
    if(!nodes.length){if(empty){const p=document.createElement("p");p.className="empty";p.textContent=empty;box.appendChild(p)}return}
    box.append(...nodes.slice(0,limit));
    if(nodes.length<=limit) return;
    const more=document.createElement("details"), title=document.createElement("summary");
    title.textContent=`عرض الباقي (${nodes.length-limit})`;
    more.append(title,...nodes.slice(limit));
    more.addEventListener("toggle",()=>{title.textContent=more.open?"إخفاء":`عرض الباقي (${nodes.length-limit})`});
    box.appendChild(more);
  }

  // ---------- الحالة ----------
  function showStatus(s){
    const d=s.diagnosis||{level:"ok",title:"",text:""};
    const face=d.level==="ok"?"✅":d.level==="warn"?"🟠":"🔴";
    $("status").className=`status ${d.level==="ok"?"ok":d.level==="warn"?"warn":"bad"}`;
    $("statusFace").textContent=face;
    $("statusTitle").textContent=String(d.title||"").replace(/^[🔴🟠✅]\s*/u,"");
    $("statusText").textContent=d.text||"";
    const rest=(s.issues||[]).filter(x=>x.title!==d.title);
    $("issues").innerHTML=rest.map(x=>`<div class="issue ${x.level==="bad"?"bad":""}"><b>${esc(x.title)}</b>${esc(x.text||"")}</div>`).join("");
  }

  // ---------- سؤال الرول ----------
  function showRollAsk(s){
    const q=s.rollQuestion, box=$("rollAsk");
    box.hidden=!q;
    if(!q){rollStep="ask";return}
    box.dataset.id=q.id;
    $("rollLenBox").hidden=rollStep!=="length";
    if(document.activeElement!==$("rollAskLen")&&!$("rollAskLen").value) $("rollAskLen").value=s.settings?.rollDefaultM??20;
  }

  // ---------- الورق ----------
  function showPaper(s){
    const p=s.paper||{}, box=$("paper"), title="<h2>🧻 الورق</h2>";
    if(!p.hasRoll){
      box.innerHTML=`${title}<p>ما سجّلنا رول للحين. لما تركّب رول جديد اضغط الزر، ونبدأ نحسب الباقي.</p><button class="wide" data-act="newroll">🧻 ركّبت رول جديد</button>`;
      return;
    }
    const percent=p.percent, low=Number(s.settings?.lowPaperM||3);
    const level=p.leftM<=low/2?"bad":p.leftM<=low?"warn":"";
    box.innerHTML=`${title}
      <div class="percent"><b>${bdi(dec(p.leftM,1))}</b><span>متر باقي من ${bdi(dec(p.lengthM,1))} متر</span></div>
      <div class="meter ${level}" role="progressbar" aria-label="الباقي من الورق" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><i style="width:${percent}%"></i></div>
      <div class="scale"><span>${bdi(percent+"%")} باقي</span><span>${p.source==="printer"?"من عداد الطابعة":"تقدير من الفواتير"}</span></div>
      ${tiles([[bdi(num(p.invoices)),"🧾 فاتورة طبعناها"],[bdi(dec(p.usedM,1)),"📏 متر استعملنا"],[bdi("~"+num(p.invoicesLeft)),"🔮 فاتورة تقريبًا باقية"]])}
      <p class="hint">الرول ركّبناه ${esc(when(p.installedAt))}${p.installedBy?` (${esc(p.installedBy)})`:""}. الفاتورة تاخذ تقريبًا ${bdi(dec(p.avgCm,1))} سم.</p>
      <button class="wide soft" data-act="newroll">🧻 ركّبت رول جديد</button>`;
  }

  // ---------- الفواتير ----------
  const stateClass={printed:"ok",printing:"",waiting:"",stuck:"bad",review:"warn",failed:"bad",cancelled:""};
  function jobLine(j){
    const btns=[];
    if(j.canRetry) btns.push(`<button data-act="retry" data-id="${j.id}">🖨️ اطبعها</button>`);
    if(j.canResolve) btns.push(`<button data-act="resolve" data-id="${j.id}" class="soft">✅ انطبعت، خلاص</button>`);
    if(j.canReprint) btns.push(`<button data-act="reprint" data-id="${j.id}" class="soft">🔁 إعادة طباعة</button>`);
    const time=j.completedMs&&j.state==="printed"?`انطبعت ${clock(new Date(j.completedMs))}`:`وصلت ${clock(new Date(j.createdMs))}`;
    return line(`<span><b>${esc(j.label)}</b><small><span class="pill ${stateClass[j.state]||""}">${esc(j.text)}</span> · ${esc(time)}</small></span>${btns.length?`<span class="btns">${btns.join("")}</span>`:""}`,"job");
  }
  function showJobs(s){
    const att=s.jobs?.attention||[], today=s.jobs?.today||[];
    fill($("attention"),att.map(jobLine),10,"");
    if(!att.length) $("attention").innerHTML=`<p class="empty">✅ ما فيه فواتير معلّقة</p>`;
    const ids=new Set(att.map(j=>j.id));
    fill($("todayJobs"),today.filter(j=>!ids.has(j.id)).map(jobLine),5,"ما فيه فواتير اليوم.");
  }

  // ---------- القطعة الصغيرة ----------
  function showEsp(s){
    const e=s.esp||{}, items=[];
    items.push(line(`<span><b>${e.online?"🟢 متصلة":"🔴 مو متصلة"}</b><small>آخر تواصل: ${esc(e.lastSeen?ago(e.lastSeen):"ما تواصلت أبد")}</small></span>`));
    const dr=s.daily||{};
    items.push(line(`<span><b>🌙 إعادة التشغيل اليومية (3 الفجر)</b><small>${dr.ok?"✅ ":"❌ "}${esc(dr.text||"")}</small></span>`));
    if(s.restart){
      const r=s.restart;
      items.push(line(`<span><b>🔁 آخر إعادة تشغيل من الصفحة</b><small>${r.pending?"⏳ تنتظر القطعة تنفّذها":r.doneAt?`✅ تمت ${esc(when(r.doneAt))}`:"⌛ ما وصلت للقطعة خلال 15 دقيقة"}${r.by?` · ${esc(r.by)}`:""}</small></span>`));
    }
    fill($("espBox"),items,9,"");
    $("restartBtn").disabled=!!s.restart?.pending;
  }

  // ---------- الإعدادات ----------
  function showSettings(s){
    const set=s.settings||{};
    if(document.activeElement!==$("rollDefault")) $("rollDefault").value=set.rollDefaultM??20;
    if(document.activeElement!==$("lowPaper")) $("lowPaper").value=set.lowPaperM??3;
    if(!owner) return;
    document.querySelectorAll("#darkness button").forEach(b=>b.setAttribute("aria-checked",String(Number(b.dataset.v)===Number(set.darkness||0))));
    $("beep").checked=set.beepKitchen===true;
  }

  // ---------- المالك ----------
  const KIND={
    boot:d=>`🔄 ${ESP} اشتغلت من جديد: ${d.cause?.text||""}${d.cause?.notes?.length?` (${d.cause.notes.join("، ")})`:""}`,
    daily_restart:()=>"🌙 إعادة التشغيل اليومية تمت",
    remote_restart:d=>`🔁 طلب إعادة تشغيل من الصفحة${d.by?` (${d.by})`:""}`,
    remote_restart_done:()=>"✅ إعادة التشغيل من الصفحة تمت",
    cover_open:()=>"🖨️ انفتح غطاء الطابعة",
    paper_out:()=>"🧻 خلص الورق",
    paper_near:()=>"🧻 الطابعة قالت الورق قرب يخلص",
    paper_loaded:()=>"🧻 الطابعة حسّت بورق جديد",
    printer_power_on:()=>"🔌 الطابعة انطفت واشتغلت",
    printer_down:()=>"🔴 الطابعة ما صارت ترد",
    reprint:d=>`🔁 إعادة طباعة ${d.label||""}${d.by?` (${d.by})`:""}`,
    retry:d=>`🖨️ طباعة مرة ثانية ${d.label||""}${d.by?` (${d.by})`:""}`,
    resolved:d=>`✅ أكدوا إنها انطبعت ${d.label||""}${d.by?` (${d.by})`:""}`,
    roll_new:d=>`🧻 رول جديد ${d.lengthM||""} متر${d.by?` (${d.by})`:""}`,
    roll_same:d=>`🧻 قالوا ما ركّبوا ورق جديد${d.by?` (${d.by})`:""}`,
    settings:d=>`⚙️ تغيير الإعدادات${d.by?` (${d.by})`:""}`,
    ack_rejected:d=>`⚠️ السيرفر رفض تأكيد ${d.label||"فاتورة"}، والقطعة كمّلت`,
    ota_uploaded:d=>`⬆️ رفع تحديث النسخة ${d.version||""}`,
    ota_download:d=>`⬇️ القطعة بدأت تنزّل النسخة ${d.version||""}`,
    ota_done:d=>`✅ التحديث تم، النسخة ${d.version||""}`,
    ota_failed:()=>"❌ التحديث ما نجح، القطعة رجعت للنسخة السابقة"
  };
  const RESET={POWERON:"انقطاع كهرباء",BROWNOUT:"ضعف كهرباء",TASK_WDT:"تعليق (الحارس)",INT_WDT:"تعليق (الحارس)",WDT:"تعليق (الحارس)",PANIC:"خطأ في الكود",SW:"من الكود",EXT:"زر القطعة"};
  function showOwner(s){
    const d=s.diag||{}, items=[];
    const add=(t,v)=>items.push(line(`<span>${esc(t)}</span><b>${v}</b>`));
    if(d.lastBoot){
      const b=d.lastBoot;
      items.push(line(`<span><b>آخر مرة اشتغلت القطعة: ${esc(when(b.at))}</b><small>${esc(b.text||"")}${b.notes?.length?` · ${esc(b.notes.join("، "))}`:""}${b.source?` · ${b.source==="live"?"من الصندوق الأسود المباشر":"من آخر حفظ قبل الانقطاع"}`:""}</small></span>`));
    }
    add("نسخة الكود",bdi(d.fw?`${d.fw}${d.build?` · ${d.build}`:""}`:"—"));
    if(d.rssi!==undefined&&d.rssi!==null) add("قوة الواي فاي",bdi(`${d.rssi} dBm`)+(d.rssi>=-67?" ممتازة":d.rssi>=-75?" مقبولة":" ضعيفة"));
    if(d.uptime!=null) add("شغالة من",esc(d.uptime>=86400?`${Math.floor(d.uptime/86400)} يوم و ${Math.floor(d.uptime%86400/3600)} ساعة`:d.uptime>=3600?`${Math.floor(d.uptime/3600)} ساعة`:d.uptime>=60?`${Math.floor(d.uptime/60)} دقيقة`:"أقل من دقيقة"));
    if(d.heap) add("الذاكرة الفاضية (أقل شي)",bdi(`${num(Math.round(d.heap/1024))} KB (${num(Math.round((d.minHeap||0)/1024))} KB)`));
    if(d.wifiDrops!==undefined) add("انقطاعات الواي فاي من آخر تشغيل",bdi(num(d.wifiDrops)));
    if(d.connStage) add("محاولات حارس الاتصال",bdi(num(d.connStage)));
    if(d.ip) add("عنوان القطعة",bdi(d.ip));
    if(d.printerRaw) add("رد الطابعة (حالة)",bdi(d.printerRaw));
    add("الطابعة","TA-900UWB");
    fill($("diag"),items,20,"");

    const st=s.stats||{}, inv=st.invoices||{}, lt=s.lifetime||{};
    const days=(st.days||[]).slice().reverse();
    $("stats").innerHTML=`
      ${tiles([[bdi(num(inv.today)),"🧾 اليوم"],[bdi(num(inv.week)),"🗓️ آخر 7 أيام"],[bdi(num(inv.month)),"📅 آخر 30 يوم"]])}
      <div class="box"><b>⚡ سرعة الطباعة</b>${st.speed?.avgSeconds!=null?`من الاعتماد إلى الطباعة تقريبًا ${bdi(num(st.speed.avgSeconds))} ثانية (آخر 7 أيام)`:"ما فيه بيانات كافية للحين"}</div>
      <div class="box"><b>🔁 إعادة طباعة ومشاكل (30 يوم)</b>إعادة طباعة: ${bdi(num(st.reprints))} · فواتير فيها مشكلة: ${bdi(num(inv.problems))}</div>
      <div class="box"><b>⏰ أكثر الساعات طباعة</b>${(st.busyHours||[]).length?st.busyHours.map(h=>`${esc(hourText(h.hour))} (${bdi(num(h.n))})`).join(" · "):"—"}</div>
      <div class="box"><b>🧻 الورق</b>${st.paperPerDayM!=null?`نستعمل تقريبًا ${bdi(dec(st.paperPerDayM,2))} متر باليوم`:"نحتاج كم يوم عشان نحسب المعدل"}${st.daysLeft!=null?` · الرول يكفي تقريبًا ${bdi(num(st.daysLeft))} يوم`:""}</div>
      <div class="box"><b>📶 الاتصال (7 أيام)</b>${st.uptimePercent!=null?`القطعة كانت متصلة ${bdi(st.uptimePercent+"%")} من الوقت`:"ما فيه بيانات كافية للحين"} · مرات ما ردت الطابعة: ${bdi(num(st.counts?.printerDown))} · خلص الورق: ${bdi(num(st.counts?.paperOut))} · فتح الغطاء: ${bdi(num(st.counts?.coverOpen))} · تشغيل القطعة: ${bdi(num(st.counts?.boots))}</div>
      ${days.length?`<div class="scroll"><table class="table"><thead><tr><th>اليوم</th><th>متصلة</th><th>فاصلة</th><th>الطابعة واقفة</th><th>تشغيل</th><th>الواي فاي</th><th>الورق</th></tr></thead><tbody>${days.map(x=>`<tr><td>${bdi(x.day.slice(5).replace("-","/"))}</td><td>${bdi(num(Math.round((x.online||0)/60*10)/10))} س</td><td>${bdi(num(x.offline||0))} د</td><td>${bdi(num(x.printerDown||0))} د</td><td>${bdi(num(x.restarts||0))}</td><td>${x.rssiAvg!=null?bdi(x.rssiAvg):"—"}</td><td>${x.paperM!=null?bdi(dec(x.paperM,2)+" م"):"—"}</td></tr>`).join("")}</tbody></table></div>`:""}
      <div class="box"><b>🖨️ عمر الطابعة كله</b>${lt.lengthM!=null?`${bdi(dec(lt.lengthM,1))} متر · ${bdi(num(lt.printed))} طباعة · ${bdi(num(lt.cuts))} قصّة · اشتغلت ${times(lt.powerOn)} · ركّبنا ورق ${times(lt.loadPaper)}`:"تظهر بعد ما توصل أول قراءة من الطابعة"}</div>
      ${(st.rolls||[]).length?`<div class="box"><b>🧻 آخر الرولات</b>${st.rolls.map(r=>`${bdi(dec(r.lengthM,1))} متر · ${esc(when(r.at))}${r.by?` · ${esc(r.by)}`:""}`).join("<br>")}</div>`:""}`;

    fill($("log"),(s.log||[]).map(e=>line(`<span>${esc((KIND[e.kind]||(()=>e.kind))(e.detail||{}))}</span><b><small>${esc(when(e.at))}</small></b>`)),8,"ما فيه شي في آخر 7 أيام.");

    const o=s.ota;
    $("otaState").innerHTML=`<div class="box"><b>النسخة الحالية: ${bdi(d.fwVersion||"—")}</b>${o?`آخر تحديث: النسخة ${bdi(o.version)} · ${esc({waiting:"⏳ تنتظر القطعة تنزّله",done:"✅ تم",failed:"❌ ما نجح ورجعت للسابقة",cancelled:"ملغي"}[o.status]||o.status)} · ${esc(when(o.finishedAt||o.uploadedAt))}`:"ما رفعنا تحديث للحين"}</div>`;
    $("fwCancelBtn").hidden=!(o&&o.status==="waiting");

    const tg=s.telegram||{};
    $("tgText").textContent=!tg.configured?"ينقص مفتاح البوت TELEGRAM_BOT_TOKEN في وركر الطابعة. بعدها ارجع هنا واضغط الزر.":tg.linked?"✅ الأزرار مربوطة. تقدر ترد على سؤال الرول من التيليجرام.":"الرسائل توصل، بس أزرار «نعم / لا» تحتاج ربط مرة وحدة.";
    $("tgBtn").hidden=!tg.configured||tg.linked;
  }

  function render(s){
    state=s;
    showStatus(s); showRollAsk(s); showPaper(s); showJobs(s); showEsp(s); showSettings(s);
    if(owner) showOwner(s);
    $("updated").textContent=`آخر تحديث للصفحة: ${clock(new Date())}`;
  }

  async function load(){
    if(loading) return; loading=true;
    try{ render(await NoshiAuth.api("/api/printer/status")); }
    catch(e){ console.error(e); if(e?.status!==401) notice(e?.status===404?"حدّث كود noshi-internal-api عشان تشتغل صفحة الطابعة.":explain(e),true); }
    finally{ loading=false; }
  }
  function schedule(){ clearTimeout(timer); timer=setTimeout(async()=>{ if(document.visibilityState==="visible") await load(); schedule(); },REFRESH_MS); }

  // ---------- الأزرار ----------
  async function newRoll(){
    const def=state?.settings?.rollDefaultM??20;
    const typed=await NoshiUI.prompt(`كم طول الرول الجديد؟ (متر)\nالمعتاد ${def}`,{title:"🧻 رول جديد",value:String(def),type:"text",inputMode:"decimal"});
    if(typed===null||typed===undefined) return;
    const len=String(typed).trim()?readNum(typed):def;
    if(!Number.isFinite(len)||len<1||len>500) return notice(ERRORS.BAD_ROLL_LENGTH,true);
    const r=await act({action:"roll-new",lengthM:len});
    notice(`✅ تم. الرول ${dec(r.lengthM,1)} متر، ويكفي تقريبًا ${num(r.invoicesLeft)} فاتورة.`);
    await load();
  }
  async function jobAction(button){
    const id=Number(button.dataset.id), kind=button.dataset.act, job=[...(state?.jobs?.attention||[]),...(state?.jobs?.today||[])].find(j=>j.id===id);
    const label=job?.label||"";
    if(kind==="reprint"){
      if(!await NoshiUI.confirm(`نطبع ${label} مرة ثانية؟`,{title:"🔁 إعادة طباعة",confirmText:"اطبعها"})) return;
      await act({action:"reprint",jobId:id,requestId:"pp-"+rid()});
      notice("✅ انضافت للطباعة. بتطلع خلال ثواني.");
    }else if(kind==="retry"){
      if(!await NoshiUI.confirm(`${label}\nتأكدت إنها ما انطبعت؟ إذا انطبعت ونطبعها مرة ثانية بتطلع مكررة.`,{title:"🖨️ اطبعها",confirmText:"اطبعها"})) return;
      await act({action:"retry",jobId:id});
      notice("✅ انضافت للطباعة.");
    }else if(kind==="resolve"){
      if(!await NoshiUI.confirm(`${label}\nتأكدت إنها انطبعت كاملة؟`,{title:"✅ انطبعت، خلاص",confirmText:"إيه انطبعت"})) return;
      await act({action:"resolve",jobId:id});
      notice("✅ تمام، سجّلناها مطبوعة.");
    }
    await load();
  }

  document.addEventListener("click",e=>{
    const b=e.target.closest("button[data-act]"); if(!b) return;
    if(b.dataset.act==="newroll") run(b,newRoll); else run(b,()=>jobAction(b));
  });
  $("rollYesBtn").addEventListener("click",()=>{rollStep="length";$("rollLenBox").hidden=false;$("rollAskLen").focus()});
  $("rollNoBtn").addEventListener("click",e=>run(e.currentTarget,async()=>{
    const r=await act({action:"roll-answer",questionId:$("rollAsk").dataset.id,answer:"no"});
    notice(r.text||"تم"); rollStep="ask"; await load();
  }));
  $("rollAskSave").addEventListener("click",e=>run(e.currentTarget,async()=>{
    const len=readNum($("rollAskLen").value);
    if(!Number.isFinite(len)||len<1||len>500) return notice(ERRORS.BAD_ROLL_LENGTH,true);
    const r=await act({action:"roll-answer",questionId:$("rollAsk").dataset.id,answer:"yes",lengthM:len});
    notice(r.text||"تم"); rollStep="ask"; $("rollAskLen").value=""; await load();
  }));
  $("restartBtn").addEventListener("click",e=>run(e.currentTarget,async()=>{
    if(!await NoshiUI.confirm(`نعيد تشغيل ${ESP}؟\nتاخذ تقريبًا دقيقة، وما تعيد التشغيل وسط طباعة فاتورة.`,{title:"🔁 إعادة تشغيل",confirmText:"أعد التشغيل"})) return;
    await act({action:"restart"});
    notice("✅ أرسلنا الطلب. القطعة بتعيد التشغيل خلال ثواني، وبيظهر التأكيد هنا.");
    await load();
  }));
  $("saveSettingsBtn").addEventListener("click",e=>run(e.currentTarget,async()=>{
    const rollDefaultM=readNum($("rollDefault").value), lowPaperM=readNum($("lowPaper").value);
    if(!Number.isFinite(rollDefaultM)||rollDefaultM<1||rollDefaultM>500) return notice(ERRORS.BAD_ROLL_LENGTH,true);
    if(!Number.isFinite(lowPaperM)||lowPaperM<0.5||lowPaperM>50) return notice(ERRORS.BAD_LOW_PAPER,true);
    await act({action:"settings",rollDefaultM,lowPaperM});
    $("saveSettingsBtn").blur(); notice("✅ انحفظت الإعدادات."); await load();
  }));

  function setupOwner(){
    $("ownerArea").hidden=false;
    $("darkness").addEventListener("click",e=>{
      const b=e.target.closest("button[data-v]"); if(!b) return;
      run(b,async()=>{await act({action:"settings",darkness:Number(b.dataset.v)});notice("✅ تم. يطبق من الفاتورة الجاية.");await load()});
    });
    $("beep").addEventListener("change",e=>{
      const box=e.currentTarget;
      run(null,async()=>{try{await act({action:"settings",beepKitchen:box.checked});notice(box.checked?"🔔 الصوت شغال مع فاتورة المطبخ.":"🔕 طفّينا الصوت.")}catch(err){box.checked=!box.checked;throw err}});
    });
    $("tgBtn").addEventListener("click",e=>run(e.currentTarget,async()=>{
      try{await act({action:"telegram-setup"});notice("✅ ربطنا أزرار التيليجرام.");}
      catch(err){if(err?.data?.error==="WEBHOOK_TAKEN") throw new Error(`${ERRORS.WEBHOOK_TAKEN}\nمربوط على: ${err.data.host||"غير معروف"}`);throw err}
      await load();
    }));
    $("fwCancelBtn").addEventListener("click",e=>run(e.currentTarget,async()=>{await act({action:"fw-cancel"});notice("تم إلغاء التحديث المنتظر.");await load()}));
    $("fwFile").addEventListener("change",e=>{
      const file=e.target.files[0]; e.target.value=""; if(!file) return;
      run(null,()=>uploadFirmware(file));
    });
  }
  const b64=bytes=>{let s="";for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+0x8000));return btoa(s)};
  async function uploadFirmware(file){
    if(!/\.bin$/i.test(file.name)) return notice("اختر ملف ينتهي بـ ‎.bin",true);
    const bin=new Uint8Array(await file.arrayBuffer());
    if(bin.length<100000||bin.length>0x140000) return notice(ERRORS.FW_BAD_SIZE,true);
    if(bin[0]!==0xE9) return notice(ERRORS.FW_NOT_ESP32_IMAGE,true);
    const m=/NOSHI_FW_VERSION=(\d{1,6});/.exec(new TextDecoder("latin1").decode(bin));
    if(!m) return notice(ERRORS.FW_VERSION_MARKER_MISSING,true);
    if(!await NoshiUI.confirm(`نرفع النسخة ${m[1]} (${dec(bin.length/1048576,2)} ميجا)؟\nالقطعة تركّبها لحالها لما ما يكون فيه طباعة.`,{title:"⬆️ تحديث الكود",confirmText:"ارفع"})) return;
    const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bin)),x=>x.toString(16).padStart(2,"0")).join("");
    const CHUNK=96*1024, total=Math.ceil(bin.length/CHUNK), uploadId=rid().slice(0,20), meter=$("fwMeter");
    meter.hidden=false;
    try{
      for(let i=0;i<total;i++){
        await act({action:"fw-chunk",uploadId,index:i,total,data:b64(bin.subarray(i*CHUNK,(i+1)*CHUNK))});
        meter.firstElementChild.style.width=`${Math.round((i+1)/total*95)}%`;
      }
      const r=await act({action:"fw-finish",uploadId,total,sha256:sha});
      meter.firstElementChild.style.width="100%";
      notice(`✅ رفعنا النسخة ${r.version}. القطعة بتنزّلها خلال دقيقة، وبيظهر التأكيد هنا.`);
    }finally{ setTimeout(()=>{meter.hidden=true;meter.firstElementChild.style.width="0%"},1500); }
    await load();
  }

  document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="visible") load(); });

  NoshiAuth.guard().then(async user=>{
    owner=user?.username==="owner";
    if(owner) setupOwner(); else $("ownerArea").remove();
    await load(); schedule();
  }).catch(e=>{if(e?.status!==401)notice(explain(e),true)});
})();
