// 《命运解忧馆》v3.0 · 单人叙事版（抖音小程序版）
// 玩家是客人；店主由云端 LLM 扮演；「测测性格」用 12 道问卷推出 MBTI 式四维类型。
// 合规：只描述当下性格与情绪模式，不做命运、吉凶、未来预测，也不呈现排盘形态。
// 本文件不含任何密钥，接口地址见 config.ts。

import {
  DIMENSIONS,
  DISCLAIMER,
  LOBBY_GREETING,
  QUICK_CHAT,
  QUIZ,
  TYPE_META
} from '../../content';
import type { QuizQuestion } from '../../content';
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

interface Profile {
  type: string;
  typeName: string;
  tagline: string;
  dimensions: DimResult[];
  text: string;
  page: number;
}

interface InputEvent {
  detail: { value: string };
}

interface ScrollEvent {
  detail: { scrollTop: number };
}

interface DatasetEvent {
  currentTarget: { dataset: { text?: string } };
}

let playerId = '';
let sessionId: string | null = null;
let lastScrollTop = 0;
let currentAnswers: string[] = [];
let currentProfile: Profile | null = null;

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
      fail: () => {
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

function computeProfile(answers: string[]): Profile {
  const counts = DIMENSIONS.map(() => ({ left: 0, right: 0 }));
  answers.forEach((choice, i) => {
    const q = QUIZ[i];
    if (!q) return;
    const opt = choice === 'a' ? q.a : q.b;
    const dim = DIMENSIONS[q.dim];
    if (!dim) return;
    if (opt.pole === dim.left) counts[q.dim].left += 1;
    else counts[q.dim].right += 1;
  });

  let type = '';
  const dimensions: DimResult[] = [];
  DIMENSIONS.forEach((d, i) => {
    const c = counts[i];
    const leftPct = Math.round((c.left / 3) * 100);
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

  const meta = TYPE_META[type] || { name: '未命名的旅人', tagline: '' };
  return {
    type: type,
    typeName: meta.name,
    tagline: meta.tagline,
    dimensions: dimensions,
    text: '',
    page: 0
  };
}

function quizPct(step: number): string {
  return Math.max(8.3, (100 * step) / QUIZ.length).toFixed(1) + '%';
}

function countAnswers(): number {
  return currentAnswers.filter((a) => a === 'a' || a === 'b').length;
}

// 结果较长时按段分页，避免整屏文字溢出
function splitLong(text: string, max: number): string[] {
  const out: string[] = [];
  let rest = text;
  while (rest.length > max) {
    let cut = max;
    for (let i = max; i > max - 40 && i > 0; i--) {
      if ('。！？；，、'.indexOf(rest[i - 1]) >= 0) {
        cut = i;
        break;
      }
    }
    // 圈号是下一段的标记，不要让它单独留在页尾
    while (cut > 40) {
      const code = rest.charCodeAt(cut - 1);
      if (code >= 0x2460 && code <= 0x2473) cut--;
      else break;
    }
    out.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest) out.push(rest);
  return out;
}

function paginate(text: string): string[] {
  const limit = 190;
  const pages: string[] = [];
  const paras = String(text || '')
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  let cur = '';
  const pushPage = (): void => {
    if (cur.trim()) {
      pages.push(cur.trim());
      cur = '';
    }
  };
  paras.forEach((p) => {
    const pieces = p.length > limit ? splitLong(p, limit) : [p];
    pieces.forEach((piece) => {
      if (cur && cur.length + piece.length + 1 > limit) pushPage();
      cur = cur ? cur + '\n' + piece : piece;
    });
  });
  pushPage();
  return pages.length ? pages : [''];
}

Page({
  data: {
    screen: 'home' as string,
    safeTop: 0,
    bodyHeight: 0,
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
    chatRetain: 100,
    quizIndex: 0,
    quizStep: 1,
    quizTotal: QUIZ.length,
    quizAnswered: 0,
    quizPct: quizPct(1),
    question: QUIZ[0] as QuizQuestion,
    resultType: '',
    resultTypeName: '',
    resultDims: [] as DimResult[],
    resultLoading: false,
    resultError: '',
    resultPage: 0,
    resultPageCount: 1,
    resultPages: [] as string[],
    resultPageText: ''
  },

  onLoad: function () {
    const sys = tt.getSystemInfoSync();
    // 使用平台标准导航栏，windowHeight 已是可用内容区高度
    this.setData({
      safeTop: 0,
      bodyHeight: sys.windowHeight
    });
  },

  enterLobby: function () {
    this.setData({ screen: 'lobby' });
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
        const retain = d.retain || 100;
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
      messages: history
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

  goQuiz: function () {
    currentAnswers = [];
    this.setData({
      screen: 'quiz',
      quizIndex: 0,
      quizStep: 1,
      quizAnswered: 0,
      quizPct: quizPct(1),
      question: QUIZ[0]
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
    if (idx < QUIZ.length - 1) {
      const next = idx + 1;
      this.setData({
        quizIndex: next,
        quizStep: next + 1,
        quizAnswered: answered,
        quizPct: quizPct(next + 1),
        question: QUIZ[next]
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
      question: QUIZ[prev]
    });
  },

  submitPersonality: function () {
    const answers = currentAnswers.slice(0, QUIZ.length);
    const profile = computeProfile(answers);
    currentProfile = profile;
    this.setData({
      screen: 'result',
      resultType: profile.type,
      resultTypeName: profile.typeName,
      resultDims: profile.dimensions,
      resultLoading: true,
      resultError: '',
      resultPage: 0,
      resultPageCount: 1,
      resultPages: [],
      resultPageText: ''
    });

    apiPost('/api/personality', {
      answers: answers,
      type: profile.type,
      dimensions: profile.dimensions
    })
      .then((d: any) => {
        profile.text = d.reply || profile.tagline;
        if (d.typeName) profile.typeName = d.typeName;
        this.renderResult(profile, '');
      })
      .catch((err: Error) => {
        profile.text =
          profile.tagline +
          '\n\n你不需要把自己塞进一个固定的格子。先照顾好自己的节奏，再慢慢决定下一步。';
        this.renderResult(profile, err.message);
      });
  },

  renderResult: function (profile: Profile, error: string) {
    const pages = paginate(profile.text);
    currentProfile = profile;
    this.setData({
      resultType: profile.type,
      resultTypeName: profile.typeName,
      resultDims: profile.dimensions,
      resultLoading: false,
      resultError: error,
      resultPage: 0,
      resultPageCount: pages.length,
      resultPages: pages,
      resultPageText: pages[0] || ''
    });
  },

  prevResultPage: function () {
    if (!currentProfile) return;
    const page = Math.max(0, this.data.resultPage - 1);
    this.setData({
      resultPage: page,
      resultPageText: this.data.resultPages[page] || ''
    });
  },

  nextResultPage: function () {
    if (!currentProfile) return;
    const page = Math.min(this.data.resultPageCount - 1, this.data.resultPage + 1);
    this.setData({
      resultPage: page,
      resultPageText: this.data.resultPages[page] || ''
    });
  },

  retryQuiz: function () {
    this.goQuiz();
  }
});
