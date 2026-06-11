const chartUtil = require('./report-chart');

Page({
  data: {
    loading: true,
    report: null,
    periodStart: '',
    periodEnd: '',
    severityNames: ['正常', '轻微', '中度', '严重'],
    pollenLevelNames: { 1: '未检测到', 2: '很低', 3: '低', 4: '中', 5: '高', 6: '很高' }
  },

  onLoad() {
    const now = new Date();
    const end = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const startDate = new Date(now);
    startDate.setMonth(startDate.getMonth() - 6);
    const start = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}-${String(startDate.getDate()).padStart(2, '0')}`;
    this.setData({ periodStart: start, periodEnd: end });
    this.loadReport();
  },

  async loadReport() {
    this.setData({ loading: true });
    try {
      const res = await wx.cloud.callFunction({
        name: 'getreport',
        data: {
          start_date: this.data.periodStart,
          end_date: this.data.periodEnd
        }
      });

      if (res.result && res.result.success && res.result.total_checkins >= 7) {
        this.setData({
          report: res.result,
          loading: false
        });
        // 延时渲染 Canvas 图表
        setTimeout(() => this.drawCharts(), 400);
      } else {
        this.setData({ report: null, loading: false });
        wx.showToast({ title: '打卡记录不足7天，无法生成报告', icon: 'none', duration: 2000 });
      }
    } catch (err) {
      console.error('报告加载失败：', err);
      this.setData({ loading: false, report: null });
      wx.showToast({ title: '网络或服务异常，请重试', icon: 'none' });
    }
  },

  // 绘制 Canvas 图表
  drawCharts() {
    const report = this.data.report;
    if (!report) return;

    // 每日症状+花粉趋势图
    if (report.daily_trend && report.daily_trend.length > 0) {
      chartUtil.drawTrendChart('trendChart', report.daily_trend);
    }
  },

  // 导出为文字（已修复空数据判断）
  exportText() {
    let { report, periodStart, periodEnd, pollenLevelNames } = this.data;

    // ✅ 修复：空数据时不执行导出
    if (!report || !report.total_checkins) {
      wx.showToast({
        title: '暂无报告可导出',
        icon: 'none'
      });
      return;
    }

    let text = '过敏报告\n';
    text += `记录周期：${periodStart} - ${periodEnd}\n`;
    text += `累计记录：${report.total_checkins}天\n\n`;

    text += '一、症状总览\n';
    if (report.severity_summary) {
      report.severity_summary.forEach(s => {
        text += `${s.name}：${s.days}天 ${s.pct}%\n`;
      });
    }

    text += '\n二、伴随症状排行\n';
    if (report.tag_summary && report.tag_summary.length > 0) {
      report.tag_summary.forEach(t => {
        text += `${t.name}：${t.count}次\n`;
      });
    } else {
      text += '暂无数据\n';
    }

    text += '\n三、花粉指数关联\n';
    if (report.pollen_correlation && report.pollen_correlation.length > 0) {
      report.pollen_correlation.forEach(c => {
        text += `花粉${pollenLevelNames[c.pollen_level] || c.pollen_level}：不适率 ${c.discomfort_rate}%\n`;
      });
    }

    text += '\n四、过敏诱因（预估）\n';
    if (report.trigger_summary && report.trigger_summary.length > 0) {
      report.trigger_summary.forEach(t => {
        text += `${t.name}：不适率 ${t.discomfort_rate}%（${t.total}天）\n`;
      });
    } else {
      text += '暂无数据\n';
    }

    text += '\n⚠️ 本报告仅供参考，不构成医学诊断。';

    wx.setClipboardData({
      data: text,
      success: () => {
        wx.showToast({ title: '已复制到剪贴板', icon: 'success' });
      }
    });
  },

  goBack() {
    wx.navigateBack();
  }
});