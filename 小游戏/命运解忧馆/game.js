// 《心灵解忧馆》v3.8.2 · 单人叙事版（小游戏 canvas 版）
// 玩家是客人；店主由云端 LLM 扮演；「国风MBTI」分 12 / 93 / 120 题三个版本，
// 「大五人格」是独立入口，分现代版（五维雷达图）与国风版（十天干日主）两种。
// 合规：只描述当下性格与情绪模式，不做命运、吉凶、未来预测，也不呈现排盘形态。
// 本文件不含任何密钥，接口地址见 config.js。

const DATA = require('./content.js');
const CFG = require('./config.js');
const PROFILES = require('./profiles.js');
const QUIZ_93 = require('./quiz-standard.js').QUIZ_93;
const QUIZ_120 = require('./quiz-deep.js').QUIZ_120;
const BF = require('./bigfive.js');
const GF = require('./guofeng.js');

const BANKS = { quick: DATA.QUIZ, standard: QUIZ_93, deep: QUIZ_120 };
const LETTER_TAGS = ['焦虑', '离合', '得失', '疑己', '家事'];

// 页面背景使用位图海报，加载后由 IMG 统一管理；信封是确认页的矢量小插图。
function drawEnvelope(x, y, w, h) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 280, h / 185);
  const env = ctx.createLinearGradient(0, 52, 0, 164);
  env.addColorStop(0, '#FDF5E6');
  env.addColorStop(1, '#EFDFC3');
  ctx.fillStyle = env;
  ctx.strokeStyle = '#C9A77A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  rr(20, 52, 240, 112, 6);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(20, 58);
  ctx.lineTo(140, 128);
  ctx.lineTo(260, 58);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(216, 185, 142, 0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 164);
  ctx.lineTo(104, 108);
  ctx.moveTo(260, 164);
  ctx.lineTo(176, 108);
  ctx.stroke();
  ctx.strokeStyle = '#B78A2E';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(256, 88, 5, 0, Math.PI * 2);
  ctx.moveTo(256, 93);
  ctx.lineTo(256, 132);
  ctx.stroke();
  ctx.fillStyle = 'rgba(201, 162, 74, 0.9)';
  ctx.beginPath();
  ctx.moveTo(248, 132);
  ctx.lineTo(264, 132);
  ctx.lineTo(260, 160);
  ctx.lineTo(252, 160);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

const sys = tt.getSystemInfoSync();
const DPR = Math.min(sys.pixelRatio || 2, 3);
const VW = 375;
const scale = sys.windowWidth / VW;
const VH = sys.windowHeight / scale;
const TOP = Math.max((sys.statusBarHeight || 44) / scale, 26) + 8;

const canvas = tt.createCanvas();
const ctx = canvas.getContext('2d');
canvas.width = Math.round(sys.windowWidth * DPR);
canvas.height = Math.round(sys.windowHeight * DPR);

const C = {
  bg: '#FBF4EA',
  ink: '#3B332C',
  sub: '#7C7168',
  line: '#E7DACB',
  card: '#FFFDFA',
  primary: '#C46A3F',
  primaryDark: '#A9552F',
  gold: '#B78A2E',
  chip: '#F3E8DA',
  me: '#F7E3D6',
  danger: '#B4574E'
};

const state = {
  screen: 'home',
  messages: [],
  busy: false,
  draft: '',
  chatDraft: '',
  activeField: null,
  quickChat: DATA.QUICK_CHAT.slice(),
  playerId: '',
  sessionId: null,
  chatScroll: 0,
  chatMaxScroll: 0,
  chatDrag: null,
  chatRetain: 1000,
  chatAreaTop: 0,
  chatAreaBottom: 0,
  quiz: {
    index: 0,
    answers: [],
    result: null,
    error: '',
    loading: false,
    bank: DATA.QUIZ,
    mode: 'quick',
    page: 0,
    duration: 0,
    savedAt: 0
  },
  bf: { index: 0, answers: [], result: null, duration: 0, savedAt: 0 },
  gf: {
    y: 1995,
    m: 8,
    d: 17,
    hour: -1,
    index: 0,
    answers: [],
    result: null,
    duration: 0,
    savedAt: 0,
    startedAt: 0
  },
  letter: { draft: '', tag: 0, sentTag: '' },
  pageCount: 1
};

// 背景图：首页店面海报（整张）+ 其余页面共用的堂内背景
const IMG = { home: null, lobby: null };
function loadBgImage(key, src) {
  const img = tt.createImage();
  img.onload = function () {
    IMG[key] = img;
    draw();
  };
  img.onerror = function () {
    console.warn('[解忧馆] 背景图加载失败：' + src);
  };
  img.src = src;
}
loadBgImage('home', 'assets/images/home-poster.jpg');
loadBgImage('lobby', 'assets/images/lobby-bg.jpg');

function getPlayerId() {
  if (state.playerId) return state.playerId;
  let id = '';
  try {
    id = tt.getStorageSync('destiny_player_id');
  } catch (e) {
    id = '';
  }
  if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(String(id))) {
    id = 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
    try {
      tt.setStorageSync('destiny_player_id', id);
    } catch (e) {
      // 存储不可用时只在本局有效
    }
  }
  state.playerId = id;
  return id;
}

// ---------- 基础绘制 ----------
let hits = [];
let lastTapAt = 0;

function clearHits() {
  hits = [];
}
function addHit(x, y, w, h, fn) {
  hits.push({ x: x, y: y, w: w, h: h, fn: fn });
}
function rr(x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
// 五角星路径：人格问卷「同意程度」的刻度，替代原来的圆点
function starPath(cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}
// 纸条质感：上下微渐变的暖白，代替纯色
function paperStrip(x, y, w, h, r) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#FFFDFA');
  g.addColorStop(1, '#FBF3E7');
  ctx.fillStyle = g;
  rr(x, y, w, h, r);
  ctx.fill();
}

function text(str, x, y, opt) {
  const o = opt || {};
  ctx.font = (o.weight || 'normal') + ' ' + (o.size || 14) + 'px sans-serif';
  ctx.fillStyle = o.color || C.ink;
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = o.baseline || 'alphabetic';
  ctx.fillText(str, x, y);
}
function wrap(str, maxW, size, weight) {
  ctx.font = (weight || 'normal') + ' ' + size + 'px sans-serif';
  const lines = [];
  let line = '';
  for (let i = 0; i < String(str).length; i++) {
    const ch = String(str)[i];
    const t = line + ch;
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line);
      line = ch;
    } else {
      line = t;
    }
  }
  if (line) lines.push(line);
  return lines;
}
function pillWidth(label, size, weight) {
  ctx.font = (weight || 'normal') + ' ' + (size || 11.5) + 'px sans-serif';
  return ctx.measureText(label).width + 20;
}
function pill(label, x, y, opt) {
  const o = opt || {};
  const h = o.h || 24;
  const w = pillWidth(label, o.size, o.weight);
  ctx.fillStyle = o.bg || C.chip;
  rr(x, y, w, h, h / 2);
  ctx.fill();
  ctx.font = (o.weight || 'normal') + ' ' + (o.size || 11.5) + 'px sans-serif';
  ctx.fillStyle = o.color || C.sub;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  return w;
}
function button(label, x, y, w, h, opt) {
  const o = opt || {};
  const primary = !!o.primary;
  const disabled = !!o.disabled;
  ctx.fillStyle = disabled ? '#E6DCD0' : primary ? C.primary : C.card;
  rr(x, y, w, h, o.radius || 16);
  ctx.fill();
  if (!primary && !disabled) {
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    rr(x + 0.5, y + 0.5, w - 1, h - 1, o.radius || 16);
    ctx.stroke();
  }
  ctx.font = 'bold ' + (o.size || 15) + 'px sans-serif';
  ctx.fillStyle = disabled ? '#A99C8D' : primary ? '#FFFFFF' : C.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  if (!disabled && o.onTap) addHit(x, y, w, h, o.onTap);
}
// 右上角宫灯的随机扰动：摆动相位固定，阵风与烛火跳变按随机间隔触发
const lanternMotion = {
  swayPhase: Math.random() * 6.283,
  gustPhase: Math.random() * 6.283,
  gustAt: 0,
  gustStart: -9999,
  gustAmp: 0,
  flickAt: 0,
  flick: 1
};

// 古风宫灯：挂绳为轴轻摆，光晕与灯身随烛火明暗，位置与小程序 15vw 宽对齐
function drawLantern(now) {
  const w = VW * 0.15;
  const k = w / 200;
  // 与小程保持一致：右边距 0.1vw（几乎贴边）、顶部 0.8vw、宽 15vw
  const cx = VW - VW * 0.001 - w / 2;
  const top = VW * 0.008;
  const t = now / 1000;

  if (now > lanternMotion.gustAt) {
    lanternMotion.gustAmp = 1.6 + Math.random() * 2.2;
    lanternMotion.gustStart = now;
    lanternMotion.gustAt = now + 2600 + Math.random() * 5200;
  }
  const gd = (now - lanternMotion.gustStart) / 1000;
  const gust = lanternMotion.gustAmp * Math.exp(-gd * 1.5) * Math.sin(gd * 2.4);

  if (now > lanternMotion.flickAt) {
    lanternMotion.flick = 0.62 + Math.random() * 0.4;
    lanternMotion.flickAt = now + 220 + Math.random() * 900;
  }
  const flick = 0.6 * lanternMotion.flick +
    0.4 * (0.72 + 0.16 * Math.sin(t * 6.1) + 0.08 * Math.sin(t * 13.7));

  const angle = (Math.sin(t * 1.05 + lanternMotion.swayPhase) * 1.5 +
    Math.sin(t * 0.43 + lanternMotion.gustPhase) * 0.8 + gust) * Math.PI / 180;

  const X = function (v) { return (v - 100) * k; };
  const Y = function (v) { return v * k; };

  ctx.save();
  ctx.translate(cx, top);
  ctx.rotate(angle);

  // 灯光外溢的暖色光晕，随明暗一起呼吸
  const glowR = 120 * k;
  const gg = ctx.createRadialGradient(0, Y(145), 0, 0, Y(145), glowR);
  gg.addColorStop(0, 'rgba(255, 228, 176, ' + (0.40 * flick).toFixed(3) + ')');
  gg.addColorStop(0.55, 'rgba(255, 190, 112, ' + (0.15 * flick).toFixed(3) + ')');
  gg.addColorStop(1, 'rgba(255, 180, 100, 0)');
  ctx.fillStyle = gg;
  ctx.beginPath();
  ctx.arc(0, Y(145), glowR, 0, Math.PI * 2);
  ctx.fill();

  // 挂绳与吊环
  ctx.strokeStyle = '#8A6033';
  ctx.lineWidth = 3 * k;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, Y(2));
  ctx.lineTo(0, Y(18));
  ctx.stroke();
  ctx.strokeStyle = '#B08544';
  ctx.lineWidth = 2.6 * k;
  ctx.beginPath();
  ctx.arc(0, Y(24), 6 * k, 0, Math.PI * 2);
  ctx.stroke();

  // 上盖
  const capG = ctx.createLinearGradient(0, Y(36), 0, Y(54));
  capG.addColorStop(0, '#E7C079');
  capG.addColorStop(1, '#9A6C2A');
  ctx.fillStyle = capG;
  ctx.strokeStyle = '#8A6033';
  ctx.lineWidth = 1.6 * k;
  ctx.beginPath();
  ctx.moveTo(X(60), Y(36));
  ctx.lineTo(X(140), Y(36));
  ctx.lineTo(X(132), Y(54));
  ctx.lineTo(X(68), Y(54));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#B8873A';
  rr(X(68), Y(52), 64 * k, 9 * k, 3 * k);
  ctx.fill();

  // 灯身
  const bodyG = ctx.createLinearGradient(X(44), Y(61), X(156), Y(219));
  bodyG.addColorStop(0, '#F2794C');
  bodyG.addColorStop(0.42, '#D94A31');
  bodyG.addColorStop(1, '#9E2A20');
  ctx.beginPath();
  ctx.moveTo(X(68), Y(61));
  ctx.bezierCurveTo(X(48), Y(88), X(44), Y(140), X(55), Y(184));
  ctx.bezierCurveTo(X(61), Y(208), X(76), Y(219), X(100), Y(219));
  ctx.bezierCurveTo(X(124), Y(219), X(139), Y(208), X(145), Y(184));
  ctx.bezierCurveTo(X(156), Y(140), X(152), Y(88), X(132), Y(61));
  ctx.closePath();
  ctx.fillStyle = bodyG;
  ctx.fill();
  ctx.strokeStyle = '#8B2A20';
  ctx.lineWidth = 2 * k;
  ctx.stroke();

  // 灯身透光：中心亮度跟随烛火
  ctx.save();
  ctx.translate(0, Y(140));
  ctx.scale(1, 44 / 30);
  const innerG = ctx.createRadialGradient(0, 0, 0, 0, 0, 30 * k);
  innerG.addColorStop(0, 'rgba(255, 233, 191, ' + (0.72 * flick).toFixed(3) + ')');
  innerG.addColorStop(0.6, 'rgba(255, 208, 138, ' + (0.34 * flick).toFixed(3) + ')');
  innerG.addColorStop(1, 'rgba(255, 192, 116, 0)');
  ctx.fillStyle = innerG;
  ctx.beginPath();
  ctx.arc(0, 0, 30 * k, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 竹骨
  ctx.strokeStyle = 'rgba(246, 201, 137, 0.5)';
  ctx.lineWidth = 1.5 * k;
  ctx.beginPath();
  ctx.moveTo(0, Y(61));
  ctx.lineTo(0, Y(219));
  const rib = [[85, 63, 70, 100, 68, 176, 84, 215],
    [115, 63, 130, 100, 132, 176, 116, 215],
    [73, 69, 56, 104, 54, 176, 72, 212],
    [127, 69, 144, 104, 146, 176, 128, 212]];
  rib.forEach(function (r) {
    ctx.moveTo(X(r[0]), Y(r[1]));
    ctx.bezierCurveTo(X(r[2]), Y(r[3]), X(r[4]), Y(r[5]), X(r[6]), Y(r[7]));
  });
  ctx.stroke();

  // 上下箍线
  ctx.strokeStyle = 'rgba(248, 220, 164, 0.45)';
  ctx.lineWidth = 1.3 * k;
  ctx.beginPath();
  ctx.moveTo(X(56), Y(104));
  ctx.bezierCurveTo(X(86), Y(114), X(114), Y(114), X(144), Y(104));
  ctx.moveTo(X(52), Y(168));
  ctx.bezierCurveTo(X(86), Y(180), X(114), Y(180), X(148), Y(168));
  ctx.stroke();

  // 下盖
  ctx.fillStyle = '#B8873A';
  rr(X(68), Y(217), 64 * k, 10 * k, 3 * k);
  ctx.fill();
  ctx.fillStyle = capG;
  ctx.strokeStyle = '#8A6033';
  ctx.lineWidth = 1.6 * k;
  ctx.beginPath();
  ctx.moveTo(X(62), Y(227));
  ctx.lineTo(X(138), Y(227));
  ctx.lineTo(X(128), Y(242));
  ctx.lineTo(X(72), Y(242));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 流苏
  ctx.strokeStyle = '#C9A24A';
  ctx.lineWidth = 2.2 * k;
  ctx.beginPath();
  ctx.moveTo(0, Y(242));
  ctx.lineTo(0, Y(256));
  ctx.stroke();
  ctx.fillStyle = 'rgba(191, 58, 43, 0.95)';
  ctx.beginPath();
  ctx.moveTo(X(90), Y(256));
  ctx.lineTo(X(110), Y(256));
  ctx.lineTo(X(115), Y(318));
  ctx.quadraticCurveTo(0, Y(330), X(85), Y(318));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(233, 169, 78, 0.7)';
  ctx.lineWidth = 1.3 * k;
  ctx.beginPath();
  ctx.moveTo(X(94), Y(258));
  ctx.lineTo(X(94), Y(318));
  ctx.moveTo(0, Y(258));
  ctx.lineTo(0, Y(324));
  ctx.moveTo(X(106), Y(258));
  ctx.lineTo(X(106), Y(318));
  ctx.stroke();

  ctx.restore();
}

// 除首页外的统一背景：堂内背景图按宽度铺满、顶部对齐，底部纸色兜底
function background() {
  ctx.fillStyle = '#F9ECE4';
  ctx.fillRect(0, 0, VW, VH);

  if (IMG.lobby) {
    const bh = (VW * IMG.lobby.height) / IMG.lobby.width;
    ctx.drawImage(IMG.lobby, 0, 0, VW, bh);
    drawLantern(Date.now());
    return;
  }

  // 图片未就绪时的纸色兜底，避免首帧空白
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, '#FCF7EE');
  g.addColorStop(1, '#F0E2D3');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = 'rgba(120, 90, 60, 0.018)';
  for (let i = 0; i < 34; i++) {
    const y = ((i * 53) % Math.round(VH)) + 0.5;
    ctx.fillRect(0, y, VW, 1);
  }
  drawLantern(Date.now());
}
function avatar(cx, cy, r, color, label) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold ' + Math.round(r * 0.8) + 'px sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}
function motif(cx, cy, r, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha == null ? 1 : alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.1);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx - r * 0.32, cy + r * 0.12, r * 0.32, Math.PI * 0.5, Math.PI * 1.52);
  ctx.arc(cx, cy - r * 0.04, r * 0.4, Math.PI * 1.05, Math.PI * 1.95);
  ctx.arc(cx + r * 0.36, cy + r * 0.1, r * 0.28, Math.PI * 1.4, Math.PI * 0.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.72, cy + r * 0.5);
  ctx.lineTo(cx + r * 0.72, cy + r * 0.5);
  ctx.stroke();
  ctx.restore();
}

// ---------- 网络 ----------
function apiPost(path, data, cb) {
  tt.request({
    url: CFG.API_BASE + path,
    method: 'POST',
    header: { 'content-type': 'application/json' },
    data: data,
    timeout: CFG.TIMEOUT,
    success: function (res) {
      const d = res && res.data ? res.data : {};
      if (d && d.ok) cb(null, d);
      else {
        // 服务端细节只写 console，界面上不暴露技术报错
        console.warn('[解忧馆] 接口返回异常：' + ((d && d.error) || 'unknown'));
        cb(new Error('店里有点忙，稍后再试一次？'), d);
      }
    },
    fail: function () {
      // 截图里的 ECONNREFUSED 原始报错不再透出给玩家
      cb(new Error('灯芯晃了一下，信号没接上。先陪你坐一会儿。'));
    }
  });
}

// ---------- 键盘 ----------
function currentChatDraft() {
  return state.activeField === 'chat' ? state.draft : state.chatDraft;
}

function openKeyboard(field) {
  if (field !== 'chat' && field !== 'letter') return;
  const isChat = field === 'chat';
  const initial = isChat ? state.chatDraft : state.letter.draft;
  if (!tt.showKeyboard) return;
  try {
    tt.showKeyboard({
      defaultValue: initial,
      maxLength: isChat ? 60 : 300,
      multiple: false,
      confirmHold: false,
      confirmType: isChat ? 'send' : 'done',
      success: function () {
        state.activeField = field;
        if (isChat) state.draft = initial;
        draw();
      },
      fail: function () {
        // 键盘不可用时，仍可用快捷话术
      }
    });
  } catch (e) {
    // 忽略键盘异常
  }
}

function commitKeyboard(value, autoSend) {
  if (state.activeField === 'letter') {
    // 输入过程中已经实时同步；键盘完成事件若未带值，保留现有内容
    const typed = String(value == null ? '' : value);
    if (typed) state.letter.draft = typed.slice(0, 300);
    state.activeField = null;
    try {
      if (tt.hideKeyboard) tt.hideKeyboard();
    } catch (e) {
      // 忽略
    }
    draw();
    return;
  }
  if (state.activeField !== 'chat') return;
  const textValue = String(value == null ? state.draft : value).trim().slice(0, 60);
  state.activeField = null;
  state.chatDraft = textValue;
  try {
    if (tt.hideKeyboard) tt.hideKeyboard();
  } catch (e) {
    // 忽略键盘关闭异常
  }
  state.draft = '';
  if (autoSend && textValue) {
    sendChat(textValue);
    return;
  }
  draw();
}

if (tt.onKeyboardInput) {
  tt.onKeyboardInput(function (e) {
    if (state.activeField === 'letter') {
      state.letter.draft = String(e.value || '').slice(0, 300);
      draw();
      return;
    }
    // 输入时同步到底部输入条，发送按钮拿到的就是最新内容
    state.draft = e.value || '';
    state.chatDraft = state.draft;
    draw();
  });
}
if (tt.onKeyboardConfirm) {
  tt.onKeyboardConfirm(function (e) {
    // 键盘上的“发送/完成”直接发出，不再要求再点一次发送按钮
    commitKeyboard(e.value, true);
  });
}
if (tt.onKeyboardComplete) {
  tt.onKeyboardComplete(function (e) {
    if (state.activeField) commitKeyboard(e.value, false);
  });
}

// ---------- 页面：店门 ----------
// 门洞灯的随机风：基础摆动 + 慢漂移 + 阵风，幅度比右上角宫灯更大
const doorMotion = {
  swayPhase: Math.random() * 6.283,
  driftPhase: Math.random() * 6.283,
  gustAt: 0,
  gustStart: -9999,
  gustAmp: 0,
  prevAngle: null,
  prevAt: 0,
  // 亮度随风变化：摆得越快灯芯越暗，风停回正时最亮
  flick: 1
};

function doorLanternAngle(now) {
  if (now > doorMotion.gustAt) {
    doorMotion.gustAmp = 2.6 + Math.random() * 2.4;
    doorMotion.gustStart = now;
    doorMotion.gustAt = now + 2400 + Math.random() * 5200;
  }
  const gd = (now - doorMotion.gustStart) / 1000;
  const gust = doorMotion.gustAmp * Math.exp(-gd * 1.4) * Math.sin(gd * 2.6);
  const t = now / 1000;
  const deg =
    Math.sin(t * 0.92 + doorMotion.swayPhase) * 2.8 +
    Math.sin(t * 0.37 + doorMotion.driftPhase) * 1.2 +
    gust;
  const rad = (deg * Math.PI) / 180;

  // 明暗跟着风走：倾斜越大、摆得越快，灯芯越暗
  const dt = (now - doorMotion.prevAt) / 1000;
  if (doorMotion.prevAngle != null && dt > 0 && dt < 0.5) {
    const speed = Math.abs(rad - doorMotion.prevAngle) / dt;
    const swing = Math.abs(deg) * 0.03 + speed * 1.6;
    doorMotion.flick = Math.max(0.8, Math.min(1.08, 1.08 - swing));
  }
  doorMotion.prevAngle = rad;
  doorMotion.prevAt = now;
  return rad;
}

// 门洞里的灯：海报位图里的灯笼已修掉，这里按同一位置用矢量重画（100×190 坐标）
function drawDoorLantern(x, y, w, h) {
  ctx.save();
  // 以挂绳顶端为轴摆动
  ctx.translate(x + w / 2, y);
  ctx.rotate(doorLanternAngle(Date.now()));
  ctx.translate(-w / 2, 0);
  ctx.scale(w / 100, h / 190);
  const flick = doorMotion.flick;

  // 环境暖光，让灯和墙面接上；亮度跟着风走
  ctx.save();
  ctx.translate(50, 112);
  ctx.scale(1, 74 / 50);
  const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 50);
  halo.addColorStop(0, 'rgba(255, 227, 168, ' + (0.45 * flick).toFixed(3) + ')');
  halo.addColorStop(0.55, 'rgba(255, 206, 134, ' + (0.18 * flick).toFixed(3) + ')');
  halo.addColorStop(1, 'rgba(255, 192, 116, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 50, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 挂绳与上盖
  ctx.strokeStyle = '#A9733F';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(50, 0);
  ctx.lineTo(50, 50);
  ctx.stroke();
  ctx.fillStyle = '#C08A48';
  ctx.beginPath();
  ctx.moveTo(32, 52);
  ctx.lineTo(68, 52);
  ctx.lineTo(64, 62);
  ctx.lineTo(36, 62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#B87A38';
  rr(36, 60, 28, 5, 2);
  ctx.fill();

  // 灯身
  const paper = ctx.createLinearGradient(30, 65, 70, 159);
  paper.addColorStop(0, '#FFF2CC');
  paper.addColorStop(0.45, '#F8D291');
  paper.addColorStop(1, '#E8AE62');
  ctx.fillStyle = paper;
  ctx.strokeStyle = '#D89B52';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(36, 65);
  ctx.bezierCurveTo(22, 80, 20, 112, 27, 138);
  ctx.bezierCurveTo(31, 152, 39, 159, 50, 159);
  ctx.bezierCurveTo(61, 159, 69, 152, 73, 138);
  ctx.bezierCurveTo(80, 112, 78, 80, 64, 65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 灯芯透光：亮度随摆动速度变化
  ctx.save();
  ctx.translate(50, 112);
  ctx.scale(18 / 30, 1);
  const core = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
  core.addColorStop(0, 'rgba(255, 253, 242, ' + Math.min(1, 0.95 * flick).toFixed(3) + ')');
  core.addColorStop(0.6, 'rgba(255, 231, 180, ' + (0.6 * flick).toFixed(3) + ')');
  core.addColorStop(1, 'rgba(255, 215, 154, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 灯身整体明暗：风大时用半透明暖色压一层，回正时补亮
  ctx.save();
  ctx.globalAlpha = Math.min(0.3, Math.abs(flick - 1) * 1.8);
  ctx.fillStyle = flick >= 1 ? '#FFF8E4' : '#B98A52';
  ctx.beginPath();
  ctx.moveTo(36, 65);
  ctx.bezierCurveTo(22, 80, 20, 112, 27, 138);
  ctx.bezierCurveTo(31, 152, 39, 159, 50, 159);
  ctx.bezierCurveTo(61, 159, 69, 152, 73, 138);
  ctx.bezierCurveTo(80, 112, 78, 80, 64, 65);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 竹骨
  ctx.strokeStyle = 'rgba(217, 160, 92, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(50, 65);
  ctx.lineTo(50, 159);
  ctx.moveTo(40, 67);
  ctx.bezierCurveTo(31, 90, 30, 134, 39, 157);
  ctx.moveTo(60, 67);
  ctx.bezierCurveTo(69, 90, 70, 134, 61, 157);
  ctx.stroke();

  // 下盖与流苏
  ctx.fillStyle = '#B87A38';
  rr(36, 157, 28, 6, 2);
  ctx.fill();
  ctx.fillStyle = '#C08A48';
  ctx.beginPath();
  ctx.moveTo(32, 163);
  ctx.lineTo(68, 163);
  ctx.lineTo(64, 171);
  ctx.lineTo(36, 171);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#B87A38';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(50, 171);
  ctx.lineTo(50, 178);
  ctx.stroke();
  ctx.fillStyle = 'rgba(192, 102, 47, 0.9)';
  ctx.beginPath();
  ctx.moveTo(46, 178);
  ctx.lineTo(54, 178);
  ctx.lineTo(56, 188);
  ctx.quadraticCurveTo(50, 192, 44, 188);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawHome() {
  clearHits();
  // 店门海报：整张按宽度铺满、顶部对齐，图内已含店面与前景，灯笼由矢量补画
  ctx.fillStyle = '#F8EFE1';
  ctx.fillRect(0, 0, VW, VH);

  let posterH = VH;
  if (IMG.home) {
    posterH = (VW * IMG.home.height) / IMG.home.width;
    ctx.drawImage(IMG.home, 0, 0, VW, posterH);
    // 对应海报原图 880×1947：门洞内壁 339–504，灯宽 58，居中挂在中线 421.5
    drawDoorLantern((VW * 392.5) / 880, (posterH * 882) / 1947, (VW * 58) / 880, (posterH * 110) / 1947);
  }

  // 标题落在海报上方留白处，与小程序首页一致
  const titleY = Math.round(VW * 0.47);
  text('心灵解忧馆', VW / 2, titleY, {
    size: 30,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });
  text('一家可以说话的店', VW / 2, titleY + 26, {
    size: 12.5,
    color: C.sub,
    align: 'center'
  });

  // 店门热区：点海报中的店面即进店，与底部按钮同一去向
  addHit(24, posterH * 0.24, VW - 48, posterH * 0.44, function () {
    state.screen = 'lobby';
    draw();
  });

  button('推门进店', 24, VH - 118, VW - 48, 56, {
    primary: true,
    radius: 28,
    size: 16,
    onTap: function () {
      state.screen = 'lobby';
      draw();
    }
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9.5);
  // 免责声明下移并加大行距，与「推门进店」按钮拉开距离（原先首行基线距按钮仅 10px，视觉上贴在一起）
  dis.forEach(function (l, i) {
    text(l, VW / 2, VH - 44 + i * 13, {
      size: 9.5,
      color: C.sub,
      align: 'center'
    });
  });
}

// ---------- 页面：堂内 ----------
function drawLobby() {
  clearHits();
  background();

  avatar(52, TOP + 46, 24, C.primaryDark, '店');
  text('店主 · 守灯人', 84, TOP + 40, { size: 15.5, color: C.ink, weight: 'bold' });
  text('正在等你开口', 84, TOP + 58, { size: 11, color: C.sub });

  const bubbleY = TOP + 88;
  const lines = wrap(DATA.LOBBY_GREETING, VW - 48 - 36, 13.5);
  const bubbleH = lines.length * 22 + 30;
  ctx.fillStyle = C.card;
  rr(24, bubbleY, VW - 48, bubbleH, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(183, 138, 46, 0.16)';
  ctx.lineWidth = 1;
  rr(24.5, bubbleY + 0.5, VW - 49, bubbleH - 1, 18);
  ctx.stroke();
  let ty = bubbleY + 28;
  lines.forEach(function (l) {
    text(l, 42, ty, { size: 13.5, color: C.ink });
    ty += 22;
  });

  const entryY = bubbleY + bubbleH + 22;
  const compact = VH < 760;
  const entryH = compact ? 76 : 88;
  const step = entryH + 8;
  drawEntry(
    '聊聊天',
    '说说今天，店主听着',
    'chat',
    entryY,
    function () {
      state.screen = 'chat';
      state.chatScroll = 0;
      state.chatDrag = null;
      if (!state.messages.length) {
        state.messages.push({ role: 'assistant', content: DATA.LOBBY_GREETING });
      }
      draw();
      loadChatHistory();
    }
  );
  drawEntry('国风MBTI', '12 / 93 / 120 题，选一个深度', 'ziwei', entryY + step, function () {
    state.screen = 'modes';
    draw();
  }, entryH);
  drawEntry('大五人格', bigFiveEntryDesc(), 'five', entryY + step * 2, function () {
    state.screen = 'bfHub';
    draw();
  }, entryH);
  drawEntry('心事寄笺', '把难开口的事写下来，投入信箱', 'letter', entryY + step * 3, function () {
    state.letter = { draft: '', tag: 0, sentTag: '' };
    state.screen = 'letter';
    draw();
  }, entryH);

  // 提示文案与上方卡片拉开距离，避免文字顶部紧贴卡片下沿（原先 +2 视觉间距不足）
  text('想聊就聊，想写就写，不想说也能坐一会儿', VW / 2, entryY + step * 4 + 12, {
    size: 10.5,
    color: C.sub,
    align: 'center'
  });

  button('回店门', 24, VH - 64, VW - 48, 42, {
    size: 13,
    onTap: function () {
      state.screen = 'home';
      draw();
    }
  });
}

function drawEntry(title, desc, kind, y, onTap, h) {
  const eh = h || 88;
  // 卡片轻投影，和卡片圆角层次更柔和
  ctx.save();
  ctx.shadowColor = 'rgba(150, 108, 74, 0.10)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = C.card;
  rr(24, y, VW - 48, eh, 18);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  rr(24.5, y + 0.5, VW - 49, eh - 1, 18);
  ctx.stroke();

  // 左侧方形图标：与小程序一致，底色 + 白色单字
  const cy = y + eh / 2;
  const iconColors = {
    chat: C.primary,
    ziwei: C.gold,
    five: '#7E9C8A',
    letter: '#8A6F8E'
  };
  const iconChars = { chat: '聊', ziwei: '测', five: '五', letter: '笺' };
  ctx.save();
  ctx.fillStyle = iconColors[kind] || C.primary;
  rr(40, cy - 16, 32, 32, 10);
  ctx.fill();
  ctx.restore();
  text(iconChars[kind] || '聊', 56, cy + 5, {
    size: 14,
    color: '#FFFFFF',
    weight: 'bold',
    align: 'center'
  });

  text(title, 84, y + eh * 0.41, { size: 17, color: C.ink, weight: 'bold' });
  text(desc, 84, y + eh * 0.68, { size: 11.5, color: C.sub });
  text('›', VW - 42, y + eh * 0.57, { size: 22, color: C.sub, align: 'center' });

  addHit(24, y, VW - 48, eh, onTap);
}

// ---------- 页面：聊天 ----------
function bubbleLines(content, isMe) {
  return wrap(content, VW * 0.68, 13.5);
}

function trimLocalMessages() {
  if (state.messages.length > state.chatRetain) {
    state.messages = state.messages.slice(-state.chatRetain);
  }
}

function loadChatHistory() {
  const playerId = getPlayerId();
  apiPost('/api/chat/history', { playerId: playerId }, function (err, d) {
    if (err || !d || !d.ok || !d.messages || !d.messages.length) return;
    if (state.screen !== 'chat') return;
    state.sessionId = d.sessionId || null;
    if (d.retain) state.chatRetain = d.retain;
    state.messages = d.messages.map(function (m) {
      return { role: m.role, content: m.content };
    });
    trimLocalMessages();
    state.chatScroll = 0;
    draw();
  });
}

function drawChat() {
  clearHits();
  background();
  

  text('‹', 18, TOP + 24, { size: 26, color: C.ink });
  addHit(10, TOP + 2, 40, 40, function () {
    state.screen = 'lobby';
    draw();
  });
  text('与店主聊天', VW / 2, TOP + 18, {
    size: 15,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });

  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(20, TOP + 42);
  ctx.lineTo(VW - 20, TOP + 42);
  ctx.stroke();

  const retainText =
    '已保留 ' + state.messages.length + ' 条 · 最多 ' + state.chatRetain + ' 条 · 上滑回看';
  text(retainText, VW / 2, TOP + 33, {
    size: 9,
    color: '#A2937F',
    align: 'center'
  });

  const areaTop = TOP + 54;
  const areaBottom = VH - 150;
  state.chatAreaTop = areaTop;
  state.chatAreaBottom = areaBottom;

  // 先算总高度，再按 chatScroll 从底部往上排
  // 1000 条上限下，布局只在消息变化时重算，避免宫灯动画每帧重复测量文本
  const lastMsg = state.messages[state.messages.length - 1];
  const layoutKey = state.messages.length + '|' + (lastMsg ? lastMsg.content.length : 0);
  if (!state.chatLayout || state.chatLayout.key !== layoutKey) {
    const items = state.messages.map(function (msg) {
      const isMe = msg.role === 'user';
      const isSys = msg.role === 'system';
      const lines = bubbleLines(msg.content, isMe);
      const h = lines.length * 20 + (isSys ? 16 : 22);
      return { msg: msg, lines: lines, h: h, isMe: isMe, isSys: isSys };
    });
    let totalH = 0;
    items.forEach(function (item, i) {
      totalH += item.h + (i ? 10 : 0);
    });
    state.chatLayout = { key: layoutKey, items: items, totalH: totalH };
  }
  const items = state.chatLayout.items;
  const totalH = state.chatLayout.totalH;
  state.chatMaxScroll = Math.max(0, totalH - (areaBottom - areaTop));
  state.chatScroll = Math.min(Math.max(state.chatScroll, 0), state.chatMaxScroll);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, areaTop, VW, areaBottom - areaTop);
  ctx.clip();

  let cursor = areaBottom + state.chatScroll;
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    const y = cursor - item.h;
    if (y < areaBottom && cursor > areaTop) {
      if (item.isSys) {
        text(item.lines[0] || '', VW / 2, y + 14, {
          size: 11,
          color: C.sub,
          align: 'center'
        });
      } else {
        const w = Math.max.apply(null, item.lines.map(function (l) {
          ctx.font = 'normal 13.5px sans-serif';
          return ctx.measureText(l).width;
        })) + 26;
        const x = item.isMe ? VW - 20 - w : 20;
        ctx.fillStyle = item.isMe ? C.me : C.card;
        rr(x, y, w, item.h, 14);
        ctx.fill();
        if (!item.isMe) {
          ctx.strokeStyle = C.line;
          ctx.lineWidth = 1;
          rr(x + 0.5, y + 0.5, w - 1, item.h - 1, 14);
          ctx.stroke();
        }
        let ly = y + 18;
        item.lines.forEach(function (l) {
          text(l, x + 13, ly, { size: 13.5, color: C.ink });
          ly += 20;
        });
      }
    }
    cursor -= item.h + 10;
  }

  if (state.busy && state.chatScroll === 0) {
    const dots = ['·', '··', '···'][Math.floor(Date.now() / 400) % 3];
    ctx.fillStyle = C.card;
    rr(20, areaBottom - 34, 92, 32, 14);
    ctx.fill();
    text('店主在想 ' + dots, 33, areaBottom - 13, { size: 11.5, color: C.sub });
  }
  ctx.restore();

  if (state.chatScroll > 0) {
    const bw = 64;
    const bh = 24;
    const bx = VW - 20 - bw;
    const by = areaBottom - 30;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    rr(bx, by, bw, bh, 12);
    ctx.fill();
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    rr(bx + 0.5, by + 0.5, bw - 1, bh - 1, 12);
    ctx.stroke();
    text('↓ 最新', bx + bw / 2, by + 16, { size: 10.5, color: C.sub, align: 'center' });
    addHit(bx, by, bw, bh, function () {
      state.chatScroll = 0;
      draw();
    });
  }

  // 快捷话术
  const quickY = VH - 138;
  let qx = 20;
  state.quickChat.forEach(function (q) {
    const w = pillWidth(q, 10.5);
    if (qx + w > VW - 20) return;
    pill(q, qx, quickY, { size: 10.5, h: 26, bg: C.chip, color: C.sub });
    addHit(qx, quickY, w, 26, function () {
      sendChat(q);
    });
    qx += w + 8;
  });

  // 输入条
  const barY = VH - 96;
  const barH = 46;
  ctx.fillStyle = C.card;
  rr(20, barY, VW - 96, barH, 14);
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  rr(20.5, barY + 0.5, VW - 97, barH - 1, 14);
  ctx.stroke();

  const draft = currentChatDraft();
  const showDraft = draft || '和店主说点什么…';
  text(showDraft.slice(0, 18), 34, barY + 28, {
    size: 13,
    color: draft ? C.ink : '#A99C8D'
  });
  addHit(20, barY, VW - 96, barH, function () {
    openKeyboard('chat');
  });

  button('发送', VW - 68, barY, 48, barH, {
    primary: true,
    radius: 14,
    size: 13,
    disabled: state.busy,
    onTap: function () {
      const textValue = currentChatDraft().trim();
      if (!textValue) {
        openKeyboard('chat');
        return;
      }
      sendChat(textValue);
    }
  });

  text(DATA.DISCLAIMER.slice(0, 22) + '…', VW / 2, VH - 26, {
    size: 9,
    color: '#A2937F',
    align: 'center'
  });
}

// 断网时的本地兜底：只做情绪陪伴，不复述用户原话，也不涉及任何预测
function offlineReply() {
  return (
    '灯芯晃了一下，信号没接上。不过你说的，我都听见了。先不用急着解决它，给自己倒杯温水，把肩膀松一松。等灯稳了，我们再慢慢说。'
  );
}

function sendChat(textValue) {
  const content = String(textValue || '').trim().slice(0, 120);
  if (!content || state.busy) return;
  state.activeField = null;
  try {
    if (tt.hideKeyboard) tt.hideKeyboard();
  } catch (e) {
    // 忽略
  }
  state.draft = '';
  state.chatDraft = '';
  state.messages.push({ role: 'user', content: content });
  trimLocalMessages();
  state.chatScroll = 0;
  state.chatDrag = null;
  state.busy = true;
  draw();

  const history = state.messages
    .filter(function (m) {
      return m.role === 'user' || m.role === 'assistant';
    })
    .slice(-8);

  apiPost(
    '/api/chat',
    {
      playerId: getPlayerId(),
      sessionId: state.sessionId,
      message: content,
      // 数据库不可用时，服务端仍可用这份最近上下文
      messages: history,
      // 最近一次测试结果：让店主按这个人的性格调整语气
      personality: latestPersonality(),
      // 最近投进信箱的心事，让店主能自然接起信里的话
      letters: recentLetters()
    },
    function (err, d) {
      state.busy = false;
      if (err || !d || !d.ok || !d.reply) {
        // 不让原始网络错误出现在聊天里，用店主口吻兜底
        state.messages.push({ role: 'assistant', content: offlineReply() });
      } else {
        if (d.sessionId) state.sessionId = d.sessionId;
        state.messages.push({ role: 'assistant', content: d.reply });
      }
      trimLocalMessages();
      state.chatScroll = 0;
      draw();
    }
  );
}

// ---------- 本地存储与结果 ----------
function formatDuration(seconds) {
  const total = Math.max(1, Math.round(seconds));
  if (total < 60) return total + ' 秒';
  const m = Math.floor(total / 60);
  const s = total % 60;
  return s ? m + ' 分 ' + s + ' 秒' : m + ' 分钟';
}

function formatSavedAt(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const pad = function (n) {
    return n < 10 ? '0' + n : String(n);
  };
  return pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

function readSaved(mode) {
  try {
    const raw = tt.getStorageSync('destiny_result_' + mode);
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!data || !data.type || !data.sections || !data.sections.length) return null;
    return data;
  } catch (e) {
    return null;
  }
}

function readLatest() {
  try {
    const raw = tt.getStorageSync('destiny_latest_result');
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!data || !data.type || !data.sections || !data.sections.length) return null;
    return data;
  } catch (e) {
    return null;
  }
}

function saveResult(saved) {
  try {
    const raw = JSON.stringify(saved);
    tt.setStorageSync('destiny_result_' + saved.mode, raw);
    tt.setStorageSync('destiny_latest_result', raw);
  } catch (e) {
    // 存储不可用时只在本局有效
  }
}

function loadLastTime(mode) {
  try {
    const v = Number(tt.getStorageSync('destiny_last_' + mode));
    if (v > 0) return '上次用时 ' + formatDuration(v);
  } catch (e) {
    // 忽略
  }
  return '';
}

function saveLastTime(mode, seconds) {
  try {
    tt.setStorageSync('destiny_last_' + mode, seconds);
  } catch (e) {
    // 忽略
  }
}

function readBigFive() {
  try {
    const raw = tt.getStorageSync('destiny_bigfive_result');
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!data || !data.dims || data.dims.length !== 5) return null;
    return data;
  } catch (e) {
    return null;
  }
}

function readGuofeng() {
  try {
    const raw = tt.getStorageSync('destiny_guofeng_result');
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!data || !data.stemName || !data.core) return null;
    return data;
  } catch (e) {
    return null;
  }
}

function bigFiveEntryDesc() {
  const modern = readBigFive();
  const gf = readGuofeng();
  if (modern && gf) return '现代版 / 国风版 · 都测过了';
  if (modern) return '现代版测过 · 国风版待测';
  if (gf) return '国风版测过 · 现代版待测';
  return '现代版 20 题 / 国风版日主';
}

function latestPersonality() {
  const saved = readLatest();
  if (!saved) return null;
  return {
    type: saved.type,
    typeName: saved.typeName,
    alias: saved.alias,
    dimensions: (saved.dimensions || []).map(function (d) {
      return { key: d.key, left: d.left, leftPct: d.leftPct, right: d.right, rightPct: d.rightPct };
    }),
    functions: (saved.fnResults || []).slice(0, 3).map(function (f) {
      return { key: f.key, level: f.level, pct: f.pct };
    })
  };
}

// 信箱里最近 10 封心事：聊天时一并带给店主，作为接话的素材
function recentLetters() {
  const out = [];
  try {
    const raw = tt.getStorageSync('destiny_letters');
    let list = [];
    if (Array.isArray(raw)) list = raw;
    else if (typeof raw === 'string' && raw) list = JSON.parse(raw);
    list.slice(-10).forEach(function (l) {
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

function getModeMeta(mode) {
  const list = DATA.QUIZ_MODES || [];
  for (let i = 0; i < list.length; i++) {
    if (list[i].key === mode) return list[i];
  }
  return list[0] || { key: 'quick', name: '12 题 · 快速版', count: 12, hint: '' };
}

// ---------- 计分 ----------
function functionLevel(pct) {
  if (pct >= 18) return '强';
  if (pct >= 10) return '中';
  return '弱';
}

function fnSummary(list) {
  if (!list.length) return '这一次没有采集到认知功能数据，可以先把它当作一次四维参考。';
  const head = list.slice(0, 3).map(function (f) {
    return f.key + ' ' + f.level;
  }).join(' · ');
  const lines = list.slice(0, 3).map(function (f) {
    let desc = '';
    (DATA.FUNCTIONS || []).forEach(function (x) {
      if (x.key === f.key) desc = x.desc;
    });
    return f.key + '（' + f.name + '，' + f.pct + '%）：' + desc;
  });
  return '你的认知功能倾向：' + head + '\n\n' + lines.join('\n\n') +
    '\n\n这里的强弱只代表你更常使用哪种方式，不代表能力高低，也会随情境变化。';
}

function buildSections(type, mode, fnResults) {
  const profile = (PROFILES.TYPE_PROFILES || {})[type] || { core: '', reps: '', blind: '' };
  const combo = (PROFILES.TYPE_COMBO || {})[type];
  const sections = [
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

function computeProfile(answers, bank, mode) {
  const counts = [
    { left: 0, right: 0 },
    { left: 0, right: 0 },
    { left: 0, right: 0 },
    { left: 0, right: 0 }
  ];
  const fnCounts = {};
  let fnTotal = 0;
  (answers || []).forEach(function (choice, i) {
    const q = bank[i];
    if (!q) return;
    const opt = choice === 'a' ? q.a : q.b;
    const dim = DATA.DIMENSIONS[q.dim];
    if (!dim) return;
    if (opt.pole === dim.left) counts[q.dim].left += 1;
    else counts[q.dim].right += 1;
    if (opt.fn) {
      fnCounts[opt.fn] = (fnCounts[opt.fn] || 0) + 1;
      fnTotal += 1;
    }
  });

  let type = '';
  const dims = [];
  DATA.DIMENSIONS.forEach(function (d, i) {
    const c = counts[i];
    const total = c.left + c.right;
    const leftPct = total ? Math.round((c.left / total) * 100) : 50;
    const chosen = c.left >= c.right ? d.left : d.right;
    type += chosen;
    dims.push({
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

  const fnResults = (DATA.FUNCTIONS || []).map(function (f) {
    const count = fnCounts[f.key] || 0;
    const pct = fnTotal ? Math.round((count / fnTotal) * 100) : 0;
    return { key: f.key, name: f.name, pct: pct, level: functionLevel(pct) };
  }).filter(function () {
    return fnTotal > 0;
  }).sort(function (a, b) {
    return b.pct - a.pct;
  });

  const meta = DATA.TYPE_META[type] || { name: '未命名的旅人', tagline: '' };
  const combo = (PROFILES.TYPE_COMBO || {})[type];
  return {
    type: type,
    typeName: meta.name,
    alias: combo ? combo.alias : '',
    tagline: meta.tagline,
    dimensions: dims,
    fnResults: fnResults,
    sections: buildSections(type, mode, fnResults)
  };
}

// ---------- 页面：心事寄笺 ----------
function saveLetter(tag, content) {
  try {
    const raw = tt.getStorageSync('destiny_letters');
    let list = [];
    if (Array.isArray(raw)) list = raw;
    else if (typeof raw === 'string' && raw) list = JSON.parse(raw);
    list.push({ tag: tag, content: content, at: Date.now() });
    // 只保留最近 10 封，聊天时按这个上限带给店主
    tt.setStorageSync('destiny_letters', JSON.stringify(list.slice(-10)));
  } catch (e) {
    // 存储不可用时只在本局有效
  }
}

function drawLetter() {
  clearHits();
  background();

  text('‹', 18, TOP + 24, { size: 26, color: C.ink });
  addHit(10, TOP + 2, 40, 40, function () {
    state.screen = 'lobby';
    draw();
  });
  text('心事寄笺', VW / 2, TOP + 24, {
    size: 20,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });
  text('难以启齿之事，可寄于此笺', VW / 2, TOP + 46, {
    size: 11,
    color: C.sub,
    align: 'center'
  });

  const paperY = TOP + 74;
  const paperH = VH - paperY - 136;
  ctx.fillStyle = '#FDF8EE';
  rr(24, paperY, VW - 48, paperH, 10);
  ctx.fill();
  ctx.strokeStyle = '#E6D6C0';
  ctx.lineWidth = 1;
  rr(24.5, paperY + 0.5, VW - 49, paperH - 1, 10);
  ctx.stroke();

  // 信笺横线与左侧红边
  ctx.strokeStyle = 'rgba(164, 127, 78, 0.12)';
  for (let i = 0; i < 14; i++) {
    const ly = paperY + 64 + i * 22;
    if (ly > paperY + paperH - 58) break;
    ctx.beginPath();
    ctx.moveTo(42, ly);
    ctx.lineTo(VW - 42, ly);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(196, 106, 63, 0.22)';
  ctx.beginPath();
  ctx.moveTo(40, paperY + 18);
  ctx.lineTo(40, paperY + paperH - 18);
  ctx.stroke();

  text('我想倾诉的事', VW / 2, paperY + 38, {
    size: 17,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });

  // 点击信纸区域唤起键盘（标签区域除外）
  addHit(24, paperY, VW - 48, paperH - 58, function () {
    openKeyboard('letter');
  });

  const draft = state.letter.draft;
  const bodyTop = paperY + 66;
  const bodyLines = draft
    ? wrap(draft, VW - 84, 13)
    : ['此处可写心事，不必成章，亦不必有理……'];
  const maxLines = Math.max(3, Math.floor((paperH - 150) / 22));
  bodyLines.slice(0, maxLines).forEach(function (l, i) {
    let line = l;
    if (i === maxLines - 1 && bodyLines.length > maxLines) line = line + '…';
    text(line, 46, bodyTop + i * 22, {
      size: 13,
      color: draft ? C.ink : '#B9A894'
    });
  });

  const tagW = 48;
  const gap = 8;
  let tx = (VW - (LETTER_TAGS.length * tagW + (LETTER_TAGS.length - 1) * gap)) / 2;
  const tagY = paperY + paperH - 48;
  LETTER_TAGS.forEach(function (label, i) {
    const on = i === state.letter.tag;
    ctx.fillStyle = on ? '#E8A06A' : 'rgba(255, 253, 250, 0.9)';
    rr(tx, tagY, tagW, 30, 8);
    ctx.fill();
    ctx.strokeStyle = on ? '#D98B50' : '#E2D2BC';
    ctx.lineWidth = 1;
    rr(tx + 0.5, tagY + 0.5, tagW - 1, 29, 8);
    ctx.stroke();
    text(label, tx + tagW / 2, tagY + 20, {
      size: 11,
      color: on ? '#FFFFFF' : C.sub,
      weight: on ? 'bold' : 'normal',
      align: 'center'
    });
    addHit(tx, tagY, tagW, 30, function () {
      state.letter.tag = i;
      draw();
    });
    tx += tagW + gap;
  });

  text('信只留在本机；和店主聊天时，最近几封会一并带上', VW / 2, VH - 122, {
    size: 9.5,
    color: '#A2937F',
    align: 'center'
  });
  button('投入信箱', 24, VH - 104, VW - 48, 48, {
    primary: true,
    size: 14,
    onTap: submitLetter
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9);
  dis.slice(-1).forEach(function (l) {
    text(l, VW / 2, VH - 36, { size: 9, color: '#A2937F', align: 'center' });
  });
}

function submitLetter() {
  const content = String(state.letter.draft || '').trim();
  if (!content) {
    if (tt.showToast) tt.showToast({ title: '写一句也可以', icon: 'none' });
    return;
  }
  const tag = LETTER_TAGS[state.letter.tag] || '';
  saveLetter(tag, content);
  state.letter.sentTag = tag;
  state.screen = 'letterSent';
  draw();
}

function drawLetterSent() {
  clearHits();
  background();

  drawEnvelope(VW / 2 - 55, TOP + 78, 110, 73);
  text('信已投入信箱', VW / 2, TOP + 188, {
    size: 23,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });

  const body = '关于「' + (state.letter.sentTag || '心事') + '」的心事，已经替你收好。写出来，本身就是一种安放。';
  const lines = wrap(body, VW - 96, 13.5);
  lines.forEach(function (l, i) {
    text(l, VW / 2, TOP + 234 + i * 24, {
      size: 13.5,
      color: C.ink,
      align: 'center'
    });
  });
  text('这封信留在本机；和店主聊天时，最近几封会一并带上。', VW / 2, TOP + 234 + lines.length * 24 + 20, {
    size: 10,
    color: '#A2937F',
    align: 'center'
  });

  const bw = (VW - 48 - 12) / 2;
  button('再写一封', 24, VH - 104, bw, 48, {
    primary: true,
    size: 13.5,
    onTap: function () {
      state.letter = { draft: '', tag: 0, sentTag: '' };
      state.screen = 'letter';
      draw();
    }
  });
  button('回大堂', 24 + bw + 12, VH - 104, bw, 48, {
    size: 13.5,
    onTap: function () {
      state.screen = 'lobby';
      draw();
    }
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9);
  dis.slice(-1).forEach(function (l) {
    text(l, VW / 2, VH - 36, { size: 9, color: '#A2937F', align: 'center' });
  });
}

// ---------- 页面：版本选择 ----------
function drawModes() {
  clearHits();
  background();

  text('‹', 18, TOP + 24, { size: 26, color: C.ink });
  addHit(10, TOP + 2, 40, 40, function () {
    state.screen = 'lobby';
    draw();
  });
  text('选择测试版本', VW / 2, TOP + 18, {
    size: 15,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });
  text('题越多，看得越细；不确定就先从快速版开始', VW / 2, TOP + 44, {
    size: 10.5,
    color: '#A2937F',
    align: 'center'
  });

  const list = DATA.QUIZ_MODES || [];
  // 样式对齐小程序 .mode-card：内边距 16、标题 16、描述 12/行高 19、记录 10、查看入口 10.5 加粗左对齐
  let y = TOP + 74;
  list.forEach(function (m) {
    const saved = readSaved(m.key);
    const lastText = saved
      ? saved.type + ' · ' + saved.typeName + ' · ' + formatDuration(saved.duration)
      : loadLastTime(m.key);
    const hintLines = wrap(m.hint, VW - 80, 12);
    const hintLastY = y + 54 + (hintLines.length - 1) * 19;
    const lastY = hintLastY + 20;
    const viewY = lastY + 20;
    const contentBottom = saved ? viewY + 18 : (lastText ? lastY + 18 : hintLastY + 18);
    const cardH = contentBottom - y;

    // 卡片轻投影，与堂内入口保持一致
    ctx.save();
    ctx.shadowColor = 'rgba(150, 108, 74, 0.10)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = C.card;
    rr(24, y, VW - 48, cardH, 18);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    rr(24.5, y + 0.5, VW - 49, cardH - 1, 18);
    ctx.stroke();

    text(m.name, 40, y + 30, { size: 16, color: C.ink, weight: 'bold' });
    text(m.count + ' 题', VW - 40, y + 30, {
      size: 11,
      color: C.primary,
      weight: 'bold',
      align: 'right'
    });
    hintLines.forEach(function (line, li) {
      text(line, 40, y + 54 + li * 19, { size: 12, color: C.sub });
    });

    addHit(24, y, VW - 48, cardH, function () {
      launchQuiz(m.key);
    });

    if (lastText) {
      text(lastText, 40, lastY, { size: 10, color: '#A2937F' });
    }
    if (saved) {
      // 查看入口单独一行左对齐，与小程序 .mode-view 一致
      text('查看上次结果 ›', 40, viewY, {
        size: 10.5,
        color: C.primary,
        weight: 'bold'
      });
      addHit(32, viewY - 15, 130, 28, function () {
        viewSaved(m.key);
      });
    }

    y += cardH + 13;
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9);
  dis.slice(-2).forEach(function (l, i) {
    text(l, VW / 2, VH - 40 + i * 11, {
      size: 9,
      color: '#A2937F',
      align: 'center'
    });
  });
}

function viewSaved(mode) {
  const saved = readSaved(mode);
  if (!saved) return;
  state.quiz = {
    index: 0,
    answers: [],
    result: {
      type: saved.type,
      typeName: saved.typeName,
      alias: saved.alias,
      dimensions: saved.dimensions,
      fnResults: saved.fnResults || [],
      sections: saved.sections
    },
    error: '',
    loading: false,
    bank: BANKS[mode] || DATA.QUIZ,
    mode: mode,
    page: 0,
    duration: saved.duration,
    savedAt: saved.savedAt
  };
  state.screen = 'result';
  draw();
}

// ---------- 页面：性格问卷 ----------
function quizProgress() {
  return state.quiz.answers.filter(function (a) {
    return a === 'a' || a === 'b';
  }).length;
}

function launchQuiz(mode) {
  state.quiz = {
    index: 0,
    answers: [],
    result: null,
    error: '',
    loading: false,
    bank: BANKS[mode] || DATA.QUIZ,
    mode: mode,
    page: 0,
    duration: 0,
    savedAt: 0,
    startedAt: Date.now()
  };
  state.screen = 'quiz';
  draw();
}

function drawQuiz() {
  clearHits();
  background();
  
  const bank = state.quiz.bank;
  const mode = state.quiz.mode;

  text('‹', 18, TOP + 24, { size: 26, color: C.ink });
  addHit(10, TOP + 2, 40, 40, function () {
    state.screen = 'modes';
    draw();
  });
  text(getModeMeta(mode).name, VW / 2, TOP + 18, {
    size: 14,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });

  const q = bank[state.quiz.index];
  const step = state.quiz.index + 1;
  const total = bank.length;
  text('第 ' + step + ' / ' + total + ' 题', 24, TOP + 56, {
    size: 11.5,
    color: C.sub
  });
  text('跟着第一反应选就好', VW - 24, TOP + 56, {
    size: 10.5,
    color: '#A2937F',
    align: 'right'
  });

  const barX = 24;
  const barY = TOP + 68;
  const barW = VW - 48;
  ctx.fillStyle = '#EADCCB';
  rr(barX, barY, barW, 6, 3);
  ctx.fill();
  ctx.fillStyle = C.primary;
  rr(barX, barY, Math.max(6, (barW * step) / total), 6, 3);
  ctx.fill();

  ctx.fillStyle = C.card;
  rr(24, TOP + 96, VW - 48, 142, 18);
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  rr(24.5, TOP + 96.5, VW - 49, 141, 18);
  ctx.stroke();

  const qLines = wrap(q.text, VW - 84, 16.5, 'bold');
  let qy = TOP + 136;
  qLines.forEach(function (l) {
    text(l, 40, qy, { size: 16.5, color: C.ink, weight: 'bold' });
    qy += 26;
  });
  text('不用想太久，选更接近你的那个', 40, TOP + 216, {
    size: 10.5,
    color: '#A2937F'
  });

  const optY = [TOP + 264, TOP + 348];
  [q.a, q.b].forEach(function (opt, i) {
    const y = optY[i];
    paperStrip(24, y, VW - 48, 68, 16);
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    rr(24.5, y + 0.5, VW - 49, 67, 16);
    ctx.stroke();

    ctx.fillStyle = i === 0 ? '#FFF3D9' : C.chip;
    ctx.beginPath();
    ctx.arc(50, y + 34, 15, 0, Math.PI * 2);
    ctx.fill();
    text(i === 0 ? 'A' : 'B', 50, y + 39, {
      size: 13,
      color: i === 0 ? '#8A6414' : C.sub,
      weight: 'bold',
      align: 'center'
    });

    const lines = wrap(opt.label, VW - 110, 13.5);
    let ly = y + (lines.length > 1 ? 27 : 39);
    lines.forEach(function (l) {
      text(l, 76, ly, { size: 13.5, color: C.ink });
      ly += 19;
    });

    addHit(24, y, VW - 48, 68, function () {
      answerQuiz(i === 0 ? 'a' : 'b');
    });
  });

  if (state.quiz.index > 0) {
    text('‹ 上一题', 24, TOP + 446, { size: 11.5, color: C.sub });
    addHit(16, TOP + 428, 90, 30, function () {
      state.quiz.index -= 1;
      state.quiz.answers[state.quiz.index] = '';
      draw();
    });
  }
  text('已答 ' + quizProgress() + ' 题', VW - 24, TOP + 446, {
    size: 10.5,
    color: '#A2937F',
    align: 'right'
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9);
  dis.slice(-2).forEach(function (l, i) {
    text(l, VW / 2, VH - 40 + i * 11, {
      size: 9,
      color: '#A2937F',
      align: 'center'
    });
  });
}

function answerQuiz(choice) {
  state.quiz.answers[state.quiz.index] = choice;
  if (state.quiz.index < state.quiz.bank.length - 1) {
    state.quiz.index += 1;
    draw();
    return;
  }
  submitPersonality();
}

function submitPersonality() {
  const mode = state.quiz.mode;
  const bank = state.quiz.bank;
  const answers = state.quiz.answers.slice(0, bank.length);
  const seconds = state.quiz.startedAt ? Math.round((Date.now() - state.quiz.startedAt) / 1000) : 0;
  const duration = Math.max(1, seconds);
  const profile = computeProfile(answers, bank, mode);
  const savedAt = Date.now();
  saveLastTime(mode, duration);
  saveResult({
    mode: mode,
    modeName: getModeMeta(mode).name,
    type: profile.type,
    typeName: profile.typeName,
    alias: profile.alias,
    dimensions: profile.dimensions,
    fnResults: profile.fnResults,
    sections: profile.sections,
    duration: duration,
    savedAt: savedAt
  });
  state.quiz.result = profile;
  state.quiz.duration = duration;
  state.quiz.savedAt = savedAt;
  state.quiz.page = 0;
  state.screen = 'result';
  draw();
}

// ---------- 页面：性格结果 ----------
// 按段落分页：每页从段标题开始，过长段落自动加「（续）」
function buildResultPages(perPage) {
  const r = state.quiz.result;
  const pages = [];
  let cur = [];
  if (!r) return pages;

  function flush() {
    if (cur.length) {
      pages.push(cur);
      cur = [];
    }
  }

  (r.sections || []).forEach(function (s) {
    const body = wrap(s.text, VW - 56, 13).map(function (l) {
      return { text: l, title: false };
    });
    const block = [{ text: s.title, title: true }].concat(body);

    if (block.length > perPage) {
      flush();
      let rest = body.slice();
      let first = true;
      while (rest.length) {
        const title = first ? s.title : s.title + '（续）';
        const take = rest.slice(0, perPage - 1);
        pages.push([{ text: title, title: true }].concat(take));
        rest = rest.slice(take.length);
        first = false;
      }
      return;
    }

    // 留一行与上一段隔开
    if (cur.length && cur.length + block.length + 1 > perPage) flush();
    if (cur.length) cur.push({ text: '', title: false });
    cur = cur.concat(block);
  });

  flush();
  return pages;
}

function drawQuizResult() {
  clearHits();
  background();

  const r = state.quiz.result || computeProfile([], DATA.QUIZ, 'quick');
  const modeMeta = getModeMeta(state.quiz.mode);
  text('你的人格类型', VW / 2, TOP + 20, { size: 13, color: C.sub, align: 'center' });
  text(r.type, VW / 2, TOP + 64, {
    size: 38,
    color: C.primary,
    weight: 'bold',
    align: 'center'
  });
  text(r.typeName, VW / 2, TOP + 90, {
    size: 16,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });
  if (r.alias) {
    text(r.alias, VW / 2, TOP + 108, { size: 10.5, color: C.primary, align: 'center' });
  }
  text(modeMeta.name + ' · 用时 ' + formatDuration(state.quiz.duration || 1), VW / 2, TOP + 124, {
    size: 9.5,
    color: '#A2937F',
    align: 'center'
  });
  if (state.quiz.savedAt) {
    text('已保存 ' + formatSavedAt(state.quiz.savedAt), VW / 2, TOP + 137, {
      size: 9,
      color: '#B5A58F',
      align: 'center'
    });
  }

  const dimTop = TOP + 158;
  (r.dimensions || []).forEach(function (d, i) {
    const y = dimTop + i * 27;
    const pickedLeft = d.chosen === d.left;
    text(d.left + ' ' + d.leftName, 24, y, {
      size: 10,
      color: pickedLeft ? C.primary : C.sub,
      weight: pickedLeft ? 'bold' : 'normal'
    });
    text(d.right + ' ' + d.rightName, VW - 24, y, {
      size: 10,
      color: pickedLeft ? C.sub : C.primary,
      weight: pickedLeft ? 'normal' : 'bold',
      align: 'right'
    });

    const bx = 112;
    const bw = VW - 224;
    const by = y - 6;
    ctx.fillStyle = '#EADCCB';
    rr(bx, by, bw, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = pickedLeft ? C.primary : C.gold;
    rr(bx, by, Math.max(4, (bw * d.leftPct) / 100), 5, 2.5);
    ctx.fill();
    text(d.leftPct + '%', bx - 8, y, { size: 9, color: C.sub, align: 'right' });
    text(d.rightPct + '%', bx + bw + 8, y, { size: 9, color: C.sub });
  });

  const textTop = TOP + 276;
  const textBottom = VH - 148;
  const lineH = 21;
  const perPage = Math.max(4, Math.floor((textBottom - textTop) / lineH));
  const pages = buildResultPages(perPage);
  state.pageCount = Math.max(1, pages.length);
  const page = Math.min(state.quiz.page || 0, state.pageCount - 1);
  state.quiz.page = page;
  let ty = textTop + 12;
  (pages[page] || []).forEach(function (item) {
    if (item.text) {
      if (item.title) {
        text(item.text, 28, ty, { size: 11.5, color: C.primary, weight: 'bold' });
      } else {
        text(item.text, 28, ty, { size: 12, color: C.ink });
      }
    }
    ty += lineH;
  });

  if (state.pageCount > 1) {
    const py = VH - 138;
    if (page > 0) {
      text('‹ 上一页', 28, py, { size: 11.5, color: C.primary });
      addHit(20, py - 16, 80, 30, function () {
        state.quiz.page = page - 1;
        draw();
      });
    }
    text('第 ' + (page + 1) + ' / ' + state.pageCount + ' 页', VW / 2, py, {
      size: 10.5,
      color: C.sub,
      align: 'center'
    });
    if (page < state.pageCount - 1) {
      text('下一页 ›', VW - 28, py, {
        size: 11.5,
        color: C.primary,
        align: 'right'
      });
      addHit(VW - 100, py - 16, 80, 30, function () {
        state.quiz.page = page + 1;
        draw();
      });
    }
  }

  const bw = (VW - 48 - 12) / 2;
  button('再测一次', 24, VH - 92, bw, 46, {
    primary: true,
    size: 13.5,
    onTap: function () {
      launchQuiz(state.quiz.mode);
    }
  });
  button('回大堂', 24 + bw + 12, VH - 92, bw, 46, {
    size: 13.5,
    onTap: function () {
      state.screen = 'lobby';
      draw();
    }
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9);
  dis.slice(-2).forEach(function (l, i) {
    text(l, VW / 2, VH - 32 + i * 11, {
      size: 9,
      color: '#A2937F',
      align: 'center'
    });
  });
}

// ---------- 页面：大五人格 ----------
function launchBigFive() {
  state.bf = { index: 0, answers: [], result: null, duration: 0, savedAt: 0, startedAt: Date.now() };
  state.screen = 'bigfive';
  draw();
}

function bfProgress() {
  return state.bf.answers.filter(function (a) {
    return a > 0;
  }).length;
}

function drawBigFive() {
  clearHits();
  background();
  

  text('‹', 18, TOP + 24, { size: 26, color: C.ink });
  addHit(10, TOP + 2, 40, 40, function () {
    state.screen = 'lobby';
    draw();
  });
  text('大五人格', VW / 2, TOP + 18, {
    size: 15,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });

  const q = BF.BF_QUESTIONS[state.bf.index];
  const step = state.bf.index + 1;
  const total = BF.BF_QUESTIONS.length;
  text('第 ' + step + ' / ' + total + ' 题', 24, TOP + 56, { size: 11.5, color: C.sub });
  text('按平时的样子选', VW - 24, TOP + 56, {
    size: 10.5,
    color: '#A2937F',
    align: 'right'
  });

  const barX = 24;
  const barY = TOP + 68;
  const barW = VW - 48;
  ctx.fillStyle = '#EADCCB';
  rr(barX, barY, barW, 6, 3);
  ctx.fill();
  ctx.fillStyle = C.primary;
  rr(barX, barY, Math.max(6, (barW * step) / total), 6, 3);
  ctx.fill();

  ctx.fillStyle = C.card;
  rr(24, TOP + 96, VW - 48, 118, 18);
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  rr(24.5, TOP + 96.5, VW - 49, 117, 18);
  ctx.stroke();

  const qLines = wrap(q.text, VW - 84, 15.5, 'bold');
  let qy = TOP + 134;
  qLines.forEach(function (l) {
    text(l, 40, qy, { size: 15.5, color: C.ink, weight: 'bold' });
    qy += 24;
  });
  text('没有对错，选更接近你日常状态的那个', 40, TOP + 192, {
    size: 10.5,
    color: '#A2937F'
  });

  const optTop = TOP + 238;
  BF.BF_OPTIONS.forEach(function (opt, i) {
    const y = optTop + i * 62;
    paperStrip(24, y, VW - 48, 54, 16);
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    rr(24.5, y + 0.5, VW - 49, 53, 16);
    ctx.stroke();

    for (let d = 0; d < 5; d++) {
      starPath(48 + d * 16, y + 27, 5.2);
      ctx.fillStyle = d < opt.value ? C.primary : '#E7DACB';
      ctx.fill();
    }
    text(opt.label, 148, y + 32, { size: 13, color: C.ink });

    addHit(24, y, VW - 48, 54, function () {
      answerBigFive(opt.value);
    });
  });

  if (state.bf.index > 0) {
    text('‹ 上一题', 24, VH - 78, { size: 11.5, color: C.sub });
    addHit(16, VH - 96, 90, 30, function () {
      state.bf.index -= 1;
      state.bf.answers[state.bf.index] = 0;
      draw();
    });
  }
  text('已答 ' + bfProgress() + ' 题', VW - 24, VH - 78, {
    size: 10.5,
    color: '#A2937F',
    align: 'right'
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9);
  dis.slice(-2).forEach(function (l, i) {
    text(l, VW / 2, VH - 40 + i * 11, {
      size: 9,
      color: '#A2937F',
      align: 'center'
    });
  });
}

function answerBigFive(value) {
  state.bf.answers[state.bf.index] = value;
  if (state.bf.index < BF.BF_QUESTIONS.length - 1) {
    state.bf.index += 1;
    draw();
    return;
  }
  submitBigFive();
}

function submitBigFive() {
  const seconds = state.bf.startedAt ? Math.round((Date.now() - state.bf.startedAt) / 1000) : 0;
  const duration = Math.max(1, seconds);
  const result = BF.computeBigFive(state.bf.answers.slice(0, BF.BF_QUESTIONS.length));
  const savedAt = Date.now();
  try {
    tt.setStorageSync('destiny_bigfive_result', JSON.stringify({
      dims: result.dims,
      summary: result.summary,
      topName: result.topName,
      lowName: result.lowName,
      duration: duration,
      savedAt: savedAt
    }));
  } catch (e) {
    // 忽略
  }
  state.bf.result = result;
  state.bf.duration = duration;
  state.bf.savedAt = savedAt;
  state.screen = 'bigfiveResult';
  draw();
}

function drawRadar(cx, cy, R, dims) {
  const N = 5;
  function pt(i, ratio) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / N;
    return [cx + Math.cos(a) * R * ratio, cy + Math.sin(a) * R * ratio];
  }
  let i;
  for (let ring = 1; ring <= 5; ring++) {
    ctx.beginPath();
    for (i = 0; i < N; i++) {
      const p = pt(i, ring / 5);
      if (i === 0) ctx.moveTo(p[0], p[1]);
      else ctx.lineTo(p[0], p[1]);
    }
    ctx.closePath();
    ctx.strokeStyle = ring === 5 ? '#DCCBB8' : '#E7DACB';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  for (i = 0; i < N; i++) {
    const p = pt(i, 1);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(p[0], p[1]);
    ctx.strokeStyle = '#EFE4D6';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.beginPath();
  dims.forEach(function (d, k) {
    const p = pt(k, Math.max(0.04, d.pct / 100));
    if (k === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(196, 106, 63, 0.18)';
  ctx.fill();
  ctx.strokeStyle = '#C46A3F';
  ctx.lineWidth = 2;
  ctx.stroke();

  dims.forEach(function (d, k) {
    const p = pt(k, Math.max(0.04, d.pct / 100));
    ctx.beginPath();
    ctx.arc(p[0], p[1], 2.6, 0, Math.PI * 2);
    ctx.fillStyle = '#C46A3F';
    ctx.fill();

    const a = -Math.PI / 2 + (k * Math.PI * 2) / N;
    const lx = cx + Math.cos(a) * (R + 18);
    const ly = cy + Math.sin(a) * (R + 18);
    const align = Math.cos(a) > 0.25 ? 'left' : Math.cos(a) < -0.25 ? 'right' : 'center';
    text(d.name, lx, ly - 6, { size: 10.5, color: C.ink, weight: 'bold', align: align });
    text(d.pct + '%', lx, ly + 7, { size: 9.5, color: C.sub, align: align });
  });
}

function drawBigFiveResult() {
  clearHits();
  background();
  const r = state.bf.result;
  if (!r) return;

  text('你的五维性格底色', VW / 2, TOP + 20, { size: 12, color: C.sub, align: 'center' });
  text(r.topName + '最突出', VW / 2, TOP + 50, {
    size: 23,
    color: C.primary,
    weight: 'bold',
    align: 'center'
  });
  text('大五人格 · 用时 ' + formatDuration(state.bf.duration || 1), VW / 2, TOP + 68, {
    size: 9.5,
    color: '#A2937F',
    align: 'center'
  });
  if (state.bf.savedAt) {
    text('已保存 ' + formatSavedAt(state.bf.savedAt), VW / 2, TOP + 80, {
      size: 9,
      color: '#B5A58F',
      align: 'center'
    });
  }

  drawRadar(VW / 2, TOP + 215, 82, r.dims);

  const rowTop = TOP + 312;
  r.dims.forEach(function (d, i) {
    const y = rowTop + i * 44;
    text(d.name, 28, y, { size: 11.5, color: C.ink, weight: 'bold' });
    const levelColor = d.levelKey === 'high' ? C.primary : d.levelKey === 'mid' ? '#8A6414' : C.sub;
    text(d.level, 108, y, { size: 9, color: levelColor });
    text(d.pct + '%', VW - 28, y, { size: 10, color: C.sub, align: 'right' });

    const bx = 28;
    const bw = VW - 56;
    const by = y + 8;
    ctx.fillStyle = '#EADCCB';
    rr(bx, by, bw, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = d.levelKey === 'high' ? C.primary : d.levelKey === 'mid' ? C.gold : '#A99C8D';
    rr(bx, by, Math.max(4, (bw * d.pct) / 100), 5, 2.5);
    ctx.fill();
  });

  const summaryTop = rowTop + 5 * 44 + 6;
  const summaryLines = wrap(r.summary, VW - 64, 10.5);
  summaryLines.slice(0, 6).forEach(function (l, i) {
    text(l, 32, summaryTop + i * 16, { size: 10.5, color: C.sub });
  });

  const bw = (VW - 48 - 12) / 2;
  button('再测一次', 24, VH - 92, bw, 46, {
    primary: true,
    size: 13.5,
    onTap: function () {
      launchBigFive();
    }
  });
  button('回大堂', 24 + bw + 12, VH - 92, bw, 46, {
    size: 13.5,
    onTap: function () {
      state.screen = 'lobby';
      draw();
    }
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9);
  dis.slice(-2).forEach(function (l, i) {
    text(l, VW / 2, VH - 32 + i * 11, {
      size: 9,
      color: '#A2937F',
      align: 'center'
    });
  });
}

// ---------- 页面：大五版本选择 ----------
function viewBigFiveSaved() {
  const saved = readBigFive();
  if (!saved) return;
  state.bf = {
    index: 0,
    answers: [],
    result: {
      dims: saved.dims,
      summary: saved.summary,
      topName: saved.topName,
      lowName: saved.lowName
    },
    duration: saved.duration,
    savedAt: saved.savedAt
  };
  state.screen = 'bigfiveResult';
  draw();
}

function viewGuofengSaved() {
  const saved = readGuofeng();
  if (!saved) return;
  state.gf.result = saved;
  state.gf.duration = saved.duration;
  state.gf.savedAt = saved.savedAt;
  state.screen = 'guofengResult';
  draw();
}

function drawBfHub() {
  clearHits();
  background();

  text('‹', 18, TOP + 24, { size: 26, color: C.ink });
  addHit(10, TOP + 2, 40, 40, function () {
    state.screen = 'lobby';
    draw();
  });
  text('选择大五版本', VW / 2, TOP + 18, { size: 15, color: C.ink, weight: 'bold', align: 'center' });
  text('现代版看五个维度，国风版按生辰定日主', VW / 2, TOP + 44, {
    size: 10.5,
    color: '#A2937F',
    align: 'center'
  });

  const modern = readBigFive();
  const gf = readGuofeng();
  const cards = [
    {
      title: '现代版大五人格',
      tag: '20 题',
      hint: '五个维度各四题，结果用雷达图看长短板',
      last: modern ? '上次：' + modern.topName + '最高 · ' + formatSavedAt(modern.savedAt) : '还没测过',
      view: !!modern,
      open: function () {
        launchBigFive();
      },
      viewFn: viewBigFiveSaved
    },
    {
      title: '国风版大五人格',
      tag: '日主 · 20 题',
      hint: '按生辰定日主，十天干对应十种气质，再答 20 题看五行强弱',
      last: gf ? '上次：' + gf.stemName + ' · ' + formatSavedAt(gf.savedAt) : '还没测过',
      view: !!gf,
      open: function () {
        launchGuofengForm();
      },
      viewFn: viewGuofengSaved
    }
  ];

  // 样式对齐小程序 .mode-card：内边距 16、标题 16、描述 12/行高 19、记录 10、查看入口 10.5 加粗左对齐
  let y = TOP + 74;
  cards.forEach(function (c) {
    const hintLines = wrap(c.hint, VW - 80, 12);
    const hintLastY = y + 54 + (hintLines.length - 1) * 19;
    const lastY = hintLastY + 20;
    const viewY = lastY + 20;
    const cardH = (c.view ? viewY : lastY) + 18 - y;

    ctx.save();
    ctx.shadowColor = 'rgba(150, 108, 74, 0.10)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = C.card;
    rr(24, y, VW - 48, cardH, 18);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    rr(24.5, y + 0.5, VW - 49, cardH - 1, 18);
    ctx.stroke();

    text(c.title, 40, y + 30, { size: 16, color: C.ink, weight: 'bold' });
    text(c.tag, VW - 40, y + 30, { size: 11, color: C.primary, weight: 'bold', align: 'right' });
    hintLines.forEach(function (line, li) {
      text(line, 40, y + 54 + li * 19, { size: 12, color: C.sub });
    });
    text(c.last, 40, lastY, { size: 10, color: '#A2937F' });

    addHit(24, y, VW - 48, cardH, c.open);
    if (c.view) {
      // 查看入口单独一行左对齐，与小程序 .mode-view 一致
      text('查看上次结果 ›', 40, viewY, { size: 10.5, color: C.primary, weight: 'bold' });
      addHit(32, viewY - 15, 130, 28, c.viewFn);
    }

    y += cardH + 13;
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9);
  dis.slice(-2).forEach(function (l, i) {
    text(l, VW / 2, VH - 40 + i * 11, { size: 9, color: '#A2937F', align: 'center' });
  });
}

// ---------- 页面：国风版生辰 ----------
function launchGuofengForm() {
  const safe = GF.clampBirth(state.gf.y, state.gf.m, state.gf.d);
  state.gf.y = safe.y;
  state.gf.m = safe.m;
  state.gf.d = safe.d;
  state.gf.index = 0;
  state.gf.answers = [];
  state.gf.result = null;
  state.screen = 'guofeng';
  draw();
}

function gfShift(field, delta) {
  if (field === 'hour') {
    let h = state.gf.hour + delta;
    if (h < -1) h = -1;
    if (h > 11) h = 11;
    state.gf.hour = h;
    draw();
    return;
  }
  let y = state.gf.y;
  let m = state.gf.m;
  let d = state.gf.d;
  if (field === 'y') y += delta;
  else if (field === 'm') m += delta;
  else if (field === 'd') d += delta;
  const safe = GF.clampBirth(y, m, d);
  state.gf.y = safe.y;
  state.gf.m = safe.m;
  state.gf.d = safe.d;
  draw();
}

function gfHourText() {
  return state.gf.hour >= 0 ? GF.GF_SHICHEN[state.gf.hour] : '不填';
}

function drawGuofeng() {
  clearHits();
  background();

  text('‹', 18, TOP + 24, { size: 26, color: C.ink });
  addHit(10, TOP + 2, 40, 40, function () {
    state.screen = 'bfHub';
    draw();
  });
  text('国风版大五人格', VW / 2, TOP + 18, { size: 15, color: C.ink, weight: 'bold', align: 'center' });
  text('填写出生年月日，日主由此而定；时辰可不填', VW / 2, TOP + 44, {
    size: 10.5,
    color: '#A2937F',
    align: 'center'
  });

  const cardY = TOP + 78;
  ctx.fillStyle = C.card;
  rr(24, cardY, VW - 48, 236, 18);
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  rr(24.5, cardY + 0.5, VW - 49, 235, 18);
  ctx.stroke();

  const rowX = 42;
  const rowW = VW - 84;
  const rows = [
    { label: '出生年份', value: String(state.gf.y), field: 'y' },
    { label: '出生月份', value: state.gf.m + ' 月', field: 'm' },
    { label: '出生日', value: state.gf.d + ' 日', field: 'd' },
    { label: '出生时辰', value: gfHourText(), field: 'hour' }
  ];
  rows.forEach(function (r, i) {
    const y = cardY + 16 + i * 54;
    if (i > 0) {
      ctx.strokeStyle = '#F0E5D7';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rowX, y - 10);
      ctx.lineTo(rowX + rowW, y - 10);
      ctx.stroke();
    }
    text(r.label, rowX, y + 30, { size: 13, color: C.ink });

    const cx = rowX + rowW;
    text('›', cx - 6, y + 31, { size: 22, color: C.primary, align: 'center' });
    addHit(cx - 34, y + 6, 34, 44, function () {
      gfShift(r.field, 1);
    });
    text(r.value, cx - 76, y + 31, {
      size: 14,
      color: C.ink,
      weight: 'bold',
      align: 'center'
    });
    text('‹', cx - 140, y + 31, { size: 22, color: C.primary, align: 'center' });
    addHit(cx - 168, y + 6, 36, 44, function () {
      gfShift(r.field, -1);
    });
  });

  text('日主按干支历的「日」来算，用来描述性格底色，不涉及任何命运预测。', 42, cardY + 258, {
    size: 9.5,
    color: '#A2937F'
  });

  button('开始推演日主', 24, VH - 108, VW - 48, 48, {
    primary: true,
    size: 14,
    onTap: function () {
      startGuofeng();
    }
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9);
  dis.slice(-2).forEach(function (l, i) {
    text(l, VW / 2, VH - 40 + i * 11, { size: 9, color: '#A2937F', align: 'center' });
  });
}

// ---------- 页面：国风小测 ----------
function startGuofeng() {
  state.gf.index = 0;
  state.gf.answers = [];
  state.gf.startedAt = Date.now();
  state.screen = 'guofengQuiz';
  draw();
}

function gfProgress() {
  return state.gf.answers.filter(function (a) {
    return a > 0;
  }).length;
}

function drawGuofengQuiz() {
  clearHits();
  background();

  text('‹', 18, TOP + 24, { size: 26, color: C.ink });
  addHit(10, TOP + 2, 40, 40, function () {
    state.screen = 'bfHub';
    draw();
  });
  text('国风·日主小测', VW / 2, TOP + 18, { size: 15, color: C.ink, weight: 'bold', align: 'center' });

  const q = GF.GF_QUESTIONS[state.gf.index];
  const step = state.gf.index + 1;
  const total = GF.GF_QUESTIONS.length;
  text('第 ' + step + ' / ' + total + ' 题', 24, TOP + 56, { size: 11.5, color: C.sub });
  text('跟着第一反应选就好', VW - 24, TOP + 56, { size: 10.5, color: '#A2937F', align: 'right' });

  const barX = 24;
  const barY = TOP + 68;
  const barW = VW - 48;
  ctx.fillStyle = '#EADCCB';
  rr(barX, barY, barW, 6, 3);
  ctx.fill();
  ctx.fillStyle = C.primary;
  rr(barX, barY, Math.max(6, (barW * step) / total), 6, 3);
  ctx.fill();

  ctx.fillStyle = C.card;
  rr(24, TOP + 96, VW - 48, 132, 18);
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  rr(24.5, TOP + 96.5, VW - 49, 131, 18);
  ctx.stroke();

  const qLines = wrap(q.text, VW - 84, 15.5, 'bold');
  let qy = TOP + 134;
  qLines.forEach(function (l) {
    text(l, 40, qy, { size: 15.5, color: C.ink, weight: 'bold' });
    qy += 24;
  });
  text('按平时的样子选，结果会生成金木水火土五维条形图', 40, TOP + 206, { size: 10.5, color: '#A2937F' });

  const optTop = TOP + 240;
  GF.GF_OPTIONS.forEach(function (opt, i) {
    const y = optTop + i * 56;
    paperStrip(24, y, VW - 48, 50, 16);
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    rr(24.5, y + 0.5, VW - 49, 49, 16);
    ctx.stroke();

    for (let d = 0; d < 5; d++) {
      starPath(48 + d * 16, y + 25, 5.2);
      ctx.fillStyle = d < opt.value ? C.primary : '#E7DACB';
      ctx.fill();
    }
    text(opt.label, 148, y + 30, { size: 13, color: C.ink });

    addHit(24, y, VW - 48, 50, function () {
      answerGuofeng(opt.value);
    });
  });

  if (state.gf.index > 0) {
    text('‹ 上一题', 24, VH - 78, { size: 11.5, color: C.sub });
    addHit(16, VH - 96, 90, 30, function () {
      state.gf.index -= 1;
      state.gf.answers[state.gf.index] = 0;
      draw();
    });
  }
  text('已答 ' + gfProgress() + ' 题', VW - 24, VH - 78, { size: 10.5, color: '#A2937F', align: 'right' });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9);
  dis.slice(-2).forEach(function (l, i) {
    text(l, VW / 2, VH - 40 + i * 11, { size: 9, color: '#A2937F', align: 'center' });
  });
}

function answerGuofeng(choice) {
  state.gf.answers[state.gf.index] = choice;
  if (state.gf.index < GF.GF_QUESTIONS.length - 1) {
    state.gf.index += 1;
    draw();
    return;
  }
  submitGuofeng();
}

function submitGuofeng() {
  const seconds = state.gf.startedAt ? Math.round((Date.now() - state.gf.startedAt) / 1000) : 0;
  const duration = Math.max(1, seconds);
  const result = GF.computeGuofeng(
    { y: state.gf.y, m: state.gf.m, d: state.gf.d, hour: state.gf.hour },
    state.gf.answers.slice(0, GF.GF_QUESTIONS.length)
  );
  const savedAt = Date.now();
  try {
    tt.setStorageSync('destiny_guofeng_result', JSON.stringify({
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
    }));
  } catch (e) {
    // 忽略
  }
  state.gf.result = result;
  state.gf.duration = duration;
  state.gf.savedAt = savedAt;
  state.screen = 'guofengResult';
  draw();
}

// ---------- 页面：国风结果 ----------
function drawGfBlock(title, body, x, y, w) {
  text(title, x, y, { size: 10, color: C.gold, weight: 'bold' });
  const lines = wrap(body, w, 10.5);
  let ly = y + 18;
  lines.forEach(function (l) {
    text(l, x, ly, { size: 10.5, color: C.ink });
    ly += 16;
  });
  return ly + 6;
}

function drawGuofengResult() {
  clearHits();
  background();
  const r = state.gf.result;
  if (!r) return;

  text('你的国风人格', VW / 2, TOP + 16, { size: 11, color: C.sub, align: 'center' });
  text(r.stemName, VW / 2, TOP + 46, { size: 27, color: C.primary, weight: 'bold', align: 'center' });
  text(r.yinYang + r.element + ' · 日主' + r.stemChar, VW / 2, TOP + 64, {
    size: 11,
    color: C.gold,
    align: 'center'
  });
  text('生辰：' + r.birthText + ' · 用时 ' + formatDuration(state.gf.duration || 1), VW / 2, TOP + 78, {
    size: 9.5,
    color: '#A2937F',
    align: 'center'
  });
  if (state.gf.savedAt) {
    text('已保存 ' + formatSavedAt(state.gf.savedAt), VW / 2, TOP + 90, {
      size: 9,
      color: '#B5A58F',
      align: 'center'
    });
  }

  let chipX = 32;
  (r.keywords || []).forEach(function (kw) {
    const w = pill(kw, chipX, TOP + 100, { bg: '#F7E3D6', color: C.primary, size: 10.5, h: 22 });
    chipX += w + 8;
  });

  const dims = r.dims || [];
  if (dims.length === 5) {
    drawRadar(VW / 2, TOP + 206, 52, dims);
  }

  let y;
  if (dims.length) {
    y = TOP + 292;
    text('五行维度', 32, y, { size: 10, color: C.gold, weight: 'bold' });
    const rowTop = y + 16;
    dims.forEach(function (d, i) {
      const yy = rowTop + i * 20;
      text(d.name, 32, yy, { size: 11, color: C.ink, weight: 'bold' });
      const levelColor = d.levelKey === 'high' ? C.primary : d.levelKey === 'mid' ? '#8A6414' : C.sub;
      text(d.level, 54, yy, { size: 9, color: levelColor });
      text(d.pct + '%', VW - 32, yy, { size: 9.5, color: C.sub, align: 'right' });

      const bx = 32;
      const bw = VW - 64;
      const by = yy + 6;
      ctx.fillStyle = '#EADCCB';
      rr(bx, by, bw, 4, 2);
      ctx.fill();
      ctx.fillStyle = d.levelKey === 'high' ? C.primary : d.levelKey === 'mid' ? C.gold : '#A99C8D';
      rr(bx, by, Math.max(4, (bw * d.pct) / 100), 4, 2);
      ctx.fill();
    });
    y = rowTop + dims.length * 20 + 10;
  } else {
    y = TOP + 130;
  }

  y = drawGfBlock('本相', r.core, 32, y, VW - 64);
  y = drawGfBlock('所长', r.strength, 32, y, VW - 64);
  y = drawGfBlock('需留意', r.watch, 32, y, VW - 64);
  y = drawGfBlock('一句建议', r.advice, 32, y, VW - 64);

  const bw = (VW - 48 - 12) / 2;
  button('再测一次', 24, VH - 92, bw, 46, {
    primary: true,
    size: 13.5,
    onTap: function () {
      launchGuofengForm();
    }
  });
  button('回大堂', 24 + bw + 12, VH - 92, bw, 46, {
    size: 13.5,
    onTap: function () {
      state.screen = 'lobby';
      draw();
    }
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9);
  dis.slice(-2).forEach(function (l, i) {
    text(l, VW / 2, VH - 32 + i * 11, { size: 9, color: '#A2937F', align: 'center' });
  });
}

// 宫灯动效：所有页面都按约 20fps 重绘（首页门洞灯也要随风摆动）
let lanternTimer = null;
function syncLanternLoop() {
  if (lanternTimer != null) return;
  const tick = function () {
    lanternTimer = setTimeout(tick, 50);
    draw();
  };
  lanternTimer = setTimeout(tick, 50);
}

// ---------- 渲染与触控 ----------
function draw() {
  ctx.setTransform(DPR * scale, 0, 0, DPR * scale, 0, 0);
  if (state.screen === 'home') drawHome();
  else if (state.screen === 'lobby') drawLobby();
  else if (state.screen === 'chat') drawChat();
  else if (state.screen === 'modes') drawModes();
  else if (state.screen === 'quiz') drawQuiz();
  else if (state.screen === 'result') drawQuizResult();
  else if (state.screen === 'bigfive') drawBigFive();
  else if (state.screen === 'bigfiveResult') drawBigFiveResult();
  else if (state.screen === 'bfHub') drawBfHub();
  else if (state.screen === 'guofeng') drawGuofeng();
  else if (state.screen === 'guofengQuiz') drawGuofengQuiz();
  else if (state.screen === 'guofengResult') drawGuofengResult();
  else if (state.screen === 'letter') drawLetter();
  else if (state.screen === 'letterSent') drawLetterSent();
  syncLanternLoop();
}

tt.onTouchStart(function (e) {
  const t = e.touches && e.touches[0];
  if (!t) return;
  const x = t.clientX / scale;
  const y = t.clientY / scale;

  // 聊天消息区：优先响应“回到最新”，否则进入上滑回看
  if (state.screen === 'chat' && y >= state.chatAreaTop && y <= state.chatAreaBottom) {
    for (let i = hits.length - 1; i >= 0; i--) {
      const b = hits[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        b.fn();
        return;
      }
    }
    state.chatDrag = { startY: y, startScroll: state.chatScroll };
    return;
  }

  // 防抖：部分宿主会重复派发同一次点击，250ms 内只处理一次
  const now = Date.now();
  if (now - lastTapAt < 250) return;
  lastTapAt = now;
  for (let i = hits.length - 1; i >= 0; i--) {
    const b = hits[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      b.fn();
      return;
    }
  }
});

tt.onTouchMove(function (e) {
  if (state.screen !== 'chat' || !state.chatDrag) return;
  const t = e.touches && e.touches[0];
  if (!t) return;
  const y = t.clientY / scale;
  const next = state.chatDrag.startScroll + (y - state.chatDrag.startY);
  state.chatScroll = Math.min(Math.max(next, 0), state.chatMaxScroll);
  draw();
});

tt.onTouchEnd(function () {
  state.chatDrag = null;
});

if (tt.onTouchCancel) {
  tt.onTouchCancel(function () {
    state.chatDrag = null;
  });
}

if (tt.onHide) {
  tt.onHide(function () {
    if (lanternTimer != null) {
      clearTimeout(lanternTimer);
      lanternTimer = null;
    }
  });
}

if (tt.onShow) {
  tt.onShow(function () {
    draw();
  });
}

draw();
console.log('[心灵解忧馆] v3.8.2 启动，接口 ' + CFG.API_BASE);
