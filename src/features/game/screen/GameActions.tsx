import { useState } from 'react'
import type { GameMode } from '../../../types'
import { ConfirmDialog, PixelButton, type ButtonSize } from '../../../components/ui'
import { playSfx } from '../../../lib/sfx'
import { useGame } from '../../../store/game'
import { leaderIds, scoreOf } from '../../../store/gameLogic'
import { useLibrary } from '../../../store/library'
import { toast, useUi } from '../../../store/ui'
import { useScoreVisibility } from '../useScoreVisibility'
import { restartGame, undoLast } from './gameCommands'
import { formatScore } from './gameText'

interface ActionProps {
  size?: ButtonSize
  className?: string
}

/** 메뉴로 (게임은 그대로 남아서 메뉴의 "이어하기"로 돌아올 수 있다) */
export function MenuButton({ size = 'md', className }: ActionProps) {
  const go = useUi((s) => s.go)
  return (
    <PixelButton
      size={size}
      className={className}
      onClick={() => {
        playSfx('select')
        useGame.getState().stopPlayback()
        go('menu')
      }}
    >
      메뉴
    </PixelButton>
  )
}

/** 마지막으로 한 일 되돌리기 (칸 열기·곡 뽑기·정답 처리·점수 조정 등) */
export function UndoButton({ size = 'md', className }: ActionProps) {
  return (
    <PixelButton size={size} className={className} onClick={undoLast}>
      되돌리기
    </PixelButton>
  )
}

const KEEP_GOING = "우승 화면에서 '계속하기'를 누르면 이어서 할 수 있어요."

/** 게임 끝내기 확인 창 설명: 점수를 보여 주는 창이면 누가 우승하는지(동점이면 공동 우승)까지 알려 준다 */
function endGameDescription(names: string[], score: number, showScores: boolean): string {
  if (!showScores || !names.length) return `지금 1등인 팀 우승으로 끝나요. 1등이 동점이면 공동 우승이에요. ${KEEP_GOING}`
  const who = `${names.join('·')}(${formatScore(score)}점)`
  if (names.length === 1) return `지금 1등인 ${who} 우승으로 끝나요. ${KEEP_GOING}`
  return `1등이 동점이라 ${who} 공동 우승으로 끝나요. ${KEEP_GOING}`
}

/**
 * 게임 끝내기 (확인 창을 거친다): 지금 1등(동점이면 모두)을 우승으로 우승 화면을 띄운다.
 * 우승 조건이 '진행자가 끝낼 때'면 게임을 끝내는 유일한 방법이라 눈에 띄게, 목표 점수 규칙에서도 쓸 수 있다.
 */
export function EndGameButton({ size = 'md', className }: ActionProps) {
  const [open, setOpen] = useState(false)
  const hostRule = useLibrary((s) => s.settings.winRule === 'host')
  const teams = useLibrary((s) => s.teams)
  const scores = useGame((s) => s.scores)
  // 한 화면 모드에서 점수를 숨기는 중이면 확인 창에도 누가 1등인지 쓰지 않는다 (진행자 화면은 늘 보여 준다)
  const showScores = useScoreVisibility() === 'all'
  const leaders = [...leaderIds(teams, scores)]
  const names = leaders.map((id) => teams.find((t) => t.id === id)?.name ?? '')

  const ask = () => {
    const g = useGame.getState()
    if (g.current) {
      playSfx('error')
      toast('문제를 마친 뒤에 끝낼 수 있어요')
      return
    }
    if (!leaders.length) {
      playSfx('error')
      toast('아직 점수를 딴 팀이 없어요')
      return
    }
    playSfx('select')
    setOpen(true)
  }

  const end = () => {
    if (useGame.getState().finishGame()) return
    playSfx('error')
    toast('지금은 게임을 끝낼 수 없어요')
  }

  return (
    <>
      <PixelButton
        size={size}
        variant={hostRule ? 'pine' : 'night'}
        className={className}
        aria-haspopup="dialog"
        onClick={ask}
      >
        게임 끝내기
      </PixelButton>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={end}
        title="게임을 끝낼까요?"
        description={endGameDescription(names, leaders.length ? scoreOf(scores, leaders[0]) : 0, showScores)}
        confirmLabel="끝내기"
      />
    </>
  )
}

/** 새 게임 (확인 창을 거친다) */
export function NewGameButton({ mode, size = 'md', className }: ActionProps & { mode: GameMode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <PixelButton
        size={size}
        variant="berry"
        className={className}
        aria-haspopup="dialog"
        onClick={() => {
          playSfx('select')
          setOpen(true)
        }}
      >
        새 게임
      </PixelButton>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={() => restartGame(mode)}
        title="새 게임을 시작할까요?"
        description="지금 점수와 진행 상황이 모두 지워져요. 등록한 곡과 팀은 그대로예요."
        confirmLabel="새로 시작"
        danger
      />
    </>
  )
}
