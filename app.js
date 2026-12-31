"use strict";

(() => {
const P = Planner;
const $ = selector => document.querySelector(selector);
const main = $("#main"), dialog = $("#editor");
const paths = {
  home:'<path d="M3 10 12 2.8 21 10v10a1 1 0 0 1-1 1h-5.5v-7h-5v7H4a1 1 0 0 1-1-1Z"/>',
  goals:'<circle cx="11" cy="13" r="9"/><circle cx="11" cy="13" r="5"/><path d="m11 13 7-7m-2 2 .5-4L20 1v3h3l-3 3.5Z"/>',
  bucket:'<path d="M8 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3"/><rect x="8" y="2" width="8" height="5" rx="2"/><path d="m8 14 3 3 5-6"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M7 3v4m10-4v4M3 10h18M8 14h.2m3.8 0h.2m3.8 0h.2M8 17h.2m3.8 0h.2" />',
  memories:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M7 3v18m4-12c-1.5 1.6.1 3.5 2.5 5.2 2.4-1.7 4-3.6 2.5-5.2-.8-.8-2-.6-2.5.4-.5-1-1.7-1.2-2.5-.4Z"/>',
  heart:'<path d="M12 21S2 15 2 8.8C2 3 9 1.5 12 6.7 15 1.5 22 3 22 8.8 22 15 12 21 12 21Z"/>',
  settings:'<path d="m9.4 3 .6-1h4l.8 2.6 2.1 1.2 2.7-.6 2 3.4-1.8 2v2.8l1.8 2-2 3.4-2.7-.6-2.1 1.2L14 22h-4l-.8-2.6-2.1-1.2-2.7.6-2-3.4 1.8-2v-2.8l-1.8-2 2-3.4 2.7.6 2.1-1.2Z"/><circle cx="12" cy="12" r="3.5"/>',
  right:'<path d="m9 6 6 6-6 6"/>', left:'<path d="m15 6-6 6 6 6"/>',
  plus:'<path d="M5 12h14M12 5v14"/>', close:'<path d="m6 6 12 12M6 18 18 6"/>',
  check:'<path d="m5 12 4.5 4.5L19 7"/>',
  book:'<path d="M12 6C10 4 6 4 2 4v15q7-1 10 2 3-3 10-2V4q-7 0-10 2v15"/>',
  leaf:'<path d="M12 21v-7Q12 3 22 4 22 14 12 14ZM12 17Q2 17 2 8q10-1 10 9Z"/>',
  plane:'<path d="m2 10 8 4 4 8L22 2ZM10 14 22 2"/>',
  camera:'<path d="M4 7h3l2-3h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 2-2Z"/><circle cx="12" cy="13" r="4"/>',
  coin:'<circle cx="12" cy="12" r="10"/><path d="m6 8 3 8 3-8 3 8 3-8M5 12h14"/>',
  star:'<path d="M12 2c1 7 3 9 10 10-7 1-9 3-10 10-1-7-3-9-10-10 7-1 9-3 10-10ZM20 2v4m-2-2h4"/>',
  edit:'<path d="m4 16 12-12q2-2 4 0t0 4L8 20l-5 1ZM14 6l4 4"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
  archive:'<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v13h16V8m-11 4h6"/>',
  undo:'<path d="M3 5v6h6M3 11a9 9 0 1 1 3 8"/>'
};
const icon = (name, size=22) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const tabs = {home:"홈",goals:"목표",bucket:"버킷리스트",calendar:"캘린더",memories:"추억"};
const labels = {goals:"목표",bucket:"버킷리스트",events:"일정",upcoming:"다가오는 일정",memories:"추억",reflection:"월간 회고"};
const promptNames = {best:"가장 기억에 남는 순간", thanks:"서로에게 고마웠던 일", next:"다음 달에 함께 하고 싶은 일"};
const number = (date, start=5) => Number(date.slice(start,start+2));
const weekday = date => new Date(date+"T00:00:00Z").getUTCDay();
const dayName = date => "일월화수목금토"[weekday(date)]+"요일";
const human = date => `${date.slice(0,4)}년 ${number(date)}월 ${number(date,8)}일 ${dayName(date)}`;
const hour = time => !time ? "하루 종일" : `${Number(time.slice(0,2))<12?"오전":"오후"} ${Number(time.slice(0,2))%12||12}:${time.slice(3)}`;
const ref = () => P.reference(data);
const base = () => P.clampDate(ref());
const route = () => location.hash==="#logs" ? "logs" : Object.hasOwn(tabs, location.hash.slice(1)) ? location.hash.slice(1) : "home";
let data, revision, slot, identity, api, pending, live;
let unlocked = false, busy = false, suspended = false, resumeNeeded = false;
const ui = {
  goals:{owner:"전체",state:"전체",category:"전체"},
  bucket:{owner:"전체",state:"전체",category:"전체"},
  month:"", day:"", showShifts:true, journal:"기록", reflectionMonth:""
};
let toastTimer;
function toast(message) {
  clearTimeout(toastTimer);
  $("#toast").textContent = message;
  toastTimer = setTimeout(() => { $("#toast").textContent = ""; }, 2700);
}
const button = (action, content, cls="", arg="", title="") =>
  `<button type="button" class="${cls}" data-action="${action}" data-arg="${esc(arg)}"${title?` aria-label="${esc(title)}"`:""}>${content}</button>`;
const addBtn = (type, text="추가") => button("add",icon("plus",18)+text,"primary",type,labels[type]+" 추가");
const empty = (title, hint="") => `<div class="empty">${icon("star",26)}<strong>${title}</strong>${hint?`<p>${hint}</p>`:""}</div>`;
const pageHead = (title, action="") => `<div class="page-head"><h1 tabindex="-1">${title}</h1>${action}</div>`;
const bar = value => `<span class="track" aria-hidden="true"><span data-width="${value}"></span></span>`;
const segment = (key, options, active, label, cls="") => `<div class="segments ${cls}" role="group" aria-label="${label}">${options.map(op =>
  `<button type="button" data-action="${key}" data-arg="${op}" aria-pressed="${op===active}">${key==="owner"?ownerText(op):op}</button>`).join("")}</div>`;
function categoryBadge(category) {
  const i = P.categories.indexOf(category);
  return `<span class="badge color${i}">${icon(["book","leaf","plane","camera","coin","heart","home","star"][i])}</span>`;
}
function goalBody(x, compact) {
  return `${categoryBadge(x.category)}<span class="grow"><span class="line"><strong>${esc(x.title)}</strong>
    <span class="owner">${ownerText(x.owner)}</span></span>
    ${compact?"":`<span class="sub">${x.category}${x.note?" · "+esc(x.note):""}</span>`}
    <span class="meter">${bar(x.value)}<b>${x.value}%</b></span></span>`;
}
function upcomingRow(x) {
  const left = P.diff(x.date,ref());
  const badge = left < 0 ? "" : `<span class="dday">${left?"D-"+left:"D-DAY"}</span>`;
  return button("edit",`<span class="date-tile">${number(x.date)}월<b>${number(x.date,8)}</b></span>
    <span class="grow"><strong>${esc(x.title)}</strong><span class="sub">${x.date.slice(0,4)}년 ${dayName(x.date)} · ${hour(x.time)}</span></span>${badge}`,
    "row event","upcoming:"+x.id);
}
function section(tab,title,body) {
  return `<section class="panel overview"><div class="between"><h2>${title}</h2><a class="more" href="#${tab}" aria-label="${title} 전체 보기">전체 보기${icon("right",15)}</a></div>${body}</section>`;
}
function refreshYearProgress() {
  if (!unlocked || document.hidden || route() !== "home") return;
  const year = main.querySelector(".year");
  if (!year) return;
  const percent = P.progress();
  if (year.getAttribute("aria-valuenow") === percent) return;
  year.querySelector("b").textContent = percent + "%";
  year.setAttribute("aria-valuenow", percent);
  year.querySelector("[data-width]").style.width = percent + "%";
}
function home() {
  const t = P.totals(data), d = ref(), percent = P.progress();
  const goals = P.filter(data.goals).sort((a,b)=>Number(P.completed(a))-Number(P.completed(b))).slice(0,3);
  const upcoming = P.upcoming(data,d);
  const past = P.ordered((data.upcoming ?? []).filter(x=>x.date<d)).reverse();
  const stat = (symbol,label,value,tint) => `<span class="stat-icon ${tint}">${icon(symbol,24)}</span><span><span class="stat-label">${label}</span><b>${value}</b></span>${icon("right",17)}`;
  const cover = P.coverOK(data.coverPhoto);
  return `<section class="hero${cover?" custom-cover":""}">
    ${cover?`<img class="cover" src="${esc(data.coverPhoto)}" alt="공유 홈 사진">`:'<div class="scene"></div>'}
    ${button("cover",icon("camera",cover?20:17)+(cover?"":"사진 선택"),"cover-edit","","공유 홈 사진 "+(cover?"변경":"선택"))}
    <div class="hero-content">
      ${button("settings",icon("calendar",16)+human(d),"hero-date","","기준일 "+d+" 설정")}
      <h1 tabindex="-1" aria-label="우리의 2027년">우리의 <em>2027</em>년<svg viewBox="0 0 45 41" aria-hidden="true"><path d="M7 34C6 29-4 12 4 8S17 18 17 18C18 6 34-3 35 10S17 32 7 34Z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></h1>
      <div class="year" role="progressbar" aria-label="한 해의 진행률" aria-valuenow="${percent}"><div class="between"><span>한 해의 진행률</span><b>${percent}%</b></div>${bar(percent)}</div>
    </div>
  </section>
  <div class="stats">
    ${button("anniversary",stat("heart","함께한 날",data.anniversary?P.anniversary(data.anniversary,d):`<span class="unset">기념일 설정 ${icon("plus",16)}</span>`,"rose"),"stat panel")}
    <a class="stat panel" href="#goals">${stat("goals","목표 달성",t.goalsDone+`<small> / ${t.goals}</small>`,"sage")}</a>
    <a class="stat panel" href="#bucket">${stat("bucket","버킷리스트",t.bucketDone+`<small> / ${t.bucket}</small>`,"sand")}</a>
  </div>
  <a class="panel log-link" href="#logs">${icon("book",21)}독서 기록 <span>·</span> ${icon("camera",21)}운동 인증 ${icon("right",18)}</a>
  <div class="columns">
    ${section("goals","목표 현황",goals.map(x=>button("edit",goalBody(x,true),"row","goals:"+x.id)).join("") || empty("아직 목표가 없어요.",addBtn("goals","목표 추가")))}
    <section class="panel overview upcoming">
      <div class="between"><h2>다가오는 일정</h2>${addBtn("upcoming")}</div>
      ${upcoming.map(upcomingRow).join("") || '<p class="quiet">예정된 일정이 없어요.</p>'}
      ${past.length?`<details><summary>지난 일정 (${past.length})</summary>${past.map(upcomingRow).join("")}</details>`:""}
    </section>
  </div>`;
}

function listRow(type,x) {
  const done = P.completed(x), key = type+":"+x.id;
  const body = type==="goals" ? goalBody(x,false) :
    `${categoryBadge(x.category)}<span class="grow"><strong>${esc(x.title)}</strong><span class="sub">${x.category}${x.note?" · "+esc(x.note):""}</span></span>`;
  return `<div class="item-row${done?" finished":""}">
    ${x.archived ? "" : `<button type="button" data-action="toggle" data-arg="${key}" class="tick" aria-label="${esc(x.title)} 완료" aria-pressed="${done}"><span>${done?icon("check",16):""}</span></button>`}
    ${button("edit",body,"row",key)}
    ${x.archived ? button("archive",icon("undo",16)+"복원","light",key, x.title+" 복원"):button("edit",icon("edit",18),"icon-btn",key,x.title+" 수정")}
  </div>`;
}
const options = (items,selected,owner=false) => items.map(v=>
  `<option value="${esc(v)}"${owner?' data-owner="'+esc(v)+'"':""}${v===selected?" selected":""}>${esc(owner?ownerLabel(v):v)}</option>`).join("");
function collection(type) {
  const f = ui[type], goal = type==="goals";
  const items = P.filter(data[type],f.state,f.owner,f.category);
  const all = P.filter(data[type],"전체",f.owner,f.category);
  const count = all.filter(P.completed).length;
  return pageHead(tabs[type],addBtn(type)) +
    (goal ? segment("owner",["전체",...P.owners],f.owner,"목표 주인","owners") : "") +
    `<div class="toolbar">${segment("state",["전체","진행 중","완료","보관함"],f.state,"상태","pills")}
      <select id="categoryFilter" aria-label="카테고리 필터"><option value="전체">모든 분야</option>${options(P.categories,f.category)}</select>
    </div>
    <section class="panel collection">
      <div class="between summary"><h2>${f.state==="보관함"?"보관한 "+tabs[type]:tabs[type]+" 목록"} <small>${items.length}</small></h2>
        ${f.state==="보관함"?"":`<span>${all.length}개 중 ${count}개 완료</span>`}</div>
      ${items.map(x=>listRow(type,x)).join("") || empty("표시할 항목이 없어요.",f.state==="보관함"?"보관한 항목은 여기에서 복원할 수 있어요.":"필터를 바꾸거나 새 항목을 추가해 보세요.")}
    </section>`;
}
function monthNav(key,month) {
  const year = Number(month.slice(0,4));
  const years = Array.from({length:201},(_,i)=>1900+i).map(y=>
    `<option value="${y}"${year===y?" selected":""}>${y}년</option>`).join("");
  const monthLabel = key==="month" ?
    `<select id="monthNumber" aria-label="캘린더 월">${Array.from({length:12},(_,i)=>
      `<option value="${P.pad(i+1)}"${number(month)===i+1?" selected":""}>${i+1}월</option>`).join("")}</select>` :
    number(month)+"월";
  return `<div class="month-nav">
    <button class="icon-btn" data-action="${key}" data-arg="-1" aria-label="이전 달" ${month===P.minDate.slice(0,7)?"disabled":""}>${icon("left")}</button>
    <h2 aria-live="polite"><select id="${key}Year" aria-label="${key==="month"?"캘린더":key==="logMonth"?"기록":"회고"} 연도">${years}</select> ${monthLabel}</h2>
    <button class="icon-btn" data-action="${key}" data-arg="1" aria-label="다음 달" ${month===P.maxDate.slice(0,7)?"disabled":""}>${icon("right")}</button>
  </div>`;
}
const dutyName = code => code==="OFF" ? "휴무" : P.shiftLabels[code];
function shiftBadge(code,detail=false) {
  if (!code) return `<span class="duty unset-duty">${detail?"미설정":"–"}</span>`;
  return `<span class="duty duty-${code}">${detail?dutyName(code):P.shiftLabels[code]}</span>`;
}
function shiftSettings() {
  if (!data.shifts) return '<p class="shift-guide">등록된 교대 근무표가 없어요.</p>';
  return `<div class="between shift-tools">
    <span>${ui.showShifts?"위 2조 · 아래 3조":"교대 근무표"}</span>
    <button type="button" class="light" data-action="showShifts" data-arg="" aria-label="근무 표시" aria-pressed="${ui.showShifts}">${ui.showShifts?"근무 숨기기":"근무 보기"}</button>
  </div>`;
}
function duties(date) {
  const codes = P.groups.map(k=>P.shiftOn(data.shifts[k],date));
  const off = codes.every(v=>v==="OFF" || v==="LEAVE");
  const label = codes.map((v,i)=>P.groups[i]+" "+(P.shiftLabels[v]||"미설정")).join(", ");
  return {codes,off,label:label+(off?", 함께 휴무":"")};
}
function shiftDetail(date) {
  const {codes,off} = duties(date);
  return `<div class="shift-detail" aria-live="polite">
    ${off?'<strong class="both-off">함께 휴무</strong>':""}
    ${P.groups.map((key,i)=>{
      const g = data.shifts[key], exception = g?.overrides[date];
      const editable = g && (exception==="LEAVE" || (!exception && codes[i] && codes[i]!=="OFF"));
      const label = exception==="LEAVE" ? "연차 취소" : "연차 등록";
      return `<div class="between"><strong>${key}</strong>${shiftBadge(codes[i],true)}
        ${editable?button("override",label,"light",key,key+" "+human(date)+" "+label):
          `<span class="hint">${!g?"미설정":exception?"기존 변경 유지":"휴무일"}</span>`}</div>`;
    }).join("")}
  </div>`;
}
const eventColor = x => "tone-"+(Number(x.id.slice(1))%4);
function agendaRow(x) {
  const start = x.date.replaceAll("-",".");
  let span = start;
  if (x.endDate && x.endDate!==x.date) {
    const sameCentury = x.date.slice(0,2)===x.endDate.slice(0,2);
    span += " ~ "+x.endDate.slice(sameCentury ? 2 : 0).replaceAll("-",".");
  }
  return button("edit",`<span class="agenda-time">${x.time?hour(x.time):"종일"}</span>
    <span class="grow"><strong>${esc(x.title)}</strong><span class="agenda-date">${span}</span>${x.note?`<span class="sub">${esc(x.note)}</span>`:""}</span>`,
    "row agenda-row "+eventColor(x),"events:"+x.id);
}
function calendar() {
  const {month,day} = ui, today = ref();
  const visible = ui.showShifts && !!data.shifts;
  // Check only visible days, even for ranges spanning many years.
  let subset = [];
  // Include complete Sunday–Saturday weeks, with inert slots outside the supported years.
  const first = P.dateKey(month,1), offset = weekday(first);
  const cursor = new Date(first+"T00:00:00Z");
  cursor.setUTCDate(1-offset);
  let days = "";
  do {
    const d = cursor.toISOString().slice(0,10);
    cursor.setUTCDate(cursor.getUTCDate()+1);
    if (!P.validDate(d)) { days += "<span></span>"; continue; }
    const events = P.eventsOn(data.events,d);
    if (d===day) subset = events;
    const shifts = visible ? duties(d) : null;
    const badges = shifts ? shifts.codes.map((v,i)=>`<span class="shift-line shift-group-${i+2}">${shiftBadge(v)}</span>`).join("") : "";
    const dots = events.slice(0,3).map(x=>`<i class="${eventColor(x)}"></i>`).join("");
    days += `<button class="day${d===today?" today":""}${d.startsWith(month)?"":" adjacent"}" data-action="day" data-arg="${d}" aria-pressed="${day===d}"
      aria-label="${human(d)}${d===today?", 오늘":""}, 일정 ${events.length}개${shifts?", "+shifts.label:""}">
      <span class="date-number">${number(d,8)}</span><span class="dots">${dots}</span>${badges}</button>`;
  } while (cursor.getUTCDay()!==0 || cursor.toISOString().startsWith(month));
  return pageHead("캘린더",`<div class="tools">${button("today","오늘","light")}${addBtn("events","일정 추가")}</div>`) +
    `<div class="columns calendar">
    <section class="panel">${monthNav("month",month)}
      ${shiftSettings()}
      <div class="grid-days${visible?" with-shifts":""}">${[..."일월화수목금토"].map(d=>`<b>${d}</b>`).join("")}${days}</div>
    </section>
    <section class="panel overview agenda"><div class="between"><h2 aria-live="polite">${human(day)} <small>${subset.length}</small></h2></div>
      ${subset.map(agendaRow).join("") || '<p class="quiet">등록된 일정이 없어요.</p>'}
      ${visible?shiftDetail(day):""}
    </section></div>`;
}
function journal() {
  const items = [...data.memories].sort((a,b)=>b.date.localeCompare(a.date));
  return `<div class="journal">${items.map(x=>`<article class="panel">
    <div class="between"><h2>${human(x.date)}</h2>${button("edit",icon("edit",18),"icon-btn","memories:"+x.id,human(x.date)+" 추억 수정")}</div>
    ${x.photo?`<img src="${x.photo}" alt="${human(x.date)}의 사진" loading="lazy">`:""}<p class="prose">${esc(x.text)}</p>
  </article>`).join("") || empty("첫 추억을 남겨 보세요.","오래 기억하고 싶은 하루를 적어 두세요.")}</div>`;
}
function reflection() {
  const m = ui.reflectionMonth, entry = data.reflections[P.reflectionKey(m)];
  return `<section class="panel reflection">${monthNav("reflectionMonth",m)}
    ${entry ? Object.keys(promptNames).map(k=>`<h3>${promptNames[k]}</h3><p class="prose">${esc(entry[k])||"아직 적지 않았어요."}</p>`).join("") :
      empty(number(m)+"월의 이야기를 돌아볼까요?","기억에 남는 순간과 고마웠던 일을 적어 보세요.")}
    ${button("reflection",icon("edit",17)+(entry?"회고 수정":"회고 쓰기"),"primary")}</section>`;
}
function recap() {
  const t = P.totals(data);
  const memories = data.memories.filter(x=>x.date.startsWith("2027-"));
  const months = Object.keys(data.reflections).filter(key=>!key.includes("-")).length;
  const counters = [["달성한 목표",t.goalsDone+"개"],["이룬 버킷리스트",t.bucketDone+"개"],["남긴 추억",memories.length+"편"],["월간 회고",months+"편"]];
  const wins = [...P.filter(data.goals,"완료"), ...P.filter(data.bucket,"완료")];
  const timeline = Array.from({length:12},(_,i)=>{
    const m = i+1, r = data.reflections[m];
    const entries = P.inMonth(memories,"2027-"+P.pad(m)).sort((a,b)=>a.date.localeCompare(b.date));
    if (!r && !entries.length) return "";
    return `<details><summary>${m}월 · 추억 ${entries.length}편${r?" · 월간 회고":""}</summary>
      ${entries.map(x=>`<p class="prose"><b>${number(x.date,8)}일</b>　${esc(x.text)}</p>`).join("")}
      ${r?Object.keys(promptNames).filter(k=>r[k]).map(k=>`<h3>${promptNames[k]}</h3><p class="prose">${esc(r[k])}</p>`).join(""):""}</details>`;
  }).join("");
  return `<section class="recap panel"><h2>우리의 2027년</h2>
    <div class="counts">${counters.map(([label,val])=>`<div>${label}<b>${val}</b></div>`).join("")}</div>
    <h2>우리가 해낸 일</h2>${wins.length?`<ul>${wins.map(x=>`<li>${icon("check",18)}${esc(x.title)}</li>`).join("")}</ul>`:empty("완료한 목표와 버킷리스트가 여기에 모여요.")}
    <h2>한 달씩 돌아보기</h2>${timeline||empty("추억이나 월간 회고를 남겨 보세요.")}</section>`;
}
function memories() {
  return pageHead("추억",ui.journal==="기록"?addBtn("memories","기록 추가"):"")+
    segment("journal",["기록","월간 회고","2027 결산"],ui.journal,"추억 보기","owners")+
    (ui.journal==="기록"?journal():ui.journal==="월간 회고"?reflection():recap());
}

function render(focusPage=false) {
  if (!unlocked) return;
  renderedDay = P.today();
  const page = route(), active = document.activeElement;
  const current = active?.dataset?.action;
  const focusArg = active?.dataset?.arg;
  document.title = "2027 Plan";
  $("#tabs").innerHTML = Object.entries(tabs).map(([k,v])=>`<a href="#${k}" ${k===page?'aria-current="page"':""}>${icon(k,23)}${v}</a>`).join("");
  main.className = "wrap "+(page==="home"?"dashboard":"inner");
  if (page!=="logs") logPage=undefined;
  main.innerHTML = page==="logs"?logView():page==="home"?home():page==="calendar"?calendar():page==="memories"?memories():collection(page);
  main.querySelectorAll("[data-width]").forEach(el=>el.style.width=Number(el.dataset.width)+"%");
  if (focusPage) {
    window.scrollTo(0,0);
    $("main h1").focus({preventScroll:true});
  } else if (current && !active.isConnected) {
    const match = [...main.querySelectorAll("[data-action]")].find(b=>b.dataset.action===current && b.dataset.arg===focusArg && !b.disabled);
    (match || main).focus({preventScroll:true});
  }
}

const dateAttrs = `type="date" min="${P.minDate}" max="${P.maxDate}"`;
function selectMonth(month) {
  ui.month = month;
  ui.day = month===base().slice(0,7) ? base() : P.dateKey(month,1);
}
const field = (label,name,val,attrs="") => `<label>${label}<input name="${name}" value="${esc(val)}" ${attrs}></label>`;
const area = (label,name,val,attrs="") => `<label>${label}<textarea name="${name}" rows="${name==="text"?5:3}" maxlength="1200" ${attrs}>${esc(val)}</textarea></label>`;
const select = (label,name,items,value) => `<label>${label}<select name="${name}">${options(items,value,name==="owner")}</select></label>`;
let editing = null, confirmation = null, photoToken = 0;
function openForm(title,body,extra="",submit="저장") {
  confirmation = null;
  dialog.innerHTML = `<form id="entry" autocomplete="off">
    <div class="between dialog-head"><h2 id="dialogTitle">${title}</h2>${button("cancel",icon("close"),"icon-btn","","닫기")}</div>
    <div class="fields">${body}</div>
    <p role="alert" class="error"></p>
    <div class="form-actions">${extra}${button("cancel","취소","secondary")}<button class="primary" type="submit">${submit}</button></div>
    </form>`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  (dialog.querySelector("input:not([disabled]), textarea, select") || dialog.querySelector("button")).focus({preventScroll:true});
}
function showError(message) {
  const error = dialog.querySelector(confirmation ? "#confirm .error" : ".error");
  error.textContent = message;
  error.scrollIntoView({block:"nearest"});
}
function edit(type,id) {
  const x = id ? data[type].find(item=>item.id===id) : {};
  if (!x) return;
  editing = {type,id,photo:x.photo||""};
  let body = "", extra = "";
  if (type!=="memories") body += field("제목","title",x.title,'required maxlength="70" placeholder="제목을 적어 주세요"');
  if (type==="goals" || type==="bucket") {
    const f = ui[type];
    body += '<div class="pair">'+(type==="goals"?select("누구의 목표인가요?","owner",P.owners,x.owner||f.owner):"")+
      select("카테고리","category",P.categories,x.category||f.category)+'</div>';
    if (type==="goals") {
      body += `<div><label for="goalValue">진행률 <span id="progress">${x.value||0}%</span></label>
        <input id="goalValue" name="value" type="range" min="0" max="100" value="${x.value||0}" aria-valuetext="${x.value||0}%"></div>`;
    } else body += `<label class="inline"><input name="done" type="checkbox" ${x.done?"checked":""}> 완료했어요</label>`;
    if (id) extra = button("archive",icon(x.archived?"undo":"archive",17)+(x.archived?"복원":"보관"),"action-link",type+":"+id);
  } else {
    const date = x.date || (type==="events" && route()==="calendar" ?
      ui.day : base());
    if (type==="events") {
      body += '<div class="pair">'+field("시작일","date",date,dateAttrs+" required")+
        field("종료일 (선택)","endDate",x.endDate,`type="date" min="${date}" max="${P.maxDate}" aria-describedby="rangeHint"`)+
        '</div><p id="rangeHint" class="hint">종료일까지 포함해요. 비워 두면 하루 일정이에요.</p>'+
        field("시간 (선택)","time",x.time,'type="time"');
    } else body += '<div class="pair">'+field("날짜","date",date,dateAttrs+" required")+
      (type==="upcoming"?field("시간 (선택)","time",x.time,'type="time"'):"")+'</div>';
    if (id) extra = button("delete",icon("trash",17)+"삭제","action-link");
  }
  if (type==="memories") {
    body += area("이날의 이야기","text",x.text,'required placeholder="어떤 순간을 기억하고 싶나요?"')+
    `<label>사진 한 장 (선택)<input type="file" id="photoFile" accept="image/jpeg,image/png,image/webp"></label>
    <p class="hint">최대 10MB의 JPG, PNG, WebP 파일을 줄여 기록과 함께 저장해요. 두 사람 모두 볼 수 있어요.</p>
    <div id="preview">${photoView()}</div>`;
  } else body += area("메모 (선택)","note",x.note);
  openForm(labels[type]+(id?" 수정":" 추가"),body,extra);
}
function editReflection() {
  const month = P.reflectionKey(ui.reflectionMonth), x = data.reflections[month];
  editing = {type:"reflection", month};
  openForm(ui.reflectionMonth.slice(0,4)+"년 "+number(ui.reflectionMonth)+"월 회고",Object.keys(promptNames).map(k=>area(promptNames[k],k,x?.[k])).join(""),
    x?button("delete",icon("trash",17)+"삭제","action-link"):"");
}
function settings(type) {
  editing = {type};
  if (type==="settings") {
    openForm("설정",`<p class="sharing-info">공유 PIN으로 로그인 중이에요.<br>목표의 ${ownerText("나")}·${ownerText("파트너")} 구분은 작성자가 직접 선택하며 모든 기록은 함께 보고 수정해요.</p>
      <p class="hint">이 기기의 실제 오늘(${P.today()})을 기준으로 계산해요. 새로고침하면 다시 로그인해야 해요.</p>
      ${field("함께하기 시작한 날 (선택)","anniversary",data.anniversary,dateAttrs)}`,
      button("logout","로그아웃","action-link"));
  } else {
    openForm("기념일 설정",field("함께하기 시작한 날","anniversary",data.anniversary,dateAttrs+" required")+
      `<p class="hint">첫날을 D+1로 계산해요. 기준일(${ref()})보다 뒤인 날은 남은 일수로 표시해요.</p>`,
      data.anniversary?button("clear",icon("trash",17)+"삭제","action-link"):"");
  }
}
function leaveAction(group,date) {
  if (!P.groups.includes(group) || !P.validDate(date)) return null;
  const g = data.shifts?.[group];
  if (!g) return null;
  const current = g.overrides[date];
  const regular = P.shiftOn({...g,overrides:{}},date);
  if (current==="LEAVE") return {g,regular,code:""};
  if (current || !regular || regular==="OFF") return null;
  return {g,regular,code:"LEAVE"};
}
function editOverride(group) {
  const date = ui.day, action = leaveAction(group,date);
  if (!action) return;
  const {regular,code} = action, adding = code==="LEAVE";
  const label = adding?"연차 등록":"연차 취소";
  editing = {type:"override",group,date,code};
  openForm(group+" · "+human(date),
    `<div class="between"><strong>기존 근무</strong>${shiftBadge(adding?regular:"LEAVE",true)}</div>
      <div class="between"><strong>변경 후</strong>${shiftBadge(adding?"LEAVE":regular,true)}</div>
      <p class="hint">이날의 연차만 변경되며 기본 교대 근무 순서는 유지돼요.</p>
      <input type="hidden" name="code" value="${code}">`,"",label);
}
function editCover() {
  editing = {type:"coverPhoto",photo:data.coverPhoto || ""};
  openForm("공유 홈 사진",`
    <label>사진 보관함에서 선택<input type="file" id="coverFile" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif,.heic,.heif"></label>
    <p class="hint">10MB 이하의 사진을 줄여 저장해요. 두 사람의 홈에 함께 표시되며 사진 비율을 유지해 전체를 보여줘요.</p>
    <div id="preview" role="status">${photoView()}</div>`);
}
const logKinds = {reading:"독서 기록",workout:"운동 인증"};
const genericPeople = ["사람 1","사람 2"];
let people=genericPeople, peopleRequest;
// Log authors stay in RPC order. Only goal display reverses the two aliases.
function ownerLabel(owner) {
  if (people===genericPeople) return owner;
  return owner==="나" ? people[1] : owner==="파트너" ? people[0] : owner;
}
function ownerText(owner) {
  return `<bdi data-owner="${esc(owner)}">${esc(ownerLabel(owner))}</bdi>`;
}
function setPeople(labels) {
  people=labels;
  // A draft may survive concealment. Keep its selection, clear its private text.
  for (const root of [main,dialog,issue]) {
    root.querySelectorAll("[data-owner]").forEach(el=>el.textContent=ownerLabel(el.dataset.owner));
  }
  const options=dialog.querySelector('select[name="person"]')?.options;
  if (options) people.forEach((label,i)=>options[i].textContent=label);
}
async function loadPeople(client) {
  const request=peopleRequest={};
  try {
    const labels=await client.logPeople();
    if (request!==peopleRequest || api!==client || !unlocked || !labels) return;
    setPeople(labels);
    if (route()==="logs") render();
  } catch (error) {
    if (request===peopleRequest && api===client && unlocked && error.message==="denied") denied();
    // Older installations have no label RPC. Records still work by number.
  }
}
let logKind="reading", logPage;
function logView() {
  const period=ui.logMonth, kind=logKind, reading=kind==="reading";
  if (logPage?.period!==period || logPage.kind!==kind) {
    const page=logPage={period,kind};
    const client=api;
    client.logs(period,kind).then(async items=>{
      // Decode one at a time off-document after checking bounds and JPEG structure.
      if (!reading) for (const {entry} of items) {
        if (!unlocked || api!==client || logPage!==page) return;
        const image=new Image();
        image.src=entry.photo;
        await image.decode();
      }
      if (!unlocked || api!==client || logPage!==page) return;
      page.items=items;
      render();
    }).catch(error=>{
      if (api!==client || !unlocked) return;
      if (error.message==="denied") return denied();
      if (logPage!==page) return;
      page.error=true;
      render();
    });
  }
  const {items,error}=logPage;
  const counts=items ? people.map((name,i)=>{
    const count=items.filter(x=>x.entry.person===i+1).length;
    return `<span><bdi>${esc(name)}</bdi> · ${count}${reading?"권":"회"}</span>`;
  }).join("") : "";
  const body=error ? empty("기록을 불러오지 못했어요.","연결을 확인한 뒤 새로고침해 주세요.") :
    !items ? '<p role="status">기록을 불러오고 있어요…</p>' :
    items.map(({entry:x,id})=>`<article class="panel log-card">
      <div class="between"><span class="hint">${human(x.date)} · <bdi>${esc(people[x.person-1])}</bdi></span>
      ${button("logEdit",icon("edit",16)+"수정","light",id)}</div>
      <h2>${esc(reading?x.title:x.exercise||"운동 인증")}</h2>
      ${reading ? (x.author?`<p class="hint">${esc(x.author)}</p>`:"") :
        button("logPhoto",`<img loading="lazy" src="${esc(x.photo)}" alt="운동 인증 사진">사진 크게 보기`,"log-photo",id)}
      <p>${esc(x.comment)}</p></article>`).join("") || empty("이달의 "+logKinds[kind]+"이 없어요.","첫 기록을 남겨 보세요.");
  return pageHead("독서 · 운동",button("logNew",icon("plus",17)+(reading?"완독 기록":"운동 인증"),"primary"))+
    segment("logKind",Object.values(logKinds),logKinds[kind],"기록 종류","owners")+
    monthNav("logMonth",period)+
    `<div class="between summary"><div class="log-counts">${counts}</div>
      ${button("logReload","새로고침","light")}</div>`+body;
}
function logForm(id) {
  const row=logPage?.items?.find(item=>item.id===id);
  if (id && !row) return;
  const x=row?.entry || {}, reading=logKind==="reading";
  editing={type:"log",kind:logKind,id:id||crypto.randomUUID(),revision:row?.revision||0,photo:x.photo||""};
  const date=x.date || (base().startsWith(ui.logMonth)?base():ui.logMonth+"-01");
  const body='<div class="pair">'+field(reading?"다 읽은 날":"운동한 날","date",date,dateAttrs+" required")+
    `<label>기록한 사람<select name="person">${people.map((label,i)=>
      `<option value="${i+1}"${i+1===(x.person||1)?" selected":""}>${esc(label)}</option>`).join("")}</select></label></div>`+
    (reading ? field("책 제목","title",x.title,'required maxlength="120"')+
      field("저자 (선택)","author",x.author,'maxlength="80"')+
      area("나의 감상","comment",x.comment,'required placeholder="기억에 남은 문장과 그 이유를 적어 보세요."') :
      `<label>인증 사진 한 장 (필수)<input type="file" id="workoutFile" accept="image/*"></label>
      <p class="hint">10MB 이하 사진을 선택하세요. 위치 정보 등을 지우고 줄여서 함께 봐요.</p>
      <div id="preview">${photoView()}</div>`+
      field("운동 종류 (선택)","exercise",x.exercise,'maxlength="80"')+
      area("한마디 (선택)","comment",x.comment));
  openForm(logKinds[logKind]+(id?" 수정":" 추가"),body,id?button("delete",icon("trash",17)+"삭제","action-link"):"");
}
async function saveLog(values) {
  const draft=editing, client=api;
  if (draft.saving) return;
  let entry=null;
  if (values) {
    const get=k=>values.get(k).trim();
    entry={kind:draft.kind,date:get("date"),person:Number(get("person")),comment:get("comment")};
    if (draft.kind==="reading") {
      if (!get("title") || !entry.comment) return showError("책 제목과 나의 감상을 적어 주세요.");
      Object.assign(entry,{title:get("title"),author:get("author")});
    } else {
      if (!draft.photo) return showError("인증 사진을 선택해 주세요.");
      Object.assign(entry,{exercise:get("exercise"),photo:draft.photo});
    }
    if (!Shared.validLog(entry)) return showError("날짜와 입력 내용을 확인해 주세요.");
    if (draft.revision && !window.confirm("수정한 내용을 저장할까요?")) return;
  }
  const attempt=draft.saving={};
  dialog.inert=true;
  dialog.querySelector(confirmation?"#confirm .error":".error").textContent="저장 중…";
  const active=()=>unlocked && client===api && editing===draft && draft.saving===attempt;
  try {
    await client.changeLog(draft.id,draft.revision,entry);
    if (!active()) return;
  } catch (error) {
    if (!active()) return;
    if (error.message==="denied") return denied();
    if (error.message!=="invalid") draft.refresh=true;
    showError(error.message==="conflict" ?
      "다른 변경이 있어요. 입력한 내용을 복사한 뒤 창을 닫고 최신 기록을 확인해 주세요." :
      error.message==="invalid" ? "입력 내용이나 월별 한도(100건, 8MB)를 확인해 주세요." :
      "저장 여부를 확인할 수 없어요. 연결 후 그대로 다시 시도해 주세요.");
    return;
  } finally {
    if (active()) { draft.saving=null; dialog.inert=false; }
  }
  if (entry) ui.logMonth=entry.date.slice(0,7);
  draft.refresh=false;
  logPage=undefined;
  finish(entry?"기록을 저장했어요.":"삭제했어요.");
}

function photoView() {
  if (editing.type==="log") return editing.photo ? `<img src="${esc(editing.photo)}" alt="운동 사진 미리보기">` : "";
  if (editing.type==="coverPhoto") {
    return P.coverOK(editing.photo) ?
      `<img src="${esc(editing.photo)}" alt="홈 사진 미리보기">${button("resetCover","기본 그림으로 변경","light")}` :
      '<img src="assets/evening.svg" alt="기본 그림 미리보기"><p class="hint">저장하면 기본 그림이 표시돼요.</p>';
  }
  return editing.photo ? `<img src="${editing.photo}" alt="첨부 사진 미리보기">${button("unphoto","사진 빼기","light")}` : "";
}
async function choosePhoto(file) {
  if (!file) return;
  const token = ++photoToken;
  const cover = editing.type==="coverPhoto";
  const workout = editing.type==="log";
  const validImage = workout ? Boolean : cover ? P.coverOK : P.photoOK;
  const submit = dialog.querySelector("[type=submit]");
  dialog.querySelectorAll(".action-link").forEach(b=>b.disabled=true);
  submit.disabled = true;
  dialog.querySelector(".error").textContent = "";
  dialog.querySelector("#preview").textContent = "사진을 줄이고 있어요…";
  let url;
  try {
    const standard = ["image/jpeg","image/png","image/webp"].includes(file.type);
    const mobile = ["image/heic","image/heif","image/avif"].includes(file.type) ||
      (!file.type && /\.(heic|heif|avif|jpe?g|png|webp)$/i.test(file.name));
    if ((!standard && !((cover || workout) && mobile)) || file.size>10*1024*1024) throw Error();
    const image = new Image();
    url = URL.createObjectURL(file);
    image.src = url;
    await image.decode();
    if (token !== photoToken) return;
    if (!image.naturalWidth || !image.naturalHeight) throw Error();
    const canvas = document.createElement("canvas");
    const ratio = Math.min(1,1024/Math.max(image.naturalWidth,image.naturalHeight));
    canvas.width = Math.max(1,Math.round(image.naturalWidth*ratio));
    canvas.height = Math.max(1,Math.round(image.naturalHeight*ratio));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle="#fff";
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    let result;
    for (const quality of [.82,.67,.5,.35]) {
      result = canvas.toDataURL("image/jpeg",quality);
      if (workout) result=Shared.workoutJPEG(result,true);
      if (result && validImage(result)) break;
    }
    if (!result || !validImage(result)) throw Error();
    editing.photo = result;
  } catch {
    if (token === photoToken) showError(cover || workout ?
      "사진을 열거나 줄일 수 없어요. HEIC 등은 기기에 따라 지원되지 않아요. 10MB 이하의 더 작은 JPG 또는 PNG를 선택해 주세요." :
      "이 사진은 첨부할 수 없어요. 더 작은 JPG, PNG, WebP 파일을 선택해 주세요.");
  } finally {
    if (url) URL.revokeObjectURL(url);
    if (token === photoToken) {
      dialog.querySelector("#preview").innerHTML = photoView();
      dialog.querySelector(cover?"#coverFile":workout?"#workoutFile":"#photoFile").value = "";
      submit.disabled = false;
      dialog.querySelectorAll(".action-link").forEach(b=>b.disabled=false);
    }
  }
}
function close() {
  dialog.inert=false;
  ++photoToken;
  dialog.close();
  dialog.setAttribute("aria-labelledby","dialogTitle");
  dialog.innerHTML = "";
  const refresh=editing?.refresh && unlocked && route()==="logs";
  editing = confirmation = null;
  if (refresh) { logPage=undefined; render(); }
}
function finish(message) {
  if (dialog.open) close();
  render();
  toast(message);
}
function ask(action) {
  confirmation = action;
  const caption =
    editing.type==="log" ? logKinds[editing.kind]+"을 삭제할까요?" :
    action==="unphoto" ? "이 기록에서 사진을 뺄까요?" :
    (action==="clear"?"기념일을":editing.type==="reflection"?"월간 회고를":labels[editing.type]+"을")+" 삭제할까요?";
  $("#entry").hidden = true;
  dialog.insertAdjacentHTML("beforeend",`<div id="confirm"><h2 id="confirmTitle">${caption}</h2><p>${action==="unphoto"?"저장하면 사진이 삭제돼요.":"이 작업은 되돌릴 수 없어요."}</p>
    <p role="alert" class="error"></p><div class="form-actions">${button("back","취소","secondary")}${button("confirm","삭제","primary")}</div></div>`);
  dialog.setAttribute("aria-labelledby","confirmTitle");
  $("#confirm button").focus();
}
function back() {
  $("#confirm").remove();
  dialog.setAttribute("aria-labelledby","dialogTitle");
  $("#entry").hidden = false;
  dialog.querySelector(`[data-action="${confirmation}"]`).focus();
  confirmation = null;
}
function resetViews() {
  logKind="reading";
  ui.logMonth = ui.month = ui.reflectionMonth = base().slice(0,7);
  ui.day = base();
  ui.showShifts = true;
  ui.journal = "기록";
  for (const t of ["goals","bucket"]) ui[t] = {owner:"전체",state:"전체",category:"전체"};
}
function confirmAction() {
  if (editing.type==="log") return saveLog(null);
  const {type,id,month} = editing;
  if (confirmation==="unphoto") {
    back();
    editing.photo="";
    $("#preview").innerHTML="";
    $("#photoFile").focus();
    return;
  }
  const next = confirmation==="clear" ? {...data,anniversary:""} :
    type==="reflection" ? P.reflect(data,month,null) : P.remove(data,type,id);
  commit(next,"삭제했어요.");
}
function submitEntry(values) {
  if (editing.type==="log") return saveLog(values);
  const {type,id,month} = editing;
  const val = k => (values.get(k)||"").trim();
  if (type==="coverPhoto") {
    if (editing.photo===(data.coverPhoto || "")) return close();
    const next = {...data};
    if (editing.photo) next.coverPhoto = editing.photo;
    else delete next.coverPhoto;
    commit(next);
  } else if (type==="override") {
    const {group,date,code} = editing, action = leaveAction(group,date);
    if (!action || action.code!==code || values.get("code")!==code)
      return showError("연차 등록 또는 취소만 가능해요.");
    const overrides = {...action.g.overrides};
    if (code==="") delete overrides[date];
    else overrides[date] = "LEAVE";
    commit(P.withGroup(data,group,{...action.g,overrides}),code==="LEAVE"?"연차를 등록했어요.":"연차를 취소했어요.");
  } else if (type==="settings" || type==="anniversary") {
    commit({...data,anniversary:val("anniversary")});
  } else if (type==="reflection") {
    const entry = Object.fromEntries(Object.keys(promptNames).map(k=>[k,val(k)]));
    if (!Object.values(entry).some(Boolean)) return showError("한 가지 이상 적어 주세요.");
    commit(P.reflect(data,month,entry));
  } else {
    const item = type==="memories" ? {id,text:val("text"),date:val("date"),photo:editing.photo} :
      {id,title:val("title"),note:val("note")};
    if (!(item.text || item.title)) return showError("공백 외의 내용도 적어 주세요.");
    if (type==="events" || type==="upcoming") Object.assign(item,{date:val("date"),time:val("time")});
    if (type==="events") {
      const end = val("endDate");
      if (!P.validDate(item.date) || (end && !P.validDate(end))) return showError("1900년부터 2100년 사이의 날짜를 선택해 주세요.");
      if (end && end<item.date) return showError("종료일은 시작일과 같거나 이후여야 해요.");
      if (end && end!==item.date) item.endDate = end;
    }
    if (type==="goals" || type==="bucket") {
      const old = data[type].find(x=>x.id===id);
      Object.assign(item,{category:val("category"),archived:old?.archived||false});
      if (type==="bucket") item.done = values.has("done");
      else Object.assign(item,{owner:val("owner"),value:Number(val("value")),
        previous:old?.value===100 ? old.previous : old?.value});
      if (item.previous===undefined) delete item.previous;
    }
    commit(P.upsert(data,type,item),"저장했어요.",()=>{
      if (type==="events") {
        if (!id || !P.covers(item,ui.day)) ui.day = item.date;
        ui.month = ui.day.slice(0,7);
      }
      if (type==="goals" || type==="bucket") {
        const f = ui[type];
        if (f.owner!=="전체") f.owner = item.owner;
        if (f.category!=="전체") f.category = item.category;
        if (!item.archived && !P.filter([item],f.state).length) f.state = "전체";
      }
    });
  }
}

function action(key,arg) {
  const page = route();
  switch (key) {
    case "logKind": logKind=arg==="독서 기록"?"reading":"workout"; break;
    case "logReload": logPage=undefined; break;
    case "logNew": return logForm();
    case "logEdit": return logForm(arg);
    case "logPhoto": {
      const x=logPage?.items?.find(item=>item.id===arg)?.entry;
      if (!x?.photo) return;
      editing={type:"viewer"};
      dialog.innerHTML=`<div class="photo-view"><div class="between"><h2 id="dialogTitle">운동 인증</h2>${button("cancel","닫기","secondary")}</div><img src="${esc(x.photo)}" alt="운동 인증 사진 전체"></div>`;
      dialog.showModal();
      return;
    }
    case "logout": return logout();
    case "settings": case "anniversary": return settings(key);
    case "cover": return editCover();
    case "resetCover":
      editing.photo = "";
      dialog.querySelector(".error").textContent = "";
      $("#preview").innerHTML = photoView();
      $("#coverFile").focus();
      return;
    case "override": return editOverride(arg);
    case "showShifts": ui.showShifts = !ui.showShifts; break;
    case "add": return edit(arg);
    case "edit": return edit(...arg.split(":"));
    case "reflection": return editReflection();
    case "cancel": return close();
    case "delete": case "clear": return ask(key);
    case "confirm": return confirmAction();
    case "back": return back();
    case "unphoto": return ask(key);
    case "owner": case "state": ui[page][key]=arg; break;
    case "journal": ui.journal=arg; break;
    case "day": if (!P.validDate(arg)) return; ui.day=arg; ui.month=arg.slice(0,7); break;
    case "today": ui.month=base().slice(0,7); ui.day=base(); break;
    case "logMonth": case "month": case "reflectionMonth": {
      const next = new Date(P.dateKey(ui[key],1)+"T00:00:00Z");
      next.setUTCMonth(next.getUTCMonth()+Number(arg));
      const date = next.toISOString().slice(0,10);
      if (!P.validDate(date)) return;
      if (key==="month") selectMonth(date.slice(0,7));
      else ui[key] = date.slice(0,7);
      break;
    }
    case "archive": case "toggle": {
      const [type,id] = arg.split(":");
      const old = data[type].find(x=>x.id===id);
      const updated = key==="archive"?{...old,archived:!old.archived}:P.check(old);
      commit(P.upsert(data,type,updated),key==="archive" ? (updated.archived?"보관함으로 옮겼어요.":"복원했어요.") : (P.completed(updated)?"완료했어요!":"완료를 취소했어요."));
      return;
    }
  }
  render();
}
document.addEventListener("click",e=>{
  if (!unlocked || pending) return;
  const control = e.target.closest("[data-action]");
  if (control && !control.disabled) action(control.dataset.action,control.dataset.arg || "");
  const link = e.target.closest('a[href="#calendar"]');
  if (link && route()==="home") selectMonth(base().slice(0,7));
});
document.addEventListener("change",e=>{
  if (!unlocked || pending) return;
  const el = e.target;
  if (el.id==="monthNumber") {
    const month = ui.month.slice(0,5)+el.value;
    if (!P.validDate(P.dateKey(month,1))) return;
    selectMonth(month);
    render();
    $("#monthNumber").focus({preventScroll:true});
  }
  if (el.id==="logMonthYear" || el.id==="monthYear" || el.id==="reflectionMonthYear") {
    const key = el.id.slice(0,-4), month = el.value+ui[key].slice(4);
    if (!P.validDate(P.dateKey(month,1))) return;
    if (key==="month") selectMonth(month);
    else ui[key] = month;
    render();
    $("#"+el.id).focus({preventScroll:true});
  }
  if (el.id==="categoryFilter") {
    ui[route()].category=el.value; render(); $("#categoryFilter").focus({preventScroll:true});
  }
  if (el.id==="photoFile") choosePhoto(el.files[0]);
});
main.addEventListener("keydown",e=>{
  const moves = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};
  if (e.target.dataset.action!=="day" || !e.target.dataset.arg || !Object.hasOwn(moves,e.key)) return;
  e.preventDefault();
  const date = new Date(e.target.dataset.arg+"T00:00:00Z");
  date.setUTCDate(date.getUTCDate()+moves[e.key]);
  const next = date.toISOString().slice(0,10);
  if (!P.validDate(next)) return;
  ui.month=next.slice(0,7); ui.day=next; render();
  $(`[data-arg="${next}"]`).focus();
});
// The phone picker may return while this same form is detached for reauthentication.
dialog.addEventListener("change",e=>{
  if (e.target.id==="workoutFile" && editing?.type==="log" && !editing.saving) choosePhoto(e.target.files[0]);
  if (e.target.id==="coverFile" && editing?.type==="coverPhoto" && !pending) choosePhoto(e.target.files[0]);
});
dialog.addEventListener("input", e=>{
  if (editing?.type==="events" && e.target.name==="date")
    dialog.querySelector("[name=endDate]").min = e.target.value || P.minDate;
  if (e.target.name==="value") {
    $("#progress").textContent=e.target.value+"%";
    e.target.setAttribute("aria-valuetext",e.target.value+"%");
  }
});
dialog.addEventListener("submit", e=>{
  e.preventDefault();
  if (unlocked && !pending && !confirmation && !dialog.querySelector("[type=submit]").disabled) submitEntry(new FormData(e.target));
});
dialog.addEventListener("cancel", e=>{
  e.preventDefault();
  if (!pending && unlocked && !editing?.saving) { if (confirmation) back(); else close(); }
});
const notice = $("#notice");
const issue = document.createElement("dialog");
issue.id = "syncIssue";
issue.setAttribute("aria-labelledby","issueTitle");
issue.addEventListener("cancel",e=>e.preventDefault());
document.body.append(issue);
$("#settings").innerHTML=icon("settings",21);
let renderedDay, expiryTimer, queued = false;

function conceal() {
  unlocked = false;
  peopleRequest=undefined;
  setPeople(genericPeople);
  logPage=undefined;
  if (editing?.saving) {
    editing.saving=null;
    editing.refresh=true;
    dialog.inert=false;
    dialog.querySelector(confirmation?"#confirm .error":".error").textContent="저장 여부를 확인하려면 그대로 다시 시도해 주세요.";
  }
  if (dialog.open) {
    suspended = true;
    dialog.close();
    dialog.remove(); // Retain the unsaved form off-document until the same member returns.
  }
  issue.close();
  issue.innerHTML = main.innerHTML = $("#tabs").innerHTML = "";
  $("#toast").textContent = notice.textContent = "";
  $("nav").hidden = $("#account").hidden = true;
  document.title = "2027 Plan";
  main.className = "wrap";
}
function forget() {
  if (suspended) document.body.append(dialog);
  suspended = false;
  close();
  data = revision = identity = slot = pending = live = undefined;
}
function stop() {
  clearTimeout(expiryTimer);
  const old = api;
  api = undefined;
  busy = queued = resumeNeeded = false;
  return old?.logout();
}
function logout() {
  if ((pending || editing) && !window.confirm("저장하지 않은 변경을 버리고 로그아웃할까요?")) return;
  conceal();
  forget();
  const result = stop();
  loginPage("이 기기에서 로그아웃했어요.");
  result?.catch(()=>{
    if (!api) notice.textContent = "이 기기에서 로그아웃했지만 서버 세션 종료를 확인하지 못했어요.";
  });
}
function clearCredentials() {
  for (const selector of ["#pin","#confirmPin","#setupCode"]) {
    const input = $(selector);
    if (input) input.value = "";
  }
}
function loginPage(message="",setup=false) {
  clearCredentials();
  notice.textContent = message;
  const pinAttrs = 'type="password" inputmode="numeric" minlength="6" maxlength="6" pattern="[0-9]{6}" autocomplete="off" required';
  main.innerHTML = `<section class="signin panel"><h1>2027 Plan</h1>
    <p class="hint">${setup ?
      "관리자에게 받은 일회용 코드를 입력하고 무작위 숫자 6자리를 정해 주세요. 날짜, 반복되거나 연속된 숫자는 피하세요." :
      "등록된 공유 PIN 6자리로 로그인해 주세요. 두 사람의 기록은 함께 저장돼요."}</p>
    <form id="signin" autocomplete="off" class="fields">
    ${setup?'<label>일회용 설정 코드<input id="setupCode" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="64" pattern="[0-9a-f]{64}" required></label>':""}
    <label>${setup?"새 ":""}PIN 6자리<input id="pin" ${pinAttrs}></label>
    ${setup?`<label>PIN 확인<input id="confirmPin" ${pinAttrs}></label>`:""}
    <button class="primary" type="submit">${setup?"PIN 설정":"로그인"}</button></form>
    <button type="button" id="switchMode" class="action-link">${setup?"로그인으로 돌아가기":"처음이신가요? PIN 설정"}</button>
    ${identity?'<button id="forget" class="light">남은 편집 내용 지우기</button>':""}</section>`;
  $("#switchMode").onclick = ()=>loginPage("",!setup);
  if (identity) $("#forget").onclick = logout;
  $("#signin").onsubmit = e=>{
    e.preventDefault();
    if (api || document.hidden) return;
    if (setup && $("#pin").value!==$("#confirmPin").value) {
      $("#pin").value = $("#confirmPin").value = "";
      notice.textContent = "PIN이 일치하지 않아요. 다시 입력해 주세요.";
      $("#pin").focus();
      return;
    }
    api = Shared.client(Release,location,window.isSecureContext);
    const attempt = setup ? api.setup($("#setupCode").value,$("#pin").value) : api.login($("#pin").value);
    clearCredentials();
    conceal();
    notice.textContent = setup?"PIN 설정 중…":"로그인 확인 중…";
    run(async client=>{
      let session;
      try { session = await attempt; }
      catch (error) {
        if (client!==api) return;
        stop()?.catch(()=>{});
        const message = error.message==="locked" ? "로그인이 일시적으로 잠겼어요. 15분 후 다시 시도해 주세요." :
          setup ? "설정을 확인할 수 없어요. 코드와 PIN을 확인하고 필요하면 관리자에게 새 코드를 요청해 주세요." :
          "로그인할 수 없어요. PIN과 연결 상태를 확인해 주세요.";
        return loginPage(message,setup);
      }
      if (client!==api) return;
      if (setup) {
        stop()?.catch(()=>{});
        return loginPage("공유 PIN을 설정했어요. 이제 로그인해 주세요.");
      }
      expiryTimer = setTimeout(()=>{ if (client===api) denied(); },session.expires-Date.now());
      const snapshot = await client.read();
      if (client!==api) return;
      if (identity && (identity!==session.identity || slot!==snapshot.slot)) forget();
      identity = session.identity;
      slot = snapshot.slot;
      reveal(snapshot);
    });
  };
}
function denied() {
  conceal();
  if (!editing && !pending) forget();
  stop()?.catch(()=>{});
  loginPage(identity ? "같은 PIN으로 다시 로그인하면 편집 내용을 복원해요. 다른 PIN으로 로그인하면 사라져요." :
    "접근을 확인할 수 없어요. 연결을 확인하고 다시 로그인해 주세요.");
}
function accept(snapshot) {
  if (snapshot.data) {
    data = snapshot.data;
    revision = snapshot.revision;
  }
}
function reveal(snapshot) {
  if (document.hidden) { resumeNeeded = true; return; }
  const first = !data;
  if (!editing && !pending) accept(snapshot);
  if (first) resetViews();
  unlocked = true;
  $("nav").hidden = $("#account").hidden = false;
  notice.textContent = snapshot.revision!==revision ? "새 변경이 있어요. 저장할 때 확인해 주세요." : "";
  render();
  if (suspended) {
    document.body.append(dialog);
    dialog.showModal();
    suspended = false;
  }
  if (pending) review(snapshot);
  if (!peopleRequest) loadPeople(api);
}

// Serialize reads and writes. The client object also
// serves as a generation guard for late responses after logout or re-login.
async function run(job) {
  if (!api || busy) return;
  busy = true;
  const client = api;
  try { await job(client); }
  catch {
    if (api===client) denied();
  } finally {
    if (api===client) {
      busy = false;
      if (!document.hidden) {
        if (resumeNeeded) resume();
        else if (queued) save();
      }
    }
  }
}
function resume() {
  if (!api || document.hidden) return;
  if (busy) { resumeNeeded = true; return; }
  resumeNeeded = queued = false;
  notice.textContent = "접근 권한 확인 중…";
  run(async client=>{
    const snapshot = await client.read();
    if (client===api) reveal(snapshot);
  });
}
function poll() {
  if (!unlocked || busy || document.hidden) return;
  run(async client=>{
    const snapshot = await client.read(revision);
    if (client!==api || !unlocked) return;
    if (editing || pending) {
      if (snapshot.data) notice.textContent = "새 변경이 있어요. 저장할 때 확인해 주세요.";
      return;
    }
    notice.textContent = "";
    accept(snapshot);
    if (snapshot.data || renderedDay!==P.today()) render();
  });
}
function promptSync(title,detail="",actions=[]) {
  if (!unlocked) return;
  issue.innerHTML = `<h2 id="issueTitle">${title}</h2>${detail}
    <div class="form-actions">${actions.map(([name,label],i)=>
      `<button type="button" data-choice="${name}" class="${i===0?"primary":"secondary"}">${label}</button>`).join("")}</div>`;
  if (!issue.open) issue.showModal();
}
function summary(value,change) {
  if (!value) return "없음 / 삭제";
  if (change.type==="coverPhoto") return P.coverOK(value)?`<img src="${esc(value)}" alt="공유 홈 사진">`:"기본 그림";
  if (change.type==="shiftLeave") return esc(change.group+" · "+change.date+" · "+(P.shiftLabels[value]||"기본 근무"));
  if (change.type==="shifts") {
    const overrides = Object.entries(value.overrides).sort().map(([d,v])=>d+" "+P.shiftLabels[v]);
    return [change.group+" · 기준일 "+value.anchor,value.sequence.join(","),...overrides].map(esc).join("\n");
  }
  if (typeof value==="string") return esc(value);
  const names = {title:"제목",value:"진행률",owner:"주인",category:"분야",archived:"보관",done:"완료",
    date:"날짜",endDate:"종료일",time:"시간",note:"메모",text:"기록",...promptNames};
  return Object.entries(names).filter(([k])=>Object.hasOwn(value,k)).map(([k,label])=>
    label+" · "+(k==="owner"?ownerText(value[k]):esc(typeof value[k]==="boolean"?(value[k]?"예":"아니요"):value[k]))).join("\n")+
    (value.photo?`<br><img src="${esc(value.photo)}" alt="첨부 사진">`:"");
}
function review(snapshot) {
  queued = false;
  const change = Shared.rebase(pending.base,pending.next,snapshot.data);
  if (change.done) return saved(snapshot);
  live = {snapshot,change};
  if (change.blocked) {
    promptSync("근무표가 변경되었어요", "<p>다른 기기에서 근무표가 변경되어 연차만 안전하게 수정할 수 없어요. 최신 근무표에서 다시 선택해 주세요.</p>",
      [["discard","최신 근무표 확인"],["logout","로그아웃"]]);
    return;
  }
  const detail = change.collision ?
    `<p><b>현재 공유 기록</b>\n${summary(change.theirs,change)}</p><p><b>내 변경</b>\n${summary(change.mine,change)}</p>
     <p>내 변경을 적용하면 위 공유 기록을 대체해요.</p>` :
    "<p>다른 기록은 그대로 두고 내 변경만 다시 저장할 수 있어요.</p>";
  promptSync(change.collision?"같은 기록의 변경 충돌 · 미저장":"변경 내용 미저장",detail,
    [["apply",change.collision?"내 변경으로 대체":"다시 저장"],["discard","내 변경 버리기"],["logout","로그아웃"]]);
}
function commit(next,message="저장했어요.",after=()=>{}) {
  if (!unlocked || pending) return;
  pending = {base:data,expected:revision,next,message,after};
  save();
}
function saved(snapshot) {
  const {message,after} = pending;
  pending = live = undefined;
  accept(snapshot);
  issue.close();
  issue.innerHTML = notice.textContent = "";
  after();
  finish(message);
}
function save() {
  promptSync("저장 중…","",[["logout","로그아웃"]]);
  if (busy) { queued = true; return; }
  queued = false;
  run(async client=>{
    const {expected,next} = pending;
    let version;
    try { version = await client.write(expected,next); }
    catch (error) {
      if (client!==api || !unlocked) return;
      if (error.message==="denied") throw error;
      if (error.message==="conflict") {
        const snapshot = await client.read();
        if (client===api && unlocked) review(snapshot);
        return;
      }
      const actions = [["retry","다시 시도"]];
      if (editing) actions.push(["edit","편집으로 돌아가기"]);
      actions.push(["discard","변경 버리기"],["logout","로그아웃"]);
      promptSync("저장 확인 실패 · 미저장",error.message==="invalid"?
        "<p>사진을 포함한 전체 용량은 8 MiB까지예요. 입력 형식과 용량을 확인해 주세요.</p>" :
        "<p>연결을 확인해 주세요. 새로고침하면 입력 내용이 사라져요.</p>",actions);
      return;
    }
    if (client===api && unlocked) saved({revision:version,data:next});
  });
}
issue.addEventListener("click",e=>{
  const choice = e.target.dataset.choice;
  if (!choice || !unlocked || !pending) return;
  if (choice==="logout") return logout();
  if (busy) return;
  if (choice==="retry") return save();
  if (choice==="apply") {
    if (!live || live.change.blocked) return;
    if (live.change.collision && !window.confirm("현재 공유 기록 대신 내 변경을 저장할까요?")) return;
    pending = {...pending,base:live.snapshot.data,expected:live.snapshot.revision,next:live.change.merged};
    live = undefined;
    return save();
  }
  if (choice==="discard" && !window.confirm("저장하지 않은 변경을 버릴까요?")) return;
  issue.close();
  issue.innerHTML = "";
  pending = live = undefined;
  if (choice==="discard") {
    close();
    render();
    poll();
  }
});
window.addEventListener("hashchange",()=>{ if (unlocked) render(!editing && !pending); });
window.addEventListener("beforeunload",e=>{
  if (pending || editing) { e.preventDefault(); e.returnValue = true; }
});
function hide() {
  if (!api) return clearCredentials();
  if (!identity || (!unlocked && !resumeNeeded)) return denied();
  conceal();
  resumeNeeded = true;
}
if (window.top !== window.self || !Shared.approved(Release,location,window.isSecureContext)) {
  notice.textContent = "승인된 서비스 주소와 연결 설정이 필요해요. 로그인이 잠겨 있어요.";
  return;
}
document.addEventListener("visibilitychange",()=>document.hidden ? hide() : resume());
window.addEventListener("pagehide",()=>{
  clearCredentials();
  conceal();
  forget();
  stop()?.catch(()=>{});
  loginPage();
});
window.addEventListener("pageshow",()=>{if (resumeNeeded) resume();});
window.addEventListener("online",poll);
window.addEventListener("focus",poll);
setInterval(poll,15000);
setInterval(refreshYearProgress,1000);
loginPage();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js?v=2027-06",{scope:"./",updateViaCache:"none"}).catch(()=>{});
})();
