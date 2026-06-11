const app = getApp();
const db = wx.cloud.database();

Page({
  data: {
    city: '北京',
    pollenData: null,
    species: [],
    loading: true,
    error: false,
    noData: false,
    adviceText: '',
    dateText: '',
    trendDays: [],
    actionCardTitle: '',
    // 物种详情弹窗
    showSpeciesSheet: false,
    speciesDetail: null,
    speciesIcon: ''
  },

  async onLoad() {
    const city = app.globalData.city || '北京';
    this.setData({ city });

    // 串行执行，避免并发超时
    await this.login();
    // 登录后同步 city 到页面 data，避免后续 loadPollenData 用旧城市名（城市闪烁）
    if (app.globalData.city && app.globalData.city !== this.data.city) {
      this.setData({ city: app.globalData.city });
    }
    await this.loadPollenData();
    await this.loadSpecies();
  },

  // 登录
  async login() {
    try {
      const res = await wx.cloud.callFunction({ name: 'login' });
      if (res.result.success) {
        app.globalData.openid = res.result.openid;
        if (res.result.city) {
          app.globalData.city = res.result.city;
          app.globalData.cityCode = res.result.cityCode;
          // 同步到页面 data（login 内部即时更新）
          this.setData({ city: res.result.city });
        }
      }
    } catch (err) {
      console.error('登录失败', err);
    }
  },

  // 加载花粉数据（已加固：timeout + 容错）
  async loadPollenData() {
    this.setData({ loading: true, error: false, noData: false });
    try {
      const res = await wx.cloud.callFunction({
        name: 'getPollen',
        data: { city: this.data.city },
        timeout: 8000
      });

      const result = res.result || {};

      if (result.success) {
        const today = result.today || {};
        const trendDays = this.buildTrendDays(result);
        this.setData({
          pollenData: result,
          loading: false,
          adviceText: this.getAdviceText(today.index_level),
          dateText: this.formatDate(today.date),
          trendDays,
          actionCardTitle: this.getActionCardTitle(today.index_level)
        });
      } else if (result.code === 404) {
        // 该城市暂无花粉数据（数据库未同步）
        this.setData({
          pollenData: { today: {}, tomorrow: null, forecast_7d: [] },
          loading: false,
          noData: true
        });
      } else {
        // 其他错误（500 等）
        this.setData({
          pollenData: { today: {}, tomorrow: null, forecast_7d: [] },
          loading: false,
          error: true
        });
      }
    } catch (err) {
      console.error('花粉数据加载失败（超时/网络等）', err);
      this.setData({
        pollenData: { today: {}, tomorrow: null, forecast_7d: [] },
        loading: false,
        error: true
      });
    }
  },

  // 加载致敏花粉种类（内置兜底数据 + 3s 超时）
  async loadSpecies() {
    try {
      const region = this.getRegion(this.data.city);
      const season = this.getCurrentSeason();

      console.log('loadSpecies 查询条件：', region, season);

      // 用 Promise.race 加 3 秒超时，防止卡死
      const queryPromise = db.collection('pollen_species_config')
        .where({ season, region })
        .get();

      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('db timeout')), 3000);
      });

      const res = await Promise.race([queryPromise, timeoutPromise]);

      if (res.data && res.data.length > 0) {
        this.setData({ species: res.data[0].species || [] });
      } else {
        // 集合为空，用内置兜底数据
        this.setData({ species: this.getFallbackSpecies(region, season) });
      }
    } catch (err) {
      console.error('致敏花粉加载失败（含超时）', err.message);
      // 内置兜底数据，不影响页面渲染
      const region = this.getRegion(this.data.city);
      const season = this.getCurrentSeason();
      this.setData({ species: this.getFallbackSpecies(region, season) });
    }
  },

  // 内置兜底物种数据（pollen_species_config 集合不存在时使用）
  getFallbackSpecies(region, season) {
    if (season === 'spring') {
      return [
        { name: '杨树', peak_period: '3-4月', distribution: '全国广泛分布', description: '杨树花粉是春季主要过敏原之一', protection: '外出佩戴N95口罩' },
        { name: '柳树', peak_period: '3-5月', distribution: '北方地区为主', description: '柳絮携带花粉，易引发过敏', protection: '减少户外活动' },
        { name: '柏树', peak_period: '3-4月', distribution: '华北/西北', description: '柏树花粉颗粒细小易吸入', protection: '戴口罩、洗鼻' },
        { name: '榆树', peak_period: '3-5月', distribution: '北方地区', description: '春季高发致敏原', protection: '关闭门窗' }
      ];
    } else {
      return [
        { name: '蒿草', peak_period: '7-9月', distribution: '北方/西北', description: '秋季花粉症主要元凶', protection: '外出佩戴口罩' },
        { name: '豚草', peak_period: '8-10月', distribution: '全国分布', description: '强致敏杂草花粉', protection: '减少外出' },
        { name: '葎草', peak_period: '7-9月', distribution: '全国广泛分布', description: '秋季常见过敏原', protection: '回家后换洗衣物' }
      ];
    }
  },

  // 切换城市
  onCityTap() {
    wx.navigateTo({
      url: '/pages/citypicker/citypicker'
    });
  },

  // 页面显示时检查是否换了城市
  onShow() {
    const newCity = app.globalData.city;
    if (newCity && newCity !== this.data.city) {
      this.setData({ city: newCity });
      this.loadPollenData();
      this.loadSpecies();
    }
  },

  // 点击致敏花粉标签 → 底部弹窗展示详情
  onSpeciesTap(e) {
    const species = e.currentTarget.dataset.species;

    // 根据物种名匹配图标
    const iconMap = {
      '杨树': '/images/icons/species-tree.svg',
      '柳树': '/images/icons/species-tree.svg',
      '柏树': '/images/icons/species-tree.svg',
      '榆树': '/images/icons/species-tree.svg',
      '蒿草': '/images/icons/species-grass.svg',
      '豚草': '/images/icons/species-weed.svg',
      '葎草': '/images/icons/species-weed.svg',
      '菊科': '/images/icons/species-flower.svg'
    };
    const icon = iconMap[species.name] || '/images/icons/plant.svg';

    this.setData({
      showSpeciesSheet: true,
      speciesDetail: species,
      speciesIcon: icon
    });
  },

  // 关闭物种详情弹窗
  closeSpeciesSheet() {
    this.setData({ showSpeciesSheet: false });
  },

  // 获取出行建议文案（key 0=未检测到花粉, 2=很低 ~ 6=很高）
  getAdviceText(level) {
    const adviceMap = {
      0: '当前无活跃花粉，花粉浓度低于1粒/千平方毫米，不易引发过敏反应，可放心出行。',
      1: '当前无活跃花粉，花粉浓度低于1粒/千平方毫米，不易引发过敏反应，可放心出行。',
      2: '花粉浓度很低，放心享受户外时光。',
      3: '花粉浓度较低，一般无需特殊防护。',
      4: '花粉浓度中等，敏感人群外出建议佩戴口罩。',
      5: '花粉浓度较高，外出务必佩戴N95口罩。回家后建议换衣服、洗脸、清洗鼻腔。',
      6: '花粉浓度极高，建议减少外出，持续规范用药。关闭门窗，使用空气净化器。'
    };
    return adviceMap[level] || '';
  },

  // 行动引导卡片标题（按花粉等级动态提示）
  getActionCardTitle(level) {
    if (level >= 5) return '今日花粉浓度偏高，记录一下症状吧';
    if (level >= 2) return '今天的鼻子感觉如何？记录一下';
    return '养成好的健康记录习惯，从今天开始';
  },

  // 跳转症状打卡
  goCheckin() {
    wx.switchTab({ url: '/pages/checkin/checkin' });
  },

  // 等级颜色映射
  levelColorMap: {
    0: '#999999', 1: '#999999', 2: '#81CB31', 3: '#A1FF3D', 4: '#F5EE32', 5: '#FFAF13', 6: '#FF2319'
  },

  // "2026-06-01" → "06月01日 星期一"
  formatDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr + 'T08:00:00+08:00');
    if (isNaN(d.getTime())) return dateStr;
    const weekNames = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${month}月${day}日 ${weekNames[d.getDay()]}`;
  },

  // "2026-06-01" → "06/01"
  formatShortDate(dateStr) {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    return parts.length >= 3 ? `${parts[1]}/${parts[2]}` : dateStr;
  },

  // 拼装趋势数据：过去3天 → 今天 → 明天，加载后自动滚动到今天
  buildTrendDays(result) {
    const days = [];
    const today = result.today || {};
    const weekNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

    // 过去3天
    (result.history || []).forEach(h => {
      const d = new Date(h.date + 'T08:00:00+08:00');
      days.push({
        date: h.date,
        label: weekNames[d.getDay()],
        dateStr: this.formatShortDate(h.date),
        level_text: h.level_text,
        color: this.levelColorMap[h.index_level] || '#C4A39F',
        dayId: 'trend-' + h.date
      });
    });

    // 今天（带 isToday 标记 + scroll-into-view id）
    days.push({
      date: today.date,
      label: '今天',
      dateStr: this.formatShortDate(today.date),
      level_text: today.level_text,
      color: today.color || this.levelColorMap[today.index_level] || '#C4A39F',
      isToday: true,
      dayId: 'trend-today'
    });

    // 明天
    if (result.tomorrow) {
      days.push({
        date: result.tomorrow.date,
        label: '明天',
        dateStr: this.formatShortDate(result.tomorrow.date),
        level_text: result.tomorrow.level_text,
        color: this.levelColorMap[result.tomorrow.index_level] || '#C4A39F',
        dayId: 'trend-' + result.tomorrow.date
      });
    }

    return days;
  },

  // 获取区域
  getRegion(cityName) {
    const { regionGroups } = require('../../utils/cityMap');
    for (const group of regionGroups) {
      if (group.cities.find(c => c.name === cityName)) {
        return group.region;
      }
    }
    return '华北';
  },

  // 获取当前季节
  getCurrentSeason() {
    const month = new Date().getMonth() + 1;
    if (month >= 3 && month <= 7) return 'spring';
    return 'autumn';
  },

  // 重试
  onRetry() {
    this.loadPollenData();
  },

  // 下拉刷新
  async onPullDownRefresh() {
    await this.loadPollenData();
    wx.stopPullDownRefresh();
  },

  // 手动同步花粉数据（触发 syncPollen 云函数）
  async onManualSync() {
    wx.showLoading({ title: '正在拉取最新花粉数据...', mask: true });
    try {
      const res = await wx.cloud.callFunction({
        name: 'syncPollen',
        data: {},
        timeout: 120000  // 2分钟超时，syncPollen 需遍历53城
      });
      wx.hideLoading();
      const result = res.result || {};
      wx.showToast({
        title: `同步完成：成功${result.success || 0}城`,
        icon: 'success',
        duration: 2000
      });
      // 同步后刷新当前页面数据
      this.loadPollenData();
    } catch (err) {
      wx.hideLoading();
      console.error('手动同步花粉失败：', err);
      wx.showToast({ title: '同步失败，请稍后重试', icon: 'none' });
    }
  }
});