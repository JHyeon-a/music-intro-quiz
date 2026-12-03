/*
 * 시안 렌더러에서 1배 크기로 뽑은 픽셀 그림 조각 (무대가 커질 때 image-rendering: pixelated로 키운다).
 * scene: 하늘·산·오두막·트리·맨 위 솔가지·로고 / 나머지: 매대·표지판·배너 조각
 */
import scene from '../../../assets/market/scene.png'
import awning from '../../../assets/market/awning.png'
import snowAwning from '../../../assets/market/snow-awning.png'
import snowSign from '../../../assets/market/snow-sign.png'
import snowEdge from '../../../assets/market/snow-edge.png'
import wreath from '../../../assets/market/wreath.png'
import bow from '../../../assets/market/bow.png'
import cat from '../../../assets/market/cat.png'
import lantern from '../../../assets/market/lantern.png'
import garland from '../../../assets/market/garland.png'
import bulbs from '../../../assets/market/bulbs.png'
import star from '../../../assets/market/star.png'
import reindeerHead from '../../../assets/market/reindeer-head.png'
import santaHat from '../../../assets/market/santa-hat.png'
import bannerLeft from '../../../assets/market/banner-left.png'
import bannerMid from '../../../assets/market/banner-mid.png'
import bannerRight from '../../../assets/market/banner-right.png'
import itemGift from '../../../assets/market/item-gift.png'
import itemOrnament from '../../../assets/market/item-ornament.png'
import itemStocking from '../../../assets/market/item-stocking.png'
import itemBell from '../../../assets/market/item-bell.png'
import itemCandy from '../../../assets/market/item-candy.png'
import signInner from '../../../assets/market/sign-inner.png'
import digitsCream from '../../../assets/market/digits-cream.png'
import digitsGold from '../../../assets/market/digits-gold.png'
import digitsBerry from '../../../assets/market/digits-berry.png'
import digitsDim from '../../../assets/market/digits-dim.png'
import digitsDimTurn from '../../../assets/market/digits-dimturn.png'

export const ART = {
  scene,
  awning,
  snowAwning,
  snowSign,
  snowEdge,
  wreath,
  bow,
  cat,
  lantern,
  garland,
  bulbs,
  star,
  reindeerHead,
  santaHat,
  bannerLeft,
  bannerMid,
  bannerRight,
  signInner,
}

/**
 * 점수 숫자 띠 그림 (12px 굵은 글자를 Scale2x로 2배, 아래 1px 그림자 포함).
 * 글자 하나가 cell(16px) 칸에 왼쪽 위로 붙어 있다. 색마다 그림이 따로 있다.
 */
export const DIGIT_ART = {
  cream: digitsCream,
  gold: digitsGold,
  berry: digitsBerry,
  dim: digitsDim,
  dimTurn: digitsDimTurn,
} as const
export type DigitColor = keyof typeof DIGIT_ART

export const DIGITS = {
  chars: '0123456789?-,',
  cell: 16,
  /** 띠 높이 (쉼표 꼬리까지) */
  height: 27,
  /** 글자마다 [펜에서 잉크까지, 잉크 폭, 다음 글자까지] — 숫자는 모두 [0, 14, 16], 1만 [0, 6, 10] */
  metrics: [
    [0, 14, 16],
    [0, 6, 10],
    [0, 14, 16],
    [0, 14, 16],
    [0, 14, 16],
    [0, 14, 16],
    [0, 14, 16],
    [0, 14, 16],
    [0, 14, 16],
    [0, 14, 16],
    [0, 12, 14],
    [0, 10, 12],
    [2, 4, 10],
  ] as readonly (readonly [number, number, number])[],
} as const

/** 칸 물건 그림 (장르 줄 순서대로 돌아가며) — [그림, 너비, 높이] */
export const ITEMS: readonly (readonly [string, number, number])[] = [
  [itemGift, 18, 18],
  [itemOrnament, 16, 19],
  [itemStocking, 17, 20],
  [itemBell, 18, 19],
  [itemCandy, 16, 20],
]
