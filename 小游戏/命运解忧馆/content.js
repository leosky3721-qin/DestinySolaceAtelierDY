// 《命运解忧馆》v2.1 · 单人叙事版
// 玩法：玩家作为客人推门进店，可选择「聊聊天」或「看看自己」（国风星盘性格投射）；店主由 LLM 扮演。
// 安全：客户端不含任何 API Key，所有模型与星盘计算都走服务端代理（ziwei-proxy）。
// 合规：只描述当下性格与情绪模式，不做任何命运/吉凶/未来预测。

const DISCLAIMER =
  '本内容为国风趣味娱乐，仅提供情绪陪伴，不代表命运预测、专业心理诊断，人生走向由自己选择。';

// 十二时辰，index 0-11
const SHICHEN = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const SHICHEN_RANGE = [
  '23-01',
  '01-03',
  '03-05',
  '05-07',
  '07-09',
  '09-11',
  '11-13',
  '13-15',
  '15-17',
  '17-19',
  '19-21',
  '21-23'
];

const LOBBY_GREETING =
  '推门时风铃响了一下。店主把灯芯挑亮，抬头看你：「坐吧，今天想聊点什么？」';

const QUICK_CHAT = ['睡不好', '相处很累', '想换工作'];

const QUICK_ZIWEI = ['工作迷茫', '关系内耗', '总卡住'];

const DATE_PRESETS = ['1995-08-17', '1988-03-02', '2000-11-06'];

module.exports = {
  DISCLAIMER,
  SHICHEN,
  SHICHEN_RANGE,
  LOBBY_GREETING,
  QUICK_CHAT,
  QUICK_ZIWEI,
  DATE_PRESETS
};
