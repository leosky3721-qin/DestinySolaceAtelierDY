// 大五人格（Big Five / OCEAN）20 题版
// 与 MBTI 测试完全独立：单独入口、单独计分、单独结果页（五维雷达图）。
// 合规：只描述当下的性格倾向与情绪模式，不做命运、吉凶、未来预测，也不构成心理诊断。

export interface BfQuestion {
  dim: number;
  text: string;
  // 反向题：同意度越高，该维度得分越低
  reverse?: boolean;
}

export interface BfDimension {
  key: string;
  name: string;
  short: string;
  high: string;
  mid: string;
  low: string;
}

export interface BfDimensionResult {
  key: string;
  name: string;
  pct: number;
  level: string;
  levelKey: string;
  desc: string;
}

export interface BfOption {
  value: number;
  label: string;
}

// 五级同意度
export const BF_OPTIONS: BfOption[] = [
  { value: 1, label: '非常不同意' },
  { value: 2, label: '不太同意' },
  { value: 3, label: '说不好' },
  { value: 4, label: '比较同意' },
  { value: 5, label: '非常同意' }
];

// 五个维度，顺序即雷达图顶点顺序（从正上方顺时针）
export const BF_DIMENSIONS: BfDimension[] = [
  {
    key: 'O',
    name: '开放性',
    short: '好奇与想象',
    high: '你对新事物有天然的好奇，愿意尝试没走过的路，也容易被新的想法、艺术和可能性吸引。变化对你往往不是威胁，而是一个入口。',
    mid: '你在新鲜与熟悉之间保持着弹性：该稳的时候稳，遇到值得一试的东西也愿意迈一步。',
    low: '你更信任被验证过的方法，喜欢清楚、确定的路径。这不是保守，而是你确认安全之后再行动的方式。'
  },
  {
    key: 'C',
    name: '尽责性',
    short: '条理与可靠',
    high: '你做事有条理，答应的事会放在心上，习惯把目标拆成可以执行的步骤。别人把事交到你手上，通常比较放心。',
    mid: '你能在计划与弹性之间切换：重要的事会认真推进，琐碎处也允许自己松一松。',
    low: '你更愿意跟着当下的节奏走，不喜欢被细密的计划捆住。随性让你灵活，也可能让重要的事拖到最后一刻。'
  },
  {
    key: 'E',
    name: '外向性',
    short: '表达与活力',
    high: '你从人和互动里获得能量，表达直接，热闹的场合常能把你点亮。你不是不怕累，只是和人在一起更容易回血。',
    mid: '你既能享受热闹，也需要独处充电。社交对你来说是可选项，而不是必须完成的任务。',
    low: '你更习惯在安静里恢复精力，人多的场合会让你消耗。你不是冷淡，只是需要先有自己的空间。'
  },
  {
    key: 'A',
    name: '宜人性',
    short: '体谅与合作',
    high: '你容易先体谅别人，愿意配合和让步，也相信大多数人是善意的。关系里的温度，常由你悄悄维持。',
    mid: '你会顾及别人的感受，但也守得住自己的边界，不会为了和气一味退让。',
    low: '你更看重事情本身的对错和效率，不太愿意为了气氛委屈判断。直接是你的方式，偶尔也可以把话说得软一点。'
  },
  {
    key: 'N',
    name: '情绪稳定性',
    short: '平稳与抗压',
    high: '遇到突发状况，你通常能先稳住自己，情绪起伏之后也恢复得比较快。这让你在压力里显得可靠。',
    mid: '你的情绪有起有落，但大多能在可控范围内调整；压力大的时候，需要一点时间缓过来。',
    low: '你的感受比较敏锐，压力和小事都容易在心里停留。敏感让你细腻，也需要你主动给自己找出口。'
  }
];

// 20 题，每个维度 4 题，含 6 道反向题
export const BF_QUESTIONS: BfQuestion[] = [
  { dim: 0, text: '遇到没接触过的东西，我会想弄明白它怎么运作。' },
  { dim: 0, text: '我喜欢设想一些还没发生的事，哪怕不太现实。' },
  { dim: 0, text: '比起新鲜玩法，我更愿意用熟悉的方式做事。', reverse: true },
  { dim: 0, text: '看展、读书或听音乐时，我常被其中的细节打动。' },

  { dim: 1, text: '我做事习惯先列好步骤，再一件件完成。' },
  { dim: 1, text: '答应别人的事，我通常会提前或按时做到。' },
  { dim: 1, text: '房间或桌面乱一点，我也能照常生活。', reverse: true },
  { dim: 1, text: '临近截止日期，我常把重要的事拖到最后。', reverse: true },

  { dim: 2, text: '和人待在一起，我通常越聊越有精神。' },
  { dim: 2, text: '在陌生场合，我常是主动开口的那个人。' },
  { dim: 2, text: '热闹久了，我需要独处才能缓过来。', reverse: true },
  { dim: 2, text: '心里有想法时，我倾向于直接说出来。' },

  { dim: 3, text: '别人有难处时，我常先想自己能帮上什么。' },
  { dim: 3, text: '即使意见不同，我也会先听完对方。' },
  { dim: 3, text: '为了赢过别人，我不太在意对方的感受。', reverse: true },
  { dim: 3, text: '我更容易先看到别人的缺点。', reverse: true },

  { dim: 4, text: '遇到突发状况，我通常能先稳住自己。' },
  { dim: 4, text: '事情没按预期走，我也能较快调整过来。' },
  { dim: 4, text: '一点小事就容易让我反复想很久。', reverse: true },
  { dim: 4, text: '压力大的时候，我常觉得心里发紧。', reverse: true }
];

// 每组 4 题、每题 1~5 分：最低 4 分、最高 20 分，换算为 0~100
export function computeBigFive(answers: number[]): {
  dims: BfDimensionResult[];
  summary: string;
  topName: string;
  lowName: string;
} {
  const sums = [0, 0, 0, 0, 0];
  const counts = [0, 0, 0, 0, 0];
  BF_QUESTIONS.forEach((q, i) => {
    const raw = Number(answers[i]);
    if (!raw) return;
    const value = q.reverse ? 6 - raw : raw;
    sums[q.dim] += value;
    counts[q.dim] += 1;
  });

  const dims: BfDimensionResult[] = BF_DIMENSIONS.map((d, i) => {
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

  const sorted = dims.slice().sort((a, b) => b.pct - a.pct);
  const top = sorted[0];
  const low = sorted[sorted.length - 1];
  const topFocus: Record<string, string> = {
    O: '好奇心是你最明显的底色：你愿意往外看，也愿意为一件事多想一层。',
    C: '可靠是你最明显的底色：你习惯把事做完、做好，别人容易把责任交到你手上。',
    E: '连接是你最明显的底色：你从人与人之间获得能量，也常是让气氛活起来的那个人。',
    A: '体谅是你最明显的底色：你先看到别人的难处，愿意把关系照顾得舒服。',
    N: '稳定是你最明显的底色：你在压力里不容易散掉，能给身边的人一种踏实感。'
  };
  const lowFocus: Record<string, string> = {
    O: '相对而言，你更依赖熟悉和确定，面对全新的东西会先观察再行动。',
    C: '相对而言，你更随性，不太愿意被计划绑住，重要的事可以给自己留一个截止点。',
    E: '相对而言，你更需要独处，社交之后要留一点时间把自己收回来。',
    A: '相对而言，你说话更直接，遇到分歧时先讲事实，也记得给对方的感受留个位置。',
    N: '相对而言，你的情绪更容易被牵动，这不是脆弱，而是需要更主动地照顾自己的节奏。'
  };

  const summary =
    (topFocus[top.key] || '') + ' ' + (lowFocus[low.key] || '') +
    ' 五种倾向没有好坏，只是你此刻更常使用的五种方式，也会随着处境慢慢变化。';

  return {
    dims: dims,
    summary: summary,
    topName: top.name,
    lowName: low.name
  };
}
