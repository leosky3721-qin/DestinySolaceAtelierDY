# MCP Connector 架构说明：LLM 路由 + 代码确定性生成

> 更新日期：2026-11-28
> 背景：Temu 库存查询场景中，LLM 转述 MCP 结果出现丢条目、抄错数字、货号↔数值配对错位，经多轮迭代确立当前架构。

## 一、两种模式的区别

### 模式 A：标准 MCP Agent Loop（"MCP 在 LLM 里"）

```
用户消息 + tools schema
        ↓
┌─→ LLM completions（大脑，自主决定调哪个工具）
│        ↓
│   MCP callTool
│        ↓
└── 工具结果作为消息塞回 LLM 上下文（可多轮循环）
         ↓
   LLM 最终生成自然语言回答
```

- **LLM 是主控**，代码只是"传话筒"
- 工具结果必须经 LLM 转述 → 丢条目、抄错数字、配对错位的根源
- 网络表现：`completions → mcp → completions`（最后必有转述请求）

### 模式 B：当前实现（"LLM 在 MCP 流程里"，代码主控）

```
用户消息
    ↓
① completions  → LLM 只做语义路由：选工具 + 抽参数（routeExternalTool）
    ↓
② mcp          → 调用 Temu server
    ↓
③ ensureIdentifierFields → 返回 JSON 缺 code/sku 标识字段时，
                            补进 fields 自动重查一次（先判断，缺才补）
    ↓
④ 分叉：
   结构化 items → 代码直接拼接报告（零 completions！）
   非结构化文本 → completions 让 LLM 润色（temperature 0.1，兜底）
    ↓
⑤ 报告解读（仅统计/对比类问题）：
   isAnalyticalQuestion 命中（几个/多少/合计/哪个/对比/排序…）→
   answerFromReport 以报告为唯一事实来源，追加一次 completions
   （temperature 0.1，禁改配对；失败退回纯报告），答案后附数据依据
    ↓
  回复
```

## 二、职责分工原则

| 任务 | 执行者 | 原因 |
|---|---|---|
| 选工具、抽参数 | LLM（语义路由） | 关键词打分脆弱，新加工具易错用 |
| 编号↔数值配对、报告生成 | 代码（确定性拼接） | LLM 有幻觉：55→355、丢条目、配对错位 |
| 统计/对比类问题解读（如"有几个店铺"） | LLM（`answerFromReport`，temperature 0.1） | 报告只罗列数据不给统计结论；LLM 在已核对报告上数数/比较，禁改配对 |
| 非结构化内容润色 | LLM（temperature 0.1） | 真正需要语言生成的场景 |

## 三、关键实现（均在 background.js / direct-zhipu-client.js）

| 机制 | 位置 | 作用 |
|---|---|---|
| `routeExternalTool` | direct-zhipu-client.js | function calling 语义路由，失败回退关键词匹配 |
| `ensureIdentifierFields` | background.js | 先检查返回 JSON 是否带 code/sku/main_code/goods_code，有则直接用（零额外请求），缺则补进 fields 重查一次 |
| 结构化报告生成器 | background.js `tryHumanizeWithLLM` | items 数组每条带标识字段时，代码拼 `code（字段: 值）` 格式，完全跳过 LLM |
| `isAnalyticalQuestion` | background.js | 正则识别统计/对比类问题（几个/多少/合计/哪个/对比/排序/总结…），命中才触发报告解读层 |
| `answerFromReport` | background.js | 以代码报告为唯一事实来源回答统计问题，答案后附 `—— 数据依据 ——` + 原始报告；失败静默退回纯报告 |
| `filterValuesForField` | background.js | codes/sku 参数只保留 `^[A-Za-z0-9][A-Za-z0-9-_]*$`，剔除中文指令碎片 |
| `looksLikeCodeList` | background.js `findMatchingTool` | 纯货号消息（无中文）给带 codes 参数的工具 +30 分 |

## 四、网络请求对照（DevTools 验证）

| 请求 | 含义 |
|---|---|
| `completions` | LLM 语义路由 |
| `mcp` | 第一次工具调用 |
| `mcp`（第二次） | 缺 code 触发 ensureIdentifierFields 补字段重查 |
| **无第二次 completions** | 普通罗列类查询（如"ad022-gr 的库存"）走代码报告，跳过 LLM ✅ |
| `completions`（末尾，仅部分消息） | 统计/对比类问题触发 answerFromReport 报告解读 |

## 五、取舍与限制

- **优势**：单步确定性查询（如库存报告）准确率 100%，编号↔数值严格对应
- **统计类问题**：通过"报告解读层"补齐——LLM 不碰原始 JSON，只在确定性报告上做数数/比较，答案自带数据依据可核对，失败自动退回纯报告
- **代价**：LLM 不能多轮自主调工具（如"先查库存再查物流"的链式任务）；未来如需支持，需在模式 B 基础上加受控循环

## 六、已验证数据（直连 mcp_Temu-mcp）

- `ad019-kh`: 库存 55 / 可用 54
- `ad022-gr`: 库存 190 / 可用 188
- `ad022-wa`: 库存 250 / 可用 248
- `ee236-bkhu`（多店铺 SKU）: 3 条店铺记录（shop_id 1/2/3，Nishiki Hive）；提问"有几个店铺"触发解读层，正确回答"共 3 个店铺"
- 精简 fields 后返回 JSON 从 2048B → 770B（压缩 62%）

## 七、Server 配置说明（Server Type + Role）

> 更新日期：2026-11-30

插件内每个 Server 由两个独立维度决定行为：**Server Type**（技术协议）和 **Role**（使用场景）。

### Server Type —— 技术协议层

| Type | 协议 | 适用场景 | 必填字段 |
|---|---|---|---|
| **direct** | OpenAI 兼容 REST（内置适配器） | 直连智谱 / Groq / DeepSeek / Together AI / 任何 OpenAI 兼容端点 | `apiKey`, `model`, `baseUrl` |
| **sse** | MCP over SSE（Server-Sent Events） | 连 LiteLLM / OneAPI / 自建 MCP SSE Gateway / 远程 MCP Server | `url`（SSE endpoint） |
| **stdio** | 本地进程 | 在本机启动 `npx xxx-mcp-server` 等子进程 | `command`, `args` |
| **websocket** | WebSocket | 连基于 WS 的 MCP Server | `wsUrl` |

### Role —— 使用场景层

| Role | MCP Servers 视图 | LLM Servers 视图 | Chat → MCP Server 下拉 | Chat → LLM 下拉 |
|---|---|---|---|---|
| **both**（默认） | ✅ | ✅ | ✅ | ✅ |
| **mcp** | ✅ | ❌ | ✅ | ❌ |
| **llm** | ❌ | ✅ | ❌ | ✅ |

Role 只影响 UI 过滤和下拉列表，不改变任何底层连接逻辑。

### 常用 LLM 厂商配置示例

#### 智谱（Zhipu / BigModel）—— direct

```
Server Type  → direct
Role         → llm
API Key      → 从 https://open.bigmodel.cn/usercenter/apikeys 复制完整 Key
Model        → glm-4-flash（或 glm-4 / glm-4-airx 等）
API Base URL → https://open.bigmodel.cn/api/paas/v4  （默认值，一般不用改）
```

#### Groq —— direct（⚠️ 不是 SSE）

```
Server Type  → direct
Role         → llm
API Key      → gsk_... （Groq 控制台复制）
Model        → llama-3.3-70b-versatile / qwen-2.5-72b-instruct 等
API Base URL → https://api.groq.com/openai/v1
```

⚠️ **常见误区**：Groq / OpenAI / DeepSeek / Together AI 这类厂商 API 都是 **OpenAI 兼容 REST**，不是 MCP SSE 协议。选 SSE 会报 HTTP 400，因为路径和协议都对不上。

#### DeepSeek —— direct

```
Server Type  → direct
Role         → llm
API Key      → sk-...
Model        → deepseek-chat 或 deepseek-reasoner
API Base URL → https://api.deepseek.com/v1
```

#### 本地 LiteLLM / OneAPI SSE Gateway —— sse

如果你本地跑了一个 MCP SSE Gateway（同时暴露 MCP 工具 + LLM 对话），并且想让它**同时出现在 MCP 视图和 LLM 视图**：

```
Server Type  → sse
Role         → both
SSE URL      → http://localhost:8000/sse  （或 Gateway 的实际 SSE endpoint）
Headers      → 如有鉴权加 Authorization: Bearer xxx
```

只想让它当 LLM 用：
```
Role → llm
```

只想让它当 MCP 工具源：
```
Role → mcp
```

### Temu Manpou —— sse（MCP 工具）

```
Server Type  → sse
Role         → mcp
SSE URL      → https://temuecones.manpou.site/mcp
Headers      → Authorization: Bearer /3n1P83q/+nw5jZxSQ1C2ExlqgwQuJKdk0SF0ZMGGAg=
```

### 表单字段说明

| 字段 | 显示条件 | 说明 |
|---|---|---|
| Server Name | 始终 | 任意可读名称 |
| Server Type | 始终 | 选择后下方字段自动显隐 |
| Role | 始终 | both / mcp / llm，决定 UI 过滤 |
| API Key | type=direct | Bearer token，不填 Headers 也能自动鉴权 |
| Model | type=direct | 默认 glm-4-flash |
| API Base URL | type=direct | 默认 `https://open.bigmodel.cn/api/paas/v4`，直连其他厂商时改这里 |
| SSE URL | type=sse | MCP SSE endpoint |
| WebSocket URL | type=websocket | WS endpoint |
| Command + Args | type=stdio | 本地启动命令 |
| Headers | 始终 | 自定义请求头，自动 sanitize（去换行/制表符） |
| Auto-connect | 始终 | 插件启动时自动连接 |

### 数据结构

```js
server = {
  id: 'srv_xxx',
  name: 'Groq',
  type: 'direct',           // direct | sse | stdio | websocket
  role: 'llm',              // both | mcp | llm
  apiKey: 'gsk_...',
  model: 'llama-3.3-70b-versatile',
  baseUrl: 'https://api.groq.com/openai/v1',
  url: '',                  // SSE endpoint（type=sse 时必填）
  wsUrl: '',                // WS endpoint
  command: '',              // stdio 命令
  args: [],
  headers: {},              // 自定义请求头
  description: '',
  autoConnect: false,
  createdAt: 0,
  updatedAt: 0
}
```

### 旧数据兼容

插件启动时 `state.servers` 中 `role` 字段缺失的旧配置，渲染时会被当成 `both` 处理（`!s.role` 为真），两个视图都能看到。建议手动打开 Edit 保存一次补上 role 字段。
