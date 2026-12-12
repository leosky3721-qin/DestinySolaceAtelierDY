// 本机存储与后端请求：玩家身份、三套测评结果、心事信箱、聊天历史。
// 存储键与小程序的完全一致，同一位玩家在两端的记录可以互相接上。
// 本文件不含任何 Key，接口地址见 config.js。

const { API_BASE, TIMEOUT } = require('../config');

let playerId = '';

function read(key) {
  try {
    const v = wx.getStorageSync(key);
    return v === '' || v == null ? null : v;
  } catch (e) {
    return null;
  }
}

function write(key, value) {
  try {
    wx.setStorageSync(key, value);
    return true;
  } catch (e) {
    // 存储不可用时只在本局有效
    return false;
  }
}

function getPlayerId() {
  if (playerId) return playerId;
  let id = String(read('destiny_player_id') || '');
  if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
    id = 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
    write('destiny_player_id', id);
  }
  playerId = id;
  return id;
}

// 失败时只给出店主口吻的兜底文案，技术报错留在控制台
function apiPost(path, data) {
  return new Promise(function (resolve, reject) {
    wx.request({
      url: API_BASE + path,
      method: 'POST',
      header: { 'content-type': 'application/json' },
      data: data,
      timeout: TIMEOUT,
      success: function (res) {
        const d = res && res.data ? res.data : {};
        if (d && d.ok) {
          resolve(d);
        } else {
          console.warn('[解忧馆] 接口返回异常：' + ((d && d.error) || 'unknown'));
          reject(new Error('店里有点忙，稍后再试一次？'));
        }
      },
      fail: function (err) {
        console.warn('[解忧馆] 请求失败：' + path + ' ' + ((err && err.errMsg) || ''));
        reject(new Error('灯芯晃了一下，信号没接上。先陪你坐一会儿。'));
      }
    });
  });
}

module.exports = {
  read: read,
  write: write,
  getPlayerId: getPlayerId,
  apiPost: apiPost
};
