import { beijingScene } from "./beijing"
import { changshaScene } from "./changsha"
import { chengduScene } from "./chengdu"
import { chongqingScene } from "./chongqing"
import { dongguanScene } from "./dongguan"
import { foshanScene } from "./foshan"
import { guangzhouScene } from "./guangzhou"
import { hangzhouScene } from "./hangzhou"
import { hefeiScene } from "./hefei"
import { highlandScene } from "./highland"
import { hongkongScene } from "./hongkong"
import { kyotoScene } from "./kyoto"
import { nanjingScene } from "./nanjing"
import { newyorkScene } from "./newyork"
import { ningboScene } from "./ningbo"
import { parisScene } from "./paris"
import { qingdaoScene } from "./qingdao"
import { reykjavikScene } from "./reykjavik"
import { shanghaiScene } from "./shanghai"
import { shenzhenScene } from "./shenzhen"
import { suzhouScene } from "./suzhou"
import { sydneyScene } from "./sydney"
import { tianjinScene } from "./tianjin"
import { tokyoScene } from "./tokyo"
import type { SceneId, ScenePreset } from "./types"
import { wuhanScene } from "./wuhan"
import { xianScene } from "./xian"
import { zhengzhouScene } from "./zhengzhou"

export const SCENE_PRESETS: Record<SceneId, ScenePreset> = {
  // 4 Super Tier-1 + Hong Kong + 15 New Tier-1 Chinese Metropolises (20 cities total)
  beijing: beijingScene,
  shanghai: shanghaiScene,
  shenzhen: shenzhenScene,
  guangzhou: guangzhouScene,
  hongkong: hongkongScene,
  chengdu: chengduScene,
  hangzhou: hangzhouScene,
  chongqing: chongqingScene,
  wuhan: wuhanScene,
  suzhou: suzhouScene,
  xian: xianScene,
  nanjing: nanjingScene,
  changsha: changshaScene,
  zhengzhou: zhengzhouScene,
  tianjin: tianjinScene,
  hefei: hefeiScene,
  qingdao: qingdaoScene,
  dongguan: dongguanScene,
  ningbo: ningboScene,
  foshan: foshanScene,
  // 7 International Classics
  tokyo: tokyoScene,
  kyoto: kyotoScene,
  newyork: newyorkScene,
  paris: parisScene,
  sydney: sydneyScene,
  reykjavik: reykjavikScene,
  highland: highlandScene,
}

export const SCENE_LIST: ScenePreset[] = Object.values(SCENE_PRESETS)

export function getScenePreset(id: SceneId): ScenePreset {
  return SCENE_PRESETS[id] ?? highlandScene
}

export type { SceneId, ScenePreset } from "./types"
