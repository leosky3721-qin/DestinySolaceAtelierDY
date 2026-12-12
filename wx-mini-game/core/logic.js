// 计分与结果拼装：四维类型、认知功能、大五结果、结果持久化。
// 口径与小程序 pages/index/index.ts 完全一致，保证两端结果可以互相查看。
// 合规：只描述当下性格与情绪模式，不做命运、吉凶、未来预测，也不呈现排盘形态。

const { DIMENSIONS, FUNCTIONS, QUIZ_MODES, QUIZ, TYPE_META } = require('../content');
const { TYPE_PROFILES, TYPE_COMBO } = require('../profiles');
const { QUIZ_93 } = require('../quiz-standard');
const { QUIZ_120 } = require('../quiz-deep');
const store = require('./store');

const BANKS = { quick: QUIZ, standard: QUIZ_93, deep: QUIZ_120 };

function getMode(key) {
  const found = QUIZ_MODES.filter(function (m) {
    return m.key === key;
  })[0];
  return found || QUIZ_MODES[0];
}

function formatDuration(seconds) {
  const total = Math.max(1, Math.round(seconds));
  if (total < 60) return total + ' 秒';
  const m = Math.floor(total / 60);
  const s = total % 60;
  return s ? m + ' 分 ' + s + ' 秒' : m + ' 分钟';
}

function formatSavedAt(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const pad = function (n) {
    return n < 10 ? '0' + n : String(n);
  };
  return pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

function loadLastTime(mode) {
  const v = Number(store.read('destiny_last_' + mode));
  if (v > 0) return '上次用时 ' + formatDuration(v);
  return '';
}

function saveLastTime(mode, seconds) {
  store.write('destiny_last_' + mode, seconds);
}

function parseSaved(raw) {
  try {
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!data || !data.type || !Array.isArray(data.sections) || !data.sections.length) return null;
    return data;
  } catch (e) {
    return null;
  }
}

function readSaved(mode) {
  return parseSaved(store.read('destiny_result_' + mode));
}

function readLatestSaved() {
  return parseSaved(store.read('destiny_latest_result'));
}

function saveResult(saved) {
  const raw = JSON.stringify(saved);
  store.write('destiny_result_' + saved.mode, raw);
  store.write('destiny_latest_result', raw);
}

function readSavedBigFive() {
  try {
    const raw = store.read('destiny_bigfive_result');
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!data || !Array.isArray(data.dims) || data.dims.length !== 5) return null;
    return data;
  } catch (e) {
    return null;
  }
}

function saveBigFive(saved) {
  store.write('destiny_bigfive_result', JSON.stringify(saved));
}

function readSavedGuofeng() {
  try {
    const raw = store.read('destiny_guofeng_result');
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!data || !data.stemName || !data.core) return null;
    return data;
  } catch (e) {
    return null;
  }
}

function saveGuofeng(saved) {
  store.write('destiny_guofeng_result', JSON.stringify(saved));
}

// 把最近一次测试结果压缩成聊天上下文，交给服务端 prompt 使用
function latestPersonality() {
  const saved = readLatestSaved();
  if (!saved) return null;
  return {
    type: saved.type,
    typeName: saved.typeName,
    alias: saved.alias,
    dimensions: saved.dimensions.map(function (d) {
      return {
        key: d.key,
        left: d.left,
        leftPct: d.leftPct,
        right: d.right,
        rightPct: d.rightPct
      };
    }),
    functions: (saved.fnResults || []).slice(0, 3).map(function (f) {
      return { key: f.key, level: f.level, pct: f.pct };
    })
  };
}

function readLetterList() {
  try {
    const raw = store.read('destiny_letters');
    if (Array.isArray(raw)) return raw;
    if (typeof raw === 'string' && raw) return JSON.parse(raw);
    return [];
  } catch (e) {
    return [];
  }
}

// 信箱里最近 10 封心事：聊天时一并带给店主，作为接话的素材
function recentLetters() {
  const out = [];
  readLetterList()
    .slice(-10)
    .forEach(function (l) {
      const content = String((l && l.content) || '').trim();
      if (!content) return;
      out.push({
        tag: String((l && l.tag) || '').slice(0, 4),
        // 单封只带上限 200 字，避免把长信整段塞进 prompt
        content: content.slice(0, 200)
      });
    });
  return out;
}

function pushLetter(tag, content) {
  const list = readLetterList();
  list.push({ tag: tag, content: content, at: Date.now() });
  // 只保留最近 10 封，聊天时按这个上限带给店主
  store.write('destiny_letters', JSON.stringify(list.slice(-10)));
}

function functionLevel(pct) {
  if (pct >= 18) return '强';
  if (pct >= 10) return '中';
  return '弱';
}

function fnSummary(list) {
  if (!list.length) return '这一次没有采集到认知功能数据，可以先把它当作一次四维参考。';
  const head = list
    .slice(0, 3)
    .map(function (f) {
      return f.key + ' ' + f.level;
    })
    .join(' · ');
  const lines = list.slice(0, 3).map(function (f) {
    const meta = FUNCTIONS.filter(function (x) {
      return x.key === f.key;
    })[0];
    return f.key + '（' + f.name + '，' + f.pct + '%）：' + (meta ? meta.desc : '');
  });
  return (
    '你的认知功能倾向：' + head + '\n\n' + lines.join('\n\n') +
    '\n\n这里的强弱只代表你更常使用哪种方式，不代表能力高低，也会随情境变化。'
  );
}

function buildSections(type, mode, fnResults) {
  const empty = { core: '', reps: '', blind: '' };
  const profile = TYPE_PROFILES[type] || empty;
  const combo = TYPE_COMBO[type];
  const sections = [
    { title: '四个字母合起来看', text: combo ? combo.text : '把四个字母放在一起，会得到一个更完整的轮廓。' },
    { title: '核心特质', text: profile.core || '这一型的核心特质还在整理中。' },
    { title: '典型代表与常见职业', text: profile.reps || '这一型的代表场景还在整理中。' },
    { title: '潜在盲区', text: profile.blind || '这一型的盲区还在整理中。' }
  ];
  if (mode === 'deep') {
    sections.push({ title: '认知功能倾向', text: fnSummary(fnResults) });
  }
  return sections;
}

function computeProfile(answers, bank, mode) {
  const counts = DIMENSIONS.map(function () {
    return { left: 0, right: 0 };
  });
  const fnCounts = {};
  let fnTotal = 0;

  answers.forEach(function (choice, i) {
    const q = bank[i];
    if (!q) return;
    const opt = choice === 'a' ? q.a : q.b;
    const dim = DIMENSIONS[q.dim];
    if (!dim) return;
    if (opt.pole === dim.left) counts[q.dim].left += 1;
    else counts[q.dim].right += 1;
    if (opt.fn) {
      fnCounts[opt.fn] = (fnCounts[opt.fn] || 0) + 1;
      fnTotal += 1;
    }
  });

  let type = '';
  const dimensions = [];
  DIMENSIONS.forEach(function (d, i) {
    const c = counts[i];
    const total = c.left + c.right;
    const leftPct = total ? Math.round((c.left / total) * 100) : 50;
    const chosen = c.left >= c.right ? d.left : d.right;
    type += chosen;
    dimensions.push({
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

  const fnResults = FUNCTIONS.map(function (f) {
    const count = fnCounts[f.key] || 0;
    const pct = fnTotal ? Math.round((count / fnTotal) * 100) : 0;
    return { key: f.key, name: f.name, pct: pct, level: functionLevel(pct) };
  })
    .filter(function () {
      return fnTotal > 0;
    })
    .sort(function (a, b) {
      return b.pct - a.pct;
    });

  const meta = TYPE_META[type] || { name: '未命名的旅人', tagline: '' };
  const combo = TYPE_COMBO[type];
  return {
    type: type,
    typeName: meta.name,
    alias: combo ? combo.alias : '',
    tagline: meta.tagline,
    dimensions: dimensions,
    fnResults: fnResults,
    sections: buildSections(type, mode, fnResults)
  };
}

function bigFiveEntryDesc() {
  const modern = readSavedBigFive();
  const gf = readSavedGuofeng();
  if (modern && gf) return '现代版 / 国风版 · 都测过了';
  if (modern) return '现代版测过 · 国风版待测';
  if (gf) return '国风版测过 · 现代版待测';
  return '现代版 20 题 / 国风版日主';
}

module.exports = {
  BANKS: BANKS,
  getMode: getMode,
  formatDuration: formatDuration,
  formatSavedAt: formatSavedAt,
  loadLastTime: loadLastTime,
  saveLastTime: saveLastTime,
  readSaved: readSaved,
  readLatestSaved: readLatestSaved,
  saveResult: saveResult,
  readSavedBigFive: readSavedBigFive,
  saveBigFive: saveBigFive,
  readSavedGuofeng: readSavedGuofeng,
  saveGuofeng: saveGuofeng,
  latestPersonality: latestPersonality,
  recentLetters: recentLetters,
  pushLetter: pushLetter,
  computeProfile: computeProfile,
  bigFiveEntryDesc: bigFiveEntryDesc
};
