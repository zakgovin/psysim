import {earnedAchievements,achievementURL,achievementShareText,achievementShareLinks,shareAchievement} from './achievements.js?v=f4e2e92e0969';
import {followups,purchaseQuestion,purchaseLabels,reviewQuestion,reasons,generalReasons,reportPages,trackScreen,playtestEvents} from './playtest.js?v=a22229618d93';
import {cohort,endingRow} from './comparison.js?v=c0dc421056b2';
import {comparisonSync,requestComparison} from './comparison-sync.js?v=c8b7080110e9';
import {characterFor} from './characters.js?v=96ecd5ef5edb';
import {speakerName, DATA,apply,fresh,validSave,currentScreen,visibleChoices,groupReplies,clientOutcomes,form,migrate,dialogueReference} from './engine.js?v=c2c890271098';
const KEY='cabinet.prototype.save.v4',app=document.querySelector('#app'),modal=document.querySelector('#modal');
const localTools=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
let save,view='home',problem='',noteClient='M',modalReturn=null,noteId=null,resetTarget='';
// Only the last screens actually displayed belong in a report about a branch.
let trail=[], trailKey='', trailRevision=-1, feedback=null, eventTimer=null;
function keepScreen(active, current, replies) {
  const key='cabinet.trail/'+(save.comparison?.run ?? 'legacy')+'/'+active.meeting;
  if (key!==trailKey) {
    trail=[];trailRevision=-1;trailKey=key;
    try {
      const data=JSON.parse(sessionStorage.getItem(key) ?? 'null');
      if (data?.revision<=save.revision && data.revision>=save.revision-1 && Array.isArray(data.trail)) {
        trail=data.trail;trailRevision=data.revision;
      }
    } catch {}
  }
  const screen={node:active.node,ref:dialogueReference(save),choice:active.pending ?? null,
    speaker:current?.speaker ?? 'Интерфейс',text:form(current?.text ?? '',save.profile.gender),
    options:replies.map(row => row.choice.id)};
  if (save.revision<trailRevision) trail=[];
  trail=trackScreen(trail,screen);trailRevision=save.revision;
  try {sessionStorage.setItem(key,JSON.stringify({revision:trailRevision,trail}));} catch {}
}
function stageMilestones(events) {
  if (!events.length || !save.comparison || save.comparison.excluded) return;
  try {
    sharedStats.events(save.comparison,cohort,events);
    if (!eventTimer) eventTimer=setTimeout(()=>{eventTimer=null;void sharedStats.flush();},12000);
  } catch {}
}
function feedbackOrigin() {
  if (view !== 'home') return view;
  if (save.active) return 'session';
  if (save.receipt) return 'receipt';
  return save.completed.length===9 ? 'final' : 'home';
}
function surveyStage() {
  const meeting=save.active?.meeting ?? save.receipt?.meeting;
  if(meeting) {
    const ordinal=['первой','второй','третьей'][Number(meeting[1])-1];
    const client={M:'Мариной',A:'Антоном',V:'Верой'}[meeting[0]];
    return `${save.receipt?'После':'Во время'} ${ordinal} встречи с ${client}`;
  }
  if(save.completed.length===DATA.order.length) return 'Прохождение завершено';
  if(save.completed.length) return 'Между встречами';
  return save.tutorial.stage==='done'?'Перед первой встречей':'Знакомство с кабинетом';
}
function feedbackDraft(kind) {
  const back=view, origin=feedbackOrigin();
  const context=kind==='issue' && origin==='session' ? structuredClone(trail) : [];
  return {id:crypto.randomUUID(),kind,back,origin,context,run:save.comparison?.run ?? null,
    windowY:window.scrollY,workspaceY:app.querySelector('.workspace')?.scrollTop,
    version:cohort,testRun:!!save.comparison?.excluded,completed:save.completed.length,
    survey:kind==='survey'?{name:save.profile.name,stage:surveyStage()}:null,
    purchase:null,reason:null,detail:'',review:'',sending:false};
}
function openFeedback(kind) {
  const back=routeFor(view,noteId);feedback=feedbackDraft(kind);visit('feedback');
  history.replaceState({...history.state,feedbackBack:back,feedbackKind:kind},'');render();window.scrollTo(0,0);
  document.getElementById('feedback-title')?.focus({preventScroll:true});
}
function leaveFeedback(draft,submitted=false) {
  if (draft!==feedback) return;
  visit(draft.back,history.state?.feedbackBack?.id ?? null);feedback=null;render();
  document.querySelector(draft.kind==='issue'?'[data-issue]':'[data-survey]')?.focus({preventScroll:true});
  window.scrollTo(0,draft.windowY ?? 0);
  const workspace=app.querySelector('.workspace');
  if (workspace) workspace.scrollTop=draft.workspaceY ?? 0;
  if (submitted) toast(draft.kind==='issue'?'Сообщение отправлено':'Спасибо за отзыв!');
}
function feedbackForm(d) {
  const issue=d.kind==='issue';
  const radios=(name,choices,value)=>Object.entries(choices).map(([k,v])=>
    `<label><input type="radio" name="${name}" value="${k}" ${value===k?'checked':''}> ${esc(v)}</label>`).join('');
  const field=(key,title,max)=>`<label class="feedback-field" ${key==='detail'&&!issue&&!d.purchase?'hidden':''}><span>${esc(title)}</span><textarea name="${key}" maxlength="${max}" rows="3">${esc(d[key])}</textarea></label>`;
  return `<form id="playtest-form"><fieldset><legend>${issue?'Что случилось?':purchaseQuestion}</legend><div class="feedback-radios${issue?' issue-reasons':''}">
      ${issue?radios('reason',d.origin==='session'?reasons:generalReasons,d.reason):radios('purchase',purchaseLabels,d.purchase)}</div></fieldset>
    ${field('detail',issue?'Комментарий, если хотите':followups[d.purchase] ?? '',2000)}
    ${issue?'':field('review',reviewQuestion,3000)}
    ${issue?'':`<small>В отзыве автор увидит ваше игровое имя и этап прохождения${d.origin==='final'?', а также итоги игры':''}.</small>`}
    <p class="quiet" role="status" data-feedback-status>${esc(d.status ?? '')}</p>
    <button type="submit" class="primary" ${d.sending?'disabled':''}>${issue?'Отправить и вернуться':'Отправить отзыв'}</button></form>`;
}
function feedbackPage() {
  const issue=feedback.kind==='issue';
  const last=feedback.context.at(-1);
  const backLabel={session:'К разговору',home:'В кабинет',settings:'К настройкам',final:'К итогам',receipt:'К итогам встречи'}[feedback.origin] ?? 'Назад';
  shell(`<section class="reading-column feedback-page"><button type="button" class="secondary" data-feedback-back>${backLabel}</button>
    <h1 tabindex="-1" id="feedback-title">${issue?'Сообщить о проблеме':'Отзыв об игре'}</h1>
    ${issue && last?.text ? `<blockquote>${esc(last.text)}</blockquote><p class="quiet">К сообщению приложим эту и несколько предыдущих реплик.</p>`:''}
    ${feedbackForm(feedback)}</section>`);
  bindFeedback(feedback,false);
}
function bindFeedback(d,inline){
  const issue=d.kind==='issue';
  const formEl=document.querySelector('#playtest-form');
  if(!inline) document.querySelector('[data-feedback-back]').onclick=()=>leaveFeedback(d);
  formEl.oninput=e=>{
    const {name,value}=e.target;
    if (!['detail','review','reason','purchase'].includes(name)) return;
    d[name]=value;
    if (name==='purchase') {
      const field=formEl.elements.detail.closest('label');
      field.hidden=false;field.querySelector('span').textContent=followups[value];
      // Keep separate drafts if the player tries different answers.
      const drafts=d.drafts ??= {};
      if (d.priorPurchase) drafts[d.priorPurchase]=formEl.elements.detail.value;
      formEl.elements.detail.value=d.detail=drafts[value] ?? '';d.priorPurchase=value;
    }
  };
  formEl.onsubmit=async e=>{
    e.preventDefault();if(d.sending)return;
    const status=formEl.querySelector('[data-feedback-status]');
    const formData=new FormData(formEl);
    const read=k=>String(formData.get(k) ?? '').trim();
    const body={id:d.id,kind:d.kind,version:d.version,run:d.run,completed:d.completed,testRun:d.testRun,
      purchase:read('purchase')||null,reason:read('reason')||null,detail:read('detail'),review:read('review'),context:d.context,page:d.origin};
    if(!issue) body.survey=d.survey;
    if (!(issue?(body.reason||body.detail):(body.purchase||body.detail||body.review))) {
      status.textContent=issue?'Выберите причину или напишите комментарий.':'Выберите ответ или напишите пару слов.';return;
    }
    d.sending=true;formEl.querySelector('[type=submit]').disabled=true;
    status.textContent='Отправляем…';
    try {
      await requestComparison('feedback',body);
      if(inline){
        d.sent=true;
        try {localStorage.setItem('cabinet.final-review/'+d.run, 'sent');} catch {}
        if (formEl.isConnected) formEl.replaceWith(reviewThanks());
      } else if(view==='feedback' && feedback===d)leaveFeedback(d,true);
    } catch {
      d.status='Не удалось отправить. Текст остался в форме. Попробуйте ещё раз.';
      status.textContent=d.status;formEl.querySelector('[type=submit]').disabled=false;
    } finally {d.sending=false;}
  };
}

const people={M:{name:'Марина',full:'Марина Соколова',age:29,initial:'М',portrait:null},A:{name:'Антон',full:'Антон Белов',age:42,initial:'А',portrait:null},V:{name:'Вера',full:'Вера Лебедева',age:35,initial:'В',portrait:null}};
const icons={
  scaling:'M3 9h18v9H3z M6 9v5 M9 9v3 M12 9v5 M15 9v3 M18 9v5',
  exceptions:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z M15 15l6 6 M10 6.5l1.1 2.4 2.4 1.1-2.4 1.1-1.1 2.4-1.1-2.4L6.5 10l2.4-1.1z',
  values:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M15.7 7.5l-2.2 6.2-5.2 2.8 2.2-6.2z M10.5 10.3l3 3.4',
  ambivalence:'M12 21v-4c0-5-7-5-7-12 M2 8l3-4 4 3 M12 17c0-5 7-5 7-12 M15 7l4-3 3 4',
  episodes:'M2 5h8v12H2z M14 7h8v12h-8z M4.5 9H8 M4.5 12H7 M16.5 11H20 M16.5 14H19',
  observation:'M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  lock:'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5zM12 14v3',settings:'M4 7h16M4 17h16M8 4v6M16 14v6',home:'M3 10 12 3l9 7M5 9v12h14V9M9 21v-8h6v8',book:'M12 5v16M12 5C9 2 4 3 3 4v15c3-2 7-1 9 2 2-3 6-4 9-2V4c-1-1-6-2-9 1',notes:'M6 3h14v18H6zM3 7h5M3 12h5M3 17h5M11 8h5M11 12h5',study:'m2 9 10-5 10 5-10 5L2 9M6 12v5c4 3 8 3 12 0v-5M22 9v7',arrow:'M4 12h16m-6-6 6 6-6 6',close:'m6 6 12 12M18 6 6 18',type:'M3 5h12M9 5v15M16 12h6M19 12v8'};
const icon=(k,cssClass='')=>`<svg${cssClass ? ` class="${cssClass}"` : ''} viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]||icons.arrow}"/></svg>`;
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=x=>new Intl.NumberFormat('ru-RU').format(x)+' ₽';
const speech=x=>esc(form(x,save.profile?.gender||'male'));
const helpText={
 library:'Короткие заметки о работе с человеком. Читать и возвращаться к ним можно между встречами. Во время консультации Библиотека недоступна. Чтобы открыть заметку, нажмите на её название, описание или саму карточку.',
 training:'Обучение открывает новые варианты ответа. Замок рядом с ответом показывает, какой курс нужно пройти. Как применить приём, решаете вы.',
 notebook:'Здесь я сохраняю то, что клиенты рассказали при назначении встречи и во время разговора. Во время консультации смогу сюда заглянуть.'
};
const helpNames={library:'Библиотека',training:'Обучение',notebook:'Блокнот'};
const helpButton=key=>`<button class="help-button" data-help="${key}" aria-label="Подсказка: ${helpNames[key]}">?</button>`;
const pageHead=(title,key)=>`<div class="page-head section-heading"><h1>${esc(title)}</h1>${helpButton(key)}</div>`;
function showHelp(key){openModal(helpNames[key],`<p>${helpText[key]}</p>`);}
function load() {
  const raw=localStorage.getItem(KEY);
  if (!raw) return fresh();
  const parsed=JSON.parse(raw);
  if (!validSave(parsed)) throw Error('Сохранение не соответствует этой версии игры. Оно сохранено без изменений.');
  const loaded=migrate(parsed);
  if (!localTools && loaded.settings?.developer) loaded.settings.developer=false;
  return loaded;
}
try{save=load();}catch(e){save=null;problem=e.message;}
let sharedStats;
try {sharedStats=comparisonSync(window.localStorage,()=>save?.comparison?.run);} catch {}
function syncReports() {
  try {sharedStats.stage(save);void sharedStats.flush();} catch {}
}
window.addEventListener('online',()=>{syncReports();showOutcomeStats(true);});
document.addEventListener('visibilitychange',syncReports);
function dispatch(action,revision=save?.revision){
  if(!save||revision!==save.revision)return;
  try{
    const disk=localStorage.getItem(KEY);if(disk&&JSON.parse(disk).revision!==save.revision){save=load();closeModal();view='home';render();toast('Прогресс обновлён из другой вкладки.');return;}
    const previous=save;
    if (action.type==='reset') { try {sharedStats.stage(previous);} catch {} }
    const next=apply(save,action);localStorage.setItem(KEY,JSON.stringify(next));save=next;problem='';
    if(action.type==='reset' || action.type==='resetScene'){trail=[];trailRevision=-1;try{sessionStorage.removeItem(trailKey);}catch{}trailKey='';}
    if (action.type==='reset') { noteClient='M'; finalSurvey=null; }
    if (action.type==='start' || action.type==='setup' || action.type==='reset' || action.type==='resetScene' || !!previous.active!==!!next.active) {
      history.replaceState({psysim:routeFor('home')},'',action.type==='reset' ? location.pathname+location.search : undefined);
    }
    render();
    if (!previous.receipt && next.receipt) window.scrollTo({top:0,behavior:'instant'});
    stageMilestones(playtestEvents(previous,next,action));
    if (previous.completed.length!==next.completed.length || action.type==='resetScene' || action.type==='reset') syncReports();
    if (action.type==='reset' && previous.comparison) { try {sharedStats.forgetSent(previous.comparison.run);} catch {} }
  }catch(e){problem=e.name==='QuotaExceededError'?'Не удалось сохранить прогресс: в браузере нет свободного места. Действие не выполнено.':e.message;render();}
}
function toast(text){const t=document.querySelector('#toast');t.textContent=text;t.style.display='block';setTimeout(()=>{t.style.display='none';},3200);}
function navItem(v,label,i){return `<button class="nav ${(view===v||(view==='note'&&v==='library')||(view==='comparison'&&v==='home'))?'active':''}" data-view="${v}">${icon(i)}<span>${label}</span></button>`;}
function settingsNav(){return `<button class="nav ${['settings','reset'].includes(view)?'active':''}" data-settings>${icon('settings')}<span>Настройки</span></button>`;}
function navigation(){
  const betweenMeetings = save.active ? '' : navItem('library','Библиотека','book') + navItem('training','Обучение','study');
  return navItem('home','Кабинет','home') + betweenMeetings + navItem('notebook','Блокнот','notes') + settingsNav();
}
// This introduction belongs to the browser, independent of the current playthrough.
const reportIntroStorageKey='cabinet.report-intro-seen';
let reportIntroChecked=false,reportIntroOrigin=null;
function reportButton(origin) {
  if (origin!==reportIntroOrigin) reportIntroOrigin=null;
  if (origin!=='session' && !Object.hasOwn(reportPages,origin)) return '';
  if (!reportIntroChecked) {
    reportIntroChecked=true;
    let seen=false;
    try {
      seen=localStorage.getItem(reportIntroStorageKey)==='1';
      if (!seen) localStorage.setItem(reportIntroStorageKey,'1');
    } catch {} // In-memory state still prevents repeats if storage is unavailable.
    if (!seen) {
      reportIntroOrigin=origin;
      setTimeout(()=>{
        reportIntroOrigin=null;
        app.querySelector('[data-issue]')?.removeAttribute('data-intro');
      },2400);
    }
  }
  return `<div class="feedback-tabs"><button type="button" class="report-button" data-issue${reportIntroOrigin===origin?' data-intro':''} aria-label="Сообщить о проблеме"><span class="report-label" aria-hidden="true"><span>Сообщить о проблеме</span></span><span class="report-mark" aria-hidden="true">!</span></button></div>`;
}
function shell(body, finalTitle) {
  const active=!!save.active, nav=navigation();
  const alert=problem?`<div class="error" role="alert">${esc(problem)}</div>`:'';
  let header;
  if (finalTitle) {
    header=`<header class="final-heading"><h1 id="final-title">${esc(finalTitle)}</h1></header>${alert}`;
  } else {
    const balance=active?'':`<div class="topbar"><span class="balance">${money(save.balance)}</span></div>`;
    const issue=reportButton(feedbackOrigin());
    header=(balance||issue?`<div class="screen-tools">${balance}${issue}</div>`:'')+alert;
  }
  app.innerHTML=`<div class="shell ${active?'session':''} ${body.includes('vn-scene')?'novel':''}"><aside class="rail"><nav>${nav}</nav></aside><main class="workspace">${header}${body}</main><nav class="mobile-nav" aria-label="Основные разделы">${nav}</nav></div>`;
  bind();
}
function scene(){const character=characterFor(save.active);return `<div class="vn-scene" data-portrait-slot="${save.active?.meeting[0]||'room'}"><div class="scene-canvas"><picture><source media="(orientation: portrait)" srcset="./assets/office-portrait.webp"><img class="room-image" src="./assets/office.png" alt="Кабинет психолога: кресло у окна, книги и небольшой столик"></picture>${character?`<img class="client-sprite client-${character.id}" data-look="${esc(character.look)}" src="${character.src}" alt="${esc(character.alt)}">${character.phoneOnArmrest?'<img class="scene-phone" src="./assets/characters/phone-on-armrest.svg" alt="Телефон лежит на подлокотнике экраном вверх.">':""}`: ""}</div></div>`;}
// History remembers open pages only. The saved game owns the current reply and decisions.
function routeFor(page, id=null) {
  return {page, id, run:save?.comparison?.run ?? null, meeting:save?.active?.meeting ?? null};
}
function visit(page, id=null) {
  const target=routeFor(page,id), previous=history.state?.psysim;
  if (previous?.page!==page || previous.id!==id || previous.run!==target.run || previous.meeting!==target.meeting) {
    const parent=history.state?.from;
    if (page!=='feedback' && parent?.page===page && parent.id===id && parent.run===target.run && parent.meeting===target.meeting) {
      history.back();
    } else {
      history.pushState({psysim:target,from:previous},'');
    }
  }
  view=page;
  noteId=id;
}
function restorePage() {
  const route=history.state?.psysim;
  const valid=route && save?.profile && route.run===(save.comparison?.run ?? null)
    && route.meeting===(save.active?.meeting ?? null);
  const page=valid ? route.page : 'home';
  view=['home','notebook','settings','reset','library','training','note','feedback'].includes(page) ? page : 'home';
  if (!localTools && view==='reset') view='settings';
  if (save?.active && ['library','training','note'].includes(view)) view='home';
  noteId=view==='note' ? route.id : null;
  if (view==='note' && !save.ownedNotes.includes(noteId)) view='library';
  if (view==='notebook' && save.active) noteClient=save.active.meeting[0];
  if (view==='feedback') {
    const back=history.state?.feedbackBack;
    if (!feedback && back) {
      view=back.page==='reset' && !localTools ? 'settings' : back.page; noteId=back.id;
      feedback=feedbackDraft(history.state.feedbackKind==='survey' ? 'survey' : 'issue'); view='feedback';
    }
    if (!feedback) view='home';
  } else feedback=null;
  if (!valid || route.page!==view) history.replaceState({psysim:routeFor(view,noteId)},'');
}
window.addEventListener('popstate',()=>{
  closeModal();restorePage();render();window.scrollTo(0,0);
});
function goView(v){
  if (save.active && !['home','notebook','settings'].includes(v)) return;
  if (view === 'feedback') feedback=null;
  if (v === 'notebook' && view !== v && save.active) noteClient = save.active.meeting[0];
  visit(v);
  if (!save.active && ['library','notebook'].includes(v) && save.tutorial.stage !== 'done') {
    dispatch({type:'tutorialVisit',page:v});
  } else render();
  window.scrollTo(0,0);
}
function onboarding(){app.innerHTML=`<main class="onboarding"><div class="game-logo"><img src="./assets/logo-approved.webp" alt="Симулятор психолога" width="1774" height="887"></div><form class="setup-box" id="setup"><label for="name">Имя игрока</label><input id="name" name="name" type="text" maxlength="40" placeholder="Ваше имя" autocomplete="given-name" required><fieldset class="gender-field"><legend>Пол игрока</legend><div class="radio-group"><label><input type="radio" name="gender" value="male" checked>Мужской</label><label><input type="radio" name="gender" value="female">Женский</label></div></fieldset><p class="notice">Это игра с вымышленными персонажами и условностями. Она не даёт квалификации психолога. Для работы психологом необходимо высшее психологическое образование.</p><button class="primary" type="submit">Начать игру ${icon('arrow')}</button>${problem?`<p role="alert" class="error">${esc(problem)}</p>`:''}</form></main>`;document.querySelector('#setup').onsubmit=e=>{e.preventDefault();const f=new FormData(e.currentTarget);dispatch({type:'setup',name:f.get('name'),gender:f.get('gender')});window.scrollTo(0,0);};}

function home(){if(save.receipt){receipt();return;}if(save.completed.length===9){finalScreen();return;}const m=DATA.order[save.completed.length],p=people[m[0]],stage=save.tutorial.stage;let text,button;
if(stage==='library'){text='Клиент будет через три часа. Освежу пока знания.';button='<button class="choice" data-view="library">Посмотреть Библиотеку</button>';}
else if(stage==='notebook'){text='Теперь загляну в Блокнот. Там записано, что клиенты рассказали при назначении встреч.';button='<button class="choice" data-view="notebook">Открыть Блокнот</button>';}
else{text=save.completed.length===0?'Скоро моя первая встреча с Мариной. Пока есть время подготовиться.':`Следующая встреча — ${p.name}. Перед разговором могу вернуться к своим записям.`;button=`<button class="choice" data-start>Перейти к встрече</button>`;}
shell(`${scene()}<section class="vn-bottom"><div class="paper dialogue dialogue-psychologist"><p class="line">${text}</p></div><div class="choices">${button}</div></section>`);}
function replyButton({choice, course, locked}) {
  const courseLabel = locked ? `Нужен курс «${course.title}»` : course?.title;
  const method = courseLabel ? `<span class="choice-method">${locked ? icon('lock', 'course-lock') : ''}<span>${esc(courseLabel)}</span></span>` : '';
  const reference = save.settings.developer ? `<span class="choice-reference">${esc(choice.id)}</span>` : '';
  const control = locked ? 'disabled' : `data-choice="${esc(choice.id)}" aria-keyshortcuts="Space"`;
  return `<button class="choice" ${control}${course ? ` data-course="${esc(course.id)}"` : ''}>${course ? icon(course.id, 'skill-icon') : ''}<span class="choice-copy">${method}${speech(choice.label)}</span>${reference}</button>`;
}
function replyList(options) {
 const {available,locked} = groupReplies(options);
 return available.map(replyButton).join('')+
   (locked.length ? `<details class="locked-methods"><summary>Неизученные приёмы (${locked.length})</summary>${locked.map(replyButton).join('')}</details>` : '');
}
let leaveScreen;
function bindReplyScroll() {
  const panel=app.querySelector('.reply-panel');
  const scroller=panel.querySelector('.reply-scroll');
  const cue=panel.querySelector('.reply-scroll-cue');
  let frame=0;
  function update() {
    frame=0;
    // The cue has its own row. Ignore its height when deciding whether the list fits.
    const fits=scroller.scrollHeight<=panel.clientHeight+1;
    cue.hidden=fits || scroller.scrollHeight-scroller.clientHeight-scroller.scrollTop<=1;
  }
  function schedule() {
    if (!frame) frame=requestAnimationFrame(update);
  }
  const observer=new ResizeObserver(schedule);
  for (const element of [scroller,...scroller.children]) observer.observe(element);
  scroller.addEventListener('scroll',schedule,{passive:true});
  cue.onclick=()=>scroller.scrollBy({
    top:Math.max(1,Math.floor(scroller.clientHeight*0.8)),
    behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'
  });
  update();
  leaveScreen=()=>{
    observer.disconnect();
    cancelAnimationFrame(frame);
    scroller.removeEventListener('scroll',schedule);
  };
}
function session(){const a=save.active,line=currentScreen(save),opts=visibleChoices(save),isChoice=a.phase==='choice',current=isChoice?a.context:line;const psychologist=current?.speaker==='Психолог';
const speaker=psychologist?speakerName(current.speaker,save):current?.speaker==='Ремарка'?'':current?.speaker==='Интерфейс'?'':current?.speaker||'';
keepScreen(a,current,opts);
const dialogue=`<div class="paper dialogue${psychologist ? ' dialogue-psychologist' : ''}"><div class="speaker">${esc(speaker)}</div>${save.settings.developer?`<div class="dialogue-reference">${esc(dialogueReference(save))}</div>`:""}<p class="line" aria-live="polite">${speech(current?.text||'')}</p>${isChoice?'':`<footer class="dialogue-footer"><button class="primary" data-next aria-keyshortcuts="D ArrowRight Space">Далее ${icon('arrow')}</button></footer>`}</div>`;
const panel=isChoice ? `<section class="vn-bottom reply-panel">
  <div class="reply-scroll" id="reply-scroll">${dialogue}<div class="choices">${replyList(opts)}</div></div>
  <button type="button" class="reply-scroll-cue" aria-controls="reply-scroll" hidden>Варианты ниже <span aria-hidden="true">↓</span></button>
</section>` : `<section class="vn-bottom">${dialogue}</section>`;
shell(scene()+panel);
  if (a.node==='M1-01' && a.phase==='lines' && a.index===0) {
    const sprite=app.querySelector('.client-sprite');
    const sheet=app.querySelector('.vn-bottom');
    const next=sheet.querySelector('[data-next]');
    if (sprite && !sprite.naturalWidth) {
      sheet.style.visibility='hidden';next.disabled=true;
      // Show the entrance and its caption together. A missing image still lets the player proceed.
      sprite.decode().catch(()=>{}).then(()=>{sheet.style.visibility='';next.disabled=false;});
    }
  }
  if (isChoice) {
    bindReplyScroll();
    app.querySelector('[data-choice]')?.focus({preventScroll:true});
  }
}
function courseTitle(course) {
  return `<span class="course-title">${icon(course.id,'skill-icon')}<span>${esc(course.title)}</span></span>`;
}
const courseExamples = {
  scaling:'Предложите оценить готовность к разговору. Спросите, что человек уже может сделать на своей отметке и что изменится на один балл выше.',
  exceptions:'Попросите вспомнить конкретный раз, когда трудность оказалась чуть меньше. Вместе выясните, что тогда помогло и что сейчас устроено иначе.',
  values:'Предложите представить обычный день после выбора. Какие занятия человек хочет сохранить и чем за них готов поступиться?',
  ambivalence:'Попросите рассказать сначала о том, что хочется изменить, а затем о том, что важно сохранить. Уточните, верно ли вы услышали обе стороны.',
  episodes:'Возьмите два случая и восстановите их по шагам. В какой момент действия разошлись и что в этот момент уже было известно человеку?',
  observation:'Опишите конкретную паузу, жест или изменение голоса. Дайте человеку самому объяснить его значение или поправить вас.'
};
function unlockMeeting(count) {
 const id=DATA.order[count-1];
 const person={M:'Мариной',A:'Антоном',V:'Верой'}[id[0]];
 return 'После '+['первой','второй','третьей'][Number(id[1])-1]+' встречи с '+person;
}
function catalog(type){
 const books=type==='library';
 const items=books
   ? [...DATA.library.filter(note=>note.price===0), ...DATA.library.filter(note=>note.price!==0)]
   : DATA.courses;
 function card(n){const owned=(books?save.ownedNotes:save.courses).includes(n.id),available=save.completed.length>=n.unlock_after_sessions,readable=books&&owned;
 return `<article class="catalog-item ${available?'':'locked'} ${readable?'note-card':''}" ${readable?`data-note="${n.id}" role="button" tabindex="0" aria-label="${esc(n.title)}"`:''}><div>${books?(save.reading[n.id]?.read?'<span class="tag">Прочитано</span>':''):(owned?'<span class="tag">Обучение завершено</span>':'')}<h3>${books ? esc(n.title) : courseTitle(n)}</h3><p>${esc(!books && owned ? courseExamples[n.id] : n.application)}</p></div>${owned?(books?'':'<span class="status">Приём доступен</span>'):available?`<button class="secondary" data-buy="${n.id}" ${save.balance<n.price?'disabled':''}>${books?'Открыть':'Пройти'} за ${money(n.price)}</button>${save.balance<n.price?`<span class="quiet">Не хватает ${money(n.price-save.balance)}</span>`:''}`:`<span class="status">${unlockMeeting(n.unlock_after_sessions)}</span>`}</article>`;}
 const intro=books&&save.tutorial.stage==='library'?`<div class="paper tutorial-note"><p>${helpText.library}</p><button class="primary" data-tutorial-next>Заглянуть в Блокнот</button></div>`:!books&&!save.tutorial.trainingVisited?`<div class="paper tutorial-note"><p>${helpText.training}</p><button class="primary" data-training-intro>Понятно</button></div>`:'';
 shell(`<section class="reading-column">${pageHead(helpNames[type],type)}${intro}<div class="catalog">${items.map(card).join('')}</div></section>`);
}
function notebookHTML(client){const p=people[client],notes=save.notebook.filter(n=>n.client===client);const meetings=[...new Set(notes.map(n=>n.meeting))].reverse();return `<div class="tabs" role="group" aria-label="Клиенты">${Object.entries(people).map(([k,p])=>`<button class="tab ${client===k?'selected':''}" data-client="${k}" aria-pressed="${client===k}">${p.name}</button>`).join('')}</div><h2>${p.full}</h2>${notes.length?meetings.map(m=>`<section class="notes-group"><h3>${m[1]==='0'?'При записи на приём':'Встреча '+m[1]}</h3><ul>${notes.filter(n=>n.meeting===m).map(n=>`<li>${speech(n.text)}</li>`).join('')}</ul></section>`).join(''):'<p class="empty">Записей пока нет. Они появятся по мере разговора.</p>'}`;}
function notebookPage(){shell(`<section class="reading-column">${pageHead('Блокнот','notebook')}${notebookHTML(noteClient)}${save.tutorial.stage==='notebook'?`<div class="paper tutorial-note"><p>${helpText.notebook}</p><button class="primary" data-tutorial-next>Вернуться в кабинет</button></div>`:''}</section>`);document.querySelectorAll('[data-client]').forEach(b=>b.onclick=()=>{noteClient=b.dataset.client;notebookPage();});}
function receipt(){const p=people[save.receipt.meeting[0]];shell(`<section class="receipt"><p class="eyebrow">Встреча ${save.receipt.meeting[1]}. ${p.name}</p><h1>На сегодня всё.</h1><p class="intro">Разговор завершён. Записи остались в Блокноте.</p><div class="amount">+1 000 ₽</div><p class="quiet">Свободные средства после расходов на жизнь и работу.</p><div class="rule"></div><p class="quiet">Можно открыть заметки или пройти обучение перед следующей встречей.</p><button class="primary" data-receipt aria-keyshortcuts="D ArrowRight Space">${save.completed.length===9?'Завершить этап':'Вернуться в кабинет'} ${icon('arrow')}</button></section>`);}
function openShareDraft(text,vkUrl) {
  openModal(vkUrl?'Поделиться во ВКонтакте':'Текст публикации',`
    <label class="feedback-field">${vkUrl?'Скопируйте текст и вставьте его в запись ВКонтакте.':'Скопируйте текст в выбранное приложение.'}
      <textarea readonly rows="4">${esc(text)}</textarea></label>
    <div class="modal-actions"><button type="button" class="secondary" data-copy-draft>Скопировать текст</button>
      ${vkUrl?`<a class="primary" target="_blank" rel="noopener noreferrer" href="${esc(vkUrl)}">Открыть ВКонтакте</a>`:''}</div>
    <span role="status"></span>`);
  const field=modal.querySelector('textarea'),status=modal.querySelector('[role=status]');
  modal.querySelector('[data-copy-draft]').onclick=async()=>{
    try {await navigator.clipboard.writeText(text);status.textContent='Текст скопирован.';}
    catch {field.focus();field.select();status.textContent='Текст выделен. Выберите «Копировать».';}
  };
}
function shareWidget(card) {
  const url=achievementURL(card,document.baseURI);
  const text=achievementShareText(url,save.profile.gender);
  const links=achievementShareLinks(text);
  return `<details class="share-widget"><summary class="secondary">Поделиться</summary><div class="share-targets">
    <button type="button" class="secondary" data-vk-share aria-haspopup="dialog">ВКонтакте</button>
    ${links.map(([name,address])=>`<a class="secondary" target="_blank" rel="noopener noreferrer" href="${esc(address)}">${name}</a>`).join('')}
    ${typeof navigator.share==='function'?'<button class="secondary" data-system-share>Другие приложения</button>':''}
    <button class="text-button" data-copy-card="${esc(card.id)}">Скопировать ссылку</button>
    <input aria-label="Ссылка на достижение" readonly hidden value="${esc(url)}"></div></details>`;
}
function achievementList(cards) {
  return `<section class="final-achievements" aria-labelledby="achievements-title"><h2 id="achievements-title" tabindex="-1">Достижения</h2>
    <ul class="award-list">${cards.map(card=>`<li class="earned-card${card.joke.includes('\n')?' has-dialogue':''}">
      <img class="award-art" src="./assets/achievements/thumbs/${esc(card.id)}.webp" width="144" height="144" alt="" loading="lazy">
      <div class="award-copy"><h3>${esc(card.title)}</h3><p class="achievement-comment">${esc(card.joke)}</p>
      <p class="award-condition">${esc(card.condition)}</p>${shareWidget(card)}</div></li>`).join('')}</ul></section>`;
}
const resultPortraits={M:'marina',A:'anton',V:'vera'};
function outcomeCard(outcome) {
  const {meeting,achieved,detail}=outcome, id=meeting[0];
  const ending=endingRow(save,meeting);
  return `<article class="client-outcome">
    <header><div class="outcome-portrait"><img src="./assets/results/${resultPortraits[id]}-portrait.webp" width="384" height="384" alt=""></div>
    <div><h3>${esc(people[id].full)}</h3><p class="outcome-state${achieved?' is-achieved':''}">${achieved?'Найден следующий шаг':'Работа не завершена'}</p></div></header>
    <p class="outcome-story">${esc(detail)}</p>${ending ? `<p class="outcome-ending">${esc(ending.label)}</p><div class="outcome-stats" data-outcome-stats="${meeting}"></div>` : ''}</article>`;
}
let finalSurvey=null, comparisonRead=null;
function reviewThanks(){
 const el=document.createElement('p');el.setAttribute('role','status');el.textContent='Спасибо за отзыв!';return el;
}
function bindResultNav() {
  const nav=app.querySelector('.result-links'), page=nav.parentElement;
  const links=Array.from(nav.querySelectorAll('a'));
  const targets=links.map(link=>document.getElementById(link.hash.slice(1)));
  let frame=0;
  function update() {
    frame=0;
    const top=parseFloat(getComputedStyle(nav).top)||0;
    const offset=top+nav.offsetHeight+12;
    page.style.setProperty('--result-anchor-offset',offset+'px');
    const bottom=window.scrollY>0 && window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-2;
    let current=0;
    if (bottom) {
      // Short final sections can share the last viewport. Honour the anchor the player selected.
      const selected=links.findIndex(link=>link.hash===location.hash);
      const y=targets[selected]?.getBoundingClientRect().top;
      current=y>=offset-2 && y<window.innerHeight ? selected : targets.length-1;
    } else {
      for (let i=1;i<targets.length;i++) {
        if (targets[i].getBoundingClientRect().top<=offset+2) current=i;
      }
    }
    links.forEach((link,i)=>{
      if (i===current) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(update);}
  const observer=new ResizeObserver(schedule);
  observer.observe(nav);
  observer.observe(page);
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  update();
  leaveScreen=()=>{
    observer.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll',schedule);
    window.removeEventListener('resize',schedule);
  };
}
function confirmReplay() {
  const revision=save.revision;
  openModal('Начать игру заново?',`<p>Записи в Блокноте, достижения и итоги этой партии будут удалены. Восстановить прохождение не получится.</p>
    <div class="modal-actions replay-actions"><button type="button" class="secondary" data-cancel-replay autofocus>Отмена</button>
    <button type="button" class="primary" data-confirm-replay>Да, начать заново</button></div>`);
  modal.querySelector('[data-cancel-replay]').onclick=closeModal;
  modal.querySelector('[data-confirm-replay]').onclick=()=>{
    closeModal();
    dispatch({type:'reset'},revision);
    if (!save.profile) {
      window.scrollTo(0,0);
      app.querySelector('#name')?.focus({preventScroll:true});
    }
  };
}
function finalScreen(){
  const outcomes=clientOutcomes(save),cards=earnedAchievements(save,DATA);
  const run=save.comparison?.run ?? null;
  if (!finalSurvey || finalSurvey.run!==run) {
    finalSurvey=feedbackDraft('survey');
    try {finalSurvey.sent=localStorage.getItem('cabinet.final-review/'+run)==='sent';} catch {}
  }
  finalSurvey.survey.results={
    clients:outcomes.map(outcome=>({...outcome,ending:endingRow(save,outcome.meeting)?.choice ?? null})),
    awards:cards.map(card=>card.id)
  };
  shell(`<div class="final-page">
    <div class="result-summary">
      <p class="result-caption">Сколько клиентов решили, что делать дальше?</p>
      <p class="result-score"><strong>${outcomes.filter(c=>c.achieved).length}</strong> <span>из 3</span></p>
      <p class="result-note">${esc(DATA.endingNote)}</p>
      <img class="result-scene" src="./assets/results/office.webp" width="936" height="623" alt="">
    </div>
    <nav class="result-links" aria-label="Навигация по итогам"><div class="result-tabs"><a href="#clients-title" aria-current="location">Клиенты</a><a href="#achievements-title">Достижения</a><a href="#feedback-title">Отзыв</a><a href="#replay-title">Новое прохождение</a></div></nav>
    <section aria-labelledby="clients-title"><h2 id="clients-title" tabindex="-1">Клиенты</h2>
      <div class="outcomes-grid">${outcomes.map(outcomeCard).join('')}</div></section>
    ${achievementList(cards)}
    <section aria-labelledby="feedback-title"><h2 id="feedback-title" tabindex="-1">Отзыв</h2>
      <div class="result-panel feedback-page">${finalSurvey.sent?'<p role="status">Спасибо за отзыв!</p>':feedbackForm(finalSurvey)}</div>
    </section>
    <section aria-labelledby="replay-title"><h2 id="replay-title" tabindex="-1">Новое прохождение</h2>
      <div class="result-panel replay-panel">
        <p>Попробуйте выбрать другие ответы и посмотреть, как изменятся итоги встреч. Когда вы начнёте новую игру, весь прогресс текущего прохождения будет удалён.</p>
        <button type="button" class="secondary" data-replay aria-haspopup="dialog">Начать заново</button>
      </div>
    </section></div>`, 'Итоги');
  app.querySelector('[data-replay]').onclick=confirmReplay;
  if(!finalSurvey.sent)bindFeedback(finalSurvey,true);
  showOutcomeStats();
  bindResultNav();
  for(const widget of app.querySelectorAll('.share-widget')) {
    const field=widget.querySelector('input'),url=field.value;
    const text=achievementShareText(url,save.profile.gender);
    widget.querySelector('[data-copy-card]').onclick=async()=>{
      try {await navigator.clipboard.writeText(url);toast('Ссылка скопирована');}
      catch {field.hidden=false;field.focus();field.select();}
    };
    widget.querySelector('[data-vk-share]').onclick=()=>openShareDraft(text,'https://vk.com/share.php?'+new URLSearchParams({url}));
    const system=widget.querySelector('[data-system-share]');
    if(system)system.onclick=async()=>{
      const state=await shareAchievement(text,navigator);
      if(state==='copied')toast('Текст публикации скопирован');
      if(state==='manual')openShareDraft(text);
    };
  }
}
const peerNumber=new Intl.NumberFormat('ru-RU');
function outcomeChart({matched,total}) {
  const ratio=100*matched/total;
  const players=total%10===1 && total%100!==11 ? 'игрока' : 'игроков';
  const percent=ratio>0 && ratio<1?'&lt;1':ratio>99 && ratio<100?'&gt;99':Math.round(ratio);
  return `<div class="stat-figures"><span>Такая же развязка</span><strong>${percent}%</strong></div>
    <div class="outcome-bar" aria-hidden="true"><span style="width:${ratio}%"></span></div>
    <small>у ${peerNumber.format(matched)} из ${peerNumber.format(total)} ${players}</small>`;
}
async function readOutcomeStats(read) {
  try {
    // The first player's last meeting may still be waiting to reach the server.
    sharedStats?.stage(save);
    await sharedStats?.flush();
    const rows=read.rows.map(({version,node,choice})=>({version,node,choice}));
    const {samples}=await requestComparison('outcomes',{rows},read.controller.signal);
    if (!Array.isArray(samples) || samples.length!==rows.length || !samples.every(s=>s===null ||
        (Number.isSafeInteger(s.total) && s.total>0 && Number.isSafeInteger(s.matched) &&
         s.matched>=0 && s.matched<=s.total))) throw new Error('Invalid outcome counts');
    read.samples=samples;
  } catch {read.failed=true;}
  if (comparisonRead===read) showOutcomeStats();
}
function showOutcomeStats(retry=false) {
  const slots=Array.from(app.querySelectorAll('[data-outcome-stats]'));
  if (!slots.length) return;
  const run=save.comparison?.run ?? null;
  if (!comparisonRead || comparisonRead.run!==run || retry) {
    comparisonRead?.controller.abort();
    comparisonRead={run,rows:slots.map(slot=>endingRow(save,slot.dataset.outcomeStats)),controller:new AbortController()};
    void readOutcomeStats(comparisonRead);
  }
  const read=comparisonRead;
  for (const [i,slot] of slots.entries()) {
    if (read.failed) {
      slot.innerHTML='<small>Статистика недоступна.</small> <button class="text-button" type="button">Повторить</button>';
      slot.querySelector('button').onclick=()=>showOutcomeStats(true);
    } else if (!read.samples) {
      slot.textContent='Загружаем статистику…';
    } else {
      const sample=read.samples[i];
      slot.innerHTML=sample ? outcomeChart(sample) : '<small>Пока нет завершённых прохождений по этому клиенту.</small>';
    }
  }
}

function openModal(title,body){modalReturn=document.activeElement;modal.innerHTML=`<header class="modal-header"><h2 id="modal-title">${esc(title)}</h2><button class="close" aria-label="Закрыть">${icon('close')}</button></header><div class="modal-body">${body}</div>`;modal.querySelector('.close').onclick=closeModal;if(!modal.open)modal.showModal();modal.scrollTop=0;}
function closeModal(){modal.close();modalReturn?.focus?.();}
modal.addEventListener('click',e=>{if(e.target===modal){const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeModal();}});
function showNote(id){if(save.active||!save.ownedNotes.includes(id))return;visit('note',id);stageMilestones([{kind:'note',target:id,occurred:Math.floor(Date.now()/1000)}]);render();window.scrollTo(0,0);}
function noteContent(note) {
 const paragraphs = list => list.map(text=>`<p>${esc(text)}</p>`).join('');
 const intro = `<p class="note-summary"><strong>Главное</strong><br>${esc(note.summary)}</p>` +
   (note.body===note.summary?'':paragraphs(note.body.split('\n\n')));
 const sections = note.sections.map(section=>{
   const selfCheck=section.title==='Самопроверка и задание';
   const copy=selfCheck ? paragraphs(section.paragraphs.slice(0,-1))+
     `<details class="self-check"><summary>Показать ответ</summary>${paragraphs(section.paragraphs.slice(-1))}</details>` : paragraphs(section.paragraphs);
   return `<section class="note-section"><h2>${esc(section.title)}</h2>${copy}</section>`;
 }).join('');
 return intro+sections;
}
function notePage(){const n=DATA.library.find(x=>x.id===noteId);if(!n||!save.ownedNotes.includes(noteId)){goView('library');return;}
 shell(`<section class="note-page reading-column"><button class="text-button" data-view="library">← Библиотека</button>${pageHead(n.title,'library')}<div class="note-body">${noteContent(n)}<details><summary>Источники</summary><p>Теоретические ориентиры указаны ниже. Разборы ситуаций и примеры реплик составлены для игры и не являются цитатами из источников.</p>${n.sources.map(k=>{const source=DATA.sources[k];return `<p><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.title)}</a></p>`;}).join('')}</details></div><div class="note-actions">${save.reading[noteId]?.read?'<button class="primary" data-view="library">В Библиотеку</button>':'<button class="primary" data-read-note>Прочитано</button>'}</div></section>`);
}
function showBuy(id){if(save.active)return;const n=[...DATA.courses,...DATA.library].find(x=>x.id===id),rev=save.revision;openModal(n.flag?'Пройти обучение':'Открыть заметку',`<h2>${n.flag ? courseTitle(n) : esc(n.title)}</h2><p>${esc(n.application)}</p><p class="quiet">${n.flag?esc(courseExamples[n.id]):'После покупки заметку можно читать между встречами.'}</p><p>Стоимость: <strong>${money(n.price)}</strong><br>Останется: ${money(save.balance-n.price)}</p><div class="modal-actions"><button class="secondary" id="cancel-buy">Отмена</button><button class="primary" id="confirm-buy">${n.flag?'Пройти':'Открыть'} за ${money(n.price)}</button></div>`);modal.querySelector('#cancel-buy').onclick=closeModal;modal.querySelector('#confirm-buy').onclick=()=>{closeModal();dispatch({type:'buy',id},rev);};}
function settingsPage() {
 const rev = save.revision;
 shell(`
   <section class="settings-page">
     <h1>Настройки</h1>
     <div class="settings-grid">
       <section class="settings-group" aria-labelledby="text-size-heading">
         <h2 id="text-size-heading">Размер текста</h2>
         <label class="settings-toggle"><input type="checkbox" id="large-text" ${save.settings.large ? 'checked' : ''}>Увеличенный текст</label>
         <div class="settings-preview" role="group" aria-labelledby="settings-preview-label">
           <p class="quiet" id="settings-preview-label">Пример текста</p>
           <div class="paper dialogue"><p class="line">Я хочу лучше понять, что со мной происходит. С чего мы можем начать?</p></div>
           <div class="choice preview-choice">Что сейчас беспокоит вас больше всего?</div>
         </div>
       </section>
       <section class="settings-group settings-keyboard" aria-labelledby="keyboard-heading">
         <h2 id="keyboard-heading">Управление с клавиатуры</h2>
         <dl class="keyboard-controls">
           <div><dt>Следующая реплика или выход с экрана итогов</dt><dd><kbd>D</kbd><kbd aria-label="Стрелка вправо">→</kbd><kbd>Пробел</kbd></dd></div>
           <div><dt>Вариант выше</dt><dd><kbd>W</kbd><kbd aria-label="Стрелка вверх">↑</kbd></dd></div>
           <div><dt>Вариант ниже</dt><dd><kbd>S</kbd><kbd aria-label="Стрелка вниз">↓</kbd></dd></div>
           <div><dt>Подтвердить ответ</dt><dd><kbd>Пробел</kbd></dd></div>
         </dl>
       </section>
       ${localTools?`<section class="settings-group" aria-labelledby="testing-heading">
         <h2 id="testing-heading">Для тестирования</h2>
         <label class="settings-toggle"><input type="checkbox" id="developer-mode" aria-describedby="developer-description" ${save.settings.developer ? 'checked' : ''}>Режим разработчика</label>
         <p class="quiet settings-description" id="developer-description">Показывает номера реплик и позволяет вернуться к пройденной сцене через сброс прогресса.</p>
       </section>`:''}
       <section class="settings-group"><h2>Обратная связь</h2>
         <p class="quiet">Для статистики встречи, решения, открытые заметки и купленные курсы записываются под случайным номером прохождения. Ваше игровое имя передаётся с отзывом.</p>
         <button class="secondary" data-survey>Оставить отзыв об игре</button></section>
       ${localTools?`<section class="settings-group" aria-labelledby="progress-heading">
         <h2 id="progress-heading">Прогресс</h2>
         <button class="secondary settings-reset" id="reset-progress">Сбросить прогресс</button>
       </section>`:''}
     </div>
     <footer class="settings-credit">Идея и реализация — Захар Говин с помощью ChatGPT</footer>
   </section>`);
 document.querySelector('#developer-mode')?.addEventListener('change',e=>{dispatch({type:'settings',developer:e.currentTarget.checked},rev);document.querySelector('#developer-mode')?.focus({preventScroll:true});});
 document.querySelector('#large-text').onchange=e=>{dispatch({type:'settings',large:e.currentTarget.checked},rev);document.querySelector('#large-text')?.focus({preventScroll:true});};
 document.querySelector('#reset-progress')?.addEventListener('click',()=>{resetTarget='';if(save.settings.developer)dispatch({type:'prepareSceneReset'},rev);visit('reset');render();window.scrollTo(0,0);});
}
function resetPage(){if(!save.settings.developer||!save.sceneCheckpoints.some(c=>c.active.node===resetTarget))resetTarget='';const rev=save.revision;shell(`<section class="settings-page reset-page"><button class="text-button" id="reset-back">← Настройки</button><h1>Сбросить прогресс?</h1>${save.settings.developer?`<label class="reset-target" for="reset-target">Вернуться к началу<select id="reset-target"><option value="">Всей игры</option>${save.sceneCheckpoints.map(c=>`<option value="${esc(c.active.node)}" ${resetTarget===c.active.node?'selected':''}>${esc(c.active.node)} — ${{M:'Марина',A:'Антон',V:'Вера'}[c.active.meeting[0]]}</option>`).join('')}</select></label><p class="quiet">Доступны посещённые сцены.</p>`:''}<p class="reset-description">${resetTarget?`Игра продолжится с начала ${esc(resetTarget)}. Последующие решения будут сброшены.`:'Игра начнётся заново, с создания персонажа.'}</p><div class="reset-slider"><span class="reset-hint">Проведите вправо</span><button class="reset-handle" role="slider" aria-label="Сбросить прогресс" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-describedby="reset-keyboard">${icon('arrow')}</button></div><span class="sr-only" id="reset-keyboard">Переместите кнопку до конца вправо. С клавиатуры: стрелка вправо до 100 процентов, затем Enter.</span></section>`);
 document.querySelector('#reset-target')?.addEventListener('change',e=>{resetTarget=e.target.value;render();});
 document.querySelector('#reset-back').onclick=()=>{visit('settings');render();window.scrollTo(0,0);};
 const track=document.querySelector('.reset-slider'),handle=document.querySelector('.reset-handle');let start=null,value=0,dragged=false;
 const width=()=>Math.max(1,track.clientWidth-handle.offsetWidth-12);
 const update=v=>{value=Math.max(0,Math.min(100,v));handle.style.transform=`translateX(${width()*value/100}px)`;handle.setAttribute('aria-valuenow',String(Math.round(value)));track.classList.toggle('ready',value>=98);};
 const commit=()=>{view='home';noteId=null;noteClient='M';dispatch(resetTarget?{type:'resetScene',node:resetTarget}:{type:'reset'},rev);window.scrollTo(0,0);};
 handle.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();handle.focus();start=e.clientX;dragged=false;update(0);handle.setPointerCapture(e.pointerId);};
 handle.onpointermove=e=>{if(start===null)return;const distance=e.clientX-start;dragged=dragged||distance>12;update(distance/width()*100);};
 handle.onpointerup=e=>{if(start===null)return;start=null;handle.releasePointerCapture(e.pointerId);if(dragged&&value>=98)commit();else update(0);};
 handle.onpointercancel=()=>{start=null;update(0);};
 handle.onkeydown=e=>{if(start!==null)return;if(['ArrowRight','ArrowLeft','Home','Enter',' '].includes(e.key)){e.preventDefault();if(e.key==='ArrowRight')update(value+10);else if(e.key==='ArrowLeft')update(value-10);else if(e.key==='Home')update(0);else if(value>=100)commit();}};
 handle.onblur=()=>{start=null;update(0);};

}
function bind(){const rev=save.revision;
document.querySelector('[data-issue]')?.addEventListener('click',()=>openFeedback('issue'));
document.querySelector('[data-survey]')?.addEventListener('click',()=>openFeedback('survey'));
document.querySelectorAll('[data-help]').forEach(b=>b.onclick=()=>showHelp(b.dataset.help));document.querySelector('[data-training-intro]')?.addEventListener('click',()=>dispatch({type:'tutorialVisit',page:'training'},rev));document.querySelector('[data-read-note]')?.addEventListener('click',()=>{const id=noteId;visit('library');dispatch({type:'read',id},rev);window.scrollTo(0,0);});document.querySelector('[data-tutorial-next]')?.addEventListener('click',()=>{const next=save.tutorial.stage==='library'?'notebook':'home';dispatch({type:'tutorialNext'},rev);goView(next);});document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{goView(b.dataset.view);});document.querySelectorAll('[data-settings]').forEach(b=>b.onclick=()=>goView('settings'));document.querySelectorAll('[data-note]').forEach(b=>{b.onclick=()=>showNote(b.dataset.note);b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();showNote(b.dataset.note);}};});document.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>showBuy(b.dataset.buy));document.querySelector('[data-start]')?.addEventListener('click',()=>{dispatch({type:'start'},rev);window.scrollTo(0,0);});document.querySelector('[data-next]')?.addEventListener('click',()=>dispatch({type:'next'},rev));document.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>{dispatch({type:'choose',id:b.dataset.choice},rev);window.scrollTo(0,0);});document.querySelector('[data-receipt]')?.addEventListener('click',()=>{view='home';dispatch({type:'dismissReceipt'},rev);window.scrollTo(0,0);});document.querySelector('[data-retry]')?.addEventListener('click',()=>{try{localStorage.setItem(KEY,JSON.stringify(save));problem='';render();}catch{toast('Сохранение пока недоступно.');}});}
function render(){leaveScreen?.();leaveScreen=null;document.body.classList.toggle('large',!!save?.settings?.large);if(!save){app.innerHTML=`<main class="onboarding"><h1>Не удалось открыть сохранение</h1><p class="error">${esc(problem)}</p><p class="quiet">Прогресс не сброшен. Проверьте доступ браузера к локальному хранилищу и обновите страницу.</p></main>`;return;}if(!save.profile){onboarding();return;}if(view==='feedback' && feedback){feedbackPage();return;}if(view==='settings'){settingsPage();return;}if(view==='reset'){resetPage();return;}if(view==='notebook'){notebookPage();return;}if(save.active){view='home';session();return;}if(view==='note')notePage();else if(view==='library'||view==='training')catalog(view);else home();}
window.addEventListener('storage',e=>{if(e.key!==KEY)return;try{const other=load();if(other.revision>save.revision){save=other;closeModal();render();syncReports();toast('Продолжение синхронизировано с другой вкладкой.');}}catch(e){problem=e.message;render();}});
document.addEventListener('keydown', event => {
  if ((!save?.active && !save?.receipt) || modal.open || view !== 'home') return;
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
  const focused = document.activeElement;
  if (focused?.closest('input, textarea, select, [contenteditable]')) return;

  const key = event.key.toLowerCase();
  const space = event.code === 'Space' || key === ' ';
  // Keep native Space activation on navigation and other controls.
  if (space && focused?.closest('button:not([data-next], [data-choice], [data-receipt]), a[href], summary')) return;

  if (save.active?.phase === 'choice') {
    const up = event.code === 'KeyW' || key === 'w' || key === 'arrowup';
    const down = event.code === 'KeyS' || key === 's' || key === 'arrowdown';
    if (!space && !up && !down) return;
    event.preventDefault();
    if (event.repeat) return;
    const options = [...app.querySelectorAll('[data-choice]')];
    const index = options.indexOf(focused);
    if (space && index >= 0) {
      options[index].click();
    } else {
      const step = up ? -1 : 1;
      const next = Math.max(0, Math.min(options.length - 1, index + step));
      options[next]?.focus();
    }
    return;
  }

  const forward = event.code === 'KeyD' || key === 'd' || key === 'arrowright';
  const enter = key === 'enter' && focused === document.body;
  if (!forward && !space && !enter) return;
  const next = app.querySelector('[data-next], [data-receipt]');
  if (!next) return;
  event.preventDefault();
  if (!event.repeat) next.click();
});
document.addEventListener('pointermove', event => {
  if (view !== 'home' || event.pointerType !== 'mouse' || save?.active?.phase !== 'choice' || modal.open) return;
  const hovered = event.target.closest?.('[data-choice]');
  const focused = document.activeElement;
  // Use focus for both inputs so a stationary cursor cannot highlight a second answer.
  if (hovered && hovered !== focused) hovered.focus({preventScroll:true});
  if (!hovered && focused?.matches('[data-choice]')) focused.blur();
});
restorePage();
render();
syncReports();
