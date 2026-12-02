// 《命运解忧馆》云端服务（Node 20 / 无第三方依赖）
// 职责：① 持有智谱 API Key，做 OpenAI 兼容 REST 转发；② 校验问卷答案并计算 MBTI 式四维类型；
//       ③ 国风自然意象只作为内部气质素材进入 Prompt，对外只返回类型名、四维倾向与性格描述。
// 部署：FunctionWeb / 任意 Node 20 托管；Key、模型、上游地址全部走环境变量。
// 本地联调可选：node proxy.js（无 Key 时自动使用离线话术）。

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ZhipuClient } from './zhipu-client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  fs.readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .forEach(function (line) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m || process.env[m[1]]) return;
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    });
}
loadEnvFile(path.join(__dirname, '.env.local'));

const PORT = Number(process.env.PORT || 8000);
const ZHIPU_KEY = process.env.ZHIPU_API_KEY || '';
const ZHIPU_MODEL = process.env.ZHIPU_MODEL || 'glm-4-flash';
const ZHIPU_BASE = process.env.ZHIPU_BASE || 'https://open.bigmodel.cn/api/paas/v4';
// 云端没有配置 Key 时自动走离线话术，保证服务可用；配置 Key 后自动切真实模型。
const MOCK_LLM = process.env.MOCK_LLM === '1' || !ZHIPU_KEY;

const llm = new ZhipuClient({
  apiKey: ZHIPU_KEY,
  model: ZHIPU_MODEL,
  baseUrl: ZHIPU_BASE
});

// ---------- 问卷与类型（与客户端 content.js 保持一致） ----------
const DIMENSIONS = [
  { key: 'EI', left: 'E', leftName: '外放', right: 'I', rightName: '内敛' },
  { key: 'SN', left: 'S', leftName: '实感', right: 'N', rightName: '直觉' },
  { key: 'TF', left: 'T', leftName: '理性', right: 'F', rightName: '共情' },
  { key: 'JP', left: 'J', leftName: '计划', right: 'P', rightName: '随性' }
];

// 每题 a/b 对应的极：前三题 EI，依次 SN、TF、JP
const QUIZ_POLES = [
  ['E', 'I'],
  ['E', 'I'],
  ['E', 'I'],
  ['S', 'N'],
  ['S', 'N'],
  ['S', 'N'],
  ['T', 'F'],
  ['T', 'F'],
  ['T', 'F'],
  ['J', 'P'],
  ['J', 'P'],
  ['J', 'P']
];

const TYPE_META = {
  INFP: '雾里拾光者',
  INFJ: '灯下守夜人',
  INTP: '星图拆解者',
  INTJ: '静水深流者',
  ISFP: '山岚调色师',
  ISFJ: '檐下温茶人',
  ISTP: '月下修器人',
  ISTJ: '石阶铺路人',
  ENFP: '风里点灯人',
  ENFJ: '春溪引路人',
  ENTP: '云上辩路人',
  ENTJ: '山脊掌灯人',
  ESFP: '花市拾欢人',
  ESFJ: '巷口暖炉人',
  ESTP: '浪尖试舟人',
  ESTJ: '城门定更人'
};

// 内部意象素材：只用自然与器物画面给模型体会气质，不出现任何命理术语
const TYPE_IMAGERY = {
  INFP: '清晨的薄雾、窗台的一小片光',
  INFJ: '长夜的一盏灯、合上的书页',
  INTP: '摊开的星图、拆到一半的钟表',
  INTJ: '深水下的暗流、远处的山脊线',
  ISFP: '山间的水汽、未干的颜料',
  ISFJ: '檐下的雨、温着的粗陶茶盏',
  ISTP: '冷月、修到一半的木器',
  ISTJ: '一级级石阶、码齐的砖',
  ENFP: '旷野的风、刚点亮的纸灯',
  ENFJ: '春溪、替人撑开的伞',
  ENTP: '流动的云、来回抛接的球',
  ENTJ: '山脊上的灯、压稳的桌案',
  ESFP: '花市的喧闹、手里的糖画',
  ESFJ: '巷口的小炉、冒着热气的汤',
  ESTP: '浪尖的小舟、握紧的桨',
  ESTJ: '城门的更鼓、合上的账册'
};

// 模型输出二次校验：命中命理或绝对化表述时改用本地安全文案，页面不出现越界内容
const OUTPUT_BANNED = /算命|占卜|八字|五行|风水|改运|转运|运势|流年|大限|吉凶|姻缘|财运|贵人|灾祸|破财|命中注定|命盘|排盘|命宫|宫位|星曜|紫微|宿命|注定|一定会|必然/;

function isSafeOutput(value) {
  const s = String(value || '').trim();
  return !!s && !OUTPUT_BANNED.test(s);
}

// 侧写额外禁止「未来 / 预测」这类容易被视为预判走向的词
const PERSONALITY_BANNED = new RegExp(OUTPUT_BANNED.source + '|未来|预测');

function scoreAnswers(answers) {
  const counts = DIMENSIONS.map(function () {
    return { left: 0, right: 0 };
  });
  answers.forEach(function (choice, i) {
    const poles = QUIZ_POLES[i];
    const dim = Math.floor(i / 3);
    if (!poles || !counts[dim]) return;
    const pole = choice === 'a' ? poles[0] : poles[1];
    if (pole === DIMENSIONS[dim].left) counts[dim].left += 1;
    else counts[dim].right += 1;
  });

  let type = '';
  const dimensions = DIMENSIONS.map(function (d, i) {
    const c = counts[i];
    const leftPct = Math.round((c.left / 3) * 100);
    const chosen = c.left >= c.right ? d.left : d.right;
    type += chosen;
    return {
      key: d.key,
      left: d.left,
      leftName: d.leftName,
      right: d.right,
      rightName: d.rightName,
      leftPct: leftPct,
      rightPct: 100 - leftPct,
      chosen: chosen
    };
  });
  return { type: type, typeName: TYPE_META[type] || '未命名的旅人', dimensions: dimensions };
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

const PERSONALITY_SYSTEM = [
  '你是「命运解忧馆」的店主，正在为客人写一份国风趣味人格侧写。',
  '人格类型与四维比例由代码根据问卷计算，你不能改动类型字母或百分比，只能围绕它写描述。',
  '只描述当下的性格底色、情绪模式、相处方式与容易内耗的地方，不预测未来会发生什么。',
  '禁止出现：宫位、星曜、命盘、排盘、紫微、运势、流年、大限、吉凶、姻缘、财运、贵人、灾祸、破财、未来、预测、命中注定、一定会、必然、注定、改运、转运。',
  '【内部意象】只用于体会气质，绝对不能写出任何命理术语。',
  '不做心理诊断，不写焦虑症、抑郁症等病名，也不贴病理标签。',
  '用简体中文，260-420 字，分三段：① 性格底色；② 在关系与压力下的情绪模式、容易内耗的地方；③ 两条今天就能做的小事。',
  '全程使用第二人称「你」，白描细节，语气温柔克制，留白，不说教。',
  '不要写免责声明，页面会统一展示。'
].join('\n');

// ---------- 离线话术 ----------
// 兜底文案会复述用户原话，先清掉其中的命理词，避免二次输出违规内容
function cleanSaid(value) {
  const s = String(value || '').replace(/\s+/g, ' ').slice(0, 40);
  return s.split(OUTPUT_BANNED).join('……');
}

function fallbackChat(messages) {
  const last = messages.filter(function (m) {
    return m.role === 'user';
  }).pop();
  const text = last ? cleanSaid(last.content) : '';
  return (
    '我听到你说的「' +
    text +
    '」了。先不用急着把它解决掉，能把这句话说出口，本身就是在照顾自己。今天给自己留十分钟，什么都不做，只把呼吸放慢一点。'
  );
}

function mockChat(messages) {
  return '（本地离线话术示例，未连接真实模型）' + fallbackChat(messages);
}

function fallbackPersonality(profile) {
  const dim = profile.dimensions
    .map(function (d) {
      return d.chosen === d.left ? d.leftName : d.rightName;
    })
    .join('、');
  return [
    '你是 ' + profile.type + '「' + profile.typeName + '」。你的底色偏向' + dim + '，这让你在人群里有一套自己的节奏，不急着被所有人看见。',
    '在关系里，你常常先体谅别人的难处，再回头处理自己的情绪；压力大的时候容易把话收起来，看起来没事，其实心里还在反复咀嚼。',
    '今天可以试试：把最占心的一件事写成一句话，只做十五分钟；再给自己留一段不被打扰的空白，什么都不安排。'
  ].join('\n');
}

function mockPersonality(profile) {
  return '（本地离线话术示例，未连接真实模型）\n' + fallbackPersonality(profile);
}

// ---------- HTTP ----------
const hits = new Map();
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
  return rec.count > 60;
}

function send(res, code, obj) {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(obj));
}

function readBody(req, limit) {
  return new Promise(function (resolve, reject) {
    let size = 0;
    let data = '';
    req.on('data', function (chunk) {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('请求体过大'));
        req.destroy();
        return;
      }
      data += chunk;
    });
    req.on('end', function () {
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
    .filter(function (m) {
      return m && (m.role === 'user' || m.role === 'assistant');
    })
    .slice(-8)
    .map(function (m) {
      return { role: m.role, content: String(m.content || '').slice(0, 600) };
    })
    .filter(function (m) {
      return m.content.trim();
    });
}

async function handleChat(req, res) {
  const body = await readBody(req, 64 * 1024);
  const messages = sanitizeMessages(body.messages);
  if (!messages.length) return send(res, 200, { ok: false, error: '消息为空' });

  let reply = MOCK_LLM
    ? mockChat(messages)
    : await llm.chat([{ role: 'system', content: CHAT_SYSTEM }].concat(messages), {
        temperature: 0.75,
        maxTokens: 500
      });
  // 模型偶尔仍会越界，命中词表时改为同一口吻的安全兜底，保证页面不出现违规内容
  if (!isSafeOutput(reply)) {
    console.warn('[chat] output blocked, fallback used');
    reply = fallbackChat(messages);
  }
  send(res, 200, { ok: true, reply: reply, waiver: WAIVER });
}

async function handlePersonality(req, res) {
  const body = await readBody(req, 64 * 1024);
  const answers = Array.isArray(body.answers) ? body.answers.slice(0, 12) : [];
  if (answers.length !== 12 || answers.some(function (a) {
    return a !== 'a' && a !== 'b';
  })) {
    return send(res, 200, { ok: false, error: '请先完成全部题目' });
  }

  const profile = scoreAnswers(answers);
  let reply;
  if (MOCK_LLM) {
    reply = mockPersonality(profile);
  } else {
    const dimText = profile.dimensions
      .map(function (d) {
        return (
          d.left + ' ' + d.leftName + ' ' + d.leftPct + '% / ' +
          d.right + ' ' + d.rightName + ' ' + d.rightPct + '%'
        );
      })
      .join('；');
    const answerText = answers
      .map(function (a, i) {
        return '第' + (i + 1) + '题：' + (a === 'a' ? 'A' : 'B');
      })
      .join(' ');
    reply = await llm.chat(
      [
        { role: 'system', content: PERSONALITY_SYSTEM },
        {
          role: 'user',
          content:
            '【人格类型】' +
            profile.type +
            ' · ' +
            profile.typeName +
            '\n【四维倾向】' +
            dimText +
            '\n【内部意象（禁止写出）】' +
            (TYPE_IMAGERY[profile.type] || '') +
            '\n【客人选项】' +
            answerText
        }
      ],
      { temperature: 0.65, maxTokens: 900 }
    );
  }

  // 与聊天同一套二次校验：越界时用本地安全侧写，保证结果页始终只谈当下性格
  if (!isSafeOutput(reply) || PERSONALITY_BANNED.test(reply)) {
    console.warn('[personality] output blocked, fallback used');
    reply = fallbackPersonality(profile);
  }

  send(res, 200, {
    ok: true,
    type: profile.type,
    typeName: profile.typeName,
    dimensions: profile.dimensions,
    reply: reply,
    waiver: WAIVER
  });
}

const server = http.createServer(async function (req, res) {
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
        llm: MOCK_LLM ? 'mock' : 'direct-rest',
        model: MOCK_LLM ? 'mock' : ZHIPU_MODEL,
        runtime: 'node20',
        time: new Date().toISOString()
      });
    }
    if (req.method === 'POST' && url.pathname === '/api/chat') {
      return await handleChat(req, res);
    }
    if (req.method === 'POST' && url.pathname === '/api/personality') {
      return await handlePersonality(req, res);
    }
    return send(res, 404, { ok: false, error: 'not found' });
  } catch (e) {
    console.error('[proxy] ' + (e && e.message));
    return send(res, 200, { ok: false, error: '服务暂时不可用' });
  }
});

server.listen(PORT, '0.0.0.0', function () {
  console.log('[proxy] listening on 0.0.0.0:' + PORT + ' llm=' + (MOCK_LLM ? 'mock' : ZHIPU_MODEL));
});
