const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { start_date, end_date } = event;

  if (!start_date || !end_date) {
    return { error: { code: 400, message: '缺少日期参数' } };
  }

  try {
    // 查询时间范围内的打卡记录
    const recordsRes = await db.collection('checkin_records').where({
      user_id: openid,
      date: _.gte(start_date).and(_.lte(end_date))
    }).orderBy('date', 'asc').limit(1000).get();

    const records = recordsRes.data;

    if (records.length < 7) {
      return { success: false, message: '打卡记录不足7天' };
    }

    // 严重程度统计
    const severityCounts = { 0: 0, 1: 0, 2: 0, 3: 0 };
    const tagCounts = {};
    const triggerStats = {}; // 诱因统计：{ total, discomfort }

    records.forEach(r => {
      severityCounts[r.severity] = (severityCounts[r.severity] || 0) + 1;
      if (r.tags && r.tags.length > 0) {
        r.tags.forEach(t => {
          tagCounts[t] = (tagCounts[t] || 0) + 1;
        });
      }
      if (r.triggers && r.triggers.length > 0) {
        r.triggers.forEach(t => {
          if (!triggerStats[t]) triggerStats[t] = { total: 0, discomfort: 0 };
          triggerStats[t].total++;
          if (r.severity >= 1) triggerStats[t].discomfort++;
        });
      }
    });

    const total = records.length;
    const severitySummary = [
      { level: 0, name: '正常', days: severityCounts[0], pct: Math.round(severityCounts[0] / total * 100) },
      { level: 1, name: '轻微', days: severityCounts[1], pct: Math.round(severityCounts[1] / total * 100) },
      { level: 2, name: '中度', days: severityCounts[2], pct: Math.round(severityCounts[2] / total * 100) },
      { level: 3, name: '严重', days: severityCounts[3], pct: Math.round(severityCounts[3] / total * 100) }
    ];

    // 每日趋势
    const dailyTrend = records.map(r => ({
      date: r.date,
      severity: r.severity,
      pollen_level: r.auto_context ? r.auto_context.pollen_level : null
    }));

    // 花粉相关性
    const pollenStats = {};
    records.forEach(r => {
      if (r.auto_context && r.auto_context.pollen_level) {
        const level = r.auto_context.pollen_level;
        if (level === 1) return; // 未检测不参与统计
        if (!pollenStats[level]) pollenStats[level] = { total: 0, discomfort: 0 };
        pollenStats[level].total++;
        if (r.severity >= 1) pollenStats[level].discomfort++;
      }
    });

    const pollenCorrelation = [];
    for (let level = 2; level <= 6; level++) {
      if (pollenStats[level]) {
        pollenCorrelation.push({
          pollen_level: level,
          discomfort_rate: Math.round(pollenStats[level].discomfort / pollenStats[level].total * 100)
        });
      }
    }

    // 伴随症状标签排行
    const tagSummary = Object.entries(tagCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    // 过敏诱因（预估）
    const triggerSummary = Object.entries(triggerStats)
      .filter(([, stats]) => stats.total >= 2)
      .map(([name, stats]) => ({
        name,
        total: stats.total,
        discomfort_rate: Math.round(stats.discomfort / stats.total * 100)
      }))
      .sort((a, b) => b.discomfort_rate - a.discomfort_rate);

    return {
      success: true,
      period: { start: start_date, end: end_date },
      total_checkins: total,
      severity_summary: severitySummary,
      tag_summary: tagSummary,
      trigger_summary: triggerSummary,
      daily_trend: dailyTrend,
      pollen_correlation: pollenCorrelation
    };
  } catch (err) {
    return { error: { code: 500, message: err.message } };
  }
};
