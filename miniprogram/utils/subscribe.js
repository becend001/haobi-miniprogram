// ============================================================
// 订阅消息辅助模块
// 负责微信订阅消息的授权请求和状态管理
//
// 微信订阅消息机制说明:
//   - 用户每次授权仅对发送一次有效（一次性订阅）
//   - 最合适的时机是在用户完成打卡后立即请求"明日提醒"授权
//   - 云函数 sendReminder 每天 21:00 向已授权且未打卡用户推送
// ============================================================

// 打卡提醒模板 — 健康管理类目
const TEMPLATE_ID = '3V_qbTIXNPkjrw4tXwg58UeDWDmdzLcJs3BbCItBvJQ';

/**
 * 请求用户订阅消息授权
 * 应在用户完成打卡后调用，弹出授权弹窗
 *
 * @returns {Promise<{accepted: boolean, templateId: string}>}
 */
async function requestSubscribe() {
  try {
    // 检查微信版本是否支持订阅消息
    if (!wx.requestSubscribeMessage) {
      console.warn('[subscribe] 当前微信版本不支持订阅消息');
      return { accepted: false, reason: 'unsupported' };
    }

    const res = await new Promise((resolve, reject) => {
      wx.requestSubscribeMessage({
        tmplIds: [TEMPLATE_ID],
        success: (res) => resolve(res),
        fail: (err) => reject(err)
      });
    });

    // res[TEMPLATE_ID] 的值:
    //   'accept' - 用户同意订阅
    //   'reject' - 用户拒绝
    //   'ban'   - 用户已被后台封禁
    const status = res[TEMPLATE_ID] || 'reject';
    const accepted = status === 'accept';

    console.log(`[subscribe] 授权结果: ${status}`);

    // 如果接受，同步更新云端推送状态
    if (accepted) {
      try {
        await wx.cloud.callFunction({
          name: 'getuserprofile',
          data: { action: 'update', push_enabled: true, push_time: '21:00' }
        });
      } catch (err) {
        console.warn('[subscribe] 云端推送状态更新失败，但不影响授权', err);
      }
    }

    return { accepted, templateId: TEMPLATE_ID };
  } catch (err) {
    console.warn('[subscribe] 订阅授权失败:', err);

    // 用户取消授权（点击取消或关闭弹窗）
    if (err.errMsg && err.errMsg.includes('cancel')) {
      return { accepted: false, reason: 'cancel' };
    }

    return { accepted: false, reason: 'error', error: err };
  }
}

/**
 * 检查用户是否已开启推送
 * 从云端 profile 中读取 push_enabled 状态
 *
 * @returns {Promise<boolean>}
 */
async function isPushEnabled() {
  try {
    const res = await wx.cloud.callFunction({
      name: 'getuserprofile',
      data: { action: 'get' }
    });
    if (res.result && res.result.profile) {
      return res.result.profile.push_enabled === true;
    }
    return false;
  } catch (err) {
    console.warn('[subscribe] 查询推送状态失败', err);
    return false;
  }
}

/**
 * 智能提醒：仅在合适时机请求订阅
 * - 用户未开启推送时，尝试请求
 * - 避免频繁弹窗，使用 localStorage 记录上次请求时间
 *
 * @returns {Promise<{accepted: boolean}>}
 */
async function smartRequest() {
  // 检查是否已经开启
  const enabled = await isPushEnabled();
  if (enabled) {
    return { accepted: true, reason: 'already_enabled' };
  }

  // 检查上次请求时间，24小时内不重复弹窗
  const lastRequest = wx.getStorageSync('subscribe_last_request');
  const now = Date.now();
  if (lastRequest && now - lastRequest < 86400000) { // 24小时
    return { accepted: false, reason: 'too_frequent' };
  }

  wx.setStorageSync('subscribe_last_request', now);
  return requestSubscribe();
}

module.exports = {
  TEMPLATE_ID,
  requestSubscribe,
  isPushEnabled,
  smartRequest
};
