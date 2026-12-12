// 大堂：店主守灯人、开场白卡、四个入口（聊天 / 国风MBTI / 大五人格 / 心事寄笺）。

const gfx = require('../core/gfx');
const lantern = require('../core/lantern');
const logic = require('../core/logic');
const state = require('../core/state');
const content = require('../content');

const C = gfx.C;

function drawEntry(y, item) {
  const W = state.W;
  const x = 24;
  const w = W - 48;
  const h = 80;
  gfx.card(x, y, w, h, 18);
  gfx.rr(x + 16, y + h / 2 - 15, 30, 30, 9);
  gfx.getCtx().fillStyle = item.color;
  gfx.getCtx().fill();
  gfx.text(item.icon, x + 31, y + h / 2, {
    size: 13.5,
    weight: 'bold',
    color: '#FFFFFF',
    align: 'center',
    baseline: 'middle'
  });
  gfx.text(item.title, x + 58, y + h / 2 - 8, { size: 16.5, weight: 'bold' });
  gfx.text(item.desc, x + 58, y + h / 2 + 11, { size: 11.5, color: C.sub });
  gfx.text('›', x + w - 22, y + h / 2 + 1, { size: 22, color: C.sub, align: 'center', baseline: 'middle' });
  gfx.addHit(x, y, w, h, item.onTap);
  return y + h + 10;
}

function drawLobby(now) {
  const W = state.W;
  const TOP = state.TOP;
  lantern.drawBackdrop(state, now);
  gfx.beginFrame();
  gfx.clipScroll(state);

  let y = TOP + 6;
  gfx.avatar(52, y + 24, 24, C.primaryDark, '店');
  gfx.text('店主 · 守灯人', 84, y + 20, { size: 15.5, weight: 'bold' });
  gfx.text('正在等你开口', 84, y + 38, { size: 11, color: C.sub });
  y += 52;

  const greeting = gfx.wrap(content.LOBBY_GREETING, W - 48 - 36, 13.5);
  const gh = greeting.length * 22 + 26;
  y += 8;
  gfx.card(24, y, W - 48, gh, 18, { borderColor: 'rgba(183, 138, 46, 0.16)' });
  greeting.forEach(function (l, i) {
    gfx.text(l, 42, y + 25 + i * 22, { size: 13.5, color: C.ink });
  });
  y += gh + 12;

  y = drawEntry(y, {
    title: '聊聊天',
    desc: '说说今天，店主听着',
    icon: '聊',
    color: C.primary,
    onTap: function () {
      state.go('chat');
    }
  });
  y = drawEntry(y, {
    title: '国风MBTI',
    desc: '12 / 93 / 120 题，选一个深度',
    icon: '测',
    color: C.gold,
    onTap: function () {
      state.go('modes');
    }
  });
  y = drawEntry(y, {
    title: '大五人格',
    desc: logic.bigFiveEntryDesc(),
    icon: '五',
    color: C.green,
    onTap: function () {
      state.go('bfHub');
    }
  });
  y = drawEntry(y, {
    title: '心事寄笺',
    desc: '把难开口的事写下来，投入信箱',
    icon: '笺',
    color: C.purple,
    onTap: function () {
      state.letter.draft = '';
      state.letter.tag = 0;
      state.go('letter');
    }
  });

  gfx.text('想聊就聊，想写就写，不想说也能坐一会儿', W / 2, y + 14, {
    size: 10.5,
    color: C.sub,
    align: 'center'
  });
  y += 28;

  gfx.button('回店门', 24, y, W - 48, 52, {
    onTap: function () {
      state.go('home');
    }
  });
  y += 52 + 20;

  gfx.endScroll(state, y);
};

module.exports = { draw: drawLobby };
