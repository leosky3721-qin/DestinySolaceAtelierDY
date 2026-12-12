// 《心灵解忧馆》v4.1 · 单人叙事版（微信小程序版）
// 玩法：玩家作为客人推门进店，可选择「聊聊天」或「测测性格」。
// 性格测试：12 / 93 / 120 题二选一 → 本地计分得到 MBTI 式四维类型；
// 120 题深度版额外统计八种认知功能的使用倾向（Ti / Ne 等）。
// 安全：客户端不含任何 API Key。
// 合规：只描述当下性格与情绪模式，不做任何命运/吉凶/未来预测，也不呈现排盘形态。

export type ModeKey = 'quick' | 'standard' | 'deep';

export interface QuizOption {
  label: string;
  pole: string;
  // 认知功能标签，仅 120 题深度版使用
  fn?: string;
}

export interface QuizQuestion {
  dim: number;
  text: string;
  a: QuizOption;
  b: QuizOption;
}

export interface Dimension {
  key: string;
  left: string;
  leftName: string;
  right: string;
  rightName: string;
}

export interface TypeMeta {
  name: string;
  tagline: string;
}

export interface QuizMode {
  key: ModeKey;
  name: string;
  count: number;
  hint: string;
}

export interface FunctionMeta {
  key: string;
  name: string;
  desc: string;
}

export interface TypeProfile {
  core: string;
  reps: string;
  blind: string;
}

export const DISCLAIMER =
  '本内容为国风趣味娱乐，仅提供情绪陪伴，不代表命运预测、专业心理诊断，人生走向由自己选择。';

export const LOBBY_GREETING =
  '推门时风铃响了一下。店主把灯芯挑亮，抬头看你：「坐吧，今天想聊点什么？」';

export const QUICK_CHAT = ['睡不好', '相处很累', '想换工作'];

// 四个维度：左极 / 右极
export const DIMENSIONS: Dimension[] = [
  { key: 'EI', left: 'E', leftName: '外放', right: 'I', rightName: '内敛' },
  { key: 'SN', left: 'S', leftName: '实感', right: 'N', rightName: '直觉' },
  { key: 'TF', left: 'T', leftName: '理性', right: 'F', rightName: '共情' },
  { key: 'JP', left: 'J', leftName: '计划', right: 'P', rightName: '随性' }
];

export const QUIZ_MODES: QuizMode[] = [
  { key: 'quick', name: '12 题 · 快速版', count: 12, hint: '三分钟看个大概，先试试手感' },
  { key: 'standard', name: '93 题 · 标准版', count: 93, hint: '四个维度各测二十多题，结果更稳' },
  { key: 'deep', name: '120 题 · 深度版', count: 120, hint: '四维之外，额外看认知功能倾向（Ti / Ne 等）' }
];

// 八种认知功能，用于深度版结果解释
export const FUNCTIONS: FunctionMeta[] = [
  { key: 'Ti', name: '内倾思考', desc: '习惯先把概念拆开，确认逻辑自洽，再决定要不要接受。' },
  { key: 'Te', name: '外倾思考', desc: '习惯把目标拆成步骤，调动资源，让事情真正落地。' },
  { key: 'Fi', name: '内倾情感', desc: '在意内心真实的感受与价值，不愿为了合群而违背自己。' },
  { key: 'Fe', name: '外倾情感', desc: '对气氛和他人的状态敏感，愿意主动照顾关系的温度。' },
  { key: 'Ni', name: '内倾直觉', desc: '擅长把零散线索收拢成一个整体判断，再慢慢验证。' },
  { key: 'Ne', name: '外倾直觉', desc: '容易被新的可能吸引，擅长联想、发散和换角度。' },
  { key: 'Si', name: '内倾实感', desc: '依赖过往经验与细节记忆，重视熟悉、稳定和准确。' },
  { key: 'Se', name: '外倾实感', desc: '对当下的现场很敏锐，反应快，相信亲身经验。' }
];

// 12 题快速版，每个维度 3 题；a/b 分别落到该维度的两极
export const QUIZ: QuizQuestion[] = [
  { dim: 0, text: '周五晚上突然空下来，你更想——', a: { label: '约人出去走走', pole: 'E' }, b: { label: '留在家里安静待着', pole: 'I' } },
  { dim: 0, text: '到了一个新场合，你通常会——', a: { label: '先和人聊起来', pole: 'E' }, b: { label: '先观察一会儿', pole: 'I' } },
  { dim: 0, text: '心里有事的时候，你更倾向——', a: { label: '找人说说', pole: 'E' }, b: { label: '自己慢慢消化', pole: 'I' } },
  { dim: 1, text: '听人讲一件事，你先注意到——', a: { label: '具体经过和细节', pole: 'S' }, b: { label: '背后的意思和可能', pole: 'N' } },
  { dim: 1, text: '做计划时，你更相信——', a: { label: '已经验证过的经验', pole: 'S' }, b: { label: '突然冒出来的直觉', pole: 'N' } },
  { dim: 1, text: '面对一个新东西，你会先——', a: { label: '看它怎么用', pole: 'S' }, b: { label: '想它还能变成什么', pole: 'N' } },
  { dim: 2, text: '朋友向你倒苦水，你的第一反应是——', a: { label: '帮 TA 理清问题', pole: 'T' }, b: { label: '先接住 TA 的情绪', pole: 'F' } },
  { dim: 2, text: '做决定时，你更看重——', a: { label: '是否合理', pole: 'T' }, b: { label: '是否让人舒服', pole: 'F' } },
  { dim: 2, text: '被人反驳时，你更容易——', a: { label: '就事论事', pole: 'T' }, b: { label: '先觉得有点受伤', pole: 'F' } },
  { dim: 3, text: '出门旅行，你更喜欢——', a: { label: '提前排好行程', pole: 'J' }, b: { label: '到了再说', pole: 'P' } },
  { dim: 3, text: '面对截止日期，你通常——', a: { label: '提前做完', pole: 'J' }, b: { label: '最后冲刺', pole: 'P' } },
  { dim: 3, text: '你的桌面或房间，更像——', a: { label: '东西各有位置', pole: 'J' }, b: { label: '乱中有序', pole: 'P' } }
];

// 16 型国风名字与一句短评
export const TYPE_META: Record<string, TypeMeta> = {
  INFP: { name: '雾里拾光者', tagline: '你像窗边的一盏小灯，光不刺眼，却总照见别人忽略的细节；心里有自己的海，轻易不让人靠岸。' },
  INFJ: { name: '灯下守夜人', tagline: '你习惯先理解别人的难处，再回头安放自己的情绪；安静，但看得比很多人都远。' },
  INTP: { name: '星图拆解者', tagline: '你喜欢把事情拆开看，找到那条最合理的线；对世界保持好奇，也给自己留足独处的空间。' },
  INTJ: { name: '静水深流者', tagline: '你不太说，但心里有一张很清楚的地图；认定的事会慢慢做，不被热闹带着走。' },
  ISFP: { name: '山岚调色师', tagline: '你对细微的美和情绪很敏感，喜欢用自己的节奏生活；不争不抢，却有很稳的内核。' },
  ISFJ: { name: '檐下温茶人', tagline: '你记得别人的小习惯，也愿意默默把事做好；温柔不是软弱，是你选择善待世界的方式。' },
  ISTP: { name: '月下修器人', tagline: '你话不多，但动手和判断都很利落；遇到问题先看怎么解决，不喜欢把情绪摊在台面上。' },
  ISTJ: { name: '石阶铺路人', tagline: '你重视承诺和秩序，做事一步一步来；别人觉得你稳，其实你只是不愿辜负信任。' },
  ENFP: { name: '风里点灯人', tagline: '你对人和新鲜事都保有热情，情绪来得快也散得快；你需要的不是更多选项，而是一个能停靠的地方。' },
  ENFJ: { name: '春溪引路人', tagline: '你天然会照顾场上的气氛，也容易把别人的期待背在自己身上；记得把温柔留一份给自己。' },
  ENTP: { name: '云上辩路人', tagline: '你脑子转得快，喜欢把问题翻个面再看；争论对你不是敌意，而是靠近世界的方式。' },
  ENTJ: { name: '山脊掌灯人', tagline: '你习惯往前看，也愿意为结果负责；强大是你的外壳，偶尔也需要有人问你累不累。' },
  ESFP: { name: '花市拾欢人', tagline: '你活在当下，善于把普通日子过出一点热闹；你的快乐很真，也值得被认真接住。' },
  ESFJ: { name: '巷口暖炉人', tagline: '你在意关系里的温度，愿意主动张罗和照顾；但别让所有人的舒服，都变成你的责任。' },
  ESTP: { name: '浪尖试舟人', tagline: '你敢试、反应快，喜欢在真实场景里找答案；比起空想，你更相信身体和经验的判断。' },
  ESTJ: { name: '城门定更人', tagline: '你讲效率、重规则，习惯把混乱整理成秩序；只是偶尔，也可以允许自己不那么有用。' }
};
