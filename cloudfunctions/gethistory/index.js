const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { year, month } = event;

  if (!year || !month) {
    return { error: { code: 400, message: '缺少 year 或 month 参数' } };
  }

  try {
    const monthStr = String(month).padStart(2, '0');
    const startDate = `${year}-${monthStr}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${year}-${monthStr}-${String(lastDay).padStart(2, '0')}`;

    // 查询本月打卡记录
    const recordsRes = await db.collection('checkin_records').where({
      user_id: openid,
      date: _.gte(startDate).and(_.lte(endDate))
    }).orderBy('date', 'asc').limit(100).get();

    // 计算统计
    const records = recordsRes.data;
    const totalCheckins = records.length;
    const severityCounts = { 0: 0, 1: 0, 2: 0, 3: 0 };
    const tagCounts = {};
    let highPollenDiscomfortCount = 0;
    let highPollenTotalCount = 0;

    records.forEach(r => {
      severityCounts[r.severity] = (severityCounts[r.severity] || 0) + 1;
      if (r.tags && r.tags.length > 0) {
        r.tags.forEach(t => {
          tagCounts[t] = (tagCounts[t] || 0) + 1;
        });
      }
      if (r.auto_context && r.auto_context.pollen_level >= 5) {
        highPollenTotalCount++;
        if (r.severity >= 1) highPollenDiscomfortCount++;
      }
    });

    const tagSummary = Object.entries(tagCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    return {
      success: true,
      year: year,
      month: month,
      records: records.map(r => ({
        date: r.date,
        severity: r.severity,
        tags: r.tags,
        is_backfill: r.is_backfill,
        auto_context: r.auto_context
      })),
      stats: {
        total_checkins: totalCheckins,
        total_days: lastDay,
        severity_counts: severityCounts,
        tag_summary: tagSummary,
        high_pollen_discomfort_rate: highPollenTotalCount > 0
          ? Math.round(highPollenDiscomfortCount / highPollenTotalCount * 100)
          : 0
      }
    };
  } catch (err) {
    return { error: { code: 500, message: err.message } };
  }
};
