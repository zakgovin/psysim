export const reportPages={
  home:'Кабинет', library:'Библиотека', training:'Обучение', notebook:'Блокнот',
  note:'Заметка', settings:'Настройки', receipt:'Итоги встречи', final:'Итоги игры',
  comparison:'Сравнение решений'
};
export const generalReasons={
  technical:'Что-то не работает',
  text:'Ошибки в тексте',
  other:'Другое'
};
export const reasons={
  reference:'Непонятно, о ком или о чём речь',
  continuity:'Реплика не связана с предыдущей',
  choice:'Я ожидал другого ответа психолога',
  ...generalReasons
};
export const followups={
  yes:'Что вам хотелось бы увидеть в полной версии?',
  no:'Почему вы бы не купили игру?',
  unsure:'От чего зависело бы ваше решение?'
};
export const purchaseQuestion='Купили бы вы полную версию игры?';
export const purchaseLabels={yes:'Да',no:'Нет',unsure:'Пока не знаю'};
export const reviewQuestion='Поделитесь впечатлениями о прототипе. Что понравилось, а что хотелось бы изменить?';
export function trackScreen(trail,screen) {
  if (!screen || trail.at(-1)?.ref===screen.ref) return trail;
  return [...trail.slice(-4),screen];
}
export function playtestEvents(before,after,action) {
  const events=[];
  const event=(kind,target)=>events.push({kind,target,occurred:Math.floor(Date.now()/1000)});
  if (after.comparison?.excluded || !after.comparison || action.type==='resetScene') return events;
  if (action.type==='setup') event('game','started');
  if (before.tutorial.stage!=='done' && after.tutorial.stage==='done') event('game','tutorial_done');
  if (after.active && before.active?.node!==after.active.node) event('scene',after.active.node);
  if (action.type==='choose' && before.active?.node==='M1-02') event('game','first_choice');
  if (action.type==='buy' && after.courses.includes(action.id)) event('course',action.id);
  return events;
}
