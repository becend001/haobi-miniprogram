// PRD 6.3节 城市编码映射表（53城）
const cityList = [
  { name: '北京', code: 'beijing', id: 101010100, region: '华北' },
  { name: '天津', code: 'tianjin', id: 101030100, region: '华北' },
  { name: '石家庄', code: 'shijiazhuang', id: 101090101, region: '华北' },
  { name: '太原', code: 'taiyuan', id: 101100101, region: '华北' },
  { name: '呼和浩特', code: 'huhehaote', id: 101080101, region: '华北' },
  { name: '包头', code: 'baotou', id: 101080201, region: '华北' },
  { name: '鄂尔多斯', code: 'eerduosi', id: 101080701, region: '华北' },
  { name: '乌海市', code: 'wuhai', id: 101080301, region: '华北' },
  { name: '承德', code: 'chengde', id: 101090402, region: '华北' },
  { name: '保定', code: 'baoding', id: 101090201, region: '华北' },
  { name: '张家口', code: 'zhangjiakou', id: 101090301, region: '华北' },
  { name: '赤峰', code: 'chifeng', id: 101080601, region: '华北' },
  { name: '沈阳', code: 'shenyang', id: 101070101, region: '东北' },
  { name: '大连', code: 'dalian', id: 101070201, region: '东北' },
  { name: '长春', code: 'changchun', id: 101060101, region: '东北' },
  { name: '哈尔滨', code: 'haerbin', id: 101050101, region: '东北' },
  { name: '乌兰浩特', code: 'wulanhaote', id: 101081101, region: '东北' },
  { name: '上海', code: 'shanghai', id: 101020100, region: '华东' },
  { name: '杭州', code: 'hangzhou', id: 101210101, region: '华东' },
  { name: '扬州', code: 'yangzhou', id: 101190601, region: '华东' },
  { name: '无锡', code: 'wuxi', id: 101190201, region: '华东' },
  { name: '福州', code: 'fuzhou', id: 101230101, region: '华东' },
  { name: '合肥', code: 'hefei', id: 101220101, region: '华东' },
  { name: '济南', code: 'jinan', id: 101120101, region: '华东' },
  { name: '淄博', code: 'zibo', id: 101120301, region: '华东' },
  { name: '烟台', code: 'yantai', id: 101120501, region: '华东' },
  { name: '武汉', code: 'wuhan', id: 101200101, region: '华中' },
  { name: '郑州', code: 'zhengzhou', id: 101180101, region: '华中' },
  { name: '长沙', code: 'changsha', id: 101250101, region: '华中' },
  { name: '南昌', code: 'nanchang', id: 101240101, region: '华中' },
  { name: '广州', code: 'guangzhou', id: 101280101, region: '华南' },
  { name: '深圳', code: 'shenzhen', id: 101280601, region: '华南' },
  { name: '海口', code: 'haikou', id: 101310101, region: '华南' },
  { name: '南宁', code: 'nanning', id: 101300101, region: '华南' },
  { name: '成都', code: 'chengdu', id: 101270101, region: '西南' },
  { name: '重庆', code: 'chongqing', id: 101040100, region: '西南' },
  { name: '贵阳', code: 'guiyang', id: 101260101, region: '西南' },
  { name: '昆明', code: 'kunming', id: 101290101, region: '西南' },
  { name: '拉萨', code: 'lasa', id: 101140101, region: '西南' },
  { name: '六盘水', code: 'liupanshui', id: 101260803, region: '西南' },
  { name: '西安', code: 'xian', id: 101110101, region: '西北' },
  { name: '兰州', code: 'lanzhou', id: 101160101, region: '西北' },
  { name: '银川', code: 'yinchuan', id: 101170101, region: '西北' },
  { name: '西宁', code: 'xining', id: 101150101, region: '西北' },
  { name: '乌鲁木齐', code: 'wulumuqi', id: 101130101, region: '西北' },
  { name: '酒泉', code: 'jiuquan', id: 101160801, region: '西北' },
  { name: '延安', code: 'yanan', id: 101110300, region: '西北' },
  { name: '咸阳', code: 'xianyang', id: 101110200, region: '西北' },
  { name: '榆林', code: 'yulin', id: 101110401, region: '西北' },
  { name: '南充', code: 'nanchong', id: 101270501, region: '西南' },
  { name: '聊城', code: 'liaocheng', id: 101121701, region: '华东' },
  { name: '沧州', code: 'cangzhou', id: 101090701, region: '华北' },
  { name: '泊头', code: 'botou', id: 101090711, region: '华北' }
];

// 按区域分组
const regionGroups = [
  { region: '华北', cities: [] },
  { region: '东北', cities: [] },
  { region: '华东', cities: [] },
  { region: '华中', cities: [] },
  { region: '华南', cities: [] },
  { region: '西南', cities: [] },
  { region: '西北', cities: [] }
];

cityList.forEach(city => {
  const group = regionGroups.find(g => g.region === city.region);
  if (group) {
    group.cities.push({ name: city.name, code: city.code, id: city.id });
  }
});

// 热门城市
const hotCities = [
  { name: '北京', code: 'beijing' },
  { name: '西安', code: 'xian' },
  { name: '太原', code: 'taiyuan' },
  { name: '呼和浩特', code: 'huhehaote' },
  { name: '沈阳', code: 'shenyang' },
  { name: '天津', code: 'tianjin' },
  { name: '济南', code: 'jinan' },
  { name: '成都', code: 'chengdu' }
];

module.exports = {
  cityList,
  regionGroups,
  hotCities
};
