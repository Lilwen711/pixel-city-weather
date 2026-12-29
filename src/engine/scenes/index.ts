import { createBankPainter, createPainter, type SceneId, type ScenePreset } from "./types"

export interface SceneMeta {
  id: SceneId
  nameZh: string
  nameEn: string
  taglineZh: string
  taglineEn: string
}

export const SCENE_META: Record<SceneId, SceneMeta> = {
  beijing: {
    id: "beijing",
    nameZh: "北京",
    nameEn: "Beijing",
    taglineZh: "故宫西北角楼 · 曲尺游廊 · 筒子河",
    taglineEn: "Forbidden City Corner Tower · Colonnade · Tongzi Moat",
  },
  shanghai: {
    id: "shanghai",
    nameZh: "上海",
    nameEn: "Shanghai",
    taglineZh: "外滩亲水平台 · 陆家嘴天际线 · 黄浦江",
    taglineEn: "The Bund · Lujiazui Skyline · Huangpu River",
  },
  shenzhen: {
    id: "shenzhen",
    nameZh: "深圳",
    nameEn: "Shenzhen",
    taglineZh: "深圳湾人才公园 · 华润春笋 · 后海湾",
    taglineEn: "Talent Park · Spring Bamboo · Houhai Bay",
  },
  guangzhou: {
    id: "guangzhou",
    nameZh: "广州",
    nameEn: "Guangzhou",
    taglineZh: "珠江北岸 · 广州塔小蛮腰 · 猎德大桥",
    taglineEn: "Pearl River · Canton Tower · Liede Bridge",
  },
  hongkong: {
    id: "hongkong",
    nameZh: "香港",
    nameEn: "Hong Kong",
    taglineZh: "尖沙咀星光大道 · 维多利亚港 · 中银与IFC",
    taglineEn: "Avenue of Stars · Victoria Harbour · BOC & IFC",
  },
  chengdu: {
    id: "chengdu",
    nameZh: "成都",
    nameEn: "Chengdu",
    taglineZh: "锦江合江亭 · 安顺廊桥 · 339熊猫塔",
    taglineEn: "Jinjiang River · Anshun Bridge · 339 Tower",
  },
  hangzhou: {
    id: "hangzhou",
    nameZh: "杭州",
    nameEn: "Hangzhou",
    taglineZh: "西湖苏堤 · 雷峰夕照 · 三潭印月",
    taglineEn: "West Lake · Leifeng Pagoda · Three Pools",
  },
  chongqing: {
    id: "chongqing",
    nameZh: "重庆",
    nameEn: "Chongqing",
    taglineZh: "朝天门来福士 · 空中水晶连廊 · 两江交汇",
    taglineEn: "Raffles City · Crystal Skybridge · Two Rivers",
  },
  wuhan: {
    id: "wuhan",
    nameZh: "武汉",
    nameEn: "Wuhan",
    taglineZh: "汉阳江滩 · 黄鹤楼 · 武汉长江大桥",
    taglineEn: "Yangtze River · Yellow Crane Tower · First Bridge",
  },
  suzhou: {
    id: "suzhou",
    nameZh: "苏州",
    nameEn: "Suzhou",
    taglineZh: "金鸡湖畔 · 东方之门 · 姑苏粉墙黛瓦",
    taglineEn: "Jinji Lake · Gate of the Orient · Gusu Garden",
  },
  xian: {
    id: "xian",
    nameZh: "西安",
    nameEn: "Xi'an",
    taglineZh: "永宁门南门 · 明古城墙箭楼 · 护城河吊桥",
    taglineEn: "Yongningmen Gate · Ming City Wall · Moat Bridge",
  },
  nanjing: {
    id: "nanjing",
    nameZh: "南京",
    nameEn: "Nanjing",
    taglineZh: "江心洲畔 · 南京眼步行桥 · 青奥双子塔",
    taglineEn: "Jiangxinzhou · Nanjing Eye · Youth Olympic Twins",
  },
  changsha: {
    id: "changsha",
    nameZh: "长沙",
    nameEn: "Changsha",
    taglineZh: "岳麓望湘江 · 橘子洲大桥 · 国金双子塔",
    taglineEn: "Xiangjiang · Orange Isle Bridge · IFS Towers",
  },
  zhengzhou: {
    id: "zhengzhou",
    nameZh: "郑州",
    nameEn: "Zhengzhou",
    taglineZh: "郑东如意湖 · 千玺广场大玉米 · 会展中心",
    taglineEn: "Ruyi Lake · Millennium Plaza · Convention Centre",
  },
  tianjin: {
    id: "tianjin",
    nameZh: "天津",
    nameEn: "Tianjin",
    taglineZh: "海河三岔河口 · 天津之眼 · 永乐桥",
    taglineEn: "Haihe River · Tianjin Eye · Yongle Bridge",
  },
  hefei: {
    id: "hefei",
    nameZh: "合肥",
    nameEn: "Hefei",
    taglineZh: "政务天鹅湖 · 合肥大剧院 · 广电中心",
    taglineEn: "Swan Lake · Hefei Grand Theatre · TV Centre",
  },
  qingdao: {
    id: "qingdao",
    nameZh: "青岛",
    nameEn: "Qingdao",
    taglineZh: "栈桥回澜阁 · 红瓦绿树 · 帆船之都",
    taglineEn: "Zhanqiao Pier · Huilan Pavilion · Qingdao Bay",
  },
  dongguan: {
    id: "dongguan",
    nameZh: "东莞",
    nameEn: "Dongguan",
    taglineZh: "民盈国贸中心 · 黄旗山灯笼 · 岭南水韵",
    taglineEn: "Minying Trade Centre · Huangqi Lantern",
  },
  ningbo: {
    id: "ningbo",
    nameZh: "宁波",
    nameEn: "Ningbo",
    taglineZh: "三江口 · 老外滩天主堂 · 外滩大桥",
    taglineEn: "Sanjiangkou · Old Bund Church · Bund Bridge",
  },
  foshan: {
    id: "foshan",
    nameZh: "佛山",
    nameEn: "Foshan",
    taglineZh: "东平河新城 · 魔方坊塔 · 世纪莲体育中心",
    taglineEn: "Dongping River · Fangta Cubes · Century Lotus",
  },
  tokyo: {
    id: "tokyo",
    nameZh: "东京",
    nameEn: "Tokyo",
    taglineZh: "台场海滨公园 · 彩虹大桥 · 东京塔",
    taglineEn: "Odaiba · Rainbow Bridge · Tokyo Tower",
  },
  kyoto: {
    id: "kyoto",
    nameZh: "京都",
    nameEn: "Kyoto",
    taglineZh: "东山八坂通 · 蜿蜒石板斜街与八坂五重塔",
    taglineEn: "Yasaka-dori Winding Alley · Machiya & Pagoda",
  },
  newyork: {
    id: "newyork",
    nameZh: "纽约",
    nameEn: "New York",
    taglineZh: "布鲁克林大桥公园 · 下城天际线与东河大桥",
    taglineEn: "Brooklyn Bridge Park · Lower Manhattan & Bridge",
  },
  paris: {
    id: "paris",
    nameZh: "巴黎",
    nameEn: "Paris",
    taglineZh: "塞纳河畔 · 埃菲尔铁塔 · 奥斯曼街区",
    taglineEn: "River Seine · Eiffel Tower · Haussmann Quays",
  },
  sydney: {
    id: "sydney",
    nameZh: "悉尼",
    nameEn: "Sydney",
    taglineZh: "麦考瑞夫人岬 · 悉尼歌剧院 · 海港大桥",
    taglineEn: "Sydney Harbour · Opera House · Harbour Bridge",
  },
  reykjavik: {
    id: "reykjavik",
    nameZh: "雷克雅未克",
    nameEn: "Reykjavik",
    taglineZh: "法赫萨湾 · 哈尔格林姆斯教堂 · 埃斯亚雪山与极光",
    taglineEn: "Faxaflói Bay · Hallgrímskirkja · Mt. Esja & Aurora",
  },
  highland: {
    id: "highland",
    nameZh: "苏格兰高地",
    nameEn: "Glen Orrin",
    taglineZh: "高地雪山 · 湖畔木屋 · 静谧芦苇",
    taglineEn: "Scottish Highlands · Loch Cottage · Reeds",
  },
}

const SCENE_LOADERS: Record<SceneId, () => Promise<ScenePreset>> = {
  beijing: () => import("./beijing").then((m) => m.beijingScene),
  shanghai: () => import("./shanghai").then((m) => m.shanghaiScene),
  shenzhen: () => import("./shenzhen").then((m) => m.shenzhenScene),
  guangzhou: () => import("./guangzhou").then((m) => m.guangzhouScene),
  hongkong: () => import("./hongkong").then((m) => m.hongkongScene),
  chengdu: () => import("./chengdu").then((m) => m.chengduScene),
  hangzhou: () => import("./hangzhou").then((m) => m.hangzhouScene),
  chongqing: () => import("./chongqing").then((m) => m.chongqingScene),
  wuhan: () => import("./wuhan").then((m) => m.wuhanScene),
  suzhou: () => import("./suzhou").then((m) => m.suzhouScene),
  xian: () => import("./xian").then((m) => m.xianScene),
  nanjing: () => import("./nanjing").then((m) => m.nanjingScene),
  changsha: () => import("./changsha").then((m) => m.changshaScene),
  zhengzhou: () => import("./zhengzhou").then((m) => m.zhengzhouScene),
  tianjin: () => import("./tianjin").then((m) => m.tianjinScene),
  hefei: () => import("./hefei").then((m) => m.hefeiScene),
  qingdao: () => import("./qingdao").then((m) => m.qingdaoScene),
  dongguan: () => import("./dongguan").then((m) => m.dongguanScene),
  ningbo: () => import("./ningbo").then((m) => m.ningboScene),
  foshan: () => import("./foshan").then((m) => m.foshanScene),
  tokyo: () => import("./tokyo").then((m) => m.tokyoScene),
  kyoto: () => import("./kyoto").then((m) => m.kyotoScene),
  newyork: () => import("./newyork").then((m) => m.newyorkScene),
  paris: () => import("./paris").then((m) => m.parisScene),
  sydney: () => import("./sydney").then((m) => m.sydneyScene),
  reykjavik: () => import("./reykjavik").then((m) => m.reykjavikScene),
  highland: () => import("./highland").then((m) => m.highlandScene),
}

const loadedScenes = new Map<SceneId, ScenePreset>()
const inflightScenes = new Map<SceneId, Promise<ScenePreset>>()

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    loadedScenes.clear()
    inflightScenes.clear()
  })
}

/** Lightweight placeholder preset rendered for the ~5ms while a dynamic city chunk is being fetched. */
export const FALLBACK_SCENE_PRESET: ScenePreset = {
  id: "highland",
  nameZh: "",
  nameEn: "",
  taglineZh: "",
  taglineEn: "",
  shoreY: 68,
  hasWater: true,
  buildLand() {
    const p = createPainter()
    p.fillWater(68)
    return {
      mat: p.mat,
      base: p.base,
      turn: p.turn,
    }
  },
  buildBank() {
    return createBankPainter().bank
  },
}

export function getSceneMeta(id: SceneId): SceneMeta {
  return SCENE_META[id] ?? SCENE_META.highland
}

export function getLoadedScenePreset(id: SceneId): ScenePreset | undefined {
  return loadedScenes.get(id)
}

export function loadScenePreset(id: SceneId): Promise<ScenePreset> {
  const cached = loadedScenes.get(id)
  if (cached) return Promise.resolve(cached)
  const pending = inflightScenes.get(id)
  if (pending) return pending

  const loader = SCENE_LOADERS[id] ?? SCENE_LOADERS.highland
  const req = loader()
    .then((preset) => {
      loadedScenes.set(id, preset)
      return preset
    })
    .finally(() => {
      inflightScenes.delete(id)
    })
  inflightScenes.set(id, req)
  return req
}

export type { SceneId, ScenePreset } from "./types"
