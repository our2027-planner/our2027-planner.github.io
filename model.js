"use strict";

const Planner = (() => {
  const owners = ["함께", "나", "파트너"];
  const categories = ["성장", "건강", "여행", "취미", "재정", "관계", "생활", "기타"];
  const pad = n => String(n).padStart(2, "0");
  const dateKey = (month, day) => `2027-${pad(month)}-${pad(day)}`;
  const dayNumber = date => Date.parse(date + "T00:00:00Z") / 86400000;
  const diff = (a, b) => dayNumber(a) - dayNumber(b);
  const validDate = d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
    && Number.isFinite(dayNumber(d)) && new Date(dayNumber(d) * 86400000).toISOString().startsWith(d);
  const inYear = d => validDate(d) && d.startsWith("2027-");
  const clampYear = d => d < "2027-01-01" ? "2027-01-01" : d > "2027-12-31" ? "2027-12-31" : d;
  function today(now = new Date()) {
    return `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
  }
  const reference = s => s.date || today();
  const progress = d => Math.max(0, Math.min(100, Math.round(diff(d, "2026-12-31") * 100 / 365)));
  function anniversary(start, d) {
    if (!start) return "";
    const delta = diff(d, start);
    return delta < 0 ? "D" + delta : "D+" + (delta + 1);
  }
  const listNames = ["goals", "bucket", "events", "memories"];
  const photoOK = p => p === "" || (typeof p === "string" && p.length <= 360000 &&
    /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(p));
  const written = x => typeof x === "string" && x.trim().length > 0;
  const validReflection = r => r && ["best","thanks","next"].every(k => typeof r[k] === "string" && r[k].length <= 1200)
    && [r.best,r.thanks,r.next].some(written);
  function validItem(type, x) {
    if (!x || typeof x.id !== "string" || !/^n[1-9][0-9]{0,15}$/.test(x.id)) return false;
    if (type === "memories") return inYear(x.date) && written(x.text) && x.text.length <= 1200 && photoOK(x.photo);
    if (!written(x.title) || x.title.length > 70 || typeof x.note !== "string" || x.note.length > 1200) return false;
    if (type === "events") return inYear(x.date) && typeof x.time === "string" &&
      (!x.time || /^([01]\d|2[0-3]):[0-5]\d$/.test(x.time));
    if (!categories.includes(x.category) || typeof x.archived !== "boolean") return false;
    if (type === "bucket") return typeof x.done === "boolean";
    return (x.previous === undefined || (Number.isInteger(x.previous) && x.previous >= 0 && x.previous <= 100))
      && owners.includes(x.owner) && Number.isInteger(x.value) && x.value >= 0 && x.value <= 100;
  }
  function valid(s) {
    return s && s.version === 1 && Number.isSafeInteger(s.serial) && s.serial >= 100 && s.serial < Number.MAX_SAFE_INTEGER &&
      s.date === "" && (s.anniversary === "" || (validDate(s.anniversary)
        && s.anniversary >= "1900-01-01" && s.anniversary <= "2027-12-31")) &&
      listNames.every(k => Array.isArray(s[k]) && s[k].every(x => validItem(k, x) && Number(x.id.slice(1)) < s.serial)
        && new Set(s[k].map(x => x.id)).size === s[k].length) &&
      s.reflections && !Array.isArray(s.reflections) && typeof s.reflections === "object" &&
      Object.entries(s.reflections).every(([k,r]) => /^([1-9]|1[0-2])$/.test(k) && validReflection(r));
  }
  function upsert(s, type, item) {
    if (!listNames.includes(type)) throw Error("목록 오류");
    if (item.id) return {...s, [type]: s[type].map(x => x.id === item.id ? {...x,...item} : x)};
    return {...s, serial:s.serial+1, [type]: [{...item, id:"n"+s.serial}, ...s[type]]};
  }
  function remove(s, type, id) {
    if (!["events","memories"].includes(type)) throw Error("삭제할 수 없는 항목");
    return {...s, [type]: s[type].filter(x => x.id !== id)};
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
  const ordered = events => [...events].sort((a,b) => (a.date+a.time).localeCompare(b.date+b.time));
  const upcoming = (s, date) => ordered(s.events.filter(x => x.date >= date));
  const inMonth = (items, month) => items.filter(x => Number(x.date.slice(5,7)) === month);
  function totals(s) {
    const goals = filter(s.goals), bucket = filter(s.bucket);
    return {goals:goals.length, goalsDone:goals.filter(completed).length,
      bucket:bucket.length, bucketDone:bucket.filter(completed).length,
      memories:s.memories.length, months:Object.keys(s.reflections).length, events:s.events.length};
  }
  return {valid, upsert, remove, reflect, check, filter, owners, categories,
    completed, ordered, upcoming, inMonth, totals, reference, today, dateKey, diff, validDate, inYear,
    clampYear, anniversary, progress, pad, photoOK};
})();
