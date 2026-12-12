// 全局状态：当前页面、滚动位置、聊天、三套测评与心事寄笺的临时数据。
// 屏幕尺寸（W / H / TOP）与跳转函数（go）由 game.js 在启动时写入。

module.exports = {
  screen: 'home',
  W: 375,
  H: 667,
  TOP: 30,
  DPR: 2,
  img: { home: null, lobby: null },

  // 页面整体滚动（首页与聊天室不使用，靠自身布局与内部滚动）
  scrollY: 0,
  scrollMax: 0,
  drag: null,

  // 聊天
  messages: [],
  busy: false,
  sessionId: null,
  chatDraft: '',
  chatScroll: 0,
  chatMaxScroll: 0,
  chatDrag: null,
  chatRetain: 1000,
  chatAreaTop: 0,
  chatAreaBottom: 0,
  chatLayout: null,
  activeField: null,

  // 国风 MBTI
  quiz: {
    mode: 'quick',
    bank: [],
    index: 0,
    answers: [],
    result: null,
    page: 0,
    duration: 0,
    savedAt: 0,
    startAt: 0
  },

  // 大五人格·现代版
  bf: { index: 0, answers: [], result: null, duration: 0, savedAt: 0, startAt: 0 },

  // 大五人格·国风版
  gf: {
    birth: { y: 1995, m: 8, d: 17, hour: -1 },
    index: 0,
    answers: [],
    result: null,
    duration: 0,
    savedAt: 0,
    startAt: 0
  },

  // 心事寄笺
  letter: { draft: '', tag: 0, sentTag: '' },

  go: null,
  redraw: null
};
