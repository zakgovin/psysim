// Visual cues describe visible behaviour, never a score or hidden psychological state.
export const characters = {
  V: {
    "defaultLook": "attentive",
    "nodes": {},
    "looks": {
      "reading-draft": {
        "src": "./assets/characters/vera-reading.webp",
        "alt": "Вера читает распечатанный черновик, держа лист перед собой."
      },
      "writing": {
        "src": "./assets/characters/vera-writing.webp",
        "alt": "Вера раскрыла блокнот на коленях и пишет карандашом."
      },
      "rehearsing": {
        "src": "./assets/characters/vera-rehearsing.webp",
        "alt": "Вера поправляет очки, подбирая слова для разговора."
      },
      "attentive": {
        "src": "./assets/characters/vera-seated-v2.webp",
        "alt": "Вера сидит в кресле, положив руки на колени, и смотрит на психолога."
      },
      "thoughtful": {
        "src": "./assets/characters/vera-thoughtful-v2.webp",
        "alt": "Вера задумалась, опустив взгляд и переплетя пальцы на коленях."
      },
      "speaking": {
        "src": "./assets/characters/vera-speaking-v2.webp",
        "alt": "Вера говорит, слегка подняв руку открытой ладонью вверх."
      }
    },
    "textLooks": {
      "Пошла искать примеры, чтобы подтвердить. Через час у меня открыты старые документы, а письмо я уже не вижу.": "thoughtful",
      "Мне и самой хотелось в это поверить.": "thoughtful",
      "А в письме о себе каждое слово кажется слишком смелым. Или, наоборот, жалким.": "thoughtful",
      "Вера ненадолго замолкает. Когда продолжает, голос становится тише.": "thoughtful",
      "А почему вы решили, что я ни с чем не сталкиваюсь? Я пытаюсь точно объяснить, а вы предлагаете мне говорить как-то иначе.": "speaking",
      "Представила, как опять буду сидеть с письмом. Немного неловко: здесь всё объясняю, а потом снова не отправляю.": "thoughtful",
      "Я открываю письмо и представляю, как его читают. Думаю: сейчас посмотрят и решат, что я слишком много о себе возомнила.": "thoughtful",
      "Наверное, четыре. Выбрать могу, но потом начну искать, не лучше ли другой.": "thoughtful",
      "Выбирать темы, обсуждать их с авторами. А вот постоянно распределять чужие задачи — не знаю, я этого почти не пробовала.": "thoughtful",
      "Если отправлю — хотя бы появится возможность что-то изменить. А пока не отправляю, никто не может снова сказать, что я не подхожу.": "thoughtful",
      "Но это ведь не значит, что я хочу остаться на месте.": "speaking",
      "Что сейчас решат, кто я такая. Не что абзац слабый, а что я сама не подхожу.": "thoughtful",
      "Неловко стало. Здесь я могу всё объяснить довольно убедительно, а потом снова окажусь перед тем же письмом.": "thoughtful",
      "Кажется, если подобрать слова, меня уже не смогут так легко отвергнуть.": "thoughtful",
      "Но тогда обсуждали текст. Сейчас я предлагаю себя руководителем — для меня это совсем другое.": "speaking",
      "Не обязательно. Я как раз не уверена, что остальная часть мне подходит.": "speaking",
      "Может, я и злюсь. Но сейчас я говорила не об этом — мне неловко перед вами.": "speaking",
      "Я это и сама себе говорю. Просто теперь ещё и вам нужно будет объяснять, почему не отправила.": "speaking",
      "На работе срок про текст. Здесь я и с таймером буду думать, что они обо мне решат.": "speaking",
      "Только мне важно, чтобы вы не решали за меня, что мои объяснения — способ ничего не чувствовать.": "speaking",
      "Можно только без вывода, что мне надо просто взять и сделать?": "speaking",
      "Хотела бы решить, откликаться или нет. А то я неделями правлю письмо, хотя так и не поняла, хочу ли я вообще эту работу.": "speaking",
      "Я могу попробовать. Но я ещё не решила, подходит ли мне сама должность.": "speaking",
      "Но вы раньше предложили обязательно отправить отклик. Я пока не понимаю, чего вы от меня ждёте.": "speaking",
      "Я поняла, что мы обсуждали. Но с тем, что я рассуждаю, чтобы ничего не чувствовать, я так и не согласна.": "speaking"
    }
  },
  A: {
    defaultLook:'seated',
    looks:{
      watch:{src:'./assets/characters/anton-watch.webp',alt:'Антон опускает взгляд на часы на левом запястье.'},
      smiling:{src:'./assets/characters/anton-smiling.webp',alt:'Антон чуть опустил взгляд и улыбается, положив руки на колени.'},
      speaking:{src:'./assets/characters/anton-speaking.webp',alt:'Антон говорит, чуть подняв раскрытую ладонь.'},
      seated:{src:'./assets/characters/anton-seated.webp',alt:'Антон сидит, положив руки на колени, и смотрит на психолога.'},
      reading:{src:'./assets/characters/anton-reading.webp',alt:'Антон смотрит в телефон и читает переписку.'},
      showing:{src:'./assets/characters/anton-showing-photo.webp',alt:'Антон показывает на телефоне фотографию Кирилла и Павла, которые вместе собирают велосипед.'},
      thoughtful:{src:'./assets/characters/anton-thoughtful.webp',alt:'Антон сцепил руки и задумался, отведя взгляд.'}
    },
    nodes:{'A1-03A':'showing'},
    lineLooks:{'A1-03A':[[0,'seated'],[4,'showing']]},
    textLooks:{
      'Антон замолкает. Несколько секунд сидит, глядя в сторону.':'thoughtful',
      'Что мне обидно. И, если честно, хочется, чтобы ему было неудобно отказаться. Я бы сам после такого согласился, даже если не хочу идти.':'thoughtful'
    },
    dialogueLooks:{'A1-04/hope':'thoughtful','A1-04/meaning':'thoughtful','A1-04/emotion':'thoughtful','A1-06/loss':'thoughtful','A1-08/explore':'thoughtful','A1-10/meaning':'thoughtful'}
  },
  M: {
    defaultLook: 'seated-attentive',
    looks: {
      reflecting: {src:'./assets/characters/marina-reflecting.webp',alt:'Марина опустила взгляд на сумку и задумалась.'},
      explaining: {src:'./assets/characters/marina-explaining.webp',alt:'Марина говорит, слегка приподняв открытую ладонь.'},
      'phone-reading': {src:'./assets/characters/marina-phone-reading.webp',alt:'Марина смотрит в телефон, держа его перед собой.'},
      'phone-lap': {src:'./assets/characters/marina-phone-lap.webp',alt:'Марина смотрит на психолога. Телефон лежит у неё на коленях экраном вниз.'},
      'standing': {src:'./assets/characters/marina-standing.webp',alt:'Марина встала и держит сумку в руке. Телефон убран.'},
      'seated-attentive': {src:'./assets/characters/marina-seated-attentive.webp', alt:'Марина сидит на краю кресла, придерживая сумку на коленях.'}
    },
    nodes: Object.fromEntries(['02','03A','03B','03C','04A','04B','05','06','06R','06J','07','07A','07B','07C','08','08F','09','10','11O','11T','11N','11L','12','13R','14'].map(id=>['M1-'+id,'phone-lap'])),
    // Zero-based displayed-line positions in these unconditional blocks.
    lineLooks: {
      'M1-02': [[0,'phone-reading'],[2,'phone-lap']],
      'M1-06R': [[0,'phone-reading']],
      'M1-11L': [[0,'phone-reading']],
      'M1-14': [[3,'standing']],
      'M2-END': [[0,'standing']]
    }
  }
};
export function characterFor(active) {
  if(!active || ['M1-00','A1-00','A1-END','A2-END','A3-END','V1-00','V1-END','V2-END','V3-END'].includes(active.node)) return null;
  const person=characters[active.meeting[0]];
  if(!person) return null;
  // Future cues: nodes['M1-06'] = 'seated-thoughtful', or portrait on a dialogue line.
  const visible=active.phase==='choice'?[active.context]:(active.queue||[]).slice(0,active.index+1);
  const cue = visible
    .map(line => line?.portrait || person.textLooks?.[line?.text])
    .filter(Boolean).at(-1);
  const position=active.phase==='lines'?active.index:active.phase==='choice'?Infinity:-1;
  const timed=person.lineLooks?.[active.node]?.filter(([from])=>position>=from).at(-1)?.[1];
  const reaction=active.phase==='dialogue'&&active.index>=1?person.dialogueLooks?.[active.node+'/'+active.pending]:null;
  const carried = ['A3','V3'].includes(active.meeting) ? active.context?.portrait : null;
  const look=cue || carried || reaction || timed || person.nodes[active.node] || person.defaultLook;
  return {phoneOnArmrest:active.meeting==='A1'&&!['reading','showing'].includes(look),id:active.meeting[0],look:person.looks[look]?look:person.defaultLook,...(person.looks[look]||person.looks[person.defaultLook])};
}
