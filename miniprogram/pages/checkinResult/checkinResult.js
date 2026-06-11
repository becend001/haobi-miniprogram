const app = getApp();
const subscribeUtil = require('../../utils/subscribe');

Page({
  data: {
    severity: '',
    symptoms: '',
    pollenLevel: '',
    city: '',
    note: '',
    insight: '',
    advice: '',
    streak: 0,
    medicated: false,
    scene: '',
    sceneLabel: '',
    sceneIcon: '',
    monthCheckins: 0,
    monthProgress: 0,
    showSubscribe: false
  },

  onLoad(options) {
    const city = decodeURIComponent(options.city || '') || app.globalData.city || '北京';
    const monthCheckins = parseInt(options.monthCheckins) || 0;
    const monthDays = parseInt(options.monthDays) || 31;
    const streak = parseInt(options.streak) || 1;
    const scene = decodeURIComponent(options.scene || '');
    const sceneMap = {
      home: { label: '居家室内', icon: '🏠' },
      office: { label: '办公室内', icon: '🏢' },
      public: { label: '公共场所', icon: '🛍️' },
      commute: { label: '通勤出行', icon: '🚌' },
      outdoor: { label: '户外活动', icon: '🌳' }
    };

    this.setData({
      severity: decodeURIComponent(options.severity || ''),
      symptoms: decodeURIComponent(options.symptoms || ''),
      pollenLevel: decodeURIComponent(options.pollenLevel || ''),
      city: city,
      note: decodeURIComponent(options.note || ''),
      insight: decodeURIComponent(options.insight || ''),
      advice: decodeURIComponent(options.advice || ''),
      streak: streak,
      medicated: options.medicated === 'true',
      scene: scene,
      sceneIcon: sceneMap[scene] ? sceneMap[scene].icon : '',
      sceneLabel: sceneMap[scene] ? sceneMap[scene].label : '',
      monthCheckins: monthCheckins,
      monthProgress: Math.round((monthCheckins / monthDays) * 100)
    });

    // 异步检查推送状态，未开启则展示引导卡片
    this.checkShowSubscribe();
  },

  async checkShowSubscribe() {
    const enabled = await subscribeUtil.isPushEnabled();
    if (!enabled) {
      // 检查24小时内是否已请求过
      const lastRequest = wx.getStorageSync('subscribe_last_request');
      if (!lastRequest || Date.now() - lastRequest >= 86400000) {
        this.setData({ showSubscribe: true });
      }
    }
  },

  // 用户点击订阅按钮 — 必须在 bindtap 同步回调中调用 wx.requestSubscribeMessage
  onSubscribeTap() {
    const TEMPLATE_ID = subscribeUtil.TEMPLATE_ID;
    const that = this;

    wx.requestSubscribeMessage({
      tmplIds: [TEMPLATE_ID],
      success: (res) => {
        const status = res[TEMPLATE_ID] || 'reject';
        if (status === 'accept') {
          wx.setStorageSync('subscribe_last_request', Date.now());
          that.setData({ showSubscribe: false });
          // 同步更新云端推送状态
          wx.cloud.callFunction({
            name: 'getuserprofile',
            data: { action: 'update', push_enabled: true, push_time: '21:00' }
          }).catch(err => console.warn('云端推送状态更新失败', err));
          wx.showToast({ title: '已开启提醒', icon: 'success' });
        } else {
          wx.showToast({ title: '可在「我的」中随时开启', icon: 'none', duration: 2000 });
        }
      },
      fail: (err) => {
        console.error('[订阅授权失败]', err.errCode, err.errMsg);
        wx.showToast({ title: '可在「我的」中随时开启', icon: 'none', duration: 2000 });
      }
    });
  },

  // 关闭订阅引导
  onCloseSubscribe() {
    this.setData({ showSubscribe: false });
  },

  goBack() {
    wx.navigateBack();
  }
});
