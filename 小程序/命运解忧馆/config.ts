// 客户端连接配置（只放接口地址，绝不放任何 Key / 模型参数）
// 服务已托管在微信云开发 CloudBase：
//   环境 cloud1-d3guba7ag24a7cf2d（ap-shanghai）
//   云函数 destinySolaceWeb + HTTP 路由 /destiny
// Key 在云函数环境变量里，客户端只拿到这个 https 地址。
// 上线前需在抖音开放平台把该域名加入 request 合法域名。
export const API_BASE =
  'https://cloud1-d3guba7ag24a7cf2d-1527593145.ap-shanghai.app.tcloudbase.com/destiny';
export const TIMEOUT = 25000;
