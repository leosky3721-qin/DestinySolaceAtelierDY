// 店门：整张店面海报铺满，图内已含招牌店面与前景，门洞里的纸灯用矢量补画。
// 点店面或底部「推门进店」都进大堂。

const gfx = require('../core/gfx');
const lantern = require('../core/lantern');
const state = require('../core/state');
const content = require('../content');

function drawHome(now) {
  const ctx = gfx.getCtx();
  const W = state.W;
  const H = state.H;
  gfx.beginFrame();

  ctx.fillStyle = '#F8EFE1';
  ctx.fillRect(0, 0, W, H);

  let posterH = H;
  const img = state.img.home;
  if (img && img.width) {
    posterH = (W * img.height) / img.width;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();
    ctx.drawImage(img, 0, 0, W, posterH);
    ctx.restore();
    // 对应海报原图 880×1947：门洞内壁 339–504，灯宽 58，居中挂在中线 421.5
    lantern.drawDoorLantern(
      (W * 392.5) / 880,
      (posterH * 882) / 1947,
      (W * 58) / 880,
      (posterH * 110) / 1947,
      now
    );
  }

  // 店名与副题落在海报上方留白处
  const titleY = Math.round(W * 0.42);
  gfx.text('心灵解忧馆', W / 2, titleY, {
    size: 32,
    weight: 'bold',
    color: gfx.C.ink,
    align: 'center',
    spacing: 4
  });
  gfx.text('以温柔为药，解心上之忧', W / 2, titleY + 26, {
    size: 13,
    color: gfx.C.sub,
    align: 'center',
    spacing: 1.5
  });

  // 店面热区：点海报里的店面即进店，与底部按钮同一去向
  gfx.addHit(24, posterH * 0.24, W - 48, posterH * 0.44, function () {
    state.go('lobby');
  });

  const bottom = H - 34;
  gfx.button('推门进店', 24, bottom - 146, W - 48, 56, {
    primary: true,
    radius: 28,
    size: 17,
    spacing: 3,
    onTap: function () {
      state.go('lobby');
    }
  });

  const lines = gfx.wrap(content.DISCLAIMER, W - 56, 9.5);
  lines.forEach(function (l, i) {
    gfx.text(l, W / 2, bottom - 62 + i * 13, { size: 9.5, color: gfx.C.sub, align: 'center' });
  });
}

module.exports = { draw: drawHome };
