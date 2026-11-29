import { useRef, useState, type RefObject } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import type { Team } from '../../types'
import { ConfirmDialog, PixelButton, PixelPanel, inputClass } from '../../components/ui'
import { PixelSprite } from '../../components/pixel'
import { playSfx } from '../../lib/sfx'
import { useGame } from '../../store/game'
import { useLibrary } from '../../store/library'
import { toast } from '../../store/ui'
import { focusAfterRemoval, formatNumber, tidy, useAnnouncer } from './helpers'
import { ICON_DOWN, ICON_PLUS, ICON_TRASH, ICON_UP } from './icons'
import { CountBadge, IconButton, LiveRegion, PanelNote } from './parts'

const MAX_TEAMS = 12
const NAME_MAX = 20

interface TeamRowProps {
  team: Team
  index: number
  count: number
  /** 진행 중인 게임의 점수 (게임이 없으면 null) */
  score: number | null
  autoFocusRef: RefObject<string | null>
  onMove: (team: Team, dir: -1 | 1) => void
  onRemove: (team: Team, index: number) => void
}

function TeamRow({ team, index, count, score, autoFocusRef, onMove, onRemove }: TeamRowProps) {
  const reduce = useReducedMotion()
  /** 고치는 중인 이름 (null이면 저장된 이름을 보여준다). 칸을 벗어날 때만 저장한다. */
  const [draft, setDraft] = useState<string | null>(null)
  const cancelled = useRef(false)
  const fallbackName = `${index + 1}팀`

  /** 공백을 정리해 저장한다. 비어 있으면 원래 이름을 그대로 둔다. */
  const commit = (value: string) => {
    setDraft(null)
    const next = tidy(value) || team.name || fallbackName
    if (next !== team.name) useLibrary.getState().renameTeam(team.id, next)
  }

  return (
    <motion.li
      layout={reduce ? false : 'position'}
      transition={{ duration: 0.16 }}
      className="flex flex-wrap items-center justify-end gap-2 sm:flex-nowrap"
    >
      {/* 좁은 화면에서는 이름 칸이 한 줄을 다 쓰고, 버튼은 아랫줄 오른쪽으로 내려간다 */}
      <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto sm:flex-1">
        <span className="font-pixel pixel-crisp w-5 shrink-0 text-center text-mist-300" aria-hidden="true">
          {index + 1}
        </span>
        <div className="relative min-w-0 flex-1">
          <input
            ref={(el) => {
              if (el && autoFocusRef.current === team.id) {
                autoFocusRef.current = null
                el.focus()
                el.select()
              }
            }}
            type="text"
            className={`${inputClass} ${score ? 'pr-20' : ''}`}
            value={draft ?? team.name}
            maxLength={NAME_MAX}
            aria-label={`${index + 1}번째 팀 이름`}
            autoComplete="off"
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => {
              if (cancelled.current) {
                cancelled.current = false
                commit(team.name)
                return
              }
              commit(draft ?? team.name)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                e.currentTarget.blur()
              } else if (e.key === 'Escape') {
                e.preventDefault()
                cancelled.current = true
                e.currentTarget.blur()
              }
            }}
          />
          {score ? (
            <span className="font-pixel pixel-crisp pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gold-400">
              {formatNumber(score)}점
            </span>
          ) : null}
        </div>
      </div>
      <IconButton
        label={`${team.name || fallbackName} 위로 옮기기`}
        icon={ICON_UP}
        disabled={index === 0}
        onClick={() => onMove(team, -1)}
      />
      <IconButton
        label={`${team.name || fallbackName} 아래로 옮기기`}
        icon={ICON_DOWN}
        disabled={index === count - 1}
        onClick={() => onMove(team, 1)}
      />
      <IconButton
        label={`${team.name || fallbackName} 삭제`}
        icon={ICON_TRASH}
        tone="danger"
        disabled={count <= 1}
        data-team-delete=""
        onClick={() => onRemove(team, index)}
      />
    </motion.li>
  )
}

/** 팀 이름·순서·추가·삭제 */
export function TeamsPanel() {
  const teams = useLibrary((s) => s.teams)
  const gameActive = useGame((s) => s.active)
  const scores = useGame((s) => s.scores)
  const [pending, setPending] = useState<{ team: Team; index: number; score: number } | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [message, announce] = useAnnouncer()
  const listRef = useRef<HTMLOListElement>(null)
  const addWrapRef = useRef<HTMLDivElement>(null)
  const autoFocusRef = useRef<string | null>(null)
  const full = teams.length >= MAX_TEAMS

  const scoreOf = (team: Team) => (gameActive ? (scores[team.id] ?? 0) : 0)

  const add = () => {
    const lib = useLibrary.getState()
    if (lib.teams.length >= MAX_TEAMS) return
    lib.addTeam()
    const next = useLibrary.getState().teams
    const added = next[next.length - 1]
    autoFocusRef.current = added?.id ?? null
    playSfx('select')
    if (added) announce(`${added.name}을 추가했어요. 이름을 바로 입력할 수 있어요.`)
  }

  const remove = (team: Team, index: number) => {
    useLibrary.getState().removeTeam(team.id)
    toast('팀을 삭제했어요')
    focusAfterRemoval(listRef.current, '[data-team-delete]', index, () => addWrapRef.current?.querySelector('button'))
  }

  const requestRemove = (team: Team, index: number) => {
    if (useLibrary.getState().teams.length <= 1) return
    const score = scoreOf(team)
    if (score !== 0) {
      setPending({ team, index, score })
      setConfirmOpen(true)
    } else {
      remove(team, index)
    }
  }

  const move = (team: Team, dir: -1 | 1) => {
    const lib = useLibrary.getState()
    lib.moveTeam(team.id, dir)
    const pos = useLibrary.getState().teams.findIndex((t) => t.id === team.id)
    announce(`${team.name}, ${pos + 1}번째로 옮겼어요`)
  }

  return (
    <PixelPanel title="팀" actions={<CountBadge count={teams.length} max={MAX_TEAMS} />}>
      <PanelNote className="mb-4">이 순서대로 칸을 고를 차례가 돌아가요.</PanelNote>
      <ol ref={listRef} className="flex flex-col gap-3">
        {teams.map((team, i) => (
          <TeamRow
            key={team.id}
            team={team}
            index={i}
            count={teams.length}
            score={gameActive ? scoreOf(team) : null}
            autoFocusRef={autoFocusRef}
            onMove={move}
            onRemove={requestRemove}
          />
        ))}
      </ol>
      <div ref={addWrapRef} className="mt-5 flex flex-wrap items-center gap-4">
        <PixelButton variant="pine" onClick={add} disabled={full}>
          <PixelSprite sprite={ICON_PLUS} scale={2} />
          팀 추가
        </PixelButton>
        {full && <PanelNote>팀은 {MAX_TEAMS}개까지 만들 수 있어요.</PanelNote>}
      </div>
      <LiveRegion message={message} />

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          if (pending) remove(pending.team, pending.index)
        }}
        danger
        title={pending ? `‘${pending.team.name}’ 삭제할까요?` : '팀을 삭제할까요?'}
        description={
          pending
            ? `진행 중인 게임에서 얻은 ${formatNumber(pending.score)}점도 함께 사라져요.`
            : undefined
        }
        confirmLabel="삭제"
      />
    </PixelPanel>
  )
}
