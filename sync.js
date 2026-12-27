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

  function client(config, location, secure, send = fetch) {
    if (!approved(config,location,secure)) fail("config");
    let token, refresh, expires, user, slot, stopped = false;
    const requests = new Set();

    async function post(path, body, bearer) {
      const controller = new AbortController();
      requests.add(controller);
      const timer = setTimeout(()=>controller.abort(),20000);
      try {
        const headers = {apikey:config.publishableKey,"Content-Type":"application/json"};
        if (bearer) headers.Authorization = "Bearer "+bearer;
        const response = await send(config.url+path, {
          method:"POST", headers, body:JSON.stringify(body), signal:controller.signal,
          redirect:"error", credentials:"omit", cache:"no-store", referrerPolicy:"no-referrer"
        });
        if (response.status===401 || response.status===403) fail("denied");
        if (response.status===409) fail("conflict");
        if (response.status===413 || response.status===422) fail("invalid");
        if (!response.ok) fail("network");
        if (response.status!==204) return await response.json();
      } finally {
        clearTimeout(timer);
        requests.delete(controller);
      }
    }
    async function authorize(grant,body) {
      let result;
      try { result = await post("/auth/v1/token?grant_type="+grant,body); }
      catch { fail("denied"); }
      if (stopped || !result?.user?.id || (user && user!==result.user.id) ||
          !result.access_token || !result.refresh_token || !Number.isFinite(result.expires_in) ||
          result.expires_in<=0) fail("denied");
      user = result.user.id;
      token = result.access_token;
      refresh = result.refresh_token;
      expires = Date.now()+result.expires_in*1000;
      return user;
    }
    async function rpc(method,params) {
      if (stopped || !token) fail("denied");
      if (Date.now()+60000 >= expires) await authorize("refresh_token",{refresh_token:refresh});
      const result = await post("/rest/v1/rpc/our_"+method,params,token);
      if (stopped || ![1,2].includes(result?.slot) || (slot && result.slot!==slot) ||
          !Number.isSafeInteger(result.revision) || result.revision<0) fail("denied");
      slot = result.slot;
      return result;
    }
    return {
      login:(email,password)=>authorize("password",{email,password}),
      async read(known=-1) {
        const r = await rpc("read",{known});
        if (r.revision<known) fail("denied");
        if (r.revision===known) return {slot,revision:known};
        try { return {slot,revision:r.revision,data:translate(r.document,slot,false)}; }
        catch { fail("denied"); }
      },
      async write(expected,doc) {
        const payload = translate(doc,slot,true);
        if (new Blob([JSON.stringify(payload)]).size > 8*1024*1024) fail("invalid");
        const r = await rpc("save",{expected,payload,expected_slot:slot});
        if (r.revision!==expected+1) fail("denied");
        return r.revision;
      },
      async logout() {
        stopped = true;
        for (const request of requests) request.abort();
        const bearer = token;
        user = refresh = token = undefined;
        if (bearer) await post("/auth/v1/logout?scope=local",{},bearer);
      }
    };
  }

  // UI commits always change one record. Replay only that record onto a fresh
  // snapshot. Never replace unrelated edits, even after an explicit conflict.
  const same = (a,b) => a===b || (!!a && !!b && typeof a==="object" && typeof b==="object" &&
    Object.keys(a).length===Object.keys(b).length &&
    Object.keys(a).every(k=>Object.hasOwn(b,k) && same(a[k],b[k])));
  function rebase(base, draft, latest) {
    for (const type of ["goals","bucket","events","memories","reflections","anniversary"]) {
      if (base[type]===draft[type]) continue;
      let before, mine, theirs, merged;
      if (type==="anniversary") {
        [before,mine,theirs] = [base,draft,latest].map(doc=>doc.anniversary);
        merged = {...latest,anniversary:mine};
      } else if (type==="reflections") {
        const month = Array.from({length:12},(_,i)=>i+1).find(i=>!same(base[type][i],draft[type][i]));
        if (!month) continue;
        [before,mine,theirs] = [base,draft,latest].map(doc=>doc[type][month]);
        merged = Planner.reflect(latest,month,mine);
      } else {
        const old = new Map(base[type].map(x=>[x.id,x]));
        const changed = draft[type].find(x=>!same(old.get(x.id),x));
        const id = changed?.id || base[type].find(x=>!draft[type].some(y=>y.id===x.id))?.id;
        if (!id) continue;
        before = old.get(id);
        mine = changed;
        theirs = latest[type].find(x=>x.id===id);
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
      return {type,mine,theirs,merged,collision:!same(before,theirs)};
    }
    return {done:true};
  }
  return {approved,client,translate,rebase};
})();
