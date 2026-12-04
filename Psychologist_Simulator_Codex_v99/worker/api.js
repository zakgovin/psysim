// The deploy build injects the compact catalogue and the cohort constants into this module.
const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const validUUID = id => typeof id === 'string' && uuidPattern.test(id);
// Saves created before launch have a bare UUID and can still send feedback.
const validRun = id => typeof id === 'string' && validUUID(id.replace(/^release-/,''));
const json = (data, status=200) => Response.json(data,{status,headers:{'cache-control':'no-store'}});
function requireInput(condition) {
  if (!condition) throw new TypeError('Invalid input');
}
async function readBody(request) {
  const limit = 64 * 1024;
  const reader = request.body?.getReader();
  requireInput(reader && Number(request.headers.get('content-length') ?? 0) <= limit);
  const decoder = new TextDecoder();
  let size = 0, text = '';
  while (true) {
    const {done,value} = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) { await reader.cancel(); throw new TypeError('Input too large'); }
    text += decoder.decode(value,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
}
function meetingHighlights(meeting,version) {
  const titles=meeting==='A3' && [cohort,previousCohort].includes(version) ? legacyAntonHighlight : recordedHighlights;
  return Object.keys(titles).filter(node=>node.startsWith(meeting+'-'));
}
function validatedMeeting(input) {
  const {run,version,meeting,ending,decisions} = input;
  requireInput(validRun(run) && ([cohort,previousCohort].includes(version) || (meeting==='A3' && [concertCohort,previousConcertCohort].includes(version))) && typeof meeting === 'string' && /^[MAV][123]$/.test(meeting));
  requireInput(Array.isArray(decisions) && decisions.length > 0 && decisions.length <= 70);
  requireInput(endings[meeting] ? typeof ending === 'string' && Object.hasOwn(endings[meeting],ending) : ending === null);
  const seen = new Set();
  const clean = decisions.map(({node,choice,options}) => {
    requireInput(typeof node === 'string' && node.startsWith(meeting+'-') && Object.hasOwn(catalog,node) && !seen.has(node));
    const available = catalog[node];
    requireInput(Array.isArray(options) && options.length > 0 && options.length <= available.length &&
      new Set(options).size === options.length && options.every(o => available.includes(o)) && options.includes(choice));
    seen.add(node);
    return {node,choice,options};
  });
  for (const key of meetingHighlights(meeting,version)) requireInput(seen.has(key));
  return {run,version,meeting,ending,decisions:clean};
}
async function storeMeeting(db, packet) {
  const {run,version,meeting,decisions,ending} = packet;
  // Source of truth on retries is the first committed packet. Exclusion and insertion each use one transaction.
  const questions = meetingHighlights(meeting,version);
  const statements = [
    db.prepare(`INSERT OR IGNORE INTO meeting_reports(run,version,meeting,decisions,ending)
      SELECT ?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM excluded_runs WHERE run=?)`)
      .bind(run,version,meeting,JSON.stringify(decisions),ending,run),
    db.prepare(`INSERT OR IGNORE INTO comparison_votes(run,version,node,option,chosen)
      SELECT r.run,r.version,json_extract(d.value,'$.node'),o.value,o.value=json_extract(d.value,'$.choice')
      FROM meeting_reports r,json_each(r.decisions) d,json_each(d.value,'$.options') o
      WHERE r.run=? AND r.version=? AND r.meeting=?
        AND json_extract(d.value,'$.node') IN (SELECT value FROM json_each(?))`)
      .bind(run,version,meeting,JSON.stringify(questions))
  ];
  // Reports may arrive out of order after offline play. Whichever arrives last activates the ending.
  const last = meeting[0]+'3';
  statements.push(db.prepare(`INSERT OR IGNORE INTO comparison_votes(run,version,node,option,chosen)
    SELECT r.run,r.version,?,o.value,o.value=r.ending
    FROM meeting_reports r,json_each(?) o WHERE r.run=? AND r.meeting=?
      AND EXISTS (SELECT 1 FROM meeting_reports p WHERE p.run=r.run AND p.meeting=?)
      AND EXISTS (SELECT 1 FROM meeting_reports p WHERE p.run=r.run AND p.meeting=?)`)
    .bind(last+'-ending',JSON.stringify(Object.keys(endings[last])),run,last,meeting[0]+'1',meeting[0]+'2'));
  await db.batch(statements);
}
async function excludeRun(db,run) {
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO excluded_runs(run) VALUES(?)').bind(run),
    db.prepare('DELETE FROM comparison_votes WHERE run=?').bind(run),
    db.prepare('DELETE FROM meeting_reports WHERE run=?').bind(run),
    db.prepare('DELETE FROM playtest_events WHERE run=?').bind(run),
    db.prepare('UPDATE playtest_feedback SET test_run=1 WHERE run=?').bind(run)
  ]);
}
function validateRows(input) {
  requireInput(input.run === null || validRun(input.run));
  requireInput(Array.isArray(input.rows) && input.rows.length <= 16);
  return input.rows.map(({version,node,choice}) => {
    requireInput(typeof version === 'string' && /^[a-zA-Z0-9._-]{1,64}$/.test(version) && typeof node === 'string');
    const closingMeeting = node.endsWith('-ending') && node.slice(0,-7);
    const possible = Object.hasOwn(recordedHighlights,node) || Object.hasOwn(legacyAntonHighlight,node) ? catalog[node] :
      closingMeeting && Object.hasOwn(endings,closingMeeting) ? Object.keys(endings[closingMeeting]) : [];
    requireInput(possible.includes(choice));
    return {version,node,choice};
  });
}
async function summary(db,run,rows,minimum=minPeers) {
  if (!rows.length) return [];
  const reads = rows.map(r => db.prepare(`SELECT COUNT(*) AS total, COALESCE(SUM(chosen),0) AS matched
    FROM comparison_votes WHERE version=? AND node=? AND option=? AND run<>?`).bind(r.version,r.node,r.choice,run ?? ''));
  const counts = await db.batch(reads);
  return counts.map(({results:[r]}) => r.total < minimum ? null : {matched:r.matched,total:r.total});
}
function validateEvents(input) {
  requireInput(validRun(input.run) && [cohort,previousCohort].includes(input.version) && Array.isArray(input.events) && input.events.length >= 1 && input.events.length <= 24);
  return input.events.map(({kind,target,occurred})=>{
    const valid = (kind==='scene' && sceneIds.includes(target)) ||
      (kind==='game' && ['started','tutorial_done','first_choice'].includes(target)) ||
      (kind==='note' && noteIds.includes(target)) || (kind==='course' && courseIds.includes(target));
    requireInput(valid && Number.isSafeInteger(occurred) && occurred > 0 && occurred <= Date.now()/1000 + 86400);
    return {kind,target,occurred};
  });
}
async function recordEvents(db,run,version,events) {
  const insert=db.prepare(`INSERT OR IGNORE INTO playtest_events(run,version,kind,target,occurred)
    SELECT ?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM excluded_runs WHERE run=?)`);
  await db.batch(events.map(e=>insert.bind(run,version,e.kind,e.target,e.occurred,run)));
}
function surveyResults(results) {
  requireInput(Array.isArray(results.clients) && results.clients.length===3 && Array.isArray(results.awards));
  const clients=results.clients.map(({meeting,achieved,detail,ending},index)=>{
    requireInput(meeting===['M3','A3','V3'][index] && typeof achieved==='boolean' &&
      typeof detail==='string' && detail.length>0 && detail.length<=2000 &&
      (ending===null || (typeof ending==='string' && Object.hasOwn(endings[meeting],ending))));
    return {meeting,achieved,detail,ending:ending===null?null:endings[meeting][ending]};
  });
  requireInput(results.awards.length<=Object.keys(shareCards).length &&
    new Set(results.awards).size===results.awards.length && results.awards.every(id=>typeof id==='string' && Object.hasOwn(shareCards,id)));
  return JSON.stringify({clients,awards:results.awards.map(id=>shareCards[id].title)});
}
function validatedFeedback(input) {
  const {id,version,run,completed,kind,testRun} = input;
  requireInput(validUUID(id) && [cohort,previousCohort].includes(version) && (run===null || validRun(run)) &&
    Number.isInteger(completed) && completed>=0 && completed<=9 && typeof testRun==='boolean');
  const clean=(v,limit)=>{requireInput(typeof v==='string' && v.length<=limit);return v.trim();};
  const detail=clean(input.detail,2000), review=clean(input.review,3000);
  let purchase=null, reason=null, location=null, context=null, playerName=null, stage=null, results=null;
  if (kind==='survey') {
    purchase=input.purchase;
    requireInput([null,'yes','no','unsure'].includes(purchase) && (purchase || review || detail));
    if (typeof input.page==='string' && Object.hasOwn(reportPages,input.page)) location=reportPages[input.page];
    if (input.survey!==undefined) {
      playerName=clean(input.survey.name,40);
      stage=clean(input.survey.stage,120);
      requireInput(playerName && stage && location);
      if (input.page==='final') {
        requireInput(completed===9);
        results=surveyResults(input.survey.results);
      } else requireInput(input.survey.results==null);
    }
  } else {
    requireInput(kind==='issue' && Array.isArray(input.context) && input.context.length<=5);
    // Older open forms can still submit the retired interface option.
    reason=input.reason;
    // Older clients reported dialogue exclusively and did not send a page.
    const page=input.page ?? 'session', inSession=page==='session';
    requireInput(inSession ? input.context.length>0 : Object.hasOwn(reportPages,page) && !input.context.length);
    requireInput((reason===null || reason==='interface' || Object.hasOwn(inSession?reasons:generalReasons,reason)) && (reason || detail));
    const screens=input.context.map(s=>{
      requireInput(sceneIds.includes(s.node) && typeof s.ref==='string' && s.ref.length<=100 &&
        (s.ref.startsWith(s.node+' / ') || s.ref.startsWith(s.node+'/')) && ['Психолог','Марина','Антон','Вера','Ремарка','Интерфейс'].includes(s.speaker));
      requireInput(s.choice===null || catalog[s.node]?.includes(s.choice));
      requireInput(Array.isArray(s.options) && s.options.length<=20 && s.options.every(o=>catalog[s.node]?.includes(o)));
      return {node:s.node,ref:s.ref,speaker:s.speaker,text:clean(s.text,1800),choice:s.choice,options:s.options};
    });
    context=JSON.stringify(screens);location=inSession?screens.at(-1).ref:reportPages[page];
  }
  return {id,version,run,completed,kind,purchase,reason,detail,review,location,context,testRun,playerName,stage,results};
}
async function recordFeedback(db,f) {
  await db.prepare(`INSERT OR IGNORE INTO playtest_feedback
    (id,version,run,completed,kind,purchase,reason,detail,review,location,context,player_name,stage,final_results,test_run)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,? OR EXISTS(SELECT 1 FROM excluded_runs WHERE run=?))`)
    .bind(f.id,f.version,f.run,f.completed,f.kind,f.purchase,f.reason,f.detail,f.review,f.location,f.context,
      f.playerName,f.stage,f.results,Number(f.testRun),f.run).run();
}

function sharedAchievement(request,url,basePath,slug,legacy=false) {
  const [id,...parts]=slug.split('/');
  const card=Object.hasOwn(shareCards,id) && shareCards[id];
  if (!card || (legacy && parts.length)) return new Response(null,{status:404});
  let result='';
  if (legacy || parts.length) {
    if (!legacy && (parts.length!==1 || !/^\d{1,2}-\d{1,2}$/.test(parts[0]))) return new Response(null,{status:404});
    const [used,offered]=legacy ? ['used','of'].map(k=>Number(url.searchParams.get(k))) : parts[0].split('-').map(Number);
    if (!Number.isInteger(used) || !Number.isInteger(offered) || used<1 || used>offered || offered>card.max ||
        (card.kind==='style' && used<2) || (card.kind!=='style' && used!==offered) ||
        (card.kind==='completion' && used!==card.max)) return new Response(null,{status:404});
    result=used+'-'+offered;
  }
  const escape=value=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const base=new URL(basePath,url), address=escape(new URL('a/'+card.id+(result?'/'+result:''),base).href);
  const image=escape(new URL(card.image,base).href), title=escape(card.title), joke=escape(card.joke);
  const tally=result ? result.replace('-',' из ') : '';
  const count=tally ? (card.kind==='style'?'Таких встреч':card.kind==='skill'?'Применений приёма':'Пройдено встреч')+' — '+tally+'.' : '';
  const description=escape([card.earned,count,card.invite].filter(Boolean).join(' '));
  const previewTitle='Достижение «'+title+'»';
  const page=`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title} — Симулятор психолога</title><meta name="description" content="${description}"><link rel="canonical" href="${address}">
  <link rel="icon" type="image/png" sizes="48x48" href="${escape(base.pathname)}assets/favicon.png?v=b569218d1713">
  <meta property="og:type" content="website"><meta property="og:site_name" content="Симулятор психолога">
  <meta property="og:title" content="${previewTitle}"><meta property="og:description" content="${description}">
  <meta property="og:url" content="${address}"><meta property="og:image" content="${image}">
  <meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${title}. ${joke}"><meta name="twitter:card" content="summary_large_image">
  <link rel="stylesheet" href="${escape(base.pathname+shareCSS)}"></head>
  <body><main class="share-landing">
    <article class="shared-award" aria-labelledby="award-title">
      <img class="shared-art" src="${escape(base.pathname)}assets/achievements/thumbs/${card.id}.webp" width="420" height="420" alt="">
      <header class="shared-heading"><p>Достижение в игре «Симулятор психолога»</p><h1 id="award-title">${title}</h1></header>
      <div class="shared-copy"><p class="shared-quote">${joke}</p><p class="shared-condition">${escape(card.condition)}</p>${count ? `<p class="shared-tally">${escape(count)}</p>` : ''}</div>
      <a class="primary shared-play" href="${escape(base.pathname)}">Перейти к игре <span aria-hidden="true">→</span></a>
    </article></main></body></html>`;
  return new Response(request.method==='HEAD'?null:page,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-cache'}});
}

export default {
  async fetch(request,env) {
    const url = new URL(request.url);
    const basePath = env.BASE_PATH ?? '/';
    if (!url.pathname.startsWith(basePath)) return new Response('Not found',{status:404});
    const path = url.pathname.slice(basePath.length);
    if (!path.startsWith('api/comparison/')) {
      if (path.startsWith('a/')) return sharedAchievement(request,url,basePath,path.slice(2));
      if (path === '' || path === 'index.html') {
        if(url.searchParams.has('achievement')) return sharedAchievement(request,url,basePath,url.searchParams.get('achievement'),true);
        return new Response(request.method === 'HEAD' ? null : html,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-cache'}});
      }
      if (!env.ASSETS) return new Response('Not found',{status:404});
      if (basePath === '/') return env.ASSETS.fetch(request);
      url.pathname = '/'+path;
      return env.ASSETS.fetch(new Request(url,request));
    }
    if (request.method !== 'POST') return json({error:'method'},405);
    if (request.headers.get('origin') && request.headers.get('origin') !== url.origin) return json({error:'origin'},403);
    if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') ?? '')) return json({error:'content-type'},415);
    const action = path.slice('api/comparison/'.length);
    if (!['meeting','exclude','summary','outcomes','feedback','events'].includes(action)) return json({error:'route'},404);
    let input, packet, rows, feedback, events;
    try {
      input = await readBody(request);
      requireInput(input && typeof input === 'object');
      if (action === 'feedback') feedback = validatedFeedback(input);
      if (action === 'events') events = validateEvents(input);
      if (action === 'meeting') packet = validatedMeeting(input);
      if (action === 'exclude') requireInput(validRun(input.run));
      if (action === 'summary') rows = validateRows(input);
      if (action === 'outcomes') {
        rows = validateRows({...input,run:null});
        requireInput(rows.length <= 3 && rows.every(row => row.node.endsWith('-ending')));
      }
    } catch { return json({error:'input'},400); }
    try {
      if (action === 'outcomes') return json({samples:await summary(env.DB,null,rows,1)});
      if (action === 'summary') return json({samples:await summary(env.DB,input.run,rows)});
      if (action === 'feedback') await recordFeedback(env.DB,feedback);
      else if (action === 'events') await recordEvents(env.DB,input.run,input.version,events);
      else if (action === 'exclude') await excludeRun(env.DB,input.run);
      else await storeMeeting(env.DB,packet);
      return json({ok:true});
    } catch (error) {
      console.error('Comparison database request failed',action,error.name);
      return json({error:'unavailable'},503);
    }
  }
};
