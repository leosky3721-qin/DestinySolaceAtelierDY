// 国风MBTI 测评：12 / 93 / 120 题二选一，本地计分，120 题另算认知功能倾向。

const gfx = require('../core/gfx');
const lantern = require('../core/lantern');
const logic = require('../core/logic');
const state = require('../core/state');
const content = require('../content');
const result = require('./result');

const C = gfx.C;

function countAnswers() {
  return state.quiz.answers.filter(function (a) {
    return a === 'a' || a === 'b';
  }).length;
}

function launch(mode) {
  const meta = logic.getMode(mode);
  state.quiz.mode = mode;
  state.quiz.bank = logic.BANKS[mode] || content.QUIZ;
  state.quiz.index = 0;
  state.quiz.answers = [];
  state.quiz.result = null;
  state.quiz.page = 0;
  state.quiz.startAt = Date.now();
  state.go('quiz');
}

function submit() {
  const bank = state.quiz.bank;
  const answers = state.quiz.answers.slice(0, bank.length);
  const seconds = state.quiz.startAt ? Math.round((Date.now() - state.quiz.startAt) / 1000) : 0;
  const duration = Math.max(1, seconds);
  logic.saveLastTime(state.quiz.mode, duration);

  const profile = logic.computeProfile(answers, bank, state.quiz.mode);
  const savedAt = Date.now();
  logic.saveResult({
    mode: state.quiz.mode,
    modeName: logic.getMode(state.quiz.mode).name,
    type: profile.type,
    typeName: profile.typeName,
    alias: profile.alias,
    dimensions: profile.dimensions,
    fnResults: profile.fnResults,
    sections: profile.sections,
    duration: duration,
    savedAt: savedAt
  });

  result.show(profile, logic.getMode(state.quiz.mode).name, duration, savedAt);
}

function answer(choice) {
  const quiz = state.quiz;
  quiz.answers[quiz.index] = choice;
  if (quiz.index < quiz.bank.length - 1) {
    quiz.index += 1;
    state.redraw();
    return;
  }
  submit();
}

function prev() {
  const quiz = state.quiz;
  if (quiz.index <= 0) return;
  quiz.index -= 1;
  quiz.answers[quiz.index] = '';
  state.redraw();
}

function drawOption(y, badge, label, color, onTap) {
  const W = state.W;
  const lines = gfx.wrap(label, W - 48 - 60 - 24 - 20, 13.5);
  const h = Math.max(68, lines.length * 20 + 32);
  gfx.strip(24, y, W - 48, h, 13);
  gfx.getCtx().fillStyle = color.bg;
  gfx.getCtx().beginPath();
  gfx.getCtx().arc(24 + 30, y + h / 2, 15, 0, Math.PI * 2);
  gfx.getCtx().fill();
  gfx.text(badge, 24 + 30, y + h / 2, {
    size: 13,
    weight: 'bold',
    color: color.text,
    align: 'center',
    baseline: 'middle'
  });
  lines.forEach(function (l, i) {
    gfx.text(l, 24 + 56, y + h / 2 - (lines.length - 1) * 10 + i * 20, { size: 13.5, color: C.ink });
  });
  gfx.addHit(24, y, W - 48, h, onTap);
  return y + h + 14;
}

module.exports = {
  launch: launch,
  draw: function (now) {
    const W = state.W;
    const TOP = state.TOP;
    const quiz = state.quiz;
    const total = quiz.bank.length || 1;
    const q = quiz.bank[quiz.index] || quiz.bank[0];

    lantern.drawBackdrop(state, now);
    gfx.beginFrame();
    gfx.clipScroll(state);

    gfx.text('‹', 20, TOP + 22, { size: 26, color: C.ink });
    gfx.addHit(8, TOP - 2, 46, 40, function () {
      state.go('modes');
    });
    gfx.text(logic.getMode(quiz.mode).name || '国风MBTI', W / 2, TOP + 18, {
      size: 15,
      weight: 'bold',
      align: 'center'
    });

    let y = TOP + 46;
    gfx.text('第 ' + (quiz.index + 1) + ' / ' + total + ' 题', 24, y, { size: 11.5, color: C.sub });

    y += 10;
    gfx.progress(24, y, W - 48, Math.max(0.04, (quiz.index + 1) / total));
    y += 26;

    // 题干
    const qLines = gfx.wrap(q.text, W - 48 - 64, 16.5, 'bold');
    const cardH = Math.max(120, qLines.length * 28 + 66);
    gfx.card(24, y, W - 48, cardH, 18);
    qLines.forEach(function (l, i) {
      gfx.text(l, 48, y + 44 + i * 28, { size: 16.5, weight: 'bold', color: C.ink });
    });
    gfx.text('不用想太久，选更接近你的那个', 48, y + cardH - 22, { size: 10.5, color: C.faint });
    y += cardH + 16;

    y = drawOption(y, 'A', q.a.label, { bg: '#FFF3D9', text: '#8A6414' }, function () {
      answer('a');
    });
    y = drawOption(y, 'B', q.b.label, { bg: '#F3E8DA', text: C.sub }, function () {
      answer('b');
    });

    y += 12;
    if (quiz.index > 0) {
      gfx.text('‹ 上一题', 24, y, { size: 11.5, color: C.sub });
      gfx.addHit(16, y - 18, 84, 34, prev);
    }
    gfx.text('已答 ' + countAnswers() + ' 题', W - 24, y, { size: 10.5, color: C.faint, align: 'right' });
    y += 16;

    const dis = gfx.wrap(content.DISCLAIMER, W - 48, 9.5);
    dis.forEach(function (l, i) {
      gfx.text(l, W / 2, y + i * 13, { size: 9.5, color: C.sub, align: 'center' });
    });
    y += dis.length * 13 + 24;

    gfx.endScroll(state, y);
  }
};
