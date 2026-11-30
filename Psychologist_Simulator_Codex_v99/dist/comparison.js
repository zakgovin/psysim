import {matches} from './conditions.js';
// Bump the cohort when the meaning of a decision, its eligibility or an ending changes.
export const previousCohort = '0.10-decisions-5';
export const cohort = '0.10-decisions-6';
export const previousConcertCohort = '0.10-anton-concert-3';
export const concertCohort = '0.10-anton-concert-4';
export const legacyAntonHighlight = {'A3-04':'Как Антон хотел договориться о встрече с Кириллом'};
export const minPeers = 10;
// The comparison shows moments the player can recognise from the client's story.
export const highlights = {
  'M2-06':'О чём вы договорились после субботней подмены?',
  'M3-05':'На что Марина хочет опереться в следующем разговоре?',
  'A2-06':'Как Антону предложить сыну встретиться?',
  'A3-18':'Что ответить Кириллу, если в пятницу нужна машина?',
  'V1-09':'Что делать с письмом в другую редакцию?',
  'V2-06':'О чём Вера решила поговорить с руководительницей?',
  'V3-04':'Остаться в издательстве или искать другую работу?'
};
// Earlier clients can still submit reports and retrieve their original charts.
export const recordedHighlights = {...highlights,
  'M1-10':true, 'M2-04':true, 'M3-04':true, 'A1-09':true, 'V3-06':true
};
const memories = {
  'M2-06':{
    work:'Если снова попросят выйти на подмену, Марина спросит начальника, какую из её задач можно перенести.',
    home:'Марина хочет в выходной оставить ужин Илье и заняться своими делами, пока он готовит.',
    none:'Вы с Мариной решили обойтись без задания. В следующий раз она расскажет, как всё вышло.',
    work_step:'Марина решила выяснить, сколько займёт подмена, и дать себе время на ответ.',
    bounded:'Марина предложит взять только часть подмены. Если нужен целый день, спросит, что можно перенести.',
    anchor:'Перед ответом начальнику Марина заглянет в календарь и скажет, когда сможет дать ответ.',
    return:'Вы с Мариной подобрали слова на случай, если она уже сказала «да», а потом увидела, что не успевает.'
  },
  'A2-06':{
    short:'Антон решил предложить Кириллу полчаса повозиться с велосипедом и оставить сыну возможность отказаться.',
    listen:'Вы предложили Антону сначала спросить, чем Кириллу самому хотелось бы заняться вместе.',
    none:'Антон взял паузу. В этот раз он решил не писать сыну сразу после консультации.',
    fixed:'Антон собрался предложить субботу в два и попросить Кирилла подтвердить встречу, хотя вопрос со сменой ещё не решён.'
  },
  'A3-18':{
    say:'Антон отрепетировал, как сразу сказать сыну, что к половине восьмого с работы не успеет.',
    offer:'Антон решил предложить Кириллу номер службы, через которую на работе заказывают машину.',
    delay:'Вы предложили ещё поискать подмену. Антон вспомнил о Лёше и представил, как Кирилл весь вечер ждёт ответа.'
  },
  'V1-09':{
    sample:'Вы предложили Вере представить отказ редакции и обсудили, что он для неё значил бы.',
    questions:'Вера решила записать два вопроса о новой должности, прежде чем отправлять отклик.',
    notice:'Вы договорились, что Вера заметит один случай, когда ожидание чужой оценки меняет её планы.',
    none:'Вы с Верой договорились пока оставить черновик в покое.',
    one_example:'Вера выбрала для портфолио репортаж, который они с автором собрали из обрывков.'
  },
  'V2-06':{
    speak:'Вера решила попросить слово, чтобы самой представить свои примеры.',
    scope:'Вера решила спросить руководительницу, что ей доверяют решать самой при подготовке презентации.',
    none:'Вера решила пока не подходить к руководительнице. Ей по-прежнему важно, кто расскажет о её работе.',
    return_question:'Вера решила сейчас обсудить слайды, а об остальных своих обязанностях поговорить отдельно.',
    limited_trial:'Вера захотела выступить со своей частью и самой ответить на вопросы.',
    bounded_pause:'Вера решила сначала доделать свою часть слайдов, а потом решить, идти ли к руководительнице.'
  },
  'V3-04':{
    current:'Вы обсудили с Верой, что ей хотелось бы изменить на нынешней работе.',
    vacancy:'Вера подумала об отклике. Ей хочется выяснить, чем она будет заниматься в другой редакции.',
    not_ready:'Вера дала себе время понять, хочет ли руководить или ей сейчас важнее, чтобы её выбрали.',
    leave:'Вы предложили Вере уйти. Она заметила, что и после увольнения всё равно будет ждать, когда в редакции пожалеют о её уходе.',
    staged_contact:'Вы с Верой разделили два решения: какие вопросы задать о вакансии и когда отправлять отклик.',
    bounded_example:'Вера решила подобрать для отклика один пример работы, как раньше выбрала пример для слайда.',
    own_terms:'Вера захотела обсудить в издательстве, какие решения она может принимать сама.',
    consider_leaving:'Вы обсудили, по чему Вера скучала бы после ухода. Первыми она вспомнила авторов.'
  }
};
export const endings = {
  M3:{
    continue:'Марина хочет продолжить встречи.',
    doubt:'Марина готова вернуться. Ей важно понять, что делать, если человек всё-таки обидится.',
    pause:'Марина берёт время подумать и пока не назначает следующую встречу.'
  },
  A3:{
    continue:'Антон хочет продолжить работу с психологом.',
    pause:'Антон пока не назначает следующую встречу.'
  },
  V3:{
    current:'Вера хочет остаться в издательстве и поговорить о своей роли.',
    vacancy:'Вера хочет вернуться к вакансии в другой редакции.',
    not_ready:'Вера откладывает решение и хочет понять, интересно ли ей руководить.',
    imposed_leave:'Вера не согласна с советом уволиться и сомневается, придёт ли ещё.'
  }
};
export function closing(meeting, s) {
  if (meeting === 'M3') {
    if (!s.goal || s.pressure_pending || s.old_doubt_pending) return 'pause';
    return s.guarantee_pending ? 'doubt' : 'continue';
  }
  if (meeting === 'A3') return s.goal ? 'continue' : 'pause';
  if (meeting === 'V3') return s.plan;
  return null;
}
function decisionTitle(node, choice, state) {
  if (node === 'V2-06' && ['speak','limited_trial'].includes(choice)) return 'Кто представит примеры Веры на презентации?';
  if (node !== 'M3-05' || !state) return highlights[node];
  if (choice === 'repeat') return 'Что происходит, когда Марина ищет слова, которые точно никого не обидят?';
  if (state.plan === 'consultation_feedback') {
    if (choice === 'correct') return 'Что изменилось, когда Марина отказалась от репетиции?';
    if (['ask','wording'].includes(choice) && state.outside_example_named) return 'Как Марина хочет выбрать с Ильёй, куда пойти в выходной?';
    return 'Как Марина может дать понять, что предложение ей не подходит?';
  }
  if (state.plan === 'contact_without_service') return 'Зачем Марина хочет позвонить маме?';
  if (state.plan === 'general') return 'Что Марина хочет выяснить, прежде чем дать ответ?';
  if (state.m2_plan === 'home') return 'Что Марина хочет сказать Илье, пока он готовит?';
  if (state.m2_plan === 'none') return 'Как вернуться к уже обещанной подмене?';
  if (state.m2_plan === 'work') return 'Что Марине важно обсудить с начальником до согласия на подмену?';
  return highlights[node];
}
function decisionMemory(node, choice, state, decisions) {
  if (node === 'M3-05' && state) {
    const reply = choice.dialogue.findLast(line => line.speaker === 'Марина' && matches(line.when, state));
    if (reply?.decisionSummary) {
      const intro = choice.id === 'correct' && state.m2_guarantee
        ? 'Вы взяли назад обещание, что её отказ поймут. ' : '';
      return intro + reply.decisionSummary;
    }
  }
  if (node === 'A3-18' && choice.id === 'delay' &&
      decisions.some(d => d.node === 'A3-20' && d.choice === 'arrange')) {
    return 'Сначала Антон думал попросить Лёшу о подмене. К концу встречи решил сразу предупредить Кирилла, что отвезти колонки не сможет.';
  }
  return memories[node]?.[choice.id] ?? choice.label;
}
export function endingRow(save, meeting) {
  if (!Object.hasOwn(endings,meeting) || !save.history[meeting]) return null;
  const packet = save.comparison?.meetings?.[meeting];
  const checkpoint = !packet && save.sceneCheckpoints?.findLast(c => c.active.meeting === meeting);
  const version = packet?.version ?? checkpoint?.active.statsVersion ?? previousCohort;
  const choice = packet?.ending ?? closing(meeting,save.history[meeting]);
  if (!Object.hasOwn(endings[meeting],choice)) return null;
  return {meeting,version,node:meeting+'-ending',choice,title:'Развязка',label:endings[meeting][choice],ending:true};
}
export function cardsFor(save, story) {
  const rows = [];
  for (const meeting of story.order) {
    if (!save.completed.includes(meeting)) continue;
    const packet = save.comparison?.meetings[meeting];
    // Older games kept the final decision trail in the last scene checkpoint.
    const checkpoint = !packet && save.sceneCheckpoints?.findLast(c => c.active.meeting === meeting);
    const decisions = packet?.decisions ?? checkpoint?.active.decisions ?? [];
    const version = packet?.version ?? checkpoint?.active.statsVersion ?? previousCohort;
    const titles = meeting==='A3' && ![concertCohort,previousConcertCohort].includes(version) ? legacyAntonHighlight : highlights;
    for (const d of decisions) {
      if (!Object.hasOwn(titles,d.node)) continue;
      const choice = story.nodes.find(n => n.id === d.node)?.choices.find(c => c.id === d.choice);
      if (choice) rows.push({meeting,version,node:d.node,choice:d.choice,title:decisionTitle(d.node,d.choice,save.history?.[meeting]) ?? titles[d.node],label:decisionMemory(d.node,choice,save.history?.[meeting],decisions)});
    }
    const row = endingRow(save,meeting);
    if (row) rows.push(row);
  }
  return rows;
}
