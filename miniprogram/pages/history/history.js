const app = getApp();
const db = wx.cloud.database();

Page({
  data: {
    year: 0,
    month: 0,
    calendarDays: [],
    weekDays: ['日', '一', '二', '三', '四', '五', '六'],
    records: [],
    selectedDate: null,
    selectedRecord: null,
    stats: null,
    severityColors: {
      0: '#F0FDF4',
      1: '#FEFCE8',
      2: '#FFF7ED',
      3: '#FEF2F2'
    }
  },

  onLoad() {
    const now = new Date();
    this.setData({
      year: now.getFullYear(),
      month: now.getMonth() + 1
    });
    this.loadRecords();
  },

  onShow() {
    this.loadRecords();
  },

  // 加载当月记录
  async loadRecords() {
    try {
      const res = await wx.cloud.callFunction({
        name: 'gethistory',
        data: { year: this.data.year, month: this.data.month }
      });

      if (res.result.success) {
        this.setData({
          records: res.result.records,
          stats: res.result.stats
        });
        this.buildCalendar();
      }
    } catch (err) {
      console.error('加载历史记录失败：', err);
      this.buildCalendar(); // 失败也显示空日历
    }
  },

  // 构建日历数据
  buildCalendar() {
    const { year, month, records } = this.data;
    const firstDay = new Date(year, month - 1, 1).getDay(); // 本月第一天是星期几
    const lastDate = new Date(year, month, 0).getDate();    // 本月总天数
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    // 建立日期到记录的映射
    const recordMap = {};
    records.forEach(r => {
      recordMap[r.date] = r;
    });

    const days = [];

    // 前面的空白格
    for (let i = 0; i < firstDay; i++) {
      days.push({ empty: true });
    }

    // 填充日期
    for (let d = 1; d <= lastDate; d++) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const record = recordMap[dateStr];
      const severity = record ? record.severity : -1;
      const bgColor = severity >= 0 ? this.data.severityColors[severity] : 'transparent';

      days.push({
        day: d,
        date: dateStr,
        empty: false,
        isToday: dateStr === todayStr,
        hasRecord: !!record,
        severity: severity,
        bgColor: bgColor,
        isBackfill: record ? record.is_backfill : false
      });
    }

    this.setData({ calendarDays: days });
  },

  // 点击日期
  onDateTap(e) {
    const date = e.currentTarget.dataset.date;
    const record = this.data.records.find(r => r.date === date);

    this.setData({
      selectedDate: date,
      selectedRecord: record || null
    });
  },

  // 切换月份
  prevMonth() {
    let { year, month } = this.data;
    month--;
    if (month < 1) { month = 12; year--; }
    this.setData({ year, month, selectedDate: null, selectedRecord: null });
    this.loadRecords();
  },

  nextMonth() {
    let { year, month } = this.data;
    month++;
    if (month > 12) { month = 1; year++; }
    this.setData({ year, month, selectedDate: null, selectedRecord: null });
    this.loadRecords();
  },

  // 跳转过敏报告
  goReport() {
    wx.navigateTo({ url: '/pages/report/report' });
  }
});
