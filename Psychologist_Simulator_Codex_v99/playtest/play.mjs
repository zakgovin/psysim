import {existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {speakerName, DATA, apply, fresh, form, validSave, currentScreen, visibleChoices, dialogueReference, clientOutcomes} from './client/engine.js';
import {cardsFor, closing, endings} from './client/comparison.js';
import {characterFor} from './client/characters.js';
import {earnedAchievements} from './client/achievements.js';

const args = process.argv.slice(2);
let run = 'first';
if (args[0] === '--run') { args.shift(); run = args.shift(); }
if (!run || !/^[a-zA-Z0-9_-]{1,48}$/.test(run)) throw new Error('Имя прогона: латиница, цифры, «-» и «_».');
const [command = 'help',arg,arg2] = args;
const help = {
  new:'new "Имя" female|male — создать персонажа',
  status:'status — текущая реплика, выбор или кабинет',
  library:'library · read ID — посмотреть Библиотеку и прочесть заметку',
  answer:'answer ID — открыть разбор самопроверки в прочитанной заметке',
  methods:'methods — показать неизученные приёмы текущей сцены',
  notebook:'notebook [M|A|V] — сведения, известные персонажу игрока',
  training:'training · buy ID — доступные заметки и курсы покупаются между встречами',
  continue:'continue — продолжить знакомство с кабинетом или закрыть расчёт после приёма',
  start:'start — начать очередную встречу и прочесть до первого выбора',
  choose:'choose ID — выбрать ответ и прочесть все новые реплики до следующего выбора',
  transcript:'transcript — вывести журнал этого прохождения в формате JSONL',
  separate:'node play.mjs --run second new "Имя" male — начать отдельное прохождение'
};
const dir = fileURLToPath(new URL('./runs/v4/'+run+'/',import.meta.url));
const path = join(dir,'play.json');
const print = value => console.log(JSON.stringify(value,null,2));
const people = {M:'Марина',A:'Антон',V:'Вера'};
let game, journey;
function change(action) { game = apply(game,action); }
function guard(condition,message){if(!condition)throw new Error(message);}
function outside() {guard(!game.active,'Этот раздел доступен между встречами.');}
function visit(page) {
  if (!game.active && !game.tutorial[page+'Visited']) change({type:'tutorialVisit',page});
}
const renderText = t => form(t || '',game.profile.gender);
function shown(line) {
  const character = characterFor(game.active);
  return {ref:dialogueReference(game),speaker:speakerName(line?.speaker,game),
    text:renderText(line?.text),...(character?{image:'client/'+character.src.replace(/^\.\//,'')}: {})};
}
function methodOptions() {
  return visibleChoices(game).map(({choice,course,locked})=>({
    id:choice.id,label:renderText(choice.label),...(course ? {course:course.title,locked} : {})
  }));
}
function screen() {
  if (game.active) {
    const a = game.active;
    if (a.phase !== 'choice') return {screen:'dialogue',...shown(currentScreen(game))};
    const all = methodOptions();
    const locked = all.filter(option=>option.locked);
    const folded = locked.length > 0;
    return {screen:'choice',...shown(a.context),options:folded ? all.filter(option=>!option.locked) : all,
      ...(folded ? {lockedMethods:{count:locked.length,command:'methods'}} : {})};

  }
  if (game.receipt) return {screen:'receipt',meeting:game.receipt.meeting,income:game.receipt.income,balance:game.balance,next:'continue'};
  if (game.completed.length === DATA.order.length) {
    const outcomes = clientOutcomes(game).map(({meeting,achieved,detail})=>({
      client:people[meeting[0]],meeting,achieved,detail,ending:endings[meeting][closing(meeting,game.history[meeting])]
    }));
    return {screen:'end',clients:outcomes.filter(c=>c.achieved).length,totalClients:outcomes.length,
      note:DATA.endingNote,outcomes,
      decisions:cardsFor(game,DATA).map(({meeting,node,choice,title,label})=>({meeting,node,choice,title,label:renderText(label)})),
      achievements:earnedAchievements(game,DATA).map(({id,title,joke,condition,used,offered})=>({id,title,joke,condition,used,offered})),
    };
  }
  const stage = game.tutorial.stage;
  if (stage!=='done') return {screen:'tutorial',balance:game.balance,text:stage==='library'?
    'Клиент будет через три часа. Освежу пока знания.':'Теперь загляну в Блокнот. Там записано, что клиенты рассказали при назначении встреч.',
    next:game.tutorial[stage+'Visited']?'continue':stage};
  const m = DATA.order[game.completed.length];
  return {screen:'office',balance:game.balance,completed:game.completed.length,nextMeeting:m,client:people[m[0]],next:'start'};
}
function scenesUntilChoice() {
  const lines = [];
  while (game.active && game.active.phase!=='choice') {
    const ref = shown(currentScreen(game));
    lines.push(ref);
    change({type:'next'});
  }
  const now = screen();
  journey.push(...lines,now);
  return {lines,now};
}
function unlockAfter(count) {
  const meeting=DATA.order[count-1];
  const name={M:'Мариной',A:'Антоном',V:'Верой'}[meeting[0]];
  return 'После '+['первой','второй','третьей'][Number(meeting[1])-1]+' встречи с '+name;
}
function catalogue(items,owned) {
  return items.map(x=>({id:x.id,title:x.title,description:x.application,
    ...(game.completed.length<x.unlock_after_sessions ? {unlock:unlockAfter(x.unlock_after_sessions)} : {}),
    price:x.price,
    availableAfter:x.unlock_after_sessions,available:game.completed.length>=x.unlock_after_sessions,
    owned:owned.includes(x.id),...(game.reading[x.id]?.read?{read:true}:{})}));
}
function act() {
  if (command === 'new') {
    guard(!game,'В этом прогоне уже есть персонаж. Используйте другое имя после --run.');
    guard(arg && ['male','female'].includes(arg2),'Пример: node play.mjs new "Саша" female');
    game=fresh();journey=[];
    change({type:'setup',name:arg,gender:arg2});
    journey.push({action:'new',profile:game.profile},screen());return screen();
  }
  guard(game,'Сначала создайте персонажа командой new.');
  if(command==='status') return screen();
  if(command==='methods') {
    guard(game.active?.phase==='choice','Список приёмов доступен во время выбора.');
    return {options:methodOptions().filter(option=>option.locked)};
  }
  if(command==='library') {outside();visit('library');return {notes:catalogue(DATA.library,game.ownedNotes),next:game.tutorial.stage==='library'?'continue':undefined};}
  if(command==='training') {outside();visit('training');return {balance:game.balance,courses:catalogue(DATA.courses,game.courses)};}
  if(command==='notebook') {
    if(arg)guard(Object.hasOwn(people,arg),'Укажите M, A или V.');
    visit('notebook');return {entries:game.notebook.filter(n=>!arg || n.client===arg).map(n=>({client:people[n.client],meeting:n.meeting,text:renderText(n.text)})),next:game.tutorial.stage==='notebook'?'continue':undefined};
  }
  if(command==='read' || command==='answer') {
    outside();guard(game.ownedNotes.includes(arg),'Заметка ещё не открыта.');
    const n=DATA.library.find(x=>x.id===arg);
    const check=n.sections.find(section=>section.title==='Самопроверка и задание');
    if(command==='answer') {
      guard(game.reading[arg]?.read && check,'Сначала прочтите заметку командой read ID.');
      return {title:n.title,answer:check.paragraphs.at(-1)};
    }
    change({type:'read',id:arg});
    const sections=n.sections.map(section=>section!==check ? section : {
      title:section.title,paragraphs:section.paragraphs.slice(0,-1),showAnswer:'answer '+arg
    });
    return {title:n.title,intro:n.body,sections,sources:n.sources.map(k=>DATA.sources[k])};
  }
  if(command==='buy') {change({type:'buy',id:arg});return {bought:arg,balance:game.balance};}
  if(command==='continue') {
    if(game.receipt)change({type:'dismissReceipt'});
    else {guard(game.tutorial.stage!=='done','В кабинете начните очередную встречу командой start.');change({type:'tutorialNext'});}
    return screen();
  }
  if(command==='start') {change({type:'start'});journey.push({action:'start',meeting:game.active.meeting});return scenesUntilChoice();}
  if(command==='choose') {
    guard(game.active?.phase==='choice','Сейчас игра не ожидает выбора ответа.');
    const option=screen().options.find(o=>o.id===arg && !o.locked);guard(option,'Выберите доступный ID из текущего списка.');
    const ref=dialogueReference(game);change({type:'choose',id:arg});
    journey.push({action:'choose',ref,...option});return scenesUntilChoice();
  }
  throw new Error('Неизвестная команда. Список команд: node play.mjs help');
}
function main() {
  if(command==='help')return print(help);
  mkdirSync(dir,{recursive:true});
  const lock=join(dir,'busy');
  try {mkdirSync(lock);}catch(e){if(e.code==='EEXIST')throw new Error('К этому прогону уже обращается другая команда.');throw e;}
  try {
    if(existsSync(path)) {
      const stored=JSON.parse(readFileSync(path,'utf8'));({game,journey}=stored);
      guard(validSave(game),'Не удалось проверить сохранение.');
    }
    if(command==='transcript'){
      guard(game,'Этот прогон ещё не начат.');for(const row of journey)console.log(JSON.stringify(row));return;
    }
    const original=game?.revision;
    const output=act();
    const visited=['notebook','library','training','methods','answer'].includes(command);
    if(!['new','start','choose','status'].includes(command) && (original!==game.revision || visited)){
      const row={action:command,...(arg ? {id:arg} : {})};
      if(command==='continue') row.now=output;
      if(command==='methods') Object.assign(row,{ref:dialogueReference(game),options:output.options});
      journey.push(row);
    }
    if(original!==game.revision || visited){
      const temporary=join(dir,'play.tmp');
      writeFileSync(temporary,JSON.stringify({game,journey}));
      renameSync(temporary,path);
    }
    print(output);
  } finally {rmSync(lock,{recursive:true,force:true});}
}
try {main();}catch(e){console.error(e.message);process.exitCode=1;}
