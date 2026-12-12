// 聊天：与店主对话，历史从 /api/chat/history 拉取，发送走 /api/chat。
// 消息区独立滚动（上滑回看），底部固定快捷话术与输入条，点输入条唤起系统键盘。

const gfx = require('../core/gfx');
const lantern = require('../core/lantern');
const logic = require('../core/logic');
const store = require('../core/store');
const state = require('../core/state');
const content = require('../content');

const C = gfx.C;

function trimMessages(list, retain) {
  if (retain && list.length > retain) return list.slice(-retain);
  return list;
}

function offlineReply() {
  return '灯芯晃了一下，信号没接上。不过你说的，我都听见了。先不用急着解决它，给自己倒杯温水，把肩膀松一松。等灯稳了，我们再慢慢说。';
}

function scrollLatest() {
  state.chatScroll = 0;
  state.redraw();
}

function loadHistory() {
  store
    .apiPost('/api/chat/history', { playerId: store.getPlayerId() })
    .then(function (d) {
      if (state.screen !== 'chat') return;
      if (!d || !d.messages || !d.messages.length) return;
      if (d.sessionId) state.sessionId = d.sessionId;
      const retain = d.retain || 1000;
      state.chatRetain = retain;
      state.messages = trimMessages(
        d.messages.map(function (m) {
          return { role: m.role, content: m.content };
        }),
        retain
      );
      state.redraw();
    })
    .catch(function () {
      // 历史加载失败不打扰玩家，保留本地开场白
    });
}

function sendChat(textValue) {
  const content_ = String(textValue || '').trim().slice(0, 120);
  if (!content_ || state.busy) return;

  state.messages.push({ role: 'user', content: content_ });
  state.messages = trimMessages(state.messages, state.chatRetain);
  state.busy = true;
  state.chatDraft = '';
  state.chatScroll = 0;
  state.redraw();

  const history = state.messages
    .filter(function (m) {
      return m.role === 'user' || m.role === 'assistant';
    })
    .slice(-8);

  store
    .apiPost('/api/chat', {
      playerId: store.getPlayerId(),
      sessionId: state.sessionId,
      message: content_,
      messages: history,
      personality: logic.latestPersonality(),
      // 最近投进信箱的心事，让店主能自然接起信里的话
      letters: logic.recentLetters()
    })
    .then(function (d) {
      if (d.sessionId) state.sessionId = d.sessionId;
      const reply = d.reply || offlineReply();
      state.messages = trimMessages(state.messages.concat([{ role: 'assistant', content: reply }]), state.chatRetain);
      state.busy = false;
      state.chatScroll = 0;
      state.redraw();
    })
    .catch(function () {
      state.messages = trimMessages(
        state.messages.concat([{ role: 'assistant', content: offlineReply() }]),
        state.chatRetain
      );
      state.busy = false;
      state.redraw();
    });
}

function buildLayout(areaHeight) {
  const last = state.messages[state.messages.length - 1];
  const key = state.messages.length + '|' + (last ? last.content.length : 0) + '|' + Math.round(areaHeight);
  if (state.chatLayout && state.chatLayout.key === key) return state.chatLayout;

  const maxBubble = state.W * 0.68 - 26;
  const items = state.messages.map(function (msg) {
    const isMe = msg.role === 'user';
    const isSys = msg.role === 'system';
    const lines = gfx.wrap(msg.content, maxBubble, 13.5);
    let width = 0;
    lines.forEach(function (l) {
      width = Math.max(width, gfx.measure(l, 13.5));
    });
    width = Math.min(maxBubble, width) + 26;
    const h = isSys ? 22 : lines.length * 19 + 22;
    return { msg: msg, lines: lines, w: width, h: h, isMe: isMe, isSys: isSys };
  });

  let totalH = 0;
  items.forEach(function (item, i) {
    totalH += item.h + (i ? 10 : 0);
  });
  state.chatLayout = { key: key, items: items, totalH: totalH };
  return state.chatLayout;
}

module.exports = {
  enter: function () {
    if (!state.messages.length) {
      state.messages = [{ role: 'assistant', content: content.LOBBY_GREETING }];
    }
    state.chatScroll = 0;
    loadHistory();
  },

  // 消息区的拖动滚动：只在消息列表范围内响应，避免和底部输入条抢手势
  startDrag: function (x, y) {
    if (y < state.chatAreaTop || y > state.chatAreaBottom) return false;
    state.chatDrag = { startY: y, startScroll: state.chatScroll };
    return true;
  },

  dragTo: function (y) {
    if (!state.chatDrag) return;
    const next = state.chatDrag.startScroll + (y - state.chatDrag.startY);
    state.chatScroll = Math.min(Math.max(next, 0), state.chatMaxScroll);
  },

  endDrag: function () {
    state.chatDrag = null;
  },

  draw: function (now) {
    const W = state.W;
    const H = state.H;
    const TOP = state.TOP;
    lantern.drawBackdrop(state, now);
    gfx.beginFrame();

    gfx.text('‹', 20, TOP + 22, { size: 26, color: C.ink });
    gfx.addHit(8, TOP - 2, 46, 40, function () {
      state.go('lobby');
    });
    gfx.text('与店主聊天', W / 2, TOP + 16, { size: 15, weight: 'bold', align: 'center' });

    const ctx = gfx.getCtx();
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(20, TOP + 44);
    ctx.lineTo(W - 20, TOP + 44);
    ctx.stroke();

    gfx.text(
      '已保留 ' + state.messages.length + ' 条 · 最多 ' + state.chatRetain + ' 条 · 上滑回看',
      W / 2,
      TOP + 34,
      { size: 9, color: C.faint, align: 'center' }
    );

    const areaTop = TOP + 54;
    const areaBottom = H - 150;
    state.chatAreaTop = areaTop;
    state.chatAreaBottom = areaBottom;

    const layout = buildLayout(areaBottom - areaTop);
    const items = layout.items;
    state.chatMaxScroll = Math.max(0, layout.totalH - (areaBottom - areaTop) + 34);
    state.chatScroll = Math.min(Math.max(state.chatScroll, 0), state.chatMaxScroll);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, areaTop, W, areaBottom - areaTop);
    ctx.clip();

    let cursor = areaBottom + state.chatScroll;
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      const y = cursor - item.h;
      if (y < areaBottom && cursor > areaTop) {
        if (item.isSys) {
          gfx.text(item.lines[0] || '', W / 2, y + 14, { size: 11, color: C.sub, align: 'center' });
        } else {
          const x = item.isMe ? W - 20 - item.w : 20;
          if (item.isMe) {
            ctx.fillStyle = C.me;
            gfx.rr(x, y, item.w, item.h, 14);
            ctx.fill();
          } else {
            gfx.card(x, y, item.w, item.h, 14);
          }
          let ly = y + 17;
          item.lines.forEach(function (l) {
            gfx.text(l, x + 13, ly, { size: 13.5, color: C.ink });
            ly += 19;
          });
        }
      }
      cursor -= item.h + 10;
    }

    if (state.busy && state.chatScroll === 0) {
      const dots = ['·', '··', '···'][Math.floor(Date.now() / 400) % 3];
      gfx.card(20, areaBottom - 34, 96, 32, 14);
      gfx.text('店主在想 ' + dots, 33, areaBottom - 14, { size: 11.5, color: C.sub });
    }
    ctx.restore();

    if (state.chatScroll > 0) {
      const bw = 64;
      const bh = 24;
      const bx = W - 20 - bw;
      const by = areaBottom - 30;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      gfx.rr(bx, by, bw, bh, 12);
      ctx.fill();
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 1;
      gfx.rr(bx + 0.5, by + 0.5, bw - 1, bh - 1, 12);
      ctx.stroke();
      gfx.text('↓ 最新', bx + bw / 2, by + 16, { size: 10.5, color: C.sub, align: 'center' });
      gfx.addHit(bx, by, bw, bh, scrollLatest);
    }

    // 快捷话术
    const quickY = H - 138;
    let qx = 20;
    content.QUICK_CHAT.forEach(function (q) {
      const w = gfx.pillWidth(q, 10.5);
      if (qx + w > W - 20) return;
      gfx.pill(q, qx, quickY, { size: 10.5, h: 26, bg: 'rgba(255, 253, 250, 0.86)', border: 'rgba(183, 138, 46, 0.28)', color: C.sub });
      gfx.addHit(qx, quickY, w, 26, function () {
        sendChat(q);
      });
      qx += w + 8;
    });

    // 输入条
    const barY = H - 96;
    const barH = 46;
    gfx.card(20, barY, W - 96, barH, 14);
    const draft = state.chatDraft;
    gfx.text(draft ? draft.slice(-18) : '和店主说点什么…', 34, barY + 28, {
      size: 13,
      color: draft ? C.ink : C.placeholder
    });
    gfx.addHit(20, barY, W - 96, barH, function () {
      state.openKeyboard('chat');
    });

    gfx.button('发送', W - 68, barY, 48, barH, {
      primary: true,
      radius: 14,
      size: 13,
      disabled: state.busy,
      onTap: function () {
        const value = state.chatDraft.trim();
        if (!value) {
          state.openKeyboard('chat');
          return;
        }
        sendChat(value);
      }
    });

    gfx.text(content.DISCLAIMER.slice(0, 22) + '…', W / 2, H - 26, { size: 9, color: C.faint, align: 'center' });
  },

  send: sendChat
};
