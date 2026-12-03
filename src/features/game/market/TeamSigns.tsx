import { useCallback, useMemo, useState, type CSSProperties } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { Id, Team } from '../../../types'
import { playSfx } from '../../../lib/sfx'
import { useGame } from '../../../store/game'
import { leaderIds, targetOf, turnTeam } from '../../../store/gameLogic'
import { useLibrary } from '../../../store/library'
import { toast } from '../../../store/ui'
import { progressSegments, signedPoints } from '../board/format'
import { useCountUp } from '../board/useCountUp'
import { useScoreVisibility } from '../useScoreVisibility'
import { ART, DIGIT_ART, DIGITS, type DigitColor } from './assets'
import { signsLayout, STAGE_H, type SignBox } from './layout'
import { FONT_B12, inkWidth, textAdvance, useFontVersion } from './textWidth'

/** 전구 색 순서 (bulbs.png 안의 위치와 같다): 베리·금·민트·라벤더·분홍, 6번째는 꺼진 전구 */
const BULB_RGB = ['227 114 126', '249 218 127', '130 214 183', '173 155 227', '239 147 176']
const OFF = 5

/** 큰 점수 오른쪽 끝(잉크)에서 판 오른쪽까지: "점" 잉크 8px + 사이 2px + 여백 8px */
const SCORE_TAIL = 18
/** 이름 왼쪽 여백, 이름과 점수 사이 최소 간격, 큰 숫자를 쓰려면 이름이 보여야 하는 최소 폭(한글 3글자) */
const NAME_LEFT = 10
const NAME_GAP = 4
const NAME_MIN = 35

/** 판 오른쪽 끝에서 점수 왼쪽 끝까지 폭 (큰 숫자 / 12px 글자) */
function scoreSpan(text: string, shown: boolean, big: boolean): number {
  if (big) return digitRun(text).width + (shown ? SCORE_TAIL : 10)
  // 12px 글자 + 사이 2px + "점"(10px) + 여백 8px
  return textAdvance(text, FONT_B12) + (shown ? 20 : 8)
}

/** 숫자 띠 그림으로 찍을 글자들의 위치 (펜을 앞으로 밀며) */
function digitRun(text: string) {
  const glyphs: { idx: number; left: number; w: number }[] = []
  let pen = 0
  for (const ch of text) {
    const idx = DIGITS.chars.indexOf(ch)
    if (idx < 0) continue
    const [bx, w, adv] = DIGITS.metrics[idx]
    glyphs.push({ idx, left: pen + bx, w })
    pen += adv
  }
  const x0 = glyphs[0]?.left ?? 0
  const last = glyphs[glyphs.length - 1]
  return { glyphs: glyphs.map((g) => ({ ...g, left: g.left - x0 })), width: last ? last.left + last.w - x0 : 0 }
}

interface Pop {
  id: number
  teamId: Id
  delta: number
}

const NO_LEADERS: ReadonlySet<Id> = new Set()

/**
 * 팀 표지판 (나무 테 + 짙은 판자, 차례인 팀은 크림색 판 + 깃발, 1위는 산타 모자).
 * 점수가 바뀌면 숫자가 세어 올라가고 "+100"이 떠오른다. 점수 공개 범위를 따른다.
 * editable(한 화면 모드): 표지판에 마우스를 올리거나 누르면 위에 -100 / +100 버튼이 뜬다.
 */
export function TeamSigns({ editable = false }: { editable?: boolean }) {
  const teams = useLibrary((s) => s.teams)
  const target = useLibrary((s) => targetOf(s.settings))
  const scores = useGame((s) => s.scores)
  const turnIndex = useGame((s) => s.turnIndex)
  const eventNonce = useGame((s) => s.lastScoreEvent?.nonce ?? null)
  const eventTeamId = useGame((s) => s.lastScoreEvent?.teamId ?? null)
  const eventDelta = useGame((s) => s.lastScoreEvent?.delta ?? 0)
  const visibility = useScoreVisibility()
  const showScores = visibility === 'all'

  const leaders = useMemo(
    () => (visibility === 'hidden' ? NO_LEADERS : leaderIds(teams, scores)),
    [visibility, teams, scores],
  )
  const turnId = turnTeam(teams, turnIndex)?.id ?? null
  const layout = useMemo(() => signsLayout(teams.length), [teams.length])
  useFontVersion()
  // 큰 점수 숫자(시안)는 모든 판에서 이름이 다 보이거나 3글자 이상 보일 때만.
  // 판마다 크기가 섞이지 않게 한꺼번에 정한다 (아니면 모두 12px 글자)
  const big =
    !layout.compact &&
    teams.every((t, i) => {
      const text = showScores ? String(scores[t.id] ?? 0) : '???'
      const room = layout.boxes[i].w - NAME_LEFT - NAME_GAP - scoreSpan(text, showScores, true)
      return room >= Math.min(inkWidth(t.name, FONT_B12), NAME_MIN)
    })

  // 새 점수 이벤트만 팝업으로 (Scoreboard와 같은 규칙: 숨기는 중이면 안 띄우고, 공개 범위가 바뀌면 지운다)
  const [pops, setPops] = useState<Pop[]>([])
  const [seen, setSeen] = useState({ nonce: eventNonce, show: showScores })
  if (seen.nonce !== eventNonce || seen.show !== showScores) {
    setSeen({ nonce: eventNonce, show: showScores })
    if (seen.show !== showScores) setPops([])
    else if (eventNonce != null && eventTeamId != null && showScores && !pops.some((p) => p.id === eventNonce)) {
      setPops([...pops.slice(-3), { id: eventNonce, teamId: eventTeamId, delta: eventDelta }])
    }
  }
  const removePop = useCallback((id: number) => setPops((list) => list.filter((p) => p.id !== id)), [])

  const shownPops = showScores ? pops : []
  const latest = shownPops[shownPops.length - 1]
  const latestTeam = latest ? teams.find((t) => t.id === latest.teamId) : undefined

  if (!teams.length) return null
  return (
    <>
      <ul aria-label="팀 점수">
        {teams.map((team, i) => (
          <Sign
            key={team.id}
            index={i}
            team={team}
            box={layout.boxes[i]}
            compact={layout.compact}
            big={big}
            score={scores[team.id] ?? 0}
            target={target}
            scoreShown={showScores}
            leader={leaders.has(team.id)}
            turn={team.id === turnId}
            pops={shownPops.filter((p) => p.teamId === team.id)}
            onPopDone={removePop}
            editable={editable}
          />
        ))}
      </ul>
      <p className="sr-only-text" aria-live="polite">
        {latest && latestTeam ? `${latestTeam.name} ${signedPoints(latest.delta)}점` : ''}
      </p>
    </>
  )
}

function Sign({
  index,
  team,
  box,
  compact,
  big,
  score,
  target,
  scoreShown,
  leader,
  turn,
  pops,
  onPopDone,
  editable,
}: {
  index: number
  team: Team
  box: SignBox
  compact: boolean
  /** 점수를 큰 픽셀 숫자로 (아니면 12px 글자) */
  big: boolean
  score: number
  target: number | null
  scoreShown: boolean
  leader: boolean
  turn: boolean
  pops: Pop[]
  onPopDone: (id: number) => void
  editable: boolean
}) {
  const reduce = useReducedMotion()
  const shown = useCountUp(score)
  const { w, h } = box
  const x = box.x
  const y = box.y - (turn ? 3 : 0)
  const ink = turn ? 'var(--ink)' : 'var(--cream-0)'
  const shadow = turn ? undefined : '0 1px 0 var(--shade)'
  const scoreColor = turn ? 'var(--berry-4)' : leader ? 'var(--gold-1)' : 'var(--cream-0)'
  const scoreShadow = turn ? '0 1px 0 var(--cream-3)' : '0 1px 0 var(--shade)'
  const hiddenColor = leader ? (turn ? 'var(--berry-4)' : 'var(--gold-1)') : turn ? 'var(--cream-5)' : 'var(--cream-4)'
  // 큰 숫자 띠 색: 차례 베리 / 1위 금 / 보통 크림, 비공개("???")는 1위가 아니면 흐리게
  const digitColor: DigitColor = scoreShown
    ? turn
      ? 'berry'
      : leader
        ? 'gold'
        : 'cream'
    : leader
      ? turn
        ? 'berry'
        : 'gold'
      : turn
        ? 'dimTurn'
        : 'dim'
  // 이름 칸: 점수(세는 중이 아니라 최종 값 기준) 왼쪽 4px까지
  const nameMax = w - NAME_LEFT - NAME_GAP - scoreSpan(scoreShown ? String(score) : '???', scoreShown, big)
  const nameTop = compact ? 10 : 11
  const showBulbs = scoreShown && target != null && !compact
  const lit = showBulbs ? progressSegments(score, target, 10) : 0
  const posts = [x + 16, x + w - 20]

  return (
    <li
      aria-label={`${team.name}${leader ? ', 1위' : ''}${turn ? ', 지금 차례' : ''}`}
      style={{ display: 'contents' }}
    >
      {/* 차례인 팀: 따뜻한 빛 */}
      {turn && (
        <div
          aria-hidden="true"
          className="mk-abs"
          style={{
            left: x + w / 2 - w * 0.75,
            top: y + h / 2 - h * 1.3,
            width: w * 1.5,
            height: h * 2.6,
            background: 'radial-gradient(closest-side, rgb(var(--warm) / 0.42), transparent)',
          }}
        />
      )}
      {posts.map((px) => (
        <div
          key={px}
          aria-hidden="true"
          className="mk-abs mk-sign-post"
          style={{ left: px, top: y + h, width: 5, height: STAGE_H - (y + h) }}
        />
      ))}
      <div
        className="mk-abs mk-sign"
        data-turn={turn ? '' : undefined}
        data-edit={editable ? '' : undefined}
        // 터치 화면: 표지판을 누르면 포커스가 와서 점수 버튼이 뜬다
        tabIndex={editable ? -1 : undefined}
        style={{ left: x, top: y, width: w, height: h }}
      >
        <div
          className="mk-sign-in"
          style={
            turn
              ? undefined
              : {
                  backgroundImage: `url(${ART.signInner})`,
                  // 팀마다 옹이 무늬가 다르게
                  backgroundPosition: `${-((index * 61) % 140)}px 0`,
                }
          }
        />
        {/* 눈 덮개 (이름·점수·깃발·모자보다 아래) */}
        <div
          aria-hidden="true"
          className="mk-abs mk-tile-x"
          style={{
            left: -1,
            top: -5,
            width: w + 2,
            height: 6,
            backgroundImage: `url(${ART.snowSign})`,
            backgroundPositionX: -index * 23,
          }}
        />
        {[
          [2, 2],
          [w - 3, 2],
          [2, h - 3],
          [w - 3, h - 3],
        ].map(([nx, ny]) => (
          <span key={`${nx}-${ny}`} aria-hidden="true" className="mk-nail" style={{ left: nx, top: ny }} />
        ))}

        {/* 이름 */}
        <h3
          className="mk-abs mk-b12 mk-clip"
          title={team.name}
          style={{
            left: NAME_LEFT,
            top: nameTop,
            maxWidth: nameMax,
            height: 13,
            color: ink,
            textShadow: shadow,
          }}
        >
          {team.name}
        </h3>

        {/* 점수: 자리가 넉넉하면 큰 픽셀 숫자 그림, 아니면 이름과 같은 줄에 12px 글자 */}
        {!big ? (
          <p className="mk-abs flex items-end" style={{ right: 8, top: nameTop - 2, height: 14, gap: 2 }}>
            <span
              aria-hidden="true"
              className="mk-b12 tabular-nums"
              style={{ color: scoreShown ? scoreColor : hiddenColor, textShadow: scoreShadow }}
            >
              {scoreShown ? shown : '???'}
            </span>
            {scoreShown && (
              <span aria-hidden="true" className="mk-r10" style={{ color: ink, marginBottom: 1 }}>
                점
              </span>
            )}
            <span className="sr-only-text">{scoreShown ? `${score}점` : '점수 비공개'}</span>
          </p>
        ) : (
          <p className="mk-abs" style={{ inset: 0 }}>
            <BigDigits text={scoreShown ? String(shown) : '???'} color={digitColor} right={scoreShown ? SCORE_TAIL : 10} top={7} />
            {scoreShown && (
              // 글자 상자 오른쪽에 2px 여백이 있어 잉크 끝이 판에서 8px
              <span aria-hidden="true" className="mk-abs mk-r10" style={{ right: 6, top: 19, color: ink }}>
                점
              </span>
            )}
            <span className="sr-only-text">{scoreShown ? `${score}점` : '점수 비공개'}</span>
          </p>
        )}

        {/* 목표까지 전구 10개 */}
        {showBulbs && (
          <Bulbs
            w={w}
            h={h}
            lit={lit}
            turn={turn}
            label={`${team.name} 목표 점수까지`}
            target={target}
            score={score}
          />
        )}

        {/* 차례 깃발 */}
        {turn && (
          <span
            aria-hidden="true"
            className="mk-abs mk-tag mk-r10"
            data-berry=""
            style={{ right: 7, top: -8, height: 11, paddingLeft: 4, paddingRight: 3, color: 'var(--cream-0)' }}
          >
            차례
          </span>
        )}

        {/* 1위: 산타 모자 */}
        <AnimatePresence>
          {leader && (
            <motion.img
              key="hat"
              src={ART.santaHat}
              alt=""
              style={{ left: -7, top: -11, width: 19, height: 15 }}
              initial={reduce ? false : { y: -6, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduce ? { opacity: 0 } : { y: -4, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 520, damping: 22 }}
            />
          )}
        </AnimatePresence>

        {pops.map((pop) => (
          <ScorePop key={pop.id} pop={pop} onDone={onPopDone} />
        ))}

        {editable && <AdjustButtons team={team} scoreShown={scoreShown} wide={w >= 120} top={compact ? -8 : -18} />}
      </div>
    </li>
  )
}

/** 점수 고치기: -100 / +100 (한 번에 정답 하나의 점수만큼). 표지판에 마우스를 올리거나 포커스가 있을 때만 보인다 */
function AdjustButtons({ team, scoreShown, wide, top }: { team: Team; scoreShown: boolean; wide: boolean; top: number }) {
  const step = useLibrary((s) => s.settings.pointsPerAnswer)
  const adjust = (delta: number) => {
    useGame.getState().adjustScore(team.id, delta)
    playSfx('select')
    // 점수를 숨기는 중이면 숫자가 안 바뀌어 보이므로 반영됐다고 알려 준다
    if (!scoreShown) toast(`${team.name} ${signedPoints(delta)}점 반영했어요`)
  }
  return (
    <div className="mk-adjust" style={{ left: 14, top }}>
      {[-step, step].map((delta) => (
        <button
          key={delta}
          type="button"
          className="mk-tag mk-r10"
          data-gold={delta > 0 ? '' : undefined}
          aria-label={`${team.name} ${signedPoints(delta)}점`}
          onClick={() => adjust(delta)}
        >
          {wide ? `${delta > 0 ? '+' : '-'}${Math.abs(delta)}` : delta > 0 ? '+' : '-'}
        </button>
      ))}
    </div>
  )
}

/** 큰 점수 숫자: 띠 그림에서 글자를 잘라 펜 위치대로 늘어놓는다 (오른쪽 끝·윗선은 잉크 기준) */
function BigDigits({ text, color, right, top }: { text: string; color: DigitColor; right: number; top: number }) {
  const run = digitRun(text)
  return (
    <span aria-hidden="true" className="mk-abs" style={{ right, top, width: run.width, height: DIGITS.height }}>
      {run.glyphs.map((g, i) => (
        <span
          key={i}
          className="mk-abs"
          style={{
            left: g.left,
            top: 0,
            width: g.w,
            height: DIGITS.height,
            backgroundImage: `url(${DIGIT_ART[color]})`,
            backgroundPosition: `${-g.idx * DIGITS.cell}px 0`,
          }}
        />
      ))}
    </span>
  )
}

function Bulbs({
  w,
  h,
  lit,
  turn,
  label,
  target,
  score,
}: {
  w: number
  h: number
  lit: number
  turn: boolean
  label: string
  target: number
  score: number
}) {
  const by = h - 13
  const bx0 = 11
  const step = (w - 24) / 9
  const sw = Math.round(step)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={target}
      aria-valuenow={Math.max(0, Math.min(score, target))}
      aria-valuetext={`${target}점 중 ${score}점`}
    >
      {Array.from({ length: 10 }, (_, k) => {
        const bx = Math.round(bx0 + k * step)
        return (
          <span
            key={`w${k}`}
            aria-hidden="true"
            className="mk-abs"
            style={{
              left: bx - Math.round(step / 2) + 1,
              top: by - 1 + (k % 2),
              width: sw,
              height: 1,
              background: turn ? 'var(--cream-4)' : 'var(--wire)',
            }}
          />
        )
      })}
      {Array.from({ length: 10 }, (_, k) => {
        const on = k < lit
        const idx = on ? k % 5 : OFF
        return (
          <span
            key={`b${k}`}
            aria-hidden="true"
            className="mk-abs mk-bulb"
            data-on={on ? '' : undefined}
            style={
              {
                left: Math.round(bx0 + k * step),
                top: by,
                backgroundImage: `url(${ART.bulbs})`,
                backgroundPosition: `${-idx * 2}px 0`,
                '--bulb': BULB_RGB[k % 5],
              } as CSSProperties
            }
          />
        )
      })}
    </div>
  )
}

function ScorePop({ pop, onDone }: { pop: Pop; onDone: (id: number) => void }) {
  const reduce = useReducedMotion()
  const plus = pop.delta >= 0
  return (
    <motion.span
      aria-hidden="true"
      className="mk-abs mk-b12 pointer-events-none"
      style={{
        right: 10,
        top: -4,
        zIndex: 2,
        color: plus ? 'var(--gold-1)' : 'var(--berry-1)',
        textShadow: '1px 1px 0 var(--shade)',
      }}
      initial={{ opacity: 0, y: reduce ? 0 : 4 }}
      animate={{ opacity: [0, 1, 1, 0], y: reduce ? 0 : [4, -4, -8, -14] }}
      transition={{ duration: 1.5, times: [0, 0.18, 0.7, 1], ease: 'easeOut' }}
      onAnimationComplete={() => onDone(pop.id)}
    >
      {signedPoints(pop.delta)}
    </motion.span>
  )
}
