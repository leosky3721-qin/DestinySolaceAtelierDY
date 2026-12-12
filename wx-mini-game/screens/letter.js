// 心事寄笺：一张带竖线与横格的宣纸，写完投入信箱，只留在本机（聊天时会带上最近几封）。

const gfx = require('../core/gfx');
const lantern = require('../core/lantern');
const logic = require('../core/logic');
const state = require('../core/state');
const content = require('../content');

const C = gfx.C;
const LETTER_TAGS = ['焦虑', '离合', '得失', '疑己', '家事'];

function submit() {
  const text = state.letter.draft.trim();
  if (!text) {
    wx.showToast({ title: '写一句也可以', icon: 'none' });
    return;
  }
  const tag = LETTER_TAGS[state.letter.tag] || '';
  logic.pushLetter(tag, text);
  state.letter.sentTag = tag;
  state.go('letterSent');
}

function drawLetter(now) {
  const W = state.W;
  const H = state.H;
  const TOP = state.TOP;
  lantern.drawBackdrop(state, now);
  gfx.beginFrame();

  gfx.text('‹', 20, TOP + 26, { size: 26, color: C.ink });
  gfx.addHit(8, TOP + 2, 46, 40, function () {
    state.go('lobby');
  });
  gfx.text('心事寄笺', W / 2, TOP + 22, { size: 20, weight: 'bold', align: 'center', spacing: 3 });
  gfx.text('难以启齿之事，可寄于此笺', W / 2, TOP + 42, { size: 11, color: C.sub, align: 'center' });

  const paperX = 24;
  const paperW = W - 48;
  const paperY = TOP + 58;
  const paperBottom = H - 168;
  const paperH = Math.max(220, paperBottom - paperY);
  const ctx = gfx.getCtx();

  ctx.fillStyle = '#FDF8EE';
  gfx.rr(paperX, paperY, paperW, paperH, 4);
  ctx.fill();
  ctx.strokeStyle = '#E6D6C0';
  ctx.lineWidth = 1;
  gfx.rr(paperX + 0.5, paperY + 0.5, paperW - 1, paperH - 1, 4);
  ctx.stroke();

  const textTop = paperY + 52;
  const textBottom = paperY + paperH - 48;

  ctx.save();
  ctx.beginPath();
  ctx.rect(paperX, paperY, paperW, paperH);
  ctx.clip();
  // 横格
  ctx.strokeStyle = 'rgba(164, 127, 78, 0.10)';
  for (let ly = textTop; ly < textBottom + 22; ly += 22) {
    ctx.beginPath();
    ctx.moveTo(paperX + 8, ly + 6);
    ctx.lineTo(paperX + paperW - 8, ly + 6);
    ctx.stroke();
  }
  // 左侧竖线
  ctx.strokeStyle = 'rgba(196, 106, 63, 0.22)';
  ctx.beginPath();
  ctx.moveTo(paperX + 14, paperY + 12);
  ctx.lineTo(paperX + 14, paperY + paperH - 12);
  ctx.stroke();
  ctx.restore();

  gfx.text('我想倾诉的事', W / 2, paperY + 34, {
    size: 15,
    weight: 'bold',
    align: 'center',
    spacing: 2
  });

  const draft = state.letter.draft;
  const lines = draft ? gfx.wrap(draft, paperW - 34, 13.5) : [];
  ctx.save();
  ctx.beginPath();
  ctx.rect(paperX + 6, textTop - 16, paperW - 12, textBottom - textTop + 16);
  ctx.clip();
  if (lines.length) {
    lines.forEach(function (l, i) {
      gfx.text(l, paperX + 20, textTop + i * 22, { size: 13.5, color: C.ink });
    });
  } else {
    gfx.text('此处可写心事，不必成章，亦不必有理……', paperX + 20, textTop, {
      size: 12.5,
      color: '#B9A894'
    });
  }
  ctx.restore();

  gfx.addHit(paperX, paperY, paperW, paperH, function () {
    state.openKeyboard('letter');
  });

  // 五个标签
  let tx = paperX + 16;
  const tagY = paperY + paperH - 36;
  LETTER_TAGS.forEach(function (tag, i) {
    const w = gfx.pillWidth(tag, 11) + 2;
    const on = state.letter.tag === i;
    gfx.getCtx().fillStyle = on ? '#E8A06A' : 'rgba(255, 253, 250, 0.85)';
    gfx.rr(tx, tagY, w, 25, 5);
    gfx.getCtx().fill();
    gfx.getCtx().strokeStyle = on ? '#D98B50' : '#E2D2BC';
    gfx.getCtx().lineWidth = 1;
    gfx.rr(tx + 0.5, tagY + 0.5, w - 1, 24, 5);
    gfx.getCtx().stroke();
    gfx.text(tag, tx + w / 2, tagY + 13, {
      size: 11,
      weight: on ? 'bold' : 'normal',
      color: on ? '#FFFFFF' : C.sub,
      align: 'center',
      baseline: 'middle'
    });
    gfx.addHit(tx, tagY - 4, w, 33, function () {
      state.letter.tag = i;
    });
    tx += w + 7;
  });

  // 投入信箱
  const btnY = H - 148;
  const g = ctx.createLinearGradient(0, btnY, 0, btnY + 50);
  g.addColorStop(0, '#D07A45');
  g.addColorStop(1, '#B95F31');
  ctx.fillStyle = g;
  gfx.rr(24, btnY, W - 48, 50, 25);
  ctx.fill();
  gfx.text('投入信箱', W / 2, btnY + 25, {
    size: 15,
    weight: 'bold',
    color: '#FFFFFF',
    align: 'center',
    baseline: 'middle',
    spacing: 4
  });
  gfx.addHit(24, btnY, W - 48, 50, submit);

  gfx.text('信只留在本机；和店主聊天时，最近几封会一并带上', W / 2, H - 78, {
    size: 9.5,
    color: C.faint,
    align: 'center'
  });

  const dis = gfx.wrap(content.DISCLAIMER, W - 48, 9.5);
  dis.forEach(function (l, i) {
    gfx.text(l, W / 2, H - 56 + i * 12, { size: 9.5, color: C.sub, align: 'center' });
  });
}

function drawLetterSent(now) {
  const W = state.W;
  const H = state.H;
  const TOP = state.TOP;
  lantern.drawBackdrop(state, now);
  gfx.beginFrame();

  const cy = TOP + 90;
  gfx.getCtx().fillStyle = C.primaryDark;
  gfx.getCtx().beginPath();
  gfx.getCtx().arc(W / 2, cy, 33, 0, Math.PI * 2);
  gfx.getCtx().fill();
  gfx.text('信', W / 2, cy + 1, {
    size: 24,
    weight: 'bold',
    color: '#FFFFFF',
    align: 'center',
    baseline: 'middle'
  });

  gfx.text('信已投入信箱', W / 2, cy + 68, { size: 19, weight: 'bold', align: 'center' });
  const body = gfx.wrap(
    '关于「' + state.letter.sentTag + '」的心事，已经替你收好。写出来，本身就是一种安放。',
    W - 72,
    13
  );
  body.forEach(function (l, i) {
    gfx.text(l, W / 2, cy + 100 + i * 23, { size: 13, color: C.ink, align: 'center' });
  });
  gfx.text('这封信留在本机；和店主聊天时，最近几封会一并带上。', W / 2, cy + 100 + body.length * 23 + 16, {
    size: 10,
    color: C.faint,
    align: 'center'
  });

  const half = (W - 48 - 12) / 2;
  const btnY = H - 116;
  gfx.button('再写一封', 24, btnY, half, 46, {
    primary: true,
    size: 13.5,
    onTap: function () {
      state.letter.draft = '';
      state.letter.tag = 0;
      state.go('letter');
    }
  });
  gfx.button('回大堂', 24 + half + 12, btnY, half, 46, {
    size: 13.5,
    onTap: function () {
      state.go('lobby');
    }
  });

  const dis = gfx.wrap(content.DISCLAIMER, W - 48, 9.5);
  dis.forEach(function (l, i) {
    gfx.text(l, W / 2, H - 56 + i * 12, { size: 9.5, color: C.sub, align: 'center' });
  });
}

module.exports = {
  draw: function (now) {
    if (state.screen === 'letterSent') drawLetterSent(now);
    else drawLetter(now);
  }
};
