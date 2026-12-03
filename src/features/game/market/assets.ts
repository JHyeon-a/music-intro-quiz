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
import questionBg from '../../../assets/market/question-bg.png'
import flight from '../../../assets/market/flight.png'
import candy from '../../../assets/market/candy.png'
import starSmall from '../../../assets/market/star-small.png'
import ribbonCreamLeft from '../../../assets/market/ribbon-cream-left.png'
import ribbonCreamMid from '../../../assets/market/ribbon-cream-mid.png'
import ribbonCreamRight from '../../../assets/market/ribbon-cream-right.png'
import ribbonBerryLeft from '../../../assets/market/ribbon-berry-left.png'
import ribbonBerryMid from '../../../assets/market/ribbon-berry-mid.png'
import ribbonBerryRight from '../../../assets/market/ribbon-berry-right.png'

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
  /** 문제 화면: 큰 달 + 얼어붙은 호수 */
  questionBg,
  /** 썰매·순록·반짝이 꼬리 두 프레임을 가로로 붙인 그림 (FLIGHT) */
  flight,
  /** 사탕 막대 한 주기 8×8 */
  candy,
  starSmall,
}

/** 썰매 그림 한 프레임의 크기와 무대 위 자리 (시안과 같은 곳) */
export const FLIGHT = { x: 49, y: 103, w: 391, h: 131 } as const

/**
 * 큰 리본(본판 높이 34px, 꼬리 16px) 조각. 조각 높이 40px, 맨 윗줄이 테두리라 본판은 조각의 y 1부터.
 * 왼쪽 조각 23px = 꼬리 17px + 본판 6px, 오른쪽 조각 23px = 본판 6px + 꼬리 17px, 가운데는 3px 무늬 반복
 * (본판 너비가 3의 배수여야 바느질 무늬가 이어진다).
 */
export const RIBBON_ART = {
  cream: { left: ribbonCreamLeft, mid: ribbonCreamMid, right: ribbonCreamRight },
  berry: { left: ribbonBerryLeft, mid: ribbonBerryMid, right: ribbonBerryRight },
} as const
export type RibbonKind = keyof typeof RIBBON_ART
export const RIBBON = { cap: 23, tail: 17, body: 6, h: 40, bodyH: 34 } as const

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
