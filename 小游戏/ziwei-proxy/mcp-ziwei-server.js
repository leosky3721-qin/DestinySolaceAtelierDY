// 紫微斗数 MCP 服务（stdio，JSON-RPC 逐行协议）
// 由 proxy.js 以子进程方式启动；只把日志写到 stderr，避免污染 stdout 协议流。
// 工具：ziwei_mingpan —— 用开源库 iztro 确定性生成星曜分布，LLM 只负责性格意象解读，不参与计算。

import { astro } from 'iztro';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SERVER_INFO = { name: 'ziwei-mcp', version: '1.0.0' };
const PROTOCOL_VERSION = '2024-11-05';

const TOOLS = [
  {
    name: 'ziwei_mingpan',
    description:
      '按阳历生日、时辰、性别生成紫微十二宫与星曜分布，作为国风性格叙事的美术素材；只描述性格意象，不返回大限、流年等未来向数据，不预测运势。',
    inputSchema: {
      type: 'object',
      properties: {
        birthDate: { type: 'string', description: '阳历生日，格式 YYYY-MM-DD' },
        timeIndex: {
          type: 'number',
          description: '时辰序号 0-11，0=子时(23:00-01:00)，1=丑时，依次类推'
        },
        gender: { type: 'string', enum: ['男', '女'], description: '性别' }
      },
      required: ['birthDate', 'timeIndex', 'gender']
    }
  }
];

function log(...args) {
  process.stderr.write('[ziwei-mcp] ' + args.join(' ') + '\n');
}

// 进程内 MCP 适配器接口：proxy.js 直接 import 调用，不再额外 spawn 子进程。
// 参考 D:\PlugMCP\mcp\direct-zhipu-client.js 的 listTools / callTool 形态。
export function listTools() {
  return TOOLS;
}

export async function callTool(name, args) {
  if (name !== 'ziwei_mingpan') {
    return { content: [{ type: 'text', text: '未知工具: ' + name }], isError: true };
  }
  try {
    const chart = buildChart(args || {});
    log('chart ok', chart.solarDate, chart.time);
    return { content: [{ type: 'text', text: JSON.stringify(chart) }], isError: false };
  } catch (e) {
    log('chart failed:', e.message);
    return { content: [{ type: 'text', text: '生成失败: ' + e.message }], isError: true };
  }
}

function starBrief(s) {
  return s.name + (s.brightness ? '(' + s.brightness + ')' : '') + (s.mutagen ? '化' + s.mutagen : '');
}

function buildChart(args) {
  const birthDate = String(args.birthDate || '').trim();
  const timeIndex = Number(args.timeIndex);
  const gender = args.gender === '男' ? '男' : '女';

  if (!/^\d{4}-\d{1,2}-\d{1,2}$/.test(birthDate)) {
    throw new Error('birthDate 需为 YYYY-MM-DD');
  }
  if (!Number.isInteger(timeIndex) || timeIndex < 0 || timeIndex > 11) {
    throw new Error('timeIndex 需为 0-11 的整数');
  }

  const a = astro.bySolar(birthDate, timeIndex, gender, true, 'zh-CN');

  return {
    solarDate: a.solarDate,
    lunarDate: a.lunarDate,
    chineseDate: a.chineseDate,
    time: a.time,
    timeRange: a.timeRange,
    zodiac: a.zodiac,
    gender: a.gender,
    soulPalace: a.earthlyBranchOfSoulPalace,
    bodyPalace: a.earthlyBranchOfBodyPalace,
    palaces: a.palaces.map(function (p) {
      return {
        name: p.name,
        heavenlyStem: p.heavenlyStem,
        earthlyBranch: p.earthlyBranch,
        major: p.majorStars.map(starBrief),
        minor: p.minorStars.slice(0, 4).map(function (s) {
          return s.name;
        })
      };
    }),
    note: '星曜分布由 iztro 本地生成，只作国风性格意象参考'
  };
}

function reply(id, result) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: id, result: result }) + '\n');
}

function replyError(id, code, message) {
  process.stdout.write(
    JSON.stringify({ jsonrpc: '2.0', id: id, error: { code: code, message: message } }) + '\n'
  );
}

function handle(msg) {
  if (!msg || msg.jsonrpc !== '2.0') return;

  // 通知类消息无需响应
  if (msg.id === undefined || msg.id === null) return;

  if (msg.method === 'initialize') {
    reply(msg.id, {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: { tools: {} },
      serverInfo: SERVER_INFO
    });
    return;
  }

  if (msg.method === 'ping') {
    reply(msg.id, {});
    return;
  }

  if (msg.method === 'tools/list') {
    reply(msg.id, { tools: TOOLS });
    return;
  }

  if (msg.method === 'tools/call') {
    const name = msg.params && msg.params.name;
    const args = (msg.params && msg.params.arguments) || {};
    if (name !== 'ziwei_mingpan') {
      replyError(msg.id, -32602, '未知工具: ' + name);
      return;
    }
    try {
      const chart = buildChart(args);
      reply(msg.id, {
        content: [{ type: 'text', text: JSON.stringify(chart) }],
        isError: false
      });
      log('chart ok', chart.solarDate, chart.time);
    } catch (e) {
      reply(msg.id, {
        content: [{ type: 'text', text: '排盘失败: ' + e.message }],
        isError: true
      });
      log('chart failed:', e.message);
    }
    return;
  }

  replyError(msg.id, -32601, '未实现的方法: ' + msg.method);
}

// 仅在直接运行时启动 stdio 协议循环；被 proxy.js import 时只作为工具注册表使用
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  let buffer = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', function (chunk) {
    buffer += chunk;
    let i;
    while ((i = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, i).trim();
      buffer = buffer.slice(i + 1);
      if (!line) continue;
      try {
        handle(JSON.parse(line));
      } catch (e) {
        log('bad message:', e.message);
      }
    }
  });
  log('started');
}
