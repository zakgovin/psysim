import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {apply,fresh,DATA} from '../dist/engine.js';
import {achievementCatalogue,earnedAchievements,achievementURL,achievementShareText,achievementShareLinks,shareAchievement} from '../dist/achievements.js';
import '../scripts/build.mjs';
const {default:worker}=await import('../dist/server/index.js');
const catalogue=achievementCatalogue(DATA);
assert.equal(new Set(catalogue.map(card=>card.id)).size,catalogue.length);
for(const card of catalogue){
  const image=readFileSync(new URL('../dist/client/assets/achievements/'+card.id+'.jpg',import.meta.url));
  assert.deepEqual([...image.subarray(0,2)],[255,216]);
  const thumb=readFileSync(new URL('../dist/client/assets/achievements/thumbs/'+card.id+'.webp',import.meta.url));
  assert.equal(thumb.toString('ascii',8,12),'WEBP');
  for(const [id,moves] of Object.entries(card.moves??{})){
    const node=DATA.nodes.find(n=>n.id===id);
    for(const move of moves)assert.ok(node?.choices.some(c=>c.id===move),id+'/'+move);
  }
}
async function reachFinal(seed,skill,onlyLast=false,overrides={}){
  const fixtures=JSON.parse(readFileSync(new URL('./fixtures.json',import.meta.url)));
  let s=apply(fresh(),{type:'setup',name:'Имя для проверки',gender:'female'});
  s.tutorial.stage='done';
  for(const stage of fixtures.find(c=>c.seed===seed).stages){
    const purchases=onlyLast ? (stage.meeting==='V3'?[skill]:[]) : stage.purchases;
    for(const id of purchases)s=apply(s,{type:'buy',id});
    s=apply(s,{type:'start'});
    while(s.active) {
      const a=s.active;
      if(a.phase==='choice'){
        const node=DATA.nodes.find(n=>n.id===a.node);
        const trained=skill && node.choices.find(c=>c.when?.['skill_'+skill] && a.options.includes(c.id));
        const planned=stage.picks[a.node];
        s=apply(s,{type:'choose',id:overrides[a.node] ?? trained?.id ?? (a.options.includes(planned)?planned:a.options[0])});
      }
      else {a.index=Math.max(0,a.queue.length-1);s=apply(s,{type:'next'});}
    }
    assert.equal(earnedAchievements(s,DATA).length,0);
    s=apply(s,{type:'dismissReceipt'});
  }
  return s;
}
const result=await reachFinal(56,'scaling');
const earned=earnedAchievements(result,DATA),scale=earned.find(c=>c.skill==='scaling');
assert.ok(scale.used>=3);assert.equal(scale.offered,scale.used);
assert.deepEqual(result.comparison.meetings.A3.decisions.filter(d=>d.choice==='scaling').map(d=>d.node),['A3-14','A3-19']);
assert.ok(earned.length>1);
const single=earnedAchievements(await reachFinal(46,'scaling',true),DATA).find(c=>c.skill==='scaling');
assert.equal(single.used,1);assert.equal(single.offered,1);
// Vera can use the same opportunity immediately or after an ordinary question about her pause.
for (const approach of [{}, {'V3-03':'pause'}]) {
  const finished=await reachFinal(46,'observation',true,approach);
  const award=earnedAchievements(finished,DATA).find(card=>card.skill==='observation');
  assert.deepEqual([award.used,award.offered],[1,1]);
}
const declined=await reachFinal(46,'observation',true,{'V3-03':'pause','V3-03P':'continue'});
assert.ok(!earnedAchievements(declined,DATA).some(card=>card.skill==='observation'));
const legacy=structuredClone(result);delete legacy.comparison;
assert.deepEqual(earnedAchievements(legacy,DATA),earned);
legacy.sceneCheckpoints=[];
assert.equal(earnedAchievements(legacy,DATA)[0].id,'last-appointment');
const missed=structuredClone(result);
const d=Object.values(missed.comparison.meetings).flatMap(m=>m.decisions).find(d=>d.options.includes('scale')&&d.choice==='scale');
d.choice=d.options.find(id=>id!=='scale');
assert.ok(!earnedAchievements(missed,DATA).some(c=>c.skill==='scaling'));
const noCourses=await reachFinal(0);
assert.ok(!earnedAchievements(noCourses,DATA).some(c=>c.skill));
for(const card of catalogue) {
  const link=achievementURL(card,'https://fixture.example');
  const request=()=>new Request(link);
  const page=await worker.fetch(request(),{});assert.equal(page.status,200);
  const markup=await page.text();
  assert.ok(markup.includes('property="og:title" content="Достижение «'+card.title+'»"'));
  assert.ok(markup.includes('/assets/achievements/'+card.id+'.jpg'));
  assert.ok(markup.includes('property="og:description" content="'+card.earned+' '+card.invite+'"'));
  assert.ok(markup.includes('name="twitter:card" content="summary_large_image"'));
  assert.ok(markup.includes('<h1 id="award-title">'+card.title+'</h1>'));
  assert.ok(markup.includes('<p class="shared-condition">'+card.condition+'</p>'));
  assert.ok(!markup.includes('download') && !markup.includes('Сохранить картинку'));
  assert.ok(!markup.includes('<p>'+card.metric));
  assert.ok(markup.includes('href="/"'));assert.ok(!markup.includes(result.profile.name));
  assert.ok(!link.includes(result.comparison.run));assert.ok(!markup.includes('app.js'));
}
const tuesday=catalogue.find(card=>card.id==='one-example');
assert.deepEqual(tuesday.joke.split('\n'),['— У меня так каждый день.','— Тогда вторник подойдёт?']);
const origin='https://fixture.example';
for (const slug of ['one-example/0-9','one-example/4-3','one-example/4-9/more','skill-scaling/1-2']) {
  assert.equal((await worker.fetch(new Request(origin+'/a/'+slug),{})).status,404);
}
const site = origin+'/psysim/';
const mounted = {BASE_PATH:'/psysim/'};
const mountedLink = achievementURL(scale,site+'index.html?old=yes');
assert.equal(mountedLink,site+'a/'+scale.id+'/'+scale.used+'-'+scale.offered);
const mountedPage = await worker.fetch(new Request(mountedLink),mounted);
assert.equal(mountedPage.status,200);
const mountedHTML = await mountedPage.text();
assert.ok(mountedHTML.includes('href="/psysim/"'));
assert.ok(mountedHTML.includes('Применений приёма — '+scale.used+' из '+scale.offered+'.'));
assert.ok(mountedHTML.includes('content="'+site+'assets/achievements/'+scale.id+'.jpg'));
assert.ok(mountedHTML.includes('property="og:url" content="'+mountedLink+'"'));
assert.ok(mountedHTML.includes('rel="stylesheet" href="/psysim/style.css?v='));
const oldLink=site+'?achievement='+scale.id+'&used='+scale.used+'&of='+scale.offered+'&art=4';
const previousCard=await worker.fetch(new Request(oldLink),mounted);
assert.equal(previousCard.status,200);
assert.equal(await previousCard.text(),mountedHTML);
assert.equal((await worker.fetch(new Request(site+'a/unknown'),mounted)).status,404);
const assetResponse = await worker.fetch(new Request(site+'style.css?v=123'),{
  ...mounted, ASSETS:{fetch:req=>new Response(req.url)}
});
assert.equal(await assetResponse.text(),origin+'/style.css?v=123');
assert.equal((await worker.fetch(new Request(origin+'/'),mounted)).status,404);
for(const query of ['achievement=unknown','achievement=skill-scaling&used=1&of=2','achievement=no-homework&used=5&of=5','achievement=last-appointment&used=8&of=8']){
  assert.equal((await worker.fetch(new Request(origin+'/?'+query),{})).status,404);
}
assert.equal((await worker.fetch(new Request(achievementURL(scale,origin),{method:'HEAD'}),{})).body,null);
for (const [gender,card,intro] of [
  ['male',scale,'Я прошёл прототип игры «Симулятор психолога» и получил это достижение:'],
  ['female',single,'Я прошла прототип игры «Симулятор психолога» и получила это достижение:']
]) {
  const url=achievementURL(card,site);
  const text=achievementShareText(url,gender);
  assert.deepEqual(text.split('\n'),[intro,url]);
  const links=Object.fromEntries(achievementShareLinks(text));
  const telegram=new URL(links.Telegram).searchParams;
  assert.equal([telegram.get('url'),telegram.get('text')].filter(Boolean).join('\n'),text);
  assert.ok(telegram.get('url')); // Telegram Desktop requires a nonempty first field.
  assert.equal(new URL(links.WhatsApp).searchParams.get('text'),text);
  const platform={share:async payload=>assert.deepEqual(payload,{text})};
  assert.equal(await shareAchievement(text,platform),'shared');
  assert.equal(await shareAchievement(text,{...platform,canShare:()=>false,clipboard:{writeText:s=>assert.equal(s,text)}}),'copied');
  assert.equal(await shareAchievement(text,{}),'manual');
}
let clipboardCalls=0;
const cancelledText=achievementShareText(achievementURL(single,site),'female');
assert.equal(await shareAchievement(cancelledText,{share(){throw new DOMException('cancel','AbortError');},clipboard:{writeText(){clipboardCalls++;}}}),'cancelled');
assert.equal(clipboardCalls,0);
console.log('Verified multiple earned cards, skill frequency, missing histories, link previews, native sharing, cancellation and fallback.');
