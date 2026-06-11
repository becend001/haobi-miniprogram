const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { action } = event; // 'submit', 'today'

  if (action === 'today') {
    return await getTodayCheckin(openid);
  } else if (action === 'submit') {
    return await submitCheckin(openid, event);
  }

  return { error: { code: 400, message: '未知 action' } };
};

// 查询今日打卡
async function getTodayCheckin(openid) {
  const today = new Date().toISOString().split('T')[0];
  try {
    const res = await db.collection('checkin_records').where({
      user_id: openid,
      date: today
    }).get();

    // 同时获取用户城市，查花粉数据
    const userRes = await db.collection('users').doc(openid).get();
    const userCity = userRes.data.city || '北京';

    const pollenRes = await db.collection('pollen_data').where({
      city: userCity,
      date: today
    }).get();

    // 归一化：修正数据库中 level_text 为 '暂无' 的脏数据
    const normalizeLevelText = (level, text) => {
      if (level === -1 || level == null || level === 1) {
        return { level: 0, text: '未检测到花粉' };
      }
      if (text === '暂无') {
        const textMap = { 2: '很低', 3: '低', 4: '中', 5: '高', 6: '很高' };
        return { level, text: textMap[level] || '未检测到花粉' };
      }
      return { level, text };
    };

    const raw = pollenRes.data[0] || null;
    const pollenInfo = raw ? (() => {
      const norm = normalizeLevelText(raw.index_level, raw.level_text);
      return {
        city: userCity,
        pollen_level: norm.level,
        pollen_level_text: norm.text,
        pollen_value: raw.index_value
      };
    })() : null;

    // 未打卡时，返回最近一次非今天打卡记录（用于打卡页记忆上次选择）
    let lastRecord = null;
    if (res.data.length === 0) {
      try {
        const lastRes = await db.collection('checkin_records')
          .where({ user_id: openid, date: _.lt(today) })
          .orderBy('date', 'desc')
          .limit(1)
          .get();
        if (lastRes.data.length > 0) {
          lastRecord = lastRes.data[0];
          // 如果上次打卡超过3天，不返回（避免过期模式干扰）
          const lastDate = new Date(lastRecord.date + 'T00:00:00+08:00');
          const diffDays = Math.floor((Date.now() - lastDate.getTime()) / 86400000);
          if (diffDays > 3) lastRecord = null;
        }
      } catch (e) { /* 容错 */ }
    }

    return {
      success: true,
      checked_in: res.data.length > 0,
      record: res.data[0] || null,
      last_record: lastRecord,
      auto_context: pollenInfo
    };
  } catch (err) {
    return { error: { code: 500, message: err.message } };
  }
}

// 提交打卡
async function submitCheckin(openid, event) {
  const { severity, tags, triggers, note, is_backfill, date, medicated, medication_note, scene } = event;
  const today = date || new Date().toISOString().split('T')[0];

  // 校验 severity
  if (severity === undefined || severity < 0 || severity > 3) {
    return { error: { code: 400, message: 'severity 参数必须为 0-3 之间的整数' } };
  }

  try {
    // 获取用户城市和花粉数据
    const userRes = await db.collection('users').doc(openid).get();
    const userCity = userRes.data.city || '北京';

    const pollenRes = await db.collection('pollen_data').where({
      city: userCity,
      date: today
    }).get();

    // 归一化（与 getTodayCheckin 一致）
    const normalizeLevelText = (level, text) => {
      if (level === -1 || level == null || level === 1) {
        return { level: 0, text: '未检测到花粉' };
      }
      if (text === '暂无') {
        const textMap = { 2: '很低', 3: '低', 4: '中', 5: '高', 6: '很高' };
        return { level, text: textMap[level] || '未检测到花粉' };
      }
      return { level, text };
    };

    const raw = pollenRes.data[0] || null;
    const autoContext = raw ? (() => {
      const norm = normalizeLevelText(raw.index_level, raw.level_text);
      return {
        city: userCity,
        pollen_level: norm.level,
        pollen_level_text: norm.text,
        pollen_value: raw.index_value
      };
    })() : { city: userCity };

    // 检查今天是否已有记录
    const existing = await db.collection('checkin_records').where({
      user_id: openid,
      date: today
    }).get();

    const recordData = {
      user_id: openid,
      date: today,
      severity: severity,
      tags: tags || [],
      triggers: triggers || [],
      note: note || '',
      medicated: medicated === true,
      medication_note: medication_note || '',
      scene: scene || '',
      is_backfill: is_backfill || false,
      auto_context: autoContext,
      updated_at: db.serverDate()
    };

    let isUpdate = false;

    if (existing.data.length > 0) {
      // 更新已有记录
      isUpdate = true;
      await db.collection('checkin_records').doc(existing.data[0]._id).update({
        data: recordData
      });
    } else {
      // 新建记录
      recordData.created_at = db.serverDate();
      await db.collection('checkin_records').add({ data: recordData });
      // 更新用户累计打卡天数 (snake_case)
      await db.collection('users').doc(openid).update({
        data: { total_checkins: _.inc(1) }
      });
    }

    // 计算连续打卡天数
    const streak = await computeStreak(openid, today);

    // 计算小洞察（传入已算好的 streak，避免重复计算且保证一致）
    const insight = await calculateInsight(openid, severity, autoContext, streak);

    // 生成个性化建议（基于历史数据 × 当前症状 × 用药标记）
    const advice = await generatePersonalizedAdvice(openid, severity, autoContext, medicated);

    // 获取本月打卡统计
    const month = today.substring(0, 7); // YYYY-MM
    const lastDay = new Date(parseInt(today.substring(0, 4)), parseInt(today.substring(5, 7)), 0).getDate();
    const endOfMonth = month + '-' + String(lastDay).padStart(2, '0');
    const monthRes = await db.collection('checkin_records').where({
      user_id: openid,
      date: _.gte(month + '-01').and(_.lte(endOfMonth))
    }).count();

    return {
      success: true,
      is_update: isUpdate,
      record: recordData,
      insight: insight,
      streak: streak,
      advice: advice,
      stats: {
        month_checkins: monthRes.total,
        month_days: new Date(
          parseInt(today.substring(0, 4)),
          parseInt(today.substring(5, 7)),
          0
        ).getDate()
      }
    };
  } catch (err) {
    return { error: { code: 500, message: err.message } };
  }
}

// 计算连续打卡天数（从今天往前数，遇缺口停止）
async function computeStreak(openid, today) {
  try {
    let streak = 0;
    const d = new Date(today + 'T00:00:00+08:00');

    for (let i = 0; i < 90; i++) {
      const dateStr = d.toISOString().split('T')[0];
      const res = await db.collection('checkin_records').where({
        user_id: openid,
        date: dateStr
      }).count();

      if (res.total > 0) {
        streak++;
        d.setDate(d.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  } catch (err) {
    return 1; // 容错：至少今天算打卡了
  }
}

// 生成个性化反馈建议（基于用户历史数据 × 当前症状 × 用药标记）
async function generatePersonalizedAdvice(openid, severity, autoContext, medicated) {
  const adviceParts = [];

  try {
    const today = new Date().toISOString().split('T')[0];
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const startDate = thirtyDaysAgo.toISOString().split('T')[0];

    const records = await db.collection('checkin_records')
      .where({ user_id: openid, date: _.gte(startDate).and(_.lte(today)) })
      .orderBy('date', 'asc')
      .get();

    if (records.data.length < 3) {
      return generateGenericAdvice(severity, autoContext);
    }

    const allRecords = records.data;

    // ── 1. 花粉阈值分析 ──
    const pollenGroups = {}; // pollen_level → { total, severe }
    allRecords.forEach(r => {
      const plevel = r.auto_context && r.auto_context.pollen_level;
      if (plevel != null && plevel > 0 && plevel <= 6) {
        if (!pollenGroups[plevel]) pollenGroups[plevel] = { total: 0, severe: 0 };
        pollenGroups[plevel].total++;
        if (r.severity >= 2) pollenGroups[plevel].severe++;
      }
    });

    const levelTexts = { 2: '很低', 3: '低', 4: '中', 5: '高', 6: '很高' };
    let thresholdLevel = null;
    for (let lvl = 2; lvl <= 6; lvl++) {
      const g = pollenGroups[lvl];
      if (g && g.total >= 2 && g.severe / g.total >= 0.5) {
        thresholdLevel = lvl;
        break;
      }
    }

    if (thresholdLevel) {
      const g = pollenGroups[thresholdLevel];
      const rate = Math.round(g.severe / g.total * 100);
      adviceParts.push(
        `过去30天，当花粉指数达到「${levelTexts[thresholdLevel]}」及以上时，你的不适概率高达${rate}%（${g.severe}/${g.total}天）。这可能就是你的个人花粉耐受临界值，下次指数到「${levelTexts[thresholdLevel]}」前建议提前防护。`
      );
    }

    // ── 2. 症状趋势（≥7天数据）──
    if (allRecords.length >= 7) {
      const recent7 = allRecords.slice(-7);
      const older7 = allRecords.slice(-14, -7);
      if (older7.length >= 3) {
        const recentAvg = recent7.reduce((s, r) => s + r.severity, 0) / recent7.length;
        const olderAvg = older7.reduce((s, r) => s + r.severity, 0) / older7.length;
        if (olderAvg > 0) {
          const change = (recentAvg - olderAvg) / olderAvg * 100;
          if (change < -20) {
            adviceParts.push(`最近7天你的平均症状评分比前一周降低了${Math.round(Math.abs(change))}%，你的防护策略在起效。`);
          } else if (change > 20) {
            adviceParts.push(`最近7天你的平均症状评分比前一周升高了${Math.round(change)}%，建议回顾是否有新的触发因素。`);
          }
        }
      }
    }

    // ── 3. 用药效果分析 ──
    if (medicated !== undefined) {
      const medRecords = allRecords.filter(r => r.medicated === true);
      const unmedRecords = allRecords.filter(r => r.medicated === false);
      if (medRecords.length >= 3 && unmedRecords.length >= 3) {
        const medAvg = medRecords.reduce((s, r) => s + r.severity, 0) / medRecords.length;
        const unmedAvg = unmedRecords.reduce((s, r) => s + r.severity, 0) / unmedRecords.length;
        if (medAvg < unmedAvg * 0.8) {
          adviceParts.push(`用药日你的平均症状评分(${medAvg.toFixed(1)})明显低于未用药日(${unmedAvg.toFixed(1)})，你的药物对你有明显效果。`);
        } else if (medAvg >= unmedAvg) {
          adviceParts.push(`用药日和未用药日你的症状评分差异不大，可以考虑咨询医生是否需要调整用药方案。`);
        }
      } else if (medicated) {
        adviceParts.push('你开始记录用药情况了。坚持记录一段时间，系统就能帮你分析药物效果。');
      }
    }

    // ── 4. 数据不足，降级 ──
    if (adviceParts.length === 0) {
      return generateGenericAdvice(severity, autoContext);
    }

    return adviceParts.join('\n\n');
  } catch (err) {
    return generateGenericAdvice(severity, autoContext);
  }
}

// 兜底通用建议（症状 × 花粉等级，规则写死）
function generateGenericAdvice(severity, autoContext) {
  const pollenLevel = autoContext && autoContext.pollen_level ? autoContext.pollen_level : 0;
  const pollenText = autoContext && autoContext.pollen_level_text ? autoContext.pollen_level_text : '未知';
  const severityTexts = ['正常', '轻微', '中度', '严重'];

  if (severity >= 2 && pollenLevel >= 5) {
    return `今天花粉${pollenText}，你的${severityTexts[severity]}症状很可能受花粉影响。建议减少外出，佩戴N95口罩，回家后用生理盐水清洗鼻腔。`;
  }
  if (severity >= 2 && pollenLevel <= 3) {
    return `花粉指数${pollenText}但症状明显，可能不是花粉引起的。试试注意室内过敏原（尘螨、霉菌），保持卧室通风。`;
  }
  if (severity >= 1 && pollenLevel >= 5) {
    return `花粉${pollenText}但症状较轻，说明你的防护做得不错！继续保持外出佩戴口罩。`;
  }
  if (severity === 0 && pollenLevel >= 5) {
    return `花粉${pollenText}但你今天状态很好！不过敏感体质可能延迟反应，建议继续保持防护。`;
  }
  if (severity === 0 && pollenLevel <= 3) {
    return '花粉指数和状态都很好，今天适合外出活动，享受好天光！';
  }
  return '记录已保存。坚持每日打卡，一周后你就能看到自己的症状变化规律。';
}

// 小洞察计算
async function calculateInsight(openid, severity, autoContext, streak) {
  try {
    const today = new Date().toISOString().split('T')[0];

    // 查询最近30天记录（覆盖可能的连续打卡天数）
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const startDate = thirtyDaysAgo.toISOString().split('T')[0];

    const recentRecords = await db.collection('checkin_records').where({
      user_id: openid,
      date: _.gte(startDate).and(_.lte(today))
    }).orderBy('date', 'desc').get();

    // 查询累计打卡天数 (snake_case)
    const totalRes = await db.collection('users').doc(openid).get();
    const totalCheckins = totalRes.data.total_checkins || totalRes.data.totalCheckins || 0;

    // 取最近连续 streak 天的记录（用于条件判断）
    const streakRecords = recentRecords.data.slice(0, streak);

    // 优先级1：连续3天+花粉高+中度以上
    if (streak >= 3) {
      const allHighPollen = streakRecords.every(
        r => r.auto_context && r.auto_context.pollen_level >= 5 && r.severity >= 2
      );
      if (allHighPollen) {
        const levelText = autoContext.pollen_level_text || '高';
        return {
          priority: 1,
          text: `你连续${streak}天在花粉${levelText}的时候记录了中度以上症状，建议关注环境变化。`
        };
      }
    }

    // 优先级3：连续打卡≥3天
    if (streak >= 3) {
      return {
        priority: 3,
        text: `已连续打卡${streak}天，坚持记录能帮你发现更多规律！`
      };
    }

    // 优先级4：累计打卡≥7天
    if (totalCheckins >= 7) {
      return {
        priority: 4,
        text: `已累计打卡${totalCheckins}天，你可以去「历史」页面查看趋势了。`
      };
    }

    // 优先级5：花粉高但今天正常
    if (autoContext && autoContext.pollen_level >= 5 && severity === 0) {
      const levelText = autoContext.pollen_level_text || '高';
      return {
        priority: 5,
        text: `花粉${levelText}但今天状态不错！记录下来看看有什么不同。`
      };
    }

    // 默认
    return {
      priority: 0,
      text: '记录已保存，坚持打卡能帮你发现过敏规律。'
    };
  } catch (err) {
    return { priority: 0, text: '记录已保存，坚持打卡能帮你发现过敏规律。' };
  }
}
