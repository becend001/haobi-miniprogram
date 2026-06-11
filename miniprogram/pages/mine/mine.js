const app = getApp();
const db = wx.cloud.database();
const subscribeUtil = require('../../utils/subscribe');

Page({
  data: {
    profile: null,
    stats: null,
    loading: true,
    allergyTypes: [
      { value: 'spring', label: '春季型', desc: '主要高发：3月-5月', icon: '🌸' },
      { value: 'autumn', label: '秋季型', desc: '主要高发：8月-10月', icon: '🍂' },
      { value: 'all_year', label: '全年型', desc: '常年发作，换季加重', icon: '📅' },
      { value: 'unknown', label: '不确定', desc: '我还不太清楚自己的规律', icon: '❓' }
    ],
    showAllergyPicker: false,
    pushTimeOptions: ['20:00', '20:30', '21:00', '21:30', '22:00'],
    showPushTimePicker: false,
    showAuthDialog: false
  },

  onLoad() {
    this.loadProfile();
  },

  onShow() {
    this.loadProfile();
  },

  async loadProfile() {
    this.setData({ loading: true });
    try {
      const res = await wx.cloud.callFunction({
        name: 'getuserprofile',
        data: { action: 'get' }
      });

      console.log("云函数返回：", res.result);

      if (res.result && res.result.success && res.result.profile) {
        const profile = res.result.profile;
        // 字段已统一为 snake_case，直接使用
        const safeProfile = {
          city: profile.city || '北京',
          city_code: profile.city_code || 'beijing',
          allergy_type: profile.allergy_type || 'unknown',
          push_enabled: profile.push_enabled !== undefined ? profile.push_enabled : false,
          push_time: profile.push_time || '21:00',
          total_checkins: profile.total_checkins || 0,
          use_days: profile.use_days || 1
        };

        this.setData({
          profile: safeProfile,
          stats: res.result.stats || null,
          loading: false
        });

        // 同步到全局
        app.globalData.city = safeProfile.city;
        app.globalData.cityCode = safeProfile.city_code;
      } else {
        // 兜底默认数据
        this.setData({
          profile: {
            city: '北京', city_code: 'beijing',
            allergy_type: 'unknown', push_enabled: false, push_time: '21:00',
            total_checkins: 0, use_days: 1
          },
          stats: null, loading: false
        });
      }
    } catch (err) {
      console.error('加载用户信息失败：', err);
      // 异常兜底，强制关闭loading
        this.setData({
          profile: {
            city: '北京', city_code: 'beijing',
            allergy_type: 'unknown', push_enabled: false, push_time: '21:00',
            total_checkins: 0, use_days: 1
          },
          stats: null, loading: false
        });
    }
  },

  // 跳转城市选择
  goCityPicker() {
    wx.navigateTo({ url: '/pages/citypicker/citypicker' });
  },

  // 显示过敏类型选择
  showAllergyPicker() {
    this.setData({ showAllergyPicker: true });
  },

  hideAllergyPicker() {
    this.setData({ showAllergyPicker: false });
  },

  // 选择过敏类型
  async selectAllergyType(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({ showAllergyPicker: false });

    try {
      await wx.cloud.callFunction({
        name: 'getuserprofile',
        data: {
          action: 'update',
          allergy_type: type
        }
      });
      this.loadProfile();
      wx.showToast({ title: '已更新', icon: 'success' });
    } catch (err) {
      console.error('更新失败：', err);
      wx.showToast({ title: '更新失败', icon: 'none' });
    }
  },

  // 点击打卡提醒区域 → 开启/关闭推送
  onPushToggleTap() {
    const enabled = this.data.profile.push_enabled;

    // 已开启 → 直接关闭
    if (enabled) {
      wx.showModal({
        title: '关闭提醒',
        content: '关闭后将不再收到每日记录提醒。',
        success: (res) => {
          if (res.confirm) this._updatePushEnabled(false);
        }
      });
      return;
    }

    // 未开启 → 展示授权引导弹窗
    this.setData({ showAuthDialog: true });
  },

  // 关闭授权引导弹窗
  closeAuthDialog() {
    this.setData({ showAuthDialog: false });
  },

  // 点击「去授权」按钮 → bindtap 同步调用 wx.requestSubscribeMessage
  // ⚠️ 必须先调 API 再关弹窗，否则微信会判定为非用户手势
  onAuthBtnTap() {
    const that = this;

    wx.requestSubscribeMessage({
      tmplIds: [subscribeUtil.TEMPLATE_ID],
      success: (res) => {
        that.setData({ showAuthDialog: false });
        const status = res[subscribeUtil.TEMPLATE_ID] || 'reject';
        if (status === 'accept') {
          that._updatePushEnabled(true);
          wx.showToast({ title: '已开启提醒', icon: 'success' });
        } else {
          wx.showToast({ title: '授权未同意，可稍后重试', icon: 'none', duration: 2000 });
        }
      },
      fail: (err) => {
        that.setData({ showAuthDialog: false });
        console.error('[订阅授权失败]', err.errCode, err.errMsg);
        if (err.errMsg && err.errMsg.includes('cancel')) {
          wx.showToast({ title: '授权已取消', icon: 'none' });
        } else if (err.errCode === 20002) {
          wx.showModal({ title: '无法开启提醒', content: '你关闭了微信的订阅消息通知，请前往「微信设置 → 消息通知」打开后重试。', showCancel: false });
        } else {
          wx.showToast({ title: '授权失败: ' + (err.errMsg || '未知错误'), icon: 'none', duration: 3000 });
        }
      }
    });
  },

  // 更新云端推送状态
  _updatePushEnabled(enabled) {
    wx.cloud.callFunction({
      name: 'getuserprofile',
      data: { action: 'update', push_enabled: enabled }
    }).then(() => {
      const profile = this.data.profile;
      if (profile) {
        profile.push_enabled = enabled;
        this.setData({ profile });
      }
    }).catch((err) => {
      console.error('设置失败：', err);
      wx.showToast({ title: '设置失败', icon: 'none' });
      if (!enabled) this._rollbackPushSwitch();
    });
  },

  // 回弹开关到关闭状态
  _rollbackPushSwitch() {
    const profile = this.data.profile;
    if (profile) {
      profile.push_enabled = false;
      this.setData({ profile });
    }
  },

  // 选择推送时间
  showPushTimePicker() {
    this.setData({ showPushTimePicker: true });
  },

  hidePushTimePicker() {
    this.setData({ showPushTimePicker: false });
  },

  async selectPushTime(e) {
    const time = e.currentTarget.dataset.time;
    this.setData({ showPushTimePicker: false });

    try {
      await wx.cloud.callFunction({
        name: 'getuserprofile',
        data: { action: 'update', push_time: time }
      });
      const profile = this.data.profile;
      if (profile) {
        profile.push_time = time;
        this.setData({ profile });
      }
      wx.showToast({ title: '提醒时间已更新', icon: 'success' });
    } catch (err) {
      console.error('更新时间失败：', err);
      wx.showToast({ title: '更新失败', icon: 'none' });
    }
  },

  // 跳转就诊报告
  goReport() {
    wx.navigateTo({ url: '/pages/report/report' });
  },

  // 免责声明
  goDisclaimer() {
    wx.showModal({
      title: '免责声明',
      content: '好鼻必小程序提供的花粉数据来源于中国天气网及北京同仁医院，仅供参考。花粉浓度受多种环境因素影响，可能与实际感知有差异。本小程序不构成任何形式的医疗建议，如有疑虑请咨询专业医生。',
      showCancel: false,
      confirmText: '我知道了'
    });
  },

  // 意见反馈
  goFeedback() {
    wx.showModal({
      title: '意见反馈',
      content: '感谢你的使用！如有任何建议或问题，欢迎通过以下方式联系我们：\n\n邮箱：xiangbow@126.com',
      showCancel: false,
      confirmText: '好的'
    });
  },

  // 关于
  goAbout() {
    wx.showModal({
      title: '关于好鼻必',
      content: '好鼻必 v1.0.0\n一款专为花粉过敏人群打造的症状管理与预防工具。\n\n核心功能：\n• 每日花粉指数查询\n• 症状记录\n• 个性化防护建议\n• 历史趋势分析',
      showCancel: false,
      confirmText: '知道了'
    });
  },

  // 获取过敏类型文字
  getAllergyLabel(type) {
    const map = { spring: '春季型', autumn: '秋季型', all_year: '全年型', unknown: '不确定' };
    return map[type] || '不确定';
  }
});