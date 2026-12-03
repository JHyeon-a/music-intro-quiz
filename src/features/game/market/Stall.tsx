import { useMemo, type CSSProperties } from 'react'
import type { Category, Id } from '../../../types'
import { useGame } from '../../../store/game'
import { cellInfo, type CellInfo } from '../../../store/gameLogic'
import { useLibrary } from '../../../store/library'
import { BOARD_LABEL, boardCellKey } from '../board/boardFocus'
import { ART, ITEMS } from './assets'
import { stallLayout, type StallLayout } from './layout'
import { FONT_B12, FONT_R10, inkRowsB12, inkWidth, useFontVersion } from './textWidth'

/** 10px 글자(갈무리9) 한글 잉크 높이 (글자 상자 위에서 1px 아래부터 시작) */
const INK_H_R10 = 9

/** 장르 색 표시 (밝은 색, 어두운 색) — 분홍·라벤더·베리·금·민트 */
const GENRE_COL: readonly (readonly [string, string])[] = [
  ['#fabccd', '#d46e95'],
  ['#d2c2f7', '#8875c8'],
  ['#e3727e', '#a33a51'],
  ['#f9da7f', '#c68c39'],
  ['#b8eed7', '#58b298'],
]

const box = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: x, top: y, width: w, height: h })

function cellLabel(genre: Category, era: Category, info: CellInfo): string {
  const where = `${genre.name} ${era.name}`
  if (info.status === 'empty') return `${where}, 곡 없음`
  if (info.status === 'done') return `${where}, 모두 열었어요`
  return `${where}, 남은 곡 ${info.remaining}곡`
}

export interface StallProps {
  /** true면 칸을 눌러 문제를 연다 (한 화면 모드) */
  interactive: boolean
  onPick?: (genreId: Id, eraId: Id) => void
}

/**
 * 매대 게임판: 장르(줄) × 연도(칸). 남은 곡이 있으면 크림 카드(물건 + "3곡"), 다 열었으면 어두운 빈 자리.
 * 장식(벽·기둥·차양·계산대)은 그림으로 숨기고, 표 구조는 화면 낭독기에 그대로 알린다.
 */
export function Stall({ interactive, onPick }: StallProps) {
  const genres = useLibrary((s) => s.settings.genres)
  const eras = useLibrary((s) => s.settings.eras)
  const songs = useLibrary((s) => s.songs)
  const usedSongIds = useGame((s) => s.usedSongIds)
  const activeGenreId = useGame((s) => s.current?.genreId ?? null)
  const activeEraId = useGame((s) => s.current?.eraId ?? null)

  const infos = useMemo(
    () => genres.map((g) => eras.map((e) => cellInfo(songs, usedSongIds, g.id, e.id))),
    [genres, eras, songs, usedSongIds],
  )
  // 글꼴이 도착하면 글자 폭을 다시 재서 그린다
  const fontVersion = useFontVersion()
  // 가장 긴 장르 이름이 들어가도록 장르 칸(과 매대)을 넓힌다
  const genreTextW = useMemo(
    () => (fontVersion >= 0 ? Math.max(0, ...genres.map((g) => inkWidth(g.name, FONT_B12))) : 0),
    [genres, fontVersion],
  )
  const L = useMemo(() => stallLayout(genres.length, eras.length, genreTextW), [genres.length, eras.length, genreTextW])
  const headFont = L.headFont === 'md' ? FONT_B12 : FONT_R10

  return (
    <>
      <StallBack L={L} />
      <div role="table" aria-label={BOARD_LABEL} tabIndex={interactive ? -1 : undefined} className="outline-none">
        <div role="row" style={{ display: 'contents' }}>
          <span role="columnheader" className="sr-only-text">
            장르
          </span>
          {eras.map((era, i) => {
            const c = L.cols[i]
            // 잉크 폭 기준 가운데, 정수 픽셀 (넘치면 칸 왼쪽부터 잘라서)
            const tw = inkWidth(era.name, headFont)
            const fits = tw < c.w
            const left = fits ? Math.round(c.x + c.w / 2 - tw / 2) : c.x
            return (
              <div
                key={era.id}
                role="columnheader"
                title={era.name}
                className={`mk-abs mk-clip mk-shadow ${L.headFont === 'md' ? 'mk-b12' : 'mk-r10'}`}
                style={box(left, L.headY + (L.headFont === 'md' ? 1 : 2), fits ? tw + 1 : c.w, 13)}
              >
                {era.name}
              </div>
            )
          })}
        </div>
        {genres.map((genre, r) => {
          const ry = L.rowsTop + r * L.rowH
          const col = GENRE_COL[r % GENRE_COL.length]
          // 잉크 높이로 선반 위 가운데 (색 표시도 잉크 높이만큼). 작은 글자는 10px 상자 기준
          const ink = L.genreFont === 'md' ? inkRowsB12(genre.name) : { top: 0, h: 10 }
          const ty = ry + Math.floor((L.rowH - 3 - ink.h) / 2)
          return (
            <div key={genre.id} role="row" style={{ display: 'contents' }}>
              <div role="rowheader" title={genre.name}>
                <span
                  aria-hidden="true"
                  className="mk-abs mk-chip"
                  style={{ ...box(L.wallL + 5, ty, 3, ink.h), '--c1': col[0], '--c3': col[1] } as CSSProperties}
                />
                <span
                  className={`mk-abs mk-clip mk-shadow ${L.genreFont === 'md' ? 'mk-b12' : 'mk-r10'}`}
                  style={box(L.wallL + 12, ty - ink.top, L.genreW - 14, L.genreFont === 'md' ? 14 : 12)}
                >
                  {genre.name}
                </span>
              </div>
              {eras.map((era, ci) => (
                <Cell
                  key={era.id}
                  L={L}
                  genre={genre}
                  era={era}
                  info={infos[r]?.[ci] ?? { total: 0, remaining: 0, status: 'empty' }}
                  row={r}
                  col={ci}
                  active={activeGenreId === genre.id && activeEraId === era.id}
                  interactive={interactive}
                  onPick={onPick}
                />
              ))}
            </div>
          )
        })}
      </div>
      <Counter L={L} />
    </>
  )
}

function Cell({
  L,
  genre,
  era,
  info,
  row,
  col,
  active,
  interactive,
  onPick,
}: {
  L: StallLayout
  genre: Category
  era: Category
  info: CellInfo
  row: number
  col: number
  active: boolean
  interactive: boolean
  onPick?: (genreId: Id, eraId: Id) => void
}) {
  const c = L.cols[col]
  const { w, h } = L.card
  const x = Math.round(c.x + (c.w - w) / 2)
  const y = L.rowsTop + row * L.rowH + L.card.dy

  if (info.status !== 'open') {
    // 테두리 안(양쪽 2px 여유)에 들어가는 가장 긴 말
    const notes = info.status === 'done' ? ['다 열었어요', '완료', '-'] : ['곡 없음', '-']
    const note = notes.find((t) => inkWidth(t, FONT_R10) + 4 <= w) ?? '-'
    const tw = inkWidth(note, FONT_R10)
    return (
      <div role="cell" aria-label={cellLabel(genre, era, info)}>
        <div
          aria-hidden="true"
          className="mk-abs mk-slot mk-r10"
          data-empty={info.status === 'done' ? undefined : ''}
          style={box(x, y, w, h)}
        >
          <span
            className="mk-abs whitespace-nowrap"
            style={{
              left: Math.max(1, Math.round((w - tw) / 2)),
              top: Math.max(0, Math.floor((h - INK_H_R10) / 2) - 1),
            }}
          >
            {note}
          </span>
        </div>
      </div>
    )
  }

  // 물건 + 5px + 글자를 잉크 기준으로 가운데 (정수 픽셀, 시안과 같은 계산). 좌표는 카드 몸통(테두리 한 칸 안) 기준
  const label = L.card.unit ? `${info.remaining}곡` : String(info.remaining)
  const tw = inkWidth(label, FONT_B12)
  const ink = inkRowsB12(label)
  const [src, iw, ih] = ITEMS[row % ITEMS.length]
  const lead = L.card.item ? iw + 5 : 0
  const gx = Math.max(0, Math.round((w - (lead + tw)) / 2)) - 1
  const content = (
    <>
      {L.card.item && (
        <img src={src} alt="" style={{ left: gx, top: Math.round((h - ih) / 2) - 1, width: iw, height: ih }} />
      )}
      <span
        className="mk-abs mk-b12 whitespace-nowrap"
        style={{
          left: gx + lead,
          // 넉넉한 카드는 시안 계산 그대로, 낮은 카드(숫자만)는 남는 한 줄을 위로 (윗테두리에 붙어 보이지 않게)
          top: (L.card.font === 'md' ? Math.floor((h - ink.h) / 2) - 1 : Math.ceil((h - 2 - ink.h) / 2)) - ink.top,
        }}
      >
        {label}
      </span>
    </>
  )
  // 카드 몸통은 테두리 한 칸 안쪽 (테두리는 그림자로 바깥에)
  const style = box(x + 1, y + 1, w - 2, h - 2)

  if (!interactive) {
    return (
      <div role="cell" aria-label={cellLabel(genre, era, info)}>
        <div aria-hidden="true" className="mk-abs mk-card" data-active={active ? '' : undefined} style={style}>
          {content}
        </div>
      </div>
    )
  }
  return (
    <div role="cell">
      <button
        type="button"
        aria-label={cellLabel(genre, era, info)}
        aria-current={active ? 'true' : undefined}
        data-board-cell={boardCellKey(genre.id, era.id)}
        data-active={active ? '' : undefined}
        className="mk-abs mk-card"
        style={style}
        onClick={() => onPick?.(genre.id, era.id)}
      >
        {content}
      </button>
    </div>
  )
}

/** 벽·기둥·차양·화환·점선·선반 (장식) */
function StallBack({ L }: { L: StallLayout }) {
  const wallTop = L.awTop + 18
  const aw = L.x1 - L.x0 + 1
  const rows = Math.round((L.wallBot - L.rowsTop) / L.rowH)
  return (
    <div aria-hidden="true">
      <div className="mk-abs mk-wall" style={box(L.wallL, wallTop, L.wallR - L.wallL + 1, L.wallBot - wallTop)} />
      {[L.postL, L.postR].map((x) => (
        <div key={x} className="mk-abs mk-post" style={box(x, L.awTop + 14, 8, L.wallBot + 4 - (L.awTop + 14))} />
      ))}
      <div
        className="mk-abs mk-tile-x"
        style={{ ...box(L.x0, L.awTop + 1, aw, 22), backgroundImage: `url(${ART.awning})` }}
      />
      <div
        className="mk-abs mk-tile-x"
        style={{ ...box(L.x0 - 2, L.awTop - 6, aw + 4, 7), backgroundImage: `url(${ART.snowAwning})` }}
      />
      <img src={ART.wreath} alt="" style={box(320 - 13, L.awTop + 2 - 13, 26, 26)} />
      <div className="mk-abs mk-dots" style={box(L.wallL + 4, L.rowsTop - 3, L.wallR - L.wallL - 7, 1)} />
      {Array.from({ length: rows }, (_, r) => (
        <div
          key={r}
          className="mk-abs mk-shelf"
          style={box(L.wallL, L.rowsTop + (r + 1) * L.rowH - 3, L.wallR - L.wallL + 1, 3)}
        />
      ))}
    </div>
  )
}

/** 계산대 + 솔가지 + 리본 + 고양이 + 등불 + 눈 */
function Counter({ L }: { L: StallLayout }) {
  const cy = L.wallBot
  const a0 = L.x0 + 4
  const a1 = L.x1 - 4
  // 리본: 솔가지 한 구간(92px)마다, 오른쪽 끝에 하나 더
  const bows: number[] = []
  for (let x = a0; x < a1 - 20; x += 92) bows.push(x)
  bows.push(a1)
  const lx = L.x0 + 2
  return (
    <div aria-hidden="true">
      <div className="mk-abs mk-counter-top" style={box(L.x0 - 2, cy, L.x1 - L.x0 + 5, 5)} />
      <div className="mk-abs mk-counter" style={box(L.x0 + 1, cy + 5, L.x1 - L.x0 - 1, 15)} />
      <div
        className="mk-abs mk-tile-x"
        style={{ ...box(a0, cy + 2, a1 - a0, 16), backgroundImage: `url(${ART.garland})` }}
      />
      {bows.map((x) => (
        <img key={x} src={ART.bow} alt="" style={box(x - 6, cy + 2, 13, 11)} />
      ))}
      <img src={ART.cat} alt="" style={box(L.x1 - 12, cy - 8, 14, 8)} />
      <div
        className="mk-abs"
        style={{
          ...box(lx + 3 - 16, cy - 6 - 16, 32, 32),
          background: 'radial-gradient(circle, rgb(255 203 106 / 0.4), transparent 70%)',
        }}
      />
      <img src={ART.lantern} alt="" style={box(lx, cy - 11, 7, 11)} />
      <div
        className="mk-abs mk-tile-x"
        style={{ ...box(L.x0 - 4, cy + 16, L.x1 - L.x0 + 9, 5), backgroundImage: `url(${ART.snowEdge})` }}
      />
    </div>
  )
}
