// 《心灵解忧店》v4.1 · 单人叙事版（抖音小程序版）
// 玩家是客人；店主由云端 LLM 扮演；「国风MBTI」分 12 / 93 / 120 题三个版本，
// 120 题深度版额外统计八种认知功能的使用倾向（Ti / Ne 等）。
// 「大五人格」是独立入口，分现代版（五维雷达图）与国风版（十天干日主）两种。
// 合规：只描述当下性格与情绪模式，不做命运、吉凶、未来预测，也不呈现排盘形态。
// 本文件不含任何密钥，接口地址见 config.ts。

import {
  DIMENSIONS,
  DISCLAIMER,
  FUNCTIONS,
  LOBBY_GREETING,
  QUICK_CHAT,
  QUIZ,
  QUIZ_MODES,
  TYPE_META
} from '../../content';
import type { ModeKey, QuizMode, QuizQuestion, TypeProfile } from '../../content';
import { TYPE_COMBO, TYPE_PROFILES } from '../../profiles';
import { QUIZ_93 } from '../../quiz-standard';
import { QUIZ_120 } from '../../quiz-deep';
import { BF_OPTIONS, BF_QUESTIONS, computeBigFive } from '../../bigfive';
import type { BfDimensionResult, BfQuestion } from '../../bigfive';
import { GF_OPTIONS, GF_QUESTIONS, GF_SHICHEN, clampBirth, computeGuofeng } from '../../guofeng';
import type { GfDimResult, GfQuestion, GfResult } from '../../guofeng';
import { API_BASE, TIMEOUT } from '../../config';

interface Msg {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface DimResult {
  key: string;
  left: string;
  leftName: string;
  right: string;
  rightName: string;
  leftPct: number;
  rightPct: number;
  chosen: string;
}

interface FnResult {
  key: string;
  name: string;
  pct: number;
  level: string;
}

interface ResultSection {
  title: string;
  text: string;
}

interface Profile {
  type: string;
  typeName: string;
  alias: string;
  tagline: string;
  dimensions: DimResult[];
  fnResults: FnResult[];
  sections: ResultSection[];
}

interface InputEvent {
  detail: { value: string };
}

interface ScrollEvent {
  detail: { scrollTop: number };
}

interface DatasetEvent {
  currentTarget: { dataset: { text?: string; mode?: string; index?: string; key?: string; choice?: string } };
}

interface ValueDatasetEvent {
  currentTarget: { dataset: { value?: string } };
}

// 心事寄笺的五个标签
const LETTER_TAGS = ['焦虑', '离合', '得失', '疑己', '家事'];

interface SavedBigFive {
  dims: BfDimensionResult[];
  summary: string;
  topName: string;
  lowName: string;
  duration: number;
  savedAt: number;
}

interface SavedGuofeng extends GfResult {
  duration: number;
  savedAt: number;
}

interface HubCard {
  key: string;
  name: string;
  tag: string;
  hint: string;
  last: string;
  saved: boolean;
}

interface ModeCard {
  key: ModeKey;
  name: string;
  count: number;
  hint: string;
  last: string;
  saved: boolean;
}

interface SavedResult {
  mode: ModeKey;
  modeName: string;
  type: string;
  typeName: string;
  alias: string;
  dimensions: DimResult[];
  fnResults: FnResult[];
  sections: ResultSection[];
  duration: number;
  savedAt: number;
}

let playerId = '';
let sessionId: string | null = null;
let lastScrollTop = 0;
let currentAnswers: string[] = [];
let currentProfile: Profile | null = null;
let currentMode: ModeKey = 'quick';
let currentBank: QuizQuestion[] = QUIZ;
let quizStartAt = 0;
let bfAnswers: number[] = [];
let bfStartAt = 0;
let gfBirth = { y: 1995, m: 8, d: 17, hour: -1 };
let gfAnswers: number[] = [];
let gfStartAt = 0;

function getPlayerId(): string {
  if (playerId) return playerId;
  let id = '';
  try {
    id = String(tt.getStorageSync('destiny_player_id') || '');
  } catch (e) {
    id = '';
  }
  if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
    id = 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
    try {
      tt.setStorageSync('destiny_player_id', id);
    } catch (e) {
      // 存储不可用时只在本局有效
    }
  }
  playerId = id;
  return id;
}

// 失败时只给店主口吻的兜底文案，不把技术报错暴露给玩家
function apiPost(path: string, data: Record<string, unknown>): Promise<any> {
  return new Promise((resolve, reject) => {
    tt.request({
      url: API_BASE + path,
      method: 'POST',
      header: { 'content-type': 'application/json' },
      data: data,
      timeout: TIMEOUT,
      success: (res: any) => {
        const d = res && res.data ? res.data : {};
        if (d && d.ok) resolve(d);
        else {
          console.warn('[解忧馆] 接口返回异常：' + ((d && d.error) || 'unknown'));
          reject(new Error('店里有点忙，稍后再试一次？'));
        }
      },
      fail: (err: any) => {
        // 仅写控制台便于真机/预览排查（如域名白名单未配置），玩家侧仍只看到兜底文案
        console.warn('[解忧馆] 请求失败：' + path + ' ' + ((err && err.errMsg) || ''));
        reject(new Error('灯芯晃了一下，信号没接上。先陪你坐一会儿。'));
      }
    } as any);
  });
}

// 断网时的本地兜底：只做情绪陪伴，不复述用户原话，也不涉及任何预测
function offlineReply(): string {
  return '灯芯晃了一下，信号没接上。不过你说的，我都听见了。先不用急着解决它，给自己倒杯温水，把肩膀松一松。等灯稳了，我们再慢慢说。';
}

function trimMessages(list: Msg[], retain: number): Msg[] {
  if (list.length > retain) return list.slice(-retain);
  return list;
}

const BANKS: Record<ModeKey, QuizQuestion[]> = {
  quick: QUIZ,
  standard: QUIZ_93,
  deep: QUIZ_120
};

function getMode(key: ModeKey): QuizMode {
  const found = QUIZ_MODES.filter((m) => m.key === key)[0];
  return found || QUIZ_MODES[0];
}

function formatDuration(seconds: number): string {
  const total = Math.max(1, Math.round(seconds));
  if (total < 60) return total + ' 秒';
  const m = Math.floor(total / 60);
  const s = total % 60;
  return s ? m + ' 分 ' + s + ' 秒' : m + ' 分钟';
}

function loadLastTime(mode: ModeKey): string {
  try {
    const v = Number(tt.getStorageSync('destiny_last_' + mode));
    if (v > 0) return '上次用时 ' + formatDuration(v);
  } catch (e) {
    // 存储不可用时忽略
  }
  return '';
}

function saveLastTime(mode: ModeKey, seconds: number): void {
  try {
    tt.setStorageSync('destiny_last_' + mode, seconds);
  } catch (e) {
    // 存储不可用时忽略
  }
}

function parseSaved(raw: unknown): SavedResult | null {
  try {
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!data || !data.type || !Array.isArray(data.sections) || !data.sections.length) return null;
    return data as SavedResult;
  } catch (e) {
    return null;
  }
}

function readSaved(mode: ModeKey): SavedResult | null {
  try {
    return parseSaved(tt.getStorageSync('destiny_result_' + mode));
  } catch (e) {
    return null;
  }
}

function readLatestSaved(): SavedResult | null {
  try {
    return parseSaved(tt.getStorageSync('destiny_latest_result'));
  } catch (e) {
    return null;
  }
}

function saveResult(saved: SavedResult): void {
  try {
    const raw = JSON.stringify(saved);
    tt.setStorageSync('destiny_result_' + saved.mode, raw);
    tt.setStorageSync('destiny_latest_result', raw);
  } catch (e) {
    // 存储不可用时只在本局有效
  }
}

function readSavedBigFive(): SavedBigFive | null {
  try {
    const raw = tt.getStorageSync('destiny_bigfive_result');
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!data || !Array.isArray(data.dims) || data.dims.length !== 5) return null;
    return data as SavedBigFive;
  } catch (e) {
    return null;
  }
}

function saveBigFive(saved: SavedBigFive): void {
  try {
    tt.setStorageSync('destiny_bigfive_result', JSON.stringify(saved));
  } catch (e) {
    // 存储不可用时只在本局有效
  }
}

function readSavedGuofeng(): SavedGuofeng | null {
  try {
    const raw = tt.getStorageSync('destiny_guofeng_result');
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!data || !data.stemName || !data.core) return null;
    return data as SavedGuofeng;
  } catch (e) {
    return null;
  }
}

function saveGuofeng(saved: SavedGuofeng): void {
  try {
    tt.setStorageSync('destiny_guofeng_result', JSON.stringify(saved));
  } catch (e) {
    // 存储不可用时只在本局有效
  }
}

function formatSavedAt(ts: number): string {
  if (!ts) return '';
  const d = new Date(ts);
  const pad = (n: number): string => (n < 10 ? '0' + n : String(n));
  return pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

// 把最近一次测试结果压缩成聊天上下文，交给服务端 prompt 使用
function latestPersonality(): Record<string, unknown> | null {
  const saved = readLatestSaved();
  if (!saved) return null;
  return {
    type: saved.type,
    typeName: saved.typeName,
    alias: saved.alias,
    dimensions: saved.dimensions.map((d) => ({
      key: d.key,
      left: d.left,
      leftPct: d.leftPct,
      right: d.right,
      rightPct: d.rightPct
    })),
    functions: (saved.fnResults || []).slice(0, 3).map((f) => ({
      key: f.key,
      level: f.level,
      pct: f.pct
    }))
  };
}

// 信箱里最近 10 封心事：聊天时一并带给店主，作为接话的素材
function recentLetters(): Array<{ tag: string; content: string }> {
  const out: Array<{ tag: string; content: string }> = [];
  try {
    const raw = tt.getStorageSync('destiny_letters');
    let list: Array<Record<string, unknown>> = [];
    if (Array.isArray(raw)) list = raw;
    else if (typeof raw === 'string' && raw) list = JSON.parse(raw);
    list.slice(-10).forEach((l) => {
      const content = String((l && l.content) || '').trim();
      if (!content) return;
      out.push({
        tag: String((l && l.tag) || '').slice(0, 4),
        // 单封只带上限 200 字，避免把长信整段塞进 prompt
        content: content.slice(0, 200)
      });
    });
  } catch (e) {
    // 读取失败时当作没有信件
  }
  return out;
}

function functionLevel(pct: number): string {
  if (pct >= 18) return '强';
  if (pct >= 10) return '中';
  return '弱';
}

function fnSummary(list: FnResult[]): string {
  if (!list.length) return '这一次没有采集到认知功能数据，可以先把它当作一次四维参考。';
  const head = list.slice(0, 3).map((f) => f.key + ' ' + f.level).join(' · ');
  const lines = list.slice(0, 3).map((f) => {
    const meta = FUNCTIONS.filter((x) => x.key === f.key)[0];
    return f.key + '（' + f.name + '，' + f.pct + '%）：' + (meta ? meta.desc : '');
  });
  return (
    '你的认知功能倾向：' + head + '\n\n' + lines.join('\n\n') +
    '\n\n这里的强弱只代表你更常使用哪种方式，不代表能力高低，也会随情境变化。'
  );
}

function buildSections(type: string, mode: ModeKey, fnResults: FnResult[]): ResultSection[] {
  const empty: TypeProfile = { core: '', reps: '', blind: '' };
  const profile = TYPE_PROFILES[type] || empty;
  const combo = TYPE_COMBO[type];
  const sections: ResultSection[] = [
    { title: '四个字母合起来看', text: combo ? combo.text : '把四个字母放在一起，会得到一个更完整的轮廓。' },
    { title: '核心特质', text: profile.core || '这一型的核心特质还在整理中。' },
    { title: '典型代表与常见职业', text: profile.reps || '这一型的代表场景还在整理中。' },
    { title: '潜在盲区', text: profile.blind || '这一型的盲区还在整理中。' }
  ];
  if (mode === 'deep') {
    sections.push({ title: '认知功能倾向', text: fnSummary(fnResults) });
  }
  return sections;
}

function computeProfile(answers: string[], bank: QuizQuestion[], mode: ModeKey): Profile {
  const counts = DIMENSIONS.map(() => ({ left: 0, right: 0 }));
  const fnCounts: Record<string, number> = {};
  let fnTotal = 0;

  answers.forEach((choice, i) => {
    const q = bank[i];
    if (!q) return;
    const opt = choice === 'a' ? q.a : q.b;
    const dim = DIMENSIONS[q.dim];
    if (!dim) return;
    if (opt.pole === dim.left) counts[q.dim].left += 1;
    else counts[q.dim].right += 1;
    if (opt.fn) {
      fnCounts[opt.fn] = (fnCounts[opt.fn] || 0) + 1;
      fnTotal += 1;
    }
  });

  let type = '';
  const dimensions: DimResult[] = [];
  DIMENSIONS.forEach((d, i) => {
    const c = counts[i];
    const total = c.left + c.right;
    const leftPct = total ? Math.round((c.left / total) * 100) : 50;
    const chosen = c.left >= c.right ? d.left : d.right;
    type += chosen;
    dimensions.push({
      key: d.key,
      left: d.left,
      leftName: d.leftName,
      right: d.right,
      rightName: d.rightName,
      leftPct: leftPct,
      rightPct: 100 - leftPct,
      chosen: chosen
    });
  });

  const fnResults: FnResult[] = FUNCTIONS.map((f) => {
    const count = fnCounts[f.key] || 0;
    const pct = fnTotal ? Math.round((count / fnTotal) * 100) : 0;
    return { key: f.key, name: f.name, pct: pct, level: functionLevel(pct) };
  })
    .filter(() => fnTotal > 0)
    .sort((a, b) => b.pct - a.pct);

  const meta = TYPE_META[type] || { name: '未命名的旅人', tagline: '' };
  const combo = TYPE_COMBO[type];
  return {
    type: type,
    typeName: meta.name,
    alias: combo ? combo.alias : '',
    tagline: meta.tagline,
    dimensions: dimensions,
    fnResults: fnResults,
    sections: buildSections(type, mode, fnResults)
  };
}

function quizPct(step: number): string {
  const total = currentBank.length || 1;
  return Math.max(4, (100 * step) / total).toFixed(1) + '%';
}

function bfQuizPct(step: number): string {
  const total = BF_QUESTIONS.length || 1;
  return Math.max(5, (100 * step) / total).toFixed(1) + '%';
}

function gfQuizPct(step: number): string {
  const total = GF_QUESTIONS.length || 1;
  return Math.max(5, (100 * step) / total).toFixed(1) + '%';
}

function countAnswers(): number {
  return currentAnswers.filter((a) => a === 'a' || a === 'b').length;
}

function bigFiveEntryDesc(): string {
  const modern = readSavedBigFive();
  const gf = readSavedGuofeng();
  if (modern && gf) return '现代版 / 国风版 · 都测过了';
  if (modern) return '现代版测过 · 国风版待测';
  if (gf) return '国风版测过 · 现代版待测';
  return '现代版 20 题 / 国风版日主';
}

function dateText(y: number, m: number, d: number): string {
  return y + ' 年 ' + m + ' 月 ' + d + ' 日';
}

// 背景宫灯的随机节奏：每次启动都换一组时长与负延迟，避免机械重复的摆动与明暗
function lanternRand(min: number, max: number): string {
  return (min + Math.random() * (max - min)).toFixed(2) + 's';
}

const LANTERN_MOTION = {
  swayDur: lanternRand(5.2, 8.6),
  swayDelay: '-' + lanternRand(0, 8),
  glowDur: lanternRand(2.2, 4.2),
  glowDelay: '-' + lanternRand(0, 4),
  bodyDur: lanternRand(3, 5.4),
  bodyDelay: '-' + lanternRand(0, 5),
  // 首页门洞灯：基础摆动 + 一层更慢的阵风，两层周期不同，摆动不会自己重复
  doorSwayDur: lanternRand(3.4, 5),
  doorSwayDelay: '-' + lanternRand(0, 5),
  doorGustDur: lanternRand(9, 15),
  doorGustDelay: '-' + lanternRand(0, 9)
};

Page({
  data: {
    screen: 'home' as string,
    lanternSwayDur: LANTERN_MOTION.swayDur,
    lanternSwayDelay: LANTERN_MOTION.swayDelay,
    lanternGlowDur: LANTERN_MOTION.glowDur,
    lanternGlowDelay: LANTERN_MOTION.glowDelay,
    lanternBodyDur: LANTERN_MOTION.bodyDur,
    lanternBodyDelay: LANTERN_MOTION.bodyDelay,
    doorSwayDur: LANTERN_MOTION.doorSwayDur,
    doorSwayDelay: LANTERN_MOTION.doorSwayDelay,
    doorGustDur: LANTERN_MOTION.doorGustDur,
    doorGustDelay: LANTERN_MOTION.doorGustDelay,
    disclaimer: DISCLAIMER,
    disclaimerShort: DISCLAIMER.slice(0, 22) + '…',
    lobbyGreeting: LOBBY_GREETING,
    quickChat: QUICK_CHAT,
    messages: [] as Msg[],
    busy: false,
    chatDraft: '',
    inputFocus: false,
    chatAway: false,
    scrollIntoView: '',
    chatRetain: 1000,
    quizIndex: 0,
    quizStep: 1,
    quizTotal: QUIZ.length,
    quizAnswered: 0,
    quizPct: quizPct(1),
    quizModeName: '',
    question: QUIZ[0] as QuizQuestion,
    modes: [] as ModeCard[],
    resultType: '',
    resultTypeName: '',
    resultAlias: '',
    resultDims: [] as DimResult[],
    resultFn: [] as FnResult[],
    resultModeName: '',
    resultDuration: '',
    resultSavedText: '',
    resultSectionTitle: '',
    resultPage: 0,
    resultPageCount: 1,
    resultPageText: '',
    bfEntryDesc: bigFiveEntryDesc(),
    bfIndex: 0,
    bfStep: 1,
    bfTotal: BF_QUESTIONS.length,
    bfAnswered: 0,
    bfPct: '5%',
    bfQuestion: BF_QUESTIONS[0] as BfQuestion,
    bfOptions: BF_OPTIONS,
    bfScale: [1, 2, 3, 4, 5],
    bfDims: [] as BfDimensionResult[],
    bfSummary: '',
    bfTop: '',
    bfDuration: '',
    bfSavedText: '',
    bfHubCards: [] as HubCard[],
    gfToday: '',
    gfDate: '',
    gfDateText: '',
    gfHourOptions: ['不填'].concat(GF_SHICHEN),
    gfHourIndex: 0,
    gfIndex: 0,
    gfStep: 1,
    gfTotal: GF_QUESTIONS.length,
    gfAnswered: 0,
    gfPct: '5%',
    gfQuestion: GF_QUESTIONS[0] as GfQuestion,
    gfOptions: GF_OPTIONS,
    gfScale: [1, 2, 3, 4, 5],
    gfName: '',
    gfSub: '',
    gfKeywords: [] as string[],
    gfBirthText: '',
    gfDuration: '',
    gfSavedText: '',
    gfCore: '',
    gfStrength: '',
    gfWatch: '',
    gfAdvice: '',
    gfDims: [] as GfDimResult[],
    letterTags: LETTER_TAGS,
    letterTag: 0,
    letterDraft: '',
    letterSentTag: ''
  },

  enterLobby: function () {
    this.setData({ screen: 'lobby', bfEntryDesc: bigFiveEntryDesc() });
  },

  backHome: function () {
    this.setData({ screen: 'home' });
  },

  backLobby: function () {
    this.setData({ screen: 'lobby' });
  },

  goChat: function () {
    let messages = this.data.messages.slice();
    if (!messages.length) {
      messages = [{ role: 'assistant', content: LOBBY_GREETING }];
    }
    this.setData({ screen: 'chat', messages: messages, chatAway: false }, () => {
      this.scrollLatest();
      this.loadHistory();
    });
  },

  loadHistory: function () {
    apiPost('/api/chat/history', { playerId: getPlayerId() })
      .then((d: any) => {
        if (this.data.screen !== 'chat') return;
        if (!d || !d.messages || !d.messages.length) return;
        if (d.sessionId) sessionId = d.sessionId;
        const retain = d.retain || 1000;
        const messages: Msg[] = d.messages.map((m: any) => ({
          role: m.role,
          content: m.content
        }));
        this.setData(
          { messages: trimMessages(messages, retain), chatRetain: retain },
          () => this.scrollLatest()
        );
      })
      .catch(() => {
        // 历史加载失败不打扰玩家，保留本地开场白
      });
  },

  scrollLatest: function () {
    // 先清空再赋值，确保连续点击“最新”时也能触发滚动
    this.setData({ scrollIntoView: '', chatAway: false }, () => {
      this.setData({ scrollIntoView: 'msg-bottom' });
      lastScrollTop = 999999;
    });
  },

  onChatScroll: function (e: ScrollEvent) {
    const top = (e.detail && e.detail.scrollTop) || 0;
    const away = top < lastScrollTop - 4;
    lastScrollTop = top;
    if (away !== this.data.chatAway) {
      this.setData({ chatAway: away });
    }
  },

  onChatBottom: function () {
    if (this.data.chatAway) this.setData({ chatAway: false });
  },

  onChatInput: function (e: InputEvent) {
    this.setData({ chatDraft: e.detail.value || '' });
  },

  onInputBlur: function () {
    if (this.data.inputFocus) this.setData({ inputFocus: false });
  },

  onChatConfirm: function (e: InputEvent) {
    this.sendChat(e.detail.value || '');
  },

  onQuickChat: function (e: DatasetEvent) {
    this.sendChat(e.currentTarget.dataset.text || '');
  },

  onSendTap: function () {
    if (this.data.busy) return;
    const textValue = String(this.data.chatDraft || '').trim();
    if (!textValue) {
      this.setData({ inputFocus: true });
      return;
    }
    this.sendChat(textValue);
  },

  sendChat: function (textValue: string) {
    const content = String(textValue || '').trim().slice(0, 120);
    if (!content || this.data.busy) return;

    const messages = this.data.messages.slice();
    messages.push({ role: 'user', content: content });
    const trimmed = trimMessages(messages, this.data.chatRetain);
    this.setData(
      { messages: trimmed, busy: true, chatDraft: '', inputFocus: false },
      () => this.scrollLatest()
    );

    const history = trimmed
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .slice(-8);

    apiPost('/api/chat', {
      playerId: getPlayerId(),
      sessionId: sessionId,
      message: content,
      messages: history,
      personality: latestPersonality(),
      // 最近投进信箱的心事，让店主能自然接起信里的话
      letters: recentLetters()
    })
      .then((d: any) => {
        if (d.sessionId) sessionId = d.sessionId;
        const reply = d.reply || offlineReply();
        const next = trimMessages(
          this.data.messages.concat([{ role: 'assistant', content: reply }]),
          this.data.chatRetain
        );
        this.setData({ messages: next, busy: false }, () => this.scrollLatest());
      })
      .catch(() => {
        const next = trimMessages(
          this.data.messages.concat([{ role: 'assistant', content: offlineReply() }]),
          this.data.chatRetain
        );
        this.setData({ messages: next, busy: false }, () => this.scrollLatest());
      });
  },

  goModes: function () {
    const modes = QUIZ_MODES.map((m) => {
      const saved = readSaved(m.key);
      return {
        key: m.key,
        name: m.name,
        count: m.count,
        hint: m.hint,
        last: saved
          ? saved.type + ' · ' + saved.typeName + ' · ' + formatDuration(saved.duration)
          : loadLastTime(m.key),
        saved: !!saved
      };
    });
    this.setData({ screen: 'modes', modes: modes });
  },

  viewSaved: function (e: DatasetEvent) {
    const mode = (e.currentTarget.dataset.mode || 'quick') as ModeKey;
    const saved = readSaved(mode);
    if (!saved) return;
    currentMode = mode;
    currentBank = BANKS[mode] || QUIZ;
    currentProfile = {
      type: saved.type,
      typeName: saved.typeName,
      alias: saved.alias,
      tagline: '',
      dimensions: saved.dimensions,
      fnResults: saved.fnResults || [],
      sections: saved.sections
    };
    const first = saved.sections[0];
    this.setData({
      screen: 'result',
      resultType: saved.type,
      resultTypeName: saved.typeName,
      resultAlias: saved.alias,
      resultDims: saved.dimensions,
      resultFn: saved.fnResults || [],
      resultModeName: saved.modeName,
      resultDuration: formatDuration(saved.duration),
      resultSavedText: saved.savedAt ? '已保存 ' + formatSavedAt(saved.savedAt) : '',
      resultSectionTitle: first.title,
      resultPage: 0,
      resultPageCount: saved.sections.length,
      resultPageText: first.text
    });
  },

  startQuiz: function (e: DatasetEvent) {
    const mode = (e.currentTarget.dataset.mode || 'quick') as ModeKey;
    this.launchQuiz(mode);
  },

  launchQuiz: function (mode: ModeKey) {
    currentMode = mode;
    currentBank = BANKS[mode] || QUIZ;
    currentAnswers = [];
    quizStartAt = Date.now();
    const meta = getMode(mode);
    this.setData({
      screen: 'quiz',
      quizModeName: meta.name,
      quizTotal: currentBank.length,
      quizIndex: 0,
      quizStep: 1,
      quizAnswered: 0,
      quizPct: quizPct(1),
      question: currentBank[0]
    });
  },

  answerA: function () {
    this.answerQuiz('a');
  },

  answerB: function () {
    this.answerQuiz('b');
  },

  answerQuiz: function (choice: 'a' | 'b') {
    const idx = this.data.quizIndex;
    currentAnswers[idx] = choice;
    const answered = countAnswers();
    if (idx < currentBank.length - 1) {
      const next = idx + 1;
      this.setData({
        quizIndex: next,
        quizStep: next + 1,
        quizAnswered: answered,
        quizPct: quizPct(next + 1),
        question: currentBank[next]
      });
      return;
    }
    this.submitPersonality();
  },

  prevQuestion: function () {
    const idx = this.data.quizIndex;
    if (idx <= 0) return;
    const prev = idx - 1;
    currentAnswers[prev] = '';
    this.setData({
      quizIndex: prev,
      quizStep: prev + 1,
      quizAnswered: countAnswers(),
      quizPct: quizPct(prev + 1),
      question: currentBank[prev]
    });
  },

  submitPersonality: function () {
    const bank = currentBank;
    const answers = currentAnswers.slice(0, bank.length);
    const seconds = quizStartAt ? Math.round((Date.now() - quizStartAt) / 1000) : 0;
    const duration = formatDuration(seconds);
    saveLastTime(currentMode, Math.max(1, seconds));

    const profile = computeProfile(answers, bank, currentMode);
    currentProfile = profile;
    const savedAt = Date.now();
    saveResult({
      mode: currentMode,
      modeName: getMode(currentMode).name,
      type: profile.type,
      typeName: profile.typeName,
      alias: profile.alias,
      dimensions: profile.dimensions,
      fnResults: profile.fnResults,
      sections: profile.sections,
      duration: Math.max(1, seconds),
      savedAt: savedAt
    });

    const first = profile.sections[0];
    this.setData({
      screen: 'result',
      resultType: profile.type,
      resultTypeName: profile.typeName,
      resultAlias: profile.alias,
      resultDims: profile.dimensions,
      resultFn: profile.fnResults,
      resultModeName: getMode(currentMode).name,
      resultDuration: duration,
      resultSavedText: '已保存 ' + formatSavedAt(savedAt),
      resultSectionTitle: first.title,
      resultPage: 0,
      resultPageCount: profile.sections.length,
      resultPageText: first.text
    });
  },

  prevResultPage: function () {
    if (!currentProfile) return;
    const page = Math.max(0, this.data.resultPage - 1);
    const sec = currentProfile.sections[page];
    this.setData({
      resultPage: page,
      resultSectionTitle: sec ? sec.title : '',
      resultPageText: sec ? sec.text : ''
    });
  },

  nextResultPage: function () {
    if (!currentProfile) return;
    const page = Math.min(this.data.resultPageCount - 1, this.data.resultPage + 1);
    const sec = currentProfile.sections[page];
    this.setData({
      resultPage: page,
      resultSectionTitle: sec ? sec.title : '',
      resultPageText: sec ? sec.text : ''
    });
  },

  goBigFive: function () {
    const modern = readSavedBigFive();
    const gf = readSavedGuofeng();
    const cards: HubCard[] = [
      {
        key: 'modern',
        name: '现代版大五人格',
        tag: '20 题',
        hint: '五个维度各四题，结果用雷达图看长短板',
        last: modern ? '上次：' + modern.topName + '最高 · ' + formatSavedAt(modern.savedAt) : '还没测过',
        saved: !!modern
      },
      {
        key: 'guofeng',
        name: '国风版大五人格',
        tag: '日主 · 20 题',
        hint: '按生辰定日主，十天干对应十种气质，再答 20 题看五行强弱',
        last: gf ? '上次：' + gf.stemName + ' · ' + formatSavedAt(gf.savedAt) : '还没测过',
        saved: !!gf
      }
    ];
    this.setData({ screen: 'bigfiveHub', bfHubCards: cards, bfEntryDesc: bigFiveEntryDesc() });
  },

  backBfHub: function () {
    this.goBigFive();
  },

  openBfHubCard: function (e: DatasetEvent) {
    const key = e.currentTarget.dataset.key || 'modern';
    if (key === 'guofeng') this.goGuofengForm();
    else this.launchBigFive();
  },

  viewBfHubSaved: function (e: DatasetEvent) {
    const key = e.currentTarget.dataset.key || 'modern';
    if (key === 'guofeng') this.viewSavedGuofeng();
    else this.viewSavedModern();
  },

  viewSavedModern: function () {
    const saved = readSavedBigFive();
    if (!saved) return;
    this.setData(
      {
        screen: 'bigfiveResult',
        bfDims: saved.dims,
        bfSummary: saved.summary,
        bfTop: saved.topName + '最突出',
        bfDuration: formatDuration(saved.duration),
        bfSavedText: '已保存 ' + formatSavedAt(saved.savedAt)
      },
      () => {
        setTimeout(() => this.drawBfRadar(), 60);
      }
    );
  },

  viewSavedGuofeng: function () {
    const saved = readSavedGuofeng();
    if (!saved) return;
    this.showGuofengResult(saved, formatDuration(saved.duration), saved.savedAt);
  },

  goGuofengForm: function () {
    const now = new Date();
    const safe = clampBirth(gfBirth.y, gfBirth.m, gfBirth.d);
    gfBirth = { y: safe.y, m: safe.m, d: safe.d, hour: gfBirth.hour };
    this.setData({
      screen: 'guofeng',
      gfToday: now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2),
      gfDate: safe.y + '-' + ('0' + safe.m).slice(-2) + '-' + ('0' + safe.d).slice(-2),
      gfDateText: dateText(safe.y, safe.m, safe.d),
      gfHourIndex: gfBirth.hour + 1
    });
  },

  onGfDate: function (e: InputEvent) {
    const parts = String(e.detail.value || '').split('-');
    const y = Number(parts[0] || 0);
    const m = Number(parts[1] || 0);
    const d = Number(parts[2] || 0);
    const safe = clampBirth(y, m, d);
    gfBirth = { y: safe.y, m: safe.m, d: safe.d, hour: gfBirth.hour };
    this.setData({
      gfDate: safe.y + '-' + ('0' + safe.m).slice(-2) + '-' + ('0' + safe.d).slice(-2),
      gfDateText: dateText(safe.y, safe.m, safe.d)
    });
  },

  onGfHour: function (e: InputEvent) {
    const idx = Number(e.detail.value || 0);
    gfBirth.hour = idx - 1;
    this.setData({ gfHourIndex: idx });
  },

  startGuofeng: function () {
    gfAnswers = [];
    gfStartAt = Date.now();
    this.setData({
      screen: 'guofengQuiz',
      gfIndex: 0,
      gfStep: 1,
      gfAnswered: 0,
      gfPct: gfQuizPct(1),
      gfQuestion: GF_QUESTIONS[0]
    });
  },

  answerGuofeng: function (e: ValueDatasetEvent) {
    const value = Number(e.currentTarget.dataset.value || 0);
    if (value < 1 || value > 5) return;
    const idx = this.data.gfIndex;
    gfAnswers[idx] = value;
    if (idx < GF_QUESTIONS.length - 1) {
      const next = idx + 1;
      this.setData({
        gfIndex: next,
        gfStep: next + 1,
        gfAnswered: gfAnswers.filter((a) => a > 0).length,
        gfPct: gfQuizPct(next + 1),
        gfQuestion: GF_QUESTIONS[next]
      });
      return;
    }
    this.submitGuofeng();
  },

  prevGuofeng: function () {
    const idx = this.data.gfIndex;
    if (idx <= 0) return;
    const prev = idx - 1;
    gfAnswers[prev] = 0;
    this.setData({
      gfIndex: prev,
      gfStep: prev + 1,
      gfAnswered: gfAnswers.filter((a) => a > 0).length,
      gfPct: gfQuizPct(prev + 1),
      gfQuestion: GF_QUESTIONS[prev]
    });
  },

  submitGuofeng: function () {
    const answers = gfAnswers.slice(0, GF_QUESTIONS.length);
    const seconds = gfStartAt ? Math.round((Date.now() - gfStartAt) / 1000) : 0;
    const duration = Math.max(1, seconds);
    const result = computeGuofeng(gfBirth, answers);
    const savedAt = Date.now();
    saveGuofeng({
      stemKey: result.stemKey,
      stemName: result.stemName,
      stemChar: result.stemChar,
      element: result.element,
      yinYang: result.yinYang,
      keywords: result.keywords,
      core: result.core,
      strength: result.strength,
      watch: result.watch,
      advice: result.advice,
      birthText: result.birthText,
      dims: result.dims,
      duration: duration,
      savedAt: savedAt
    });
    this.showGuofengResult(result, formatDuration(duration), savedAt);
  },

  retryGuofeng: function () {
    this.goGuofengForm();
  },

  showGuofengResult: function (result: GfResult, duration: string, savedAt: number) {
    this.setData({
      screen: 'guofengResult',
      gfName: result.stemName,
      gfSub: result.yinYang + result.element + ' · 日主' + result.stemChar,
      gfKeywords: result.keywords,
      gfBirthText: result.birthText,
      gfDuration: duration,
      gfSavedText: savedAt ? '已保存 ' + formatSavedAt(savedAt) : '',
      gfCore: result.core,
      gfStrength: result.strength,
      gfWatch: result.watch,
      gfAdvice: result.advice,
      gfDims: result.dims || []
    }, () => {
      setTimeout(() => this.drawGfRadar(), 60);
    });
  },

  goLetter: function () {
    this.setData({ screen: 'letter', letterDraft: '', letterTag: 0 });
  },

  onLetterInput: function (e: InputEvent) {
    this.setData({ letterDraft: String(e.detail.value || '').slice(0, 300) });
  },

  selectLetterTag: function (e: DatasetEvent) {
    const index = Number(e.currentTarget.dataset.index || 0);
    if (index < 0 || index >= LETTER_TAGS.length) return;
    this.setData({ letterTag: index });
  },

  submitLetter: function () {
    const text = String(this.data.letterDraft || '').trim();
    if (!text) {
      tt.showToast({ title: '写一句也可以', icon: 'none' });
      return;
    }
    const tag = LETTER_TAGS[this.data.letterTag] || '';
    try {
      const raw = tt.getStorageSync('destiny_letters');
      let list: Array<Record<string, unknown>> = [];
      if (Array.isArray(raw)) list = raw;
      else if (typeof raw === 'string' && raw) list = JSON.parse(raw);
      list.push({ tag: tag, content: text, at: Date.now() });
      // 只保留最近 10 封，聊天时按这个上限带给店主
      tt.setStorageSync('destiny_letters', JSON.stringify(list.slice(-10)));
    } catch (e) {
      // 存储不可用时只在本局有效
    }
    this.setData({ screen: 'letterSent', letterSentTag: tag });
  },

  retryLetter: function () {
    this.setData({ screen: 'letter', letterDraft: '', letterTag: 0 });
  },

  launchBigFive: function () {
    bfAnswers = [];
    bfStartAt = Date.now();
    this.setData({
      screen: 'bigfive',
      bfIndex: 0,
      bfStep: 1,
      bfAnswered: 0,
      bfPct: bfQuizPct(1),
      bfQuestion: BF_QUESTIONS[0]
    });
  },

  answerBigFive: function (e: ValueDatasetEvent) {
    const value = Number(e.currentTarget.dataset.value || 0);
    if (value < 1 || value > 5) return;
    const idx = this.data.bfIndex;
    bfAnswers[idx] = value;
    if (idx < BF_QUESTIONS.length - 1) {
      const next = idx + 1;
      this.setData({
        bfIndex: next,
        bfStep: next + 1,
        bfAnswered: bfAnswers.filter((a) => a > 0).length,
        bfPct: bfQuizPct(next + 1),
        bfQuestion: BF_QUESTIONS[next]
      });
      return;
    }
    this.submitBigFive();
  },

  prevBigFive: function () {
    const idx = this.data.bfIndex;
    if (idx <= 0) return;
    const prev = idx - 1;
    bfAnswers[prev] = 0;
    this.setData({
      bfIndex: prev,
      bfStep: prev + 1,
      bfAnswered: bfAnswers.filter((a) => a > 0).length,
      bfPct: bfQuizPct(prev + 1),
      bfQuestion: BF_QUESTIONS[prev]
    });
  },

  submitBigFive: function () {
    const answers = bfAnswers.slice(0, BF_QUESTIONS.length);
    const seconds = bfStartAt ? Math.round((Date.now() - bfStartAt) / 1000) : 0;
    const duration = formatDuration(Math.max(1, seconds));
    const result = computeBigFive(answers);
    const savedAt = Date.now();
    saveBigFive({
      dims: result.dims,
      summary: result.summary,
      topName: result.topName,
      lowName: result.lowName,
      duration: Math.max(1, seconds),
      savedAt: savedAt
    });
    this.setData(
      {
        screen: 'bigfiveResult',
        bfDims: result.dims,
        bfSummary: result.summary,
        bfTop: result.topName + '最突出',
        bfDuration: duration,
        bfSavedText: '已保存 ' + formatSavedAt(savedAt)
      },
      () => {
        setTimeout(() => this.drawBfRadar(), 60);
      }
    );
  },

  retryBigFive: function () {
    this.launchBigFive();
  },

  // 用 canvas 2d 画五维雷达图：细网格 + 半透明填充 + 顶点名称与百分比
  drawBfRadar: function () {
    const dims = this.data.bfDims as BfDimensionResult[];
    if (dims.length !== 5 || this.data.screen !== 'bigfiveResult') return;
    const query = (tt as any).createSelectorQuery();
    query
      .select('#bfRadar')
      .fields({ node: true, size: true })
      .exec((res: any[]) => {
        const info = res && res[0];
        if (!info || !info.node || !info.width) return;
        const canvas = info.node;
        const ctx = canvas.getContext('2d');
        const dpr = tt.getSystemInfoSync().pixelRatio || 2;
        const w = info.width;
        const h = info.height;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, w, h);

        const cx = w / 2;
        const cy = h / 2 + 4;
        const R = Math.min(w, h) / 2 - 46;
        const N = 5;
        const point = (i: number, ratio: number): number[] => {
          const a = -Math.PI / 2 + (i * Math.PI * 2) / N;
          return [cx + Math.cos(a) * R * ratio, cy + Math.sin(a) * R * ratio];
        };

        // 网格与轴
        for (let ring = 1; ring <= 5; ring++) {
          const ratio = ring / 5;
          ctx.beginPath();
          for (let i = 0; i < N; i++) {
            const p = point(i, ratio);
            if (i === 0) ctx.moveTo(p[0], p[1]);
            else ctx.lineTo(p[0], p[1]);
          }
          ctx.closePath();
          ctx.strokeStyle = ring === 5 ? '#dccbb8' : '#e7dacb';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        for (let i = 0; i < N; i++) {
          const p = point(i, 1);
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(p[0], p[1]);
          ctx.strokeStyle = '#efe4d6';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // 数据多边形
        ctx.beginPath();
        dims.forEach((d, i) => {
          const p = point(i, Math.max(0.04, d.pct / 100));
          if (i === 0) ctx.moveTo(p[0], p[1]);
          else ctx.lineTo(p[0], p[1]);
        });
        ctx.closePath();
        ctx.fillStyle = 'rgba(196, 106, 63, 0.18)';
        ctx.fill();
        ctx.strokeStyle = '#c46a3f';
        ctx.lineWidth = 2;
        ctx.stroke();

        // 顶点与标签
        dims.forEach((d, i) => {
          const p = point(i, Math.max(0.04, d.pct / 100));
          ctx.beginPath();
          ctx.arc(p[0], p[1], 3, 0, Math.PI * 2);
          ctx.fillStyle = '#c46a3f';
          ctx.fill();

          const a = -Math.PI / 2 + (i * Math.PI * 2) / N;
          const lx = cx + Math.cos(a) * (R + 20);
          const ly = cy + Math.sin(a) * (R + 20);
          ctx.textAlign = Math.cos(a) > 0.25 ? 'left' : Math.cos(a) < -0.25 ? 'right' : 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#3b332c';
          ctx.font = 'bold 12px sans-serif';
          ctx.fillText(d.name, lx, ly - 7);
          ctx.fillStyle = '#7c7168';
          ctx.font = '11px sans-serif';
          ctx.fillText(d.pct + '%', lx, ly + 7);
        });
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
      });
  },

  drawGfRadar: function () {
    const dims = this.data.gfDims as GfDimResult[];
    if (dims.length !== 5 || this.data.screen !== 'guofengResult') return;
    const query = (tt as any).createSelectorQuery();
    query
      .select('#gfRadar')
      .fields({ node: true, size: true })
      .exec((res: any[]) => {
        const info = res && res[0];
        if (!info || !info.node || !info.width) return;
        const canvas = info.node;
        const ctx = canvas.getContext('2d');
        const dpr = tt.getSystemInfoSync().pixelRatio || 2;
        const w = info.width;
        const h = info.height;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, w, h);

        const cx = w / 2;
        const cy = h / 2 + 4;
        const R = Math.min(w, h) / 2 - 46;
        const N = 5;
        const point = (i: number, ratio: number): number[] => {
          const a = -Math.PI / 2 + (i * Math.PI * 2) / N;
          return [cx + Math.cos(a) * R * ratio, cy + Math.sin(a) * R * ratio];
        };

        // 网格与轴
        for (let ring = 1; ring <= 5; ring++) {
          const ratio = ring / 5;
          ctx.beginPath();
          for (let i = 0; i < N; i++) {
            const p = point(i, ratio);
            if (i === 0) ctx.moveTo(p[0], p[1]);
            else ctx.lineTo(p[0], p[1]);
          }
          ctx.closePath();
          ctx.strokeStyle = ring === 5 ? '#dccbb8' : '#e7dacb';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        for (let i = 0; i < N; i++) {
          const p = point(i, 1);
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(p[0], p[1]);
          ctx.strokeStyle = '#efe4d6';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // 数据多边形
        ctx.beginPath();
        dims.forEach((d, i) => {
          const p = point(i, Math.max(0.04, d.pct / 100));
          if (i === 0) ctx.moveTo(p[0], p[1]);
          else ctx.lineTo(p[0], p[1]);
        });
        ctx.closePath();
        ctx.fillStyle = 'rgba(196, 106, 63, 0.18)';
        ctx.fill();
        ctx.strokeStyle = '#c46a3f';
        ctx.lineWidth = 2;
        ctx.stroke();

        // 顶点与标签
        dims.forEach((d, i) => {
          const p = point(i, Math.max(0.04, d.pct / 100));
          ctx.beginPath();
          ctx.arc(p[0], p[1], 3, 0, Math.PI * 2);
          ctx.fillStyle = '#c46a3f';
          ctx.fill();

          const a = -Math.PI / 2 + (i * Math.PI * 2) / N;
          const lx = cx + Math.cos(a) * (R + 20);
          const ly = cy + Math.sin(a) * (R + 20);
          ctx.textAlign = Math.cos(a) > 0.25 ? 'left' : Math.cos(a) < -0.25 ? 'right' : 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#3b332c';
          ctx.font = 'bold 12px sans-serif';
          ctx.fillText(d.name, lx, ly - 7);
          ctx.fillStyle = '#7c7168';
          ctx.font = '11px sans-serif';
          ctx.fillText(d.pct + '%', lx, ly + 7);
        });
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
      });
  },

  retryQuiz: function () {
    this.launchQuiz(currentMode);
  }
});

