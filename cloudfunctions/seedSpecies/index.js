const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

const configs = [
  {
    season: 'spring', region: '华北',
    species: [
      { name: '杨树',   peak_period: '3-4月',  distribution: '全国广泛分布',       description: '杨树花粉是春季主要过敏原之一',               protection: '外出佩戴N95口罩' },
      { name: '柳树',   peak_period: '3-5月',  distribution: '北方地区为主',         description: '柳絮携带花粉，易引发过敏',                     protection: '减少户外活动' },
      { name: '柏树',   peak_period: '3-4月',  distribution: '华北/西北',            description: '柏树花粉颗粒细小易吸入',                       protection: '戴口罩、洗鼻' },
      { name: '榆树',   peak_period: '3-5月',  distribution: '北方地区',             description: '春季高发致敏原',                               protection: '关闭门窗' },
      { name: '白蜡',   peak_period: '3-5月',  distribution: '华北/东北',            description: '行道树常见品种，花粉量大',                     protection: '外出佩戴口罩' },
      { name: '松树',   peak_period: '4-5月',  distribution: '全国山地/城市绿化',    description: '松树花粉颗粒较大，致敏性中等',                 protection: '减少林区活动' },
      { name: '法国梧桐', peak_period: '4-5月', distribution: '华东/华北城市',       description: '城市行道树主力，花粉+飞絮双重刺激',            protection: '佩戴护目镜+口罩' },
      { name: '桦树',   peak_period: '4-5月',  distribution: '东北/华北',            description: '桦树花粉是东北地区春季主要过敏原',             protection: '外出后换洗衣物' }
    ]
  },
  {
    season: 'spring', region: '东北',
    species: [
      { name: '杨树',   peak_period: '4-5月',  distribution: '东北广泛分布',         description: '春季开花晚于华北但花粉量更大',                 protection: '外出佩戴N95口罩' },
      { name: '柳树',   peak_period: '4-6月',  distribution: '东北全境',             description: '柳絮+花粉双重过敏原',                          protection: '减少户外活动' },
      { name: '榆树',   peak_period: '4-5月',  distribution: '东北广泛分布',         description: '东北春季率先开花的树种之一',                   protection: '关闭门窗' },
      { name: '桦树',   peak_period: '4-6月',  distribution: '大小兴安岭/长白山',    description: '东北地区最主要春季过敏原，花粉浓度极高',       protection: '佩戴护目镜+N95口罩' },
      { name: '松树',   peak_period: '5-6月',  distribution: '东北林区',             description: '松树花粉量大但致敏性较低',                     protection: '减少林区活动' }
    ]
  },
  {
    season: 'spring', region: '华东',
    species: [
      { name: '法国梧桐', peak_period: '4-5月', distribution: '华东城市广泛分布',    description: '城市主力行道树，花粉+飞絮刺激眼鼻',            protection: '佩戴护目镜+口罩' },
      { name: '杨树',   peak_period: '3-4月',  distribution: '华东全境',             description: '春季主要花粉来源之一',                         protection: '外出佩戴N95口罩' },
      { name: '柳树',   peak_period: '3-5月',  distribution: '华东水岸/园林',        description: '柳絮飘散期长',                                 protection: '注意防护眼鼻' },
      { name: '油菜花', peak_period: '3-4月',  distribution: '华东农村/郊野',        description: '油菜花盛开期花粉浓度高',                       protection: '远离油菜花田' },
      { name: '樟树',   peak_period: '4-5月',  distribution: '华东/华中城市',        description: '常绿树种，花小但花粉量不少',                   protection: '佩戴口罩' },
      { name: '构树',   peak_period: '4-6月',  distribution: '华东荒地/路边',        description: '野生树种，花粉过敏常见诱因',                   protection: '远离杂草荒地' }
    ]
  },
  {
    season: 'spring', region: '华中',
    species: [
      { name: '法国梧桐', peak_period: '4-5月', distribution: '华中城市',            description: '城市绿化主力树种，春季飞絮严重',               protection: '佩戴护目镜+口罩' },
      { name: '杨树',   peak_period: '3-4月',  distribution: '华北大平原南缘',       description: '早春花粉主要来源',                             protection: '外出佩戴N95口罩' },
      { name: '柳树',   peak_period: '3-5月',  distribution: '华中水乡',             description: '水边柳树花粉量大',                             protection: '远离水岸' },
      { name: '油菜花', peak_period: '3-4月',  distribution: '华中农村地区',         description: '春季踏青常见过敏诱因',                         protection: '远离油菜花田' },
      { name: '樟树',   peak_period: '4-5月',  distribution: '华中城市',             description: '常绿行道树',                                   protection: '佩戴口罩' }
    ]
  },
  {
    season: 'spring', region: '华南',
    species: [
      { name: '木棉',   peak_period: '3-4月',  distribution: '华南城市',             description: '华南特色树种，花粉颗粒大',                     protection: '避免树下停留' },
      { name: '芒果',   peak_period: '3-4月',  distribution: '华南城市绿化',         description: '常绿果树，开花期花粉量大',                     protection: '佩戴口罩' },
      { name: '荔枝/龙眼', peak_period: '3-5月', distribution: '华南果园区',         description: '果树开花期花粉浓度高',                         protection: '远离果园' },
      { name: '桉树',   peak_period: '5-7月',  distribution: '华南/西南',            description: '速生树种，花粉致敏性较强',                     protection: '佩戴口罩' }
    ]
  },
  {
    season: 'spring', region: '西南',
    species: [
      { name: '法国梧桐', peak_period: '4-5月', distribution: '西南城市',            description: '城市绿化常见树种',                             protection: '佩戴护目镜+口罩' },
      { name: '杨树',   peak_period: '3-4月',  distribution: '四川盆地',             description: '早春花粉来源',                                 protection: '外出佩戴N95口罩' },
      { name: '油菜花', peak_period: '2-4月',  distribution: '西南农村/梯田',        description: '大面积种植，春季踏青主要过敏诱因',             protection: '远离油菜花田' },
      { name: '柏树',   peak_period: '3-4月',  distribution: '西南山区',             description: '山区常见树种',                                 protection: '戴口罩、洗鼻' },
      { name: '桉树',   peak_period: '4-6月',  distribution: '云南/贵州',            description: '速生树种，花粉量大',                           protection: '佩戴口罩' }
    ]
  },
  {
    season: 'spring', region: '西北',
    species: [
      { name: '杨树',   peak_period: '3-5月',  distribution: '西北广泛分布',         description: '西北防护林主力树种，花粉量极大',               protection: '外出佩戴N95口罩' },
      { name: '柳树',   peak_period: '3-5月',  distribution: '西北绿洲/城市',        description: '绿洲城市常见树种',                             protection: '减少户外活动' },
      { name: '榆树',   peak_period: '4-5月',  distribution: '西北广泛分布',         description: '耐旱树种，早春开花',                           protection: '关闭门窗' },
      { name: '沙蒿',   peak_period: '7-9月',  distribution: '西北荒漠/半荒漠',      description: '西北地区最主要过敏原之一',                     protection: '佩戴N95口罩，减少外出' },
      { name: '柏树',   peak_period: '3-4月',  distribution: '西北城市/寺庙',        description: '城市绿化常见树种',                             protection: '戴口罩、洗鼻' }
    ]
  },
  {
    season: 'autumn', region: '华北',
    species: [
      { name: '蒿草',   peak_period: '7-9月',  distribution: '华北/西北广泛分布',    description: '秋季花粉症最主要元凶，致敏性极强',             protection: '外出佩戴N95口罩' },
      { name: '豚草',   peak_period: '8-10月', distribution: '全国分布',             description: '外来入侵物种，强致敏杂草花粉',                 protection: '减少外出，关闭门窗' },
      { name: '葎草',   peak_period: '7-9月',  distribution: '华北/华东广泛分布',    description: '路边、荒地常见杂草，秋季主要过敏原',           protection: '回家后换洗衣物、洗脸' },
      { name: '藜草',   peak_period: '8-10月', distribution: '华北/西北农田',        description: '田间地头常见杂草',                             protection: '远离农田荒地' }
    ]
  },
  {
    season: 'autumn', region: '东北',
    species: [
      { name: '蒿草',   peak_period: '7-8月',  distribution: '东北广泛分布',         description: '东北秋季最主要过敏原，7月底开始爆发',         protection: '外出佩戴N95口罩' },
      { name: '豚草',   peak_period: '8-9月',  distribution: '东北广泛分布',         description: '东北豚草花粉浓度全国最高之一',                 protection: '减少外出，规范用药' },
      { name: '葎草',   peak_period: '7-9月',  distribution: '东北广泛分布',         description: '常见杂草，花粉飘散距离远',                     protection: '回家后换洗衣物' }
    ]
  },
  {
    season: 'autumn', region: '华东',
    species: [
      { name: '豚草',   peak_period: '8-10月', distribution: '华东广泛分布',         description: '秋季主要过敏原之一',                           protection: '减少外出，关闭门窗' },
      { name: '葎草',   peak_period: '7-9月',  distribution: '华东荒地/路边',        description: '路边常见杂草',                                 protection: '回家后换洗衣物、洗脸' },
      { name: '蒿草',   peak_period: '8-10月', distribution: '华东部分地区',         description: '致敏性杂草花粉',                               protection: '外出佩戴N95口罩' },
      { name: '一枝黄花', peak_period: '9-11月', distribution: '华东/华中',          description: '外来入侵植物，秋季开花',                       protection: '远离荒地' }
    ]
  },
  {
    season: 'autumn', region: '华中',
    species: [
      { name: '豚草',   peak_period: '8-10月', distribution: '华中广泛分布',         description: '秋季主要过敏原',                               protection: '减少外出，关闭门窗' },
      { name: '葎草',   peak_period: '7-9月',  distribution: '华中荒地/路边',        description: '常见杂草过敏原',                               protection: '回家后换洗衣物' },
      { name: '蒿草',   peak_period: '8-10月', distribution: '华中广泛分布',         description: '致敏性较强的杂草花粉',                         protection: '外出佩戴N95口罩' },
      { name: '藜草',   peak_period: '8-10月', distribution: '华中农田地区',         description: '农田常见杂草',                                 protection: '远离农田' }
    ]
  },
  {
    season: 'autumn', region: '华南',
    species: [
      { name: '豚草',   peak_period: '9-11月', distribution: '华南部分地区',         description: '秋季花粉过敏原',                               protection: '减少外出' },
      { name: '桉树',   peak_period: '10-12月', distribution: '华南/西南',           description: '秋冬季节仍可持续开花',                         protection: '佩戴口罩' }
    ]
  },
  {
    season: 'autumn', region: '西南',
    species: [
      { name: '豚草',   peak_period: '8-10月', distribution: '西南广泛分布',         description: '秋季主要过敏原',                               protection: '减少外出，关闭门窗' },
      { name: '葎草',   peak_period: '7-9月',  distribution: '西南荒地/路边',        description: '常见杂草',                                     protection: '回家后换洗衣物' },
      { name: '蒿草',   peak_period: '8-10月', distribution: '西南山区/盆地',        description: '致敏性杂草花粉',                               protection: '外出佩戴N95口罩' }
    ]
  },
  {
    season: 'autumn', region: '西北',
    species: [
      { name: '蒿草',   peak_period: '7-9月',  distribution: '西北/内蒙古',          description: '西北秋季花粉症第一大元凶，非常严重',           protection: '佩戴N95口罩，规范用药' },
      { name: '豚草',   peak_period: '8-10月', distribution: '西北部分地区',         description: '强致敏杂草',                                   protection: '减少外出，关闭门窗' },
      { name: '沙蒿',   peak_period: '7-9月',  distribution: '西北荒漠/半荒漠',      description: '西北特有强致敏原，花粉浓度极高',               protection: '极端天气不出门，持续用药' },
      { name: '藜草',   peak_period: '8-10月', distribution: '西北农田/荒漠边缘',    description: '耐旱杂草',                                     protection: '远离农田' }
    ]
  }
];

exports.main = async () => {
  let added = 0, updated = 0;
  const errors = [];

  for (const cfg of configs) {
    try {
      const exist = await db.collection('pollen_species_config')
        .where({ season: cfg.season, region: cfg.region }).get();

      if (exist.data.length > 0) {
        await db.collection('pollen_species_config').doc(exist.data[0]._id).update({
          data: { species: cfg.species, updated_at: db.serverDate() }
        });
        updated++;
      } else {
        await db.collection('pollen_species_config').add({
          data: { season: cfg.season, region: cfg.region, species: cfg.species, created_at: db.serverDate(), updated_at: db.serverDate() }
        });
        added++;
      }
    } catch (err) {
      errors.push({ region: cfg.region, season: cfg.season, error: err.message });
    }
  }
  return { success: errors.length === 0, added, updated, errors };
};
