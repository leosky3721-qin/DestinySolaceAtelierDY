"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TIMEOUT = exports.API_BASE = void 0;
// 客户端连接配置（只放接口地址，绝不放任何 Key / 模型参数）
// 统一后端托管在 EdgeOne Pages 云函数（Node.js 运行时），源码在仓库根 cloud-functions/：
//   cloud-functions/api/[[default]].js  →  /api/chat、/api/chat/history、/api/personality
//   edge-functions/api/health.ts        →  /api/health（轻量探活）
// 小程序与小游戏共用同一份后端与同一个域名。
// Key 在云函数环境变量里，客户端只拿到这个 https 地址。
// 上线前需在微信公众平台「开发 - 开发设置 - 服务器域名」把该域名加入 request 合法域名。
exports.API_BASE = 'https://destiny.globetokyo.dpdns.org';
exports.TIMEOUT = 25000;
