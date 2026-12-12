// 大五人格：入口页（现代版 / 国风版）、20 题五级同意度问卷、五维雷达图结果。

const gfx = require('../core/gfx');
const lantern = require('../core/lantern');
const logic = require('../core/logic');
const state = require('../core/state');
const content = require('../content');
const BF = require('../bigfive');

const C = gfx.C;

function launch() {
  state.bf.index = 0;
  state.bf.answers = [];
  state.bf.result = null;
  state.bf.startAt = Date.now();
  state.go('bigfive');
}

function answer(value) {
  const bf = state.bf;
  bf.answers[bf.index] = value;
  if (bf.index < BF.BF_QUESTIONS.length - 1) {
    bf.index += 1;
    state.redraw();
    return;
  }
  submit();
}

function prev() {
  const bf = state.bf;
  if (bf.index <= 0) return;
  bf.index -= 1;
  bf.answers[bf.index] = 0;
  state.redraw();
}

function submit() {
  const answers = state.bf.answers.slice(0, BF.BF_QUESTIONS.length);
  const seconds = state.bf.startAt ? Math.round((Date.now() - state.bf.startAt) / 1000) : 0;
  const duration = Math.max(1, seconds);
  const result = BF.computeBigFive(answers);
  const savedAt = Date.now();
  logic.saveBigFive({
    dims: result.dims,
    summary: result.summary,
    topName: result.topName,
    lowName: result.lowName,
    duration: duration,
    savedAt: savedAt
  });
  state.bf.result = {
    dims: result.dims,
    summary: result.summary,
    topName: result.topName,
    duration: duration,
    savedAt: savedAt
  };
  state.go('bigfiveResult');
}

function showSaved() {
  const saved = logic.readSavedBigFive();
  if (!saved) return;
  state.bf.result = {
    dims: saved.dims,
    summary: saved.summary,
    topName: saved.topName,
    duration: saved.duration,
    savedAt: saved.savedAt
  };
  state.go('bigfiveResult');
}

function drawHub(now) {
  const W = state.W;
  const TOP = state.TOP;
  lantern.drawBackdrop(state, now);
  gfx.beginFrame();
  gfx.clipScroll(state);

  gfx.text('‹', 20, TOP + 22, { size: 26, color: C.ink });
  gfx.addHit(8, TOP - 2, 46, 40, function () {
    state.go('lobby');
  });
  gfx.text('选择大五版本', W / 2, TOP + 18, { size: 15, weight: 'bold', align: 'center' });
  gfx.text('现代版看五个维度，国风版按生辰定日主', W / 2, TOP + 40, {
    size: 10.5,
    color: C.faint,
    align: 'center'
  });

  const modern = logic.readSavedBigFive();
  const gf = logic.readSavedGuofeng();
  const cards = [
    {
      name: '现代版大五人格',
      tag: '20 题',
      hint: '五个维度各四题，结果用雷达图看长短板',
      last: modern ? '上次：' + modern.topName + '最高 · ' + logic.formatSavedAt(modern.savedAt) : '还没测过',
      saved: !!modern,
      open: launch,
      view: showSaved
    },
    {
      name: '国风版大五人格',
      tag: '日主 · 20 题',
      hint: '按生辰定日主，十天干对应十种气质，再答 20 题看五行强弱',
      last: gf ? '上次：' + gf.stemName + ' · ' + logic.formatSavedAt(gf.savedAt) : '还没测过',
      saved: !!gf,
      open: function () {
        require('./guofeng').form();
      },
      view: function () {
        require('./guofeng').showSaved();
      }
    }
  ];

  let y = TOP + 58;
  cards.forEach(function (c) {
    const hintLines = gfx.wrap(c.hint, W - 80, 12);
    const cardH = 22 + 18 + 8 + hintLines.length * 18 + 16 + (c.saved ? 28 : 0) + 12;
    gfx.card(24, y, W - 48, cardH, 18);
    gfx.text(c.name, 40, y + 30, { size: 16, weight: 'bold' });
    gfx.text(c.tag, W - 40, y + 30, { size: 11, weight: 'bold', color: C.primary, align: 'right' });
    hintLines.forEach(function (l, i) {
      gfx.text(l, 40, y + 48 + i * 18, { size: 12, color: C.sub });
    });
    let cy = y + 48 + hintLines.length * 18;
    gfx.text(c.last, 40, cy + 8, { size: 10, color: C.faint });
    cy += 16;
    if (c.saved) {
      gfx.text('查看上次结果 ›', 40, cy + 14, { size: 11.5, weight: 'bold', color: C.primary });
      gfx.addHit(32, cy - 4, 132, 30, c.view);
    }
    gfx.addHit(24, y, W - 48, cardH, c.open);
    y += cardH + 14;
  });

  const dis = gfx.wrap(content.DISCLAIMER, W - 48, 9.5);
  y = Math.max(y, state.H - dis.length * 13 - 30);
  dis.forEach(function (l, i) {
    gfx.text(l, W / 2, y + i * 13, { size: 9.5, color: C.sub, align: 'center' });
  });
  y += dis.length * 13 + 26;
  gfx.endScroll(state, y);
}

function drawQuiz(now) {
  const W = state.W;
  const TOP = state.TOP;
  const bf = state.bf;
  const total = BF.BF_QUESTIONS.length;
  const q = BF.BF_QUESTIONS[bf.index] || BF.BF_QUESTIONS[0];

  lantern.drawBackdrop(state, now);
  gfx.beginFrame();
  gfx.clipScroll(state);

  gfx.text('‹', 20, TOP + 22, { size: 26, color: C.ink });
  gfx.addHit(8, TOP - 2, 46, 40, function () {
    state.go('bfHub');
  });
  gfx.text('大五人格', W / 2, TOP + 18, { size: 15, weight: 'bold', align: 'center' });

  let y = TOP + 46;
  gfx.text('第 ' + (bf.index + 1) + ' / ' + total + ' 题', 24, y, { size: 11.5, color: C.sub });
  y += 10;
  gfx.progress(24, y, W - 48, Math.max(0.05, (bf.index + 1) / total));
  y += 26;

  const qLines = gfx.wrap(q.text, W - 48 - 64, 16.5, 'bold');
  const cardH = Math.max(110, qLines.length * 28 + 62);
  gfx.card(24, y, W - 48, cardH, 18);
  qLines.forEach(function (l, i) {
    gfx.text(l, 48, y + 42 + i * 28, { size: 16.5, weight: 'bold', color: C.ink });
  });
  gfx.text('没有对错，选更接近你日常状态的那个', 48, y + cardH - 20, { size: 10.5, color: C.faint });
  y += cardH + 14;

  BF.BF_OPTIONS.forEach(function (opt) {
    const h = 48;
    gfx.strip(24, y, W - 48, h, 12);
    gfx.stars(24 + 74, y + h / 2, 5, 12, 4.6, opt.value, '#E7DACB');
    gfx.text(opt.label, 24 + 122, y + h / 2, {
      size: 13,
      color: C.ink,
      baseline: 'middle'
    });
    gfx.addHit(24, y, W - 48, h, function () {
      answer(opt.value);
    });
    y += h + 10;
  });

  y += 8;
  if (bf.index > 0) {
    gfx.text('‹ 上一题', 24, y, { size: 11.5, color: C.sub });
    gfx.addHit(16, y - 18, 84, 34, prev);
  }
  const answered = bf.answers.filter(function (a) {
    return a > 0;
  }).length;
  gfx.text('已答 ' + answered + ' 题', W - 24, y, { size: 10.5, color: C.faint, align: 'right' });
  y += 18;

  const dis = gfx.wrap(content.DISCLAIMER, W - 48, 9.5);
  dis.forEach(function (l, i) {
    gfx.text(l, W / 2, y + i * 13, { size: 9.5, color: C.sub, align: 'center' });
  });
  y += dis.length * 13 + 24;
  gfx.endScroll(state, y);
}

function drawDimRows(dims, y) {
  const W = state.W;
  dims.forEach(function (d) {
    gfx.text(d.name, 24, y + 12, { size: 13.5, weight: 'bold' });
    gfx.levelTag(d.level, 24 + gfx.measure(d.name, 13.5, 'bold') + 8, y, d.levelKey);
    gfx.text(d.pct + '%', W - 24, y + 12, { size: 11, color: C.sub, align: 'right' });
    gfx.getCtx().fillStyle = C.track;
    gfx.rr(24, y + 20, W - 48, 5, 2.5);
    gfx.getCtx().fill();
    gfx.getCtx().fillStyle = d.levelKey === 'high' ? C.primary : d.levelKey === 'mid' ? C.gold : C.placeholder;
    gfx.rr(24, y + 20, Math.max(2, ((W - 48) * d.pct) / 100), 5, 2.5);
    gfx.getCtx().fill();
    const lines = gfx.wrap(d.desc, W - 48, 11.5);
    lines.forEach(function (l, i) {
      gfx.text(l, 24, y + 44 + i * 19, { size: 11.5, color: C.sub });
    });
    y += 44 + lines.length * 19 + 14;
  });
  return y;
}

function drawResult(now) {
  const W = state.W;
  const TOP = state.TOP;
  const r = state.bf.result;
  if (!r) {
    state.go('bfHub');
    return;
  }

  lantern.drawBackdrop(state, now);
  gfx.beginFrame();
  gfx.clipScroll(state);

  gfx.text('‹', 20, TOP + 22, { size: 26, color: C.ink });
  gfx.addHit(8, TOP - 2, 46, 40, function () {
    state.go('bfHub');
  });

  let y = TOP + 16;
  gfx.text('你的五维性格底色', W / 2, y, { size: 12.5, color: C.sub, align: 'center' });
  y += 30;
  gfx.text(r.topName + '最突出', W / 2, y, { size: 21, weight: 'bold', color: C.primary, align: 'center' });
  y += 18;
  gfx.text('大五人格 · 用时 ' + logic.formatDuration(r.duration), W / 2, y, {
    size: 10,
    color: C.faint,
    align: 'center'
  });
  if (r.savedAt) {
    y += 12;
    gfx.text('已保存 ' + logic.formatSavedAt(r.savedAt), W / 2, y, {
      size: 9,
      color: C.faint2,
      align: 'center'
    });
  }

  y += 16;
  const radarH = 250;
  gfx.card(24, y, W - 48, radarH, 18);
  gfx.radar(W / 2, y + radarH / 2, (W - 78) / 2 - 52, r.dims);
  y += radarH + 16;

  y = drawDimRows(r.dims, y);

  const sLines = gfx.wrap(r.summary, W - 48 - 28, 12.5);
  const sh = sLines.length * 21 + 28;
  gfx.card(24, y, W - 48, sh, 16, { fill: '#F8EFE3', border: false });
  sLines.forEach(function (l, i) {
    gfx.text(l, 38, y + 24 + i * 21, { size: 12.5, color: C.ink });
  });
  y += sh + 20;

  const half = (W - 48 - 12) / 2;
  gfx.button('再测一次', 24, y, half, 46, {
    primary: true,
    size: 13.5,
    onTap: launch
  });
  gfx.button('回大堂', 24 + half + 12, y, half, 46, {
    size: 13.5,
    onTap: function () {
      state.go('lobby');
    }
  });
  y += 46 + 16;

  const dis = gfx.wrap(content.DISCLAIMER, W - 48, 9.5);
  dis.forEach(function (l, i) {
    gfx.text(l, W / 2, y + i * 13, { size: 9.5, color: C.sub, align: 'center' });
  });
  y += dis.length * 13 + 24;
  gfx.endScroll(state, y);
}

module.exports = {
  launch: launch,
  showSaved: showSaved,
  draw: function (now) {
    if (state.screen === 'bfHub') drawHub(now);
    else if (state.screen === 'bigfive') drawQuiz(now);
    else drawResult(now);
  }
};
