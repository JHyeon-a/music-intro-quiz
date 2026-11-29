import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useGame } from '../../store/game'
import { leaderIds, turnTeam } from '../../store/gameLogic'
import { useLibrary } from '../../store/library'
import { signedPoints } from './board/format'
import { TeamCard, type ScorePopItem, type TeamCardLayout } from './board/TeamCard'

export interface ScoreboardProps {
  /** ±100 수동 조정 버튼 표시 (진행하는 창에서만) */
  editable?: boolean
  /**
   * 카드 모양 (기본 card). compact: 진행자 화면, inline: 이름·점수 한 줄 (한 화면 모드),
   * tv: 게임 화면(TV) 높이에 맞춘 한 줄 카드 (팀이 6팀 넘으면 두 줄로 나눈다)
   */
  layout?: TeamCardLayout
  /** 바깥 목록에 붙일 클래스 */
  className?: string
}

/** 모양별 목록 간격과 카드 최소 너비 (위쪽 여백은 1위 모자·차례 표시가 카드 위로 튀어나오는 자리) */
const LIST: Record<TeamCardLayout, { list: string; min: string }> = {
  card: { list: 'gap-x-4 gap-y-7 pt-6 2xl:gap-x-6', min: '12.5rem' },
  compact: { list: 'gap-x-3 gap-y-5 pt-4', min: '9.5rem' },
  inline: { list: 'gap-x-4 gap-y-7 pt-6', min: '12.5rem' },
  tv: { list: 'gap-x-[1.2vw] gap-y-[3.4vh] pt-[3vh]', min: '0px' },
}

/**
 * 팀 점수판. 점수가 바뀌면 숫자가 세어 올라가고 "+300" 팝업이 뜬다.
 * 1위 팀(점수 0 초과)은 산타 모자 + 골드 테두리, 칸을 고를 팀은 "차례" 표시.
 */

export function Scoreboard({ editable = false, layout = 'card', className = '' }: ScoreboardProps) {
  const teams = useLibrary((s) => s.teams)
  const target = useLibrary((s) => s.settings.targetScore)
  const scores = useGame((s) => s.scores)
  const turnIndex = useGame((s) => s.turnIndex)
  const eventNonce = useGame((s) => s.lastScoreEvent?.nonce ?? null)
  const eventTeamId = useGame((s) => s.lastScoreEvent?.teamId ?? null)
  const eventDelta = useGame((s) => s.lastScoreEvent?.delta ?? 0)

  const leaders = useMemo(() => leaderIds(teams, scores), [teams, scores])
  const turnId = turnTeam(teams, turnIndex)?.id ?? null

  /* 새 점수 이벤트만 팝업으로 띄운다 (마운트 때 이미 있던 이벤트는 다시 안 띄움) */
  const seenNonce = useRef(eventNonce)
  const [pops, setPops] = useState<ScorePopItem[]>([])
  useEffect(() => {
    if (eventNonce == null) {
      // 새 게임: 번호가 1부터 다시 시작하므로 기억을 비운다
      seenNonce.current = null
      return
    }
    if (eventTeamId == null || eventNonce === seenNonce.current) return
    seenNonce.current = eventNonce
    setPops((list) => [...list.slice(-3), { id: eventNonce, teamId: eventTeamId, delta: eventDelta }])
  }, [eventNonce, eventTeamId, eventDelta])

  const removePop = useCallback((id: number) => {
    setPops((list) => list.filter((p) => p.id !== id))
  }, [])

  const latest = pops[pops.length - 1]
  const latestTeam = latest ? teams.find((t) => t.id === latest.teamId) : undefined
  const announcement = latest && latestTeam ? `${latestTeam.name} ${signedPoints(latest.delta)}점` : ''

  if (!teams.length) return null

  const look = LIST[layout]
  // TV: 한 줄에 최대 6팀, 넘으면 두 줄로 고르게 나눈다 (화면 높이를 예측할 수 있게)
  const columns =
    layout === 'tv'
      ? `repeat(${teams.length <= 6 ? teams.length : Math.ceil(teams.length / 2)}, minmax(0, 1fr))`
      : `repeat(auto-fit, minmax(min(100%, ${look.min}), 1fr))`

  return (
    <div className={className}>
      <ul
        aria-label="팀 점수"
        className={`grid ${look.list}`}
        style={{ gridTemplateColumns: columns }}
      >
        {teams.map((team) => (
          <li key={team.id} className="min-w-0">
            <TeamCard
              team={team}
              score={scores[team.id] ?? 0}
              target={target}
              leader={leaders.has(team.id)}
              isTurn={team.id === turnId}
              editable={editable}
              layout={layout}
              pops={pops.filter((p) => p.teamId === team.id)}
              onPopDone={removePop}
            />
          </li>
        ))}
      </ul>
      <p className="sr-only-text" aria-live="polite">
        {announcement}
      </p>
    </div>
  )
}
