// 选择测试版本：12 题快速版 / 93 题标准版 / 120 题深度版，各自显示上次结果入口。

const gfx = require('../core/gfx');
const lantern = require('../core/lantern');
const logic = require('../core/logic');
const state = require('../core/state');
const content = require('../content');
const quiz = require('./quiz');
const result = require('./result');

const C = gfx.C;

module.exports = {
  draw: function (now) {
    const W = state.W;
    const TOP = state.TOP;
    lantern.drawBackdrop(state, now);
    gfx.beginFrame();
    gfx.clipScroll(state);

    gfx.text('‹', 20, TOP + 22, { size: 26, color: C.ink });
    gfx.addHit(8, TOP - 2, 46, 40, function () {
      state.go('lobby');
    });
    gfx.text('选择测试版本', W / 2, TOP + 18, { size: 15, weight: 'bold', align: 'center' });
    gfx.text('题越多，看得越细；不确定就先从快速版开始', W / 2, TOP + 40, {
      size: 10.5,
      color: C.faint,
      align: 'center'
    });

    let y = TOP + 58;
    content.QUIZ_MODES.forEach(function (m) {
      const saved = logic.readSaved(m.key);
      const hintLines = gfx.wrap(m.hint, W - 48 - 32, 12);
      const lastText = saved
        ? saved.type + ' · ' + saved.typeName + ' · ' + logic.formatDuration(saved.duration)
        : logic.loadLastTime(m.key);
      const cardH = 22 + 18 + 8 + hintLines.length * 18 + (lastText ? 16 : 0) + (saved ? 28 : 0) + 12;

      gfx.card(24, y, W - 48, cardH, 18);
      gfx.text(m.name, 40, y + 30, { size: 16, weight: 'bold' });
      gfx.text(m.count + ' 题', W - 40, y + 30, { size: 11, weight: 'bold', color: C.primary, align: 'right' });

      hintLines.forEach(function (l, i) {
        gfx.text(l, 40, y + 48 + i * 18, { size: 12, color: C.sub });
      });

      let cy = y + 48 + hintLines.length * 18;
      if (lastText) {
        gfx.text(lastText, 40, cy + 8, { size: 10, color: C.faint });
        cy += 16;
      }
      if (saved) {
        gfx.text('查看上次结果 ›', 40, cy + 14, { size: 11.5, weight: 'bold', color: C.primary });
        gfx.addHit(32, cy - 4, 132, 30, function () {
          result.showSaved(m.key);
        });
      }

      gfx.addHit(24, y, W - 48, cardH, function () {
        quiz.launch(m.key);
      });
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
};
