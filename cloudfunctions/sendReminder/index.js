const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

// ============================================================
// 每日打卡提醒推送云函数
// 定时触发: 每天 21:00
// 逻辑: 查询所有开启推送的用户，筛选今日未打卡的用户，发送订阅消息
//
// 配置说明:
//   1. 在微信公众平台 → 订阅消息 → 申请模板 "打卡提醒"
//   2. 将模板ID填入下方 TEMPLATE_ID
//   3. 模板字段建议: thing1(提醒事项) time2(提醒时间) thing3(备注)
// ============================================================

// 打卡提醒模板 — 健康管理类目
const TEMPLATE_ID = '3V_qbTIXNPkjrw4tXwg58UeDWDmdzLcJs3BbCItBvJQ';

exports.main = async (event, context) => {
  const today = new Date();
  // 使用北京时间 (UTC+8)
  const beijingDate = new Date(today.getTime() + 8 * 60 * 60 * 1000);
  const dateStr = beijingDate.toISOString().split('T')[0];
  const timeStr = '21:00';

  console.log(`[sendReminder] 定时触发 - ${dateStr} ${timeStr}`);

  try {
    // ── 1. 获取所有开启推送的用户 ──
    const usersRes = await db.collection('users')
      .where({ push_enabled: true })
      .limit(1000)
      .get();

    const users = usersRes.data;
    console.log(`[sendReminder] 推送开启用户数: ${users.length}`);

    if (users.length === 0) {
      console.log('[sendReminder] 无开启推送的用户，跳过');
      return { success: true, sent: 0 };
    }

    // ── 2. 查询今日已打卡的用户 ──
    const checkinRes = await db.collection('checkin_records')
      .where({
        user_id: _.in(users.map(u => u._id)),
        date: dateStr
      })
      .get();

    const checkedInIds = new Set(checkinRes.data.map(r => r.user_id));
    console.log(`[sendReminder] 今日已打卡用户数: ${checkedInIds.size}`);

    // ── 3. 筛选今日未打卡的用户 ──
    const toRemind = users.filter(u => !checkedInIds.has(u._id));
    console.log(`[sendReminder] 需要提醒的用户数: ${toRemind.length}`);

    if (toRemind.length === 0) {
      console.log('[sendReminder] 所有用户已打卡，跳过推送');
      return { success: true, sent: 0 };
    }

    // ── 4. 批量发送订阅消息 ──
    let sentCount = 0;
    let failCount = 0;
    const results = [];

    for (const user of toRemind) {
      try {
        await cloud.openapi.subscribeMessage.send({
          touser: user._id,
          templateId: TEMPLATE_ID,
          page: 'pages/checkin/checkin',
          data: {
            thing4: { value: '今日打卡提醒' },
            time13: { value: timeStr },
            thing3: { value: '今天鼻子状态如何？花3秒记录一下' }
          },
          miniprogramState: 'formal' // 正式版: 'formal', 开发版: 'developer', 体验版: 'trial'
        });
        sentCount++;
        results.push({ openid: user._id, status: 'ok' });
        console.log(`[sendReminder] 发送成功: ${user._id}`);
      } catch (err) {
        // 常见失败原因:
        // 43101: 用户未订阅该模板消息
        // 47003: 模板参数不匹配
        // -604101: 用户拒绝了订阅
        failCount++;
        results.push({ openid: user._id, status: 'fail', err: err.errCode || err.errMsg });
        console.warn(`[sendReminder] 发送失败: ${user._id} - ${err.errCode || err.errMsg}`);
      }
    }

    // ── 5. 写入日志 ──
    await db.collection('push_log').add({
      data: {
        type: 'daily_reminder',
        date: dateStr,
        total_users: users.length,
        checked_in: checkedInIds.size,
        to_remind: toRemind.length,
        sent: sentCount,
        failed: failCount,
        created_at: db.serverDate()
      }
    });

    return {
      success: true,
      date: dateStr,
      total_users: users.length,
      checked_in: checkedInIds.size,
      to_remind: toRemind.length,
      sent: sentCount,
      failed: failCount
    };
  } catch (err) {
    console.error('[sendReminder] 执行异常:', err);

    // 写入错误日志
    try {
      await db.collection('push_log').add({
        data: {
          type: 'error',
          date: dateStr,
          error: err.message,
          created_at: db.serverDate()
        }
      });
    } catch (e) { /* 日志写入容错 */ }

    return { success: false, error: err.message };
  }
};
