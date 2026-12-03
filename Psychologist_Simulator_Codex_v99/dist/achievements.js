// Hand-tagged choices from the consultation scripts. Each style counts at most once per meeting.
const styles=[
  {
    id:'one-example',
    earned:'Мы с клиентами разбирали конкретные случаи из их жизни.',
    invite:'А что вы спросили бы в ответ на «у меня так каждый день»?',
    title:'Возьмём вторник',
    condition:'Разберите конкретный случай с двумя разными клиентами.',
    joke:'— У меня так каждый день.\n— Тогда вторник подойдёт?',
    metric:'Встречи с разбором конкретного случая',
    moves:{'M1-07':['weekend'],'A1-02':['recent'],'V1-02':['evening'],'A3-11':['seat'],'M2-01':['plan','plan_pending'],'A2-02S':['sequence'],'V2-03A':['sequence'],'M3-04':['explore'],'V3-01A':['reconstruct']}
  },{
    id:'quotation-marks',
    earned:'Мы с клиентами проверяли, где чужие слова, а где собственная догадка.',
    invite:'Как понять, что на самом деле стояло за коротким «ок»?',
    title:'Кавычки, пожалуйста',
    condition:'Уточните у двух разных клиентов, какие слова или поступки подтверждают их догадку.',
    joke:'Дословно в сообщении было «ок». Остальные две страницы занимает его толкование.',
    metric:'Встречи, где проверяли догадку по словам или поступкам',
    moves:{'M1-08':['separate'],'A1-03A':['evidence'],'A1-05':['basis'],'A3-11':['words'],'A3-16':['fact'],'A2-02':['words'],'M3-X1':['known'],'M3-02':['base'],'V3-01':['facts']}
  },{
    id:'your-wish',
    earned:'На моих встречах клиенты говорили о том, чего хотят они сами.',
    invite:'Что вы спросили бы, когда близкие уже всё решили за клиента?',
    title:'Есть мнение из кресла',
    condition:'Спросите двух разных клиентов, чего они сами хотят.',
    joke:'Семья высказалась, коллеги тоже. Наконец слово получил человек, который записался на приём.',
    metric:'Встречи, где спрашивали о желаниях клиента',
    moves:{'M1-07':['want'],'V1-01':['request'],'M2-03':['wish'],'M2-X4':['meaning'],'A2-03':['need'],'A3-14':['wish'],'V2-03':['wish'],'V3-04A':['day']}
  },{
    id:'rehearsal',
    earned:'В моём кабинете клиенты пробовали вслух слова для трудных разговоров.',
    invite:'Как начать разговор, который давно откладываешь?',
    title:'Генеральная репетиция',
    condition:'Помогите двум разным клиентам подобрать слова для предстоящего разговора или сообщения.',
    joke:'С третьего дубля «Слушай, у тебя есть минутка?» прозвучало совершенно спонтанно.',
    metric:'Встречи, где клиент подбирал слова для разговора',
    moves:{'A1-07C':['invite'],'A2-06B':['request'],'V2-05A':['request'],'V2-06A':['specific'],'M3-04':['point'],'A3-04R':['words'],'A3-02T':['calls'],'A3-18':['say','offer']}
  },{
    id:'calendar',
    earned:'На моих встречах появлялись планы и сроки.',
    invite:'Когда расписание помогает, а когда становится ещё одной обязанностью?',
    title:'У плана тоже есть план',
    condition:'Предложите двум разным клиентам составить расписание или назначить срок.',
    joke:'С 17:00 до 17:15 — перестать всё планировать.',
    metric:'Встречи, где предлагали план или срок',
    moves:{'M1-08':['schedule'],'A1-07T':['set'],'V1-05':['schedule'],'V1-08':['deadline'],'M2-05':['schedule'],'A2-06':['fixed'],'M3-03':['organize'],'A3-05':['obedience'],'A3-20':['arrange'],'V3-01B':['rule']}
  },{
    id:'sometimes',
    earned:'Мы нашли случаи, когда привычная история пошла иначе.',
    invite:'Что бы вы спросили у человека, который говорит «так бывает всегда»?',
    title:'Кроме того раза',
    condition:'Попросите двух разных клиентов вспомнить случай, когда привычная ситуация развивалась иначе.',
    joke:'«Никогда» уверенно продержалось до слов «ну, если не считать майские».',
    metric:'Встречи, где искали исключение',
    moves:{'M1-06':['exception'],'V1-03C':['help'],'V1-05':['exceptions'],'M2-03':['episode'],'M2-04':['exceptions'],'A3-03':['exceptions'],'A3-14':['exceptions'],'A3-19':['exceptions'],'V3-03':['exceptions']}
  },{
    id:'no-homework',
    earned:'С разными клиентами мы договорились обойтись без домашнего задания.',
    invite:'А что вы предложили бы в конце встречи?',
    title:'Домашку съел психолог',
    condition:'Предложите двум разным клиентам продолжить без задания на дом.',
    joke:'— А записать, что ничего делать не надо? — Вот теперь у вас появилось задание.',
    metric:'Встречи, где предложили обойтись без задания',
    moves:{'M1-10':['none'],'A1-09':['none'],'V1-09':['none'],'M2-06':['none']}
  },{
    id:'eraser',
    earned:'Мне пришлось пересмотреть свои выводы в разговорах с разными клиентами.',
    invite:'Как вы ответили бы человеку, который с вами не согласен?',
    title:'Поправка на психолога',
    condition:'В разговорах с двумя разными клиентами пересмотрите собственный вывод или совет.',
    joke:'Окончательный вывод. Издание второе, исправленное.',
    metric:'Встречи, где психолог пересмотрел свой вывод или совет',
    moves:{'M1-06J':['repair'],'A1-05R':['correct'],'A1-12R':['withdraw'],'A2-01E':['withdraw'],'V2-07':['withdraw'],'A3-01':['withdraw'],'A3-12':['withdraw'],'A3-16':['promise'],'V3-06':['take_back']}
  }
];
const skillJokes={
  scaling:['А в баллах?','— Как вам этот метод? — Нравится. — Это сколько?'],
  exceptions:['Особых примет нет','Разыскивается день, когда всё прошло нормально. Именно поэтому его никто толком не запомнил.'],
  values:['Судя по почерку','В списке «Мои мечты» обнаружился соавтор. Судя по почерку — мама.'],
  ambivalence:['Оба мнения мои','Голосование закончилось вничью. Голосовал один человек.'],
  episodes:['Найдите два отличия','«Оба раза всё было совершенно одинаково». Ниже — полторы страницы отличий.'],
  observation:['Многоточие замечено','По стенограмме ничего не произошло. Зато как выразительно.']
};
export const completion={id:'last-appointment',earned:'За девять встреч мне досталось одно достижение — за сам пройденный путь.',invite:'Как пройдут ваши девять встреч?',title:'Кресло свободно',condition:'Завершите все девять встреч, не получив других достижений.',joke:'На десятый приём записалось само кресло. Говорит, накопилось.',metric:'Завершённые встречи'};
export function achievementCatalogue(story) {
  const skills=story.courses.map(course=>{
    const [title,joke]=skillJokes[course.id];
    return {id:'skill-'+course.id,title,earned:'В моём прохождении приём «'+course.title+'» пригодился при каждой возможности.',invite:'В какой момент вы предложили бы этот приём клиенту?',condition:'Используйте «'+course.title+'» при каждой доступной возможности.',joke,metric:'Выбор приёма «'+course.title+'»',skill:course.id,flag:course.flag};
  });
  return [...styles,...skills,completion];
}

export function earnedAchievements(save,story) {
  if (save.active || save.receipt || save.completed.length!==story.order.length) return [];
  const catalogue=achievementCatalogue(story);
  const stylesById=new Map(styles.map(style=>[style.id,{hits:new Set(),offered:new Set()}]));
  const skills=catalogue.filter(card=>card.skill);
  const skillCounts=new Map(skills.map(card=>[card.id,{used:new Set(),offered:new Set()}]));
  const nodes=new Map(story.nodes.map(node=>[node.id,node]));
  let skillHistoryComplete=true;
  for(const meeting of story.order) {
    const packet=save.comparison?.meetings?.[meeting];
    const trail=packet?.decisions ?? save.sceneCheckpoints?.findLast(c=>c.active.meeting===meeting)?.active.decisions;
    if (!trail?.length) {skillHistoryComplete=false;continue;}
    for(const decision of trail) {
      const node=nodes.get(decision.node);
      if (!node || !decision.options?.includes(decision.choice) ||
          decision.options.some(id=>!node.choices.some(choice=>choice.id===id))) {
        skillHistoryComplete=false;continue;
      }
      for(const style of styles) {
        const ids=style.moves[node.id];
        if (!ids || !decision.options.some(id=>ids.includes(id)) || !decision.options.some(id=>!ids.includes(id))) continue;
        const tally=stylesById.get(style.id);
        tally.offered.add(meeting);
        if (ids.includes(decision.choice)) tally.hits.add(meeting);
      }
      for(const skill of skills) {
        const available=node.choices.filter(choice=>decision.options.includes(choice.id) && choice.when?.[skill.flag]===true);
        if (!available.length) continue;
        const tally=skillCounts.get(skill.id);
        const opportunity=node.continuesSkillFrom ?? node.id;
        tally.offered.add(opportunity);
        if (available.some(choice=>choice.id===decision.choice)) tally.used.add(opportunity);
      }
    }
  }
  const earned=[];
  for(const card of styles) {
    const {hits,offered}=stylesById.get(card.id);
    if (new Set([...hits].map(meeting=>meeting[0])).size>=2) earned.push({...card,used:hits.size,offered:offered.size});
  }
  if (skillHistoryComplete) for(const card of skills) {
    const {used,offered}=skillCounts.get(card.id);
    if(used.size>0 && used.size===offered.size) earned.push({...card,used:used.size,offered:offered.size});
  }
  return earned.length ? earned : [{...completion,used:save.completed.length,offered:story.order.length}];
}
export function achievementImage(card) {
  return 'assets/achievements/'+card.id+'.jpg?v=6';
}
export function achievementURL(card,baseURL) {
  const result=Number.isInteger(card.used) && Number.isInteger(card.offered) ? '/'+card.used+'-'+card.offered : '';
  return new URL('a/'+card.id+result,baseURL).href;
}
export function achievementShareText(url,gender) {
  const female=gender==='female';
  return `Я ${female?'прошла':'прошёл'} прототип игры «Симулятор психолога» и ${female?'получила':'получил'} это достижение:\n${url}`;
}
export function achievementShareLinks(text) {
  const encoded=encodeURIComponent(text);
  // Telegram puts its url field first. Put the complete draft there to preserve the line order.
  return [
    ['Telegram','https://t.me/share/url?url='+encoded],
    ['WhatsApp','https://wa.me/?text='+encoded]
  ];
}
export async function shareAchievement(text,platform) {
  const data={text};
  if (platform.share && (!platform.canShare || platform.canShare(data))) {
    try {await platform.share(data);return 'shared';}
    catch(error) {if(error.name==='AbortError')return 'cancelled';}
  }
  try {await platform.clipboard.writeText(text);return 'copied';}
  catch {return 'manual';}
}
