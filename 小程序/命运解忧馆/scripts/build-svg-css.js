// 从 assets/svg/*.svg 生成 pages/index/svg-vars.scss。
// SVG 是唯一源文件；小程序运行时仍使用打包进 WXSS 的内联 base64，不发网络请求。
// 首页店面主视觉改为海报位图，不再内联 storefront / corner-lattice。
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const svgDir = path.join(root, 'assets', 'svg');
const outFile = path.join(root, 'pages', 'index', 'svg-vars.scss');

const entries = [
  ['mountains', 'mountains.svg'],
  ['window-lantern', 'window-lantern.svg'],
  ['branch-lantern', 'branch-lantern.svg'],
  ['envelope', 'envelope.svg'],
  ['bookmark', 'bookmark.svg']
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
