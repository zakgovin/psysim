// Hand-tagged choices from the consultation scripts. Each style counts at most once per meeting.
const styles=[
  {
    id:'one-example', title:'Возьмём вторник',
    condition:'Разберите конкретный случай с двумя разными клиентами.',
    joke:'— У меня так каждый день. — Тогда вторник подойдёт?',
    metric:'Встречи с разбором конкретного случая',
    moves:{'M1-07':['weekend'],'A1-02':['recent'],'V1-02':['evening'],'A3-11':['seat'],'M2-01':['plan','plan_pending'],'A2-02S':['sequence'],'V2-03A':['sequence'],'M3-04':['explore'],'V3-01A':['reconstruct']}
  },{
    id:'quotation-marks', title:'Кавычки, пожалуйста',
    condition:'Уточните у двух разных клиентов, какие слова или поступки подтверждают их догадку.',
    joke:'Дословно в сообщении было «ок». Остальные две страницы занимает его толкование.',
    metric:'Встречи, где проверяли догадку по словам или поступкам',
    moves:{'M1-08':['separate'],'A1-03A':['evidence'],'A1-05':['basis'],'A3-11':['words'],'A3-16':['fact'],'A2-02':['words'],'M3-X1':['known'],'M3-02':['base'],'V3-01':['facts']}
  },{
    id:'your-wish', title:'Есть мнение из кресла',
    condition:'Спросите двух разных клиентов, чего они сами хотят.',
    joke:'Семья высказалась, коллеги тоже. Наконец слово получил человек, который записался на приём.',
    metric:'Встречи, где спрашивали о желаниях клиента',
    moves:{'M1-07':['want'],'V1-01':['request'],'M2-03':['wish'],'M2-X4':['meaning'],'A2-03':['need'],'A3-14':['wish'],'V2-03':['wish'],'V3-04A':['day']}
  },{
    id:'rehearsal', title:'Генеральная репетиция',
    condition:'Помогите двум разным клиентам подобрать слова для предстоящего разговора или сообщения.',
    joke:'С третьего дубля «Слушай, у тебя есть минутка?» прозвучало совершенно спонтанно.',
    metric:'Встречи, где клиент подбирал слова для разговора',
    moves:{'A1-07C':['invite'],'A2-06B':['request'],'V2-05A':['request'],'V2-06A':['specific'],'M3-04':['point'],'A3-04R':['words'],'A3-02T':['calls'],'A3-18':['say','offer']}
  },{
    id:'calendar', title:'У плана тоже есть план',
    condition:'Предложите двум разным клиентам составить расписание или назначить срок.',
    joke:'С 17:00 до 17:15 — перестать всё планировать.',
    metric:'Встречи, где предлагали план или срок',
    moves:{'M1-08':['schedule'],'A1-07T':['set'],'V1-05':['schedule'],'V1-08':['deadline'],'M2-05':['schedule'],'A2-06':['fixed'],'M3-03':['organize'],'A3-05':['obedience'],'A3-20':['arrange'],'V3-01B':['rule']}
  },{
    id:'sometimes', title:'Кроме того раза',
    condition:'Попросите двух разных клиентов вспомнить случай, когда привычная ситуация развивалась иначе.',
    joke:'«Никогда» уверенно продержалось до слов «ну, если не считать майские».',
    metric:'Встречи, где искали исключение',
    moves:{'M1-06':['exception'],'V1-03C':['help'],'V1-05':['exceptions'],'M2-03':['episode'],'M2-04':['exceptions'],'A3-03':['exceptions'],'A3-14':['exceptions'],'A3-19':['exceptions'],'V3-03':['exceptions']}
  },{
    id:'no-homework', title:'Домашку съел психолог',
    condition:'Предложите двум разным клиентам продолжить без задания на дом.',
    joke:'— А записать, что ничего делать не надо? — Вот теперь у вас появилось задание.',
    metric:'Встречи, где предложили обойтись без задания',
    moves:{'M1-10':['none'],'A1-09':['none'],'V1-09':['none'],'M2-06':['none']}
  },{
    id:'eraser', title:'Поправка на психолога',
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
export const completion={id:'last-appointment',title:'Кресло свободно',condition:'Завершите все девять встреч, не получив других достижений.',joke:'На десятый приём записалось само кресло. Говорит, накопилось.',metric:'Завершённые встречи'};
export function achievementCatalogue(story) {
  const skills=story.courses.map(course=>{
    const [title,joke]=skillJokes[course.id];
    return {id:'skill-'+course.id,title,condition:'Используйте «'+course.title+'» при каждой доступной возможности.',joke,metric:'Выбор приёма «'+course.title+'»',skill:course.id,flag:course.flag};
  });
  return [...styles,...skills,completion];
}

export function earnedAchievements(save,story) {
  if (save.active || save.receipt || save.completed.length!==story.order.length) return [];
  const catalogue=achievementCatalogue(story);
  const stylesById=new Map(styles.map(style=>[style.id,{hits:new Set(),offered:new Set()}]));
  const skills=catalogue.filter(card=>card.skill);
  const skillCounts=new Map(skills.map(card=>[card.id,{used:0,offered:0}]));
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
        tally.offered++;
        if (available.some(choice=>choice.id===decision.choice)) tally.used++;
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
    if(used>0 && used===offered) earned.push({...card,used,offered});
  }
  return earned.length ? earned : [{...completion,used:save.completed.length,offered:story.order.length}];
}
export const shareArtVersion = '4';
export function achievementImage(card) {
  return './assets/achievements/'+card.id+'.jpg?v='+shareArtVersion;
}
export function achievementURL(card,baseURL) {
  const url=new URL('.',baseURL);
  url.searchParams.set('achievement',card.id);
  url.searchParams.set('used',card.used);
  url.searchParams.set('of',card.offered);
  url.searchParams.set('art',shareArtVersion);
  return url.href;
}
export async function shareAchievement(card,baseURL,platform,file) {
  const url=achievementURL(card,baseURL),title=card.title+' — Симулятор психолога';
  const text=card.joke+'\n'+card.condition;
  const data={title,text,url};
  if(file && platform.share && platform.canShare) {
    // Some native targets accept the picture and text but reject a separate URL.
    const picture=[{...data,files:[file]},{title,text:text+'\n'+url,files:[file]},{files:[file]}]
      .find(candidate=>platform.canShare(candidate));
    if(picture) {
      try {await platform.share(picture);return 'shared';}
      catch(error) {if(error.name==='AbortError')return 'cancelled';}
    }
  }
  if(platform.share && (!platform.canShare || platform.canShare(data))) {
    try {await platform.share(data);return 'shared';}
    catch(error) {if(error.name==='AbortError')return 'cancelled';}
  }
  try {await platform.clipboard.writeText(title+'\n'+text+'\n'+url);return 'copied';}
  catch {return 'manual';}
}
