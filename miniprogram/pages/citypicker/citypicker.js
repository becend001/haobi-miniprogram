const app = getApp();
const { cityList, regionGroups, hotCities } = require('../../utils/cityMap');

Page({
  data: {
    keyword: '',
    hotCities: [],
    regionGroups: [],
    searchResults: [],
    isSearching: false
  },

  onLoad() {
    this.setData({
      hotCities: hotCities,
      regionGroups: regionGroups
    });
  },

  // 搜索输入
  onSearchInput(e) {
    const keyword = e.detail.value.trim();
    this.setData({ keyword: keyword });

    if (!keyword) {
      this.setData({ isSearching: false, searchResults: [] });
      return;
    }

    const results = cityList.filter(city => {
      return city.name.includes(keyword) || city.code.includes(keyword.toLowerCase());
    });

    this.setData({
      isSearching: true,
      searchResults: results
    });
  },

  // 选择城市
  async selectCity(e) {
    const city = e.currentTarget.dataset.city;
    const code = e.currentTarget.dataset.code;

    // 更新全局数据
    app.globalData.city = city;
    app.globalData.cityCode = code;

    // 更新用户配置
    try {
      await wx.cloud.callFunction({
        name: 'getuserprofile',
        data: {
          action: 'update',
          city: city,
          city_code: code
        }
      });
    } catch (err) {
      console.error('更新城市失败：', err);
    }

    wx.navigateBack();
  }
});

