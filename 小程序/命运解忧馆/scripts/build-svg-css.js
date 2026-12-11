// 从 assets/svg/*.svg 生成 pages/index/svg-vars.scss。
// SVG 是唯一源文件；小程序运行时仍使用打包进 WXSS 的内联 base64，不发网络请求。
// 首页店面主视觉改为海报位图，不再内联 storefront / corner-lattice。
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const svgDir = path.join(root, 'assets', 'svg');
const outFile = path.join(root, 'pages', 'index', 'svg-vars.scss');

// 除首页统一背景右上角挂的宫灯；明暗与摇摆由 CSS 动画驱动。
// 首页门洞里原来画在位图上的灯笼已修掉，改由 door-lantern.svg 叠在同一位置。
const entries = [
  ['lantern', 'lantern.svg'],
  ['door-lantern', 'door-lantern.svg']
];

const lines = [
  '// 本文件由 scripts/build-svg-css.js 根据 assets/svg/*.svg 生成，请勿手动修改。',
  ''
];

entries.forEach(function (item) {
  const file = path.join(svgDir, item[1]);
  const b64 = fs.readFileSync(file).toString('base64');
  lines.push('$svg-' + item[0] + ': url("data:image/svg+xml;base64,' + b64 + '");');
});

fs.writeFileSync(outFile, lines.join('\n') + '\n', 'utf8');
console.log('generated ' + path.relative(root, outFile));
