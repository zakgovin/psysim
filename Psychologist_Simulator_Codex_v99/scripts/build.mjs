import {mkdir,readFile,readdir,copyFile,writeFile} from 'node:fs/promises';
import {reportPages,reasons,generalReasons} from '../dist/playtest.js';
import {achievementCatalogue,achievementImage} from '../dist/achievements.js';
import story from '../dist/story.js';
import {cohort, concertCohort, previousCohort, previousConcertCohort, legacyAntonHighlight, recordedHighlights, endings, minPeers} from '../dist/comparison.js';

const dist = new URL('../dist/',import.meta.url);
const url = name => new URL(name,dist);
await mkdir(url('server/'),{recursive:true});
await mkdir(url('client/'),{recursive:true});
for (const name of await readdir(dist)) {
  if (/\.(?:html|js|css)$/.test(name)) await copyFile(url(name),url('client/'+name));
}
const catalog = Object.fromEntries(story.nodes.filter(n => n.choices.length).map(n => [n.id,n.choices.map(c=>c.id)]));
const html = await readFile(url('index.html'),'utf8');
const sceneIds = story.nodes.map(n=>n.id), noteIds = story.library.map(n=>n.id), courseIds = story.courses.map(c=>c.id);
const shareCards=Object.fromEntries(achievementCatalogue(story).map(card=>{
  const {id,title,condition,joke,metric,earned,invite}=card;
  const max=card.skill ? story.nodes.filter(node=>!node.continuesSkillFrom && node.choices.some(choice=>choice.when?.[card.flag]===true)).length
    : card.moves ? new Set(Object.keys(card.moves).map(node=>node.slice(0,2))).size : story.order.length;
  return [id,{id,title,condition,joke,metric,earned,invite,image:achievementImage(card),max,kind:card.skill?'skill':card.moves?'style':'completion'}];
}));
const shareCSS=html.match(/<link rel="stylesheet" href="\.\/([^"]+)"/)[1];
const bindings = {shareCards,shareCSS,reportPages,reasons,generalReasons,sceneIds,noteIds,courseIds,catalog,cohort,concertCohort,previousCohort,previousConcertCohort,legacyAntonHighlight,recordedHighlights,endings,minPeers,html};
const header = Object.entries(bindings).map(([key,value])=>'const '+key+' = '+JSON.stringify(value)+';').join('\n');
const worker = await readFile(new URL('../worker/api.js',import.meta.url),'utf8');
await writeFile(url('server/index.js'),header+'\n'+worker);
await copyFile(new URL('../worker/feedback-inbox.mjs',import.meta.url),url('server/feedback-inbox.mjs'));
