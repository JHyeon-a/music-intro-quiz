/**
 * 게임 화면 시안 A-2 "별밤 크리스마스 마켓"의 배치.
 * 모든 값은 640×360 무대의 논리 픽셀이다 (무대가 화면에 맞춰 통째로 커진다).
 * 기본(장르 5줄 × 연도 3칸)은 시안과 똑같고, 줄·칸이 많으면 매대가 넓어지고 줄이 낮아진다.
 */

export const STAGE_W = 640
export const STAGE_H = 360

/** 시안의 기본 매대 */
const BASE = { awTop: 54, headY: 80, rowsTop: 96, rowH: 30, genreW: 70, inner: 336 }
/** 줄이 쌓일 수 있는 높이 (5줄 × 30) */
const ROWS_SPACE = 150
/** 칸 하나가 바라는 최소 너비 (물건 그림 + "3곡") */
const COL_WANT = 56
/** 매대 안쪽 벽이 넓어질 수 있는 최대 너비 */
const INNER_MAX = 600
/** 장르 칸이 넓어질 수 있는 최대 너비 (더 긴 이름은 말줄임) */
const GENRE_MAX = 170
/** 장르 칸에서 이름 앞뒤 자리 (색 표시 12px + 오른쪽 여유 2px) */
const GENRE_PAD = 14

export interface StallColumn {
  x: number
  w: number
}

export interface StallLayout {
  /** 차양 왼쪽·오른쪽 끝 */
  x0: number
  x1: number
  /** 기둥 왼쪽 x (8px 너비) */
  postL: number
  postR: number
  /** 뒷벽 */
  wallL: number
  wallR: number
  awTop: number
  /** 연도 머리글 위치 */
  headY: number
  rowsTop: number
  rowH: number
  genreW: number
  /** 마지막 줄 아래 = 계산대 윗면 */
  wallBot: number
  cols: StallColumn[]
  card: {
    w: number
    h: number
    /** 줄 위에서 카드 위까지 (줄이 낮으면 0: 위 여백 없이 선반에 바로 얹는다) */
    dy: number
    /** md: 카드가 넉넉 (12px 굵은 글자), sm: 낮은 카드 (굵은 숫자만, 잉크 9px) */
    font: 'md' | 'sm'
    /** 물건 그림을 넣을 자리가 있는지 */
    item: boolean
    /** "3곡"까지 쓸 자리가 있는지 (없으면 숫자만) */
    unit: boolean
  }
  headFont: 'md' | 'sm'
  genreFont: 'md' | 'sm'
}

/**
 * genreTextW: 가장 긴 장르 이름의 잉크 폭. 시안 장르 칸(70px)에 안 들어가면 장르 칸을 넓히고
 * 연도 칸 너비는 그대로 두도록 매대도 그만큼 넓힌다.
 */
export function stallLayout(rows: number, cols: number, genreTextW = 0): StallLayout {
  const nRows = Math.max(1, rows)
  const nCols = Math.max(1, cols)
  const genreW = Math.min(GENRE_MAX, Math.max(BASE.genreW, genreTextW + GENRE_PAD + 2))
  const inner = Math.min(
    INNER_MAX,
    Math.max(BASE.inner + (genreW - BASE.genreW), genreW + 4 + nCols * COL_WANT),
  )
  const wallL = 320 - Math.floor(inner / 2)
  const wallR = wallL + inner - 1
  const rowH = nRows <= 5 ? BASE.rowH : Math.max(15, Math.floor(ROWS_SPACE / nRows))
  const cw = Math.floor((inner - genreW - 4) / nCols)
  const colsOut = Array.from({ length: nCols }, (_, i) => ({ x: wallL + genreW + i * cw, w: cw }))
  const cardW = Math.min(cw - 6, 62)
  // 줄이 낮으면(장르 8줄 이상) 위 여백 없이 선반에 바로 얹어 3px 키운다: 숫자 잉크(9px) 위아래에 틈이 남게
  const tight = rowH < 20
  const cardH = tight ? rowH - 3 : rowH - 6
  const item = cardH >= 18 && cardW >= 46
  return {
    x0: wallL - 16,
    x1: wallR + 16,
    postL: wallL - 8,
    postR: wallR + 1,
    wallL,
    wallR,
    awTop: BASE.awTop,
    headY: BASE.headY,
    rowsTop: BASE.rowsTop,
    rowH,
    genreW,
    wallBot: BASE.rowsTop + nRows * rowH,
    cols: colsOut,
    card: {
      w: cardW,
      h: cardH,
      dy: tight ? 0 : 2,
      font: cardH >= 13 ? 'md' : 'sm',
      item,
      unit: cardH >= 13 && (item || cardW >= 30),
    },
    headFont: cw >= COL_WANT ? 'md' : 'sm',
    genreFont: rowH >= 16 ? 'md' : 'sm',
  }
}

export interface SignBox {
  x: number
  y: number
  w: number
  h: number
}

export interface SignsLayout {
  boxes: SignBox[]
  /** 7팀 이상: 두 줄로 낮게 (전구 막대 없이 이름·점수만) */
  compact: boolean
}

/** 팀 표지판 자리. 4팀까지는 시안 크기(124×46), 6팀까지 한 줄, 그 이상은 두 줄. */
export function signsLayout(n: number): SignsLayout {
  if (n <= 0) return { boxes: [], compact: false }
  if (n <= 6) {
    const gap = n <= 4 ? 12 : 8
    const w = n <= 4 ? 124 : Math.floor((628 - (n - 1) * gap) / n)
    const x0 = Math.round((STAGE_W - (n * w + (n - 1) * gap)) / 2)
    return { boxes: Array.from({ length: n }, (_, i) => ({ x: x0 + i * (w + gap), y: 286, w, h: 46 })), compact: false }
  }
  const perRow = Math.ceil(n / 2)
  const gap = 8
  const w = Math.floor((628 - (perRow - 1) * gap) / perRow)
  const boxes: SignBox[] = []
  for (let i = 0; i < n; i++) {
    const row = i < perRow ? 0 : 1
    const inRow = row === 0 ? perRow : n - perRow
    const k = row === 0 ? i : i - perRow
    const x0 = Math.round((STAGE_W - (inRow * w + (inRow - 1) * gap)) / 2)
    boxes.push({ x: x0 + k * (w + gap), y: row === 0 ? 280 : 320, w, h: 32 })
  }
  return { boxes, compact: true }
}

/** 화면을 꽉 채우는 무대 배율 (가로·세로 따로, 비율을 맞추지 않는다). 16:9가 아닌 창이면 그만큼 늘어난다. */
export function stageFit(width: number, height: number): { sx: number; sy: number } {
  const sx = width / STAGE_W
  const sy = height / STAGE_H
  return sx > 0 && sy > 0 ? { sx, sy } : { sx: 1, sy: 1 }
}
