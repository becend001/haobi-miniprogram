const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const { city } = event;

  if (!city) {
    return { error: { code: 400, message: '缺少 city 参数' } };
  }

  try {
    const today = new Date().toISOString().split('T')[0];

    // 1. 今日数据：先精确查今天
    let todayRes = await db
      .collection('pollen_data')
      .where({ city, date: today })
      .limit(1)
      .get();

    let todayData = todayRes.data[0] || null;

    // 如果今天没有，回退到该城市最近一天的数据
    if (!todayData) {
      const recentRes = await db
        .collection('pollen_data')
        .where({ city })
        .orderBy('date', 'desc')
        .limit(1)
        .get();
      todayData = recentRes.data[0] || null;
    }

    if (!todayData) {
      return { success: false, code: 404, message: `暂无${city}的花粉数据，请稍后再试` };
    }

    // 等级颜色映射（按 index_level 强制设置，不信任数据库 color 字段）
    const levelColorMap = {
      0: '#999999', 1: '#999999', 2: '#81CB31', 3: '#A1FF3D', 4: '#F5EE32', 5: '#FFAF13', 6: '#FF2319'
    };

    // 数据归一化：真正无数据（index_level 无效）→ 显示"未检测到花粉"
    // 如果 index_level 有效但文字是"暂无"，修正文字为对应等级（以数值为准）
    // 同时按 index_level 强制修正颜色，避免数据库脏数据导致颜色语义错误
    if (todayData.index_level === -1 || todayData.index_level == null || todayData.index_level === 1) {
      todayData.index_level = 0;
      todayData.level_text = '未检测到花粉';
      todayData.index_value = 0;
      todayData.level_msg = '当前无活跃花粉，花粉浓度低于1粒/千平方毫米';
    } else if (todayData.level_text === '暂无') {
      const textMap = { 2: '很低', 3: '低', 4: '中', 5: '高', 6: '很高' };
      todayData.level_text = textMap[todayData.index_level] || '未检测到花粉';
    }
    // 强制按 level 设置颜色（覆盖数据库中可能错误的 color 值）
    todayData.color = levelColorMap[todayData.index_level] || '#999999';

    // 辅助归一化
    const normalize = (d) => {
      if (d.index_level === -1 || d.index_level == null || d.index_level === 1) {
        d.index_level = 0;
        d.level_text = '未检测到花粉';
      } else if (d.level_text === '暂无') {
        const textMap = { 2: '很低', 3: '低', 4: '中', 5: '高', 6: '很高' };
        d.level_text = textMap[d.index_level] || '未检测到花粉';
      }
      return d;
    };

    // 2. 历史3天（date < today，取最近3天再反转为正序）
    const historyRes = await db
      .collection('pollen_data')
      .where({
        city,
        date: db.command.lt(todayData.date)
      })
      .orderBy('date', 'desc')
      .limit(3)
      .field({
        date: true,
        index_level: true,
        level_text: true
      })
      .get();

    const history = historyRes.data.reverse().map(h => {
      const d = normalize({ index_level: h.index_level, level_text: h.level_text });
      return { date: h.date, index_level: d.index_level, level_text: d.level_text };
    });

    // 3. 明日数据
    const tomorrowStr = (() => {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      return d.toISOString().split('T')[0];
    })();
    const tomorrowRes = await db
      .collection('pollen_data')
      .where({ city, date: tomorrowStr })
      .limit(1)
      .field({
        date: true,
        index_level: true,
        level_text: true
      })
      .get();

    let tomorrowData = tomorrowRes.data[0] || null;
    if (tomorrowData) {
      tomorrowData = normalize({ index_level: tomorrowData.index_level, level_text: tomorrowData.level_text });
      tomorrowData.date = tomorrowStr;
    }

    return {
      success: true,
      city,
      today: {
        date: todayData.date,
        index_level: todayData.index_level,
        index_value: todayData.index_value,
        level_text: todayData.level_text,
        level_msg: todayData.level_msg,
        color: todayData.color,
        season: todayData.season,
        source: todayData.source,
        confidence: todayData.confidence,
        updated_at: todayData.updated_at
          ? (typeof todayData.updated_at === 'string'
            ? todayData.updated_at
            : new Date(todayData.updated_at).toLocaleString('zh-CN'))
          : ''
      },
      history,
      tomorrow: tomorrowData
        ? {
            date: tomorrowData.date,
            index_level: tomorrowData.index_level,
            level_text: tomorrowData.level_text
          }
        : null
    };
  } catch (err) {
    console.error('getPollen error:', err);
    return { success: false, code: 500, message: '服务异常，请稍后重试' };
  }
};