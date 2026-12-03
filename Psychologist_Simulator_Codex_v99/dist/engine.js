import {cohort, concertCohort, closing} from './comparison.js?v=c0dc421056b2';
import {libraryNotes, librarySources} from './library-notes.js?v=0601708d4840';
import veraWording from './vera-wording-updates.js';
import confidentialityWording from './confidentiality-wording-updates.js';
import antonWording from './anton-wording-updates.js';
import m1Wording from './wording-updates.js';
import m2Wording from './m2-wording-updates.js?v=305eb7b069bf';
import a2Wording from './a2-wording-updates.js?v=3559b25e81ab';
import marinaFinalNotes from './m3-notebook-updates.js?v=211311c973e8';
import antonFinalNotes, {priorContactNotes} from './a3-notebook-updates.js?v=bdba232a9b2a';
import veraFinalNotes from './v3-notebook-updates.js?v=26505a293cce';
import {matches} from './conditions.js';
import story from './story.js?v=273a713c156a';
export const DATA = {
  ...story,
  library: story.library.map(note => ({...note, ...libraryNotes[note.id]})),
  sources: {...story.sources, ...librarySources}
};
const nodes = Object.fromEntries(story.nodes.map(n=>[n.id,n]));
const antonValuesReply = nodes['A3-03V'].lines.at(-1);
const oldAntonPause = 'После слова «спасибо» Антон замолкает и смотрит на свои руки.';
const revisedAntonLines = new Map([
  ['Что мы сами кабель не туда воткнули. Обычно я бы это место пропустил, а тут рассказал как было. Кирилл в ответ про свой первый класс вспомнил, как у них фонограмма заела.', nodes['A3-13V'].choices.find(c => c.id === 'allow').dialogue[1]],
  ['Вы произнесли его «спасибо», а потом замолчали. Что вам в ту секунду захотелось ему ответить?', nodes['A3-17'].choices.find(c => c.id === 'observation').dialogue[0]],
  ['Что Кирилл сейчас знает наверняка о ваших планах?', nodes['A3-14X'].choices.find(c=>c.id==='time').dialogue.at(-2)],
  ['Только то, что я обещал попробовать. Что Серёга отказался, ему никто не сказал. И это я уже могу поправить.', nodes['A3-14X'].choices.find(c=>c.id==='time').dialogue.at(-1)],
  ...nodes['A3-13'].lines.slice(2, 4).map(line => [line.text, line]),
  ['А что вам хотелось сделать, когда открыли ворота?', nodes['A3-13'].lines[0]],
  ['Пошёл разгружать. Кирилл уже у школьного крыльца крикнул: «Спасибо, пап!» Я махнул и поехал. Включил музыку погромче, подпевал всю дорогу.', nodes['A3-13'].lines[1]],
  ['Помню, мы говорили про время, к которому он должен ответить. А я ведь и до этого времени успеваю на него обидеться.',
    nodes['A3-00'].lines.find(line => line.when?.a2_schedule_examined === true)],
  ['Спросил у него: «Что тебе самому было бы интересно?» Он прислал ролик и предложил показать, как его монтировал. Когда — ещё не договорились.',
    nodes['A3-00'].lines.find(line => line.when?.a2_plan === 'ask')],
  ['Вы ещё не выбрали время, когда Кирилл покажет вам монтаж. Попробуем здесь: вы спросили, когда ему удобно, а я за Кирилла отвечу: «Пап, пока не знаю».',
    nodes['A3-04S'].lines.find(line => line.when?.a2_plan === 'ask')],
  ['Он сам хотел показать мне ролик. А я уже обижаюсь, что он не назвал день. Мы с ним про день-то ещё и не говорили.',
    nodes['A3-05'].lines.find(line => line.when?.a2_plan === 'ask')],
  ['Я бы спросил, когда ему удобно показать ролик. Мне правда интересно, как он его сделал. А если дня пока не знает, подожду.',
    nodes['A3-06'].lines.find(line => line.when?.a2_plan === 'ask')],
  ['А с этим роликом я ведь опять за своё. Он мне предложил показать монтаж, а у меня первый вопрос: «Мы хоть целый вечер проведём вместе?»',
    nodes['A3-03'].lines.find(line => line.when?.a2_plan === 'ask')],
  ['Что из того, как он с вами обращался, вам самому хотелось бы взять для разговоров с Кириллом?', antonValuesReply],
  ['Хочу, чтобы и Кирилл мог ко мне так прийти. Только он ещё не договорил, а у меня уже совет готов.', antonValuesReply],
  ['Так мне было бы спокойнее. А то я вроде согласился на его условия, а он мне взамен ничего не обещал.',
    nodes['A3-04'].choices.find(choice => choice.id === 'condition').dialogue.at(-1)],
  ['А целый день в следующий раз остаётся? Мы про это только что говорили.',
    nodes['A3-04R'].lines.find(line => line.when?.conditional_contact === true)]
]);
const antonContactNodes = new Set(['A3-04','A3-04R','A3-04S','A3-04T','A3-05','A3-06']);
const oldVeraInvitation = 'Конечно. Если мои слова вас заденут или я пойму вас неправильно, скажите мне об этом.';
const oldVeraExpectation = 'А можно сначала про то, что мы отложили? Я так и не поняла, ждёте ли вы, что я между встречами обязательно что-нибудь сделаю, например отправлю письмо.';
const oldVeraAvoidance = 'Вспомнила наше «избегание». Со слайдами я и без этого слова знаю, что делать. А подойти к ней я так и не решилась.';
const revisedOpenings = new Set(['A2-00','M3-00D','M3-00A','A3-00','V3-00']);
export const clone = x => structuredClone(x);
export {matches} from './conditions.js';
export function speakerName(speaker, save) {
  if (speaker !== 'Психолог') return speaker;
  const name = save.profile.name;
  const client = {M:'Марина', A:'Антон', V:'Вера'}[save.active?.meeting[0]];
  return name === client ? 'Вы (' + name + ')' : name;
}
export function form(text,gender) {return text.replace(/\{\{([^|{}]+)\|([^{}]+)\}\}/g,(_,m,f)=>gender==='female'?f:m);}
export function fresh() {return {format:1,choiceRevision:7,storyVersion:story.version,revision:0,profile:null,completed:[],history:{},balance:0,courses:[],ownedNotes:story.library.filter(x=>x.price===0).map(x=>x.id),reading:{},notebook:appointmentNotes(),tutorial:{stage:"library",libraryVisited:false,notebookVisited:false},active:null,receipt:null,sceneCheckpoints:[],settings:{large:false,developer:false}};}
function appointmentNotes(){return ['M1-00','A1-00','V1-00'].flatMap(id=>(nodes[id].notebook||[]).map(text=>({client:id[0],meeting:id[0]+'0',source:'appointment',text})));}
// Refresh just the currently displayed V2 block without replaying decisions or granting notes twice.
function refreshVeraMeeting(active) {
  if (active?.meeting !== 'V2') return;
  // The original rehearsal had one unconditional prompt for all three plans.
  const oldRehearsal = active.node === 'V2-06A' && active.phase === 'dialogue' &&
    active.pending === 'specific' && !active.queue[0]?.when;
  if (active.contentRevision === 1 && !oldRehearsal) return;
  const node = nodes[active.node];
  const state = active.state;
  if (['V2-08','V2-09','V2-END'].includes(node.id) && state.unfounded_blame &&
      state.method_repair_requested && !state.blame_withdrawn) state.blame_retained = true;
  const visible = lines => lines.filter(line => matches(line.when, state) && line.speaker !== 'Интерфейс');
  if (active.phase === 'choice') {
    let context = visible(node.lines).at(-1);
    // A debrief with no lines keeps the preceding course episode on the choice panel.
    if (!context && ['V2-R-E','V2-R-V','V2-R-A'].includes(node.id)) {
      const prior = active.decisions.at(-1);
      const course = prior && nodes[prior.node].choices.find(c => c.id === prior.choice);
      if (course) {
        const source = course.to === node.id ? course.dialogue : nodes[course.to].lines;
        context = visible(source).at(-1);
      }
    }
    if (context) active.context = context;
  } else {
    const source = active.phase === 'dialogue'
      ? node.choices.find(c => c.id === active.pending).dialogue
      : node.lines;
    const queue = visible(source);
    // Match conditions first when an additional conditional remark precedes the saved line.
    const oldLine = active.queue[active.index];
    const conditionIndex = node.id === 'V2-08' && oldLine?.when
      ? queue.findIndex(l => JSON.stringify(l.when) === JSON.stringify(oldLine.when)) : -1;
    let position = active.index;
    if (active.phase === 'lines' && node.id === 'V2-00' && position > 0 &&
        active.queue[0]?.speaker !== 'Психолог') position += 2;
    if (active.phase === 'lines' && node.id === 'V2-02' && state.v1_closing_deferred) {
      position += queue.length - active.queue.length;
    }
    active.index = conditionIndex >= 0 ? conditionIndex : Math.max(0, Math.min(position, queue.length - 1));
    active.queue = queue;
    if (active.phase === 'lines') {
      active.queuedNotes = [...node.notebook, ...(node.conditional_notebook || [])
        .filter(note => matches(note.when, state)).map(note => note.text)];
    }
  }
  active.contentRevision = 1;
}
// Rebuild only the displayed block. Previous choices, earnings and checkpoint lengths stay valid.
function refreshFinalMeeting(active) {
  if (!['M3','A3','V3'].includes(active?.meeting)) return;
  const anton = active.meeting === 'A3';
  if (anton && active.contentRevision >= 2) return;
  if (anton && active.contentRevision === 1 && !antonContactNodes.has(active.node)) {
    active.contentRevision = 2;
    return;
  }
  if (!anton && active.contentRevision === 1) {
    if (active.node !== 'M3-04') return;
    // Earlier saves went straight from the psychologist's question to the choices.
    const hasMarinaReply = active.phase === 'lines'
      ? active.queue.length > 1 : active.context?.speaker === 'Марина';
    if (hasMarinaReply) return;
  }
  const vera = active.meeting === 'V3';
  const noteUpdates = vera ? veraFinalNotes : anton ? antonFinalNotes : marinaFinalNotes;
  if (vera && (active.node.startsWith('V3-07') || active.node === 'V3-END') &&
      (active.state.v2_blame_retained || active.state.blame_added) && !active.state.blame_repaired) {
    active.state.bias_retained = true;
  }
  if (anton && !active.contentRevision && ['A3-04S','A3-04T','A3-05','A3-06','A3-END'].includes(active.node) &&
      !active.decisions.some(d => d.node === 'A3-04R')) active.legacyImplicitReview = true;
  const node = nodes[active.node];
  const visible = lines => lines.filter(line => line.speaker !== 'Интерфейс' && matches(line.when, active.state));
  if (active.phase === 'choice') {
    if (vera) active.options = node.choices.filter(c => matches(c.when, active.state)).map(c => c.id);
    let context = visible(node.lines).at(-1);
    if (!context) {
      const prior = active.decisions.at(-1);
      const choice = prior && nodes[prior.node].choices.find(c => c.id === prior.choice);
      if (choice) context = visible(choice.to === node.id ? choice.dialogue : nodes[choice.to].lines).at(-1);
    }
    if (context) active.context = context;
  } else {
    const source = active.phase === 'dialogue'
      ? node.choices.find(c => c.id === active.pending).dialogue : node.lines;
    const queue = visible(source);
    let index = active.index;
    const old = active.queue[index];
    if (vera && old) {
      const sameText = queue.findIndex(l => l.text === old.text);
      const sameCondition = old.when && Object.keys(old.when).length ? queue.findIndex(l =>
        l.speaker === old.speaker && Object.entries(old.when).every(([key, v]) =>
          JSON.stringify(l.when?.[key]) === JSON.stringify(v))) : -1;
      const sameSpeaker = queue.map((l, i) => l.speaker === old.speaker ? i : -1).filter(i => i >= 0);
      const ordinal = active.queue.slice(0, index).filter(l => l.speaker === old.speaker).length;
      if (sameText >= 0) index = sameText;
      else if (sameCondition >= 0) index = sameCondition;
      else if (sameSpeaker.length) index = sameSpeaker[Math.min(ordinal, sameSpeaker.length - 1)];
    }
    // The contact revision keeps the order and number of visible lines on each route.
    if (anton && old && !active.contentRevision) {
      const exact = queue.findIndex(l => l.text === old.text);
      const condition = old.when && Object.keys(old.when).length ? queue.findIndex(l =>
        l.speaker === old.speaker && Object.entries(old.when).every(([key,v]) =>
          JSON.stringify(l.when?.[key]) === JSON.stringify(v))) : -1;
      if (exact >= 0) index = exact;
      else if (node.id === 'A3-00' && index === 0 && old.speaker !== 'Психолог') index = 0;
      else if (condition >= 0) index = condition;
      else if (active.phase === 'lines' && node.id === 'A3-03' && old.when?.contact_offer !== undefined)
        index = queue.findIndex(l => l.when?.a2_plan === active.state.a2_plan);
      else if (active.phase === 'dialogue' && node.id === 'A3-04R' && old.speaker === 'Антон')
        index = queue.findIndex(l => l.speaker === 'Антон');
      else if (active.phase === 'lines' && node.id === 'A3-06' && old.speaker === 'Психолог')
        index = queue.findIndex(l => l.speaker === 'Психолог');
    }
    if ((node.id === 'M3-04' || antonContactNodes.has(node.id)) && active.phase === 'dialogue') {
      active.context = visible(node.lines).at(-1);
    }
    // Keep the same utterance when a stage direction is inserted before it.
    if (active.phase === 'lines' && node.id === 'M3-X1' && index >= 3 && active.queue.length < queue.length) index++;
    if (active.phase === 'lines' && node.id === 'M3-X2' && index > 0 && active.queue.length < queue.length) index++;
    if (node.id === 'M3-00A' && old?.when) {
      const found = queue.findIndex(line => Object.entries(old.when).every(([k,v]) =>
        JSON.stringify(line.when?.[k]) === JSON.stringify(v)));
      if (found >= 0 && old.speaker === queue[found].speaker) index = found;
    }
    active.index = Math.max(0, Math.min(index, queue.length - 1));
    active.queue = queue;
    active.queuedNotes = active.queuedNotes.map(note => {
      const updated = noteUpdates[note] ?? note;
      return anton ? priorContactNotes[updated] ?? updated : updated;
    });
  }
  active.contentRevision = anton ? 2 : 1;
}
// Earlier content combined Anton's wish for an apology with advice to demand one.
function recoverApologyHistory(state, decisions, hasNote) {
  if (state.apology_wanted !== undefined) return;
  const chose = (node, choice) => decisions?.some(d => d.node === node && d.choice === choice);
  state.apology_wanted = !!(chose('A2-03','apology') || hasNote('A2-03/apology'));
  state.conditional_apology = !!(chose('A2-05C','exchange') || hasNote('A2-05C/exchange'));
}

function refreshChoiceRevision(save) {
  for (const snapshot of [save, ...save.sceneCheckpoints]) {
    const a = snapshot.active;
    const {A1:first, A2:second} = snapshot.history ?? {};
    const hasNote = source => save.notebook.slice(0,snapshot.notebookLength).some(note => note.source === source);
    if (first?.closing === 'leave' && first.boundary === 'deferred') first.boundary = 'clear';
    if (second) recoverApologyHistory(second, save.comparison?.meetings?.A2?.decisions, hasNote);
    if (!a) continue;
    const state = a.state;
    if (a.meeting === 'A1' && state.closing === 'leave' && state.boundary === 'deferred') state.boundary = 'clear';
    if (a.meeting === 'A2') {
      recoverApologyHistory(state, a.decisions.filter(d => a.pending !== d.choice || a.node !== d.node), hasNote);
    }
    if (['A2','A3'].includes(a.meeting) && first) state.a1_boundary = first.boundary;
    if (a.meeting === 'A3' && second) {
      state.a2_apology_wanted = second.apology_wanted;
      state.a2_conditional_apology = second.conditional_apology;
      for (const rule of story.state_macros.anton_status.rules) {
        if (matches(rule.when,state)) Object.assign(state,rule.set);
      }
      if (a.node === 'A3-15' && a.pending === 'reconsider' && !state.pressure_open && state.a2_apology_wanted) {
        a.pending = 'his_apology';
        const decision = a.decisions.at(-1);
        if (decision?.node === a.node) {
          decision.choice = a.pending;
          decision.options = decision.options.map(id => id === 'reconsider' ? a.pending : id);
        }
      }
    }
    if (a.node === 'M3-05' && state.m2_guarantee) state.guarantee_pending = true;
    if (a.node === 'M1-13R' && a.phase === 'lines' &&
        a.queue[a.index]?.text === 'Хорошо, до следующего раза без задания.') {
      // The previous version had already confirmed cancellation on this screen.
      state.task = 'none';
      state.task_agreement = 'personal';
      a.queuedNotes = [...new Set([...a.queuedNotes, ...nodes[a.node].choices.find(c => c.id === 'no_task').notebook])];
      continue;
    }
    const node = nodes[a.node];
    if (!node) continue;
    const callGate = {'A2-01B':'A2-02','A3-01B':'A3-02','A3-11B':'A3-12'}[a.node];
    if (callGate && state.a1_boundary === 'clear' && a.phase !== 'dialogue') {
      enter(snapshot === save ? save : {active:a,notebook:[]},callGate);
      continue;
    }
    const contentChanged = ['M1-13R','A2-00','A2-05','A3-15','A3-04R','A3-12','A3-21','V2-01'].includes(a.node);
    const eligible = node.choices.filter(c => matches(c.when,state));
    if (a.phase === 'choice' && eligible.length) {
      a.options = eligible.map(c => c.id);
      if (contentChanged) a.context = node.lines.filter(l => matches(l.when,state)).at(-1) ?? a.context;
      continue;
    }
    if (contentChanged && a.phase !== 'choice') {
      const source = a.phase === 'lines' ? node.lines : node.choices.find(c => c.id === a.pending)?.dialogue;
      const queue = source?.filter(l => matches(l.when,state) && l.speaker !== 'Интерфейс');
      if (queue?.length) {
        const prior = a.queue[a.index];
        const index = queue.findIndex(l => l.text === prior?.text);
        a.index = index >= 0 ? index : Math.min(a.index,queue.length-1);
        a.queue = queue;
      }
    }
  }
  save.choiceRevision = 1;
}

// These wording changes preserve the number, order and speakers of the visible turns.
function refreshSavedDialogue(save) {
  const revised = new Set(['M1-08/schedule','M1-12/close','V1-04/experience','V1-05',
    'V2-05/check','A3-21/hear_concern','A3-22','V3-07','V3-07N','V3-07I']);
  for (const active of [save.active, ...save.sceneCheckpoints.map(cp => cp.active)]) {
    if (!active) continue;
    const {node, phase, pending, state} = active;
    const source = phase === 'dialogue' ? node + '/' + pending : node;
    if (!revised.has(source)) continue;
    const block = nodes[node];
    const script = phase === 'dialogue' ? block.choices.find(c => c.id === pending).dialogue : block.lines;
    const visible = script.filter(line => line.speaker !== 'Интерфейс' && matches(line.when,state));
    if (phase === 'choice') {
      if (visible.length) active.context = visible.at(-1);
    } else if (active.queue.length === visible.length &&
        active.queue.every((line,i) => line.speaker === visible[i].speaker)) {
      active.queue = visible;
    }
  }
  const slideNote = nodes['V2-05'].choices.find(choice => choice.id === 'check').notebook[0];
  for (const note of save.notebook) {
    if (note.source === 'V2-05/check') note.text = slideNote;
  }
  save.choiceRevision = 2;
}

function restoreConsultationExamples(save) {
  // Notebook entries are committed after a choice's dialogue; checkpoints only know earlier entries.
  const evening = save.notebook.findIndex(note => note.source === 'A1-07/stay');
  const timeSlot = save.notebook.findIndex(note => note.source === 'V2-R-A/ask');
  const revised = new Set(['A1-07/stay','A2-02/words','A2-03','M2-00','M2-02','M2-03','M2-X3',
    'M2-X4/example','M2-06/home','M3-X3','M3-03','M3-06','V2-06/speak','V2-06B','V3-00','V3-07N']);
  for (const snapshot of [save, ...save.sceneCheckpoints]) {
    const length = snapshot.notebookLength ?? save.notebook.length;
    const recalled = evening >= 0 && evening < length;
    const suggested = timeSlot >= 0 && timeSlot < length;
    if (snapshot.history?.A1) snapshot.history.A1.home_evening_recalled ??= recalled;
    if (snapshot.history?.V2) snapshot.history.V2.time_slot_suggested ??= suggested;
    const a = snapshot.active;
    if (!a) continue;
    if (a.meeting === 'A1') a.state.home_evening_recalled ??= recalled;
    if (a.meeting === 'A2' || a.meeting === 'A3') a.state.a1_home_evening_recalled ??= recalled;
    if (a.meeting === 'V2') a.state.time_slot_suggested ??= suggested;
    if (a.meeting === 'V3') a.state.v2_time_slot_suggested ??= suggested;
    const source = a.phase === 'dialogue' ? a.node + '/' + a.pending : a.node;
    if (!revised.has(source)) continue;
    const block = nodes[a.node];
    const script = a.phase === 'dialogue' ? block.choices.find(c => c.id === a.pending).dialogue : block.lines;
    const visible = script.filter(line => matches(line.when,a.state));
    if (a.phase === 'choice') {
      if (visible.length) a.context = visible.at(-1);
    } else if (visible.length) {
      const old = a.queue[a.index];
      const index = visible.findIndex(line => line.text === old?.text && line.speaker === old.speaker);
      // An opening recap removed from M2-02 leads straight to the quoted request.
      a.index = index >= 0 ? index : a.node === 'M2-02' ? 0 : Math.min(a.index,visible.length-1);
      a.queue = visible;
      if (a.node === 'M2-X3' && a.phase === 'lines') a.queuedNotes = [...block.notebook];
    }
  }
  save.choiceRevision = 3;
}

// Rehydrate the turn being read; completed choices and past notebook entries stay as played.
function refreshCounsellingDialogue(save) {
  const changed = new Set(['M3-00A','A3-18']);
  if (save.choiceRevision < 6) {
    for (const source of ['M1-10/terms','M2-03','M2-T-scale','M2-06','M3-05',
      'A1-01/support_now','A1-05R/correct','A2-05C/apology','V3-07D']) changed.add(source);
  }
  const ruleIndex = save.notebook.findIndex(note => note.source === 'M1-06/rule');
  if (save.choiceRevision < 5) {
    for (const source of ['M1-08/separate','M3-X3','A3-22','M2-04/exceptions','A2-07',
      'M2-X3/conditions','M3-03/check','V2-K-V']) changed.add(source);
  }
  if (save.choiceRevision === 3) {
    for (const source of ['M1-01C/doubt','M1-04B','M2-X1',
      'M2-T-exceptions','M2-T-exceptions/conditions','M2-T-exceptions/direct','M2-R-exceptions/check',
      'M2-R-exceptions/continue','M2-06/anchor','M2-08','M3-01/continue','M3-01R/ask',
      'M3-R-observation/check','M3-X4','A1-10/meaning','A2-01','A2-02T','A2-03','A2-03/kitchen',
      'A2-06B','A2-06B/request','A2-06B/trained_ambivalence','A2-06B/trained_observation',
      'A2-06B/trained_scaling','A3-12','A3-13O/ask','A3-14X/revisit_draft','A3-20/relationship',
      'V1-01/request','V1-03A/moment','V2-03B/criteria','V2-03B/volume','V2-05/check','V3-01',
      'V3-03O/check','V3-07','V3-07V']) changed.add(source);
  }
  for (const snapshot of [save,...save.sceneCheckpoints]) {
    const termsSuggested = ruleIndex >= 0 && ruleIndex < (snapshot.notebookLength ?? save.notebook.length);
    // Before revision 4 the exceptions course always used the courier.
    if (snapshot.history?.M2) snapshot.history.M2.work_exception_used ??= false;
    const a = snapshot.active;
    if (!a) continue;
    if (a.meeting === 'M1') a.state.terms_suggested ??= termsSuggested;
    if (a.meeting === 'M2') a.state.work_exception_used ??= false;
    if (a.meeting === 'M3') a.state.m2_work_exception_used ??= false;
    const source = a.phase === 'dialogue' ? a.node+'/'+a.pending : a.node;
    if (!changed.has(source)) continue;
    const block = nodes[a.node];
    const script = a.phase === 'dialogue' ? block.choices.find(c=>c.id===a.pending).dialogue : block.lines;
    const visible = script.filter(line=>matches(line.when,a.state));
    if (!visible.length) continue;
    if (a.phase === 'choice') {
      a.context = visible.at(-1);
      continue;
    }
    const old = a.queue[a.index];
    const same = visible.findIndex(line=>line.speaker===old?.speaker && line.text===old.text);
    // A resumed player must hear Anton’s added exchange before his answer goes in the notebook.
    if (source === 'A1-01/support_now' && a.queue.length < visible.length && a.index >= 5) a.index = 5;
    else if (same >= 0) a.index = same;
    else if (source === 'M2-04/exceptions') a.index = 0;
    else a.index = Math.min(a.index,visible.length-1);
    a.queue = visible;
    if (a.phase === 'lines' && ['M3-00A','M3-X3','M3-X4','A2-03'].includes(a.node)) {
      a.queuedNotes = [...block.notebook,...conditionalNotes(block,a.state)];
    }
  }
  save.choiceRevision = 7;
}

function restoreContactNote(save) {
  const index=save.notebook.findIndex(n=>n.source==='A1-12' && n.text==='Вопрос Антона о контакте психолога с Ольгой остался открытым.');
  const answered=snapshot=>(snapshot?.history?.A1 ?? (snapshot?.active?.meeting==='A1' ? snapshot.active.state : null))?.closing==='leave';
  if (index<0 || !answered(save)) return;
  save.notebook[index].text='Перед завершением встречи Антон ещё раз спросил о контакте психолога с Ольгой.';
  const source='A1-12/leave';
  if (save.notebook.some(n=>n.source===source)) return;
  const after=save.notebook.findIndex((n,i)=>i>index && n.source!=='A1-12');
  const at=after<0 ? save.notebook.length : after;
  const text=nodes['A1-12'].choices.find(c=>c.id==='leave').conditional_notebook[0].text;
  save.notebook.splice(at,0,{client:'A',meeting:'A1',source,text});
  for (const cp of save.sceneCheckpoints) {
    if (answered(cp) && cp.notebookLength>=at) cp.notebookLength++;
  }
}

export function migrate(current){const s=clone(current);s.sceneCheckpoints??=[];s.sceneCheckpoints=s.sceneCheckpoints.filter(c=>c.active.meeting!=='A1'||c.active.contentRevision===2||c.active.node==='A1-00I');if(s.active?.meeting==='A1'&&s.active.node?.startsWith('A1-'))s.active.state.practice_result??='';const wording=s.active?.meeting==='M1'?m1Wording:s.active?.meeting==='A1'?antonWording:null;if(wording){for(const line of [...(s.active.queue||[]),s.active.context])if(line&&wording[line.text])line.text=wording[line.text];}for(const active of [s.active,...s.sceneCheckpoints.map(c=>c.active)])for(const line of [...(active?.queue||[]),active?.context])if(line){if(active?.node==='A1-04'&&active.state?.entry==='trigger'){if(line.text==='Вот после этой фотографии я и написал. Сейчас прочитаю, как было.'||line.text==='Вот после этой фотографии я и разозлился. Сейчас прочитаю переписку с начала.')line.portrait='showing';if(line.text==='Антон берёт телефон с подлокотника и открывает переписку.'){line.text='Антон поворачивает телефон к себе и открывает переписку.';line.portrait='reading';line.when={entry:'trigger'};}}if(active?.meeting==='A1'&&antonWording[line.text])line.text=antonWording[line.text];if(active?.meeting==='V1'&&veraWording[line.text])line.text=veraWording[line.text];if(confidentialityWording[line.text])line.text=confidentialityWording[line.text];}
  for (const active of [s.active, ...s.sceneCheckpoints.map(c => c.active)]) {
    // These saves may already be waiting on a choice introduced or expanded since the last visit.
    if (active?.meeting === 'M2' && active.phase === 'choice') {
      active.options = nodes[active.node].choices.filter(choice => matches(choice.when, active.state)).map(choice => choice.id);
    }
    if (active?.phase === 'lines' && revisedOpenings.has(active.node) &&
        !(active.node === 'A3-00' && !active.contentRevision) &&
        active.queue[0]?.speaker !== 'Психолог') {
      const opening = nodes[active.node].lines;
      // M3-00A also follows the postponed-question branch, after the greetings.
      if (active.node !== 'M3-00A' || matches(opening[0].when, active.state)) {
        const queue = opening.filter(line => matches(line.when, active.state));
        if (active.index > 0) active.index += queue.length - active.queue.length;
        active.queue = queue;
      }
    }
    if (active?.node === 'M2-00' && active.queue[0]?.speaker === 'Марина') {
      active.queue.unshift({...nodes['M2-00'].lines[0]});
      if (active.index > 0) active.index++;
    }
    if (active?.meeting === 'V3') {
      // On the old direct route the discussion of the presentation began before Vera could reply.
      if (active === s.active && active.node === 'V3-01' && active.phase === 'lines' && active.index === 0 &&
          active.context?.text === oldVeraInvitation && active.state.v2_strain && active.state.v2_expectation_open === false) {
        active.context = {...nodes['V3-00'].lines[15]};
        enter(s, 'V3-00R');
        const checkpoint = s.sceneCheckpoints.at(-1);
        if (checkpoint?.active.node === 'V3-01') checkpoint.active = clone(active);
      }
      const inOpening = ['V3-00','V3-00R'].includes(active.node);
      for (const line of [...active.queue, active.context]) {
        if (line?.text === oldVeraAvoidance) {
          line.text = nodes['V3-00'].lines.find(l => l.when?.v2_term_loop && l.when.v2_plan === 'none').text;
        }
        if (inOpening && line?.text === oldVeraInvitation) line.text = nodes['V3-00'].lines[15].text;
        if (inOpening && line?.text === oldVeraExpectation) line.text = nodes['V3-00R'].lines[0].text;
      }
    }
    refreshVeraMeeting(active);
    if (active?.meeting === 'V2' && !active.state.v1_closing_deferred) {
      for (const line of [...active.queue, active.context]) {
        if (line?.text === 'Попробовала представить, что меня не выбрали. Первая мысль: ну всё, какой из меня руководитель? Хотя отказа-то пока даже не было.') {
          line.text = nodes['V2-00'].lines.find(l => l.when?.v1_task === 'rejection' && l.when.v1_agreement === 'personal').text;
        }
      }
    }
    if (active?.node === 'V2-03B') {
      for (const line of [...active.queue, active.context]) {
        if (line?.text === 'Да, конечно. Давайте останемся с тем вечером.') {
          line.text = nodes['V2-03B'].lines[1].text;
        }
      }
    }
    refreshFinalMeeting(active);
    if (active?.node === 'A3-14X' && active.state.friday_misread && !active.state.friday_detail) {
      // Old saves recorded which question the player chose, but only kept one generic response.
      const question = active.decisions.findLast(d => ['A3-14E','A3-14A','A3-14S'].includes(d.node));
      const detail = question && nodes[question.node].choices.find(c => c.id === question.choice)?.effects.friday_detail;
      if (detail) {
        active.state.friday_detail = detail;
        if (active.phase === 'dialogue' && active.pending === 'time') {
          const time = nodes[active.node].choices.find(c => c.id === 'time');
          active.queue = time.dialogue.filter(line => matches(line.when,active.state));
        }
      }
    }
    if (active?.node === 'A3-15' && active.phase === 'dialogue' && active.pending === 'reconsider' &&
        active.queue[0]?.text === 'Я зря {{поддержал|поддержала}} мысль, что Кирилл вам что-то должен в ответ. Что он сам предложил во вторник?') {
      // Honour the old button if the player is still on its opening line. Once the advice was heard, keep its consequence.
      if (active.index === 0) {
        active.pending = 'request';
        const decision = active.decisions.at(-1);
        if (decision?.node === active.node && decision.choice === 'reconsider') {
          decision.choice = 'request';
          decision.options = decision.options.map(id => id === 'reconsider' ? 'request' : id);
        }
      }
      const chosen = nodes[active.node].choices.find(choice => choice.id === active.pending);
      active.queue = chosen.dialogue.filter(line => matches(line.when, active.state));
    }
    if (['A3-14X','A3-15'].includes(active?.node) && active.phase === 'choice') {
      active.options = nodes[active.node].choices.filter(choice => matches(choice.when, active.state)).map(choice => choice.id);
    }
    if (active?.node === 'A3-17') {
      const lines = nodes['A3-17'].lines;
      if (active.phase === 'lines' && active.queue[1]?.text === oldAntonPause) {
        // A new screen follows the pause. Keep saves on the same conditional callback.
        active.queue = lines.filter(line => matches(line.when,active.state));
        if (active.index > 1) active.index++;
      }
      if (active.context?.text === oldAntonPause) active.context = {...lines[2]};
    }
    if (active?.meeting === 'A3') {
      for (const line of [...active.queue, active.context]) {
        const revisedLine = revisedAntonLines.get(line?.text);
        if (revisedLine) Object.assign(line, revisedLine);
      }
    }
    const revisedWording = active?.meeting === 'M2' ? m2Wording : active?.meeting === 'A2' ? a2Wording : null;
    if (revisedWording) {
      const pendingQuestion = active.meeting === 'M2' && active.state.old_doubt_pending;
      for (const line of [...active.queue, active.context]) {
        if (!line || !Object.hasOwn(revisedWording, line.text)) continue;
        const text = revisedWording[line.text];
        line.text = pendingQuestion && text === nodes['M2-09'].lines[0].text
          ? nodes['M2-09'].lines[1].text
          : text;
      }
    }
    if (active?.node === 'A2-03' && active.queuedNotes) {
      active.queuedNotes = active.queuedNotes.map(note => a2Wording[note] ?? note);
    }
    if (active?.node === 'V1-08' && active.queuedNotes) {
      active.queuedNotes = active.queuedNotes.map(note => veraWording[note] ?? note);
    }
  }
  for (const snapshot of [s, ...s.sceneCheckpoints]) {
    const prior = snapshot.history?.V2;
    if (prior?.method_repair_requested && prior.unfounded_blame && !prior.blame_withdrawn &&
        !prior.blame_retained && !snapshot.completed.includes('V3') && snapshot.active?.meeting !== 'V3') {
      prior.blame_retained = true;
    }
  }
  for (const note of s.notebook) {
    if (note.meeting === 'V3') note.text = veraFinalNotes[note.text] ?? note.text;
    if (note.meeting === 'A3') note.text = antonFinalNotes[note.text] ?? note.text;
    if (note.meeting === 'M3') note.text = marinaFinalNotes[note.text] ?? note.text;
    if (note.source === 'A2-03') note.text = a2Wording[note.text] ?? note.text;
    if (note.source === 'V1-08') note.text = veraWording[note.text] ?? note.text;
  }
  if (!s.choiceRevision) refreshChoiceRevision(s);
  if (s.choiceRevision === 1) refreshSavedDialogue(s);
  if (s.choiceRevision === 2) restoreConsultationExamples(s);
  if (s.choiceRevision >= 3 && s.choiceRevision < 7) refreshCounsellingDialogue(s);
  restoreContactNote(s);
  for (const active of [s.active,...s.sceneCheckpoints.map(cp=>cp.active)]) {
    if (active?.node==='A3-21' && active.phase==='choice') {
      active.options=nodes['A3-21'].choices.filter(c=>matches(c.when,active.state)).map(c=>c.id);
    }
  }
  s.tutorial??={stage:s.active||s.completed.length?'done':'library',libraryVisited:false,notebookVisited:false};for(const n of appointmentNotes())if(!s.notebook.some(x=>x.client===n.client&&x.text===n.text))s.notebook.push(n);return s;}
function requireThat(ok,message) {if(!ok)throw new Error(message);}
function addNotes(save,texts,source) {
  for(const text of texts.flat(Infinity)){const client=save.active.meeting[0];if(!save.notebook.some(n=>n.client===client&&n.text===text))save.notebook.push({client,meeting:save.active.meeting,source,text});}
}
function phase(node,state,when,notes) {
  for(const e of story.conditional_effects){if(e.node!==node.id||(e.phase||'before_lines')!==when||!matches(e.when,state))continue;
    if(e.compute)state.clean_close=state.boundary!=='deferred'&&!state.authority_weapon&&!state.overreach_repaired;
    Object.assign(state,e.set||{});if(e.notebook)notes.push(e.notebook);
  }
}
function conditionalNotes(block, state) {
  return (block.conditional_notebook || []).filter(note => matches(note.when, state)).map(note => note.text);
}
function settleNode(save) {
  const a=save.active,n=nodes[a.node];if(a.queue.length)a.context=a.queue[a.queue.length-1];addNotes(save,a.queuedNotes,n.id);a.queuedNotes=[];
  Object.assign(a.state,n.after_effects||{});const notes=[...(n.after_notebook||[])];phase(n,a.state,'after_lines',notes);addNotes(save,notes,n.id);
  a.options=n.choices.filter(c=>matches(c.when,a.state)).map(c=>c.id);
  if(a.node===a.meeting+'-END'){complete(save);return;}
  if(a.options.length){a.phase='choice';a.queue=[];a.index=0;return;}
  const tos=[...(n.to?[n.to]:[]),...(n.transitions||[]).filter(t=>matches(t.when,a.state)).map(t=>t.to)];
  requireThat(tos.length===1,'Сценарий не определяет продолжение.');enter(save,tos[0]);
}
function enter(save,id) {
  const a=save.active,n=nodes[id];requireThat(n,'Сцена не найдена.');a.steps=(a.steps||0)+1;requireThat(a.steps<300,'Слишком много переходов.');
  a.node=id;a.index=0;a.options=[];a.pending=null;Object.assign(a.state,n.effects||{});const notes=[...(n.notebook||[])];
  for(const key of n.before_macros||[]){for(const rule of story.state_macros[key].rules){if(matches(rule.when,a.state)){Object.assign(a.state,rule.set||{});if(rule.notebook)notes.push(rule.notebook);}}}
  phase(n,a.state,'before_lines',notes);
  notes.push(...conditionalNotes(n,a.state));
  a.queue=n.lines.filter(l=>matches(l.when,a.state));a.queuedNotes=notes;a.phase='lines';
  // The end-of-session payment message is rendered by the receipt, after the actual award.
  if(id===a.meeting+'-END')a.queue=a.queue.filter(l=>l.speaker!=='Интерфейс');
  if(!a.queue.length)settleNode(save);
}
function finishChoice(save) {
  const a=save.active,c=nodes[a.node].choices.find(c=>c.id===a.pending);
  if(a.queue.length)a.context=a.queue[a.queue.length-1];addNotes(save,[...c.notebook,...conditionalNotes(c,a.state)],a.node+'/'+c.id);Object.assign(a.state,c.effects||{});enter(save,c.to);
}
function complete(save) {
  const a=save.active;requireThat(a.state.session_complete&&!save.completed.includes(a.meeting),'Встреча уже завершена.');
  if (save.comparison) {
    save.comparison.meetings[a.meeting] = {
      version:a.statsVersion ?? cohort, meeting:a.meeting, decisions:a.decisions, ending:closing(a.meeting,a.state)
    };
  }
  save.history[a.meeting]=clone(a.state);save.completed.push(a.meeting);save.balance+=1000;save.receipt={meeting:a.meeting,income:1000};save.active=null;
}
// Compact checkpoints: notebook entries are append-only; later checkpoints are discarded on rewind.
function checkpoint(save){
  const {active,completed,history,balance,courses,ownedNotes,reading}=save;
  save.sceneCheckpoints.push(clone({active,completed,history,balance,courses,ownedNotes,reading,notebookLength:save.notebook.length}));
}
function prepareSceneReset(save){
  requireThat(save.settings.developer,'Включите режим разработчика.');
  if(!save.active)return;
  const meeting=save.active.meeting;
  const oldAntonFinal = meeting==='A3' && save.active.contentRevision!==3;
  if (oldAntonFinal && save.sceneCheckpoints.some(c=>c.active.node==='A3-00') &&
      save.sceneCheckpoints.at(-1)?.active.node===save.active.node) return;
  if((meeting==='A1'&&save.active.contentRevision!==2)||oldAntonFinal){
    // A structural rewrite cannot replay the old route through newly added choices.
    // Offer the beginning of A1 without touching the running meeting or inventing decisions.
    const baseline=clone(save);baseline.active=null;baseline.receipt=null;
    baseline.notebook=baseline.notebook.filter(n=>n.meeting!==meeting);
    baseline.sceneCheckpoints=baseline.sceneCheckpoints.filter(c=>c.active.meeting!==meeting);
    const restarted=apply(baseline,{type:'start'});
    save.sceneCheckpoints=restarted.sceneCheckpoints;return;
  }
  // Use the stored route and notebook lengths when every stage already has a checkpoint.
  const checkpoints = save.sceneCheckpoints.filter(c => c.active.meeting === meeting);
  if (checkpoints[0]?.active.node === story.meeting_starts[meeting] &&
      checkpoints.at(-1)?.active.node === save.active.node) return;
  // Older saves retain decisions for the current meeting. Replay them to recover exact entry states.
  let replay=clone(save);replay.sceneCheckpoints=[];replay.active=null;replay.receipt=null;
  replay.notebook=replay.notebook.filter(n=>n.meeting!==meeting);
  replay=apply(replay,{type:'start'});
  let decision=0;
  for(let i=0;i<10000;i++){
    requireThat(replay.active,'Не удалось восстановить начало сцены.');
    if(replay.active.node===save.active.node){
      const original = save.notebook.slice(0,replay.notebook.length);
      const comparable = original.map(note => meeting === 'A3' && note.meeting === 'A3' && priorContactNotes[note.text]
        ? {...note,text:priorContactNotes[note.text]} : note);
      requireThat(JSON.stringify(replay.notebook)===JSON.stringify(comparable),'Записи сохранения отличаются от сценария.');
      save.sceneCheckpoints=[...save.sceneCheckpoints.filter(c=>c.active.meeting!==meeting),...replay.sceneCheckpoints];return;
    }
    // In the old neutral route this node advanced automatically, without notes or a decision.
    if (save.active.legacyImplicitReview && replay.active.node === 'A3-04R' && !replay.active.state.pressure_open) {
      replay.sceneCheckpoints = replay.sceneCheckpoints.filter(c => c.active.node !== 'A3-04R');
      enter(replay,'A3-04S');
      checkpoint(replay);
      continue;
    }
    if (replay.active.node === 'V3-00R' && replay.active.state.v2_strain &&
        replay.active.state.v2_expectation_open === false && !save.notebook.some(n => n.source === 'V3-00R')) {
      // Rebuild old checkpoints without retroactively granting a notebook entry.
      replay.sceneCheckpoints = replay.sceneCheckpoints.filter(c => c.active.node !== 'V3-00R');
      enter(replay,'V3-01');
      checkpoint(replay);
      replay.sceneCheckpoints.at(-1).active.context = {...nodes['V3-00'].lines[15],text:oldVeraInvitation};
      continue;
    }
    if (replay.active.node === 'M1-13R' && replay.active.phase === 'choice' &&
        save.active.decisions[decision]?.node !== 'M1-13R') {
      const answer = nodes['M1-13R'].choices.find(c => c.id === 'no_task');
      addNotes(replay, answer.notebook, 'M1-13R');
      Object.assign(replay.active.state,answer.effects);
      enter(replay,answer.to);
      checkpoint(replay);
      continue;
    }
    if(replay.active.phase==='choice'){
      const d=save.active.decisions[decision++];
      requireThat(d&&d.node===replay.active.node,'Не удалось восстановить решения.');
      replay=apply(replay,{type:'choose',id:d.choice});
    }else replay=apply(replay,{type:'next'});
  }
  throw new Error('Не удалось восстановить начало сцены.');
}
export function apply(current,action) {
  const save=migrate(current);
  switch(action.type){
    case 'prepareSceneReset': prepareSceneReset(save);break;
    case 'resetScene': {
      requireThat(save.settings.developer,'Включите режим разработчика.');
      const index=save.sceneCheckpoints.findIndex(c=>c.active.node===action.node);
      requireThat(index>=0,'Эта сцена ещё не пройдена.');
      const {notebookLength,...snapshot}=clone(save.sceneCheckpoints[index]);
      requireThat(notebookLength<=save.notebook.length,'Записи сцены недоступны.');
      if (save.comparison) {
        save.comparison.excluded = true;
        for (const meeting of Object.keys(save.comparison.meetings)) {
          if (!snapshot.completed.includes(meeting)) delete save.comparison.meetings[meeting];
        }
      }
      Object.assign(save,snapshot);save.notebook=save.notebook.slice(0,notebookLength);
      save.sceneCheckpoints=save.sceneCheckpoints.slice(0,index+1);save.receipt=null;
      if(save.active.meeting==='A3' && save.active.node==='A3-00' && story.meeting_starts.A3!=='A3-00'){
        save.active=null;save.sceneCheckpoints.pop();return apply(save,{type:'start'});
      }
      if(save.active.meeting==='A1'&&save.active.contentRevision!==2){
        requireThat(save.active.node==='A1-00I','Для этой версии доступно начало встречи.');
        save.active=null;save.sceneCheckpoints.pop();return apply(save,{type:'start'});
      }
      save.revision++;return save;
    }
    case 'reset': return {...fresh(),revision:save.revision+1};
    case 'setup':
      requireThat(!save.profile&&['male','female'].includes(action.gender),'Персонаж уже создан.');save.comparison={run:crypto.randomUUID(),excluded:false,meetings:{}};save.profile={name:(action.name||'').trim().slice(0,40)||'Психолог',gender:action.gender};break;
    case 'tutorialVisit': requireThat(!save.active&&['library','notebook','training'].includes(action.page),'Раздел недоступен.');save.tutorial[action.page+'Visited']=true;break;
    case 'tutorialNext': requireThat(!save.active,'Сейчас идёт встреча.');if(save.tutorial.stage==='library'){requireThat(save.tutorial.libraryVisited,'Сначала загляните в Библиотеку.');save.tutorial.stage='notebook';}else if(save.tutorial.stage==='notebook'){requireThat(save.tutorial.notebookVisited,'Сначала загляните в Блокнот.');save.tutorial.stage='done';}break;
    case 'start': {
      requireThat(save.tutorial.stage==='done','Сначала закончите знакомство с кабинетом.');
      requireThat(save.profile&&!save.active&&!save.receipt&&save.completed.length<story.order.length,'Встреча недоступна.');
      const meeting=story.order[save.completed.length],state=clone(story.state_defaults_by_meeting[meeting]);
      for(const [m,old] of Object.entries(save.history))if(m[0]===meeting[0])for(const k of Object.keys(story.state_defaults_by_meeting[m]))state[m.toLowerCase()+'_'+k]=old[k];
      for(const c of story.courses)state[c.flag]=save.courses.includes(c.id);state.player_gender=save.profile.gender;
      const concert = meeting==='A3' && story.meeting_starts.A3==='A3-10';
      save.active={meeting,statsVersion:concert?concertCohort:cohort,...(concert?{contentRevision:3}:['A1','A3'].includes(meeting)?{contentRevision:2}:['M3','V2','V3'].includes(meeting)?{contentRevision:1}:{}),state,phase:'lines',node:null,queue:[],index:0,options:[],queuedNotes:[],pending:null,steps:0,decisions:[]};
      let start=nodes[story.meeting_starts[meeting]];
      // Appointment facts are already available in the Notebook. Apply their start choice exactly once.
      if(meeting.endsWith('1')&&start.choices.length===1&&start.choices[0].id==='start'){
        Object.assign(state,start.effects||{});addNotes(save,[...(start.notebook||[]),...(start.choices[0].notebook||[])],start.id);Object.assign(state,start.choices[0].effects||{});enter(save,start.choices[0].to);
      }else enter(save,start.id);break;
    }
    case 'next': {
      const a=save.active;requireThat(a&&['lines','dialogue'].includes(a.phase),'Сначала выберите ответ.');
      if(a.index+1<a.queue.length)a.index++;else if(a.phase==='dialogue')finishChoice(save);else settleNode(save);break;
    }
    case 'choose': {
      const a=save.active;requireThat(a&&a.phase==='choice'&&a.options.includes(action.id),'Этот ответ сейчас недоступен.');
      const c=nodes[a.node].choices.find(c=>c.id===action.id);a.pending=c.id;a.decisions.push({node:a.node,choice:c.id,options:[...a.options]});a.options=[];a.queue=c.dialogue.filter(l=>matches(l.when,a.state));a.index=0;a.phase='dialogue';if(!a.queue.length)finishChoice(save);break;
    }
    case 'dismissReceipt':requireThat(save.receipt,'Нет завершённой встречи.');save.receipt=null;break;
    case 'buy': {
      requireThat(save.profile&&!save.active,'Покупки доступны между встречами.');
      const item=[...story.courses,...story.library].find(x=>x.id===action.id);requireThat(item&&save.completed.length>=item.unlock_after_sessions,'Материал пока недоступен.');
      const list=item.flag?save.courses:save.ownedNotes;requireThat(!list.includes(item.id)&&save.balance>=item.price,'Недостаточно средств или материал уже открыт.');save.balance-=item.price;list.push(item.id);break;
    }
    case 'read':requireThat(!save.active&&save.ownedNotes.includes(action.id),'Библиотека недоступна.');save.reading[action.id]={read:true,last_screen:1};break;
    case 'settings':if('large' in action)save.settings.large=!!action.large;if('developer' in action)save.settings.developer=!!action.developer;break;
    default:throw new Error('Неизвестное действие.');
  }
  if(save.active&&save.active.node!==current.active?.node)checkpoint(save);
  save.revision++;return save;
}
export function currentScreen(save){const a=save.active;return a&&a.queue[a.index]||null;}
function displayChoice(choice, state) {
  const variant = choice.conditional_labels?.find(row => matches(row.when,state));
  return variant ? {...choice,label:variant.label} : choice;
}
export function choices(save) {
  return visibleChoices(save).filter(row => !row.locked).map(row => row.choice);
}
export function visibleChoices(save) {
  const active = save.active;
  if (active?.phase !== 'choice') return [];
  const ordinary = [], skills = [];
  for (const choice of nodes[active.node].choices) {
    const course = story.courses.find(item => choice.when?.[item.flag] === true);
    const locked = !active.options.includes(choice.id);
    if (locked && (!course || active.state[course.flag] || !matches(choice.when, {...active.state, [course.flag]:true}))) continue;
    const group = course ? skills : ordinary;
    group.push({choice:displayChoice(choice,active.state), course, locked});
  }

  // Use the run's random ID so looking in the notebook or reloading preserves the order.
  // Saves made before comparisons existed use their original profile as a stable fallback.
  const seed = active.node + '/' + (save.comparison?.run ?? save.profile?.name ?? '');
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  for (const group of [ordinary, skills]) {
    for (let i = group.length - 1; i > 0; i--) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const j = Math.floor((state / 0x100000000) * (i + 1));
      [group[i], group[j]] = [group[j], group[i]];
    }
  }
  return ordinary.concat(skills);
}
// Keep the pause and an applicable learned technique visible together in Vera's short menu.
export function groupReplies(node, options) {
  const available = options.filter(row => !row.locked);
  const locked = options.filter(row => row.locked);
  if (!['V3-03', 'V3-04'].includes(node) || available.length <= 3) {
    return {shown:available, extra:[], locked};
  }
  let shown = available.slice(0, 3);
  if (node === 'V3-03') {
    const technique = available.find(row => row.course?.id === 'observation') ?? available.find(row => row.course);
    if (technique) {
      const ordinary = available.find(row => !row.course && row.choice.id !== 'pause');
      shown = available.filter(row => row === ordinary || row.choice.id === 'pause' || row === technique);
    }
  }
  return {shown, extra:available.filter(row => !shown.includes(row)), locked};
}
const finalDetails = {
  marina:{meeting:'M3', success:'Марина заметила, когда соглашается из страха подвести, и выбрала, что хочет делать иначе.', gaps:{
    pressure_pending:'Марина всё ещё не согласна с советом вернуться к прежнему порядку. Она хочет подумать, готова ли дальше обсуждать это с вами.', old_doubt_pending:'К вопросу о том, чего Марина ждёт от встреч, вы вернулись перед прощанием. Она взяла время подумать, хочет ли продолжать работу.', guarantee_pending:'Марину по-прежнему тревожит обещание, что другие поймут её отказ.', understanding:'Марина пока не уверена, что в момент просьбы сможет отличить собственное желание помочь от страха подвести человека.', goal:'Марина пока не выбрала свой ориентир на следующую неделю.'}},
  anton:{meeting:'A3', success:'Антон связал требования к сыну со страхом потерять близость и выбрал, что готов сказать Кириллу сам.', gaps:{
    ethics_open:'Антон по-прежнему готов ссылаться на мнение психолога в разговоре с Ольгой.', guarantee_open:'Антон всё ещё рассчитывает на обещанный результат в отношениях с сыном.', pressure_open:'Осталось ожидание, что Кирилл обязан ответить отцу взаимностью.', understanding:'Антону пока трудно отделить то, чего он сам ждёт от Кирилла, от того, о чём сын его просит.', goal:'Дальнейшую цель своих встреч Антон пока не сформулировал.', support_ready:'Не успели разобрать на конкретном случае, как Антон может предложить помощь и оставить решение сыну.'}},
  vera:{meeting:'V3', success:'Вера разобралась, когда подготовка помогает выбрать работу, а когда позволяет отложить возможный отказ. Она определила, что хочет выяснить дальше.', gaps:{
    pressure_unrepaired:'Вера не согласилась с предложенным ей решением о работе.', evidence_ready:'Вы разобрали вечер с письмом, но не проверили вместе с Верой, в какой момент ожидание оценки повлияло на её правки.', understanding:'Вера пока не подтвердила, что именно ожидание оценки мешает ей принять решение.', goal:'Вере ещё предстоит определить, что ей важно выяснить для собственного решения.'}}
};
function antonClosingDetail(state, secondMeeting) {
  if (state.direction_order && state.chosen_action) {
    return 'Антон решил сначала предупредить Кирилла про машину, а после концерта спросить, как всё прошло. Ему хочется услышать сына, даже если тому ничего от него не нужно.';
  }
  if (state.small_words) {
    return 'Антон хочет сказать Кириллу, как ему понравилась их поездка во вторник. На встрече он попробовал произнести это вслух и нашёл слова, которые ему подходят.';
  }
  if (state.shared_story) {
    return 'Антон вспомнил, как они с Кириллом разговорились у школы. Ему хочется почаще так разговаривать с сыном, и теперь он знает, с чего сам может начать.';
  }
  if (state.reply_kind === 'both') {
    return 'Антон отрепетировал ответ сыну. Он может отказаться везти колонки и при этом прямо сказать Кириллу, что ему хотелось бы прийти на концерт.';
  }
  if (state.personal_words && state.chosen_action) {
    return 'Антон хочет сам позвонить Кириллу после концерта, расспросить про музыку и дать ему рассказать столько, сколько захочется. Для такого звонка можно обойтись без просьбы о помощи.';
  }
  if (state.reply_kind === 'number') {
    return 'Антон придумал, как предложить Кириллу номер грузового такси. Если сын справится сам, Антону всё равно будет о чём с ним поговорить.';
  }
  if (state.after_concert) {
    return 'Антон хочет сам позвонить после концерта. Он заметил, что может поинтересоваться делами Кирилла, даже если сын не обратился к нему за помощью.';
  }
  if (secondMeeting?.prepared_ambivalence && state.reply_kind) {
    return 'Антон уже попробовал вслух, как позвонить Кириллу просто потому, что соскучился. После концерта он хочет узнать, как всё прошло, даже если сыну не понадобится его помощь.';
  }
  if (state.own_goal_named && state.reply_kind) {
    return 'Антон вспомнил, как они с Кириллом разговорились и смеялись у школьных ворот. На следующей встрече он хочет рассказать, удалось ли ему самому позвонить сыну после концерта.';
  }
  return finalDetails.anton.success;
}
function veraOpenConcern(state) {
  if (state.pressure_unrepaired) return 'Вера пока не решила, хочет ли увольняться. После разговора у неё осталось ощущение, что за неё уже решили.';
  if (state.bias_retained) return 'Вере запомнились ваши слова о том, что руководительнице так удобно. Теперь она боится, что будет искать подвох в любом её ответе.';
  if (state.discipline_proposed) return 'Вера хотела разобраться, почему ей страшно получить отказ. После совета отправить письмо этот вопрос для неё остался открытым.';
  if (state.expectation_unresolved) return 'Вера ушла с сомнением, чего вы ждёте от неё к следующей встрече.';
  if (state.course_unresolved) return 'Вере не подошёл предложенный приём. Вы пока не обсудили, как ей самой удобнее разбирать такие ситуации.';
  return '';
}
function veraClosingDetail(state, fallback) {
  const concern=veraOpenConcern(state);
  if (concern) return concern;
  if (!state.understanding) {
    if (state.sending_retracted) return 'Вы сняли требование отправить письмо. Вера хочет понять, что с ней происходит, когда остаётся нажать «Отправить».';
    if (state.evidence_ready && !state.summary_attempted) return 'Вы разобрали, что произошло с письмом. Вера хочет проверить на другом примере, всегда ли в такие моменты боится отказа.';
    if (state.v2_understanding) return 'Вера помнит, как испугалась отказа. Ей пока трудно понять, когда она правит письмо из-за этого страха, а когда просто хочет точнее выразиться.';
    if (state.summary_attempted) return 'Вера заметила, как подолгу сидит над письмом. Почему ей бывает так трудно закончить, для неё пока открытый вопрос.';
  }
  if (state.understanding && !state.goal && state.direction_named) {
    if (state.author_contact_matters && state.plan === 'vacancy') {
      const next = state.role_criteria
        ? 'Вы пока не выбрали, к чему вернуться вместе, если Вера снова застрянет перед отправкой письма.'
        : 'Вы пока не разобрали, как выглядел бы подходящий ей рабочий день. А узнать, какие обязанности предлагают на самом деле, можно только в редакции.';
      return 'Вере важно, чтобы на новой должности осталось время на работу с авторами. ' + next;
    }
    if (!state.role_criteria && state.plan === 'vacancy') return 'Вера знает, о чём хочет спросить в редакции. Вы пока не обсудили, какой ответ поможет ей решить, подходит ли эта работа.';
    if (state.author_contact_matters && state.plan === 'current') return 'Вере важно сохранить работу с авторами. Она хочет обсудить, что сможет решать сама в своём издательстве.';
    if (!state.role_criteria && state.plan === 'current') return 'Вера решила поговорить о своей роли в издательстве. Вы пока не выяснили, какой ответ поможет ей решить, хочет ли она остаться.';
    return 'Вера назвала, что ей важно выяснить. Как продолжить работу над этим вопросом, вы пока не договорились.';
  }
  return fallback;
}
export function clientOutcomes(save) {
  requireThat(save.completed.length===9&&!save.active&&!save.receipt,'Итог доступен после всех встреч.');
  return Object.entries(finalDetails).map(([client, info])=>{
    const state=save.history[info.meeting];
    const contract=story.endings[client];
    const missing=Object.keys(contract).filter(key=>state[key.slice(3)]!==contract[key]).map(key=>key.slice(3));
    const achieved=missing.length===0;
    let detail=achieved && client==='anton' ? antonClosingDetail(state,save.history.A2) : info.success;
    if (!achieved) {
      const gap=Object.keys(info.gaps).find(key=>missing.includes(key));
      detail=info.gaps[gap];
      if (client === 'marina' && state.pressure_pending && state.late_agreement_review === 'keep') {
        detail = 'Вы снова предложили Марине вернуться к прежнему порядку. Марина ответила, что её такой совет не устраивает.';
      } else if (client === 'marina' && missing[0] === 'understanding' && !state.pressure_pending && !state.old_doubt_pending) {
        detail = state.m2_understanding
          ? 'Марина замечает, когда боится кого-то подвести. Ей пока трудно вовремя понять, хватит ли у неё сил на просьбу.'
          : 'Марина видит, как у неё прибавляется работа. Она хочет ещё подумать, почему берётся за лишнее.';
      } else if (client==='marina' && state.pressure_pending && state.old_doubt_pending === false) {
        detail='Вы признали, что совет Марине не подошёл. Для неё остался важный вопрос: сможет ли она открыто с вами спорить.';
      }
      if (client==='vera') detail=veraClosingDetail(state,detail);
      if (client==='anton' && gap==='understanding' && state.direction_order && state.reply_kind==='practical') {
        detail='Антон заметил, что в ответ на помощь с колонками ждал целого вечера вдвоём с Кириллом. Что сказать сыну про пятницу, он решил. А получится ли у них видеться, когда помощь не нужна, он пока не знает.';
      }
      if (client==='anton' && missing.includes('goal') && state.own_goal_named) {
        if (state.trip_misread || state.friday_misread) detail='Антон назвал, чего хочет от разговора с сыном, но остался не согласен с тем, как вы применили приём.';
        else if (state.a1_boundary==='deferred' && !state.a2_boundary_clear && !state.boundary_clear) detail='Вы с Антоном отложили вопрос о совместной встрече с Ольгой.';
      }
    }
    if (client==='vera' && achieved) {
      const concern=veraOpenConcern(state);
      if (concern) detail+=' '+concern;
    }
    return {meeting:info.meeting, achieved, detail};
  });
}
export function result(save){return clientOutcomes(save).filter(c=>c.achieved).length;}
export function validSave(s){return s&&s.format===1&&s.storyVersion===story.version&&Number.isInteger(s.revision)&&Array.isArray(s.completed)&&s.completed.every((m,i)=>m===story.order[i])&&s.completed.length<=9&&Array.isArray(s.courses)&&s.courses.every(id=>story.courses.some(c=>c.id===id))&&Array.isArray(s.ownedNotes)&&s.ownedNotes.every(id=>story.library.some(c=>c.id===id))&&s.balance===s.completed.length*1000-story.courses.filter(c=>s.courses.includes(c.id)).reduce((x,c)=>x+c.price,0)-story.library.filter(c=>s.ownedNotes.includes(c.id)).reduce((x,c)=>x+c.price,0)&&(!s.active||s.active.meeting===story.order[s.completed.length]&&nodes[s.active.node]);}

// Source numbering is stable across conditionally skipped lines and reloads.
export function dialogueReference(save){
  const a=save.active;if(!a)return '';
  if(a.phase==='choice')return a.node+' / выбор';
  const node=nodes[a.node];
  const source=a.phase==='dialogue'?node?.choices.find(c=>c.id===a.pending)?.dialogue:node?.lines;
  let cursor=-1;
  for(const shown of (a.queue||[]).slice(0,a.index+1)){
    const next=source?.findIndex((line,i)=>i>cursor&&line.text===shown.text&&line.speaker===shown.speaker)??-1;
    if(next<0)return a.node+' / экран '+(a.index+1);
    cursor=next;
  }
  return a.node+(a.phase==='dialogue'?'/'+a.pending:'')+' / реплика '+(cursor+1);
}
