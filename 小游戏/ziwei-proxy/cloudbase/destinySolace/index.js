/**
 * destinySolace —— 微信云开发 HTTP 云函数
 * 供抖音小游戏《命运解忧馆》调用：店主聊天 + 问卷人格侧写。
 *
 * 环境：cloud1-d3guba7ag24a7cf2d（ap-shanghai）
 * 访问：HTTP 访问服务 /destiny → 本函数
 *
 * 环境变量（云端函数配置）：
 *   ZHIPU_API_KEY  智谱 Key（必填，未配置时自动走离线话术）
 *   ZHIPU_MODEL    默认 glm-4-flash
 *   ZHIPU_BASE     默认 https://open.bigmodel.cn/api/paas/v4
 *   MOCK_LLM       1=强制离线话术；0/空=有 Key 就走真实模型
 */

// 云开发文档型数据库（MongoDB 兼容）。云函数内用当前环境初始化，不需要额外密钥。
let db = null;
try {
  const cloudbase = require('@cloudbase/node-sdk');
  const app = cloudbase.init({ env: cloudbase.SYMBOL_CURRENT_ENV });
  db = app.database();
} catch (e) {
  console.error('[db] init failed:', e && e.message);
}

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

function env(name, fallback) {
  const v = process.env[name];
  return v === undefined || v === '' ? fallback : v;
}

const ZHIPU_KEY = env('ZHIPU_API_KEY', '');
const ZHIPU_MODEL = env('ZHIPU_MODEL', 'glm-4-flash');
const ZHIPU_BASE = env('ZHIPU_BASE', 'https://open.bigmodel.cn/api/paas/v4').replace(/\/+$/, '');
const MOCK_LLM = env('MOCK_LLM', '') === '1' || !ZHIPU_KEY;

function reply(statusCode, body) {
  return {
    statusCode: statusCode,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'content-type',
      'access-control-allow-methods': 'POST, GET, OPTIONS'
    },
    body: JSON.stringify(body)
  };
}

function parseBody(event) {
  let raw = event && event.body;
  if (raw && typeof raw === 'object') return raw;
  if (!raw) return {};
  if (event.isBase64Encoded) {
    try {
      raw = Buffer.from(raw, 'base64').toString('utf8');
    } catch (e) {
      return {};
    }
  }
  try {
    return JSON.parse(raw);
  } catch (e) {
    return {};
  }
}

function normalizePath(event) {
  let p = String(
    (event && (event.path || event.rawPath || (event.requestContext && event.requestContext.path))) || '/'
  ).split('?')[0];
  const i = p.indexOf('/api/');
  if (i >= 0) p = p.slice(i);
  return p;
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

// ---------- 聊天记忆（云开发文档库） ----------
function cleanPlayerId(value) {
  const id = String(value || '').trim();
  return /^[A-Za-z0-9_-]{8,64}$/.test(id) ? id : '';
}

async function findSession(playerId) {
  const r = await db.collection('destiny_sessions').where({ playerId: playerId }).limit(1).get();
  return r.data && r.data.length ? r.data[0] : null;
}

async function ensureSession(playerId) {
  const existing = await findSession(playerId);
  if (existing) return existing;
  const now = Date.now();
  const add = await db.collection('destiny_sessions').add({
    playerId: playerId,
    createdAt: now,
    updatedAt: now,
    lastMessage: '',
    messageCount: 0,
    summary: '',
    summaryMessageCount: 0,
    summaryUpdatedAt: 0
  });
  return { _id: add.id || add._id, playerId: playerId };
}

async function appendMessage(playerId, sessionId, role, content) {
  await db.collection('destiny_messages').add({
    playerId: playerId,
    sessionId: sessionId,
    role: role,
    content: String(content || '').slice(0, 1000),
    createdAt: Date.now()
  });
  const patch = { messageCount: db.command.inc(1) };
  if (role === 'user') patch.userMsgCount = db.command.inc(1);
  await db.collection('destiny_sessions').doc(sessionId).update(patch);
}

async function recentMessages(sessionId, limit) {
  const r = await db
    .collection('destiny_messages')
    .where({ sessionId: sessionId })
    .orderBy('createdAt', 'desc')
    .limit(limit)
    .get();
  return (r.data || [])
    .slice()
    .reverse()
    .map(function (m) {
      return { role: m.role, content: m.content };
    });
}

async function touchSession(sessionId, content) {
  await db
    .collection('destiny_sessions')
    .doc(sessionId)
    .update({
      updatedAt: Date.now(),
      lastMessage: String(content || '').slice(0, 80)
    });
}

// ---------- 长期记忆摘要 ----------
const SUMMARY_EVERY_MESSAGES = 10;
// 界面/接口最多回看最近 100 条；更早内容已进入长期记忆摘要
const CHAT_RETAIN = 100;

const SUMMARY_SYSTEM = [
  '你是「命运解忧馆」的记忆整理员。',
  '把【已有摘要】和【新增对话】合并成一段长期记忆摘要，供店主下次继续陪伴客人。',
  '只保留对后续对话有用的事实：称呼/身份、近期在忙的事、反复出现的情绪与压力源、在意的人或关系、偏好与边界。',
  '不写诊断、不贴病名、不预测未来、不写命运吉凶，也不写星曜宫位。',
  '用第三人称，以「客人」开头，120-220 字，只输出摘要正文，不要标题、不要解释、不要分点。'
].join('\n');

async function getSessionById(sessionId) {
  const r = await db.collection('destiny_sessions').doc(sessionId).get();
  const d = r && r.data;
  if (Array.isArray(d)) return d.length ? d[0] : null;
  return d || null;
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

async function maybeSummarize(sessionId) {
  let session = await getSessionById(sessionId);
  if (!session) return '';
  let summary = session.summary || '';
  let done = Number(session.summaryMessageCount || 0);

  // 只在累计消息达到阈值时触发；结束对话不单独触发
  for (let round = 0; round < 3; round++) {
    const total = Number(session.messageCount || 0);
    if (total - done < SUMMARY_EVERY_MESSAGES) break;

    const r = await db
      .collection('destiny_messages')
      .where({ sessionId: sessionId })
      .orderBy('createdAt', 'asc')
      .skip(done)
      .limit(100)
      .get();
    const batch = r.data || [];
    if (!batch.length) break;

    const next = await makeSummary(summary, batch);
    // 摘要会进入后续 Prompt，越界内容同样不落库
    if (next == null || !isSafeOutput(next)) break;

    summary = next;
    done += batch.length;
    await db.collection('destiny_sessions').doc(sessionId).update({
      summary: summary,
      summaryUpdatedAt: Date.now(),
      summaryMessageCount: done
    });
    if (batch.length < 100) break;
    session = await getSessionById(sessionId);
    if (!session) break;
  }

  return summary;
}

async function trimMessages(sessionId) {
  const session = await getSessionById(sessionId);
  if (!session) return;
  const total = Number(session.messageCount || 0);
  if (total <= CHAT_RETAIN) return;

  const excess = total - CHAT_RETAIN;
  const covered = Number(session.summaryMessageCount || 0);
  // 只删除已经被摘要覆盖的旧消息，避免丢失未总结的记忆
  if (covered < excess) return;

  const r = await db
    .collection('destiny_messages')
    .where({ sessionId: sessionId })
    .orderBy('createdAt', 'asc')
    .limit(excess)
    .get();
  const docs = r.data || [];
  for (let i = 0; i < docs.length; i++) {
    await db.collection('destiny_messages').doc(docs[i]._id).remove();
  }
  if (docs.length) {
    await db.collection('destiny_sessions').doc(sessionId).update({
      messageCount: db.command.inc(-docs.length),
      summaryMessageCount: db.command.inc(-docs.length)
    });
  }
}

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

async function chatWithGlm(messages, maxTokens, temperature) {
  const controller = new AbortController();
  const timer = setTimeout(function () {
    controller.abort();
  }, 30000);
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

async function handleChat(body) {
  const playerId = cleanPlayerId(body.playerId);
  const directMessages = sanitizeMessages(body.messages);
  const messageText = String(body.message || '').trim().slice(0, 600);

  let session = null;
  let history = [];
  if (db && playerId) {
    try {
      session = await ensureSession(playerId);
      if (messageText) await appendMessage(playerId, session._id, 'user', messageText);
      history = await recentMessages(session._id, 8);
    } catch (e) {
      console.error('[chat] persist failed:', e && e.message);
      session = null;
      history = [];
    }
  }

  let messages = history.length ? history : directMessages;
  if (!messages.length && messageText) messages = [{ role: 'user', content: messageText }];
  if (!messages.length) return reply(200, { ok: false, error: '消息为空' });

  const systemContent =
    CHAT_SYSTEM +
    (session && session.summary
      ? '\n\n【长期记忆摘要】\n' + session.summary + '\n在合适的时候自然呼应，不要逐条复述。'
      : '');
  const msg = [{ role: 'system', content: systemContent }].concat(messages);
  let text = MOCK_LLM ? mockChat(messages) : await chatWithGlm(msg, 500, 0.75);
  // 模型偶尔仍会越界，命中词表时改为同一口吻的安全兜底，保证页面不出现违规内容
  if (!isSafeOutput(text)) {
    console.warn('[chat] output blocked, fallback used');
    text = fallbackChat(messages);
  }

  if (db && session) {
    try {
      await appendMessage(playerId, session._id, 'assistant', text);
      await touchSession(session._id, text);
      // 达到约 10 句时自动生成/更新长期记忆摘要；结束对话不单独触发
      await maybeSummarize(session._id);
      await trimMessages(session._id);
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
  const playerId = cleanPlayerId(body.playerId);
  if (!db || !playerId) {
    return reply(200, { ok: true, messages: [], sessionId: null, persistent: false });
  }
  try {
    const session = await findSession(playerId);
    if (!session) {
      return reply(200, { ok: true, messages: [], sessionId: null, persistent: true });
    }
    const r = await db
      .collection('destiny_messages')
      .where({ sessionId: session._id })
      .orderBy('createdAt', 'desc')
      .limit(CHAT_RETAIN)
      .get();
    const messages = (r.data || [])
      .slice()
      .reverse()
      .map(function (m) {
        return { role: m.role, content: m.content };
      });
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

exports.main = async function (event) {
  const method = String(
    (event && (event.httpMethod || (event.requestContext && event.requestContext.httpMethod))) || 'GET'
  ).toUpperCase();

  if (method === 'OPTIONS') {
    return reply(204, {});
  }

  const path = normalizePath(event);
  const body = parseBody(event);

  try {
    if ((method === 'GET' || method === 'POST') && (path === '/api/health' || path === '/health')) {
      return reply(200, {
        ok: true,
        llm: MOCK_LLM ? 'mock' : 'direct-rest',
        model: MOCK_LLM ? 'mock' : ZHIPU_MODEL,
        runtime: 'cloudbase-node20',
        db: db ? 'cloudbase-nosql' : 'disabled',
        time: new Date().toISOString()
      });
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
    console.error('[destinySolace]', e && e.message);
    return reply(200, { ok: false, error: '服务暂时不可用' });
  }
};
