const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const db = cloud.database();

  try {
    // 查询用户是否已存在
    const userRes = await db.collection('users').where({
      _id: openid
    }).get();

    let isNewUser = false;
    let city = '北京';
    let cityCode = 'beijing';

    if (userRes.data.length === 0) {
      // 新用户，创建记录（统一 snake_case）
      isNewUser = true;
      await db.collection('users').add({
        data: {
          _id: openid,
          city: '北京',
          city_code: 'beijing',
          allergy_type: 'unknown',
          push_enabled: true,
          push_time: '21:00',
          created_at: db.serverDate(),
          last_active: db.serverDate(),
          total_checkins: 0
        }
      });
    } else {
      city = userRes.data[0].city || '北京';
      cityCode = userRes.data[0].city_code || 'beijing';
      // 更新最后活跃时间
      await db.collection('users').doc(openid).update({
        data: { last_active: db.serverDate() }
      });
    }

    return {
      success: true,
      openid: openid,
      isNewUser: isNewUser,
      city: city,
      cityCode: cityCode  // 前端历史兼容，保留 camelCase 返回
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
};
