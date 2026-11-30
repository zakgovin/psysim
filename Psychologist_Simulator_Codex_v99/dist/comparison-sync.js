const prefix = 'cabinet.comparison.v1/';
const sent = 'sent';
export async function requestComparison(action, body, signal) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  else signal?.addEventListener('abort',cancel,{once:true});
  const timer = setTimeout(cancel,15000);
  try {
    const response = await fetch('./api/comparison/'+action,{
      method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:controller.signal
    });
    if (!response.ok) {
      const error = new Error('Comparison request failed');
      error.status = response.status;
      throw error;
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort',cancel);
  }
}
// A durable queue independent of the game-save revision, so a network acknowledgement
// cannot overwrite a choice made in another tab or restore a reset character.
export function comparisonSync(storage, currentRun, send=requestComparison) {
  let active, timer, delay = 3000;
  const keys = () => Object.keys(storage).filter(k=>k.startsWith(prefix));
  function queue(key, action, body) {
    if (storage.getItem(key) === null) storage.setItem(key,JSON.stringify({action,body}));
  }
  function stage(save) {
    const log = save?.comparison;
    if (!log) return;
    const root = prefix+log.run+'/';
    if (log.excluded) {
      queue(root+'exclude','exclude',{run:log.run});
      for (const k of keys()) if (k.startsWith(root) && k !== root+'exclude') storage.removeItem(k);
    } else {
      for (const packet of Object.values(log.meetings)) {
        queue(root+packet.version+'/'+packet.meeting,'meeting',{run:log.run,...packet});
      }
    }
  }
  // Keep unsent milestones across reloads and resets. A batch only removes the exact events it acknowledged.
  function events(log, version, additions) {
    if (!log || log.excluded || !additions.length) return;
    const key = prefix+log.run+'/events/'+version;
    const pending = JSON.parse(storage.getItem(key) ?? '[]');
    for (const e of additions) if (!pending.some(old=>old.kind===e.kind && old.target===e.target)) pending.push(e);
    storage.setItem(key,JSON.stringify(pending));
  }
  async function drainEvents(key) {
    const [run,,version] = key.slice(prefix.length).split('/');
    while (storage.getItem(key)) {
      const batch=JSON.parse(storage.getItem(key)).slice(0,24);
      if (!batch.length) {storage.removeItem(key);return;}
      try {await send('events',{run,version,events:batch});} catch (err) {if(err.status!==400) throw err;}
      const kept=JSON.parse(storage.getItem(key) ?? '[]').filter(e=>!batch.some(b=>b.kind===e.kind && b.target===e.target));
      if(kept.length) storage.setItem(key,JSON.stringify(kept)); else storage.removeItem(key);
    }
  }
  async function drain() {
    let retry = false;
    // Process exclusions first. The server also rejects any late in-flight write for that run.
    for (const key of keys().sort((a,b)=>Number(b.endsWith('/exclude'))-Number(a.endsWith('/exclude')))) {
      if (key.includes('/events/')) {
        try {await drainEvents(key);} catch {retry=true;}
        continue;
      }
      const raw = storage.getItem(key);
      if (!raw || raw === sent) continue;
      const {action,body} = JSON.parse(raw);
      try {
        await send(action,body);
      } catch (err) {
        if (err.status !== 400) { retry = true; continue; }
        // A stale or invalid packet cannot become valid on a network retry.
      }
      if (storage.getItem(key) !== raw) continue;
      if (body.run === currentRun()) storage.setItem(key,sent);
      else storage.removeItem(key);
    }
    if (retry) {
      timer = setTimeout(()=>{timer=null;flush();},delay);
      delay = Math.min(60000,delay*2);
    } else delay = 3000;
  }
  let again = false;
  function flush() {
    if (active) { again = true; return active; }
    clearTimeout(timer);
    active = (async () => {
      do {
        again = false;
        await drain();
      } while (again);
    })().catch(()=>{}).finally(()=>{active=null;});
    return active;
  }
  function forgetSent(run) {
    for (const k of keys()) if (k.startsWith(prefix+run+'/') && storage.getItem(k)===sent) storage.removeItem(k);
  }
  return {stage,events,flush,forgetSent};
}
