"use strict";

const Planner = (() => {
  const owners = ["함께", "나", "파트너"];
  const categories = ["성장", "건강", "여행", "취미", "재정", "관계", "생활", "기타"];
  const pad = n => String(n).padStart(2, "0");
  const minDate = "1900-01-01", maxDate = "2100-12-31";
  const dateKey = (period, day) => `${period}-${pad(day)}`;
  const reflectionKey = period => period.startsWith("2027-") ? String(Number(period.slice(5))) : period;
  const dayNumber = date => Date.parse(date + "T00:00:00Z") / 86400000;
  const diff = (a, b) => dayNumber(a) - dayNumber(b);
  const validDate = d => typeof d === "string" && d >= minDate && d <= maxDate && /^\d{4}-\d{2}-\d{2}$/.test(d)
    && Number.isFinite(dayNumber(d)) && new Date(dayNumber(d) * 86400000).toISOString().startsWith(d);
  const clampDate = d => d < minDate ? minDate : d > maxDate ? maxDate : d;
  function today(now = new Date()) {
    return `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
  }
  const reference = s => s.date || today();
  const yearStart = Date.parse("2027-01-01T00:00:00+09:00");
  const yearEnd = Date.parse("2028-01-01T00:00:00+09:00");
  function progress(now = Date.now()) {
    if (now <= yearStart) return "0.0000";
    if (now >= yearEnd) return "100.0000";
    // Round in units of 0.0001%, reserving 100% for the end boundary.
    const units = Math.round((now - yearStart) * 1000000 / (yearEnd - yearStart));
    return (Math.min(units, 999999) / 10000).toFixed(4);
  }
  function anniversary(start, d) {
    if (!start) return "";
    const delta = diff(d, start);
    return delta < 0 ? "D" + delta : "D+" + (delta + 1);
  }
  const listNames = ["goals", "bucket", "events", "upcoming", "memories"];
  const photoOK = p => p === "" || (typeof p === "string" && p.length <= 360000 &&
    /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(p));
  // Canvas JPEG only. Check SOI + marker prefix and EOI (ff d9) at
  // each possible base64 alignment, without decoding a second image.
  const jpegPrefix = "data:image/jpeg;base64,";
  function coverOK(photo) {
    if (typeof photo !== "string" || photo.length > 360000 || !photo.startsWith(jpegPrefix)) return false;
    const body = photo.slice(jpegPrefix.length);
    return body.length % 4 === 0 && /^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(body)
      && /([Pfv/]\/Z|\/9k=|[DHLPTXbfjnrvz37/]\/2Q==)$/.test(body);
  }
  const groups = ["2조","3조"];
  const shiftLabels = {A:"A",B:"B",C:"C",OFF:"휴",LEAVE:"연차",D:"주간",E:"오후",N:"야간"};
  const isCode = v => typeof v === "string" && Object.hasOwn(shiftLabels,v);
  const cycleCode = v => isCode(v) && v!=="LEAVE";
  const object = v => !!v && typeof v === "object" && !Array.isArray(v);
  const only = (v,keys) => object(v) && Object.keys(v).every(k=>keys.includes(k));
  const maxCycle = 64;
  function parseCycle(text) {
    if (typeof text !== "string" || text.length > 320) return null;
    const codes = text.split(",").map(part=>part.trim().toUpperCase()).map(v=>v==="O"?"OFF":v);
    return codes.length <= maxCycle && codes.every(cycleCode) ? codes : null;
  }
  function validGroup(g) {
    return only(g,["anchor","sequence","overrides"]) && Object.keys(g).length===3 && validDate(g.anchor)
      && Array.isArray(g.sequence) && g.sequence.length>=1 && g.sequence.length<=maxCycle
      && Array.from(g.sequence).every(cycleCode) && object(g.overrides)
      && Object.entries(g.overrides).every(([d,v])=>validDate(d) && isCode(v));
  }
  function shiftOn(group,date) {
    if (!group || !validDate(date) || !validDate(group.anchor) || !Array.isArray(group.sequence)
        || !group.sequence.length || !object(group.overrides)) return null;
    const n = group.sequence.length;
    const index = ((diff(date,group.anchor) % n) + n) % n;
    const override = Object.hasOwn(group.overrides,date);
    const code = override ? group.overrides[date] : group.sequence[index];
    return (override ? isCode(code) : cycleCode(code)) ? code : null;
  }
  function withGroup(doc,key,group) {
    if (!groups.includes(key)) throw Error("근무 조 오류");
    const shifts = {...doc.shifts};
    if (group===undefined) delete shifts[key];
    else shifts[key] = group;
    const next = {...doc,shifts};
    if (!Object.keys(shifts).length) delete next.shifts;
    return next;
  }
  const planKeys = ["version","serial","date","anniversary",...listNames,"reflections","coverPhoto","shifts"];
  const written = x => typeof x === "string" && x.trim().length > 0;
  const validReflection = r => r && ["best","thanks","next"].every(k => typeof r[k] === "string" && r[k].length <= 1200)
    && [r.best,r.thanks,r.next].some(written);
  function validItem(type, x) {
    if (!x || typeof x.id !== "string" || !/^n[1-9][0-9]{0,15}$/.test(x.id)) return false;
    if (Object.hasOwn(x,"endDate") && (type !== "events" || !validDate(x.endDate) || x.endDate < x.date)) return false;
    if (type === "events" && !only(x,["id","title","note","date","time","endDate"])) return false;
    if (type === "memories") return validDate(x.date) && written(x.text) && x.text.length <= 1200 && photoOK(x.photo);
    if (!written(x.title) || x.title.length > 70 || typeof x.note !== "string" || x.note.length > 1200) return false;
    if (type === "upcoming" && !only(x,["id","title","note","date","time"])) return false;
    if (type === "events" || type === "upcoming") return validDate(x.date) && typeof x.time === "string" &&
      (!x.time || /^([01]\d|2[0-3]):[0-5]\d$/.test(x.time));
    if (!categories.includes(x.category) || typeof x.archived !== "boolean") return false;
    if (type === "bucket") return typeof x.done === "boolean";
    return (x.previous === undefined || (Number.isInteger(x.previous) && x.previous >= 0 && x.previous <= 100))
      && owners.includes(x.owner) && Number.isInteger(x.value) && x.value >= 0 && x.value <= 100;
  }
  function valid(s) {
    return only(s,planKeys) && s.version === 1 && Number.isSafeInteger(s.serial) && s.serial >= 100 && s.serial < Number.MAX_SAFE_INTEGER &&
      (!Object.hasOwn(s,"coverPhoto") || coverOK(s.coverPhoto)) &&
      (!Object.hasOwn(s,"shifts") || (only(s.shifts,groups) && Object.keys(s.shifts).length>0
        && Object.values(s.shifts).every(validGroup))) &&
      s.date === "" && (s.anniversary === "" || validDate(s.anniversary)) &&
      listNames.every(k => (k==="upcoming" && !Object.hasOwn(s,k)) ||
        Array.isArray(s[k]) && s[k].every(x => validItem(k, x) && Number(x.id.slice(1)) < s.serial)
        && new Set(s[k].map(x => x.id)).size === s[k].length) &&
      s.reflections && !Array.isArray(s.reflections) && typeof s.reflections === "object" &&
      Object.entries(s.reflections).every(([k,r]) => validReflection(r) &&
        (/^([1-9]|1[0-2])$/.test(k) || (!k.startsWith("2027-") && validDate(dateKey(k,1)))));
  }
  function upsert(s, type, item) {
    if (!listNames.includes(type)) throw Error("목록 오류");
    // Event forms and conflict retries supply a complete record. Omission clears endDate.
    if (item.id && type==="events") return {...s, events:s.events.map(x=>x.id===item.id ? {...item} : x)};
    if (item.id) return {...s, [type]: (s[type] ?? []).map(x => x.id === item.id ? {...x,...item} : x)};
    return {...s, serial:s.serial+1, [type]: [{...item, id:"n"+s.serial}, ...(s[type] ?? [])]};
  }
  function remove(s, type, id) {
    if (!["events","upcoming","memories"].includes(type)) throw Error("삭제할 수 없는 항목");
    return {...s, [type]: (s[type] ?? []).filter(x => x.id !== id)};
  }
  function reflect(s, month, entry) {
    const reflections = {...s.reflections};
    if (entry) reflections[month] = entry;
    else delete reflections[month];
    return {...s, reflections};
  }
  const completed = x => x.value === 100 || x.done === true;
  const filter = (items, state = "전체", owner = "전체", category = "전체") =>
    items.filter(x => (owner === "전체" || owner === x.owner) && (category === "전체" || category === x.category)
      && (state === "보관함" ? x.archived : !x.archived && (state === "전체" || completed(x) === (state === "완료"))));
  function check(x) {
    if ("done" in x) return {...x, done:!x.done};
    return completed(x) ? {...x, value:x.previous || 0} : {...x, previous:x.value, value:100};
  }
  const covers = (event, day) => event.date <= day && day <= (event.endDate ?? event.date);
  const eventsOn = (events, day) => events.filter(x=>covers(x,day)).sort((a,b)=>a.time.localeCompare(b.time));
  const ordered = events => [...events].sort((a,b) => (a.date+a.time).localeCompare(b.date+b.time));
  const upcoming = (s, date) => ordered((s.upcoming ?? []).filter(x => x.date >= date));
  const inMonth = (items, period) => items.filter(x => x.date.startsWith(period+"-"));
  function totals(s) {
    const goals = filter(s.goals), bucket = filter(s.bucket);
    return {goals:goals.length, goalsDone:goals.filter(completed).length,
      bucket:bucket.length, bucketDone:bucket.filter(completed).length,
      memories:s.memories.length, months:Object.keys(s.reflections).length, events:s.events.length};
  }
  return {valid, upsert, remove, reflect, check, filter, owners, categories,
    completed, covers, eventsOn, ordered, upcoming, inMonth, totals, reference, today, dateKey, diff, validDate, reflectionKey,
    minDate, maxDate, clampDate, anniversary, progress, pad, photoOK, coverOK,
    groups, shiftLabels, maxCycle, parseCycle, validGroup, shiftOn, withGroup};
})();
