// 宫灯：小程序里是 SVG + CSS 动画，小游戏里改成 canvas 矢量重绘。
// 挂绳为轴轻摆、光晕与灯身随烛火明暗，节奏带随机扰动，不会机械重复。
// 两个尺寸：内页右上角的宫灯（200×340 坐标）与首页门洞里的纸灯（100×190 坐标）。

const gfx = require('./gfx');
const C = gfx.C;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

const branch = {
  swayPhase: rand(0, 6.283),
  gustPhase: rand(0, 6.283),
  gustAt: 0,
  gustStart: -9999,
  gustAmp: 0,
  flickAt: 0,
  flick: 1
};

const door = {
  swayPhase: rand(0, 6.283),
  driftPhase: rand(0, 6.283),
  gustAt: 0,
  gustStart: -9999,
  gustAmp: 0,
  prevAngle: null,
  prevAt: 0,
  flick: 1
};

// 内页宫灯：贴右上角，宽 15vw（与小程序 .lantern 一致）
function drawBranchLantern(now, W) {
  const ctx = gfx.getCtx();
  const w = W * 0.15;
  const k = w / 200;
  const cx = W - W * 0.001 - w / 2;
  const top = W * 0.008;
  const t = now / 1000;

  if (now > branch.gustAt) {
    branch.gustAmp = 1.6 + Math.random() * 2.2;
    branch.gustStart = now;
    branch.gustAt = now + 2600 + Math.random() * 5200;
  }
  const gd = (now - branch.gustStart) / 1000;
  const gust = branch.gustAmp * Math.exp(-gd * 1.5) * Math.sin(gd * 2.4);

  if (now > branch.flickAt) {
    branch.flick = 0.62 + Math.random() * 0.4;
    branch.flickAt = now + 220 + Math.random() * 900;
  }
  const flick = 0.6 * branch.flick + 0.4 * (0.72 + 0.16 * Math.sin(t * 6.1) + 0.08 * Math.sin(t * 13.7));

  const angle = ((Math.sin(t * 1.05 + branch.swayPhase) * 1.5 +
    Math.sin(t * 0.43 + branch.gustPhase) * 0.8 + gust) * Math.PI) / 180;

  const X = function (v) {
    return (v - 100) * k;
  };
  const Y = function (v) {
    return v * k;
  };

  ctx.save();
  ctx.translate(cx, top);
  ctx.rotate(angle);

  const glowR = 120 * k;
  const glow = ctx.createRadialGradient(0, Y(145), 0, 0, Y(145), glowR);
  glow.addColorStop(0, 'rgba(255, 228, 176, ' + (0.4 * flick).toFixed(3) + ')');
  glow.addColorStop(0.55, 'rgba(255, 190, 112, ' + (0.15 * flick).toFixed(3) + ')');
  glow.addColorStop(1, 'rgba(255, 180, 100, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, Y(145), glowR, 0, Math.PI * 2);
  ctx.fill();

  // 挂绳与吊环
  ctx.strokeStyle = '#8A6033';
  ctx.lineWidth = Math.max(1, 3 * k);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, Y(2));
  ctx.lineTo(0, Y(18));
  ctx.stroke();
  ctx.strokeStyle = '#B08544';
  ctx.lineWidth = Math.max(1, 2.6 * k);
  ctx.beginPath();
  ctx.arc(0, Y(24), 6 * k, 0, Math.PI * 2);
  ctx.stroke();

  // 上盖
  const capG = ctx.createLinearGradient(0, Y(36), 0, Y(54));
  capG.addColorStop(0, '#E7C079');
  capG.addColorStop(1, '#9A6C2A');
  ctx.fillStyle = capG;
  ctx.strokeStyle = '#8A6033';
  ctx.lineWidth = Math.max(1, 1.6 * k);
  ctx.beginPath();
  ctx.moveTo(X(60), Y(36));
  ctx.lineTo(X(140), Y(36));
  ctx.lineTo(X(132), Y(54));
  ctx.lineTo(X(68), Y(54));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#B8873A';
  gfx.rr(X(68), Y(52), 64 * k, 9 * k, 3 * k);
  ctx.fill();

  // 灯身
  const bodyG = ctx.createLinearGradient(X(44), Y(61), X(156), Y(219));
  bodyG.addColorStop(0, '#F2794C');
  bodyG.addColorStop(0.42, '#D94A31');
  bodyG.addColorStop(1, '#9E2A20');
  const bodyPath = function () {
    ctx.beginPath();
    ctx.moveTo(X(68), Y(61));
    ctx.bezierCurveTo(X(48), Y(88), X(44), Y(140), X(55), Y(184));
    ctx.bezierCurveTo(X(61), Y(208), X(76), Y(219), X(100), Y(219));
    ctx.bezierCurveTo(X(124), Y(219), X(139), Y(208), X(145), Y(184));
    ctx.bezierCurveTo(X(156), Y(140), X(152), Y(88), X(132), Y(61));
    ctx.closePath();
  };
  bodyPath();
  ctx.fillStyle = bodyG;
  ctx.fill();
  ctx.strokeStyle = '#8B2A20';
  ctx.lineWidth = Math.max(1, 2 * k);
  ctx.stroke();

  // 灯身透光
  ctx.save();
  ctx.translate(0, Y(140));
  ctx.scale(1, 44 / 30);
  const inner = ctx.createRadialGradient(0, 0, 0, 0, 0, 30 * k);
  inner.addColorStop(0, 'rgba(255, 233, 191, ' + (0.72 * flick).toFixed(3) + ')');
  inner.addColorStop(0.6, 'rgba(255, 208, 138, ' + (0.34 * flick).toFixed(3) + ')');
  inner.addColorStop(1, 'rgba(255, 192, 116, 0)');
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.arc(0, 0, 30 * k, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 竹骨
  ctx.strokeStyle = 'rgba(246, 201, 137, 0.5)';
  ctx.lineWidth = Math.max(0.8, 1.5 * k);
  ctx.beginPath();
  ctx.moveTo(0, Y(61));
  ctx.lineTo(0, Y(219));
  [
    [85, 63, 70, 100, 68, 176, 84, 215],
    [115, 63, 130, 100, 132, 176, 116, 215],
    [73, 69, 56, 104, 54, 176, 72, 212],
    [127, 69, 144, 104, 146, 176, 128, 212]
  ].forEach(function (r) {
    ctx.moveTo(X(r[0]), Y(r[1]));
    ctx.bezierCurveTo(X(r[2]), Y(r[3]), X(r[4]), Y(r[5]), X(r[6]), Y(r[7]));
  });
  ctx.stroke();

  // 上下箍线
  ctx.strokeStyle = 'rgba(248, 220, 164, 0.45)';
  ctx.lineWidth = Math.max(0.8, 1.3 * k);
  ctx.beginPath();
  ctx.moveTo(X(56), Y(104));
  ctx.bezierCurveTo(X(86), Y(114), X(114), Y(114), X(144), Y(104));
  ctx.moveTo(X(52), Y(168));
  ctx.bezierCurveTo(X(86), Y(180), X(114), Y(180), X(148), Y(168));
  ctx.stroke();

  // 下盖
  ctx.fillStyle = '#B8873A';
  gfx.rr(X(68), Y(217), 64 * k, 10 * k, 3 * k);
  ctx.fill();
  ctx.fillStyle = capG;
  ctx.strokeStyle = '#8A6033';
  ctx.lineWidth = Math.max(1, 1.6 * k);
  ctx.beginPath();
  ctx.moveTo(X(62), Y(227));
  ctx.lineTo(X(138), Y(227));
  ctx.lineTo(X(128), Y(242));
  ctx.lineTo(X(72), Y(242));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 流苏
  ctx.strokeStyle = '#C9A24A';
  ctx.lineWidth = Math.max(1, 2.2 * k);
  ctx.beginPath();
  ctx.moveTo(0, Y(242));
  ctx.lineTo(0, Y(256));
  ctx.stroke();
  ctx.fillStyle = 'rgba(191, 58, 43, 0.95)';
  ctx.beginPath();
  ctx.moveTo(X(90), Y(256));
  ctx.lineTo(X(110), Y(256));
  ctx.lineTo(X(115), Y(318));
  ctx.quadraticCurveTo(0, Y(330), X(85), Y(318));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(233, 169, 78, 0.7)';
  ctx.lineWidth = Math.max(0.8, 1.3 * k);
  ctx.beginPath();
  ctx.moveTo(X(94), Y(258));
  ctx.lineTo(X(94), Y(318));
  ctx.moveTo(0, Y(258));
  ctx.lineTo(0, Y(324));
  ctx.moveTo(X(106), Y(258));
  ctx.lineTo(X(106), Y(318));
  ctx.stroke();

  ctx.restore();
}

// 首页门洞灯的角度：基础摆动 + 慢漂移 + 阵风，幅度比内页宫灯更大
function doorAngle(now) {
  if (now > door.gustAt) {
    door.gustAmp = 2.6 + Math.random() * 2.4;
    door.gustStart = now;
    door.gustAt = now + 2400 + Math.random() * 5200;
  }
  const gd = (now - door.gustStart) / 1000;
  const gust = door.gustAmp * Math.exp(-gd * 1.4) * Math.sin(gd * 2.6);
  const t = now / 1000;
  const deg =
    Math.sin(t * 0.92 + door.swayPhase) * 2.8 +
    Math.sin(t * 0.37 + door.driftPhase) * 1.2 +
    gust;
  const rad = (deg * Math.PI) / 180;

  // 亮度跟着风走：摆得越快，灯芯越暗
  const dt = (now - door.prevAt) / 1000;
  if (door.prevAngle != null && dt > 0 && dt < 0.5) {
    const speed = Math.abs(rad - door.prevAngle) / dt;
    const swing = Math.abs(deg) * 0.03 + speed * 1.6;
    door.flick = Math.max(0.8, Math.min(1.08, 1.08 - swing));
  }
  door.prevAngle = rad;
  door.prevAt = now;
  return rad;
}

// 门洞里的纸灯（100×190 坐标）：海报里的原灯笼已修掉，这里按同一位置重画
function drawDoorLantern(x, y, w, h, now) {
  const ctx = gfx.getCtx();
  ctx.save();
  ctx.translate(x + w / 2, y);
  ctx.rotate(doorAngle(now));
  ctx.translate(-w / 2, 0);
  ctx.scale(w / 100, h / 190);

  const flick = door.flick;

  // 环境暖光，让灯和墙面接上
  ctx.save();
  ctx.translate(50, 112);
  ctx.scale(1, 74 / 50);
  const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 50);
  halo.addColorStop(0, 'rgba(255, 227, 168, ' + (0.45 * flick).toFixed(3) + ')');
  halo.addColorStop(0.55, 'rgba(255, 206, 134, ' + (0.18 * flick).toFixed(3) + ')');
  halo.addColorStop(1, 'rgba(255, 192, 116, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 50, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 挂绳与上盖
  ctx.strokeStyle = '#A9733F';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(50, 0);
  ctx.lineTo(50, 50);
  ctx.stroke();
  ctx.fillStyle = '#C08A48';
  ctx.beginPath();
  ctx.moveTo(32, 52);
  ctx.lineTo(68, 52);
  ctx.lineTo(64, 62);
  ctx.lineTo(36, 62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#B87A38';
  gfx.rr(36, 60, 28, 5, 2);
  ctx.fill();

  // 灯身
  const paper = ctx.createLinearGradient(30, 65, 70, 159);
  paper.addColorStop(0, '#FFF2CC');
  paper.addColorStop(0.45, '#F8D291');
  paper.addColorStop(1, '#E8AE62');
  const bodyPath = function () {
    ctx.beginPath();
    ctx.moveTo(36, 65);
    ctx.bezierCurveTo(22, 80, 20, 112, 27, 138);
    ctx.bezierCurveTo(31, 152, 39, 159, 50, 159);
    ctx.bezierCurveTo(61, 159, 69, 152, 73, 138);
    ctx.bezierCurveTo(80, 112, 78, 80, 64, 65);
    ctx.closePath();
  };
  bodyPath();
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.strokeStyle = '#D89B52';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 灯芯透光
  ctx.save();
  ctx.translate(50, 112);
  ctx.scale(18 / 30, 1);
  const core = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
  core.addColorStop(0, 'rgba(255, 253, 242, ' + Math.min(1, 0.95 * flick).toFixed(3) + ')');
  core.addColorStop(0.6, 'rgba(255, 231, 180, ' + (0.6 * flick).toFixed(3) + ')');
  core.addColorStop(1, 'rgba(255, 215, 154, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 风大时压一层暖灰，回正时补亮
  ctx.save();
  ctx.globalAlpha = Math.min(0.3, Math.abs(flick - 1) * 1.8);
  ctx.fillStyle = flick >= 1 ? '#FFF8E4' : '#B98A52';
  bodyPath();
  ctx.fill();
  ctx.restore();

  // 竹骨
  ctx.strokeStyle = 'rgba(217, 160, 92, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(50, 65);
  ctx.lineTo(50, 159);
  ctx.moveTo(40, 67);
  ctx.bezierCurveTo(31, 90, 30, 134, 39, 157);
  ctx.moveTo(60, 67);
  ctx.bezierCurveTo(69, 90, 70, 134, 61, 157);
  ctx.stroke();

  // 下盖与流苏
  ctx.fillStyle = '#B87A38';
  gfx.rr(36, 157, 28, 6, 2);
  ctx.fill();
  ctx.fillStyle = '#C08A48';
  ctx.beginPath();
  ctx.moveTo(32, 163);
  ctx.lineTo(68, 163);
  ctx.lineTo(64, 171);
  ctx.lineTo(36, 171);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#B87A38';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(50, 171);
  ctx.lineTo(50, 178);
  ctx.stroke();
  ctx.fillStyle = 'rgba(192, 102, 47, 0.9)';
  ctx.beginPath();
  ctx.moveTo(46, 178);
  ctx.lineTo(54, 178);
  ctx.lineTo(56, 188);
  ctx.quadraticCurveTo(50, 192, 44, 188);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

// 内页统一背景：堂内海报铺满，底部用纸色兜底，右上角补一盏宫灯
function drawBackdrop(state, now) {
  const ctx = gfx.getCtx();
  const W = state.W;
  const H = state.H;
  ctx.fillStyle = '#F9ECE4';
  ctx.fillRect(0, 0, W, H);

  const img = state.img.lobby;
  if (img && img.width) {
    const bh = (W * img.height) / img.width;
    ctx.drawImage(img, 0, 0, W, bh);
  } else {
    // 图片未就绪时的宣纸底色兜底，避免首帧空白
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#FCF7EE');
    g.addColorStop(1, '#F0E2D3');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(120, 90, 60, 0.018)';
    for (let i = 0; i < 34; i++) {
      ctx.fillRect(0, ((i * 53) % Math.round(H)) + 0.5, W, 1);
    }
  }

  // 顶部一层极淡的纸色，压住远处的山影，标题与进度行才不会糊在画上
  const veil = ctx.createLinearGradient(0, 0, 0, state.TOP + 100);
  veil.addColorStop(0, 'rgba(251, 244, 234, 0.94)');
  veil.addColorStop(0.5, 'rgba(251, 244, 234, 0.7)');
  veil.addColorStop(1, 'rgba(251, 244, 234, 0)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, W, state.TOP + 100);

  drawBranchLantern(now, W);
}

module.exports = {
  drawBranchLantern: drawBranchLantern,
  drawDoorLantern: drawDoorLantern,
  drawBackdrop: drawBackdrop,
  C: C
};
