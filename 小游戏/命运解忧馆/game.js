// 《命运解忧馆》v3.0 · 单人叙事版
// 玩家是客人；店主由云端 LLM 扮演；「测测性格」用 12 道问卷推出 MBTI 式四维类型。
// 合规：只描述当下性格与情绪模式，不做命运、吉凶、未来预测，也不呈现排盘形态。
// 本文件不含任何密钥，接口地址见 config.js。

const DATA = require('./content.js');
const CFG = require('./config.js');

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
  chatRetain: 100,
  chatAreaTop: 0,
  chatAreaBottom: 0,
  quiz: { index: 0, answers: [], result: null, error: '', loading: false },
  pageCount: 1
};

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
function background() {
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, '#FCF6EC');
  g.addColorStop(1, '#F0E2D3');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = 'rgba(201, 162, 39, 0.10)';
  ctx.beginPath();
  ctx.arc(VW - 40, TOP + 90, 112, 0, Math.PI * 2);
  ctx.fill();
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
  if (field !== 'chat') return;
  const initial = state.chatDraft;
  if (!tt.showKeyboard) return;
  try {
    tt.showKeyboard({
      defaultValue: initial,
      maxLength: 60,
      multiple: false,
      confirmHold: false,
      confirmType: 'send',
      success: function () {
        state.activeField = field;
        state.draft = initial;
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
function drawHome() {
  clearHits();
  background();
  motif(VW / 2, TOP + 250, 92, C.primary, 0.1);

  text('命运解忧馆', VW / 2, TOP + 118, {
    size: 32,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });
  text('一家可以说话的店', VW / 2, TOP + 148, {
    size: 13,
    color: C.sub,
    align: 'center'
  });

  avatar(VW / 2, TOP + 214, 34, C.primaryDark, '店');

  const quote = '「灯一直亮着，你什么时候来都行。」';
  text(quote, VW / 2, TOP + 286, { size: 14, color: C.sub, align: 'center' });

  button('推门进店', 40, VH - 132, VW - 80, 54, {
    primary: true,
    onTap: function () {
      state.screen = 'lobby';
      draw();
    }
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9.5);
  dis.forEach(function (l, i) {
    text(l, VW / 2, VH - 46 + i * 12, {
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
  let ty = bubbleY + 28;
  lines.forEach(function (l) {
    text(l, 42, ty, { size: 13.5, color: C.ink });
    ty += 22;
  });

  const entryY = bubbleY + bubbleH + 22;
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
  drawEntry('测测性格', '12 道小题，看看你的国风人格类型', 'ziwei', entryY + 100, function () {
    state.quiz = { index: 0, answers: [], result: null, error: '', loading: false };
    state.screen = 'quiz';
    draw();
  });

  text('两件事都可以聊，不想说也能坐一会儿', VW / 2, entryY + 218, {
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

function drawEntry(title, desc, kind, y, onTap) {
  ctx.fillStyle = C.card;
  rr(24, y, VW - 48, 88, 18);
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  rr(24.5, y + 0.5, VW - 49, 87, 18);
  ctx.stroke();

  // 左侧小图标
  ctx.save();
  if (kind === 'chat') {
    ctx.strokeStyle = C.primary;
    ctx.lineWidth = 2;
    rr(42, y + 30, 30, 22, 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(50, y + 52);
    ctx.lineTo(48, y + 60);
    ctx.lineTo(58, y + 52);
    ctx.stroke();
  } else {
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(57, y + 42, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(57, y + 42, 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  text(title, 88, y + 36, { size: 17, color: C.ink, weight: 'bold' });
  text(desc, 88, y + 58, { size: 11.5, color: C.sub });
  text('›', VW - 42, y + 50, { size: 22, color: C.sub, align: 'center' });

  addHit(24, y, VW - 48, 88, onTap);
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

// 断网时的本地兜底：只做情绪陪伴，不涉及任何预测
function offlineReply(content) {
  const said = String(content || '').trim().slice(0, 18);
  return (
    '灯芯晃了一下，信号没接上。不过你说的「' +
    said +
    '」，我听见了。先不用急着解决它，给自己倒杯温水，把肩膀松一松。等灯稳了，我们再慢慢说。'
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
      messages: history
    },
    function (err, d) {
      state.busy = false;
      if (err || !d || !d.ok || !d.reply) {
        // 不让原始网络错误出现在聊天里，用店主口吻兜底
        state.messages.push({ role: 'assistant', content: offlineReply(content) });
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

// ---------- 页面：性格问卷 ----------
function computeProfile(answers) {
  const counts = [
    { left: 0, right: 0 },
    { left: 0, right: 0 },
    { left: 0, right: 0 },
    { left: 0, right: 0 }
  ];
  answers.forEach(function (choice, i) {
    const q = DATA.QUIZ[i];
    if (!q) return;
    const opt = choice === 'a' ? q.a : q.b;
    const dim = DATA.DIMENSIONS[q.dim];
    if (opt.pole === dim.left) counts[q.dim].left += 1;
    else counts[q.dim].right += 1;
  });
  let type = '';
  const dims = [];
  DATA.DIMENSIONS.forEach(function (d, i) {
    const c = counts[i];
    const leftPct = Math.round((c.left / 3) * 100);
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
  const meta = DATA.TYPE_META[type] || { name: '未命名的旅人', tagline: '' };
  return { type: type, typeName: meta.name, tagline: meta.tagline, dimensions: dims, text: '', page: 0 };
}

function quizProgress() {
  return state.quiz.answers.filter(function (a) {
    return a === 'a' || a === 'b';
  }).length;
}

function drawQuiz() {
  clearHits();
  background();

  text('‹', 18, TOP + 24, { size: 26, color: C.ink });
  addHit(10, TOP + 2, 40, 40, function () {
    state.screen = 'lobby';
    draw();
  });
  text('测测性格', VW / 2, TOP + 18, {
    size: 15,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });

  const q = DATA.QUIZ[state.quiz.index];
  const step = state.quiz.index + 1;
  text('第 ' + step + ' / ' + DATA.QUIZ.length + ' 题', 24, TOP + 56, {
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
  rr(barX, barY, Math.max(6, (barW * step) / DATA.QUIZ.length), 6, 3);
  ctx.fill();

  // 题干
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

  // 两个选项
  const optY = [TOP + 264, TOP + 348];
  [q.a, q.b].forEach(function (opt, i) {
    const y = optY[i];
    ctx.fillStyle = C.card;
    rr(24, y, VW - 48, 68, 16);
    ctx.fill();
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

  // 上一题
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
  if (state.quiz.index < DATA.QUIZ.length - 1) {
    state.quiz.index += 1;
    draw();
    return;
  }
  submitPersonality();
}

function submitPersonality() {
  const answers = state.quiz.answers.slice();
  const profile = computeProfile(answers);
  state.quiz.result = profile;
  state.quiz.loading = true;
  state.quiz.error = '';
  state.screen = 'result';
  draw();

  apiPost(
    '/api/personality',
    { answers: answers, type: profile.type, dimensions: profile.dimensions },
    function (err, d) {
      state.quiz.loading = false;
      if (err) {
        state.quiz.error = err.message;
        state.quiz.result.text =
          profile.tagline + '\n\n你不需要把自己塞进一个固定的格子。先照顾好自己的节奏，再慢慢决定下一步。';
      } else {
        state.quiz.result.text = d.reply || profile.tagline;
        if (d.typeName) state.quiz.result.typeName = d.typeName;
      }
      draw();
    }
  );
}

// ---------- 页面：性格结果 ----------
function resultLines() {
  const out = [];
  String((state.quiz.result && state.quiz.result.text) || '')
    .split('\n')
    .forEach(function (p) {
      if (!p.trim()) {
        out.push('');
        return;
      }
      wrap(p, VW - 56, 13.5).forEach(function (l) {
        out.push(l);
      });
    });
  return out;
}

function drawQuizResult() {
  clearHits();
  background();

  const r = state.quiz.result || computeProfile([]);
  text('你的人格类型', VW / 2, TOP + 22, {
    size: 14,
    color: C.sub,
    align: 'center'
  });
  text(r.type, VW / 2, TOP + 70, {
    size: 40,
    color: C.primary,
    weight: 'bold',
    align: 'center'
  });
  text(r.typeName, VW / 2, TOP + 100, {
    size: 17,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });

  // 四维倾向
  const dimTop = TOP + 126;
  (r.dimensions || []).forEach(function (d, i) {
    const y = dimTop + i * 31;
    const pickedLeft = d.chosen === d.left;
    text(d.left + ' ' + d.leftName, 24, y, {
      size: 10.5,
      color: pickedLeft ? C.primary : C.sub,
      weight: pickedLeft ? 'bold' : 'normal'
    });
    text(d.right + ' ' + d.rightName, VW - 24, y, {
      size: 10.5,
      color: pickedLeft ? C.sub : C.primary,
      weight: pickedLeft ? 'normal' : 'bold',
      align: 'right'
    });

    const bx = 112;
    const bw = VW - 224;
    const by = y - 7;
    ctx.fillStyle = '#EADCCB';
    rr(bx, by, bw, 6, 3);
    ctx.fill();
    ctx.fillStyle = pickedLeft ? C.primary : C.gold;
    const fillW = Math.max(4, (bw * d.leftPct) / 100);
    rr(bx, by, fillW, 6, 3);
    ctx.fill();
    text(d.leftPct + '%', bx - 8, y, {
      size: 9.5,
      color: C.sub,
      align: 'right'
    });
    text(d.rightPct + '%', bx + bw + 8, y, {
      size: 9.5,
      color: C.sub
    });
  });

  const textTop = TOP + 268;
  const textBottom = VH - 150;
  const lineH = 22;
  const perPage = Math.max(4, Math.floor((textBottom - textTop) / lineH));

  if (state.quiz.loading) {
    text('店主正在写你的性格侧写…', VW / 2, textTop + 40, {
      size: 12.5,
      color: C.sub,
      align: 'center'
    });
  } else {
    const lines = resultLines();
    state.pageCount = Math.max(1, Math.ceil(lines.length / perPage));
    const page = Math.min(r.page || 0, state.pageCount - 1);
    r.page = page;
    const start = page * perPage;
    let ty = textTop + 12;
    lines.slice(start, start + perPage).forEach(function (l) {
      if (l) text(l, 28, ty, { size: 13.5, color: C.ink });
      ty += lineH;
    });

    if (state.pageCount > 1) {
      const py = VH - 138;
      if (page > 0) {
        text('‹ 上一页', 28, py, { size: 11.5, color: C.primary });
        addHit(20, py - 16, 80, 30, function () {
          r.page = page - 1;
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
          r.page = page + 1;
          draw();
        });
      }
    }
  }

  if (state.quiz.error) {
    text(state.quiz.error + ' 先看本地结果，稍后可再测一次。', 28, VH - 132, {
      size: 10,
      color: '#A2937F'
    });
  }

  const bw = (VW - 48 - 12) / 2;
  button('再测一次', 24, VH - 92, bw, 46, {
    primary: true,
    size: 13.5,
    onTap: function () {
      state.quiz = { index: 0, answers: [], result: null, error: '', loading: false };
      state.screen = 'quiz';
      draw();
    }
  });
  button('回店门', 24 + bw + 12, VH - 92, bw, 46, {
    size: 13.5,
    onTap: function () {
      state.screen = 'home';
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

// ---------- 渲染与触控 ----------
function draw() {
  ctx.setTransform(DPR * scale, 0, 0, DPR * scale, 0, 0);
  if (state.screen === 'home') drawHome();
  else if (state.screen === 'lobby') drawLobby();
  else if (state.screen === 'chat') drawChat();
  else if (state.screen === 'quiz') drawQuiz();
  else if (state.screen === 'result') drawQuizResult();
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

draw();
console.log('[解忧馆] v3.0 启动，接口 ' + CFG.API_BASE);
