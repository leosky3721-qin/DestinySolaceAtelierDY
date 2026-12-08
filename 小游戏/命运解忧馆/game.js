// 《心灵解忧店》v4.3.1 · 单人叙事版（小游戏 canvas 版）
// 玩家是客人；店主由云端 LLM 扮演；「测测性格」分 12 / 93 / 120 题三个版本，
// 「大五人格」是独立入口，结果用五维雷达图呈现。
// 合规：只描述当下性格与情绪模式，不做命运、吉凶、未来预测，也不呈现排盘形态。
// 本文件不含任何密钥，接口地址见 config.js。

const DATA = require('./content.js');
const CFG = require('./config.js');
const PROFILES = require('./profiles.js');
const QUIZ_93 = require('./quiz-standard.js').QUIZ_93;
const QUIZ_120 = require('./quiz-deep.js').QUIZ_120;
const BF = require('./bigfive.js');

const BANKS = { quick: DATA.QUIZ, standard: QUIZ_93, deep: QUIZ_120 };
const LETTER_TAGS = ['焦虑', '离合', '得失', '疑己', '家事'];

// 首页动效：只在店门页以约 30fps 重绘，离开后立即停止。
let homeAnimating = false;
let homeAnimStart = 0;
let homeAnimTimer = null;

// 插画全部用 canvas 矢量绘制：无位图、无网络请求，随屏幕缩放保持清晰。
function drawStorefront(x, y, w, h, t) {
  const sx = w / 640;
  const sy = h / 440;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);

  // 远山
  ctx.fillStyle = 'rgba(125, 139, 126, 0.16)';
  ctx.beginPath();
  ctx.moveTo(0, 250);
  ctx.quadraticCurveTo(70, 150, 140, 210);
  ctx.quadraticCurveTo(200, 160, 260, 225);
  ctx.quadraticCurveTo(330, 165, 400, 230);
  ctx.quadraticCurveTo(470, 180, 540, 238);
  ctx.quadraticCurveTo(590, 210, 640, 250);
  ctx.lineTo(640, 300);
  ctx.lineTo(0, 300);
  ctx.closePath();
  ctx.fill();

  // 地面
  ctx.fillStyle = 'rgba(232, 213, 184, 0.75)';
  ctx.beginPath();
  ctx.moveTo(54, 392);
  ctx.quadraticCurveTo(320, 372, 586, 392);
  ctx.lineTo(586, 410);
  ctx.lineTo(54, 410);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(201, 167, 122, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(54, 392);
  ctx.quadraticCurveTo(320, 372, 586, 392);
  ctx.stroke();

  // 墙体与柱
  const wall = ctx.createLinearGradient(0, 196, 0, 362);
  wall.addColorStop(0, '#F9ECD6');
  wall.addColorStop(1, '#E8D2B0');
  ctx.fillStyle = wall;
  ctx.fillRect(118, 196, 404, 166);
  ctx.strokeStyle = '#B08A5A';
  ctx.lineWidth = 2;
  ctx.strokeRect(118, 196, 404, 166);
  ctx.fillStyle = '#7F5A3C';
  ctx.fillRect(118, 196, 16, 166);
  ctx.fillRect(506, 196, 16, 166);
  ctx.fillStyle = '#8A6647';
  ctx.fillRect(134, 196, 372, 10);
  ctx.fillRect(134, 352, 372, 10);

  // 门洞暖光
  const door = ctx.createLinearGradient(0, 208, 0, 356);
  door.addColorStop(0, '#F4C98C');
  door.addColorStop(1, '#D2935A');
  ctx.fillStyle = door;
  ctx.fillRect(238, 208, 164, 148);
  ctx.strokeStyle = '#6E4A2D';
  ctx.lineWidth = 3;
  ctx.strokeRect(238, 208, 164, 148);
  ctx.strokeStyle = 'rgba(138, 90, 52, 0.6)';
  ctx.lineWidth = 1.2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(238 + (164 * i) / 4, 208);
    ctx.lineTo(238 + (164 * i) / 4, 356);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(238, 260);
  ctx.lineTo(402, 260);
  ctx.moveTo(238, 312);
  ctx.lineTo(402, 312);
  ctx.stroke();

  // 门内灯火呼吸
  const doorBreath = 0.5 + 0.5 * Math.sin((t || 0) / 900);
  ctx.save();
  ctx.beginPath();
  ctx.rect(238, 208, 164, 148);
  ctx.clip();
  const doorGlow = ctx.createRadialGradient(320, 286, 0, 320, 286, 140);
  doorGlow.addColorStop(0, 'rgba(255, 216, 148, ' + (0.10 + 0.08 * doorBreath).toFixed(3) + ')');
  doorGlow.addColorStop(1, 'rgba(255, 216, 148, 0)');
  ctx.fillStyle = doorGlow;
  ctx.fillRect(238, 208, 164, 148);
  ctx.restore();

  // 左右窗棂
  [144, 422].forEach(function (wx) {
    ctx.fillStyle = '#F8E7C8';
    ctx.fillRect(wx, 212, 74, 128);
    ctx.strokeStyle = '#8A6647';
    ctx.lineWidth = 3;
    ctx.strokeRect(wx, 212, 74, 128);
    ctx.strokeStyle = 'rgba(166, 122, 77, 0.7)';
    ctx.lineWidth = 1.2;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(wx + (74 * i) / 5, 212);
      ctx.lineTo(wx + (74 * i) / 5, 340);
      ctx.stroke();
    }
    for (let j = 1; j < 6; j++) {
      ctx.beginPath();
      ctx.moveTo(wx, 212 + (128 * j) / 6);
      ctx.lineTo(wx + 74, 212 + (128 * j) / 6);
      ctx.stroke();
    }
  });

  // 屋顶与瓦线
  const roof = ctx.createLinearGradient(0, 104, 0, 216);
  roof.addColorStop(0, '#6B5544');
  roof.addColorStop(1, '#4D3D32');
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(82, 196);
  ctx.quadraticCurveTo(320, 104, 558, 196);
  ctx.lineTo(536, 216);
  ctx.quadraticCurveTo(320, 138, 104, 216);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(82, 196);
  ctx.quadraticCurveTo(56, 190, 44, 166);
  ctx.quadraticCurveTo(78, 178, 106, 184);
  ctx.closePath();
  ctx.fillStyle = '#5A4638';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(558, 196);
  ctx.quadraticCurveTo(584, 190, 596, 166);
  ctx.quadraticCurveTo(562, 178, 534, 184);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(139, 115, 92, 0.35)';
  ctx.lineWidth = 2;
  [160, 178, 194].forEach(function (ly, k) {
    ctx.beginPath();
    ctx.moveTo(128 - k * 16, ly);
    ctx.quadraticCurveTo(320, ly - 36, 512 + k * 16, ly);
    ctx.stroke();
  });

  // 灯笼：以吊绳顶端为轴轻摆，灯身与灯火同步呼吸
  function lantern(cx, cy, rx, ry, big, phase) {
    const pivotY = cy - ry - (big ? 24 : 16);
    const angle = Math.sin((t || 0) / 520 + phase) * 0.05;
    const breath = 0.85 + 0.15 * Math.sin((t || 0) / 700 + phase);
    const glowR = (big ? 44 : 34) * (0.9 + 0.1 * breath);

    ctx.save();
    ctx.translate(cx, pivotY);
    ctx.rotate(angle);
    ctx.translate(-cx, -pivotY);

    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowR);
    glow.addColorStop(0, 'rgba(255, 185, 94, ' + (0.55 * breath).toFixed(3) + ')');
    glow.addColorStop(1, 'rgba(255, 185, 94, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fill();

    const body = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
    body.addColorStop(0, '#F6C47E');
    body.addColorStop(0.5, '#F0A04A');
    body.addColorStop(1, '#E07F33');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#C46A3F';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(184, 90, 46, 0.6)';
    ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * (1 - Math.abs(i) * 0.16), ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#A9552F';
    ctx.fillRect(cx - rx * 0.45, cy - ry - 4, rx * 0.9, 6);
    ctx.fillRect(cx - rx * 0.45, cy + ry - 2, rx * 0.9, 6);
    ctx.strokeStyle = '#A9552F';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry - 4);
    ctx.lineTo(cx, cy - ry - (big ? 24 : 16));
    ctx.moveTo(cx, cy + ry + 4);
    ctx.lineTo(cx, cy + ry + (big ? 18 : 12));
    ctx.stroke();
    ctx.restore();
  }
  lantern(118, 232, 13, 18, false, 0);
  lantern(212, 246, 15, 21, false, 1.2);
  lantern(320, 258, 20, 27, true, 2.4);
  lantern(428, 246, 15, 21, false, 3.6);
  lantern(522, 232, 13, 18, false, 4.8);

  // 木桌与茶具
  ctx.fillStyle = '#8A5A3A';
  ctx.fillRect(56, 342, 150, 12);
  ctx.fillRect(64, 354, 10, 38);
  ctx.fillRect(188, 354, 10, 38);
  ctx.fillStyle = 'rgba(122, 74, 45, 0.7)';
  ctx.fillRect(64, 366, 134, 6);
  function cup(cx, cy, r, pot) {
    ctx.fillStyle = '#E9F0E6';
    ctx.strokeStyle = '#8FA898';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    if (pot) {
      ctx.ellipse(cx, cy - r * 0.8, r * 0.8, r * 0.55, 0, 0, Math.PI * 2);
    } else {
      ctx.ellipse(cx, cy - r * 0.5, r * 0.55, r * 0.35, 0, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
  }
  cup(108, 338, 17, true);
  cup(148, 339, 13, false);
  cup(176, 340, 12, false);

  // 折扇
  ctx.save();
  ctx.translate(468, 344);
  ctx.beginPath();
  ctx.arc(0, 0, 62, Math.PI, Math.PI * 2);
  ctx.closePath();
  const fanPaper = ctx.createLinearGradient(0, -62, 0, 0);
  fanPaper.addColorStop(0, '#FDF3DF');
  fanPaper.addColorStop(1, '#F2DFC0');
  ctx.fillStyle = fanPaper;
  ctx.fill();
  ctx.strokeStyle = '#B78A2E';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(138, 98, 52, 0.8)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (Math.PI * i) / 8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 60, Math.sin(a) * 60);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(127, 146, 113, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-34, -42);
  ctx.quadraticCurveTo(-10, -54, 14, -40);
  ctx.stroke();
  ctx.restore();

  // 卷轴
  ctx.save();
  ctx.translate(376, 402);
  ctx.fillStyle = '#F4E2C2';
  ctx.strokeStyle = '#B78A2E';
  ctx.lineWidth = 1.4;
  ctx.fillRect(0, 8, 96, 22);
  ctx.strokeRect(0, 8, 96, 22);
  ctx.fillStyle = '#D9B271';
  ctx.fillRect(0, 4, 12, 30);
  ctx.fillRect(84, 4, 12, 30);
  ctx.strokeStyle = 'rgba(201, 167, 122, 0.7)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(18, 15);
  ctx.lineTo(78, 15);
  ctx.moveTo(18, 23);
  ctx.lineTo(78, 23);
  ctx.stroke();
  ctx.restore();

  // 植物
  function leaves(cx, cy, dir) {
    ctx.fillStyle = 'rgba(127, 146, 113, 0.9)';
    [[-14, -20, -24], [4, -26, 12], [-20, -2, -48], [14, -6, 40]].forEach(function (p) {
      ctx.save();
      ctx.translate(cx + p[0], cy + p[1]);
      ctx.rotate((p[2] * Math.PI) / 180 * dir);
      ctx.beginPath();
      ctx.ellipse(0, 0, 6, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
  leaves(78, 316, 1);
  leaves(556, 314, -1);

  // 门上的「推门」提示：与热区一起提示可点击
  const hintAlpha = 0.62 + 0.18 * Math.sin((t || 0) / 700);
  ctx.fillStyle = 'rgba(253, 243, 223, 0.82)';
  rr(282, 316, 76, 30, 15);
  ctx.fill();
  ctx.fillStyle = 'rgba(110, 74, 45, ' + hintAlpha.toFixed(3) + ')';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('推门', 320, 331);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.restore();
}

function drawWindowLantern(x, y, w, h) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 220, h / 520);

  ctx.fillStyle = '#F8ECD8';
  ctx.strokeStyle = '#B08A5A';
  ctx.lineWidth = 6;
  ctx.fillRect(24, 20, 172, 480);
  ctx.strokeRect(24, 20, 172, 480);
  ctx.fillStyle = '#FBF2E1';
  ctx.strokeStyle = '#C9A77A';
  ctx.lineWidth = 2;
  ctx.fillRect(44, 40, 132, 440);
  ctx.strokeRect(44, 40, 132, 440);
  ctx.strokeStyle = 'rgba(201, 167, 122, 0.75)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(44, 40 + (440 * i) / 6);
    ctx.lineTo(176, 40 + (440 * i) / 6);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(88, 40);
  ctx.lineTo(88, 480);
  ctx.moveTo(132, 40);
  ctx.lineTo(132, 480);
  ctx.stroke();

  const halo = ctx.createRadialGradient(110, 200, 0, 110, 200, 86);
  halo.addColorStop(0, 'rgba(255, 189, 104, 0.5)');
  halo.addColorStop(1, 'rgba(255, 189, 104, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(110, 200, 86, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#8F6C42';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(110, 40);
  ctx.lineTo(110, 112);
  ctx.stroke();
  ctx.fillStyle = '#A9552F';
  ctx.fillRect(96, 112, 28, 12);
  const lamp = ctx.createLinearGradient(66, 0, 154, 0);
  lamp.addColorStop(0, '#F6C47E');
  lamp.addColorStop(0.5, '#EF9C47');
  lamp.addColorStop(1, '#E07F33');
  ctx.fillStyle = lamp;
  ctx.beginPath();
  ctx.ellipse(110, 200, 44, 62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#C46A3F';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(184, 90, 46, 0.6)';
  ctx.lineWidth = 1.2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.ellipse(110, 200, 44 * (1 - Math.abs(i) * 0.14), 62, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#A9552F';
  ctx.fillRect(96, 258, 28, 10);
  ctx.strokeStyle = '#A9552F';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(110, 268);
  ctx.lineTo(110, 300);
  ctx.stroke();
  ctx.fillStyle = '#C46A3F';
  ctx.beginPath();
  ctx.moveTo(104, 292);
  ctx.quadraticCurveTo(110, 306, 116, 292);
  ctx.fill();

  ctx.restore();
}

function drawBranchLantern(x, y, w, h) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 300, h / 460);

  ctx.strokeStyle = '#6B4B34';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(300, 20);
  ctx.quadraticCurveTo(240, 60, 208, 104);
  ctx.quadraticCurveTo(172, 150, 120, 176);
  ctx.quadraticCurveTo(84, 194, 58, 214);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(236, 46);
  ctx.quadraticCurveTo(210, 96, 176, 118);
  ctx.moveTo(150, 158);
  ctx.quadraticCurveTo(120, 130, 90, 128);
  ctx.stroke();

  function leaf(cx, cy, rot) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.fillStyle = 'rgba(127, 146, 113, 0.92)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  leaf(246, 78, 38);
  leaf(214, 54, -18);
  leaf(188, 106, 42);
  leaf(160, 118, -30);
  leaf(132, 146, 34);
  leaf(106, 138, -42);
  leaf(82, 190, 26);
  leaf(64, 204, -24);

  ctx.fillStyle = '#D9A441';
  [[228, 120, 4], [204, 134, 3.4], [180, 92, 3.6], [152, 166, 3.4], [128, 128, 3.2], [98, 176, 3]].forEach(function (b) {
    ctx.beginPath();
    ctx.arc(b[0], b[1], b[2], 0, Math.PI * 2);
    ctx.fill();
  });

  function lantern(cx, cy, rx, ry) {
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx * 2);
    halo.addColorStop(0, 'rgba(255, 194, 112, 0.45)');
    halo.addColorStop(1, 'rgba(255, 194, 112, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, rx * 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#8F6C42';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry - 40);
    ctx.lineTo(cx, cy - ry);
    ctx.stroke();
    ctx.fillStyle = '#A9552F';
    ctx.fillRect(cx - rx * 0.35, cy - ry - 8, rx * 0.7, 6);
    const body = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
    body.addColorStop(0, '#F8CB8A');
    body.addColorStop(0.5, '#F0A04A');
    body.addColorStop(1, '#E07F33');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#C46A3F';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#A9552F';
    ctx.fillRect(cx - rx * 0.35, cy + ry - 2, rx * 0.7, 6);
    ctx.strokeStyle = '#A9552F';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy + ry + 4);
    ctx.lineTo(cx, cy + ry + 18);
    ctx.stroke();
  }
  lantern(94, 326, 24, 34);
  lantern(252, 208, 20, 29);

  ctx.restore();
}

function drawEnvelope(x, y, w, h) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 280, h / 185);
  const env = ctx.createLinearGradient(0, 52, 0, 164);
  env.addColorStop(0, '#FDF5E6');
  env.addColorStop(1, '#EFDFC3');
  ctx.fillStyle = env;
  ctx.strokeStyle = '#C9A77A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  rr(20, 52, 240, 112, 6);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(20, 58);
  ctx.lineTo(140, 128);
  ctx.lineTo(260, 58);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(216, 185, 142, 0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 164);
  ctx.lineTo(104, 108);
  ctx.moveTo(260, 164);
  ctx.lineTo(176, 108);
  ctx.stroke();
  ctx.strokeStyle = '#B78A2E';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(256, 88, 5, 0, Math.PI * 2);
  ctx.moveTo(256, 93);
  ctx.lineTo(256, 132);
  ctx.stroke();
  ctx.fillStyle = 'rgba(201, 162, 74, 0.9)';
  ctx.beginPath();
  ctx.moveTo(248, 132);
  ctx.lineTo(264, 132);
  ctx.lineTo(260, 160);
  ctx.lineTo(252, 160);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBookmark(x, y, w, h) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 185, h / 195);
  const cover = ctx.createLinearGradient(26, 38, 134, 164);
  cover.addColorStop(0, '#B64734');
  cover.addColorStop(1, '#8F2F24');
  ctx.fillStyle = cover;
  ctx.strokeStyle = '#7A261D';
  ctx.lineWidth = 2;
  rr(26, 38, 108, 126, 9);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#D9A441';
  ctx.lineWidth = 2;
  rr(38, 50, 84, 102, 5);
  ctx.stroke();
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(56, 74);
  ctx.lineTo(104, 74);
  ctx.moveTo(56, 92);
  ctx.lineTo(104, 92);
  ctx.moveTo(56, 110);
  ctx.lineTo(92, 110);
  ctx.stroke();
  ctx.strokeStyle = '#C9A24A';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(128, 54, 7, 0, Math.PI * 2);
  ctx.moveTo(128, 61);
  ctx.lineTo(128, 86);
  ctx.stroke();
  ctx.fillStyle = 'rgba(182, 71, 52, 0.95)';
  ctx.beginPath();
  ctx.moveTo(120, 86);
  ctx.lineTo(136, 86);
  ctx.lineTo(132, 152);
  ctx.lineTo(124, 152);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#B64734';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(124, 152);
  ctx.lineTo(124, 176);
  ctx.moveTo(128, 152);
  ctx.lineTo(128, 180);
  ctx.moveTo(132, 152);
  ctx.lineTo(132, 176);
  ctx.stroke();
  ctx.restore();
}

const sys = tt.getSystemInfoSync();
const DPR = Math.min(sys.pixelRatio || 2, 3);
const VW = 375;
const scale = sys.windowWidth / VW;
const VH = sys.windowHeight / scale;
const TOP = Math.max((sys.statusBarHeight || 44) / scale, 26) + 8;

const canvas = tt.createCanvas();
const ctx = canvas.getContext('2d');
canvas.width = Math.round(sys.windowWidth * DPR);
canvas.height = Math.round(sys.windowHeight * DPR);

const C = {
  bg: '#FBF4EA',
  ink: '#3B332C',
  sub: '#7C7168',
  line: '#E7DACB',
  card: '#FFFDFA',
  primary: '#C46A3F',
  primaryDark: '#A9552F',
  gold: '#B78A2E',
  chip: '#F3E8DA',
  me: '#F7E3D6',
  danger: '#B4574E'
};

const state = {
  screen: 'home',
  messages: [],
  busy: false,
  draft: '',
  chatDraft: '',
  activeField: null,
  quickChat: DATA.QUICK_CHAT.slice(),
  playerId: '',
  sessionId: null,
  chatScroll: 0,
  chatMaxScroll: 0,
  chatDrag: null,
  chatRetain: 100,
  chatAreaTop: 0,
  chatAreaBottom: 0,
  quiz: {
    index: 0,
    answers: [],
    result: null,
    error: '',
    loading: false,
    bank: DATA.QUIZ,
    mode: 'quick',
    page: 0,
    duration: 0,
    savedAt: 0
  },
  bf: { index: 0, answers: [], result: null, duration: 0, savedAt: 0 },
  letter: { draft: '', tag: 0, sentTag: '' },
  pageCount: 1
};

function getPlayerId() {
  if (state.playerId) return state.playerId;
  let id = '';
  try {
    id = tt.getStorageSync('destiny_player_id');
  } catch (e) {
    id = '';
  }
  if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(String(id))) {
    id = 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
    try {
      tt.setStorageSync('destiny_player_id', id);
    } catch (e) {
      // 存储不可用时只在本局有效
    }
  }
  state.playerId = id;
  return id;
}

// ---------- 基础绘制 ----------
let hits = [];
let lastTapAt = 0;

function clearHits() {
  hits = [];
}
function addHit(x, y, w, h, fn) {
  hits.push({ x: x, y: y, w: w, h: h, fn: fn });
}
function rr(x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
// 纸条质感：上下微渐变的暖白，代替纯色
function paperStrip(x, y, w, h, r) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#FFFDFA');
  g.addColorStop(1, '#FBF3E7');
  ctx.fillStyle = g;
  rr(x, y, w, h, r);
  ctx.fill();
}

function text(str, x, y, opt) {
  const o = opt || {};
  ctx.font = (o.weight || 'normal') + ' ' + (o.size || 14) + 'px sans-serif';
  ctx.fillStyle = o.color || C.ink;
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = o.baseline || 'alphabetic';
  ctx.fillText(str, x, y);
}
function wrap(str, maxW, size, weight) {
  ctx.font = (weight || 'normal') + ' ' + size + 'px sans-serif';
  const lines = [];
  let line = '';
  for (let i = 0; i < String(str).length; i++) {
    const ch = String(str)[i];
    const t = line + ch;
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line);
      line = ch;
    } else {
      line = t;
    }
  }
  if (line) lines.push(line);
  return lines;
}
function pillWidth(label, size, weight) {
  ctx.font = (weight || 'normal') + ' ' + (size || 11.5) + 'px sans-serif';
  return ctx.measureText(label).width + 20;
}
function pill(label, x, y, opt) {
  const o = opt || {};
  const h = o.h || 24;
  const w = pillWidth(label, o.size, o.weight);
  ctx.fillStyle = o.bg || C.chip;
  rr(x, y, w, h, h / 2);
  ctx.fill();
  ctx.font = (o.weight || 'normal') + ' ' + (o.size || 11.5) + 'px sans-serif';
  ctx.fillStyle = o.color || C.sub;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  return w;
}
function button(label, x, y, w, h, opt) {
  const o = opt || {};
  const primary = !!o.primary;
  const disabled = !!o.disabled;
  ctx.fillStyle = disabled ? '#E6DCD0' : primary ? C.primary : C.card;
  rr(x, y, w, h, o.radius || 16);
  ctx.fill();
  if (!primary && !disabled) {
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    rr(x + 0.5, y + 0.5, w - 1, h - 1, o.radius || 16);
    ctx.stroke();
  }
  ctx.font = 'bold ' + (o.size || 15) + 'px sans-serif';
  ctx.fillStyle = disabled ? '#A99C8D' : primary ? '#FFFFFF' : C.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  if (!disabled && o.onTap) addHit(x, y, w, h, o.onTap);
}
// 淡墨远山：两层折线山脊，压低透明度，全部用矢量绘制
function drawInkMountains() {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, TOP + 236);
  ctx.quadraticCurveTo(VW * 0.12, TOP + 92, VW * 0.24, TOP + 186);
  ctx.quadraticCurveTo(VW * 0.34, TOP + 92, VW * 0.48, TOP + 206);
  ctx.quadraticCurveTo(VW * 0.6, TOP + 116, VW * 0.72, TOP + 198);
  ctx.quadraticCurveTo(VW * 0.86, TOP + 126, VW, TOP + 232);
  ctx.lineTo(VW, TOP + 260);
  ctx.lineTo(0, TOP + 260);
  ctx.closePath();
  ctx.fillStyle = 'rgba(125, 139, 126, 0.10)';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, TOP + 258);
  ctx.quadraticCurveTo(VW * 0.16, TOP + 190, VW * 0.3, TOP + 236);
  ctx.quadraticCurveTo(VW * 0.44, TOP + 182, VW * 0.58, TOP + 246);
  ctx.quadraticCurveTo(VW * 0.72, TOP + 196, VW * 0.86, TOP + 250);
  ctx.quadraticCurveTo(VW * 0.94, TOP + 226, VW, TOP + 256);
  ctx.lineTo(VW, TOP + 272);
  ctx.lineTo(0, TOP + 272);
  ctx.closePath();
  ctx.fillStyle = 'rgba(93, 107, 95, 0.08)';
  ctx.fill();
  ctx.restore();
}

// 宋式窗棂角饰：只画几道细线，避免堆图形
function drawLatticeCorner(x, y, size, flip) {
  ctx.save();
  ctx.strokeStyle = 'rgba(164, 127, 78, 0.2)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, size, size);
  for (let i = 1; i <= 3; i++) {
    const d = (size / 4) * i;
    ctx.beginPath();
    ctx.moveTo(x, y + d);
    ctx.lineTo(x + size, y + d);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + d, y);
    ctx.lineTo(x + d, y + size);
    ctx.stroke();
  }
  ctx.restore();
}

function background() {
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, '#FCF7EE');
  g.addColorStop(1, '#F0E2D3');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VW, VH);

  // 宣纸纤维：固定位置的极淡横竖线，绘制成本很低
  ctx.fillStyle = 'rgba(120, 90, 60, 0.018)';
  for (let i = 0; i < 34; i++) {
    const y = ((i * 53) % Math.round(VH)) + 0.5;
    ctx.fillRect(0, y, VW, 1);
  }
  ctx.fillStyle = 'rgba(120, 90, 60, 0.012)';
  for (let i = 0; i < 12; i++) {
    const x = ((i * 71) % Math.round(VW)) + 0.5;
    ctx.fillRect(x, 0, 1, VH);
  }

  drawInkMountains();
  drawLatticeCorner(-18, TOP - 26, 86, false);
  drawLatticeCorner(VW - 68, TOP - 26, 86, true);

  ctx.fillStyle = 'rgba(201, 162, 39, 0.10)';
  ctx.beginPath();
  ctx.arc(VW - 40, TOP + 90, 112, 0, Math.PI * 2);
  ctx.fill();
}
function avatar(cx, cy, r, color, label) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold ' + Math.round(r * 0.8) + 'px sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}
function motif(cx, cy, r, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha == null ? 1 : alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.1);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx - r * 0.32, cy + r * 0.12, r * 0.32, Math.PI * 0.5, Math.PI * 1.52);
  ctx.arc(cx, cy - r * 0.04, r * 0.4, Math.PI * 1.05, Math.PI * 1.95);
  ctx.arc(cx + r * 0.36, cy + r * 0.1, r * 0.28, Math.PI * 1.4, Math.PI * 0.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.72, cy + r * 0.5);
  ctx.lineTo(cx + r * 0.72, cy + r * 0.5);
  ctx.stroke();
  ctx.restore();
}

// ---------- 网络 ----------
function apiPost(path, data, cb) {
  tt.request({
    url: CFG.API_BASE + path,
    method: 'POST',
    header: { 'content-type': 'application/json' },
    data: data,
    timeout: CFG.TIMEOUT,
    success: function (res) {
      const d = res && res.data ? res.data : {};
      if (d && d.ok) cb(null, d);
      else {
        // 服务端细节只写 console，界面上不暴露技术报错
        console.warn('[解忧馆] 接口返回异常：' + ((d && d.error) || 'unknown'));
        cb(new Error('店里有点忙，稍后再试一次？'), d);
      }
    },
    fail: function () {
      // 截图里的 ECONNREFUSED 原始报错不再透出给玩家
      cb(new Error('灯芯晃了一下，信号没接上。先陪你坐一会儿。'));
    }
  });
}

// ---------- 键盘 ----------
function currentChatDraft() {
  return state.activeField === 'chat' ? state.draft : state.chatDraft;
}

function openKeyboard(field) {
  if (field !== 'chat' && field !== 'letter') return;
  const isChat = field === 'chat';
  const initial = isChat ? state.chatDraft : state.letter.draft;
  if (!tt.showKeyboard) return;
  try {
    tt.showKeyboard({
      defaultValue: initial,
      maxLength: isChat ? 60 : 300,
      multiple: false,
      confirmHold: false,
      confirmType: isChat ? 'send' : 'done',
      success: function () {
        state.activeField = field;
        if (isChat) state.draft = initial;
        draw();
      },
      fail: function () {
        // 键盘不可用时，仍可用快捷话术
      }
    });
  } catch (e) {
    // 忽略键盘异常
  }
}

function commitKeyboard(value, autoSend) {
  if (state.activeField === 'letter') {
    // 输入过程中已经实时同步；键盘完成事件若未带值，保留现有内容
    const typed = String(value == null ? '' : value);
    if (typed) state.letter.draft = typed.slice(0, 300);
    state.activeField = null;
    try {
      if (tt.hideKeyboard) tt.hideKeyboard();
    } catch (e) {
      // 忽略
    }
    draw();
    return;
  }
  if (state.activeField !== 'chat') return;
  const textValue = String(value == null ? state.draft : value).trim().slice(0, 60);
  state.activeField = null;
  state.chatDraft = textValue;
  try {
    if (tt.hideKeyboard) tt.hideKeyboard();
  } catch (e) {
    // 忽略键盘关闭异常
  }
  state.draft = '';
  if (autoSend && textValue) {
    sendChat(textValue);
    return;
  }
  draw();
}

if (tt.onKeyboardInput) {
  tt.onKeyboardInput(function (e) {
    if (state.activeField === 'letter') {
      state.letter.draft = String(e.value || '').slice(0, 300);
      draw();
      return;
    }
    // 输入时同步到底部输入条，发送按钮拿到的就是最新内容
    state.draft = e.value || '';
    state.chatDraft = state.draft;
    draw();
  });
}
if (tt.onKeyboardConfirm) {
  tt.onKeyboardConfirm(function (e) {
    // 键盘上的“发送/完成”直接发出，不再要求再点一次发送按钮
    commitKeyboard(e.value, true);
  });
}
if (tt.onKeyboardComplete) {
  tt.onKeyboardComplete(function (e) {
    if (state.activeField) commitKeyboard(e.value, false);
  });
}

// ---------- 首页动效 ----------
function stopHomeAnimation() {
  homeAnimating = false;
  if (homeAnimTimer != null) {
    clearTimeout(homeAnimTimer);
    homeAnimTimer = null;
  }
}

function startHomeAnimation() {
  if (homeAnimating) return;
  homeAnimating = true;
  homeAnimStart = Date.now();
  const loop = function () {
    if (!homeAnimating || state.screen !== 'home') return;
    draw();
    homeAnimTimer = setTimeout(loop, 50);
  };
  loop();
}

function syncHomeAnimation() {
  if (state.screen === 'home') {
    if (!homeAnimating) startHomeAnimation();
  } else if (homeAnimating) {
    stopHomeAnimation();
  }
}

// ---------- 页面：店门 ----------
function drawHome() {
  clearHits();
  background();

  text('心灵解忧店', VW / 2, TOP + 58, {
    size: 30,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });
  text('一家可以说话的店', VW / 2, TOP + 84, {
    size: 12.5,
    color: C.sub,
    align: 'center'
  });

  // 店面主图：屋檐、灯笼、木桌茶具、折扇与卷轴
  const heroW = VW - 48;
  const heroH = (heroW * 440) / 640;
  const heroY = TOP + 104;
  ctx.save();
  ctx.fillStyle = 'rgba(250, 240, 222, 0.55)';
  rr(24, heroY, heroW, heroH, 16);
  ctx.fill();
  ctx.clip();
  drawStorefront(24, heroY, heroW, heroH, homeAnimating ? Date.now() - homeAnimStart : 0);
  ctx.restore();
  ctx.strokeStyle = 'rgba(176, 138, 90, 0.5)';
  ctx.lineWidth = 1;
  rr(24.5, heroY + 0.5, heroW - 1, heroH - 1, 16);
  ctx.stroke();

  // 店门热区：与主按钮同一去向，点门也能进店
  const dsx = heroW / 640;
  const dsy = heroH / 440;
  addHit(24 + 238 * dsx, heroY + 208 * dsy, 164 * dsx, 148 * dsy, function () {
    state.screen = 'lobby';
    draw();
  });

  const quote = '「灯一直亮着，你什么时候来都行。」';
  text(quote, VW / 2, heroY + heroH + 26, { size: 14, color: C.sub, align: 'center' });

  button('推门进店', 40, VH - 132, VW - 80, 54, {
    primary: true,
    onTap: function () {
      state.screen = 'lobby';
      draw();
    }
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9.5);
  dis.forEach(function (l, i) {
    text(l, VW / 2, VH - 46 + i * 12, {
      size: 9.5,
      color: C.sub,
      align: 'center'
    });
  });
}

// ---------- 页面：堂内 ----------
function drawLobby() {
  clearHits();
  background();

  avatar(52, TOP + 46, 24, C.primaryDark, '店');
  text('店主 · 守灯人', 84, TOP + 40, { size: 15.5, color: C.ink, weight: 'bold' });
  text('正在等你开口', 84, TOP + 58, { size: 11, color: C.sub });

  const bubbleY = TOP + 88;
  const lines = wrap(DATA.LOBBY_GREETING, VW - 48 - 36, 13.5);
  const bubbleH = lines.length * 22 + 30;
  ctx.fillStyle = C.card;
  rr(24, bubbleY, VW - 48, bubbleH, 18);
  ctx.fill();
  let ty = bubbleY + 28;
  lines.forEach(function (l) {
    text(l, 42, ty, { size: 13.5, color: C.ink });
    ty += 22;
  });

  const entryY = bubbleY + bubbleH + 22;
  const compact = VH < 760;
  const entryH = compact ? 76 : 88;
  const step = entryH + 8;
  drawEntry(
    '聊聊天',
    '说说今天，店主听着',
    'chat',
    entryY,
    function () {
      state.screen = 'chat';
      state.chatScroll = 0;
      state.chatDrag = null;
      if (!state.messages.length) {
        state.messages.push({ role: 'assistant', content: DATA.LOBBY_GREETING });
      }
      draw();
      loadChatHistory();
    }
  );
  drawEntry('测测性格', '12 / 93 / 120 题，选一个深度', 'ziwei', entryY + step, function () {
    state.screen = 'modes';
    draw();
  }, entryH);
  drawEntry('大五人格', bigFiveEntryDesc(), 'five', entryY + step * 2, function () {
    launchBigFive();
  }, entryH);
  drawEntry('心事寄笺', '把难开口的事写下来，投入信箱', 'letter', entryY + step * 3, function () {
    state.letter = { draft: '', tag: 0, sentTag: '' };
    state.screen = 'letter';
    draw();
  }, entryH);

  text('想聊就聊，想写就写，不想说也能坐一会儿', VW / 2, entryY + step * 4 + 2, {
    size: 10.5,
    color: C.sub,
    align: 'center'
  });

  button('回店门', 24, VH - 64, VW - 48, 42, {
    size: 13,
    onTap: function () {
      state.screen = 'home';
      draw();
    }
  });
}

function drawEntry(title, desc, kind, y, onTap, h) {
  const eh = h || 88;
  ctx.fillStyle = C.card;
  rr(24, y, VW - 48, eh, 18);
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  rr(24.5, y + 0.5, VW - 49, eh - 1, 18);
  ctx.stroke();

  // 书签小飘带
  ctx.fillStyle = 'rgba(196, 106, 63, 0.42)';
  rr(VW - 58, y, 10, 22, 2);
  ctx.fill();

  // 左侧小图标
  const cy = y + eh / 2;
  ctx.save();
  if (kind === 'chat') {
    ctx.strokeStyle = C.primary;
    ctx.lineWidth = 2;
    rr(42, cy - 12, 30, 22, 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(50, cy + 10);
    ctx.lineTo(48, cy + 18);
    ctx.lineTo(58, cy + 10);
    ctx.stroke();
  } else if (kind === 'ziwei') {
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(57, cy, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(57, cy, 4, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'five') {
    // 大五人格：一个小五边形
    ctx.strokeStyle = '#7E9C8A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const px = 57 + Math.cos(a) * 16;
      const py = cy + Math.sin(a) * 16;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  } else {
    // 心事寄笺：一个信封
    ctx.strokeStyle = '#8A6F8E';
    ctx.lineWidth = 2;
    rr(42, cy - 11, 30, 22, 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(42, cy - 7);
    ctx.lineTo(57, cy + 5);
    ctx.lineTo(72, cy - 7);
    ctx.stroke();
  }
  ctx.restore();

  text(title, 88, y + eh * 0.41, { size: 17, color: C.ink, weight: 'bold' });
  text(desc, 88, y + eh * 0.68, { size: 11.5, color: C.sub });
  text('›', VW - 42, y + eh * 0.57, { size: 22, color: C.sub, align: 'center' });

  addHit(24, y, VW - 48, eh, onTap);
}

// ---------- 页面：聊天 ----------
function bubbleLines(content, isMe) {
  return wrap(content, VW * 0.68, 13.5);
}

function trimLocalMessages() {
  if (state.messages.length > state.chatRetain) {
    state.messages = state.messages.slice(-state.chatRetain);
  }
}

function loadChatHistory() {
  const playerId = getPlayerId();
  apiPost('/api/chat/history', { playerId: playerId }, function (err, d) {
    if (err || !d || !d.ok || !d.messages || !d.messages.length) return;
    if (state.screen !== 'chat') return;
    state.sessionId = d.sessionId || null;
    if (d.retain) state.chatRetain = d.retain;
    state.messages = d.messages.map(function (m) {
      return { role: m.role, content: m.content };
    });
    trimLocalMessages();
    state.chatScroll = 0;
    draw();
  });
}

function drawChat() {
  clearHits();
  background();
  drawWindowLantern(VW - 118, TOP - 26, 104, 230);

  text('‹', 18, TOP + 24, { size: 26, color: C.ink });
  addHit(10, TOP + 2, 40, 40, function () {
    state.screen = 'lobby';
    draw();
  });
  text('与店主聊天', VW / 2, TOP + 18, {
    size: 15,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });

  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(20, TOP + 42);
  ctx.lineTo(VW - 20, TOP + 42);
  ctx.stroke();

  const retainText =
    '已保留 ' + state.messages.length + ' 条 · 最多 ' + state.chatRetain + ' 条 · 上滑回看';
  text(retainText, VW / 2, TOP + 33, {
    size: 9,
    color: '#A2937F',
    align: 'center'
  });

  const areaTop = TOP + 54;
  const areaBottom = VH - 150;
  state.chatAreaTop = areaTop;
  state.chatAreaBottom = areaBottom;

  // 先算总高度，再按 chatScroll 从底部往上排
  const items = state.messages.map(function (msg) {
    const isMe = msg.role === 'user';
    const isSys = msg.role === 'system';
    const lines = bubbleLines(msg.content, isMe);
    const h = lines.length * 20 + (isSys ? 16 : 22);
    return { msg: msg, lines: lines, h: h, isMe: isMe, isSys: isSys };
  });
  let totalH = 0;
  items.forEach(function (item, i) {
    totalH += item.h + (i ? 10 : 0);
  });
  state.chatMaxScroll = Math.max(0, totalH - (areaBottom - areaTop));
  state.chatScroll = Math.min(Math.max(state.chatScroll, 0), state.chatMaxScroll);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, areaTop, VW, areaBottom - areaTop);
  ctx.clip();

  let cursor = areaBottom + state.chatScroll;
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    const y = cursor - item.h;
    if (y < areaBottom && cursor > areaTop) {
      if (item.isSys) {
        text(item.lines[0] || '', VW / 2, y + 14, {
          size: 11,
          color: C.sub,
          align: 'center'
        });
      } else {
        const w = Math.max.apply(null, item.lines.map(function (l) {
          ctx.font = 'normal 13.5px sans-serif';
          return ctx.measureText(l).width;
        })) + 26;
        const x = item.isMe ? VW - 20 - w : 20;
        ctx.fillStyle = item.isMe ? C.me : C.card;
        rr(x, y, w, item.h, 14);
        ctx.fill();
        if (!item.isMe) {
          ctx.strokeStyle = C.line;
          ctx.lineWidth = 1;
          rr(x + 0.5, y + 0.5, w - 1, item.h - 1, 14);
          ctx.stroke();
        }
        let ly = y + 18;
        item.lines.forEach(function (l) {
          text(l, x + 13, ly, { size: 13.5, color: C.ink });
          ly += 20;
        });
      }
    }
    cursor -= item.h + 10;
  }

  if (state.busy && state.chatScroll === 0) {
    const dots = ['·', '··', '···'][Math.floor(Date.now() / 400) % 3];
    ctx.fillStyle = C.card;
    rr(20, areaBottom - 34, 92, 32, 14);
    ctx.fill();
    text('店主在想 ' + dots, 33, areaBottom - 13, { size: 11.5, color: C.sub });
  }
  ctx.restore();

  if (state.chatScroll > 0) {
    const bw = 64;
    const bh = 24;
    const bx = VW - 20 - bw;
    const by = areaBottom - 30;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    rr(bx, by, bw, bh, 12);
    ctx.fill();
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    rr(bx + 0.5, by + 0.5, bw - 1, bh - 1, 12);
    ctx.stroke();
    text('↓ 最新', bx + bw / 2, by + 16, { size: 10.5, color: C.sub, align: 'center' });
    addHit(bx, by, bw, bh, function () {
      state.chatScroll = 0;
      draw();
    });
  }

  // 快捷话术
  const quickY = VH - 138;
  let qx = 20;
  state.quickChat.forEach(function (q) {
    const w = pillWidth(q, 10.5);
    if (qx + w > VW - 20) return;
    pill(q, qx, quickY, { size: 10.5, h: 26, bg: C.chip, color: C.sub });
    addHit(qx, quickY, w, 26, function () {
      sendChat(q);
    });
    qx += w + 8;
  });

  // 输入条
  const barY = VH - 96;
  const barH = 46;
  ctx.fillStyle = C.card;
  rr(20, barY, VW - 96, barH, 14);
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  rr(20.5, barY + 0.5, VW - 97, barH - 1, 14);
  ctx.stroke();

  const draft = currentChatDraft();
  const showDraft = draft || '和店主说点什么…';
  text(showDraft.slice(0, 18), 34, barY + 28, {
    size: 13,
    color: draft ? C.ink : '#A99C8D'
  });
  addHit(20, barY, VW - 96, barH, function () {
    openKeyboard('chat');
  });

  button('发送', VW - 68, barY, 48, barH, {
    primary: true,
    radius: 14,
    size: 13,
    disabled: state.busy,
    onTap: function () {
      const textValue = currentChatDraft().trim();
      if (!textValue) {
        openKeyboard('chat');
        return;
      }
      sendChat(textValue);
    }
  });

  text(DATA.DISCLAIMER.slice(0, 22) + '…', VW / 2, VH - 26, {
    size: 9,
    color: '#A2937F',
    align: 'center'
  });
}

// 断网时的本地兜底：只做情绪陪伴，不复述用户原话，也不涉及任何预测
function offlineReply() {
  return (
    '灯芯晃了一下，信号没接上。不过你说的，我都听见了。先不用急着解决它，给自己倒杯温水，把肩膀松一松。等灯稳了，我们再慢慢说。'
  );
}

function sendChat(textValue) {
  const content = String(textValue || '').trim().slice(0, 120);
  if (!content || state.busy) return;
  state.activeField = null;
  try {
    if (tt.hideKeyboard) tt.hideKeyboard();
  } catch (e) {
    // 忽略
  }
  state.draft = '';
  state.chatDraft = '';
  state.messages.push({ role: 'user', content: content });
  trimLocalMessages();
  state.chatScroll = 0;
  state.chatDrag = null;
  state.busy = true;
  draw();

  const history = state.messages
    .filter(function (m) {
      return m.role === 'user' || m.role === 'assistant';
    })
    .slice(-8);

  apiPost(
    '/api/chat',
    {
      playerId: getPlayerId(),
      sessionId: state.sessionId,
      message: content,
      // 数据库不可用时，服务端仍可用这份最近上下文
      messages: history,
      // 最近一次测试结果：让店主按这个人的性格调整语气
      personality: latestPersonality()
    },
    function (err, d) {
      state.busy = false;
      if (err || !d || !d.ok || !d.reply) {
        // 不让原始网络错误出现在聊天里，用店主口吻兜底
        state.messages.push({ role: 'assistant', content: offlineReply() });
      } else {
        if (d.sessionId) state.sessionId = d.sessionId;
        state.messages.push({ role: 'assistant', content: d.reply });
      }
      trimLocalMessages();
      state.chatScroll = 0;
      draw();
    }
  );
}

// ---------- 本地存储与结果 ----------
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

function readSaved(mode) {
  try {
    const raw = tt.getStorageSync('destiny_result_' + mode);
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!data || !data.type || !data.sections || !data.sections.length) return null;
    return data;
  } catch (e) {
    return null;
  }
}

function readLatest() {
  try {
    const raw = tt.getStorageSync('destiny_latest_result');
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!data || !data.type || !data.sections || !data.sections.length) return null;
    return data;
  } catch (e) {
    return null;
  }
}

function saveResult(saved) {
  try {
    const raw = JSON.stringify(saved);
    tt.setStorageSync('destiny_result_' + saved.mode, raw);
    tt.setStorageSync('destiny_latest_result', raw);
  } catch (e) {
    // 存储不可用时只在本局有效
  }
}

function loadLastTime(mode) {
  try {
    const v = Number(tt.getStorageSync('destiny_last_' + mode));
    if (v > 0) return '上次用时 ' + formatDuration(v);
  } catch (e) {
    // 忽略
  }
  return '';
}

function saveLastTime(mode, seconds) {
  try {
    tt.setStorageSync('destiny_last_' + mode, seconds);
  } catch (e) {
    // 忽略
  }
}

function readBigFive() {
  try {
    const raw = tt.getStorageSync('destiny_bigfive_result');
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!data || !data.dims || data.dims.length !== 5) return null;
    return data;
  } catch (e) {
    return null;
  }
}

function bigFiveEntryDesc() {
  const saved = readBigFive();
  if (!saved) return '20 题，看五种性格底色';
  return '上次：' + saved.topName + '最高 · ' + formatSavedAt(saved.savedAt);
}

function latestPersonality() {
  const saved = readLatest();
  if (!saved) return null;
  return {
    type: saved.type,
    typeName: saved.typeName,
    alias: saved.alias,
    dimensions: (saved.dimensions || []).map(function (d) {
      return { key: d.key, left: d.left, leftPct: d.leftPct, right: d.right, rightPct: d.rightPct };
    }),
    functions: (saved.fnResults || []).slice(0, 3).map(function (f) {
      return { key: f.key, level: f.level, pct: f.pct };
    })
  };
}

function getModeMeta(mode) {
  const list = DATA.QUIZ_MODES || [];
  for (let i = 0; i < list.length; i++) {
    if (list[i].key === mode) return list[i];
  }
  return list[0] || { key: 'quick', name: '12 题 · 快速版', count: 12, hint: '' };
}

// ---------- 计分 ----------
function functionLevel(pct) {
  if (pct >= 18) return '强';
  if (pct >= 10) return '中';
  return '弱';
}

function fnSummary(list) {
  if (!list.length) return '这一次没有采集到认知功能数据，可以先把它当作一次四维参考。';
  const head = list.slice(0, 3).map(function (f) {
    return f.key + ' ' + f.level;
  }).join(' · ');
  const lines = list.slice(0, 3).map(function (f) {
    let desc = '';
    (DATA.FUNCTIONS || []).forEach(function (x) {
      if (x.key === f.key) desc = x.desc;
    });
    return f.key + '（' + f.name + '，' + f.pct + '%）：' + desc;
  });
  return '你的认知功能倾向：' + head + '\n\n' + lines.join('\n\n') +
    '\n\n这里的强弱只代表你更常使用哪种方式，不代表能力高低，也会随情境变化。';
}

function buildSections(type, mode, fnResults) {
  const profile = (PROFILES.TYPE_PROFILES || {})[type] || { core: '', reps: '', blind: '' };
  const combo = (PROFILES.TYPE_COMBO || {})[type];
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
  const counts = [
    { left: 0, right: 0 },
    { left: 0, right: 0 },
    { left: 0, right: 0 },
    { left: 0, right: 0 }
  ];
  const fnCounts = {};
  let fnTotal = 0;
  (answers || []).forEach(function (choice, i) {
    const q = bank[i];
    if (!q) return;
    const opt = choice === 'a' ? q.a : q.b;
    const dim = DATA.DIMENSIONS[q.dim];
    if (!dim) return;
    if (opt.pole === dim.left) counts[q.dim].left += 1;
    else counts[q.dim].right += 1;
    if (opt.fn) {
      fnCounts[opt.fn] = (fnCounts[opt.fn] || 0) + 1;
      fnTotal += 1;
    }
  });

  let type = '';
  const dims = [];
  DATA.DIMENSIONS.forEach(function (d, i) {
    const c = counts[i];
    const total = c.left + c.right;
    const leftPct = total ? Math.round((c.left / total) * 100) : 50;
    const chosen = c.left >= c.right ? d.left : d.right;
    type += chosen;
    dims.push({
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

  const fnResults = (DATA.FUNCTIONS || []).map(function (f) {
    const count = fnCounts[f.key] || 0;
    const pct = fnTotal ? Math.round((count / fnTotal) * 100) : 0;
    return { key: f.key, name: f.name, pct: pct, level: functionLevel(pct) };
  }).filter(function () {
    return fnTotal > 0;
  }).sort(function (a, b) {
    return b.pct - a.pct;
  });

  const meta = DATA.TYPE_META[type] || { name: '未命名的旅人', tagline: '' };
  const combo = (PROFILES.TYPE_COMBO || {})[type];
  return {
    type: type,
    typeName: meta.name,
    alias: combo ? combo.alias : '',
    tagline: meta.tagline,
    dimensions: dims,
    fnResults: fnResults,
    sections: buildSections(type, mode, fnResults)
  };
}

// ---------- 页面：心事寄笺 ----------
function saveLetter(tag, content) {
  try {
    const raw = tt.getStorageSync('destiny_letters');
    let list = [];
    if (Array.isArray(raw)) list = raw;
    else if (typeof raw === 'string' && raw) list = JSON.parse(raw);
    list.push({ tag: tag, content: content, at: Date.now() });
    tt.setStorageSync('destiny_letters', JSON.stringify(list.slice(-20)));
  } catch (e) {
    // 存储不可用时只在本局有效
  }
}

function drawLetter() {
  clearHits();
  background();

  text('‹', 18, TOP + 24, { size: 26, color: C.ink });
  addHit(10, TOP + 2, 40, 40, function () {
    state.screen = 'lobby';
    draw();
  });
  text('心事寄笺', VW / 2, TOP + 24, {
    size: 20,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });
  text('难以启齿之事，可寄于此笺', VW / 2, TOP + 46, {
    size: 11,
    color: C.sub,
    align: 'center'
  });

  const paperY = TOP + 74;
  const paperH = VH - paperY - 136;
  ctx.fillStyle = '#FDF8EE';
  rr(24, paperY, VW - 48, paperH, 10);
  ctx.fill();
  ctx.strokeStyle = '#E6D6C0';
  ctx.lineWidth = 1;
  rr(24.5, paperY + 0.5, VW - 49, paperH - 1, 10);
  ctx.stroke();

  // 信笺横线与左侧红边
  ctx.strokeStyle = 'rgba(164, 127, 78, 0.12)';
  for (let i = 0; i < 14; i++) {
    const ly = paperY + 64 + i * 22;
    if (ly > paperY + paperH - 58) break;
    ctx.beginPath();
    ctx.moveTo(42, ly);
    ctx.lineTo(VW - 42, ly);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(196, 106, 63, 0.22)';
  ctx.beginPath();
  ctx.moveTo(40, paperY + 18);
  ctx.lineTo(40, paperY + paperH - 18);
  ctx.stroke();

  // 信笺上的书签与信封贴纸
  drawBookmark(VW - 64, paperY - 26, 50, 53);
  drawEnvelope(30, paperY - 18, 78, 52);

  text('我想倾诉的事', VW / 2, paperY + 38, {
    size: 17,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });

  // 点击信纸区域唤起键盘（标签区域除外）
  addHit(24, paperY, VW - 48, paperH - 58, function () {
    openKeyboard('letter');
  });

  const draft = state.letter.draft;
  const bodyTop = paperY + 66;
  const bodyLines = draft
    ? wrap(draft, VW - 84, 13)
    : ['此处可写心事，不必成章，亦不必有理……'];
  const maxLines = Math.max(3, Math.floor((paperH - 150) / 22));
  bodyLines.slice(0, maxLines).forEach(function (l, i) {
    let line = l;
    if (i === maxLines - 1 && bodyLines.length > maxLines) line = line + '…';
    text(line, 46, bodyTop + i * 22, {
      size: 13,
      color: draft ? C.ink : '#B9A894'
    });
  });

  const tagW = 48;
  const gap = 8;
  let tx = (VW - (LETTER_TAGS.length * tagW + (LETTER_TAGS.length - 1) * gap)) / 2;
  const tagY = paperY + paperH - 48;
  LETTER_TAGS.forEach(function (label, i) {
    const on = i === state.letter.tag;
    ctx.fillStyle = on ? '#E8A06A' : 'rgba(255, 253, 250, 0.9)';
    rr(tx, tagY, tagW, 30, 8);
    ctx.fill();
    ctx.strokeStyle = on ? '#D98B50' : '#E2D2BC';
    ctx.lineWidth = 1;
    rr(tx + 0.5, tagY + 0.5, tagW - 1, 29, 8);
    ctx.stroke();
    text(label, tx + tagW / 2, tagY + 20, {
      size: 11,
      color: on ? '#FFFFFF' : C.sub,
      weight: on ? 'bold' : 'normal',
      align: 'center'
    });
    addHit(tx, tagY, tagW, 30, function () {
      state.letter.tag = i;
      draw();
    });
    tx += tagW + gap;
  });

  text('信只留在这台设备上，不会发给别人', VW / 2, VH - 122, {
    size: 9.5,
    color: '#A2937F',
    align: 'center'
  });
  button('投入信箱', 24, VH - 104, VW - 48, 48, {
    primary: true,
    size: 14,
    onTap: submitLetter
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9);
  dis.slice(-1).forEach(function (l) {
    text(l, VW / 2, VH - 36, { size: 9, color: '#A2937F', align: 'center' });
  });
}

function submitLetter() {
  const content = String(state.letter.draft || '').trim();
  if (!content) {
    if (tt.showToast) tt.showToast({ title: '写一句也可以', icon: 'none' });
    return;
  }
  const tag = LETTER_TAGS[state.letter.tag] || '';
  saveLetter(tag, content);
  state.letter.sentTag = tag;
  state.screen = 'letterSent';
  draw();
}

function drawLetterSent() {
  clearHits();
  background();

  drawEnvelope(VW / 2 - 55, TOP + 78, 110, 73);
  text('信已投入信箱', VW / 2, TOP + 188, {
    size: 23,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });

  const body = '关于「' + (state.letter.sentTag || '心事') + '」的心事，已经替你收好。写出来，本身就是一种安放。';
  const lines = wrap(body, VW - 96, 13.5);
  lines.forEach(function (l, i) {
    text(l, VW / 2, TOP + 234 + i * 24, {
      size: 13.5,
      color: C.ink,
      align: 'center'
    });
  });
  text('这封信只留在这台设备上，不会发给别人。', VW / 2, TOP + 234 + lines.length * 24 + 20, {
    size: 10,
    color: '#A2937F',
    align: 'center'
  });

  const bw = (VW - 48 - 12) / 2;
  button('再写一封', 24, VH - 104, bw, 48, {
    primary: true,
    size: 13.5,
    onTap: function () {
      state.letter = { draft: '', tag: 0, sentTag: '' };
      state.screen = 'letter';
      draw();
    }
  });
  button('回店门', 24 + bw + 12, VH - 104, bw, 48, {
    size: 13.5,
    onTap: function () {
      state.screen = 'home';
      draw();
    }
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9);
  dis.slice(-1).forEach(function (l) {
    text(l, VW / 2, VH - 36, { size: 9, color: '#A2937F', align: 'center' });
  });
}

// ---------- 页面：版本选择 ----------
function drawModes() {
  clearHits();
  background();

  text('‹', 18, TOP + 24, { size: 26, color: C.ink });
  addHit(10, TOP + 2, 40, 40, function () {
    state.screen = 'lobby';
    draw();
  });
  text('选择测试版本', VW / 2, TOP + 18, {
    size: 15,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });
  text('题越多，看得越细；不确定就先从快速版开始', VW / 2, TOP + 44, {
    size: 10.5,
    color: '#A2937F',
    align: 'center'
  });

  const list = DATA.QUIZ_MODES || [];
  list.forEach(function (m, i) {
    const y = TOP + 74 + i * 116;
    ctx.fillStyle = C.card;
    rr(24, y, VW - 48, 102, 18);
    ctx.fill();
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    rr(24.5, y + 0.5, VW - 49, 101, 18);
    ctx.stroke();

    text(m.name, 42, y + 30, { size: 15.5, color: C.ink, weight: 'bold' });
    text(m.count + ' 题', VW - 42, y + 30, {
      size: 11,
      color: C.primary,
      weight: 'bold',
      align: 'right'
    });
    text(m.hint, 42, y + 52, { size: 11, color: C.sub });

    addHit(24, y, VW - 48, 102, function () {
      launchQuiz(m.key);
    });

    const saved = readSaved(m.key);
    const lastText = saved
      ? saved.type + ' · ' + saved.typeName + ' · ' + formatDuration(saved.duration)
      : loadLastTime(m.key);
    if (lastText) {
      text(lastText, 42, y + 72, { size: 9.5, color: '#A2937F' });
    }
    if (saved) {
      text('查看上次结果 ›', VW - 42, y + 72, {
        size: 9.5,
        color: C.primary,
        align: 'right'
      });
      addHit(36, y + 56, 116, 24, function () {
        viewSaved(m.key);
      });
    }
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9);
  dis.slice(-2).forEach(function (l, i) {
    text(l, VW / 2, VH - 40 + i * 11, {
      size: 9,
      color: '#A2937F',
      align: 'center'
    });
  });
}

function viewSaved(mode) {
  const saved = readSaved(mode);
  if (!saved) return;
  state.quiz = {
    index: 0,
    answers: [],
    result: {
      type: saved.type,
      typeName: saved.typeName,
      alias: saved.alias,
      dimensions: saved.dimensions,
      fnResults: saved.fnResults || [],
      sections: saved.sections
    },
    error: '',
    loading: false,
    bank: BANKS[mode] || DATA.QUIZ,
    mode: mode,
    page: 0,
    duration: saved.duration,
    savedAt: saved.savedAt
  };
  state.screen = 'result';
  draw();
}

// ---------- 页面：性格问卷 ----------
function quizProgress() {
  return state.quiz.answers.filter(function (a) {
    return a === 'a' || a === 'b';
  }).length;
}

function launchQuiz(mode) {
  state.quiz = {
    index: 0,
    answers: [],
    result: null,
    error: '',
    loading: false,
    bank: BANKS[mode] || DATA.QUIZ,
    mode: mode,
    page: 0,
    duration: 0,
    savedAt: 0,
    startedAt: Date.now()
  };
  state.screen = 'quiz';
  draw();
}

function drawQuiz() {
  clearHits();
  background();
  drawBranchLantern(VW - 130, TOP - 24, 112, 172);
  const bank = state.quiz.bank;
  const mode = state.quiz.mode;

  text('‹', 18, TOP + 24, { size: 26, color: C.ink });
  addHit(10, TOP + 2, 40, 40, function () {
    state.screen = 'modes';
    draw();
  });
  text(getModeMeta(mode).name, VW / 2, TOP + 18, {
    size: 14,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });

  const q = bank[state.quiz.index];
  const step = state.quiz.index + 1;
  const total = bank.length;
  text('第 ' + step + ' / ' + total + ' 题', 24, TOP + 56, {
    size: 11.5,
    color: C.sub
  });
  text('跟着第一反应选就好', VW - 24, TOP + 56, {
    size: 10.5,
    color: '#A2937F',
    align: 'right'
  });

  const barX = 24;
  const barY = TOP + 68;
  const barW = VW - 48;
  ctx.fillStyle = '#EADCCB';
  rr(barX, barY, barW, 6, 3);
  ctx.fill();
  ctx.fillStyle = C.primary;
  rr(barX, barY, Math.max(6, (barW * step) / total), 6, 3);
  ctx.fill();

  ctx.fillStyle = C.card;
  rr(24, TOP + 96, VW - 48, 142, 18);
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  rr(24.5, TOP + 96.5, VW - 49, 141, 18);
  ctx.stroke();

  const qLines = wrap(q.text, VW - 84, 16.5, 'bold');
  let qy = TOP + 136;
  qLines.forEach(function (l) {
    text(l, 40, qy, { size: 16.5, color: C.ink, weight: 'bold' });
    qy += 26;
  });
  text('不用想太久，选更接近你的那个', 40, TOP + 216, {
    size: 10.5,
    color: '#A2937F'
  });

  const optY = [TOP + 264, TOP + 348];
  [q.a, q.b].forEach(function (opt, i) {
    const y = optY[i];
    paperStrip(24, y, VW - 48, 68, 16);
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    rr(24.5, y + 0.5, VW - 49, 67, 16);
    ctx.stroke();

    ctx.fillStyle = i === 0 ? '#FFF3D9' : C.chip;
    ctx.beginPath();
    ctx.arc(50, y + 34, 15, 0, Math.PI * 2);
    ctx.fill();
    text(i === 0 ? 'A' : 'B', 50, y + 39, {
      size: 13,
      color: i === 0 ? '#8A6414' : C.sub,
      weight: 'bold',
      align: 'center'
    });

    const lines = wrap(opt.label, VW - 110, 13.5);
    let ly = y + (lines.length > 1 ? 27 : 39);
    lines.forEach(function (l) {
      text(l, 76, ly, { size: 13.5, color: C.ink });
      ly += 19;
    });

    addHit(24, y, VW - 48, 68, function () {
      answerQuiz(i === 0 ? 'a' : 'b');
    });
  });

  if (state.quiz.index > 0) {
    text('‹ 上一题', 24, TOP + 446, { size: 11.5, color: C.sub });
    addHit(16, TOP + 428, 90, 30, function () {
      state.quiz.index -= 1;
      state.quiz.answers[state.quiz.index] = '';
      draw();
    });
  }
  text('已答 ' + quizProgress() + ' 题', VW - 24, TOP + 446, {
    size: 10.5,
    color: '#A2937F',
    align: 'right'
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9);
  dis.slice(-2).forEach(function (l, i) {
    text(l, VW / 2, VH - 40 + i * 11, {
      size: 9,
      color: '#A2937F',
      align: 'center'
    });
  });
}

function answerQuiz(choice) {
  state.quiz.answers[state.quiz.index] = choice;
  if (state.quiz.index < state.quiz.bank.length - 1) {
    state.quiz.index += 1;
    draw();
    return;
  }
  submitPersonality();
}

function submitPersonality() {
  const mode = state.quiz.mode;
  const bank = state.quiz.bank;
  const answers = state.quiz.answers.slice(0, bank.length);
  const seconds = state.quiz.startedAt ? Math.round((Date.now() - state.quiz.startedAt) / 1000) : 0;
  const duration = Math.max(1, seconds);
  const profile = computeProfile(answers, bank, mode);
  const savedAt = Date.now();
  saveLastTime(mode, duration);
  saveResult({
    mode: mode,
    modeName: getModeMeta(mode).name,
    type: profile.type,
    typeName: profile.typeName,
    alias: profile.alias,
    dimensions: profile.dimensions,
    fnResults: profile.fnResults,
    sections: profile.sections,
    duration: duration,
    savedAt: savedAt
  });
  state.quiz.result = profile;
  state.quiz.duration = duration;
  state.quiz.savedAt = savedAt;
  state.quiz.page = 0;
  state.screen = 'result';
  draw();
}

// ---------- 页面：性格结果 ----------
// 按段落分页：每页从段标题开始，过长段落自动加「（续）」
function buildResultPages(perPage) {
  const r = state.quiz.result;
  const pages = [];
  let cur = [];
  if (!r) return pages;

  function flush() {
    if (cur.length) {
      pages.push(cur);
      cur = [];
    }
  }

  (r.sections || []).forEach(function (s) {
    const body = wrap(s.text, VW - 56, 13).map(function (l) {
      return { text: l, title: false };
    });
    const block = [{ text: s.title, title: true }].concat(body);

    if (block.length > perPage) {
      flush();
      let rest = body.slice();
      let first = true;
      while (rest.length) {
        const title = first ? s.title : s.title + '（续）';
        const take = rest.slice(0, perPage - 1);
        pages.push([{ text: title, title: true }].concat(take));
        rest = rest.slice(take.length);
        first = false;
      }
      return;
    }

    // 留一行与上一段隔开
    if (cur.length && cur.length + block.length + 1 > perPage) flush();
    if (cur.length) cur.push({ text: '', title: false });
    cur = cur.concat(block);
  });

  flush();
  return pages;
}

function drawQuizResult() {
  clearHits();
  background();

  const r = state.quiz.result || computeProfile([], DATA.QUIZ, 'quick');
  const modeMeta = getModeMeta(state.quiz.mode);
  text('你的人格类型', VW / 2, TOP + 20, { size: 13, color: C.sub, align: 'center' });
  text(r.type, VW / 2, TOP + 64, {
    size: 38,
    color: C.primary,
    weight: 'bold',
    align: 'center'
  });
  text(r.typeName, VW / 2, TOP + 90, {
    size: 16,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });
  if (r.alias) {
    text(r.alias, VW / 2, TOP + 108, { size: 10.5, color: C.primary, align: 'center' });
  }
  text(modeMeta.name + ' · 用时 ' + formatDuration(state.quiz.duration || 1), VW / 2, TOP + 124, {
    size: 9.5,
    color: '#A2937F',
    align: 'center'
  });
  if (state.quiz.savedAt) {
    text('已保存 ' + formatSavedAt(state.quiz.savedAt), VW / 2, TOP + 137, {
      size: 9,
      color: '#B5A58F',
      align: 'center'
    });
  }

  const dimTop = TOP + 158;
  (r.dimensions || []).forEach(function (d, i) {
    const y = dimTop + i * 27;
    const pickedLeft = d.chosen === d.left;
    text(d.left + ' ' + d.leftName, 24, y, {
      size: 10,
      color: pickedLeft ? C.primary : C.sub,
      weight: pickedLeft ? 'bold' : 'normal'
    });
    text(d.right + ' ' + d.rightName, VW - 24, y, {
      size: 10,
      color: pickedLeft ? C.sub : C.primary,
      weight: pickedLeft ? 'normal' : 'bold',
      align: 'right'
    });

    const bx = 112;
    const bw = VW - 224;
    const by = y - 6;
    ctx.fillStyle = '#EADCCB';
    rr(bx, by, bw, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = pickedLeft ? C.primary : C.gold;
    rr(bx, by, Math.max(4, (bw * d.leftPct) / 100), 5, 2.5);
    ctx.fill();
    text(d.leftPct + '%', bx - 8, y, { size: 9, color: C.sub, align: 'right' });
    text(d.rightPct + '%', bx + bw + 8, y, { size: 9, color: C.sub });
  });

  const textTop = TOP + 276;
  const textBottom = VH - 148;
  const lineH = 21;
  const perPage = Math.max(4, Math.floor((textBottom - textTop) / lineH));
  const pages = buildResultPages(perPage);
  state.pageCount = Math.max(1, pages.length);
  const page = Math.min(state.quiz.page || 0, state.pageCount - 1);
  state.quiz.page = page;
  let ty = textTop + 12;
  (pages[page] || []).forEach(function (item) {
    if (item.text) {
      if (item.title) {
        text(item.text, 28, ty, { size: 11.5, color: C.primary, weight: 'bold' });
      } else {
        text(item.text, 28, ty, { size: 12, color: C.ink });
      }
    }
    ty += lineH;
  });

  if (state.pageCount > 1) {
    const py = VH - 138;
    if (page > 0) {
      text('‹ 上一页', 28, py, { size: 11.5, color: C.primary });
      addHit(20, py - 16, 80, 30, function () {
        state.quiz.page = page - 1;
        draw();
      });
    }
    text('第 ' + (page + 1) + ' / ' + state.pageCount + ' 页', VW / 2, py, {
      size: 10.5,
      color: C.sub,
      align: 'center'
    });
    if (page < state.pageCount - 1) {
      text('下一页 ›', VW - 28, py, {
        size: 11.5,
        color: C.primary,
        align: 'right'
      });
      addHit(VW - 100, py - 16, 80, 30, function () {
        state.quiz.page = page + 1;
        draw();
      });
    }
  }

  const bw = (VW - 48 - 12) / 2;
  button('再测一次', 24, VH - 92, bw, 46, {
    primary: true,
    size: 13.5,
    onTap: function () {
      launchQuiz(state.quiz.mode);
    }
  });
  button('回店门', 24 + bw + 12, VH - 92, bw, 46, {
    size: 13.5,
    onTap: function () {
      state.screen = 'home';
      draw();
    }
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9);
  dis.slice(-2).forEach(function (l, i) {
    text(l, VW / 2, VH - 32 + i * 11, {
      size: 9,
      color: '#A2937F',
      align: 'center'
    });
  });
}

// ---------- 页面：大五人格 ----------
function launchBigFive() {
  state.bf = { index: 0, answers: [], result: null, duration: 0, savedAt: 0, startedAt: Date.now() };
  state.screen = 'bigfive';
  draw();
}

function bfProgress() {
  return state.bf.answers.filter(function (a) {
    return a > 0;
  }).length;
}

function drawBigFive() {
  clearHits();
  background();
  drawBranchLantern(VW - 130, TOP - 24, 112, 172);

  text('‹', 18, TOP + 24, { size: 26, color: C.ink });
  addHit(10, TOP + 2, 40, 40, function () {
    state.screen = 'lobby';
    draw();
  });
  text('大五人格', VW / 2, TOP + 18, {
    size: 15,
    color: C.ink,
    weight: 'bold',
    align: 'center'
  });

  const q = BF.BF_QUESTIONS[state.bf.index];
  const step = state.bf.index + 1;
  const total = BF.BF_QUESTIONS.length;
  text('第 ' + step + ' / ' + total + ' 题', 24, TOP + 56, { size: 11.5, color: C.sub });
  text('按平时的样子选', VW - 24, TOP + 56, {
    size: 10.5,
    color: '#A2937F',
    align: 'right'
  });

  const barX = 24;
  const barY = TOP + 68;
  const barW = VW - 48;
  ctx.fillStyle = '#EADCCB';
  rr(barX, barY, barW, 6, 3);
  ctx.fill();
  ctx.fillStyle = C.primary;
  rr(barX, barY, Math.max(6, (barW * step) / total), 6, 3);
  ctx.fill();

  ctx.fillStyle = C.card;
  rr(24, TOP + 96, VW - 48, 118, 18);
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  rr(24.5, TOP + 96.5, VW - 49, 117, 18);
  ctx.stroke();

  const qLines = wrap(q.text, VW - 84, 15.5, 'bold');
  let qy = TOP + 134;
  qLines.forEach(function (l) {
    text(l, 40, qy, { size: 15.5, color: C.ink, weight: 'bold' });
    qy += 24;
  });
  text('没有对错，选更接近你日常状态的那个', 40, TOP + 192, {
    size: 10.5,
    color: '#A2937F'
  });

  const optTop = TOP + 238;
  BF.BF_OPTIONS.forEach(function (opt, i) {
    const y = optTop + i * 62;
    paperStrip(24, y, VW - 48, 54, 16);
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    rr(24.5, y + 0.5, VW - 49, 53, 16);
    ctx.stroke();

    for (let d = 0; d < 5; d++) {
      ctx.beginPath();
      ctx.arc(48 + d * 16, y + 27, 4, 0, Math.PI * 2);
      ctx.fillStyle = d < opt.value ? C.primary : '#E7DACB';
      ctx.fill();
    }
    text(opt.label, 148, y + 32, { size: 13, color: C.ink });

    addHit(24, y, VW - 48, 54, function () {
      answerBigFive(opt.value);
    });
  });

  if (state.bf.index > 0) {
    text('‹ 上一题', 24, VH - 78, { size: 11.5, color: C.sub });
    addHit(16, VH - 96, 90, 30, function () {
      state.bf.index -= 1;
      state.bf.answers[state.bf.index] = 0;
      draw();
    });
  }
  text('已答 ' + bfProgress() + ' 题', VW - 24, VH - 78, {
    size: 10.5,
    color: '#A2937F',
    align: 'right'
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9);
  dis.slice(-2).forEach(function (l, i) {
    text(l, VW / 2, VH - 40 + i * 11, {
      size: 9,
      color: '#A2937F',
      align: 'center'
    });
  });
}

function answerBigFive(value) {
  state.bf.answers[state.bf.index] = value;
  if (state.bf.index < BF.BF_QUESTIONS.length - 1) {
    state.bf.index += 1;
    draw();
    return;
  }
  submitBigFive();
}

function submitBigFive() {
  const seconds = state.bf.startedAt ? Math.round((Date.now() - state.bf.startedAt) / 1000) : 0;
  const duration = Math.max(1, seconds);
  const result = BF.computeBigFive(state.bf.answers.slice(0, BF.BF_QUESTIONS.length));
  const savedAt = Date.now();
  try {
    tt.setStorageSync('destiny_bigfive_result', JSON.stringify({
      dims: result.dims,
      summary: result.summary,
      topName: result.topName,
      lowName: result.lowName,
      duration: duration,
      savedAt: savedAt
    }));
  } catch (e) {
    // 忽略
  }
  state.bf.result = result;
  state.bf.duration = duration;
  state.bf.savedAt = savedAt;
  state.screen = 'bigfiveResult';
  draw();
}

function drawRadar(cx, cy, R, dims) {
  const N = 5;
  function pt(i, ratio) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / N;
    return [cx + Math.cos(a) * R * ratio, cy + Math.sin(a) * R * ratio];
  }
  let i;
  for (let ring = 1; ring <= 5; ring++) {
    ctx.beginPath();
    for (i = 0; i < N; i++) {
      const p = pt(i, ring / 5);
      if (i === 0) ctx.moveTo(p[0], p[1]);
      else ctx.lineTo(p[0], p[1]);
    }
    ctx.closePath();
    ctx.strokeStyle = ring === 5 ? '#DCCBB8' : '#E7DACB';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  for (i = 0; i < N; i++) {
    const p = pt(i, 1);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(p[0], p[1]);
    ctx.strokeStyle = '#EFE4D6';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.beginPath();
  dims.forEach(function (d, k) {
    const p = pt(k, Math.max(0.04, d.pct / 100));
    if (k === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(196, 106, 63, 0.18)';
  ctx.fill();
  ctx.strokeStyle = '#C46A3F';
  ctx.lineWidth = 2;
  ctx.stroke();

  dims.forEach(function (d, k) {
    const p = pt(k, Math.max(0.04, d.pct / 100));
    ctx.beginPath();
    ctx.arc(p[0], p[1], 2.6, 0, Math.PI * 2);
    ctx.fillStyle = '#C46A3F';
    ctx.fill();

    const a = -Math.PI / 2 + (k * Math.PI * 2) / N;
    const lx = cx + Math.cos(a) * (R + 18);
    const ly = cy + Math.sin(a) * (R + 18);
    const align = Math.cos(a) > 0.25 ? 'left' : Math.cos(a) < -0.25 ? 'right' : 'center';
    text(d.name, lx, ly - 6, { size: 10.5, color: C.ink, weight: 'bold', align: align });
    text(d.pct + '%', lx, ly + 7, { size: 9.5, color: C.sub, align: align });
  });
}

function drawBigFiveResult() {
  clearHits();
  background();
  const r = state.bf.result;
  if (!r) return;

  text('你的五维性格底色', VW / 2, TOP + 20, { size: 12, color: C.sub, align: 'center' });
  text(r.topName + '最突出', VW / 2, TOP + 50, {
    size: 23,
    color: C.primary,
    weight: 'bold',
    align: 'center'
  });
  text('大五人格 · 用时 ' + formatDuration(state.bf.duration || 1), VW / 2, TOP + 68, {
    size: 9.5,
    color: '#A2937F',
    align: 'center'
  });
  if (state.bf.savedAt) {
    text('已保存 ' + formatSavedAt(state.bf.savedAt), VW / 2, TOP + 80, {
      size: 9,
      color: '#B5A58F',
      align: 'center'
    });
  }

  drawRadar(VW / 2, TOP + 215, 82, r.dims);

  const rowTop = TOP + 312;
  r.dims.forEach(function (d, i) {
    const y = rowTop + i * 44;
    text(d.name, 28, y, { size: 11.5, color: C.ink, weight: 'bold' });
    const levelColor = d.levelKey === 'high' ? C.primary : d.levelKey === 'mid' ? '#8A6414' : C.sub;
    text(d.level, 108, y, { size: 9, color: levelColor });
    text(d.pct + '%', VW - 28, y, { size: 10, color: C.sub, align: 'right' });

    const bx = 28;
    const bw = VW - 56;
    const by = y + 8;
    ctx.fillStyle = '#EADCCB';
    rr(bx, by, bw, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = d.levelKey === 'high' ? C.primary : d.levelKey === 'mid' ? C.gold : '#A99C8D';
    rr(bx, by, Math.max(4, (bw * d.pct) / 100), 5, 2.5);
    ctx.fill();
  });

  const summaryTop = rowTop + 5 * 44 + 6;
  const summaryLines = wrap(r.summary, VW - 64, 10.5);
  summaryLines.slice(0, 6).forEach(function (l, i) {
    text(l, 32, summaryTop + i * 16, { size: 10.5, color: C.sub });
  });

  const bw = (VW - 48 - 12) / 2;
  button('再测一次', 24, VH - 92, bw, 46, {
    primary: true,
    size: 13.5,
    onTap: function () {
      launchBigFive();
    }
  });
  button('回店门', 24 + bw + 12, VH - 92, bw, 46, {
    size: 13.5,
    onTap: function () {
      state.screen = 'home';
      draw();
    }
  });

  const dis = wrap(DATA.DISCLAIMER, VW - 56, 9);
  dis.slice(-2).forEach(function (l, i) {
    text(l, VW / 2, VH - 32 + i * 11, {
      size: 9,
      color: '#A2937F',
      align: 'center'
    });
  });
}

// ---------- 渲染与触控 ----------
function draw() {
  ctx.setTransform(DPR * scale, 0, 0, DPR * scale, 0, 0);
  if (state.screen === 'home') drawHome();
  else if (state.screen === 'lobby') drawLobby();
  else if (state.screen === 'chat') drawChat();
  else if (state.screen === 'modes') drawModes();
  else if (state.screen === 'quiz') drawQuiz();
  else if (state.screen === 'result') drawQuizResult();
  else if (state.screen === 'bigfive') drawBigFive();
  else if (state.screen === 'bigfiveResult') drawBigFiveResult();
  else if (state.screen === 'letter') drawLetter();
  else if (state.screen === 'letterSent') drawLetterSent();
  syncHomeAnimation();
}

tt.onTouchStart(function (e) {
  const t = e.touches && e.touches[0];
  if (!t) return;
  const x = t.clientX / scale;
  const y = t.clientY / scale;

  // 聊天消息区：优先响应“回到最新”，否则进入上滑回看
  if (state.screen === 'chat' && y >= state.chatAreaTop && y <= state.chatAreaBottom) {
    for (let i = hits.length - 1; i >= 0; i--) {
      const b = hits[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        b.fn();
        return;
      }
    }
    state.chatDrag = { startY: y, startScroll: state.chatScroll };
    return;
  }

  // 防抖：部分宿主会重复派发同一次点击，250ms 内只处理一次
  const now = Date.now();
  if (now - lastTapAt < 250) return;
  lastTapAt = now;
  for (let i = hits.length - 1; i >= 0; i--) {
    const b = hits[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      b.fn();
      return;
    }
  }
});

tt.onTouchMove(function (e) {
  if (state.screen !== 'chat' || !state.chatDrag) return;
  const t = e.touches && e.touches[0];
  if (!t) return;
  const y = t.clientY / scale;
  const next = state.chatDrag.startScroll + (y - state.chatDrag.startY);
  state.chatScroll = Math.min(Math.max(next, 0), state.chatMaxScroll);
  draw();
});

tt.onTouchEnd(function () {
  state.chatDrag = null;
});

if (tt.onTouchCancel) {
  tt.onTouchCancel(function () {
    state.chatDrag = null;
  });
}

if (tt.onHide) {
  tt.onHide(function () {
    stopHomeAnimation();
  });
}

if (tt.onShow) {
  tt.onShow(function () {
    if (state.screen === 'home') {
      startHomeAnimation();
    }
    draw();
  });
}

draw();
console.log('[心灵解忧店] v4.3.1 启动，接口 ' + CFG.API_BASE);
