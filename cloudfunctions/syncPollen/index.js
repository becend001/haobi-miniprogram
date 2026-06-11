const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const https = require('https');

// 53 城编码（与 miniprogram/utils/cityMap.js 保持一致）
// 根据 level 文字映射到标准 levelCode（PRD 定义的 1-6 体系）
function mapLevelByText(text) {
  if (!text) return null;
  const t = text.trim();
  const map = {
    '未检测到花粉': 1, '未检测': 1,
    '很低': 2,
    '低': 3,
    '中': 4,
    '高': 5,
    '很高': 6
  };
  // 模糊匹配：只要文字包含匹配词即可
  for (const [key, val] of Object.entries(map)) {
    if (t.includes(key)) return val;
  }
  return null;
}

// 根据 elenum 数值反推 levelCode（兜底）
function mapLevelByValue(value) {
  if (value === null || value === undefined) return null;
  const num = Number(value);
  if (isNaN(num)) return null;
  if (num === 0) return 1;
  if (num <= 70) return 2;
  if (num <= 150) return 3;
  if (num <= 290) return 4;
  if (num <= 520) return 5;
  return 6;
}

const cities = [
  { name: '北京', code: 'beijing' },
  { name: '天津', code: 'tianjin' },
  { name: '石家庄', code: 'shijiazhuang' },
  { name: '太原', code: 'taiyuan' },
  { name: '呼和浩特', code: 'huhehaote' },
  { name: '包头', code: 'baotou' },
  { name: '鄂尔多斯', code: 'eerduosi' },
  { name: '乌海市', code: 'wuhai' },
  { name: '承德', code: 'chengde' },
  { name: '保定', code: 'baoding' },
  { name: '张家口', code: 'zhangjiakou' },
  { name: '赤峰', code: 'chifeng' },
  { name: '沈阳', code: 'shenyang' },
  { name: '大连', code: 'dalian' },
  { name: '长春', code: 'changchun' },
  { name: '哈尔滨', code: 'haerbin' },
  { name: '乌兰浩特', code: 'wulanhaote' },
  { name: '上海', code: 'shanghai' },
  { name: '杭州', code: 'hangzhou' },
  { name: '扬州', code: 'yangzhou' },
  { name: '无锡', code: 'wuxi' },
  { name: '福州', code: 'fuzhou' },
  { name: '合肥', code: 'hefei' },
  { name: '济南', code: 'jinan' },
  { name: '淄博', code: 'zibo' },
  { name: '烟台', code: 'yantai' },
  { name: '武汉', code: 'wuhan' },
  { name: '郑州', code: 'zhengzhou' },
  { name: '长沙', code: 'changsha' },
  { name: '南昌', code: 'nanchang' },
  { name: '广州', code: 'guangzhou' },
  { name: '深圳', code: 'shenzhen' },
  { name: '海口', code: 'haikou' },
  { name: '南宁', code: 'nanning' },
  { name: '成都', code: 'chengdu' },
  { name: '重庆', code: 'chongqing' },
  { name: '贵阳', code: 'guiyang' },
  { name: '昆明', code: 'kunming' },
  { name: '拉萨', code: 'lasa' },
  { name: '六盘水', code: 'liupanshui' },
  { name: '西安', code: 'xian' },
  { name: '兰州', code: 'lanzhou' },
  { name: '银川', code: 'yinchuan' },
  { name: '西宁', code: 'xining' },
  { name: '乌鲁木齐', code: 'wulumuqi' },
  { name: '酒泉', code: 'jiuquan' },
  { name: '延安', code: 'yanan' },
  { name: '咸阳', code: 'xianyang' },
  { name: '榆林', code: 'yulin' },
  { name: '南充', code: 'nanchong' },
  { name: '聊城', code: 'liaocheng' },
  { name: '沧州', code: 'cangzhou' },
  { name: '泊头', code: 'botou' }
];

function fetchPollenData(cityCode, startDate, endDate) {
  const url = `https://graph.weatherdt.com/ty/pollen/v2/hfindex.html?eletype=1&city=${cityCode}&start=${startDate}&end=${endDate}`;

  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: { 'Referer': 'https://www.weather.com.cn' }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const jsonStr = data.replace(/^[^(]*\(/, '').replace(/\);?\s*$/, '');
          resolve(JSON.parse(jsonStr));
        } catch (e) {
          reject(new Error('JSON 解析失败: ' + e.message));
        }
      });
    });
    req.on('error', reject);
      req.setTimeout(3000, () => {   // 单请求 3 秒超时
      req.destroy();
      reject(new Error('请求超时'));
    });
  });
}

// 同步单个城市（含 2 次重试）
async function syncOneCity(city, today, endStr, log) {
  let retries = 0;
  let success = false;

  while (retries < 3 && !success) {
    try {
      const result = await fetchPollenData(city.code, today, endStr);

      if (result.dataList && result.dataList.length > 0) {
        // 打印第一条数据结构，方便调试
        if (result.dataList[0]) {
          console.log(`[${city.name}] API sample:`, JSON.stringify(result.dataList[0]));
        }

        for (const item of result.dataList) {
          // 统一日期格式为 YYYY-MM-DD
          const rawDate = item.addTime || item.date || item.time || '';
          const normalizedDate = String(rawDate).replace(/\//g, '-');

          const existing = await db.collection('pollen_data').where({
            city_code: city.code,
            date: normalizedDate
          }).get();

          const levelText = item.levelName || item.level || item.levelText || '';
          const elenumVal = item.elenum ?? item.value ?? null;

          const recordData = {
            city: city.name,
            city_code: city.code,
            date: normalizedDate,
            index_level: mapLevelByText(levelText) ?? mapLevelByValue(elenumVal) ?? null,
            index_value: elenumVal,
            level_text: levelText,
            level_msg: item.levelMsg || item.msg || item.desc || '',
            color: item.color || '',
            season: result.seasonLevelName || '',
            source: '中国天气网',
            confidence: 'measured',
            updated_at: db.serverDate()
          };

          if (existing.data.length > 0) {
            await db.collection('pollen_data').doc(existing.data[0]._id).update({ data: recordData });
            log.updated++;
          } else {
            await db.collection('pollen_data').add({ data: recordData });
          }
        }
        log.success++;
        success = true;
      } else {
        log.no_data++;
        success = true;
      }
    } catch (err) {
      retries++;
      if (retries >= 3) {
        log.failed++;
        log.failed_cities.push({ city: city.name, code: city.code, error: err.message });
      }
      await new Promise(r => setTimeout(r, 1000 * retries));
    }
  }
}

exports.main = async (event, context) => {
  // 只拉今天 + 明天（历史数据靠每天的定时同步自然积累）
  const todayDate = new Date();
  const today = todayDate.toISOString().split('T')[0];
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const endStr = tomorrowDate.toISOString().split('T')[0];

  const log = {
    date: new Date().toISOString().split('T')[0],
    started_at: new Date(),
    total_cities: cities.length,
    success: 0,
    no_data: 0,
    failed: 0,
    updated: 0,
    skipped: 0,
    failed_cities: []
  };

  // 分批并发：每批 8 城（适配测试工具 20s 上限）
  const CONCURRENCY = 8;

  for (let i = 0; i < cities.length; i += CONCURRENCY) {
    const batch = cities.slice(i, i + CONCURRENCY);
    await Promise.all(batch.map(city => syncOneCity(city, today, endStr, log)));
  }

  log.finished_at = new Date();

  // 写日志容错：sync_log 集合可能不存在
  try {
    await db.collection('sync_log').add({ data: log });
  } catch (err) {
    console.error('sync_log 写入失败（集合可能不存在）:', err.message);
  }

  return log;
};
