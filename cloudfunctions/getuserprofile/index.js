const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { action } = event;

  if (!openid) {
    return { success: false, message: '云端测试无法获取用户登陆信息，请在小程序内调用' };
  }

  try {
    if (action === 'get') {
      let res;
      try {
        res = await db.collection('users').doc(openid).get();
      } catch (err) {
        const defaultProfile = {
          _id: openid,
          city: '北京',
          city_code: 'beijing',
          allergy_type: 'unknown',
          push_enabled: false,
          push_time: '',
          total_checkins: 0,
          created_at: db.serverDate()
        };
        await db.collection('users').add({ data: defaultProfile });
        res = { data: defaultProfile };
      }

      const profile = res.data;

      // 实时统计打卡数据
      const totalRes = await db.collection('checkin_records').where({
        user_id: openid
      }).count();
      const totalCheckins = totalRes.total;

      // 计算使用天数
      let useDays = 1;
      try {
        const firstRecordRes = await db.collection('checkin_records').where({
          user_id: openid
        }).orderBy('date', 'asc').limit(1).get();
        if (firstRecordRes.data.length > 0) {
          const firstDate = new Date(firstRecordRes.data[0].date);
          const today = new Date();
          const diffMs = today - firstDate;
          useDays = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
        } else if (profile.created_at) {
          const createDate = new Date(profile.created_at);
          const today = new Date();
          const diffMs = today - createDate;
          useDays = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
        }
      } catch (e) { useDays = 1; }

      // ── 过敏画像统计（需要至少 3 条记录才计算）──
      let stats = null;
      if (totalCheckins >= 3) {
        try {
          stats = await computeAllergyStats(openid);
        } catch (e) { /* 容错 */ }
      }

      return {
        success: true,
        profile: { ...profile, total_checkins: totalCheckins, use_days: useDays },
        stats: stats
      };
    }

    if (action === 'update') {
      const updateData = {};
      if (event.city !== undefined) updateData.city = event.city;
      if (event.city_code !== undefined) updateData.city_code = event.city_code;
      if (event.allergy_type !== undefined) updateData.allergy_type = event.allergy_type;
      if (event.push_enabled !== undefined) updateData.push_enabled = event.push_enabled;
      if (event.push_time !== undefined) updateData.push_time = event.push_time;

      await db.collection('users').doc(openid).update({
        data: updateData
      });

      const updated = await db.collection('users').doc(openid).get();
      return { success: true, profile: updated.data };
    }

    return { success: false, error: { code: 400, message: '未知 action' } };
  } catch (err) {
    return { success: false, error: { code: 500, message: err.message } };
  }
};

// 计算过敏画像统计（症状分布 + 症状标签 + 严重程度 + 花粉关联 + 重灾月）
async function computeAllergyStats(openid) {
  const allRecords = await db.collection('checkin_records')
    .where({ user_id: openid })
    .orderBy('date', 'asc')
    .get();

  const records = allRecords.data;
  if (records.length < 3) return null;

  // ── 1. 症状标签分布（Top 5）──
  const tagCounts = {};
  records.forEach(r => {
    (r.tags || []).forEach(t => {
      tagCounts[t] = (tagCounts[t] || 0) + 1;
    });
  });
  const tagDist = Object.entries(tagCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([tag, count]) => ({
      tag,
      count,
      pct: Math.round(count / records.length * 100)
    }));

  // ── 3. 严重程度分布 ──
  const severityLabels = ['正常', '轻微', '中度', '严重'];
  const severityColors = ['#22C55E', '#FBBF24', '#F97316', '#EF4444'];
  const severityCounts = [0, 0, 0, 0];
  records.forEach(r => {
    const s = r.severity;
    if (s >= 0 && s <= 3) severityCounts[s]++;
  });
  const severityDist = severityCounts.map((count, i) => ({
    level: i,
    label: severityLabels[i],
    color: severityColors[i],
    count,
    pct: Math.round(count / records.length * 100)
  }));

  // ── 4. 花粉高时不适率（pollen_level ≥ 5 + severity ≥ 2）──
  const highPollenRecords = records.filter(
    r => r.auto_context && r.auto_context.pollen_level >= 5
  );
  const discomfortInHighPollen = highPollenRecords.filter(r => r.severity >= 2).length;
  const highPollenRate = highPollenRecords.length >= 3
    ? Math.round(discomfortInHighPollen / highPollenRecords.length * 100)
    : null;

  // ── 5. 重灾月（按月份统计 severity ≥ 2 天数，取 Top 2）──
  const monthCounts = {};
  records.forEach(r => {
    if (r.severity >= 2) {
      const m = r.date.substring(5, 7); // MM
      monthCounts[m] = (monthCounts[m] || 0) + 1;
    }
  });
  const worstMonths = Object.entries(monthCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 2)
    .map(([m, c]) => ({ month: m, label: parseInt(m) + '月', count: c }));

  // ── 6. 连续打卡天数 ──
  let streak = 0;
  const today = new Date().toISOString().split('T')[0];
  const dateSet = new Set(records.map(r => r.date));
  const d = new Date(today + 'T00:00:00+08:00');
  for (let i = 0; i < 90; i++) {
    const ds = d.toISOString().split('T')[0];
    if (dateSet.has(ds)) { streak++; d.setDate(d.getDate() - 1); }
    else break;
  }

  // ── 7. 一句话小结 ──
  let topTag = null;
  if (tagDist.length > 0) {
    topTag = tagDist[0];
  }
  let severitySummary = '';
  const moderateAbove = severityCounts[2] + severityCounts[3];
  if (moderateAbove > records.length * 0.5) {
    severitySummary = '整体偏重，大部分日子症状明显。';
  } else if (moderateAbove < records.length * 0.2) {
    severitySummary = '整体较轻，大部分日子状态不错。';
  } else {
    severitySummary = '症状波动较大，有轻有重。';
  }

  return {
    total_checkins: records.length,
    tag_dist: tagDist,
    severity_dist: severityDist,
    high_pollen_rate: highPollenRate,
    worst_months: worstMonths,
    streak: streak,
    top_tag: topTag,
    severity_summary: severitySummary
  };
}