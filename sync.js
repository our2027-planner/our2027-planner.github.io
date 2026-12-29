"use strict";

const Shared = (() => {
  const fail = code => { throw new Error(code); };
  function approved(config, location, secure) {
    return !!(secure && config && location.origin === config.origin &&
      config.origin === "https://our2027-planner.github.io" &&
      /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(config.url) &&
      /^sb_publishable_[a-zA-Z0-9_-]{20,100}$/.test(config.publishableKey));
  }

  // The wire format never depends on who is looking at it.
  function translate(doc, slot, toServer) {
    if (![1,2].includes(slot)) fail("denied");
    const names = ["shared","Person "+slot,"Person "+(3-slot)];
    const [from,to] = toServer ? [Planner.owners,names] : [names,Planner.owners];
    const goals = doc.goals.map(goal => {
      const owner = to[from.indexOf(goal.owner)] || fail("invalid");
      return {...goal,owner};
    });
    const result = {...doc,goals};
    if (!Planner.valid(toServer ? doc : result)) fail("invalid");
    return result;
  }

  function documentBytes(payload) {
    // PostgreSQL's jsonb::text adds one space after each comma and colon.
    // Count structural separators only, never punctuation in user text.
    let spaces = 0;
    const json = JSON.stringify(payload,(_,value)=>{
      if (value && typeof value==="object") {
        const array = Array.isArray(value);
        const size = array ? value.length : Object.keys(value).length;
        spaces += Math.max(0,size-1) + (array ? 0 : size);
      }
      return value;
    });
    return new Blob([json]).size + spaces;
  }

  // Only accept bounded, single-scan baseline canvas JPEGs. Strip APP/COM
  // segments (including EXIF, location and profiles) before storing a photo.
  function workoutJPEG(url, strip=false) {
    if (!Planner.coverOK(url)) return "";
    const prefix = "data:image/jpeg;base64,";
    const bytes = atob(url.slice(prefix.length));
    if (btoa(bytes)!==url.slice(prefix.length)) return "";
    const byte = i=>bytes.charCodeAt(i);
    const word = i=>byte(i)*256+byte(i+1);
    let clean=bytes.slice(0,2), frame=false, restart=false, quant=false, huffman=false;
    for (let i=2; i+4<bytes.length;) {
      const tag=byte(i+1), len=word(i+2), end=i+2+len;
      if (byte(i)!==255 || len<2 || end>=bytes.length-2) return "";
      if (strip && ((tag>=224 && tag<=239) || tag===254)) {
        i=end;
        continue;
      }
      if (tag===219 && len>=67) quant=true;
      else if (tag===196 && len>=20) huffman=true;
      else if (tag===221 && len===4) restart=word(i+4)>0;
      else if (tag===192 && !frame && len===17 && byte(i+4)===8 && byte(i+9)===3 &&
        [word(i+5),word(i+7)].every(n=>n>0 && n<=1024)) frame=true;
      else if (tag===218 && len===12 && byte(i+4)===3 && frame && quant && huffman) {
        if ((restart ? /\xff(?![\x00\xd0-\xd7])/ : /\xff(?!\x00)/).test(bytes.slice(end,-2)) || word(bytes.length-2)!==65497) return "";
        return strip ? prefix+btoa(clean+bytes.slice(i)) : url;
      } else return "";
      clean+=bytes.slice(i,end);
      i=end;
    }
    return "";
  }
  const logId = id=>typeof id==="string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
  function validLog(x) {
    const text=(s,max)=>typeof s==="string" && [...s].length<=max && !/[\x00-\x08\x0b-\x1f\x7f]/.test(s);
    if (!x || Object.keys(x).length!==6 || !Planner.validDate(x.date) ||
        ![1,2].includes(x.person) || !text(x.comment,1200)) return false;
    if (x.kind==="reading") return text(x.title,120) && !!x.title.trim() && text(x.author,80) &&
      !/[\n\t]/.test(x.title+x.author) && !!x.comment.trim();
    return x.kind==="workout" && text(x.exercise,80) && !/[\n\t]/.test(x.exercise) && !!workoutJPEG(x.photo);
  }

  function client(config, location, secure, send = fetch) {
    if (!approved(config,location,secure)) fail("config");
    let token, expires, slot, stopped = false;
    const requests = new Set();
    const hex32 = value => typeof value==="string" && /^[0-9a-f]{64}$/.test(value);
    const six = value => typeof value==="string" && /^[0-9]{6}$/.test(value);

    async function post(method, body) {
      const controller = new AbortController();
      requests.add(controller);
      const timer = setTimeout(()=>controller.abort(),20000);
      try {
        const headers = {apikey:config.publishableKey,"Content-Type":"application/json"};
        const response = await send(config.url+"/rest/v1/rpc/our_pin_"+method, {
          method:"POST", headers, body:JSON.stringify(body), signal:controller.signal,
          redirect:"error", credentials:"omit", cache:"no-store", referrerPolicy:"no-referrer"
        });
        if (response.status===401 || response.status===403) fail("denied");
        if (response.status===409) fail("conflict");
        if (response.status===413 || response.status===422) fail("invalid");
        if (!response.ok) fail("network");
        return await response.json();
      } finally {
        clearTimeout(timer);
        requests.delete(controller);
      }
    }
    function checkSession() {
      if (stopped || !token || Date.now()>=expires) fail("denied");
    }
    async function rpc(method,params) {
      checkSession();
      const result = await post(method,{session_token:token,...params});
      checkSession();
      if (result?.slot!==slot || !Number.isSafeInteger(result.revision) || result.revision<0) fail("denied");
      return result;
    }
    async function authenticate(method,body) {
      const result = await post(method,body);
      if (stopped) fail("denied");
      if (result?.status==="locked") fail("locked");
      if (result?.status!=="ok") fail("denied");
      return result;
    }
    return {
      async setup(setup_code,pin) {
        if (stopped || token || !six(pin) || !hex32(setup_code)) fail("denied");
        await authenticate("setup",{setup_code,pin});
      },
      async login(pin) {
        if (stopped || token || !six(pin)) fail("denied");
        const start = Date.now();
        const r = await authenticate("login",{pin});
        if (!hex32(r.token) || ![1,2].includes(r.slot) ||
            !Number.isSafeInteger(r.generation) || r.generation<1 ||
            !Number.isSafeInteger(r.expires_in) || r.expires_in<1 || r.expires_in>3600) fail("denied");
        token = r.token;
        slot = r.slot;
        expires = start+r.expires_in*1000;
        checkSession();
        return {identity:slot+"-"+r.generation,expires};
      },
      async read(known=-1) {
        const r = await rpc("read",{known});
        if (r.revision<known) fail("denied");
        if (r.revision===known) return {slot,revision:known};
        try { return {slot,revision:r.revision,data:translate(r.document,slot,false)}; }
        catch { fail("denied"); }
      },
      async write(expected,doc) {
        checkSession();
        const payload = translate(doc,slot,true);
        if (documentBytes(payload) > 8*1024*1024) fail("invalid");
        const r = await rpc("save",{expected,payload,expected_slot:slot});
        if (r.revision!==expected+1) fail("denied");
        return r.revision;
      },
      async logPeople() {
        const {people}=await rpc("log_people",{});
        if (!Array.isArray(people) || people.length!==2 || people[0]===people[1] ||
            !people.every(s=>typeof s==="string" && s && s===s.trim() && [...s].length<=12 &&
              !/[\p{Cc}\p{Cf}\u2028\u2029]/u.test(s))) return null;
        return people;
      },
      async logs(period,kind) {
        const r=await rpc("logs",{period,kind});
        if (!Array.isArray(r.items) || r.items.length>100 || documentBytes(r.items)>8400000 ||
            new Set(r.items.map(x=>x?.id)).size!==r.items.length ||
            !r.items.every(x=>x && Object.keys(x).length===3 && logId(x.id) &&
              Number.isSafeInteger(x.revision) && x.revision>0 && validLog(x.entry) &&
              x.entry.kind===kind && x.entry.date.slice(0,7)===period)) fail("invalid");
        return r.items;
      },
      async changeLog(record_id,expected,entry) {
        if (!logId(record_id) || !Number.isSafeInteger(expected) || expected<0 ||
            (entry===null ? !expected : !validLog(entry))) fail("invalid");
        const r=await rpc("change_log",{record_id,expected,entry});
        if (r.revision!==expected+1 || r.id!==record_id) fail("invalid");
      },
      async logout() {
        stopped = true;
        for (const request of requests) request.abort();
        const session_token = token;
        expires = slot = token = undefined;
        if (session_token && (await post("logout",{session_token}))?.status!=="ok") fail("network");
      }
    };
  }

  // UI commits always change one record. Replay only that record onto a fresh
  // snapshot. Never replace unrelated edits, even after an explicit conflict.
  const same = (a,b) => a===b || (!!a && !!b && typeof a==="object" && typeof b==="object" &&
    Object.keys(a).length===Object.keys(b).length &&
    Object.keys(a).every(k=>Object.hasOwn(b,k) && same(a[k],b[k])));
  function rebase(base, draft, latest) {
    for (const type of ["goals","bucket","events","upcoming","memories","reflections","anniversary","coverPhoto","shifts"]) {
      if (base[type]===draft[type]) continue;
      let before, mine, theirs, merged, group;
      if (type==="anniversary" || type==="coverPhoto") {
        [before,mine,theirs] = [base,draft,latest].map(doc=>doc[type]);
        merged = {...latest,[type]:mine};
        if (mine===undefined) delete merged[type];
      } else if (type==="shifts") {
        group = Planner.groups.find(k=>!same(base.shifts?.[k],draft.shifts?.[k]));
        if (!group) continue;
        [before,mine,theirs] = [base,draft,latest].map(doc=>doc.shifts?.[group]);
        // A date-only leave edit must not replace the entire group's schedule.
        if (before && mine && same(before.anchor,mine.anchor) && same(before.sequence,mine.sequence)) {
          const dates = Object.keys({...before.overrides,...mine.overrides})
            .filter(d=>!same(before.overrides[d],mine.overrides[d]));
          if (dates.length===1) {
            const date = dates[0], oldCode = before.overrides[date], newCode = mine.overrides[date];
            if ((oldCode===undefined && newCode==="LEAVE") || (oldCode==="LEAVE" && newCode===undefined)) {
              const currentCode = theirs?.overrides[date];
              if (!theirs) return {blocked:true};
              if (currentCode===newCode) return {done:true};
              const regular = Planner.shiftOn({...theirs,overrides:{}},date);
              if (currentCode!==oldCode || (newCode==="LEAVE" && (!regular || regular==="OFF"))) return {blocked:true};
              const overrides = {...theirs.overrides};
              if (newCode===undefined) delete overrides[date];
              else overrides[date] = newCode;
              return {type:"shiftLeave",group,date,mine:newCode,theirs:currentCode,
                merged:Planner.withGroup(latest,group,{...theirs,overrides}),collision:false};
            }
          }
        }
        merged = Planner.withGroup(latest,group,mine);
      } else if (type==="reflections") {
        const month = Object.keys({...base[type],...draft[type]}).find(i=>!same(base[type][i],draft[type][i]));
        if (!month) continue;
        [before,mine,theirs] = [base,draft,latest].map(doc=>doc[type][month]);
        merged = Planner.reflect(latest,month,mine);
      } else {
        const [original, edited, current] = [base,draft,latest].map(doc=>doc[type] ?? []);
        const old = new Map(original.map(x=>[x.id,x]));
        const changed = edited.find(x=>!same(old.get(x.id),x));
        const id = changed?.id || original.find(x=>!edited.some(y=>y.id===x.id))?.id;
        if (!id) continue;
        before = old.get(id);
        mine = changed;
        theirs = current.find(x=>x.id===id);
        if (same(mine,theirs)) return {done:true};
        if (!before || !theirs) {
          // A simultaneous insertion may have consumed the same serial.
          merged = Planner.upsert(latest,type,{...mine,id:undefined});
          if (!before) theirs = undefined;
        } else {
          merged = mine ? Planner.upsert(latest,type,mine) : Planner.remove(latest,type,id);
        }
      }
      if (same(mine,theirs)) return {done:true};
      return {type,group,mine,theirs,merged,collision:!same(before,theirs)};
    }
    return {done:true};
  }
  return {approved,client,translate,rebase,workoutJPEG,validLog};
})();
