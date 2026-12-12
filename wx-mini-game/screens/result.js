// 测评结果：四维偏向条 + 分段长文（四段 / 深度版五段）+ 认知功能小标签。

const gfx = require('../core/gfx');
const lantern = require('../core/lantern');
const logic = require('../core/logic');
const state = require('../core/state');
const content = require('../content');

const C = gfx.C;

let view = null;

function show(profile, modeName, duration, savedAt) {
  view = {
    type: profile.type,
    typeName: profile.typeName,
    alias: profile.alias,
    modeName: modeName,
    duration: duration,
    savedAt: savedAt,
    dimensions: profile.dimensions,
    fnResults: profile.fnResults || [],
    sections: profile.sections,
    page: 0
  };
  state.go('result');
}

function showSaved(mode) {
  const saved = logic.readSaved(mode);
  if (!saved) return;
  state.quiz.mode = mode;
  view = {
    type: saved.type,
    typeName: saved.typeName,
    alias: saved.alias,
    modeName: saved.modeName,
    duration: saved.duration,
    savedAt: saved.savedAt,
    dimensions: saved.dimensions,
    fnResults: saved.fnResults || [],
    sections: saved.sections,
    page: 0
  };
  state.go('result');
}

function drawDims(y) {
  const W = state.W;
  view.dimensions.forEach(function (d) {
    gfx.text(d.left + ' ' + d.leftName, 24, y + 11, {
      size: 10.5,
      color: d.chosen === d.left ? C.primary : C.sub,
      weight: d.chosen === d.left ? 'bold' : 'normal'
    });
    gfx.text(d.right + ' ' + d.rightName, W - 24, y + 11, {
      size: 10.5,
      color: d.chosen === d.right ? C.primary : C.sub,
      align: 'right',
      weight: d.chosen === d.right ? 'bold' : 'normal'
    });

    const rowY = y + 18;
    gfx.text(d.leftPct + '%', 24, rowY + 9, { size: 9.5, color: C.sub });
    gfx.text(d.rightPct + '%', W - 24, rowY + 9, { size: 9.5, color: C.sub, align: 'right' });
    const tx = 58;
    const tw = W - 24 - 58 - 44;
    gfx.getCtx().fillStyle = C.track;
    gfx.rr(tx, rowY + 3, tw, 6, 3);
    gfx.getCtx().fill();
    gfx.getCtx().fillStyle = d.chosen === d.left ? C.primary : C.gold;
    gfx.rr(tx, rowY + 3, Math.max(2, (tw * d.leftPct) / 100), 6, 3);
    gfx.getCtx().fill();
    y += 40;
  });
  return y;
}

module.exports = {
  show: show,
  showSaved: showSaved,

  draw: function (now) {
    const W = state.W;
    const TOP = state.TOP;
    if (!view) {
      state.go('lobby');
      return;
    }
    const sections = view.sections;
    const page = Math.min(view.page, sections.length - 1);
    const section = sections[page];

    lantern.drawBackdrop(state, now);
    gfx.beginFrame();
    gfx.clipScroll(state);

    let y = TOP + 14;
    gfx.text('你的人格类型', W / 2, y, { size: 13, color: C.sub, align: 'center' });
    y += 44;
    gfx.text(view.type, W / 2, y, {
      size: 40,
      weight: 'bold',
      color: C.primary,
      align: 'center',
      spacing: 4
    });
    y += 26;
    gfx.text(view.typeName, W / 2, y, { size: 17, weight: 'bold', align: 'center' });
    if (view.alias) {
      y += 19;
      gfx.text(view.alias, W / 2, y, { size: 11, color: C.primary, align: 'center' });
    }
    y += 18;
    gfx.text(view.modeName + ' · 用时 ' + logic.formatDuration(view.duration), W / 2, y, {
      size: 10,
      color: C.faint,
      align: 'center'
    });
    if (view.savedAt) {
      y += 13;
      gfx.text('已保存 ' + logic.formatSavedAt(view.savedAt), W / 2, y, {
        size: 9,
        color: C.faint2,
        align: 'center'
      });
    }

    y += 20;
    y = drawDims(y);

    y += 8;
    gfx.text(section.title, 24, y, { size: 12.5, weight: 'bold', color: C.primary });
    y += 22;

    if (page === sections.length - 1 && view.fnResults.length) {
      let cx = 24;
      view.fnResults.slice(0, 3).forEach(function (f) {
        const w = gfx.pillWidth(f.key + ' ' + f.level, 10) + 2;
        if (cx + w > W - 24) return;
        gfx.pill(f.key + ' ' + f.level, cx, y - 12, { size: 10, h: 21, bg: C.chip, color: C.primaryDark });
        cx += w + 8;
      });
      y += 20;
    }

    const lines = gfx.wrap(section.text, W - 48, 13.5);
    lines.forEach(function (l, i) {
      gfx.text(l, 24, y + i * 22, { size: 13.5, color: C.ink });
    });
    y += lines.length * 22 + 10;

    // 分页
    if (sections.length > 1) {
      y += 6;
      if (page > 0) {
        gfx.text('‹ 上一页', 24, y + 10, { size: 11, color: C.primary });
        gfx.addHit(16, y - 8, 84, 34, function () {
          view.page = Math.max(0, view.page - 1);
          state.scrollY = 0;
        });
      }
      gfx.text('第 ' + (page + 1) + ' / ' + sections.length + ' 页', W / 2, y + 10, {
        size: 10.5,
        color: C.sub,
        align: 'center'
      });
      if (page < sections.length - 1) {
        gfx.text('下一页 ›', W - 24, y + 10, { size: 11, color: C.primary, align: 'right' });
        gfx.addHit(W - 100, y - 8, 84, 34, function () {
          view.page = Math.min(sections.length - 1, view.page + 1);
          state.scrollY = 0;
        });
      }
      y += 26;
    }

    y += 10;
    const half = (W - 48 - 12) / 2;
    gfx.button('再测一次', 24, y, half, 46, {
      primary: true,
      size: 13.5,
      onTap: function () {
        require('./quiz').launch(state.quiz.mode);
      }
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
};
