// 国风版大五人格（十天干日主 + 少量题目微调）
// 玩法：填出生年月日（时辰可选）→ 用干支历算日主天干 → 十天干对应十种气质 → 20 题生成金木水火土五维条形图。
// 合规：只描述当下的性格倾向与情绪模式，不做命运、吉凶、未来预测，也不构成心理诊断。

export interface GfStem {
  key: string;
  name: string;
  stem: string;
  element: string;
  yinYang: string;
  keywords: string[];
  core: string;
  strength: string;
  watch: string;
  advice: string;
}

export interface GfQuestion {
  dim: number;
  text: string;
  // 反向题：同意度越高，该维度得分越低
  reverse?: boolean;
}

export interface GfDimension {
  key: string;
  name: string;
  short: string;
  high: string;
  mid: string;
  low: string;
}

export interface GfDimResult {
  key: string;
  name: string;
  pct: number;
  level: string;
  levelKey: string;
  desc: string;
}

export interface GfOption {
  value: number;
  label: string;
}

export interface GfBirth {
  y: number;
  m: number;
  d: number;
  // 时辰：0~11 对应子时~亥时；-1 表示不填
  hour: number;
}

export interface GfResult {
  stemKey: string;
  stemName: string;
  stemChar: string;
  element: string;
  yinYang: string;
  keywords: string[];
  core: string;
  strength: string;
  watch: string;
  advice: string;
  birthText: string;
  dims: GfDimResult[];
}

// 十二时辰，索引对应 GfBirth.hour
export const GF_SHICHEN = ['子时', '丑时', '寅时', '卯时', '辰时', '巳时', '午时', '未时', '申时', '酉时', '戌时', '亥时'];

// 十天干：甲 乙 丙 丁 戊 己 庚 辛 壬 癸
export const GF_STEMS: GfStem[] = [
  {
    key: 'jia',
    name: '甲木',
    stem: '甲',
    element: '木',
    yinYang: '阳',
    keywords: ['生发', '直', '担当'],
    core: '你像春天里先冒头的那棵树：认准一个方向，就愿意往上长。遇到阻挡，你不太会绕远，而是想着怎么把根扎得更深一点。',
    strength: '有主见，肯扛事；别人慌的时候，你往往是先站出来的那个人。',
    watch: '太想长成心里的样子，容易对自己和身边人要求过高，也不太愿意示弱。',
    advice: '偶尔把「我必须撑住」换成「我也可以歇一会儿」，会长得更稳。'
  },
  {
    key: 'yi',
    name: '乙木',
    stem: '乙',
    element: '木',
    yinYang: '阴',
    keywords: ['柔韧', '顺势', '细腻'],
    core: '你像墙边爬藤，不硬碰，却总能找到自己的路。你对人和环境的变化很敏感，懂得借力，也懂得收敛。',
    strength: '灵活、周到，能在复杂的关系里找到让大家都舒服的位置。',
    watch: '为了不让场面难看，容易把自己的真实想法往后放，久了会有点闷。',
    advice: '把「都可以」换成一次清楚的表达，你的边界会让人更安心。'
  },
  {
    key: 'bing',
    name: '丙火',
    stem: '丙',
    element: '火',
    yinYang: '阳',
    keywords: ['明亮', '热', '直率'],
    core: '你是那种一进屋就把气氛点亮的人：情绪来得快，话说得直接，喜欢就是喜欢。你相信事情摊开来讲，比藏着掖着更省力。',
    strength: '热情、坦荡，能带动身边的人，也愿意为在意的人出头。',
    watch: '火起得快，落得也快；情绪上头时说的话，事后自己也会后悔。',
    advice: '开口前留三秒，把最想说的那句先在心里过一遍。'
  },
  {
    key: 'ding',
    name: '丁火',
    stem: '丁',
    element: '火',
    yinYang: '阴',
    keywords: ['温润', '专注', '有光'],
    core: '你不像烈日，更像一盏灯：不喧哗，却能一直亮着。你对在意的人和事有很深的专注，愿意花时间把它焐热。',
    strength: '细腻、持久，是那种会默默把人放在心上的类型。',
    watch: '把光都给了别人，自己的电量容易悄悄见底，却不习惯开口要。',
    advice: '允许自己也被照顾，你的温柔才不用一直硬撑。'
  },
  {
    key: 'wu',
    name: '戊土',
    stem: '戊',
    element: '土',
    yinYang: '阳',
    keywords: ['厚', '稳', '可靠'],
    core: '你像一座山：不轻易移动，也不轻易许诺，但答应的事会稳稳接住。你给人的第一感觉是踏实，越相处越觉得可以依靠。',
    strength: '有耐心、守得住，遇到变故时是大家心里的定盘星。',
    watch: '太习惯自己扛，容易把情绪压在山底下，也偶尔显得不够灵活。',
    advice: '把心里的话说出来一点，山也需要透气。'
  },
  {
    key: 'ji',
    name: '己土',
    stem: '己',
    element: '土',
    yinYang: '阴',
    keywords: ['包容', '细耕', '体贴'],
    core: '你像一块被细细打理过的田：不张扬，却能养出很多东西。你擅长照顾细节，记得别人的口味和情绪，习惯把关系照料得妥帖。',
    strength: '温和、周全，是让人愿意靠近、也愿意托付的人。',
    watch: '总先想着别人，容易忽略自己真正想要什么，也容易被当成「好说话」。',
    advice: '偶尔把自己的需求排在前面，不会有人因此怪你。'
  },
  {
    key: 'geng',
    name: '庚金',
    stem: '庚',
    element: '金',
    yinYang: '阳',
    keywords: ['锋利', '果决', '讲原则'],
    core: '你像一把开过刃的刀：判断快，边界清楚，不喜欢拖泥带水。你对事不对人，看重的是「这样对不对」。',
    strength: '干脆、有原则，关键时刻能拍板，也能替大家挡住含糊。',
    watch: '太直的时候，话会像刀背拍在别人身上，自己却没察觉。',
    advice: '把结论说清楚的同时，给对方留一句缓冲，你的锋利会更被珍惜。'
  },
  {
    key: 'xin',
    name: '辛金',
    stem: '辛',
    element: '金',
    yinYang: '阴',
    keywords: ['精致', '敏感', '有分寸'],
    core: '你像打磨过的饰物：在意质感，也在意分寸。你对细节和气氛的感知很细，什么该说、什么该收，你心里有杆秤。',
    strength: '讲究、得体，能把事情做得漂亮，也懂得给人留台阶。',
    watch: '标准高、心思细，容易因为一点不完美就反复内耗。',
    advice: '允许事情有毛边，你就不用替所有细节负责。'
  },
  {
    key: 'ren',
    name: '壬水',
    stem: '壬',
    element: '水',
    yinYang: '阳',
    keywords: ['开阔', '流动', '有想法'],
    core: '你像一条走得远的河：思路开阔，愿意接纳新的东西，也擅长在变化里找到方向。你不喜欢被框死，更愿意边做边看。',
    strength: '灵活、有格局，能把不同的想法汇到一起，带人看到更大的画面。',
    watch: '想法多、方向也多，容易在几件事之间来回，落地反而慢。',
    advice: '给自己选一条主河道，先流一段，再看要不要改道。'
  },
  {
    key: 'gui',
    name: '癸水',
    stem: '癸',
    element: '水',
    yinYang: '阴',
    keywords: ['沉静', '细腻', '有洞察'],
    core: '你像清晨的露水或一泓深潭：表面安静，底下感受很多。你不太抢话，却常能察觉到别人没说出口的部分。',
    strength: '敏锐、有共情力，是那种听得懂弦外之音的人。',
    watch: '感受太细，容易把别人的情绪也接到自己身上，夜里想得比白天多。',
    advice: '分清哪些是别人的水、哪些是自己的，心里会清亮很多。'
  }
];

// 五级同意度
export const GF_OPTIONS: GfOption[] = [
  { value: 1, label: '非常不同意' },
  { value: 2, label: '不太同意' },
  { value: 3, label: '说不好' },
  { value: 4, label: '比较同意' },
  { value: 5, label: '非常同意' }
];

// 五行五个维度，顺序即结果页条形图顺序
export const GF_DIMENSIONS: GfDimension[] = [
  {
    key: 'jin',
    name: '金',
    short: '决断与原则',
    high: '你判断快、边界清楚，遇到含糊的事愿意先把标准立起来。别人把需要拍板的事交给你，通常比较放心。',
    mid: '你能在原则与灵活之间切换：该定的时候定得下来，也能给别人留余地。',
    low: '你不太喜欢把话说死，更愿意先看看情况。这让你温和，也可能在需要拍板时多犹豫一会儿。'
  },
  {
    key: 'mu',
    name: '木',
    short: '生长与进取',
    high: '你心里有股往上长的劲，愿意为一个长期目标持续投入，遇到阻挡会想办法绕过去或把根扎深。',
    mid: '你既想往前走，也懂得停下来看看方向，不会为了快而把自己逼太紧。',
    low: '你更看重当下的安稳，不太愿意被目标推着跑。这不是懒，而是你确认值得之后再行动。'
  },
  {
    key: 'shui',
    name: '水',
    short: '灵活与洞察',
    high: '你对环境和人的变化很敏感，能较快找到自己的节奏，也常听得出别人没说出口的意思。',
    mid: '你既能适应变化，也需要一点时间消化；多数时候能在变化里找到落脚点。',
    low: '你更喜欢确定和熟悉的节奏，计划被打乱时会需要较长时间缓过来。'
  },
  {
    key: 'huo',
    name: '火',
    short: '热情与表达',
    high: '你的情绪和热情来得直接，在人群里容易把气氛带热，遇到在意的事会很快投入。',
    mid: '你有热度，也懂得收一收；该表达时表达，该安静时也能安静。',
    low: '你不太把情绪摆在明面上，喜欢和在意常藏在心里。这让你稳重，也可能让别人不容易读到你的温度。'
  },
  {
    key: 'tu',
    name: '土',
    short: '稳定与承载',
    high: '你稳、能扛，答应的事会稳稳接住，突发状况里常是那个先稳住的人。',
    mid: '你能承担，也知道自己不是铁打的，会在撑不住之前给自己留一点余地。',
    low: '你更愿意轻装前行，不太喜欢被责任压住；遇到变动时，需要先安顿好自己的情绪。'
  }
];

// 20 题，每个维度 4 题，含 5 道反向题；用于生成五行条形维度图
export const GF_QUESTIONS: GfQuestion[] = [
  { dim: 0, text: '做决定时，我更愿意先把标准定清楚。' },
  { dim: 0, text: '遇到含糊的事，我倾向于直接问明白。' },
  { dim: 0, text: '为了照顾气氛，我常把真实判断咽回去。', reverse: true },
  { dim: 0, text: '别人说我做事有边界、不含糊。' },

  { dim: 1, text: '我对想做的事，有股往上长的劲。' },
  { dim: 1, text: '遇到阻挡，我会想办法绕过去，或把根扎深一点。' },
  { dim: 1, text: '我更容易满足于现状，不太想往前推。', reverse: true },
  { dim: 1, text: '我愿意为一个长期目标持续投入。' },

  { dim: 2, text: '换个环境，我通常能较快找到自己的节奏。' },
  { dim: 2, text: '我常能察觉到别人没说出口的意思。' },
  { dim: 2, text: '计划一变，我会很久都缓不过来。', reverse: true },
  { dim: 2, text: '我愿意接纳不同的观点，再慢慢判断。' },

  { dim: 3, text: '心里有情绪，我通常藏不太住。' },
  { dim: 3, text: '在人群里，我容易把气氛带热。' },
  { dim: 3, text: '我很少主动表达喜欢或在意。', reverse: true },
  { dim: 3, text: '遇到在意的事，我会很快投入进去。' },

  { dim: 4, text: '答应别人的事，我会稳稳接住。' },
  { dim: 4, text: '突发状况里，我常是那个先稳住的人。' },
  { dim: 4, text: '我容易因为一点变动就心里发慌。', reverse: true },
  { dim: 4, text: '我愿意花时间，把一件小事做扎实。' }
];

// 日主天干：阳历日期 → 干支纪日 → 天干序号（0=甲 … 9=癸）
// 算法：Gregorian → JDN，再按六十甲子回推。已验证 2000-01-01 为戊午日、1949-10-01 为甲子日。
export function dayStemIndex(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y2 = year + 4800 - a;
  const m2 = month + 12 * a - 3;
  const jdn =
    day +
    Math.floor((153 * m2 + 2) / 5) +
    365 * y2 +
    Math.floor(y2 / 4) -
    Math.floor(y2 / 100) +
    Math.floor(y2 / 400) -
    32045;
  const cycle = ((jdn - 11) % 60 + 60) % 60;
  return cycle % 10;
}

function pad2(n: number): string {
  return n < 10 ? '0' + n : String(n);
}

// 校验并返回合法日期；超出范围时向最近的有效日收拢
export function clampBirth(y: number, m: number, d: number): { y: number; m: number; d: number } {
  const year = Math.max(1920, Math.min(2100, Math.floor(y) || 1995));
  const month = Math.max(1, Math.min(12, Math.floor(m) || 1));
  const maxDay = new Date(year, month, 0).getDate();
  const day = Math.max(1, Math.min(maxDay, Math.floor(d) || 1));
  return { y: year, m: month, d: day };
}

// 20 题按五行五维计分；日主仍由生辰决定，题分只决定五维条形图的百分比
export function computeGuofeng(birth: GfBirth, answers: number[]): GfResult {
  const safe = clampBirth(birth.y, birth.m, birth.d);
  const stem = GF_STEMS[dayStemIndex(safe.y, safe.m, safe.d)];

  const sums = [0, 0, 0, 0, 0];
  const counts = [0, 0, 0, 0, 0];
  GF_QUESTIONS.forEach((q, i) => {
    const raw = Number(answers[i]);
    if (!raw) return;
    const value = q.reverse ? 6 - raw : raw;
    sums[q.dim] += value;
    counts[q.dim] += 1;
  });

  const dims: GfDimResult[] = GF_DIMENSIONS.map((d, i) => {
    const total = counts[i] || 1;
    const avg = sums[i] / total;
    const pct = Math.max(0, Math.min(100, Math.round(((avg - 1) / 4) * 100)));
    const level = pct >= 60 ? '高' : pct >= 40 ? '中' : '低';
    const levelKey = pct >= 60 ? 'high' : pct >= 40 ? 'mid' : 'low';
    return {
      key: d.key,
      name: d.name,
      pct: pct,
      level: level,
      levelKey: levelKey,
      desc: pct >= 60 ? d.high : pct >= 40 ? d.mid : d.low
    };
  });

  const hour = birth.hour;
  const hourText = hour >= 0 && hour < 12 ? ' · ' + GF_SHICHEN[hour] : '';
  const birthText = safe.y + '年' + safe.m + '月' + safe.d + '日' + hourText;

  return {
    stemKey: stem.key,
    stemName: stem.name,
    stemChar: stem.stem,
    element: stem.element,
    yinYang: stem.yinYang,
    keywords: stem.keywords.slice(),
    core: stem.core,
    strength: stem.strength,
    watch: stem.watch,
    advice: stem.advice,
    birthText: birthText,
    dims: dims
  };
}

// 把日期格式化成 picker 需要的 YYYY-MM-DD
export function formatDate(y: number, m: number, d: number): string {
  return String(y) + '-' + pad2(m) + '-' + pad2(d);
}