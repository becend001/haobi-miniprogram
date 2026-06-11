App({
  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else {
      wx.cloud.init({
        env: 'cloud1-d8gzo4vwdfbd534fa',  // 你的环境ID
        traceUser: true
      });
    }
  },
  globalData: {
    openid: '',
    userInfo: null,
    sessionKey: '',
    city: '北京',
    cityCode: 'beijing'
  }
});

