// 画布绘制原语：主题色、字体、文本换行、纸片卡片、按钮与点击命中区。
// 全站坐标统一按 375 宽的虚拟像素书写，game.js 里用 setTransform 按屏幕宽度整体缩放。
// 命中区在每帧绘制时登记，触控时按「最后绘制的最上层」优先判断。

const C = {
  ink: '#3B332C',
  sub: '#7C7168',
  faint: '#A2937F',
  faint2: '#B5A58F',
  line: '#E7DACB',
  card: '#FFFDFA',
  chip: '#F3E8DA',
  track: '#EADCCB',
  primary: '#C46A3F',
  primaryDark: '#A9552F',
  gold: '#B78A2E',
  goldDark: '#8A6414',
  me: '#F7E3D6',
  green: '#7E9C8A',
  purple: '#8A6F8E',
  placeholder: '#A99C8D'
};

let ctx = null;
let hits = [];
const wrapCache = new Map();

function init(context) {
  ctx = context;
}

function getCtx() {
  return ctx;
}

function beginFrame() {
  hits = [];
}

function addHit(x, y, w, h, fn) {
  hits.push({ x: x, y: y, w: w, h: h, fn: fn });
}

// 命中判定：命中区记录的是「含滚动偏移前的页面坐标」，所以这里加上 scrollY
function hitTest(x, y, scrollY) {
  const ty = y + (scrollY || 0);
  for (let i = hits.length - 1; i >= 0; i--) {
    const b = hits[i];
    if (x >= b.x && x <= b.x + b.w && ty >= b.y && ty <= b.y + b.h) return b;
  }
  return null;
}

function font(size, weight) {
  ctx.font = (weight || 'normal') + ' ' + size + 'px sans-serif';
}

function resetTextState() {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function measure(str, size, weight) {
  font(size, weight);
  return ctx.measureText(str).width;
}

// 字距：canvas 没有 letter-spacing，按字逐个绘制，用于招牌与类型代号
function text(str, x, y, opt) {
  const o = opt || {};
  const size = o.size || 14;
  const weight = o.weight || 'normal';
  font(size, weight);
  ctx.fillStyle = o.color || C.ink;
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = o.baseline || 'alphabetic';

  const content = String(str);
  const spacing = o.spacing || 0;
  if (!spacing || content.length < 2) {
    ctx.fillText(content, x, y);
    resetTextState();
    return;
  }

  const widths = [];
  let total = 0;
  for (let i = 0; i < content.length; i++) {
    const w = ctx.measureText(content[i]).width;
    widths.push(w);
    total += w;
  }
  total += spacing * (content.length - 1);

  let startX = x;
  if (o.align === 'center') startX = x - total / 2;
  else if (o.align === 'right') startX = x - total;

  let cur = startX;
  for (let i = 0; i < content.length; i++) {
    ctx.fillText(content[i], cur, y);
    cur += widths[i] + spacing;
  }
  resetTextState();
}

// 按宽度断行，支持显式换行；结果做缓存，避免宫灯动画每帧重复测量
function wrap(str, maxW, size, weight) {
  const key = size + '|' + (weight || 'normal') + '|' + maxW + '|' + str;
  const cached = wrapCache.get(key);
  if (cached) return cached;

  font(size, weight);
  const lines = [];
  String(str).split('\n').forEach(function (para) {
    if (!para) {
      lines.push('');
      return;
    }
    let line = '';
    for (let i = 0; i < para.length; i++) {
      const ch = para[i];
      const next = line + ch;
      if (ctx.measureText(next).width > maxW && line) {
        lines.push(line);
        line = ch;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
  });
  wrapCache.set(key, lines);
  return lines;
}

function rr(x, y, w, h, r) {
  const rad = Math.min(r || 0, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

// 纸片卡片：暖白底 + 细描边，替代小程序的圆角卡片
function card(x, y, w, h, r, opt) {
  const o = opt || {};
  ctx.fillStyle = o.fill || C.card;
  rr(x, y, w, h, r == null ? 16 : r);
  ctx.fill();
  if (o.border !== false) {
    ctx.strokeStyle = o.borderColor || C.line;
    ctx.lineWidth = 1;
    rr(x + 0.5, y + 0.5, w - 1, h - 1, r == null ? 16 : r);
    ctx.stroke();
  }
}

// 选项纸条：上下微渐变的暖白，像从宣纸上裁下来的一条
function strip(x, y, w, h, r) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#FFFDFA');
  g.addColorStop(1, '#FBF3E7');
  ctx.fillStyle = g;
  rr(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  rr(x + 0.5, y + 0.5, w - 1, h - 1, r);
  ctx.stroke();
}

function pillWidth(label, size, weight) {
  return measure(label, size || 11.5, weight) + 20;
}

function pill(label, x, y, opt) {
  const o = opt || {};
  const h = o.h || 24;
  const w = pillWidth(label, o.size, o.weight);
  ctx.fillStyle = o.bg || C.chip;
  rr(x, y, w, h, h / 2);
  ctx.fill();
  if (o.border) {
    ctx.strokeStyle = o.border;
    ctx.lineWidth = 1;
    rr(x + 0.5, y + 0.5, w - 1, h - 1, h / 2);
    ctx.stroke();
  }
  text(label, x + w / 2, y + h / 2, {
    size: o.size || 11.5,
    weight: o.weight,
    color: o.color || C.sub,
    align: 'center',
    baseline: 'middle'
  });
  return w;
}

function button(label, x, y, w, h, opt) {
  const o = opt || {};
  const radius = o.radius == null ? 16 : o.radius;
  const primary = !!o.primary;
  const disabled = !!o.disabled;

  ctx.fillStyle = disabled ? '#E6DCD0' : primary ? C.primary : C.card;
  rr(x, y, w, h, radius);
  ctx.fill();
  if (!primary && !disabled) {
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    rr(x + 0.5, y + 0.5, w - 1, h - 1, radius);
    ctx.stroke();
  }
  text(label, x + w / 2, y + h / 2, {
    size: o.size || 15,
    weight: 'bold',
    color: disabled ? C.placeholder : primary ? '#FFFFFF' : C.ink,
    align: 'center',
    baseline: 'middle',
    spacing: o.spacing || 0
  });
  if (!disabled && o.onTap) addHit(x, y, w, h, o.onTap);
}

function progress(x, y, w, pct, h) {
  const bh = h || 6;
  ctx.fillStyle = C.track;
  rr(x, y, w, bh, bh / 2);
  ctx.fill();
  const fw = Math.max(0, Math.min(1, pct)) * w;
  if (fw > 0.5) {
    ctx.fillStyle = C.primary;
    rr(x, y, fw, bh, bh / 2);
    ctx.fill();
  }
}

function starPath(cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

// 五角星刻度：同意度问卷里替代圆点，字体渲染不需要额外图片
function stars(cx, cy, count, gap, r, on, off) {
  const totalW = (count - 1) * gap;
  for (let i = 0; i < count; i++) {
    const x = cx - totalW / 2 + i * gap;
    starPath(x, cy, r);
    ctx.fillStyle = i < on ? C.primary : off || '#E7DACB';
    ctx.fill();
  }
}

// 圆形头像：店主用「店」字
function avatar(cx, cy, r, color, label) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  text(label, cx, cy + 1, {
    size: Math.round(r * 0.82),
    weight: 'bold',
    color: '#FFFFFF',
    align: 'center',
    baseline: 'middle'
  });
}

function levelTag(label, x, y, levelKey) {
  const bg = levelKey === 'high' ? '#F7E3D6' : levelKey === 'mid' ? '#F6EDD5' : '#EFE8DE';
  const color = levelKey === 'high' ? C.primary : levelKey === 'mid' ? C.goldDark : C.sub;
  const w = pillWidth(label, 9) + 4;
  ctx.fillStyle = bg;
  rr(x, y, w, 15, 7.5);
  ctx.fill();
  text(label, x + w / 2, y + 8, { size: 9, color: color, align: 'center', baseline: 'middle' });
  return w;
}

// 五维雷达图：细网格 + 半透明填充 + 顶点名称与百分比
function radar(cx, cy, R, dims) {
  const N = 5;
  const point = function (i, ratio) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / N;
    return [cx + Math.cos(a) * R * ratio, cy + Math.sin(a) * R * ratio];
  };

  for (let ring = 1; ring <= 5; ring++) {
    const ratio = ring / 5;
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const p = point(i, ratio);
      if (i === 0) ctx.moveTo(p[0], p[1]);
      else ctx.lineTo(p[0], p[1]);
    }
    ctx.closePath();
    ctx.strokeStyle = ring === 5 ? '#DCCBB8' : '#E7DACB';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  for (let i = 0; i < N; i++) {
    const p = point(i, 1);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(p[0], p[1]);
    ctx.strokeStyle = '#EFE4D6';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.beginPath();
  dims.forEach(function (d, i) {
    const p = point(i, Math.max(0.04, d.pct / 100));
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(196, 106, 63, 0.18)';
  ctx.fill();
  ctx.strokeStyle = C.primary;
  ctx.lineWidth = 2;
  ctx.stroke();

  dims.forEach(function (d, i) {
    const p = point(i, Math.max(0.04, d.pct / 100));
    ctx.beginPath();
    ctx.arc(p[0], p[1], 3, 0, Math.PI * 2);
    ctx.fillStyle = C.primary;
    ctx.fill();

    const a = -Math.PI / 2 + (i * Math.PI * 2) / N;
    const lx = cx + Math.cos(a) * (R + 18);
    const ly = cy + Math.sin(a) * (R + 18);
    text(d.name, lx, ly - 6, {
      size: 11,
      weight: 'bold',
      color: C.ink,
      align: Math.cos(a) > 0.25 ? 'left' : Math.cos(a) < -0.25 ? 'right' : 'center',
      baseline: 'middle'
    });
    text(d.pct + '%', lx, ly + 8, {
      size: 10,
      color: C.sub,
      align: Math.cos(a) > 0.25 ? 'left' : Math.cos(a) < -0.25 ? 'right' : 'center',
      baseline: 'middle'
    });
  });
}

// 页面滚动：内容整体上移 scrollY 后绘制，命中区仍按未偏移的坐标登记
function clipScroll(state) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, state.W, state.H);
  ctx.clip();
  ctx.translate(0, -state.scrollY);
}

function endScroll(state, contentBottom) {
  ctx.restore();
  state.scrollMax = Math.max(0, contentBottom - state.H + 16);
  if (state.scrollY > state.scrollMax) state.scrollY = state.scrollMax;
}

// 返回按钮：左上角「‹」，供各内页统一使用
function backButton(title, onTap, opt) {
  const o = opt || {};
  const TOP = o.top == null ? 30 : o.top;
  text('‹', 20, TOP + 22, { size: 26, color: C.ink });
  addHit(8, TOP - 2, 46, 40, onTap);
  if (title) {
    text(title, o.width / 2, TOP + 18, { size: 15, weight: 'bold', color: C.ink, align: 'center' });
  }
  return TOP + 44;
}

module.exports = {
  C: C,
  init: init,
  getCtx: getCtx,
  beginFrame: beginFrame,
  addHit: addHit,
  hitTest: hitTest,
  font: font,
  text: text,
  wrap: wrap,
  measure: measure,
  rr: rr,
  card: card,
  strip: strip,
  pill: pill,
  pillWidth: pillWidth,
  button: button,
  progress: progress,
  starPath: starPath,
  stars: stars,
  avatar: avatar,
  levelTag: levelTag,
  radar: radar,
  backButton: backButton,
  clipScroll: clipScroll,
  endScroll: endScroll
};
