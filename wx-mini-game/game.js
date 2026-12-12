// 《心灵解忧馆》微信小游戏 · 单人叙事版
// 玩家是客人，推门进店后可以聊天、做国风MBTI（12 / 93 / 120 题）、做大五人格（现代版 / 国风版）、
// 写一封心事寄笺。所有画面用 canvas 2D 绘制，交互走 wx.* 触控与键盘接口，后端沿用同一套 HTTP 接口。
// 合规：只描述当下性格与情绪模式，不做命运、吉凶、未来预测，也不呈现排盘形态。
// 本文件不含任何密钥，接口地址见 config.js。

const gfx = require('./core/gfx');
const state = require('./core/state');
const chatScreen = require('./screens/chat');

const screens = {
  home: require('./screens/home'),
  lobby: require('./screens/lobby'),
  modes: require('./screens/modes'),
  chat: chatScreen,
  quiz: require('./screens/quiz'),
  result: require('./screens/result'),
  letter: require('./screens/letter'),
  letterSent: require('./screens/letter'),
  bfHub: require('./screens/bigfive'),
  bigfive: require('./screens/bigfive'),
  bigfiveResult: require('./screens/bigfive'),
  guofeng: require('./screens/guofeng'),
  guofengQuiz: require('./screens/guofeng'),
  guofengResult: require('./screens/guofeng')
};

// 新基础库优先用 getWindowInfo，老版本退回 getSystemInfoSync
const info = typeof wx.getWindowInfo === 'function' ? wx.getWindowInfo() : wx.getSystemInfoSync();
const DPR = Math.min(info.pixelRatio || 2, 3);
const VW = 375;
const scale = info.windowWidth / VW;

state.W = VW;
state.H = info.windowHeight / scale;
state.DPR = DPR;
state.TOP = Math.max((info.statusBarHeight || 20) / scale, 20) + 8;

const canvas = wx.createCanvas();
canvas.width = Math.round(info.windowWidth * DPR);
canvas.height = Math.round(info.windowHeight * DPR);
const ctx = canvas.getContext('2d');
gfx.init(ctx);

// 背景海报：首页店面整张铺满，其余页面共用同一张堂内背景
function loadBgImage(key, src) {
  const img = wx.createImage();
  img.onload = function () {
    state.img[key] = img;
    draw();
  };
  img.onerror = function () {
    console.warn('[解忧馆] 背景图加载失败：' + src);
  };
  img.src = src;
}

loadBgImage('home', 'assets/images/home-poster.jpg');
loadBgImage('lobby', 'assets/images/lobby-bg.jpg');

function draw() {
  ctx.setTransform(DPR * scale, 0, 0, DPR * scale, 0, 0);
  const screen = screens[state.screen] || screens.home;
  screen.draw(Date.now());
}

state.redraw = draw;

state.go = function (name) {
  state.screen = name;
  state.scrollY = 0;
  state.scrollMax = 0;
  state.drag = null;
  const screen = screens[name];
  if (screen && screen.enter) screen.enter();
  draw();
};

// ---------- 键盘 ----------
// 小游戏没有 input 组件，聊天与信笺统一唤起系统键盘，输入实时同步到绘制状态
function openKeyboard(field) {
  if (field !== 'chat' && field !== 'letter') return;
  const isChat = field === 'chat';
  const initial = isChat ? state.chatDraft : state.letter.draft;
  if (!wx.showKeyboard) return;
  try {
    wx.showKeyboard({
      defaultValue: initial,
      maxLength: isChat ? 60 : 300,
      multiple: !isChat,
      confirmHold: false,
      confirmType: isChat ? 'send' : 'done',
      success: function () {
        state.activeField = field;
        draw();
      },
      fail: function () {
        // 键盘不可用时仍可用快捷话术
      }
    });
  } catch (e) {
    // 忽略键盘异常
  }
}

function hideKeyboard() {
  try {
    if (wx.hideKeyboard) wx.hideKeyboard();
  } catch (e) {
    // 忽略
  }
}

function commitKeyboard(value, autoSend) {
  if (state.activeField === 'letter') {
    const typed = String(value == null ? '' : value);
    if (typed) state.letter.draft = typed.slice(0, 300);
    state.activeField = null;
    hideKeyboard();
    draw();
    return;
  }
  if (state.activeField !== 'chat') return;
  const textValue = String(value == null ? state.chatDraft : value).trim().slice(0, 60);
  state.activeField = null;
  state.chatDraft = textValue;
  hideKeyboard();
  if (autoSend && textValue) {
    chatScreen.send(textValue);
    return;
  }
  draw();
}

state.openKeyboard = openKeyboard;

if (wx.onKeyboardInput) {
  wx.onKeyboardInput(function (e) {
    if (state.activeField === 'letter') {
      state.letter.draft = String((e && e.value) || '').slice(0, 300);
      return;
    }
    if (state.activeField === 'chat') {
      state.chatDraft = String((e && e.value) || '').slice(0, 60);
    }
  });
}
if (wx.onKeyboardConfirm) {
  wx.onKeyboardConfirm(function (e) {
    commitKeyboard(e && e.value, true);
  });
}
if (wx.onKeyboardComplete) {
  wx.onKeyboardComplete(function (e) {
    if (state.activeField) commitKeyboard(e && e.value, false);
  });
}

// ---------- 触控 ----------
let touch = null;

function pointOf(e) {
  const t = (e && e.touches && e.touches[0]) || (e && e.changedTouches && e.changedTouches[0]);
  if (!t) return null;
  return { x: t.clientX / scale, y: t.clientY / scale };
}

wx.onTouchStart(function (e) {
  const p = pointOf(e);
  if (!p) return;
  const screen = screens[state.screen];
  touch = { x: p.x, y: p.y, startScroll: state.scrollY, moved: false, inChatList: false };
  if (screen && screen.startDrag && screen.startDrag(p.x, p.y)) {
    touch.inChatList = true;
  }
});

wx.onTouchMove(function (e) {
  const p = pointOf(e);
  if (!p || !touch) return;
  const dy = p.y - touch.y;
  if (Math.abs(dy) > 6) touch.moved = true;
  if (touch.inChatList) {
    chatScreen.dragTo(p.y);
    return;
  }
  if (touch.moved && state.scrollMax > 0) {
    state.scrollY = Math.min(Math.max(touch.startScroll - dy, 0), state.scrollMax);
  }
});

wx.onTouchEnd(function (e) {
  const screen = screens[state.screen];
  if (touch) {
    if (touch.inChatList) {
      chatScreen.endDrag();
    } else if (!touch.moved) {
      const p = pointOf(e) || touch;
      const hit = gfx.hitTest(p.x, p.y, state.scrollY);
      touch = null;
      if (hit) {
        hit.fn();
        draw();
        return;
      }
    }
  }
  touch = null;
  if (screen) draw();
});

if (wx.onTouchCancel) {
  wx.onTouchCancel(function () {
    if (touch && touch.inChatList) chatScreen.endDrag();
    touch = null;
  });
}

// ---------- 渲染循环 ----------
// 宫灯一直在摆，用固定节奏重绘；隐藏到后台时停掉，回来再续上
const raf =
  typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame
    : function (cb) {
        return setTimeout(function () {
          cb(Date.now());
        }, 33);
      };

let running = false;
let lastDrawAt = 0;

function tick() {
  if (!running) return;
  raf(tick);
  const now = Date.now();
  if (now - lastDrawAt < 32) return;
  lastDrawAt = now;
  draw();
}

function startLoop() {
  if (running) return;
  running = true;
  raf(tick);
}

function stopLoop() {
  running = false;
}

if (wx.onHide) wx.onHide(stopLoop);
if (wx.onShow)
  wx.onShow(function () {
    startLoop();
    draw();
  });

draw();
startLoop();
console.log('[心灵解忧馆] 小游戏启动');
