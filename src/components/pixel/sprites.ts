/**
 * 픽셀 그림 모음 — 임시 자리표시자.
 * (스프라이트 담당 작업에서 실제 그림으로 교체한다. 이름과 크기·팔레트 키 규칙은 유지.)
 */
import type { Sprite } from './PixelSprite'
import { PX } from './palette'

const box = (w: number, h: number, color: string): Sprite => ({
  w,
  h,
  palette: { X: color },
  frames: [Array.from({ length: h }, () => 'X'.repeat(w))],
})

/** 선물 상자 16×16. 팔레트 키: K 외곽선, W 포장, S 포장 그림자, H 포장 하이라이트, R 리본, r 리본 그림자 */
export const gift: Sprite = box(16, 16, PX.berry)
/** 뚜껑 없는 열린 선물 상자 16×12 (gift와 같은 팔레트 키) */
export const giftOpen: Sprite = box(16, 12, PX.berry)
/** 선물 상자 뚜껑 16×6 (gift와 같은 팔레트 키) */
export const giftLid: Sprite = box(16, 6, PX.berry)

/* 게임판 칸 물건 (각 16×16) */
export const ornament: Sprite = box(16, 16, PX.gold)
export const stocking: Sprite = box(16, 16, PX.santaRed)
export const bell: Sprite = box(16, 16, PX.gold)
export const candyCane: Sprite = box(16, 16, PX.cream)
export const star: Sprite = box(16, 16, PX.gold)
export const drum: Sprite = box(16, 16, PX.berry)
export const gingerbread: Sprite = box(16, 16, PX.brown)

/* 캐릭터·배경 */
/** 크리스마스 트리 24×32, 프레임 2장(전구 깜빡임) */
export const tree: Sprite = box(24, 32, PX.pine)
/** 산타 16×24, 프레임 2장(손 흔들기) */
export const santa: Sprite = box(16, 24, PX.santaRed)
/** 썰매 탄 산타 32×20 */
export const sleigh: Sprite = box(32, 20, PX.santaRed)
/** 날아가는 루돌프 24×16, 프레임 2장(다리) — 코(N)가 빛난다 */
export const rudolph: Sprite = box(24, 16, PX.brown)
/** 루돌프 얼굴 12×12, 프레임 2장(코 깜빡임) */
export const rudolphHead: Sprite = box(12, 12, PX.brown)
/** 눈사람 16×20 */
export const snowman: Sprite = box(16, 20, PX.cream)
/** 산타 모자 12×10 (1위 팀 표시) */
export const santaHat: Sprite = box(12, 10, PX.santaRed)
/** 왕관 8×5 */
export const crown: Sprite = box(8, 5, PX.gold)
/** 달 16×16 */
export const moon: Sprite = box(16, 16, PX.goldLight)
/** 눈 덮인 집 24×20, 창문 불빛 */
export const house: Sprite = box(24, 20, PX.night400)

export const SPRITES = {
  gift,
  giftOpen,
  giftLid,
  ornament,
  stocking,
  bell,
  candyCane,
  star,
  drum,
  gingerbread,
  tree,
  santa,
  sleigh,
  rudolph,
  rudolphHead,
  snowman,
  santaHat,
  crown,
  moon,
  house,
} satisfies Record<string, Sprite>

export type SpriteName = keyof typeof SPRITES

/** 게임판 칸에 장르(행) 순서대로 돌려 쓰는 크리스마스 물건 */
export const CELL_OBJECTS: SpriteName[] = ['gift', 'ornament', 'stocking', 'bell', 'candyCane', 'star', 'drum', 'gingerbread']
