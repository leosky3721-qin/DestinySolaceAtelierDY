// 国风版大五人格：生辰定日主（十天干），再答 20 题生成金木水火土五维。
// 日主按干支历的「日」推算，只描述性格底色，不涉及任何命运预测，也不做排盘展示。

const gfx = require('../core/gfx');
const lantern = require('../core/lantern');
const logic = require('../core/logic');
const state = require('../core/state');
const content = require('../content');
const GF = require('../guofeng');

const C = gfx.C;

function form() {
  const safe = GF.clampBirth(state.gf.birth.y, state.gf.birth.m, state.gf.birth.d);
  state.gf.birth.y = safe.y;
  state.gf.birth.m = safe.m;
  state.gf.birth.d = safe.d;
  state.go('guofeng');
}

function startQuiz() {
  state.gf.index = 0;
  state.gf.answers = [];
  state.gf.result = null;
  state.gf.startAt = Date.now();
  state.go('guofengQuiz');
}

function answer(value) {
  const gf = state.gf;
  gf.answers[gf.index] = value;
  if (gf.index < GF.GF_QUESTIONS.length - 1) {
    gf.index += 1;
    state.redraw();
    return;
  }
  submit();
}

function prev() {
  const gf = state.gf;
  if (gf.index <= 0) return;
  gf.index -= 1;
  gf.answers[gf.index] = 0;
  state.redraw();
}

function submit() {
  const answers = state.gf.answers.slice(0, GF.GF_QUESTIONS.length);
  const seconds = state.gf.startAt ? Math.round((Date.now() - state.gf.startAt) / 1000) : 0;
  const duration = Math.max(1, seconds);
  const result = GF.computeGuofeng(state.gf.birth, answers);
  const savedAt = Date.now();
  logic.saveGuofeng({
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
  state.gf.result = {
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
  };
  state.go('guofengResult');
}

function showSaved() {
  const saved = logic.readSavedGuofeng();
  if (!saved) return;
  state.gf.result = saved;
  state.go('guofengResult');
}

// 生辰步进器：左右各一个圆形加减，中间显示当前值
function stepper(x, y, w, label, onMinus, onPlus) {
  const h = 36;
  gfx.getCtx().fillStyle = '#F8EFE3';
  gfx.rr(x, y, w, h, 10);
  gfx.getCtx().fill();
  gfx.getCtx().strokeStyle = C.line;
  gfx.getCtx().lineWidth = 1;
  gfx.rr(x + 0.5, y + 0.5, w - 1, h - 1, 10);
  gfx.getCtx().stroke();

  gfx.text('−', x + 16, y + h / 2, {
    size: 16,
    color: C.sub,
    align: 'center',
    baseline: 'middle'
  });
  gfx.text(label, x + w / 2, y + h / 2, {
    size: 12,
    color: C.primary,
    align: 'center',
    baseline: 'middle'
  });
  gfx.text('+', x + w - 16, y + h / 2, {
    size: 16,
    color: C.sub,
    align: 'center',
    baseline: 'middle'
  });
  gfx.addHit(x, y, 32, h, onMinus);
  gfx.addHit(x + w - 32, y, 32, h, onPlus);
}

function shift(field, delta) {
  const b = state.gf.birth;
  if (field === 'y') b.y = Math.max(1920, Math.min(2100, b.y + delta));
  else if (field === 'm') b.m = ((b.m - 1 + delta + 12) % 12) + 1;
  else if (field === 'd') {
    const maxDay = new Date(b.y, b.m, 0).getDate();
    b.d = Math.max(1, Math.min(maxDay, b.d + delta));
  } else {
    b.hour = b.hour + delta;
    if (b.hour < -1) b.hour = 11;
    if (b.hour > 11) b.hour = -1;
  }
  state.redraw();
}

function drawForm(now) {
  const W = state.W;
  const TOP = state.TOP;
  const b = state.gf.birth;
  lantern.drawBackdrop(state, now);
  gfx.beginFrame();
  gfx.clipScroll(state);

  gfx.text('‹', 20, TOP + 22, { size: 26, color: C.ink });
  gfx.addHit(8, TOP - 2, 46, 40, function () {
    state.go('bfHub');
  });
  gfx.text('国风版大五人格', W / 2, TOP + 18, { size: 15, weight: 'bold', align: 'center' });
  gfx.text('填写出生年月日，日主由此而定；时辰可不填', W / 2, TOP + 40, {
    size: 10.5,
    color: C.faint,
    align: 'center'
  });

  const cardX = 24;
  const cardW = W - 48;
  let y = TOP + 58;
  const cardH = 210;
  gfx.card(cardX, y, cardW, cardH, 18);

  gfx.text('出生日期', cardX + 16, y + 30, { size: 13, weight: 'bold' });
  const sw = (cardW - 32 - 16) / 3;
  stepper(cardX + 16, y + 42, sw, b.y + ' 年', function () {
    shift('y', -1);
  }, function () {
    shift('y', 1);
  });
  stepper(cardX + 16 + sw + 8, y + 42, sw, b.m + ' 月', function () {
    shift('m', -1);
  }, function () {
    shift('m', 1);
  });
  stepper(cardX + 16 + (sw + 8) * 2, y + 42, sw, b.d + ' 日', function () {
    shift('d', -1);
  }, function () {
    shift('d', 1);
  });

  gfx.getCtx().strokeStyle = '#F0E5D7';
  gfx.getCtx().lineWidth = 1;
  gfx.getCtx().beginPath();
  gfx.getCtx().moveTo(cardX + 16, y + 96);
  gfx.getCtx().lineTo(cardX + cardW - 16, y + 96);
  gfx.getCtx().stroke();

  gfx.text('出生时辰', cardX + 16, y + 124, { size: 13, weight: 'bold' });
  stepper(
    cardX + 16,
    y + 136,
    cardW - 32,
    b.hour < 0 ? '不填' : GF.GF_SHICHEN[b.hour],
    function () {
      shift('hour', -1);
    },
    function () {
      shift('hour', 1);
    }
  );
  y += cardH + 14;

  const note = gfx.wrap('日主按干支历的「日」来算，用来描述性格底色，不涉及任何命运预测。', cardW - 32, 10.5);
  note.forEach(function (l, i) {
    gfx.text(l, cardX + 16, y + i * 17, { size: 10.5, color: C.faint });
  });
  y += note.length * 17 + 20;

  gfx.button('开始推演日主', 24, y, W - 48, 54, {
    primary: true,
    size: 15,
    spacing: 2,
    onTap: startQuiz
  });
  y += 54 + 18;

  const dis = gfx.wrap(content.DISCLAIMER, W - 48, 9.5);
  dis.forEach(function (l, i) {
    gfx.text(l, W / 2, y + i * 13, { size: 9.5, color: C.sub, align: 'center' });
  });
  y += dis.length * 13 + 26;
  gfx.endScroll(state, y);
}

function drawQuiz(now) {
  const W = state.W;
  const TOP = state.TOP;
  const gf = state.gf;
  const total = GF.GF_QUESTIONS.length;
  const q = GF.GF_QUESTIONS[gf.index] || GF.GF_QUESTIONS[0];

  lantern.drawBackdrop(state, now);
  gfx.beginFrame();
  gfx.clipScroll(state);

  gfx.text('‹', 20, TOP + 22, { size: 26, color: C.ink });
  gfx.addHit(8, TOP - 2, 46, 40, function () {
    state.go('guofeng');
  });
  gfx.text('国风·日主小测', W / 2, TOP + 18, { size: 15, weight: 'bold', align: 'center' });

  let y = TOP + 46;
  gfx.text('第 ' + (gf.index + 1) + ' / ' + total + ' 题', 24, y, { size: 11.5, color: C.sub });
  y += 10;
  gfx.progress(24, y, W - 48, Math.max(0.05, (gf.index + 1) / total));
  y += 26;

  const qLines = gfx.wrap(q.text, W - 48 - 64, 16.5, 'bold');
  const cardH = Math.max(110, qLines.length * 28 + 62);
  gfx.card(24, y, W - 48, cardH, 18);
  qLines.forEach(function (l, i) {
    gfx.text(l, 48, y + 42 + i * 28, { size: 16.5, weight: 'bold', color: C.ink });
  });
  gfx.text('按平时的样子选，结果会生成金木水火土五维雷达图', 48, y + cardH - 20, {
    size: 10.5,
    color: C.faint
  });
  y += cardH + 14;

  GF.GF_OPTIONS.forEach(function (opt) {
    const h = 48;
    gfx.strip(24, y, W - 48, h, 12);
    gfx.stars(24 + 74, y + h / 2, 5, 12, 4.6, opt.value, '#E7DACB');
    gfx.text(opt.label, 24 + 122, y + h / 2, { size: 13, color: C.ink, baseline: 'middle' });
    gfx.addHit(24, y, W - 48, h, function () {
      answer(opt.value);
    });
    y += h + 10;
  });

  y += 8;
  if (gf.index > 0) {
    gfx.text('‹ 上一题', 24, y, { size: 11.5, color: C.sub });
    gfx.addHit(16, y - 18, 84, 34, prev);
  }
  const answered = gf.answers.filter(function (a) {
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

function drawBlock(title, body, y) {
  const W = state.W;
  const lines = gfx.wrap(body, W - 48 - 28, 12.5);
  const h = lines.length * 21 + 44;
  gfx.card(24, y, W - 48, h, 16, { fill: title === '一句建议' ? '#F8EFE3' : C.card, border: title !== '一句建议' });
  gfx.text(title, 38, y + 24, { size: 11, weight: 'bold', color: C.gold, spacing: 1 });
  lines.forEach(function (l, i) {
    gfx.text(l, 38, y + 46 + i * 21, { size: 12.5, color: C.ink });
  });
  return y + h + 10;
}

function drawResult(now) {
  const W = state.W;
  const TOP = state.TOP;
  const r = state.gf.result;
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

  let y = TOP + 18;
  gfx.text('你的国风人格', W / 2, y, { size: 12.5, color: C.sub, align: 'center' });
  y += 34;
  gfx.text(r.stemName, W / 2, y, {
    size: 26,
    weight: 'bold',
    color: C.primary,
    align: 'center',
    spacing: 2
  });
  y += 20;
  gfx.text(r.yinYang + r.element + ' · 日主' + r.stemChar, W / 2, y, {
    size: 12,
    color: C.gold,
    align: 'center'
  });
  y += 18;
  gfx.text('生辰：' + r.birthText + ' · 用时 ' + logic.formatDuration(r.duration), W / 2, y, {
    size: 9.5,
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

  // 关键词
  y += 22;
  const widths = r.keywords.map(function (k) {
    return gfx.pillWidth(k, 10.5) + 8;
  });
  let totalW = widths.reduce(function (a, b) {
    return a + b;
  }, 0) + (widths.length - 1) * 8;
  let kx = W / 2 - totalW / 2;
  r.keywords.forEach(function (k, i) {
    gfx.pill(k, kx, y - 12, { size: 10.5, h: 22, bg: C.chip, color: C.primary, weight: 'bold' });
    kx += widths[i] + 8;
  });

  y += 24;
  const radarH = 230;
  gfx.card(24, y, W - 48, radarH, 18);
  gfx.radar(W / 2, y + radarH / 2, (W - 78) / 2 - 52, r.dims);
  y += radarH + 14;

  r.dims.forEach(function (d) {
    gfx.text('五行 · ' + d.name, 24, y + 12, { size: 13, weight: 'bold' });
    gfx.levelTag(d.level, 24 + gfx.measure('五行 · ' + d.name, 13, 'bold') + 8, y, d.levelKey);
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
    y += 44 + lines.length * 19 + 12;
  });

  y += 4;
  y = drawBlock('本相', r.core, y);
  y = drawBlock('所长', r.strength, y);
  y = drawBlock('需留意', r.watch, y);
  y = drawBlock('一句建议', r.advice, y);

  y += 8;
  const half = (W - 48 - 12) / 2;
  gfx.button('再测一次', 24, y, half, 46, { primary: true, size: 13.5, onTap: form });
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
  form: form,
  showSaved: showSaved,
  draw: function (now) {
    if (state.screen === 'guofeng') drawForm(now);
    else if (state.screen === 'guofengQuiz') drawQuiz(now);
    else drawResult(now);
  }
};
