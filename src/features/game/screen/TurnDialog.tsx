import { Dialog, PixelButton } from '../../../components/ui'
import { PixelSprite, SPRITES } from '../../../components/pixel'
import { playSfx } from '../../../lib/sfx'
import { useGame } from '../../../store/game'
import { scoreOf, turnTeam } from '../../../store/gameLogic'
import { useLibrary } from '../../../store/library'
import { toast } from '../../../store/ui'
import { ICON_DOWN, ICON_UP } from '../../settings/icons'
import { IconButton } from '../../settings/parts'
import { useScoreVisibility } from '../useScoreVisibility'
import { formatScore } from './gameText'

export interface TurnDialogProps {
  open: boolean
  onClose: () => void
}

/**
 * 차례 정하기: 칸을 고를 팀을 직접 고르고, 차례가 도는 순서(팀 순서)도 바꾼다.
 * 게임 중 언제든 쓸 수 있고, 차례 바꾸기는 되돌리기로 되돌릴 수 있다.
 */
export function TurnDialog({ open, onClose }: TurnDialogProps) {
  const teams = useLibrary((s) => s.teams)
  const scores = useGame((s) => s.scores)
  const turnIndex = useGame((s) => s.turnIndex)
  // 한 화면 모드에서 점수를 숨기는 중이면 이 창에도 점수를 쓰지 않는다
  const showScores = useScoreVisibility() === 'all'
  const current = turnTeam(teams, turnIndex)

  const choose = (teamId: string, name: string) => {
    if (useGame.getState().setTurn(teamId)) {
      playSfx('select')
      toast(`${name} 차례로 바꿨어요`, 'success')
    }
    onClose()
  }

  const skip = () => {
    if (useGame.getState().skipTurn()) {
      playSfx('select')
      const g = useGame.getState()
      toast(`${turnTeam(useLibrary.getState().teams, g.turnIndex)?.name ?? '다음 팀'} 차례로 넘겼어요`, 'success')
    }
    onClose()
  }

  const move = (id: string, dir: -1 | 1) => {
    useLibrary.getState().moveTeam(id, dir)
    playSfx('select')
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="차례 정하기"
      description="칸을 고를 팀을 눌러 주세요. 화살표로 차례가 도는 순서도 바꿀 수 있어요."
      width={520}
      footer={
        <>
          <PixelButton onClick={onClose}>닫기</PixelButton>
          <PixelButton variant="gold" onClick={skip} disabled={teams.length < 2}>
            다음 팀으로 넘기기
          </PixelButton>
        </>
      }
    >
      <ol className="flex flex-col gap-3" aria-label="차례 순서">
        {teams.map((team, i) => {
          const isTurn = team.id === current?.id
          return (
            <li key={team.id} className="flex items-center gap-2">
              <span aria-hidden="true" className="w-6 shrink-0 text-center font-pixel pixel-crisp text-sm text-mist-300">
                {i + 1}
              </span>
              <button
                type="button"
                aria-pressed={isTurn}
                onClick={() => choose(team.id, team.name)}
                data-autofocus={isTurn ? '' : undefined}
                className={`px-frame flex min-h-12 min-w-0 flex-1 items-center gap-3 px-4 py-2 text-left transition-colors ${
                  isTurn
                    ? 'bg-berry-500 [--px-c:var(--color-gold-400)]'
                    : 'bg-night-700 px-frame-soft hover:bg-night-600 hover:[--px-c:var(--color-gold-400)]'
                }`}
              >
                {isTurn && <PixelSprite sprite={SPRITES.rudolphHead} scale={2} fps={2} />}
                <span className="min-w-0 flex-1 truncate font-pixel pixel-crisp text-lg text-cream">{team.name}</span>
                {showScores && (
                  <span className="shrink-0 font-pixel pixel-crisp text-sm text-mist-300">
                    {formatScore(scoreOf(scores, team.id))}점
                  </span>
                )}
                {isTurn && (
                  <span className="shrink-0 bg-night-950/40 px-1.5 py-1 font-pixel pixel-crisp text-[11px] leading-none text-gold-300">
                    지금 차례
                  </span>
                )}
              </button>
              <IconButton
                label={`${team.name} 순서 앞으로`}
                icon={ICON_UP}
                disabled={i === 0}
                onClick={() => move(team.id, -1)}
              />
              <IconButton
                label={`${team.name} 순서 뒤로`}
                icon={ICON_DOWN}
                disabled={i === teams.length - 1}
                onClick={() => move(team.id, 1)}
              />
            </li>
          )
        })}
      </ol>
      <p className="mt-4 text-sm leading-relaxed text-mist-300">
        맞힌 팀이 정해지면 차례는 이 순서대로 다음 팀으로 넘어가요. 바꾼 차례는 되돌리기로 되돌릴 수 있어요.
      </p>
    </Dialog>
  )
}
