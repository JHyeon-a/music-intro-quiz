import { useCallback, useMemo, useState } from 'react'
import type { Id } from '../../types'
import { useGame } from '../../store/game'
import { leaderIds, targetOf, turnTeam } from '../../store/gameLogic'
import { useLibrary } from '../../store/library'
import { signedPoints } from './board/format'
import { TeamCard, type ScorePopItem, type TeamCardLayout } from './board/TeamCard'
import { useScoreVisibility } from './useScoreVisibility'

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
 * 점수 공개 범위(useScoreVisibility)가 '1등만'이면 점수 대신 1위 표시만, '비공개'면 둘 다 숨긴다.
 */

const NO_LEADERS: ReadonlySet<Id> = new Set()

export function Scoreboard({ editable = false, layout = 'card', className = '' }: ScoreboardProps) {
  const teams = useLibrary((s) => s.teams)
  // 진행자가 끝내는 규칙이면 목표가 없다 (null: 목표까지 막대를 그리지 않는다)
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

  /*
   * 새 점수 이벤트만 팝업으로 띄운다 (마운트 때 이미 있던 이벤트는 다시 안 띄움. 새 게임이면 번호가 비었다가 1부터 다시).
   * 점수를 숨기는 동안 생긴 이벤트는 띄우지 않고, 공개 범위가 바뀌면 떠 있던 팝업도 지운다.
   */
  const [pops, setPops] = useState<ScorePopItem[]>([])
  const [seen, setSeen] = useState({ nonce: eventNonce, show: showScores })
  if (seen.nonce !== eventNonce || seen.show !== showScores) {
    // 그리는 중에 고치는 값이라 두 번 불려도 결과가 같게 (updater 대신 지금 값으로 계산)
    setSeen({ nonce: eventNonce, show: showScores })
    if (seen.show !== showScores) setPops([])
    else if (eventNonce != null && eventTeamId != null && showScores && !pops.some((p) => p.id === eventNonce)) {
      setPops([...pops.slice(-3), { id: eventNonce, teamId: eventTeamId, delta: eventDelta }])
    }
  }

  const removePop = useCallback((id: number) => {
    setPops((list) => list.filter((p) => p.id !== id))
  }, [])

  const shownPops = showScores ? pops : []
  const latest = shownPops[shownPops.length - 1]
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
              scoreShown={showScores}
              leader={leaders.has(team.id)}
              isTurn={team.id === turnId}
              editable={editable}
              layout={layout}
              pops={shownPops.filter((p) => p.teamId === team.id)}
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
