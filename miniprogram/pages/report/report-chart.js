// ============================================================
// 报告页面 Canvas 2D 图表绘制模块
// 使用微信小程序 Canvas 2D API，无需第三方依赖
//
// 包含:
//   1. drawSymptomBar()     - 症状部位柱状图
//   2. drawTrendChart()     - 每日症状+花粉双轴趋势图
// ============================================================

const COLORS = {
  bar: '#2DB5A5',
  barHover: '#1A8A7D',
  grid: '#E5E7EB',
  text: '#64748B',
  title: '#1E293B',
  pollen: '#F59E0B',
  severity0: '#F0FDF4',
  severity1: '#FEFCE8',
  severity2: '#FFF7ED',
  severity3: '#FEF2F2',
  pollenLine: '#F59E0B',
  severityBar: '#2DB5A5'
};

/**
 * 绘制每日症状+花粉趋势图 (双Y轴)
 * @param {string} canvasId - canvas 元素 id
 * @param {Array} data - [{date: '06-01', severity: 1, pollen_level: 3, pollen_text: '低'}, ...]
 */
function drawTrendChart(canvasId, data) {
  if (!data || data.length === 0) return;

  const query = wx.createSelectorQuery();
  query.select('#' + canvasId).fields({ node: true, size: true }).exec((res) => {
    if (!res || !res[0] || !res[0].node) {
      console.warn('[chart] Canvas 节点未找到:', canvasId);
      return;
    }

    const canvas = res[0].node;
    const ctx = canvas.getContext('2d');
    const dpr = wx.getSystemInfoSync().pixelRatio;

    const width = res[0].width;
    const height = res[0].height || 340;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const padding = { top: 40, right: 56, bottom: 36, left: 56 };
    const chartW = width - padding.left - padding.right;
    const chartH = height - padding.top - padding.bottom;

    const maxSeverity = 3;
    const maxPollen = 6;

    // ── 绘制 Y 轴刻度线 (左侧: 严重程度 0-3) ──
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 0.5;
    for (let s = 0; s <= maxSeverity; s++) {
      const y = padding.top + chartH - (s / maxSeverity) * chartH;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(width - padding.right, y);
      ctx.stroke();

      ctx.fillStyle = COLORS.text;
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const sevLabels = ['正常', '轻微', '中度', '严重'];
      ctx.fillText(sevLabels[s] || s, padding.left - 10, y);
    }

    // ── 右轴花粉等级 ──
    for (let p = 2; p <= maxPollen; p++) {
      const y = padding.top + chartH - (p / maxPollen) * chartH;
      ctx.fillStyle = COLORS.pollen;
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const pLabels = ['', '未检', '很低', '低', '中', '高', '很高'];
      ctx.fillText(pLabels[p], width - padding.right + 10, y);
    }

    // ── 绘制数据 ──
    const colW = Math.min(chartW / Math.max(data.length, 1), 40);
    const barW = Math.min(colW * 0.45, 16);
    const actualTotalW = data.length * colW;
    const startX = padding.left + (chartW - actualTotalW) / 2;

    data.forEach((item, i) => {
      const x = startX + i * colW + colW / 2;

      // 严重程度柱状条
      const barH = item.severity === 0 ? 16 : Math.max((item.severity / maxSeverity) * chartH, 4);
      const barY = padding.top + chartH - barH;

      ctx.fillStyle = item.severity === 0 ? '#86EFAC' : COLORS.severityBar;
      ctx.beginPath();
      roundRect(ctx, x - barW / 2, barY, barW, barH, 3);
      ctx.fill();

      // 花粉等级标记点
      if (item.pollen_level && item.pollen_level > 0) {
        const dotY = padding.top + chartH - (item.pollen_level / maxPollen) * chartH;
        ctx.fillStyle = COLORS.pollenLine;
        ctx.beginPath();
        ctx.arc(x, dotY, 4, 0, Math.PI * 2);
        ctx.fill();

        // 花粉折线
        if (i > 0) {
          const prevItem = data[i - 1];
          if (prevItem.pollen_level && prevItem.pollen_level > 0) {
            const prevX = startX + (i - 1) * colW + colW / 2;
            const prevY = padding.top + chartH - (prevItem.pollen_level / maxPollen) * chartH;

            ctx.strokeStyle = COLORS.pollenLine;
            ctx.lineWidth = 1.5;
            ctx.setLineDash([3, 2]);
            ctx.beginPath();
            ctx.moveTo(prevX, prevY);
            ctx.lineTo(x, dotY);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
      }

      // 日期标签（数据多时隔一个显示）
      if (data.length <= 5 || i % 2 === 0) {
        const label = item.date ? item.date.replace(/^\d{4}-/, '') : '';
        ctx.fillStyle = COLORS.text;
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(label || '', x, height - padding.bottom + 8);
      }
    });


  });
}

/**
 * 圆角矩形辅助函数
 */
function roundRect(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
}

module.exports = {
  drawTrendChart
};
