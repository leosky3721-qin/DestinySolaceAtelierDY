// zhipu-client.js — 智谱 GLM OpenAI 兼容 REST 封装
// 参考 D:\PlugMCP\mcp\direct-zhipu-client.js：只用原生 fetch，零 SDK；
// Key 由调用方从云端环境变量注入，本文件不内置任何默认密钥。

const DEFAULT_BASE = 'https://open.bigmodel.cn/api/paas/v4';
const DEFAULT_MODEL = 'glm-4-flash';
const REQUEST_TIMEOUT_MS = 30000;

export class ZhipuClient {
  constructor(options = {}) {
    this.apiKey = options.apiKey || '';
    this.model = options.model || DEFAULT_MODEL;
    this.baseUrl = String(options.baseUrl || DEFAULT_BASE).replace(/\/+$/, '');
    this.timeout = options.timeout || REQUEST_TIMEOUT_MS;
    this.method = 'direct-rest';
  }

  isValid() {
    return !!(this.apiKey && this.apiKey.length > 10);
  }

  async connect() {
    if (!this.isValid()) throw new Error('缺少有效的智谱 API Key（请配置服务端环境变量）');
  }

  async ping() {
    const start = Date.now();
    const text = await this.chat(
      [
        { role: 'system', content: '你是一个助手。' },
        { role: 'user', content: '回复 "pong"' }
      ],
      { maxTokens: 8, temperature: 0 }
    );
    return { ok: true, latencyMs: Date.now() - start, reply: text };
  }

  // 返回完整响应（含 choices / usage），方便以后接 function calling
  async chatRaw(messages, options = {}) {
    if (!this.isValid()) throw new Error('缺少有效的智谱 API Key（请配置服务端环境变量）');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeout);
    let res;
    try {
      const body = {
        model: this.model,
        messages: messages,
        temperature: typeof options.temperature === 'number' ? options.temperature : 0.7,
        max_tokens: options.maxTokens || 800,
        stream: false
      };
      if (options.tools) body.tools = options.tools;
      if (options.toolChoice) body.tool_choice = options.toolChoice;
      if (options.responseFormat) body.response_format = options.responseFormat;

      res = await fetch(this.baseUrl + '/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + this.apiKey
        },
        body: JSON.stringify(body),
        signal: controller.signal
      });
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('智谱 API 超时（' + this.timeout + 'ms）');
      }
      throw new Error('智谱 API 网络错误：' + ((err && err.message) || 'unknown'));
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const detail = text.slice(0, 300);
      if (res.status === 401) throw new Error('智谱 API 401：API Key 无效或已过期');
      if (res.status === 429) throw new Error('智谱 API 429：请求过于频繁，请稍后重试');
      if (res.status >= 500) throw new Error('智谱 API ' + res.status + '：服务端故障，请稍后再试');
      throw new Error('智谱 API ' + res.status + '：' + detail);
    }
    return await res.json();
  }

  async chat(messages, options = {}) {
    const data = await this.chatRaw(messages, options);
    const content =
      data && data.choices && data.choices[0] && data.choices[0].message
        ? data.choices[0].message.content
        : '';
    const text = String(content || '').trim();
    if (!text) throw new Error('智谱返回为空');
    return text;
  }
}

export default ZhipuClient;
