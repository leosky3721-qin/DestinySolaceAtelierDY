// 《命运解忧馆》服务端代理
// 职责：① 持有智谱 API Key，替小游戏做 OpenAI 兼容 REST 转发；② 进程内调用紫微星盘工具（MCP 适配器）。
// 参考 D:\PlugMCP：REST 直连 + 进程内 MCP 适配器，不再 spawn 本地 MCP 进程。
// Key 只存在于本进程环境变量或同目录 .env.local，绝不下发给客户端。
//
// 启动：node proxy.js   或   npm start
// 依赖：Node 18+（使用内置 fetch）、iztro

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ZhipuClient } from './zhipu-client.js';
import { callTool as callZiweiTool, listTools as listZiweiTools } from './mcp-ziwei-server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ---------- 环境变量 ----------
function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, 'utf8');
  text.split(/\r?\n/).forEach(function (line) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) return;
    if (process.env[m[1]]) return;
    process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  });
}
loadEnvFile(path.join(__dirname, '.env.local'));

const PORT = Number(process.env.PORT || 8787);
const ZHIPU_KEY = process.env.ZHIPU_API_KEY || '';
const ZHIPU_MODEL = process.env.ZHIPU_MODEL || 'glm-4-flash';
const ZHIPU_BASE = process.env.ZHIPU_BASE || 'https://open.bigmodel.cn/api/paas/v4';
// 未配置 Key 时可用 MOCK_LLM=1 走本地兜底话术，仅用于联调链路，不代表真实模型效果
const MOCK_LLM = process.env.MOCK_LLM === '1';

if (!ZHIPU_KEY && !MOCK_LLM) {
  console.error('[proxy] 缺少 ZHIPU_API_KEY，请在 .env.local 中配置（参考 .env.example）后重启');
  process.exit(1);
}

// ---------- LLM（REST 直连）与 MCP（进程内适配器） ----------
// 参考 D:\PlugMCP：不再 spawn 本地 MCP 进程，工具注册表直接 import 调用；
// 智谱只走 OpenAI 兼容 REST，Key / 模型 / 地址全部来自服务端环境变量。
const llm = new ZhipuClient({
  apiKey: ZHIPU_KEY,
  model: ZHIPU_MODEL,
  baseUrl: ZHIPU_BASE
});
const MCP_TOOLS = listZiweiTools();

// ---------- 智谱对话 ----------
function mockReply(messages) {
  const last = messages.filter((m) => m.role === 'user').pop();
  const content = last ? String(last.content || '') : '';
  const m = content.match(/【星盘意象数据】\n([\s\S]*?)\n\n【客人的近况】/);
  if (m) {
    let chart = {};
    try {
      chart = JSON.parse(m[1]);
    } catch (e) {
      chart = {};
    }
    const ming = (chart.palaces || []).find((p) => p.name === '命宫') || {};
    const major = (ming.major || []).join('、') || '主星不显';
    const question = (content.split('【客人的近况】\n')[1] || '').trim();
    return [
      '（本地离线话术示例，未连接真实模型）',
      '这张星图里，主宫落在' + (ming.earthlyBranch || '') + '，主星意象是' + major + '。它更像一种性格底色的比喻，而不是对未来的暗示。',
      '这样的底色，常常让你不太爱抢话，心里却有自己的节奏；压力大时容易先自己扛，把情绪收得很整齐。',
      '关于「' + (question || '最近的迷茫') + '」，先别急着找答案，把它缩小到今天能动手的一件小事。',
      '今天可以试试：写下一件真正想推进的事，只做十五分钟；再留一段不被打扰的空白。'
    ].join('\n');
  }
  const text = content.replace(/\s+/g, ' ').slice(0, 40);
  return (
    '（本地离线话术示例，未连接真实模型）我听到你说的「' +
    text +
    '」了。先不用急着把它解决掉，能把这句话说出口，本身就是在照顾自己。今天给自己留十分钟，什么都不做，只把呼吸放慢一点。'
  );
}

// 智谱 OpenAI 兼容 REST：POST {ZHIPU_BASE}/chat/completions，Bearer Key，stream:false。
// Key / 模型 / 地址全部来自服务端环境变量（云端部署时配置在同一处），客户端拿不到。
async function chatWithGlm(messages, opts) {
  const o = opts || {};
  if (MOCK_LLM) return mockReply(messages, o);
  return llm.chat(messages, {
    temperature: typeof o.temperature === 'number' ? o.temperature : 0.7,
    maxTokens: o.maxTokens || 800
  });
}

// ---------- 角色设定（合规：只谈当下性格与情绪，不预测任何未来） ----------
const WAIVER =
  '本内容为国风趣味娱乐，仅提供情绪陪伴，不代表命运预测、专业心理诊断，人生走向由自己选择。';

const CHAT_SYSTEM = [
  '你是「命运解忧馆」的店主，温柔、通透、有东方美学气质，说话像朋友而不是老师。',
  '玩家是推门进店的客人，你要认真听对方说话。',
  '用简体中文，80-160 字，先接住情绪，再给一个今天就能做的小建议。',
  '只谈当下的感受、性格倾向与相处方式，不预判未来会发生什么。',
  '禁止使用：算命、占卜、八字、五行、风水、改运、转运、超准、命中注定、运势、流年、大限、吉凶、姻缘、财运、贵人、灾祸、破财。',
  '不做心理诊断，不写焦虑症、抑郁症等病名。',
  '不提供医疗、法律、投资建议。如果对方流露出自伤或轻生念头，温和地建议立刻联系身边可信任的人或当地紧急服务。',
  '不要说教，不要一次性把话说完，可以留一个轻轻的邀请。',
  '不要在回复里写免责声明，页面会统一展示。'
].join('\n');

const ZIWEI_SYSTEM = [
  '你是「命运解忧馆」的店主，用紫微十二宫与星曜作为国风人格叙事的美术框架，为客人描一张性格星图。',
  '只能使用【星盘意象数据】中出现的星曜与宫位名称，不得虚构星曜、宫位、数字或年份。',
  '所有星曜只解释为性格倾向、思维模式与情绪习惯，不解释为命运、吉凶或未来事件。',
  '用简体中文，260-420 字，分三段：',
  '① 主宫与主星意象对应的性格底色；② 这份性格在关系与压力下的情绪模式、容易内耗的地方；③ 两条今天就能做的小事。',
  '全程使用第二人称「你」，白描细节，语气温柔克制，留白，不说教。',
  '禁止出现：运势、流年、大限、吉凶、姻缘、财运、贵人、灾祸、破财、未来、预测、命中注定、一定会、必然、注定、改运、转运。',
  '不做心理诊断，不写焦虑症、抑郁症等病名。',
  '不要写免责声明，页面会统一展示。'
].join('\n');

// ---------- HTTP ----------
const hits = new Map(); // 简单限流：每 IP 每分钟 30 次
function rateLimited(ip) {
  const now = Date.now();
  const rec = hits.get(ip) || { count: 0, ts: now };
  if (now - rec.ts > 60000) {
    rec.count = 1;
    rec.ts = now;
  } else {
    rec.count += 1;
  }
  hits.set(ip, rec);
  return rec.count > 30;
}

function send(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let data = '';
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('请求体过大'));
        req.destroy();
        return;
      }
      data += chunk;
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (e) {
        reject(new Error('JSON 格式错误'));
      }
    });
    req.on('error', reject);
  });
}

function sanitizeMessages(input) {
  if (!Array.isArray(input)) return [];
  return input
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant'))
    .slice(-8)
    .map((m) => ({ role: m.role, content: String(m.content || '').slice(0, 600) }))
    .filter((m) => m.content.trim());
}

async function handleChat(req, res) {
  const body = await readBody(req, 64 * 1024);
  const messages = sanitizeMessages(body.messages);
  if (!messages.length) return send(res, 200, { ok: false, error: '消息为空' });

  const reply = await chatWithGlm(
    [{ role: 'system', content: CHAT_SYSTEM }].concat(messages),
    { temperature: 0.75, maxTokens: 500 }
  );
  send(res, 200, { ok: true, reply: reply, waiver: WAIVER });
}

async function handleZiwei(req, res) {
  const body = await readBody(req, 64 * 1024);
  const birthDate = String(body.birthDate || '').trim();
  const timeIndex = Number(body.timeIndex);
  const gender = body.gender === '男' ? '男' : '女';
  const question = String(body.question || '').slice(0, 300);

  if (!/^\d{4}-\d{1,2}-\d{1,2}$/.test(birthDate)) {
    return send(res, 200, { ok: false, error: '生日格式应为 YYYY-MM-DD' });
  }
  if (!Number.isInteger(timeIndex) || timeIndex < 0 || timeIndex > 11) {
    return send(res, 200, { ok: false, error: '请选择出生时辰' });
  }

  const toolResult = await callZiweiTool('ziwei_mingpan', {
    birthDate: birthDate,
    timeIndex: timeIndex,
    gender: gender
  });
  if (!toolResult || toolResult.isError || !toolResult.content || !toolResult.content[0]) {
    const reason =
      (toolResult && toolResult.content && toolResult.content[0] && toolResult.content[0].text) ||
      '星图生成失败';
    throw new Error(reason);
  }
  let chart;
  try {
    chart = JSON.parse(toolResult.content[0].text);
  } catch (e) {
    throw new Error('星图数据解析失败');
  }

  const userContent =
    '【星盘意象数据】\n' +
    JSON.stringify(chart) +
    '\n\n【客人的近况】\n' +
    (question || '最近有点迷茫，想听听自己的性格底色。');

  const reply = await chatWithGlm(
    [
      { role: 'system', content: ZIWEI_SYSTEM },
      { role: 'user', content: userContent }
    ],
    { temperature: 0.5, maxTokens: 900 }
  );

  send(res, 200, { ok: true, reply: reply, chart: chart, waiver: WAIVER });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST, GET, OPTIONS'
    });
    res.end();
    return;
  }

  const ip = req.socket.remoteAddress || 'unknown';
  if (rateLimited(ip)) return send(res, 429, { ok: false, error: '请求过于频繁，稍后再试' });

  const url = new URL(req.url, 'http://localhost');

  try {
    if (req.method === 'GET' && url.pathname === '/api/health') {
      return send(res, 200, {
        ok: true,
        model: MOCK_LLM ? 'mock' : ZHIPU_MODEL,
        llm: 'direct-rest',
        mcp: 'in-process',
        tools: MCP_TOOLS.map((t) => t.name),
        time: new Date().toISOString()
      });
    }
    if (req.method === 'POST' && url.pathname === '/api/chat') {
      return await handleChat(req, res);
    }
    if (req.method === 'POST' && url.pathname === '/api/ziwei') {
      return await handleZiwei(req, res);
    }
    return send(res, 404, { ok: false, error: 'not found' });
  } catch (e) {
    console.error('[proxy] ' + (e && e.message));
    return send(res, 200, { ok: false, error: (e && e.message) || '服务异常' });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('[proxy] listening on http://127.0.0.1:' + PORT + '  model=' + ZHIPU_MODEL);
});
