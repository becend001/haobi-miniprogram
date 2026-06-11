# 好鼻必 MVP PRD — P0 补丁文档

> **补充日期：** 2026年05月27日
> **基于版本：** PRD v1.0 MVP
> **补充人：** 产品侧
> **优先级：** P0 — 阻塞开发，必须在开发启动前确认

---

## 补丁一：花粉等级体系统一（解决 5 级 vs 6 级矛盾）

### 1.1 问题描述

PRD 存在两套等级体系且未统一：

| 来源 | 等级数 | 定义 |
|------|--------|------|
| 第四章 UI 设计（4.1.2） | 5 级 | 极低(0-50) / 低(51-100) / 中等(101-300) / 高(301-500) / 极高(>500) |
| 第六章 API 数据源（6.2） | 6 级 | 未检测(0) / 很低(1-70) / 低(71-150) / 中(151-290) / 高(291-520) / 很高(≥521) |
| 6.7 节映射表 | 建议 | "MVP 阶段直接采用 API 的 6 级体系" |

### 1.2 决策

**采用 API 原生 6 级体系，废弃 PRD 原有 5 级定义。**

理由：
1. **数据零损耗**：API 直接返回 levelCode 1-6，前端无需做任何转换计算
2. **语义更精确**："未检测到花粉"和"很低"是两种完全不同的用户感知，合并会丢失信息
3. **与权威数据源一致**：中国天气网 & 北京同仁医院的官方定义，增强用户信任
4. **未来扩展友好**：如果 API 更新等级阈值，直接同步无需改映射逻辑

### 1.3 统一后的等级定义（全 PRD 唯一标准）

| levelCode | 等级名称 | 数值范围 (粒/千平方毫米) | 主色 | 色条色值 | 用户感知 |
|-----------|---------|------------------------|------|----------|---------|
| 1 | 未检测到花粉 | 0 | 灰色 | `#999999` | "今天没有检测数据" |
| 2 | 很低 | 1 – 70 | 绿色 | `#81CB31` | "放心出门" |
| 3 | 低 | 71 – 150 | 浅绿 | `#A1FF3D` | "基本没事" |
| 4 | 中 | 151 – 290 | 黄色 | `#F5EE32` | "敏感人群注意" |
| 5 | 高 | 291 – 520 | 橙色 | `#FFAF13` | "需要防护" |
| 6 | 很高 | ≥ 521 | 红色 | `#FF2319` | "尽量别出门" |

### 1.4 受影响页面清单及修改

#### 1.4.1 首页 — 花粉查询页（4.1）

**原设计问题：** 色条标注为"极低 / 低 / 中 / 高 / 极高"5 档，与 API 6 级不匹配。色条缺少浓度数值范围说明，用户无法直观了解各等级含义。

**修改方案：**

```
色条改为 6 档（去掉"极低"，拆为"未检测"和"很低"），增加浓度图例：

  夏秋    花粉数量(粒/千平方毫米)    ← 季节 + 单位说明
  
  ■  ■  ■  ■  ■  ■                ← 6 档柱状色条，3rpx 间隙
  未检测 很低 低  中  高  很高        ← 当前等级标签加粗变色
  
  ─────────────────────────────
  ▬未检测=0  ▬很低1~20  ▬低21~60   ← 浓度图例（3×2网格，上图下文居中）
  ▬中61~170  ▬高171~390▬很高≥391
```

**色条交互增强：**
- 色条 segment 间 3rpx 白色间隙，各段独立圆角（6rpx），柱状图效果
- 当前等级对应 segment：白色外发光环（4rpx）+ 投影（0 2rpx 12rpx rgba(0,0,0,0.15)）
- 当前等级对应标签：font-weight 700 + 动态颜色（同等级色）
- 图例采用纵向居中布局（上图下文），消除文字长短不一导致的偏斜

**花粉等级大字显示规则：**

| levelCode | 主视觉区大字 | 副标题 |
|-----------|-------------|--------|
| 1 | "暂无数据" | "今日花粉数据尚未更新" |
| 2 | "很低" | "不易引发过敏反应" |
| 3 | "低" | "一般无需特殊防护" |
| 4 | "中" | "敏感人群建议佩戴口罩" |
| 5 | "高" | "外出务必做好防护" |
| 6 | "很高" | "建议减少外出" |

#### 1.4.2 出行建议文案（附录 B 补齐 6 级）

**等级 1 — 未检测到花粉：**
- "今日暂无花粉检测数据，可参考昨日趋势。"
- "监测站未发布数据，不代表没有花粉，敏感体质仍建议留意。"

**等级 2 — 很低：**
- "花粉浓度很低，放心享受户外时光。"
- "今天的空气对你的鼻子很友好。"

**等级 3 — 低：**
- "花粉浓度较低，一般无需特殊防护。"
- "适合户外活动，敏感体质可备一个口罩。"

**等级 4 — 中：**
- "花粉浓度中等，敏感人群外出建议佩戴口罩。"
- "出门前考虑戴个口罩，尤其是去公园或绿地。"

**等级 5 — 高：**
- "花粉浓度较高，外出务必佩戴 N95 口罩。"
- "回家后建议换衣服、洗脸、清洗鼻腔。"
- "上午 10 点前花粉浓度较低，可考虑错峰出行。"

**等级 6 — 很高：**
- "花粉浓度极高，建议减少外出，持续规范用药。"
- "今天适合待在室内，如需外出请全程佩戴 N95。"
- "关闭门窗，使用空气净化器，回家后立即淋浴。"

#### 1.4.3 推送文案修改（第五章）

| 推送类型 | 原文案 | 修改后 |
|---------|--------|--------|
| 花粉预警 | "今天花粉{level}！" | "⚠️ 今天花粉{level}！（等级 5-6 触发，level = 高/很高）" |
| 每日提醒 | "花粉指数{level}" | "花粉指数：{level_text}（levelCode 2-6 均有展示）" |

#### 1.4.4 打卡页环境参考区

**原设计：** `📍 当前花粉：高`

**修改为：** `📍 当前花粉：{level_text}`（直接展示 API 返回的等级文字，如"很高"）

#### 1.4.5 历史日历 — 花粉相关性统计

**原设计：** 展示"花粉等级 1-5"的不适率

**修改为：** 展示 levelCode 2-6 的不适率（levelCode 1 = 未检测，不适率无意义，不参与统计）

```
花粉等级与不适相关性：
  很低(2)：12%
  低(3)：25%
  中(4)：58%
  高(5)：78%
  很高(6)：92%
```

#### 1.4.6 就诊报告 — 花粉关联散点图

同上，X 轴改为 levelCode 2-6，去掉 levelCode 1。

#### 1.4.7 小洞察文案修改（2.5.7 / 4.2.6）

| 优先级 | 原条件 | 修改后条件 | 文案修改 |
|--------|--------|-----------|---------|
| 1 | pollen_level≥5 且 severity≥2 | **levelCode≥5** 且 severity≥2 | "花粉{level_text}时记录了中度以上症状" |
| 2 | pollen_level≥5 天数中不适率>60% | **levelCode≥5** 天数中不适率>60% | "花粉{level_text}时" |
| 5 | 当前 pollen_level≥5 且 severity=0 | 当前 **levelCode≥5** 且 severity=0 | "花粉{level_text}但今天状态不错" |

### 1.5 数据库字段说明（补充）

`pollen_data.index_level` 字段存储的就是 API 的 levelCode（1-6），前端直接使用，**不需要任何转换层**。

`checkin_records.auto_context.pollen_level` 同样存储 levelCode（1-6），洞察计算直接比较数值即可。

### 1.6 验收标准补充

- [ ] 色条显示 6 档，颜色与上表完全一致
- [ ] levelCode=1 时主视觉区显示"暂无数据"而非具体数值
- [ ] 所有页面的花粉等级展示统一使用 API 返回的 level_text
- [ ] 出行建议文案覆盖全部 6 个等级
- [ ] 花粉相关性统计中不包含 levelCode=1 的数据

---

## 补丁二：致敏花粉种类数据方案

### 2.1 问题描述

首页 UI 设计了"主要致敏花粉：蒿草 / 菊科"展示区和点击弹窗（花粉图片+花期+分布区域），但：
- weatherdt.com 的花粉 API **不返回花粉种类数据**
- 需要独立的数据源和更新机制

### 2.2 数据方案：本地配置表 + 季节规则

**核心思路：** 致敏花粉种类与**季节 + 地域**强相关，变化频率极低（年级别），适合用**静态配置表**管理，不需要实时 API。

#### 2.2.1 致敏花粉配置表 `pollen_species_config`

```json
{
  "_id": "string",
  "season": "spring",                    // "spring" | "autumn"
  "region": "华北",                       // 对应城市分组（华北/东北/华东/华中/华南/西南/西北）
  "species": [                           // 该区域该季节的主要致敏花粉列表
    {
      "name": "杨树",                     // 花粉名称
      "name_en": "poplar",               // 英文名（用于图片文件名匹配）
      "peak_period": "3月-4月",           // 花粉高峰期
      "distribution": "华北、东北、华东",  // 分布区域
      "description": "杨树花粉是春季最常见的致敏原之一，花粉量大、飘散距离远。",  // 简介
      "protection": "外出佩戴口罩，避免在杨树林附近长时间停留。",  // 防护建议
      "image_url": "/assets/species/poplar.png"  // 花粉示意图
    },
    {
      "name": "柳树",
      "name_en": "willow",
      "peak_period": "3月-4月",
      "distribution": "全国大部分地区",
      "description": "柳树花粉与杨树花粉期重叠，常合并致敏。",
      "protection": "同杨树花粉防护措施。",
      "image_url": "/assets/species/willow.png"
    }
  ],
  "updated_at": "timestamp"
}
```

#### 2.2.2 索引设计

- `(season, region)` — 联合唯一索引（核心查询：某季节某区域的致敏花粉）

#### 2.2.3 MVP 版本配置数据（硬编码 / 静态 JSON）

**春季型（3月-5月）：**

| 区域 | 主要致敏花粉 |
|------|-------------|
| 华北 | 杨树、柳树、榆树、柏树 |
| 东北 | 杨树、柳树、桦树 |
| 华东 | 梧桐、杨树、柳树、悬铃木 |
| 华中 | 梧桐、杨树、油菜花 |
| 华南 | 木棉、芒果、苦楝 |
| 西南 | 松树、柏树、油菜花 |
| 西北 | 杨树、柳树、榆树 |

**秋季型（8月-10月）：**

| 区域 | 主要致敏花粉 |
|------|-------------|
| 华北 | 蒿草、葎草、菊科 |
| 东北 | 蒿草、葎草、藜科 |
| 华东 | 蒿草、葎草、豚草 |
| 华中 | 蒿草、葎草、豚草 |
| 华南 | 蒿草、禾本科 |
| 西南 | 蒿草、葎草 |
| 西北 | 蒿草、藜科、菊科 |

**全年型：** 展示该区域春 + 秋两季的花粉种类合并列表。

#### 2.2.4 查询逻辑

```
用户请求首页 → 后端根据以下参数查询 pollen_species_config：

1. 用户 city → 映射到 region（城市分组已在 2.6 节定义）
2. 当前日期 → 判断 season（春季：3-5月，秋季：8-10月，其余月份按最近季节）
3. 用户 allergy_type → 如果是 "all_year"，合并春+秋两季数据

返回：该 region + season 下的 species 数组
```

**特殊月份处理：**

| 月份 | 季节判定 | 说明 |
|------|---------|------|
| 1-2月 | 秋季（上一年） | 展示上一年秋季花粉残留信息 |
| 3-5月 | 春季 | 正常春季花粉 |
| 6-7月 | 春季（尾声） | 展示春季花粉收尾信息 |
| 8-10月 | 秋季 | 正常秋季花粉 |
| 11-12月 | 秋季（尾声） | 展示秋季花粉收尾信息 |

### 2.3 致敏花粉弹窗设计

#### 2.3.1 触发方式

首页"主要致敏花粉"区域的标签可点击，点击后弹出底部弹窗（Bottom Sheet）。

#### 2.3.2 弹窗布局

```
┌──────────────────────────────────────┐
│  ────── (拖拽条) ──────              │
│                                       │
│  🌿 蒿草                              │  ← 花粉名称
│                                       │
│  ┌──────────────────────────────────┐│
│  │                                   ││
│  │       [ 花粉显微示意图 ]           ││  ← 花粉图片（本地资源）
│  │                                   ││
│  └──────────────────────────────────┘│
│                                       │
│  📅 花粉高峰：8月-9月                  │
│  📍 分布区域：华北、东北、西北          │
│                                       │
│  ──────────────────────────────────  │
│                                       │
│  💡 简介                              │
│  蒿草是我国北方地区秋季最主要的        │
│  致敏花粉，花粉产量大、致敏性强，      │
│  高峰期可引发严重过敏症状。            │
│                                       │
│  ──────────────────────────────────  │
│                                       │
│  🛡️ 防护建议                          │
│  · 花粉高峰期减少户外活动              │
│  · 外出佩戴 N95 口罩                   │
│  · 回家后及时清洗鼻腔、更换衣物        │
│  · 关闭门窗，使用空气净化器            │
│                                       │
│  ──────────────────────────────────  │
│                                       │
│  ⚠️ 以上信息仅供参考，不构成医疗建议   │
│                                       │
│    ┌──────────────────────────────┐   │
│    │           知道了              │   │
│    └──────────────────────────────┘   │
│                                       │
└──────────────────────────────────────┘
```

#### 2.3.3 弹窗规格

| 项目 | 规格 |
|------|------|
| 弹出方式 | 从底部滑入，支持下拉关闭 |
| 高度 | 内容自适应，最大不超过屏幕 80% |
| 图片尺寸 | 120×120px，居中展示 |
| 内容来源 | `pollen_species_config` 表 |
| 图片资源 | 小程序本地资源包（`/assets/species/`） |
| 图片格式 | PNG，透明背景，圆形裁切 |

#### 2.3.4 花粉图片素材方案

| 方案 | 说明 | MVP 推荐 |
|------|------|---------|
| 方案 A：真实显微照片 | 从公开科学图库获取 | ❌ 版权风险 |
| 方案 B：扁平化插画 | 自行设计简笔画风格的花粉/植物图标 | ✅ 推荐 |
| 方案 C：植物照片 | 使用花粉来源植物的照片（如蒿草照片） | ⚠️ 备选 |

**MVP 建议用方案 B**：设计 7-8 个扁平化植物图标（杨树、柳树、蒿草、葎草、梧桐、菊科、松树、桦树），覆盖春秋季主要致敏花粉，总素材量约 200KB。

### 2.4 API 接口补充

#### GET /api/pollen/species

获取指定城市当前季节的主要致敏花粉列表。

**请求参数：**

| 参数 | 类型 | 必填 | 说明 | 示例 |
|------|------|------|------|------|
| city | string | 是 | 城市中文名 | `北京` |

**成功响应 (200)：**

```json
{
  "season": "秋季",
  "city": "北京",
  "region": "华北",
  "species": [
    {
      "name": "蒿草",
      "peak_period": "8月-9月",
      "distribution": "华北、东北、西北",
      "description": "蒿草是我国北方地区秋季最主要的致敏花粉...",
      "protection": "花粉高峰期减少户外活动，外出佩戴N95口罩...",
      "image_url": "/assets/species/artemisia.png"
    },
    {
      "name": "葎草",
      "peak_period": "8月-9月",
      "distribution": "全国大部分地区",
      "description": "葎草（拉拉秧）花粉致敏性较强...",
      "protection": "避免接触葎草植株...",
      "image_url": "/assets/species/humulus.png"
    },
    {
      "name": "菊科",
      "peak_period": "9月-10月",
      "distribution": "全国",
      "description": "菊科花粉种类繁多...",
      "protection": "秋季赏花时佩戴口罩...",
      "image_url": "/assets/species/compositae.png"
    }
  ]
}
```

**错误响应：**

| 状态码 | 说明 |
|--------|------|
| 400 | 缺少 city 参数 |
| 401 | 未登录 |
| 404 | 该城市无致敏花粉配置数据 |

### 2.5 首页加载流程修改

**原流程：**
```
首页加载 → 查询花粉数据 → 渲染
```

**修改后流程：**
```
首页加载 → 并行请求：
  ├─ GET /api/pollen?city=北京        → 花粉指数数据
  └─ GET /api/pollen/species?city=北京 → 致敏花粉种类
→ 两个请求均返回后渲染首页
```

**容错处理：**
- 如果 `/api/pollen/species` 返回 404 或超时，首页"致敏花粉"区域**隐藏不展示**，不影响其他功能
- 如果返回空数组（species=[]），展示"暂无致敏花粉信息"

### 2.6 验收标准补充

- [ ] 首页正确展示当前城市 + 当前季节的主要致敏花粉标签
- [ ] 点击花粉标签弹出弹窗，展示花粉图片、花期、分布、简介、防护建议
- [ ] 弹窗关闭后回到首页，状态无异常
- [ ] 全年型用户展示春 + 秋合并花粉列表
- [ ] 切换城市后致敏花粉数据正确刷新
- [ ] 致敏花粉接口超时时，首页该区域隐藏，不阻塞其他内容加载
- [ ] 所有花粉简介和防护建议不含"治疗""治愈"等医疗承诺词汇

---

## 补丁三：数据埋点方案

### 3.1 问题描述

MVP 核心假设（H1-H3）需要数据验证，但 PRD 没有定义任何埋点方案。没有埋点 = 上线后无法回答"用户到底怎么用的" = MVP 假设验证无从谈起。

### 3.2 埋点工具选型

| 方案 | 优势 | 劣势 | MVP 推荐 |
|------|------|------|---------|
| 微信小程序自带分析 | 免费、零代码基础数据 | 事件数量有限、自定义维度少 | ✅ 基础数据 |
| 自建埋点（Serverless） | 完全可控、数据归属清晰 | 开发成本中等 | ✅ 核心事件 |
| 第三方（GrowingIO/神策） | 功能强大、可视化好 | 费用、数据安全 | ❌ MVP 阶段不建议 |

**MVP 方案：微信自带分析 + 自建轻量埋点**

- **微信自带分析**：自动采集 PV、UV、停留时长、分享、错误等基础数据
- **自建埋点**：核心业务事件（打卡、花粉查询、城市切换等）通过后端 API 写入独立的 `events` 表

### 3.3 埋点数据表设计 `events`

```json
{
  "_id": "string",
  "event_name": "string",          // 事件名称
  "user_id": "string",             // 用户 openid（可为空，匿名事件）
  "session_id": "string",          // 会话 ID（同一次打开小程序为一个 session）
  "timestamp": "timestamp",        // 事件发生时间
  "page": "string",                // 当前页面路径
  "properties": {                  // 事件属性（KV 结构，不同事件属性不同）
    "key1": "value1",
    "key2": 123
  },
  "client_info": {                 // 客户端信息（仅在 session 首事件附带）
    "os": "iOS 17.0",
    "model": "iPhone 15",
    "screen": "390x844",
    "network": "wifi",
    "app_version": "1.0.0"
  },
  "created_at": "timestamp"
}
```

**索引：**
- `(event_name, created_at)` — 联合索引（按事件类型+时间查询）
- `(user_id, created_at)` — 联合索引（用户行为路径分析）
- `created_at` — 单字段索引（TTL 过期 + 时间范围查询）

**TTL 策略：**
- 原始事件数据保留 **90 天**
- 聚合统计数据永久保留（由定时任务每日聚合写入 `stats_daily` 表）

### 3.4 核心事件定义

#### 3.4.1 页面事件

| 事件名 | 触发时机 | 属性 | 用途 |
|--------|---------|------|------|
| `page_view` | 每个页面曝光时 | `page`, `from_page`, `city` | 页面流量分布 |
| `tab_switch` | 切换底部 Tab 时 | `from_tab`, `to_tab` | Tab 使用偏好 |

#### 3.4.2 花粉查询事件

| 事件名 | 触发时机 | 属性 | 用途 |
|--------|---------|------|------|
| `pollen_view` | 首页花粉数据加载完成 | `city`, `level_code`, `level_text`, `confidence`, `load_time_ms` | 花粉查询量 & 性能 |
| `city_switch` | 用户切换城市 | `from_city`, `to_city`, `trigger`（手动/定位） | 城市切换频率 & 动因 |
| `city_search` | 用户在城市选择器搜索 | `keyword`, `result_count` | 热门搜索词 |
| `species_click` | 点击致敏花粉标签 | `species_name`, `city` | 致敏花粉信息需求 |

#### 3.4.3 打卡事件（核心）

| 事件名 | 触发时机 | 属性 | 用途 |
|--------|---------|------|------|
| `checkin_start` | 进入打卡页 | `is_first_today`（今日首次/更新）, `current_pollen_level` | 打卡页打开率 |
| `checkin_severity` | 选择严重程度 | `severity`（0-3）, `time_on_page_ms` | 用户决策速度 |
| `checkin_bodypart` | 选择/取消身体部位 | `part`（nose/eyes/throat/ears）, `action`（select/deselect） | 部位选择偏好 |
| `checkin_tag` | 选择/取消标签 | `tag`, `action`（select/deselect） | 标签使用偏好 |
| `checkin_submit` | 点击"完成打卡" | `severity`, `symptoms`, `tags`, `is_backfill`, `pollen_level`, `time_to_complete_ms` | **打卡率、完成速度** |
| `checkin_update` | 更新今日已有记录 | `old_severity`, `new_severity`, `time_since_first` | 记录修改行为 |
| `insight_view` | 查看小洞察 | `insight_priority`, `insight_text` | 洞察内容效果 |

#### 3.4.4 历史与报告事件

| 事件名 | 触发时机 | 属性 | 用途 |
|--------|---------|------|------|
| `history_view` | 进入历史日历页 | `month`, `total_checkins` | 历史页访问量 |
| `history_date_click` | 点击日历某天 | `date`, `has_record` | 用户查看模式 |
| `history_month_switch` | 切换月份 | `from_month`, `to_month` | 月份浏览深度 |
| `report_generate` | 生成就诊报告 | `period_days`, `total_checkins`, `start_date`, `end_date` | 报告生成率 |
| `report_export` | 导出报告 | `export_type`（image/text/share） | 导出方式偏好 |

#### 3.4.5 设置与推送事件

| 事件名 | 触发时机 | 属性 | 用途 |
|--------|---------|------|------|
| `setting_city` | 在"我的"修改城市 | `old_city`, `new_city` | 设置修改率 |
| `setting_allergy_type` | 设置过敏类型 | `type`（spring/autumn/all_year/unknown） | 用户画像 |
| `setting_push_toggle` | 开关推送 | `enabled`（true/false） | 推送开启率 |
| `setting_push_time` | 修改推送时间 | `time` | 推送时间偏好 |
| `push_receive` | 收到推送 | `push_type`（checkin_remind/pollen_alert/countdown） | 推送到达量 |
| `push_click` | 点击推送进入小程序 | `push_type`, `city`, `pollen_level` | **推送转化率** |

#### 3.4.6 异常事件

| 事件名 | 触发时机 | 属性 | 用途 |
|--------|---------|------|------|
| `error_network` | 网络请求失败 | `api_path`, `error_code`, `retry_count` | 网络异常监控 |
| `error_api` | API 返回非 200 | `api_path`, `status_code`, `error_msg` | 接口异常监控 |
| `error_pollen_empty` | 花粉数据为空 | `city`, `date` | 数据缺失监控 |

### 3.5 埋点实现方式

#### 3.5.1 客户端 SDK

```javascript
// utils/tracker.js — 轻量埋点 SDK（约 50 行代码）

class Tracker {
  constructor() {
    this.sessionId = this._generateSessionId();
    this.eventQueue = [];
    this.flushTimer = null;
  }

  // 记录事件
  track(eventName, properties = {}) {
    const event = {
      event_name: eventName,
      user_id: getApp().globalData.openid || '',
      session_id: this.sessionId,
      timestamp: new Date().toISOString(),
      page: getCurrentPages().pop()?.route || '',
      properties
    };

    this.eventQueue.push(event);

    // 每 10 条或每 30 秒批量上报
    if (this.eventQueue.length >= 10) {
      this.flush();
    } else if (!this.flushTimer) {
      this.flushTimer = setTimeout(() => this.flush(), 30000);
    }
  }

  // 批量上报
  flush() {
    if (this.eventQueue.length === 0) return;

    const events = [...this.eventQueue];
    this.eventQueue = [];

    wx.request({
      url: `${BASE_URL}/api/track`,
      method: 'POST',
      data: { events },
      // 用 wx.request 而非业务请求，避免被鉴权中间件拦截
      // 或走独立的 /api/track 路由，不需要 session_key
    });

    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
  }

  // 生成会话 ID
  _generateSessionId() {
    return `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export default new Tracker();
```

#### 3.5.2 后端批量接收接口

**POST /api/track**

批量接收埋点事件（不需要鉴权，降低开销）。

**请求体：**

```json
{
  "events": [
    {
      "event_name": "checkin_submit",
      "user_id": "openid_xxx",
      "session_id": "1716800000_abc123",
      "timestamp": "2026-08-27T08:32:00Z",
      "page": "pages/checkin/index",
      "properties": {
        "severity": 2,
        "symptoms": {"nose": true, "eyes": true},
        "pollen_level": 5,
        "time_to_complete_ms": 3200
      }
    }
  ]
}
```

**处理逻辑：**
1. 校验 events 数组长度（≤50 条）
2. 批量写入 `events` 表
3. 返回 `{"success": true, "count": N}`

### 3.6 数据聚合方案

原始事件量大（假设 1000 DAU × 20 事件/天 = 20,000 条/天），需要每日聚合。

#### stats_daily 聚合表

```json
{
  "_id": "string",
  "date": "2026-08-27",
  "metrics": {
    "dau": 1200,                          // 当日活跃用户数
    "new_users": 45,                      // 新增用户数
    "pollen_views": 980,                  // 花粉查询次数
    "checkin_starts": 600,                // 打卡页打开次数
    "checkin_submits": 520,               // 打卡提交次数
    "checkin_rate": 0.867,                // 打卡转化率 = submits / starts
    "checkin_rate_of_dau": 0.433,         // DAU 打卡率 = submits / dau
    "history_views": 180,                 // 历史页访问次数
    "report_generates": 35,               // 报告生成次数
    "report_exports": 12,                 // 报告导出次数
    "push_clicks": 89,                    // 推送点击次数
    "avg_session_duration_sec": 45,       // 平均会话时长
    "avg_checkin_time_ms": 3500,          // 平均打卡完成时间
    "city_distribution": {                // 城市分布
      "北京": 320,
      "上海": 180,
      "广州": 95
    },
    "severity_distribution": {            // 严重程度分布
      "0": 280,
      "1": 120,
      "2": 90,
      "3": 30
    },
    "top_species_clicks": [               // 热门花粉种类点击
      {"name": "蒿草", "count": 210},
      {"name": "菊科", "count": 95}
    ],
    "error_count": 15                     // 异常事件总数
  },
  "updated_at": "timestamp"
}
```

**索引：**
- `date` — 唯一索引

**聚合任务：** 每日凌晨 01:00 执行（在花粉数据拉取任务之后），扫描前一天的原始事件，聚合写入 `stats_daily`。

### 3.7 MVP 核心假设验证看板

基于埋点数据，MVP 上线后需要回答以下问题：

#### H1: 用户愿意每天打开查花粉

| 验证指标 | 数据来源 | 计算方式 | 达标线 |
|---------|---------|---------|--------|
| 花粉季期间次日留存率 | `events` 表 | Day N 活跃用户中 Day N+1 也活跃的比例 | ≥40% |
| DAU 趋势 | `stats_daily` 表 | 每日 dau 折线图 | 持续增长 |
| 花粉查询频率 | `stats_daily` 表 | pollen_views / dau | ≥1.2 次/人/天 |

#### H2: 用户愿意花 3 秒做症状打卡

| 验证指标 | 数据来源 | 计算方式 | 达标线 |
|---------|---------|---------|--------|
| 打卡率 | `stats_daily` 表 | checkin_submits / dau | ≥30% |
| 打卡完成速度 | `events` 表 | checkin_submit 的 time_to_complete_ms 中位数 | ≤5000ms |
| 打卡后查看洞察率 | `events` 表 | insight_view / checkin_submit | ≥50% |

#### H3: 用户在花粉季结束后仍保留小程序

| 验证指标 | 数据来源 | 计算方式 | 达标线 |
|---------|---------|---------|--------|
| 季节结束 30 日留存率 | `events` 表 | 花粉季最后一天活跃用户中 30 天后仍活跃的比例 | ≥15% |
| 非花粉季 DAU | `stats_daily` 表 | 花粉季结束后的日活 | 有基线数据即可 |

### 3.8 数据隐私与合规

| 项目 | 处理方式 |
|------|---------|
| 用户标识 | 仅存储 openid，不存储微信昵称/头像（MVP 阶段） |
| 事件数据保留 | 原始事件 90 天自动清理，聚合数据永久保留 |
| 数据访问 | 仅产品/数据分析人员可查询，需权限申请 |
| 用户删除权 | 提供按 openid 删除所有事件数据的能力 |
| 第三方共享 | 不向任何第三方共享埋点数据 |

### 3.9 验收标准补充

- [ ] 所有 3.4 节定义的事件均正确触发并上报
- [ ] 事件属性完整，无遗漏必填字段
- [ ] 批量上报机制正常工作（10 条或 30 秒触发）
- [ ] `/api/track` 接口无需鉴权，批量写入性能正常
- [ ] 每日聚合任务正确执行，`stats_daily` 数据与原始事件一致
- [ ] 事件数据 90 天后自动清理
- [ ] 打卡全流程（checkin_start → checkin_severity → checkin_bodypart → checkin_submit）的漏斗数据可查

---

## 附录：修改影响总览

| PRD 章节 | 修改内容 | 影响范围 |
|---------|---------|---------|
| 4.1.2 花粉等级定义 | 5 级 → 6 级 | 首页 UI |
| 4.1.3 交互说明 | 色条 6 档 | 首页 UI |
| 附录 B 出行建议文案 | 补齐 6 级文案 | 首页文案 |
| 5.1 推送模板 | 文案适配 6 级 | 推送 |
| 4.2 打卡页 | 环境参考区适配 6 级 | 打卡页 UI |
| 4.3 历史日历 | 花粉相关性统计适配 6 级 | 历史页 UI |
| 4.4 就诊报告 | 散点图 X 轴适配 6 级 | 报告页 UI |
| 2.5.7 / 4.2.6 小洞察 | 条件适配 6 级 | 打卡反馈 |
| 2.5 — 新增 API | `/api/pollen/species` | 后端新增 |
| 2.4 — 新增表 | `pollen_species_config` | 数据库新增 |
| 4.1 — 新增弹窗 | 致敏花粉详情弹窗 | 首页 UI |
| 2.5 — 新增 API | `/api/track` | 后端新增 |
| 2.4 — 新增表 | `events`, `stats_daily` | 数据库新增 |
| 全局 | 客户端埋点 SDK | 前端新增 |
| 4.1-4.5 全部页面 | Emoji 图标 → SVG 图标（21个） | 全端 UI |
| 8 章 UI规范 | CSS 变量体系建立、SVG 图标系统、Hover 交互反馈、页面过渡动画 | 全端 UI |
| 项目结构 | 清理 38 个无用文件（~1.3MB） | 包体积优化 |

---

## 补丁四：UI 图标系统重构与交互增强

**实施日期：** 2026年06月01日

### 4.1 图标系统重构

将全站界面 Emoji 替换为 **SVG 矢量图标**（共 21 个），存放于 `miniprogram/images/icons/`。

**设计理由：**
- Emoji 在不同系统（iOS/Android）渲染差异大，品牌统一性差
- SVG 可精确控制颜色/大小，与 CSS 变量体系对齐
- 21 个 SVG 总计约 8KB，轻量高效

**例外：** 4 个严重程度 Emoji（😊😐😣🤕）保留，它们是情绪表达的核心元素且用户认知成熟。

### 4.2 CSS 设计令牌（Design Tokens）

在 `app.wxss` 中建立 `:root` 级别 CSS 自定义属性体系：

- **品牌色**：`--color-primary` / `--color-primary-light` / `--color-primary-dark`
- **语义色**：`--color-mild` / `--color-moderate` / `--color-severe` / `--color-success` / `--color-warning`
- **文字层级**：`--color-text-primary` ~ `--color-text-disabled`
- **背景/边框**：`--color-bg-page` / `--color-bg-card` / `--color-bg-hover` / `--color-border`
- **圆角**：`--radius-lg` / `--radius-md` / `--radius-sm` / `--radius-xs`
- **阴影**：`--shadow-card` / `--shadow-button`

### 4.3 交互反馈增强

新增两个全局统一反馈类：

| 类名 | 效果 | 适用场景 |
|------|------|---------|
| `.hover-opacity` | Active 时 70% 透明度 | 按钮、卡片、导航项 |
| `.hover-scale` | Active 时 97% 缩放 | 图标、标签、身体部位图 |

全量应用于 7 个页面的 20+ 可交互元素。

### 4.4 页面过渡动画

新增全局 `@keyframes pageFadeIn` 动画（250ms ease-out，opacity + translateY(10→0)），所有页面打开时自带柔和淡入效果。

### 4.5 文件清理

删除 38 个无用文件（旧模板页面、重复目录、未使用图标/截图），总计减少 **~1.3MB** 包体大小。

### 4.6 验收标准补充

- [x] 所有页面图标均使用 SVG，无 Emoji（严重程度已全部替换为 SVG）
- [ ] SVG 图标在不同系统上显示一致，无毛边、拉伸
- [ ] `.hover-opacity` / `.hover-scale` 反馈在可交互元素上正常触发
- [ ] 页面打开时有 `pageFadeIn` 淡入效果
- [ ] CSS 变量在全局 `app.wxss` 中正确定义且页面可引用
- [ ] 清理后项目编译通过，无引用缺失错误

---

## 补丁五：数据记录增强与视觉统一（2026年06月02日）

### 5.1 问题背景

上线前体验走查发现以下问题：
1. **标签不足**：用户症状"流鼻涕"是高发诉求，却在标签列表中缺失
2. **记录灵活性差**：只有结构化选项（严重程度、身体部位、标签），缺少自由文本补充能力
3. **正常天无记录价值**：选"正常"后直接提交，无法记录任何上下文（如"预防性用药""睡眠好"）
4. **报告数据利用率低**：标签数据和每日趋势数据已采集但未呈现在报告中
5. **数据统计口径不一致**：累计打卡（users 表）、使用天数（硬编码 1）、本月已打卡（实时查询）三套逻辑各自独立
6. **视觉语言不统一**：严重程度使用 Emoji（😊😐😣🤕），与其余页面的 SVG 线性图标风格冲突

### 5.2 变更内容

#### 5.2.1 打卡记录增强

| 变更项 | 描述 | 涉及文件 |
|--------|------|---------|
| 新增标签 | `tagList` 增加「流鼻涕」，排在「鼻塞」后「睡眠差」前，共 9 个标签 | `checkin.js` |
| 新增备注 | 标签区下方增加 `<textarea>` 自由备注，200 字上限，placeholder"用药情况、触发原因、饮食等..." | `checkin.wxml` / `checkin.js` / `checkin.wxss` |
| 正常状态可选记录 | 选「正常」后展示"今天状态不错" + 备注输入框 + 「记录正常」按钮，用户可自由填写备注补充上下文 | `checkin.wxml` |
| 数据模型 | `checkin_records` 新增 `note` 字段（string，可选），云函数 `checkin/submit` 同步存储 | `cloudfunctions/checkin/index.js` |

#### 5.2.2 报告维度扩展

| 变更项 | 描述 | 涉及文件 |
|--------|------|---------|
| 伴随症状排行（三） | 新增柱状图展示标签（打喷嚏/流鼻涕/鼻塞等）出现频次，紫色条 `#8B5CF6` | `report.wxml` / `report.wxss` / `getreport/index.js` |
| 每日趋势（五） | 按日期网格展示每日症状等级（4 色背景） + 花粉等级对照 | `report.wxml` / `report.wxss` |
| 花粉关联修正 | 原 `width: {{discomfort_rate * 100}}%` 溢出 bug 修正为 `{{discomfort_rate}}%`；等级文案从数字改为中文 | `report.wxml` |
| 报告导出 | `exportText` 补充伴随症状和花粉关联两段导出内容 | `report.js` |

**报告从 3 维 → 5 维：** 症状总览 → 部位统计 → 伴随症状 → 花粉关联 → 每日趋势

#### 5.2.3 数据统计统一

| 变更项 | 描述 | 涉及文件 |
|--------|------|---------|
| 累计打卡 | `getuserprofile/get` 改为实时查询 `checkin_records` 记录数，不再依赖 `users.total_checkins` 字段（可能存在不同步） | `cloudfunctions/getuserprofile/index.js` |
| 使用天数 | 改为计算"首条打卡记录日期 → 今天"的天数差，兜底用账号创建日，不再硬编码为 1 | `cloudfunctions/getuserprofile/index.js`、`mine.js` |
| 数据源统一 | 三个统计指标全部基于 `checkin_records` 集合实时查询，保证一致性 | - |

#### 5.2.4 视觉统一：Emoji → SVG 线性图标

| 变更项 | 描述 |
|--------|------|
| 正常 😊 → | `face-happy.svg`：圆形脸 + 点眼 + 微笑弧线 |
| 轻微 😐 → | `face-neutral.svg`：圆形脸 + 点眼 + 水平直线嘴 |
| 中度 😣 → | `face-sad.svg`：圆形脸 + 点眼 + 下弯弧线嘴 |
| 严重 🤕 → | `face-pain.svg`：圆形脸 + X叉眼 + 下弯弧线嘴 |

全部 `stroke="#64748B"` 描边风格，与现有眼鼻喉耳 SVG 图标视觉语言一致。

**选中态统一为品牌青绿色**（`#2DB5A5` / `#E6F7F5`），不再按 severity 分别使用绿/黄/橙/红四色。标签区选中态（`tag-active`）已用品牌色，无需改动。

### 5.3 影响的页面/流程

| 页面 | 影响说明 |
|------|---------|
| 症状打卡页 | Emoji → SVG 图标；新增备注输入；正常状态增加记录能力；新增「流鼻涕」标签 |
| 打卡结果页 | 展示备注内容 |
| 报告页 | 新增伴随症状排行 + 每日趋势两个 section，原有编号移位 |
| 我的页面 | 累计打卡 / 使用天数改为实时计算 |
| 云函数 | `checkin` 存储 note；`getreport` 新增 tag 统计；`getuserprofile` 实时统计 |

### 5.4 部署注意事项

需重新部署以下云函数：
- `cloudfunctions/checkin/index.js`
- `cloudfunctions/getreport/index.js`
- `cloudfunctions/getuserprofile/index.js`

新增 4 个 SVG 图标文件：
- `miniprogram/images/icons/face-happy.svg`
- `miniprogram/images/icons/face-neutral.svg`
- `miniprogram/images/icons/face-sad.svg`
- `miniprogram/images/icons/face-pain.svg`

---

## 补丁六：首页花粉趋势优先显示当天（2026年06月02日）

### 6.1 问题背景

首页花粉趋势水平滚动卡片顺序为：过去3天 → 今天 → 明天。用户进入页面后需向右滑动才能看到今天的卡片，体验不够直观。

### 6.2 变更内容

| 变更项 | 描述 | 涉及文件 |
|--------|------|---------|
| 自动滚动到今天 | `scroll-view` 新增 `scroll-into-view="trend-today"` + `scroll-with-animation`，页面加载时自动带动画滚动到今天居中 | `index.wxml` |
| 今天视觉高亮 | 今天卡片 `.trend-today`：品牌青绿边框 `#2DB5A5` + 浅青底色 `#E6F7F5` + 微阴影，与其他灰色卡片区分 | `index.wxss` |
| 卡片标识 | 每张卡新增 `dayId` 字段，今天固定为 `trend-today`，配合 `scroll-into-view` 定位 | `index.js` |

### 6.3 交互说明

- 页面加载时趋势条自动滑动，**今天卡片居中显示**
- 今天卡片以青绿色高亮边框突出
- 向左滑动查看历史，向右滑动查看明天预测
- 滚动顺序保持时间线：过去3天 → **今天（高亮）** → 明天
