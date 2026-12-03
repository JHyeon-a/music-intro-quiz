import { useId, useState, type ReactNode } from 'react'
import { PixelSprite, SPRITES } from '../../components/pixel'
import { PixelButton } from '../../components/ui'
import { playSfx } from '../../lib/sfx'
import { useGame } from '../../store/game'
import { turnTeam } from '../../store/gameLogic'
import { useLibrary } from '../../store/library'
import { useUi } from '../../store/ui'
import { clipSummary, formatScore } from '../game/screen/gameText'
import { TurnDialog } from '../game/screen/TurnDialog'
import { useSongStock } from '../game/screen/useSongStock'

function Tip({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden className="mt-[0.45em] size-1.5 shrink-0 bg-gold-400" />
      <span>{children}</span>
    </li>
  )
}

/** 진행자 화면 오른쪽 (열린 문제가 없을 때): 다음 차례 + 진행 팁 */
export function NextTurnPanel() {
  const teams = useLibrary((s) => s.teams)
  const clipSeconds = useLibrary((s) => s.settings.clipSeconds)
  const points = useLibrary((s) => s.settings.pointsPerAnswer)
  const hostRule = useLibrary((s) => s.settings.winRule === 'host')
  const turnIndex = useGame((s) => s.turnIndex)
  const go = useUi((s) => s.go)
  const { total, remaining } = useSongStock()
  const team = turnTeam(teams, turnIndex)
  const tipsId = useId()
  const [turnOpen, setTurnOpen] = useState(false)

  let note: ReactNode = '이 팀이 고른 칸을 왼쪽 게임판에서 눌러 주세요.'
  if (total === 0) note = '등록된 곡이 없어요. 곡 관리에서 먼저 곡을 추가해 주세요.'
  else if (remaining === 0) note = '모든 곡이 나왔어요. 새 게임으로 다시 시작할 수 있어요.'

  return (
    <>
      <section className="px-frame bg-night-800 p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <PixelSprite sprite={SPRITES.santa} scale={3} fps={2} />
          <div className="min-w-0" aria-live="polite" aria-atomic="true">
            <p className="font-pixel pixel-crisp text-sm text-mist-300">다음</p>
            <p className="font-pixel pixel-crisp text-3xl leading-tight break-keep">
              <span className="text-gold-300">{team?.name ?? '팀 없음'}</span> <span className="text-cream">차례</span>
            </p>
          </div>
        </div>
        <p className="mt-4 text-sm text-mist-300">{note}</p>
        {teams.length > 1 && (
          <PixelButton
            size="sm"
            className="mt-4"
            aria-haspopup="dialog"
            onClick={() => {
              playSfx('select')
              setTurnOpen(true)
            }}
          >
            차례 바꾸기
          </PixelButton>
        )}
        <TurnDialog open={turnOpen} onClose={() => setTurnOpen(false)} />
        {total === 0 && (
          <PixelButton
            variant="gold"
            className="mt-4"
            onClick={() => {
              playSfx('select')
              go('songs')
            }}
          >
            곡 관리로 가기
          </PixelButton>
        )}
      </section>

      <section aria-labelledby={tipsId} className="px-frame px-frame-soft bg-night-800 p-5 sm:p-6">
        <h2 id={tipsId} className="font-pixel pixel-crisp text-lg text-gold-400">
          진행 팁
        </h2>
        <ul className="mt-4 flex flex-col gap-3 text-sm leading-relaxed text-mist-300">
          <Tip>칸을 누르면 게임 화면(TV)에 문제가 떠요. 정답은 이 화면에만 보여요.</Tip>
          <Tip>
            곡이 여러 개인 칸은 TV에서 공을 뽑아 정해요. 기다리기 싫으면 건너뛰기나 Space를 눌러요. 다시 뽑으려면
            ‘랜덤 뽑기’를 눌러요 (아직 안 들려준 곡이면 지금 곡도 다시 나올 수 있어요).
          </Tip>
          <Tip>
            재생 버튼은 <span className="font-pixel pixel-crisp text-gold-300">{clipSummary(clipSeconds)}</span>이에요.
            몇 초를 듣고 맞혀도 정답은{' '}
            <span className="font-pixel pixel-crisp text-gold-300">{formatScore(points)}점</span>이에요.
          </Tip>
          <Tip>맞힌 팀을 고르면 점수와 차례가 바로 넘어가요. 누가 맞혔든 차례는 다음 팀으로 가요. 위쪽 차례 표시를 누르면 차례를 직접 바꿀 수 있어요.</Tip>
          <Tip>곡 관리에서 하이라이트를 넣어 둔 곡은 누가 맞히면 그 부분이 나와요. 결과는 ‘다음 문제’를 누를 때까지 그대로 있어요.</Tip>
          <Tip>실수는 위쪽 되돌리기로 한 단계씩 취소해요. 지난 문제는 기록에서 맞힌 팀을 바꾸거나 무효로 할 수 있어요.</Tip>
          <Tip>
            {hostRule
              ? '목표 점수가 없어요. 위쪽 ‘게임 끝내기’를 누르면 그때 1등이 우승해요 (동점이면 공동 우승).'
              : '목표 점수 전에 끝내려면 위쪽 ‘게임 끝내기’를 눌러요. 그때 1등이 우승해요 (동점이면 공동 우승).'}{' '}
            우승 화면의 ‘계속하기’로 이어서 할 수도 있어요.
          </Tip>
        </ul>
      </section>
    </>
  )
}
