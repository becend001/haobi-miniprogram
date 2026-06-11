const app = getApp();
const db = wx.cloud.database();

Page({
  data: {
    // 打卡状态
    todayChecked: false,
    editing: false,
    todayRecord: null,

    // 表单数据
    selectedSeverity: -1,       // -1 表示未选择
    selectedTags: [],
    selectedTagsMap: {},
    note: '',                   // 自由备注
    medicated: false,           // 今日是否用药
    medicationNote: '',         // 用药备注
    scene: '',                  // 主要活动场景
    triggers: [],               // 选中的诱因
    triggerMap: {},            // 诱因 map
    showBody: false,
    submitting: false,

    // 标签选项列表
    tagList: ['头痛、头晕', '疲劳', '流泪', '咳嗽、干咳', '阵发性打喷嚏', '鼻塞', '流清水鼻涕', '睡眠差', '烦躁', '上颚痒', '嘴巴呼吸', '眼睛痒', '咽痒', '鼻痒'],

    // 常见诱因列表
    triggerList: ['花粉', '灰尘', '宠物毛发', '冷空气', '食物', '运动', '疲劳压力', '空气污染'],

    // 活动场景列表
    sceneList: [
      { value: 'home', label: '居家室内', icon: '🏠' },
      { value: 'office', label: '办公室内', icon: '🏢' },
      { value: 'public', label: '公共场所', icon: '🛍️' },
      { value: 'commute', label: '通勤出行', icon: '🚌' },
      { value: 'outdoor', label: '户外活动', icon: '🌳' }
    ],

    // 严重程度文字映射
    severityTexts: ['正常', '轻微', '中度', '严重'],

    // 花粉环境信息
    pollenInfo: null,

    // 小洞察
    insight: null,

    // 本月进度
    monthCheckins: 0,
    monthProgress: 0
  },

  onLoad() {
    this.checkTodayStatus();
    this.loadPollenInfo();
    this.loadMonthStats();
  },

  onShow() {
    // 每次显示时刷新今日状态
    this.checkTodayStatus();
    this.loadMonthStats();
  },

  // ========== 查询今日打卡状态 ==========
  async checkTodayStatus() {
    try {
      const res = await wx.cloud.callFunction({
        name: 'checkin',
        data: { action: 'today' }
      });

      if (res.result.success && res.result.checked_in) {
        const record = res.result.record;

        let timeStr = '';
        if (record.created_at) {
          const d = new Date(record.created_at);
          timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        }

        const tagsMap = {};
        (record.tags || []).forEach(t => { tagsMap[t] = true; });

        const triggerMap = {};
        (record.triggers || []).forEach(t => { triggerMap[t] = true; });

        this.setData({
          todayChecked: true,
          editing: false,
          todayRecord: {
            ...record,
            time: timeStr
          },
          selectedSeverity: record.severity,
          selectedTags: record.tags || [],
          selectedTagsMap: tagsMap,
          triggers: record.triggers || [],
          triggerMap: triggerMap,
          note: record.note || '',
          medicated: record.medicated || false,
          medicationNote: record.medication_note || '',
          scene: record.scene || '',
          insight: this.data.insight
        });
      } else {
        this.setData({
          todayChecked: false,
          editing: false
        });

        // 记忆上次选择：3 天内的最近一次打卡记录，自动预填
        if (res.result.last_record) {
          const last = res.result.last_record;
          const lastTags = last.tags || [];
          const tagsMap = {};
          lastTags.forEach(t => { tagsMap[t] = true; });
          const lastTriggers = last.triggers || [];
          const triggerMap = {};
          lastTriggers.forEach(t => { triggerMap[t] = true; });

          this.setData({
            selectedTags: lastTags,
            selectedTagsMap: tagsMap,
            triggers: lastTriggers,
            triggerMap: triggerMap,
            medicated: last.medicated || false,
            medicationNote: last.medication_note || '',
            scene: last.scene || ''
          });
        }
      }
    } catch (err) {
      console.error('查询今日打卡失败：', err);
    }
  },

  // ========== 加载花粉环境信息 ==========
  async loadPollenInfo() {
    const city = app.globalData.city || '北京';
    try {
      const res = await wx.cloud.callFunction({
        name: 'getPollen',
        data: { city: city }
      });

      if (res.result.success && res.result.today) {
        this.setData({
          pollenInfo: {
            city: city,
            pollen_level: res.result.today.index_level,
            pollen_level_text: res.result.today.level_text,
            pollen_value: res.result.today.index_value
          }
        });
      }
    } catch (err) {
      console.log('花粉信息加载失败，隐藏环境参考区');
    }
  },

  // ========== 加载本月打卡统计 ==========
  async loadMonthStats() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const lastDay = new Date(year, month, 0).getDate();

    try {
      const res = await wx.cloud.callFunction({
        name: 'gethistory',
        data: { year: year, month: month }
      });

      if (res.result.success) {
        const checkins = res.result.stats.total_checkins;
        this.setData({
          monthCheckins: checkins,
          monthProgress: Math.round((checkins / lastDay) * 100)
        });
      }
    } catch (err) {
      console.log('月度统计加载失败');
    }
  },

  // ========== 选择严重程度 ==========
  selectSeverity(e) {
    const severity = parseInt(e.currentTarget.dataset.severity);

    this.setData({
      selectedSeverity: severity,
      showBody: true
    });
  },

  // ========== 切换诱因标签 ==========
  toggleTrigger(e) {
    const trigger = e.currentTarget.dataset.trigger;
    let triggers = [...this.data.triggers];

    const index = triggers.indexOf(trigger);
    if (index > -1) {
      triggers.splice(index, 1);
    } else {
      triggers.push(trigger);
    }

    const map = {};
    triggers.forEach(t => { map[t] = true; });

    this.setData({ triggers: triggers, triggerMap: map });
  },

  // ========== 切换标签 ==========
  toggleTag(e) {
    const tag = e.currentTarget.dataset.tag;
    let tags = [...this.data.selectedTags];

    const index = tags.indexOf(tag);
    if (index > -1) {
      tags.splice(index, 1);
    } else {
      tags.push(tag);
    }

    // 同步 update selectedTagsMap
    const map = {};
    tags.forEach(t => { map[t] = true; });

    this.setData({ selectedTags: tags, selectedTagsMap: map });
  },

  // ========== 选择活动场景 ==========
  selectScene(e) {
    const value = e.currentTarget.dataset.value;
    this.setData({ scene: this.data.scene === value ? '' : value });
  },

  // ========== 备注输入 ==========
  onNoteInput(e) {
    this.setData({ note: e.detail.value });
  },

  // ========== 切换用药标记 ==========
  toggleMedication() {
    // 关闭时同时清空用药备注
    if (this.data.medicated) {
      this.setData({ medicated: false, medicationNote: '' });
    } else {
      this.setData({ medicated: true });
    }
  },

  // ========== 用药备注输入 ==========
  onMedNoteInput(e) {
    this.setData({ medicationNote: e.detail.value });
  },

  // ========== 提交记录 ==========
  async submitCheckin() {
    const { selectedSeverity, selectedTags, submitting } = this.data;

    // 防止重复提交
    if (submitting) return;

    // 校验：severity 必填
    if (selectedSeverity < 0 || selectedSeverity > 3) {
      wx.showToast({ title: '请先选择今天的状态', icon: 'none' });
      return;
    }

    this.setData({ submitting: true });

    try {
      const res = await wx.cloud.callFunction({
        name: 'checkin',
        data: {
          action: 'submit',
          severity: selectedSeverity,
          tags: selectedTags,
          triggers: this.data.triggers,
          note: this.data.note,
          medicated: this.data.medicated,
          medication_note: this.data.medicationNote,
          scene: this.data.scene,
          is_backfill: false
        }
      });

      if (res.result.success) {
        // 存储洞察信息
        const insight = res.result.insight ? res.result.insight.text : '';

        // 跳转到记录完成反馈页
        const severityText = this.data.severityTexts[selectedSeverity];
        const symptomText = selectedTags.length > 0 ? selectedTags.join('、') : '无';

        const pollenLevel = this.data.pollenInfo ? this.data.pollenInfo.pollen_level_text : '';
        const pollenCity = this.data.pollenInfo ? this.data.pollenInfo.city : '';
        const note = this.data.note || '';
        const monthCheckins = res.result.stats ? res.result.stats.month_checkins : 0;
        const monthDays = res.result.stats ? res.result.stats.month_days : 31;
        const streak = res.result.streak || 1;
        const advice = res.result.advice || '';

        wx.navigateTo({
          url: `/pages/checkinResult/checkinResult?severity=${severityText}&symptoms=${symptomText}&pollenLevel=${pollenLevel}&city=${encodeURIComponent(pollenCity)}&note=${encodeURIComponent(note)}&insight=${encodeURIComponent(insight)}&advice=${encodeURIComponent(advice)}&streak=${streak}&medicated=${this.data.medicated}&scene=${encodeURIComponent(this.data.scene)}&monthCheckins=${monthCheckins}&monthDays=${monthDays}`
        });
      } else {
        wx.showToast({ title: '提交失败，请重试', icon: 'none' });
      }
    } catch (err) {
      console.error('打卡提交失败：', err);
      const msg = err && err.message ? err.message : '网络异常，请重试';
      wx.showToast({ title: msg.length > 20 ? '网络异常，请重试' : msg, icon: 'none' });
    } finally {
      this.setData({ submitting: false });
    }
  },

  // ========== 进入编辑模式（更新今日记录） ==========
  startEdit() {
    this.setData({
      editing: true,
      showBody: true
    });
  },

  // ========== 取消编辑 ==========
  cancelEdit() {
    this.setData({
      editing: false,
      showBody: false
    });
  },

  // ========== 跳转历史页 ==========
  goHistory() {
    wx.navigateTo({
      url: '/pages/history/history'
    });
  }
});
