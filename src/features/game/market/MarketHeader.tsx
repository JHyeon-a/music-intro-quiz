import { useLayoutEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { playSfx } from '../../../lib/sfx'
import { useGame } from '../../../store/game'
import { targetOf, turnTeam } from '../../../store/gameLogic'
import { useLibrary } from '../../../store/library'
import { formatScore } from '../screen/gameText'
import { TurnDialog } from '../screen/TurnDialog'
import { ART } from './assets'

/** 배너 그림 조각: 왼쪽·오른쪽 끝 21px (각각 본판 6px·5px 포함), 높이 28px */
const CAP = 21
const BANNER_H = 28

/**
 * 맨 위: 로고는 배경 그림에 들어 있고(글자는 화면 낭독기용으로만),
 * 가운데 리본 배너에 "○○ 차례", 오른쪽 꼬리표에 "목표 1,000점".
 * editable(한 화면 모드): 차례 리본을 누르면 차례 바꾸기 창이 뜬다.
 */
export function MarketHeader({ editable = false }: { editable?: boolean }) {
  return (
    <>
      <h1 className="sr-only-text">인트로 퀴즈</h1>
      <TurnRibbon editable={editable} />
      <TargetTag />
    </>
  )
}

export function TurnRibbon({ editable = false }: { editable?: boolean }) {
  const teams = useLibrary((s) => s.teams)
  const turnIndex = useGame((s) => s.turnIndex)
  const reduce = useReducedMotion()
  const team = turnTeam(teams, turnIndex)
  const ref = useRef<HTMLDivElement>(null)
  const [left, setLeft] = useState<number | null>(null)
  const [dialog, setDialog] = useState(false)

  // 가운데 정렬을 정수 픽셀로 (글자 너비가 바뀌거나 글꼴이 늦게 와도 다시 잰다).
  // 오른쪽 꼬리가 왼쪽보다 1px 길어서, 시안처럼 그 1px을 빼고 가운데를 잡는다
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setLeft(Math.round(320 - (el.offsetWidth - 1) / 2))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  if (!team) return null
  return (
    <>
      <span className="sr-only-text" role="status" aria-live="polite" aria-atomic="true">
        {team.name} 차례
      </span>
      <div
        ref={ref}
        // 고칠 수 있으면 안의 버튼만 화면 낭독기에 (리본 그림·글자는 숨긴다)
        aria-hidden={editable ? undefined : true}
        className={`mk-abs flex ${editable ? 'mk-ribbon-edit' : ''}`}
        style={{ left: left ?? 0, top: 12, height: BANNER_H, visibility: left == null ? 'hidden' : undefined }}
      >
        <img src={ART.bannerLeft} alt="" style={{ position: 'relative', width: CAP, height: BANNER_H }} />
        <div
          aria-hidden="true"
          className="mk-banner-mid relative"
          style={{ backgroundImage: `url(${ART.bannerMid})`, height: BANNER_H, paddingRight: 10 }}
        >
          <img src={ART.reindeerHead} alt="" style={{ position: 'relative', top: 4, width: 18, height: 17 }} />
          <motion.span
            key={team.id}
            className="mk-b12 relative whitespace-nowrap"
            style={{ top: 7, marginLeft: 4, color: 'var(--cream-0)', textShadow: '0 1px 0 var(--berry-5)' }}
            initial={reduce ? false : { opacity: 0, y: -3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          >
            {team.name} 차례
          </motion.span>
        </div>
        <img src={ART.bannerRight} alt="" style={{ position: 'relative', width: CAP, height: BANNER_H }} />
        {editable && (
          <button
            type="button"
            className="mk-ribbon-btn"
            aria-haspopup="dialog"
            aria-label={`지금 ${team.name} 차례. 눌러서 차례 바꾸기`}
            onClick={() => {
              playSfx('select')
              setDialog(true)
            }}
          >
            <span aria-hidden="true" className="mk-abs mk-tag mk-r10 mk-ribbon-hint">
              바꾸기
            </span>
          </button>
        )}
      </div>
      {editable && <TurnDialog open={dialog} onClose={() => setDialog(false)} />}
    </>
  )
}

function TargetTag() {
  const target = useLibrary((s) => targetOf(s.settings))
  if (target == null) return null
  // 글자는 위에서 2px (정수 픽셀). "점" 오른쪽 여백이 2px이라 안쪽 여백 6px이면 잉크 끝에서 테 끝까지 8px (시안과 같게)
  return (
    <p
      className="mk-abs mk-tag mk-r12"
      style={{
        right: 17,
        top: 16,
        height: 17,
        paddingLeft: 18,
        paddingRight: 6,
        paddingTop: 2,
        alignItems: 'flex-start',
        color: 'var(--ink)',
      }}
    >
      <img src={ART.star} alt="" style={{ left: 4, top: 2, width: 11, height: 11 }} />
      <span className="relative whitespace-nowrap">
        목표 {formatScore(target)}점
      </span>
    </p>
  )
}
