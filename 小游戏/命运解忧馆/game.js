// 《命运解忧馆》v2.1 · 单人叙事版
// 玩家是客人；店主由服务端 LLM 扮演；「看看自己」用紫微十二宫作性格意象的国风外壳。
// 合规：只描述当下性格与情绪模式，不做命运、吉凶、未来预测。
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
  form: { birthDate: '', timeIndex: -1, gender: '女', question: '' },
  formTip: '',
  reading: { text: '', chart: null, page: 0, error: '' },
  pageCount: 1
};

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
function cycleFallback(field) {
  if (field === 'chat') return;
  if (field === 'birthDate') {
    const i = DATA.DATE_PRESETS.indexOf(state.form.birthDate);
    state.form.birthDate = DATA.DATE_PRESETS[(i + 1) % DATA.DATE_PRESETS.length];
  } else {
    const i = DATA.QUICK_ZIWEI.indexOf(state.form.question);
    state.form.question = DATA.QUICK_ZIWEI[(i + 1) % DATA.QUICK_ZIWEI.length];
  }
  draw();
}

function openKeyboard(field) {
  const initial =
    field === 'birthDate'
      ? state.form.birthDate
      : field === 'chat'
        ? state.chatDraft
        : state.form.question;
  if (!tt.showKeyboard) {
    cycleFallback(field);
    return;
  }
  try {
    tt.showKeyboard({
      defaultValue: initial,
      maxLength: field === 'birthDate' ? 10 : 60,
      multiple: false,
      confirmHold: true,
      confirmType: 'done',
      success: function () {
        state.activeField = field;
        state.draft = initial;
        draw();
      },
      fail: function () {
        cycleFallback(field);
      }
    });
  } catch (e) {
    cycleFallback(field);
  }
}

function commitKeyboard(value) {
  const field = state.activeField;
  if (!field) return;
  state.activeField = null;
  const v = String(value == null ? state.draft : value);
  if (field === 'birthDate') state.form.birthDate = v.trim().slice(0, 10);
  if (field === 'question') state.form.question = v.trim().slice(0, 60);
  if (field === 'chat') state.chatDraft = v.trim().slice(0, 120);
  try {
    if (tt.hideKeyboard) tt.hideKeyboard();
  } catch (e) {
    // 忽略键盘关闭异常
  }
  draw();
}

if (tt.onKeyboardInput) {
  tt.onKeyboardInput(function (e) {
    state.draft = e.value || '';
    draw();
  });
}
if (tt.onKeyboardConfirm) {
  tt.onKeyboardConfirm(function (e) {
    commitKeyboard(e.value);
  });
}
if (tt.onKeyboardComplete) {
  tt.onKeyboardComplete(function (e) {
    if (state.activeField) commitKeyboard(e.value);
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
      if (!state.messages.length) {
        state.messages.push({ role: 'assistant', content: DATA.LOBBY_GREETING });
      }
      draw();
    }
  );
  drawEntry('看看自己', '用一张国风星盘，聊聊你的性格底色', 'ziwei', entryY + 100, function () {
    state.screen = 'ziwei';
    state.formTip = '';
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
  ctx.moveTo(20, TOP + 40);
  ctx.lineTo(VW - 20, TOP + 40);
  ctx.stroke();

  const areaTop = TOP + 52;
  const areaBottom = VH - 150;

  // 从底部往上排最近的若干条
  let cursor = areaBottom;
  const shown = [];
  for (let i = state.messages.length - 1; i >= 0; i--) {
    const msg = state.messages[i];
    const isMe = msg.role === 'user';
    const isSys = msg.role === 'system';
    const lines = bubbleLines(msg.content, isMe);
    const h = lines.length * 20 + (isSys ? 16 : 22);
    if (cursor - h < areaTop) break;
    shown.unshift({ msg: msg, lines: lines, h: h, isMe: isMe, isSys: isSys, bottom: cursor });
    cursor -= h + 10;
  }

  shown.forEach(function (item) {
    const y = item.bottom - item.h;
    if (item.isSys) {
      text(item.lines[0] || '', VW / 2, y + 14, {
        size: 11,
        color: C.sub,
        align: 'center'
      });
      return;
    }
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
  });

  if (state.busy) {
    const dots = ['·', '··', '···'][Math.floor(Date.now() / 400) % 3];
    ctx.fillStyle = C.card;
    rr(20, areaBottom - 34, 92, 32, 14);
    ctx.fill();
    text('店主在想 ' + dots, 33, areaBottom - 13, { size: 11.5, color: C.sub });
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

  const draft = state.activeField === 'chat' ? state.draft : state.chatDraft;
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
      sendChat(state.chatDraft);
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
  state.busy = true;
  draw();

  const history = state.messages
    .filter(function (m) {
      return m.role === 'user' || m.role === 'assistant';
    })
    .slice(-8);

  apiPost('/api/chat', { messages: history }, function (err, d) {
    state.busy = false;
    if (err) {
      // 不让原始网络错误出现在聊天里，用店主口吻兜底
      state.messages.push({ role: 'assistant', content: offlineReply(content) });
    } else {
      state.messages.push({ role: 'assistant', content: d.reply });
    }
    draw();
  });
}

// ---------- 页面：性格星图信息 ----------
function drawZiwei() {
  clearHits();
  background();

  text('‹', 18, TOP + 24, { size: 26, color: C.ink });
  addHit(10, TOP + 2, 40, 40, function () {
    state.screen = 'lobby';
    draw();
  });
  text('看看自己', VW / 2, TOP + 18, {
    size: 15,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });

  text('告诉店主你的出生信息，我替你描一张性格星图', 24, TOP + 54, {
    size: 12,
    color: C.sub
  });

  // 生日
  text('阳历生日', 24, TOP + 86, { size: 11.5, color: C.sub });
  const dateY = TOP + 94;
  drawField(
    state.activeField === 'birthDate' ? state.draft : state.form.birthDate,
    '如 1995-08-17',
    dateY,
    function () {
      openKeyboard('birthDate');
    }
  );

  const exW = pillWidth('用示例生日', 10);
  pill('用示例生日', VW - 24 - exW, TOP + 70, {
    size: 10,
    h: 22,
    bg: '#FFF3D9',
    color: '#8A6414'
  });
  addHit(VW - 24 - exW, TOP + 70, exW, 22, function () {
    state.form.birthDate = DATA.DATE_PRESETS[0];
    draw();
  });

  // 时辰
  text('出生时辰', 24, TOP + 168, { size: 11.5, color: C.sub });
  const chipW = (VW - 48 - 5 * 7) / 6;
  DATA.SHICHEN.forEach(function (name, i) {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const x = 24 + col * (chipW + 7);
    const y = TOP + 178 + row * 46;
    const active = state.form.timeIndex === i;
    ctx.fillStyle = active ? C.primary : C.card;
    rr(x, y, chipW, 38, 10);
    ctx.fill();
    if (!active) {
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 1;
      rr(x + 0.5, y + 0.5, chipW - 1, 37, 10);
      ctx.stroke();
    }
    text(name, x + chipW / 2, y + 17, {
      size: 13,
      color: active ? '#FFFFFF' : C.ink,
      weight: 'bold',
      align: 'center'
    });
    text(DATA.SHICHEN_RANGE[i], x + chipW / 2, y + 31, {
      size: 8.5,
      color: active ? '#FFF3E8' : C.sub,
      align: 'center'
    });
    addHit(x, y, chipW, 38, function () {
      state.form.timeIndex = i;
      draw();
    });
  });

  // 性别
  text('性别', 24, TOP + 278, { size: 11.5, color: C.sub });
  ['女', '男'].forEach(function (g, i) {
    const x = 24 + i * 76;
    const y = TOP + 288;
    const active = state.form.gender === g;
    ctx.fillStyle = active ? C.primary : C.card;
    rr(x, y, 68, 34, 10);
    ctx.fill();
    if (!active) {
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 1;
      rr(x + 0.5, y + 0.5, 67, 33, 10);
      ctx.stroke();
    }
    text(g, x + 34, y + 24, {
      size: 13,
      color: active ? '#FFFFFF' : C.ink,
      align: 'center'
    });
    addHit(x, y, 68, 34, function () {
      state.form.gender = g;
      draw();
    });
  });

  // 想问的事
  text('想问的事（可留空）', 24, TOP + 344, { size: 11.5, color: C.sub });
  drawField(
    state.activeField === 'question' ? state.draft : state.form.question,
    '如：最近工作有点迷茫',
    TOP + 352,
    function () {
      openKeyboard('question');
    }
  );

  let qx = 24;
  DATA.QUICK_ZIWEI.forEach(function (q) {
    const w = pillWidth(q, 10);
    if (qx + w > VW - 24) return;
    pill(q, qx, TOP + 406, { size: 10, h: 24, bg: C.chip, color: C.sub });
    addHit(qx, TOP + 406, w, 24, function () {
      state.form.question = q;
      draw();
    });
    qx += w + 7;
  });

  if (state.formTip) {
    text(state.formTip, 24, TOP + 444, { size: 11, color: C.danger });
  }

  button('请店主看看', 24, TOP + 458, VW - 48, 52, {
    primary: true,
    disabled: state.busy,
    onTap: submitZiwei
  });

  const notes = wrap(
    '星图由开源库 iztro 在服务端生成，只作国风性格意象参考。' + DATA.DISCLAIMER,
    VW - 48,
    9.5
  );
  let ny = VH - 56;
  notes.slice(-3).forEach(function (l, i) {
    text(l, VW / 2, ny - (notes.slice(-3).length - 1 - i) * 12, {
      size: 9.5,
      color: '#A2937F',
      align: 'center'
    });
  });
}

function drawField(value, placeholder, y, onTap) {
  const h = 42;
  ctx.fillStyle = C.card;
  rr(24, y, VW - 48, h, 12);
  ctx.fill();
  ctx.strokeStyle = state.activeField ? C.primary : C.line;
  ctx.lineWidth = 1;
  rr(24.5, y + 0.5, VW - 49, h - 1, 12);
  ctx.stroke();
  text(value || placeholder, 38, y + 26, {
    size: 13,
    color: value ? C.ink : '#A99C8D'
  });
  addHit(24, y, VW - 48, h, onTap);
}

function submitZiwei() {
  if (state.busy) return;
  const f = state.form;
  if (!/^\d{4}-\d{1,2}-\d{1,2}$/.test(f.birthDate)) {
    state.formTip = '请先填写阳历生日，如 1995-08-17';
    draw();
    return;
  }
  if (f.timeIndex < 0) {
    state.formTip = '请选择出生时辰';
    draw();
    return;
  }
  state.formTip = '';
  state.busy = true;
  state.reading = { text: '', chart: null, page: 0, error: '' };
  state.screen = 'reading';
  draw();

  apiPost(
    '/api/ziwei',
    {
      birthDate: f.birthDate,
      timeIndex: f.timeIndex,
      gender: f.gender,
      question: f.question
    },
    function (err, d) {
      state.busy = false;
      if (err) {
        state.reading.error = err.message;
      } else {
        state.reading.text = d.reply;
        state.reading.chart = d.chart;
        state.reading.page = 0;
      }
      draw();
    }
  );
}

// ---------- 页面：性格解读 ----------
function readingLines() {
  const out = [];
  String(state.reading.text || '')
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

function drawReading() {
  clearHits();
  background();

  text('星盘里的你', VW / 2, TOP + 26, {
    size: 16,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });

  const chart = state.reading.chart;
  if (chart) {
    const ming = (chart.palaces || []).find(function (p) {
      return p.name === '命宫';
    }) || {};
    const major = (ming.major || []).join('、') || '主星不显';
    const chips = [
      '主宫 · ' + (ming.earthlyBranch || '-'),
      '主星意象 · ' + major
    ];
    let cx = 24;
    chips.forEach(function (c) {
      const w = pillWidth(c, 10);
      if (cx + w > VW - 24) return;
      pill(c, cx, TOP + 42, { size: 10, h: 24, bg: '#FFF3D9', color: '#8A6414' });
      cx += w + 6;
    });
  }

  const textTop = TOP + 80;
  const textBottom = VH - 150;
  const lineH = 22;
  const perPage = Math.max(6, Math.floor((textBottom - textTop) / lineH));

  if (state.busy) {
    text('正在描你的性格星图…', VW / 2, (textTop + textBottom) / 2, {
      size: 13,
      color: C.sub,
      align: 'center'
    });
  } else if (state.reading.error) {
    const errLines = wrap(state.reading.error + ' 点下面的「再试一次」就好。', VW - 56, 12.5);
    errLines.forEach(function (l, i) {
      text(l, 28, textTop + 28 + i * 21, { size: 12.5, color: C.sub });
    });
  } else {
    const lines = readingLines();
    state.pageCount = Math.max(1, Math.ceil(lines.length / perPage));
    const page = Math.min(state.reading.page, state.pageCount - 1);
    const start = page * perPage;
    let ty = textTop + 12;
    lines.slice(start, start + perPage).forEach(function (l) {
      if (l) text(l, 28, ty, { size: 13.5, color: C.ink });
      ty += lineH;
    });

    // 分页
    if (state.pageCount > 1) {
      const py = VH - 138;
      if (page > 0) {
        text('‹ 上一页', 28, py, { size: 11.5, color: C.primary });
        addHit(20, py - 16, 80, 30, function () {
          state.reading.page = page - 1;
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
          state.reading.page = page + 1;
          draw();
        });
      }
    }
  }

  const bw = (VW - 48 - 12) / 2;
  const retry = !state.busy && !!state.reading.error;
  button(retry ? '再试一次' : '再聊一句', 24, VH - 92, bw, 46, {
    primary: true,
    size: 13.5,
    disabled: state.busy,
    onTap: retry
      ? submitZiwei
      : function () {
          state.screen = 'chat';
          if (!state.messages.length) {
            state.messages.push({
              role: 'assistant',
              content: '刚描完你的星图。想接着聊哪一段？'
            });
          }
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
  else if (state.screen === 'ziwei') drawZiwei();
  else if (state.screen === 'reading') drawReading();
}

tt.onTouchStart(function (e) {
  const t = e.touches && e.touches[0];
  if (!t) return;
  // 防抖：部分宿主会重复派发同一次点击，250ms 内只处理一次
  const now = Date.now();
  if (now - lastTapAt < 250) return;
  lastTapAt = now;
  const x = t.clientX / scale;
  const y = t.clientY / scale;
  for (let i = hits.length - 1; i >= 0; i--) {
    const b = hits[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      b.fn();
      return;
    }
  }
});

draw();
console.log('[解忧馆] v2.1 启动，接口 ' + CFG.API_BASE);
