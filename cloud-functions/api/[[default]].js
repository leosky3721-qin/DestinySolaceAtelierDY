/**
 * 心灵解忧馆 · 统一后端（EdgeOne Pages Cloud Function / Node.js 运行时）
 *
 * 目录即路由：本文件位于 cloud-functions/api/[[default]].js，
 * 因此 /api/* 全部落到这里，由文件内的 router 分流。
 * 小程序与小游戏共用同一份实现，客户端只需要一个 API_BASE。
 *
 * 路由：
 *   GET|POST /api/health          服务状态（轻量探活由 edge-functions/api/health.ts 承担，这里只作兜底）
 *   POST     /api/chat            店主聊天（带长期记忆摘要）
 *   POST     /api/chat/history    拉取历史会话
 *   POST     /api/personality     问卷人格侧写
 *
 * 环境变量（Pages 控制台 → 环境变量）：
 *   ZHIPU_API_KEY   智谱 Key（未配置时自动走离线话术）
 *   ZHIPU_MODEL     默认 glm-4-flash
 *   ZHIPU_BASE      默认 https://open.bigmodel.cn/api/paas/v4
 *   MOCK_LLM        1=强制离线话术
 *   LLM_TIMEOUT_MS  单次模型调用超时，默认 22000（平台单次运行上限 30s）
 *   CF_ACCOUNT_ID    Cloudflare 账号 ID（不配则不做持久化）
 *   CF_D1_TOKEN      Cloudflare API Token，权限 D1:Edit
 *   CF_D1_DATABASE_ID  D1 数据库 ID，默认 destiny
 */

const DIMENSIONS = [
  { key: 'EI', left: 'E', leftName: '外放', right: 'I', rightName: '内敛' },
  { key: 'SN', left: 'S', leftName: '实感', right: 'N', rightName: '直觉' },
  { key: 'TF', left: 'T', leftName: '理性', right: 'F', rightName: '共情' },
  { key: 'JP', left: 'J', leftName: '计划', right: 'P', rightName: '随性' }
];

const QUIZ_POLES = [
  ['E', 'I'], ['E', 'I'], ['E', 'I'],
  ['S', 'N'], ['S', 'N'], ['S', 'N'],
  ['T', 'F'], ['T', 'F'], ['T', 'F'],
  ['J', 'P'], ['J', 'P'], ['J', 'P']
];

const TYPE_META = {
  INFP: '雾里拾光者', INFJ: '灯下守夜人', INTP: '星图拆解者', INTJ: '静水深流者',
  ISFP: '山岚调色师', ISFJ: '檐下温茶人', ISTP: '月下修器人', ISTJ: '石阶铺路人',
  ENFP: '风里点灯人', ENFJ: '春溪引路人', ENTP: '云上辩路人', ENTJ: '山脊掌灯人',
  ESFP: '花市拾欢人', ESFJ: '巷口暖炉人', ESTP: '浪尖试舟人', ESTJ: '城门定更人'
};

// 内部意象素材：只用自然与器物画面给模型体会气质，不出现任何命理术语
const TYPE_IMAGERY = {
  INFP: '清晨的薄雾、窗台的一小片光', INFJ: '长夜的一盏灯、合上的书页',
  INTP: '摊开的星图、拆到一半的钟表', INTJ: '深水下的暗流、远处的山脊线',
  ISFP: '山间的水汽、未干的颜料', ISFJ: '檐下的雨、温着的粗陶茶盏',
  ISTP: '冷月、修到一半的木器', ISTJ: '一级级石阶、码齐的砖',
  ENFP: '旷野的风、刚点亮的纸灯', ENFJ: '春溪、替人撑开的伞',
  ENTP: '流动的云、来回抛接的球', ENTJ: '山脊上的灯、压稳的桌案',
  ESFP: '花市的喧闹、手里的糖画', ESFJ: '巷口的小炉、冒着热气的汤',
  ESTP: '浪尖的小舟、握紧的桨', ESTJ: '城门的更鼓、合上的账册'
};

// 模型输出二次校验：命中命理或绝对化表述时改用本地安全文案，页面不出现越界内容
const OUTPUT_BANNED = /算命|占卜|八字|五行|风水|改运|转运|运势|流年|大限|吉凶|姻缘|财运|贵人|灾祸|破财|命中注定|命盘|排盘|命宫|宫位|星曜|紫微|宿命|注定|一定会|必然/;

function isSafeOutput(value) {
  const s = String(value || '').trim();
  return !!s && !OUTPUT_BANNED.test(s);
}

// 侧写额外禁止「未来 / 预测」这类容易被视为预判走向的词
const PERSONALITY_BANNED = new RegExp(OUTPUT_BANNED.source + '|未来|预测');

const WAIVER =
  '本内容为国风趣味娱乐，仅提供情绪陪伴，不代表命运预测、专业心理诊断，人生走向由自己选择。';

const CHAT_SYSTEM = [
  '你是「心灵解忧馆」的店主，温柔、通透、有东方美学气质，说话像朋友而不是老师。',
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
  '你是「心灵解忧馆」的店主，正在为客人写一份国风趣味人格侧写。',
  '人格类型与四维比例由代码根据问卷计算，你不能改动类型字母或百分比，只能围绕它写描述。',
  '只描述当下的性格底色、情绪模式、相处方式与容易内耗的地方，不预测未来会发生什么。',
  '禁止出现：宫位、星曜、命盘、排盘、紫微、运势、流年、大限、吉凶、姻缘、财运、贵人、灾祸、破财、未来、预测、命中注定、一定会、必然、注定、改运、转运。',
  '【内部意象】只用于体会气质，绝对不能写出任何命理术语。',
  '不做心理诊断，不写焦虑症、抑郁症等病名，也不贴病理标签。',
  '用简体中文，260-420 字，分三段：① 性格底色；② 在关系与压力下的情绪模式、容易内耗的地方；③ 两条今天就能做的小事。',
  '全程使用第二人称「你」，白描细节，语气温柔克制，留白，不说教。',
  '不要写免责声明，页面会统一展示。'
].join('\n');

const SUMMARY_SYSTEM = [
  '你是「心灵解忧馆」的记忆整理员。',
  '把【已有摘要】和【新增对话】合并成一段长期记忆摘要，供店主下次继续陪伴客人。',
  '只保留对后续对话有用的事实：称呼/身份、近期在忙的事、反复出现的情绪与压力源、在意的人或关系、偏好与边界。',
  '不写诊断、不贴病名、不预测未来、不写命运吉凶，也不写星曜宫位。',
  '用第三人称，以「客人」开头，120-220 字，只输出摘要正文，不要标题、不要解释、不要分点。'
].join('\n');

// 每个类型一句自然的性格观察：首次带着测试结果聊天时，作为开场的一部分，
// 保证回复里确实有按性格调整的痕迹（之后再由模型自然发挥）。
const TYPE_OBSERVATION = {
  INFP: '你像是心里有一片很安静的地方、对真诚和意义看得很重的人。',
  INFJ: '你像是很会察觉别人没说出口的情绪、又习惯自己消化的人。',
  INTP: '你像是遇到什么都想先弄清背后原理、不急着下结论的人。',
  INTJ: '你像是习惯先自己想清楚、再一步一步落子的人。',
  ISFP: '你像是对细微的美和情绪很敏感、喜欢按自己节奏来的人。',
  ISFJ: '你像是记得别人小习惯、愿意默默把事做好的人。',
  ISTP: '你像是话不多、但遇到问题会先动手拆开看看的人。',
  ISTJ: '你像是重视承诺和秩序、答应的事就会做到的人。',
  ENFP: '你像是容易被新的人和故事点亮、也需要一点自由空间的人。',
  ENFJ: '你像是会自然照顾场上每个人、也容易把期待背在自己身上的人。',
  ENTP: '你像是脑子里同时亮着好几盏灯的人，想法来得快，也爱把问题翻个面看。',
  ENTJ: '你像是习惯先把方向定下来、再带大家往前走的人。',
  ESFP: '你像是很能感受当下气氛、也愿意把热闹带给别人的人。',
  ESFJ: '你像是会主动张罗、把关系里的温度放在心上的人。',
  ESTP: '你像是反应快、敢先试起来、在真实场景里找答案的人。',
  ESTJ: '你像是习惯把事情理成流程、对结果负责的人。'
};

function env(name, fallback) {
  const v = process.env[name];
  return v === undefined || v === '' ? fallback : v;
}

const ZHIPU_KEY = env('ZHIPU_API_KEY', '');
const ZHIPU_MODEL = env('ZHIPU_MODEL', 'glm-4-flash');
const ZHIPU_BASE = env('ZHIPU_BASE', 'https://open.bigmodel.cn/api/paas/v4').replace(/\/+$/, '');
const MOCK_LLM = env('MOCK_LLM', '') === '1' || !ZHIPU_KEY;
// 平台单次运行上限 30s，留出数据库写入与摘要的余量
const LLM_TIMEOUT_MS = Number(env('LLM_TIMEOUT_MS', '22000')) || 22000;

const CF_ACCOUNT_ID = env('CF_ACCOUNT_ID', '');
const CF_D1_TOKEN = env('CF_D1_TOKEN', '');
const CF_D1_ID = env('CF_D1_DATABASE_ID', '1ab7d47d-5463-4e33-96b8-baa435200b0d');
const HAS_D1 = !!(CF_ACCOUNT_ID && CF_D1_TOKEN && CF_D1_ID);

// 平台上限 1000 条以内回看；更早内容已进入长期记忆摘要
const CHAT_RETAIN = 1000;
const SUMMARY_EVERY_MESSAGES = 10;

// ---------- HTTP ----------
const CORS_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'POST, GET, OPTIONS',
  'cache-control': 'no-store'
};

function reply(status, body) {
  return new Response(JSON.stringify(body), { status: status, headers: CORS_HEADERS });
}

async function readJson(request) {
  try {
    const data = await request.json();
    return data && typeof data === 'object' ? data : {};
  } catch (e) {
    return {};
  }
}

function pathOf(request) {
  let p = '/';
  try {
    p = new URL(request.url).pathname;
  } catch (e) {
    p = '/';
  }
  const i = p.indexOf('/api/');
  if (i >= 0) p = p.slice(i);
  p = p.replace(/\/+$/, '');
  return p || '/';
}

// ---------- 数据库（Cloudflare D1，走 REST query 接口） ----------
// D1 没有公网连接串，只能一条 SQL 一次 HTTPS；没配 token 时 db 为 null，
// 聊天与侧写照常可用，只是不做持久化。
const D1_TIMEOUT_MS = 8000;

async function d1(sql, params) {
  const url =
    'https://api.cloudflare.com/client/v4/accounts/' +
    encodeURIComponent(CF_ACCOUNT_ID) +
    '/d1/database/' +
    encodeURIComponent(CF_D1_ID) +
    '/query';
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer ' + CF_D1_TOKEN
    },
    body: JSON.stringify({ sql: sql, params: params || [] }),
    signal: AbortSignal.timeout(D1_TIMEOUT_MS)
  });
  const data = await res.json().catch(function () {
    return null;
  });
  if (!data || !data.success) {
    const detail = data && data.errors ? JSON.stringify(data.errors) : 'HTTP ' + res.status;
    throw new Error('D1 ' + detail.slice(0, 200));
  }
  const first = Array.isArray(data.result) ? data.result[0] : data.result;
  return first || { results: [], meta: {} };
}

function getDb() {
  return HAS_D1 ? { q: d1 } : null;
}

// 列名是下划线，这里统一映射回原来的驼峰字段，上层业务代码不用改
function mapSession(row) {
  if (!row) return null;
  return {
    _id: row.session_id,
    playerId: row.player_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastMessage: row.last_message,
    messageCount: row.message_count,
    userMsgCount: row.user_msg_count,
    summary: row.summary || '',
    summaryMessageCount: row.summary_message_count || 0,
    summaryUpdatedAt: row.summary_updated_at,
    personalityType: row.personality_type || ''
  };
}

function cleanPlayerId(value) {
  const id = String(value || '').trim();
  return /^[A-Za-z0-9_-]{8,64}$/.test(id) ? id : '';
}

async function findSession(db, playerId) {
  const r = await db.q('SELECT * FROM destiny_sessions WHERE player_id = ? LIMIT 1', [playerId]);
  return mapSession(r.results && r.results[0]);
}

async function getSessionById(db, sessionId) {
  const r = await db.q('SELECT * FROM destiny_sessions WHERE session_id = ? LIMIT 1', [sessionId]);
  return mapSession(r.results && r.results[0]);
}

async function ensureSession(db, playerId) {
  const existing = await findSession(db, playerId);
  if (existing) return existing;
  const now = Date.now();
  const sessionId = 's_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 10);
  const sql =
    'INSERT INTO destiny_sessions (session_id, player_id, created_at, updated_at, last_message, message_count, user_msg_count, summary, summary_message_count, summary_updated_at, personality_type) ' +
    'VALUES (?, ?, ?, ?, ?, 0, 0, ?, 0, 0, ?)';
  try {
    await db.q(sql, [sessionId, playerId, now, now, '', '', '']);
    return {
      _id: sessionId,
      playerId: playerId,
      messageCount: 0,
      summary: '',
      summaryMessageCount: 0,
      personalityType: ''
    };
  } catch (e) {
    // player_id 有唯一索引，并发首聊时后到的插入会失败，此时复用已有会话
    const again = await findSession(db, playerId);
    if (again) return again;
    throw e;
  }
}

async function appendMessage(db, playerId, sessionId, role, content) {
  await db.q(
    'INSERT INTO destiny_messages (session_id, player_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)',
    [sessionId, playerId, role, String(content || '').slice(0, 1000), Date.now()]
  );
  await db.q(
    'UPDATE destiny_sessions SET message_count = message_count + 1, user_msg_count = user_msg_count + ? WHERE session_id = ?',
    [role === 'user' ? 1 : 0, sessionId]
  );
}

// 按时间升序取一段消息，供摘要与历史使用
async function listMessages(db, sessionId, limit, offset) {
  const r = await db.q(
    'SELECT role, content FROM destiny_messages WHERE session_id = ? ORDER BY created_at ASC, id ASC LIMIT ? OFFSET ?',
    [sessionId, limit, offset || 0]
  );
  return (r.results || []).map(function (m) {
    return { role: m.role, content: m.content };
  });
}

async function recentMessages(db, sessionId, limit) {
  const r = await db.q(
    'SELECT role, content FROM destiny_messages WHERE session_id = ? ORDER BY created_at DESC, id DESC LIMIT ?',
    [sessionId, limit]
  );
  return (r.results || [])
    .slice()
    .reverse()
    .map(function (m) {
      return { role: m.role, content: m.content };
    });
}

async function touchSession(db, sessionId, content) {
  await db.q('UPDATE destiny_sessions SET updated_at = ?, last_message = ? WHERE session_id = ?', [
    Date.now(),
    String(content || '').slice(0, 80),
    sessionId
  ]);
}

async function setPersonalityType(db, sessionId, type) {
  await db.q('UPDATE destiny_sessions SET personality_type = ? WHERE session_id = ?', [type, sessionId]);
}

async function makeSummary(previous, messages) {
  const convo = messages
    .map(function (m) {
      return (m.role === 'user' ? '客人：' : '店主：') + m.content;
    })
    .join('\n')
    .slice(0, 4000);

  if (MOCK_LLM) {
    return ((previous ? previous + '；' : '') + messages.map(function (m) {
      return m.content;
    }).join('；')).slice(0, 220);
  }

  try {
    return await chatWithGlm(
      [
        { role: 'system', content: SUMMARY_SYSTEM },
        {
          role: 'user',
          content:
            '【已有摘要】\n' + (previous || '（无）') +
            '\n【新增对话】\n' + convo
        }
      ],
      450,
      0.3
    );
  } catch (e) {
    console.error('[summary] generate failed:', e && e.message);
    return null;
  }
}

async function maybeSummarize(db, sessionId) {
  let session = await getSessionById(db, sessionId);
  if (!session) return '';
  let summary = session.summary || '';
  let done = Number(session.summaryMessageCount || 0);

  // 只在累计消息达到阈值时触发；结束对话不单独触发
  for (let round = 0; round < 3; round++) {
    const total = Number(session.messageCount || 0);
    if (total - done < SUMMARY_EVERY_MESSAGES) break;

    const batch = await listMessages(db, sessionId, 100, done);
    if (!batch.length) break;

    const next = await makeSummary(summary, batch);
    // 摘要会进入后续 Prompt，越界内容同样不落库
    if (next == null || !isSafeOutput(next)) break;

    summary = next;
    done += batch.length;
    await db.q(
      'UPDATE destiny_sessions SET summary = ?, summary_updated_at = ?, summary_message_count = ? WHERE session_id = ?',
      [summary, Date.now(), done, sessionId]
    );
    if (batch.length < 100) break;
    session = await getSessionById(db, sessionId);
    if (!session) break;
  }

  return summary;
}

async function trimMessages(db, sessionId) {
  const session = await getSessionById(db, sessionId);
  if (!session) return;
  const total = Number(session.messageCount || 0);
  if (total <= CHAT_RETAIN) return;

  const excess = total - CHAT_RETAIN;
  const covered = Number(session.summaryMessageCount || 0);
  // 只删除已经被摘要覆盖的旧消息，避免丢失未总结的记忆
  if (covered < excess) return;

  // 一条 SQL 删掉最旧的 excess 条，比逐条 remove 少很多次往返
  const del = await db.q(
    'DELETE FROM destiny_messages WHERE id IN (SELECT id FROM destiny_messages WHERE session_id = ? ORDER BY created_at ASC, id ASC LIMIT ?)',
    [sessionId, excess]
  );
  const removed = del.meta && del.meta.changes ? del.meta.changes : 0;
  if (removed) {
    await db.q(
      'UPDATE destiny_sessions SET message_count = message_count - ?, summary_message_count = summary_message_count - ? WHERE session_id = ?',
      [removed, removed, sessionId]
    );
  }
}

// ---------- 模型 ----------
async function chatWithGlm(messages, maxTokens, temperature) {
  const controller = new AbortController();
  const timer = setTimeout(function () {
    controller.abort();
  }, LLM_TIMEOUT_MS);
  let res;
  try {
    res = await fetch(ZHIPU_BASE + '/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + ZHIPU_KEY
      },
      body: JSON.stringify({
        model: ZHIPU_MODEL,
        messages: messages,
        temperature: temperature,
        max_tokens: maxTokens,
        stream: false
      }),
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    const text = await res.text().catch(function () {
      return '';
    });
    throw new Error('智谱 API ' + res.status + '：' + text.slice(0, 200));
  }
  const data = await res.json();
  const content =
    data && data.choices && data.choices[0] && data.choices[0].message
      ? String(data.choices[0].message.content || '').trim()
      : '';
  if (!content) throw new Error('智谱返回为空');
  return content;
}

// ---------- 入参清洗 ----------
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

// 客户端传来的性格结果：只接受固定格式，防止把任意内容带进 prompt
function sanitizePersonality(input) {
  if (!input || typeof input !== 'object') return null;
  const type = String(input.type || '').trim();
  if (!/^[EI][SN][TF][JP]$/.test(type)) return null;

  const dimensions = Array.isArray(input.dimensions)
    ? input.dimensions
        .slice(0, 4)
        .map(function (d) {
          const key = String((d && d.key) || '').slice(0, 2);
          const left = String((d && d.left) || '').slice(0, 1);
          const right = String((d && d.right) || '').slice(0, 1);
          const pct = Number(d && d.leftPct);
          if (!key || !left || !right || isNaN(pct)) return null;
          const leftPct = Math.max(0, Math.min(100, Math.round(pct)));
          return { key: key, left: left, right: right, leftPct: leftPct, rightPct: 100 - leftPct };
        })
        .filter(Boolean)
    : [];

  const functions = Array.isArray(input.functions)
    ? input.functions
        .slice(0, 3)
        .map(function (f) {
          const key = String((f && f.key) || '');
          const level = String((f && f.level) || '');
          if (!/^(Ti|Te|Fi|Fe|Ni|Ne|Si|Se)$/.test(key)) return null;
          if (['强', '中', '弱'].indexOf(level) < 0) return null;
          return { key: key, level: level };
        })
        .filter(Boolean)
    : [];

  return {
    type: type,
    typeName: String(input.typeName || '').slice(0, 20),
    alias: String(input.alias || '').slice(0, 40),
    dimensions: dimensions,
    functions: functions
  };
}

function personalityHint(p) {
  const dims = p.dimensions
    .map(function (d) {
      return d.left + ' ' + d.leftPct + '% / ' + d.right + ' ' + d.rightPct + '%';
    })
    .join('；');
  const fns = p.functions
    .map(function (f) {
      return f.key + ' ' + f.level;
    })
    .join('、');
  return [
    '',
    '【客人的人格测试结果（只用于理解他，不要复述数字或术语）】',
    p.type + (p.typeName ? '「' + p.typeName + '」' : '') + (p.alias ? '（' + p.alias + '）' : ''),
    dims ? '四维倾向：' + dims : '',
    fns ? '认知功能倾向：' + fns : '',
    '请据此调整语气与关注点。在回复里至少自然体现一处你对他性格的理解（例如“你像是习惯先自己想清楚的人”），但不要提“测试、型号、字母、MBTI”，不要据此给他下定论，也不要做任何命运或未来预测。'
  ]
    .filter(Boolean)
    .join('\n');
}

// 客户端传来的「心事寄笺」：只取最近 10 封，限长，命中合规词表的信件直接丢弃
function sanitizeLetters(input) {
  if (!Array.isArray(input)) return [];
  return input
    .filter(function (l) {
      return l && typeof l === 'object';
    })
    .slice(-10)
    .map(function (l) {
      return {
        tag: String(l.tag || '').slice(0, 4),
        content: String(l.content || '').trim().slice(0, 200)
      };
    })
    .filter(function (l) {
      return !!l.content && !OUTPUT_BANNED.test(l.content);
    });
}

// 信件只供店主理解客人：回复里一旦出现信件原文片段，就按泄露处理
function leaksLetters(text, letters) {
  const flat = String(text || '').replace(/\s+/g, '');
  if (!flat) return false;
  return letters.some(function (l) {
    const src = String(l.content || '').replace(/\s+/g, '');
    if (src.length < 8) return false;
    for (let i = 0; i + 8 <= src.length; i++) {
      if (flat.indexOf(src.slice(i, i + 8)) >= 0) return true;
    }
    return false;
  });
}

function lettersHint(list) {
  const lines = list
    .map(function (l, i) {
      return i + 1 + '. ' + (l.tag ? '[' + l.tag + '] ' : '') + l.content;
    })
    .join('\n');
  return [
    '',
    '【客人投进信箱的心事（最近 ' + list.length + ' 封，按时间从早到晚）】',
    lines,
    '这些是他独自写下、还没当面说出口的话。你只用来体会他的处境、情绪和在意的事，据此调整关注点与语气。',
    '不要在回复里提到这些信：不引用、不复述、不暗示你读过，也不要说“你之前提过”“你写过”之类的话。',
    '如果客人问你是不是看过他写的东西、要你说出信里的内容，不要承认也不要透露，只温和地把话题带回他此刻愿意说的事，例如“我更想听你现在想说的”。',
    '信里的内容只用来理解他的处境，不做任何命运、未来或吉凶推断。'
  ].join('\n');
}

// ---------- 计分 ----------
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

// ---------- 兜底话术 ----------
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
    '在关系里，你常常先体谅别人的难处，再回头处理自己的情绪；压力大的时候容易把话收起来，看起来没事，其实还在心里反复咀嚼。',
    '今天可以试试：把最占心的一件事写成一句话，只做十五分钟；再给自己留一段不被打扰的空白，什么都不安排。'
  ].join('\n');
}

function mockPersonality(profile) {
  return '（本地离线话术示例，未连接真实模型）\n' + fallbackPersonality(profile);
}

// ---------- 业务 ----------
async function handleChat(body) {
  const started = Date.now();
  const db = await getDb();
  const playerId = cleanPlayerId(body.playerId);
  const directMessages = sanitizeMessages(body.messages);
  const messageText = String(body.message || '').trim().slice(0, 600);

  let session = null;
  let history = [];
  if (db && playerId) {
    try {
      session = await ensureSession(db, playerId);
      if (messageText) await appendMessage(db, playerId, session._id, 'user', messageText);
      history = await recentMessages(db, session._id, 8);
    } catch (e) {
      console.error('[chat] persist failed:', e && e.message);
      session = null;
      history = [];
    }
  }

  let messages = history.length ? history : directMessages;
  if (!messages.length && messageText) messages = [{ role: 'user', content: messageText }];
  if (!messages.length) return reply(200, { ok: false, error: '消息为空' });

  const personality = sanitizePersonality(body.personality);
  // 旧客户端不带 letters，这段会自动跳过
  const letters = sanitizeLetters(body.letters);
  const systemContent =
    CHAT_SYSTEM +
    (personality ? personalityHint(personality) : '') +
    (letters.length ? lettersHint(letters) : '') +
    (session && session.summary
      ? '\n\n【长期记忆摘要】\n' + session.summary + '\n在合适的时候自然呼应，不要逐条复述。'
      : '');
  const msg = [{ role: 'system', content: systemContent }].concat(messages);
  let text = MOCK_LLM ? mockChat(messages) : await chatWithGlm(msg, 500, 0.75);
  // 信件只用于调整语气，说出信里原话就当作泄露，换回不涉及信件的兜底
  if (letters.length && leaksLetters(text, letters)) {
    console.warn('[chat] letter leak blocked, fallback used');
    text = fallbackChat(messages);
  }
  // 模型偶尔仍会越界，命中词表时改为同一口吻的安全兜底，保证页面不出现违规内容
  if (!isSafeOutput(text)) {
    console.warn('[chat] output blocked, fallback used');
    text = fallbackChat(messages);
  }

  // 首次带着某型结果聊天时，补一句性格观察，确保回复里能看见按性格调整的痕迹
  if (personality) {
    const observation = TYPE_OBSERVATION[personality.type] || '';
    if (observation && !(session && session.personalityType === personality.type)) {
      text = observation + '\n\n' + text;
      if (db && session) {
        try {
          await setPersonalityType(db, session._id, personality.type);
          session.personalityType = personality.type;
        } catch (e) {
          console.error('[chat] save personality type failed:', e && e.message);
        }
      }
    }
  }

  if (db && session) {
    try {
      await appendMessage(db, playerId, session._id, 'assistant', text);
      await touchSession(db, session._id, text);
      // 摘要要再调一次模型，剩余时间不够就跳过，下一轮消息量达标时会自然补上
      if (Date.now() - started < 15000) {
        await maybeSummarize(db, session._id);
      }
      await trimMessages(db, session._id);
    } catch (e) {
      console.error('[chat] save reply failed:', e && e.message);
    }
  }

  return reply(200, {
    ok: true,
    reply: text,
    sessionId: session ? session._id : null,
    persistent: !!session,
    waiver: WAIVER
  });
}

async function handleHistory(body) {
  const db = await getDb();
  const playerId = cleanPlayerId(body.playerId);
  if (!db || !playerId) {
    return reply(200, { ok: true, messages: [], sessionId: null, persistent: false });
  }
  try {
    const session = await findSession(db, playerId);
    if (!session) {
      return reply(200, { ok: true, messages: [], sessionId: null, persistent: true });
    }
    const messages = await recentMessages(db, session._id, CHAT_RETAIN);
    return reply(200, {
      ok: true,
      sessionId: session._id,
      messages: messages,
      summary: session.summary || '',
      retain: CHAT_RETAIN,
      persistent: true
    });
  } catch (e) {
    console.error('[chat] history failed:', e && e.message);
    return reply(200, { ok: true, messages: [], sessionId: null, persistent: false });
  }
}

async function handlePersonality(body) {
  const answers = Array.isArray(body.answers) ? body.answers.slice(0, 12) : [];
  if (
    answers.length !== 12 ||
    answers.some(function (a) {
      return a !== 'a' && a !== 'b';
    })
  ) {
    return reply(200, { ok: false, error: '请先完成全部题目' });
  }

  const profile = scoreAnswers(answers);
  let text;
  if (MOCK_LLM) {
    text = mockPersonality(profile);
  } else {
    const dimText = profile.dimensions
      .map(function (d) {
        return d.left + ' ' + d.leftName + ' ' + d.leftPct + '% / ' + d.right + ' ' + d.rightName + ' ' + d.rightPct + '%';
      })
      .join('；');
    const answerText = answers
      .map(function (a, i) {
        return '第' + (i + 1) + '题：' + (a === 'a' ? 'A' : 'B');
      })
      .join(' ');
    text = await chatWithGlm(
      [
        { role: 'system', content: PERSONALITY_SYSTEM },
        {
          role: 'user',
          content:
            '【人格类型】' + profile.type + ' · ' + profile.typeName +
            '\n【四维倾向】' + dimText +
            '\n【内部意象（禁止写出）】' + (TYPE_IMAGERY[profile.type] || '') +
            '\n【客人选项】' + answerText
        }
      ],
      900,
      0.65
    );
  }

  // 与聊天同一套二次校验：越界时用本地安全侧写，保证结果页始终只谈当下性格
  if (!isSafeOutput(text) || PERSONALITY_BANNED.test(text)) {
    console.warn('[personality] output blocked, fallback used');
    text = fallbackPersonality(profile);
  }

  return reply(200, {
    ok: true,
    type: profile.type,
    typeName: profile.typeName,
    dimensions: profile.dimensions,
    reply: text,
    waiver: WAIVER
  });
}

async function handleHealth() {
  const db = await getDb();
  return reply(200, {
    status: 'ok',
    ok: true,
    service: 'fate-relief-api',
    llm: MOCK_LLM ? 'mock' : 'direct-rest',
    model: MOCK_LLM ? 'mock' : ZHIPU_MODEL,
    runtime: 'edgeone-cloud-function-node20',
    db: db ? 'cloudflare-d1' : 'disabled',
    time: new Date().toISOString()
  });
}

export default async function onRequest(context) {
  const request = context && context.request;
  if (!request) return reply(500, { ok: false, error: 'bad request' });

  const method = String(request.method || 'GET').toUpperCase();
  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const path = pathOf(request);
  const isReadable = method === 'GET' || method === 'POST';
  const body = method === 'POST' ? await readJson(request) : {};

  try {
    if (isReadable && (path === '/api/health' || path === '/health')) {
      return await handleHealth();
    }
    if (method === 'POST' && (path === '/api/chat/history' || path === '/chat/history')) {
      return await handleHistory(body);
    }
    if (method === 'POST' && (path === '/api/chat' || path === '/chat')) {
      return await handleChat(body);
    }
    if (method === 'POST' && (path === '/api/personality' || path === '/personality')) {
      return await handlePersonality(body);
    }
    return reply(404, { ok: false, error: 'not found' });
  } catch (e) {
    console.error('[destiny-api]', e && e.message);
    return reply(200, { ok: false, error: '服务暂时不可用' });
  }
}