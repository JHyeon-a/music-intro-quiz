import { NightSky } from '../../../components/fx'
import { PixelSprite, SPRITES } from '../../../components/pixel'
import { useLibrary } from '../../../store/library'
import { Board } from '../Board'
import { Scoreboard } from '../Scoreboard'
import { TurnBanner } from '../TurnBanner'
import { useScoreVisibility } from '../useScoreVisibility'
import { WinnerOverlay } from '../WinnerOverlay'
import { QuestionModal } from '../question/QuestionModal'
import { EndGameButton, LogButton, MenuButton, NewGameButton, UndoButton } from '../screen/GameActions'
import { GameTitle, TargetBadge } from '../screen/GameTitle'
import { clipSummary, formatScore } from '../screen/gameText'
import { useSongStock } from '../screen/useSongStock'
import { EmptyLibrary } from './EmptyLibrary'

/**
 * 한 화면 모드 · 클래식 모양. 밤하늘 배경에 메뉴줄, 점수판, 게임판.
 * 문제 창(QuestionModal)이 이 창의 유일한 플레이어 자리를 갖고 있으므로 항상 마운트해 둔다.
 * 게임판은 남은 높이를 채운다 (1280×800 이상이면 스크롤 없이 한 화면, 더 낮으면 페이지가 스크롤된다).
 */
export function ClassicGameScreen() {
  const { total, remaining } = useSongStock()

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-night-900">
      <NightSky garland />
      <div className="relative z-10 mx-auto flex w-full max-w-[1280px] flex-1 flex-col px-4 pb-6 pt-9 sm:px-8">
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <GameTitle />
          <div className="flex flex-wrap items-center gap-4">
            <TargetBadge />
            <TurnBanner editable />
          </div>
          <nav aria-label="게임 메뉴" className="flex flex-wrap items-center gap-3">
            <MenuButton />
            <UndoButton />
            <LogButton hideUnrevealed />
            <EndGameButton />
            <NewGameButton mode="single" />
          </nav>
        </header>

        <main className="mt-4 flex flex-1 flex-col gap-4">
          {total === 0 ? (
            <EmptyLibrary />
          ) : (
            <>
              <Scoreboard editable layout="inline" className="shrink-0" />
              <Board interactive fill />
              <BoardHint allUsed={remaining === 0} />
            </>
          )}
        </main>
      </div>

      <QuestionModal />
      <WinnerOverlay controls />
    </div>
  )
}

/** 게임판 아래 안내: 고르는 법 + 정답 점수 + 재생 버튼 길이 */
function BoardHint({ allUsed }: { allUsed: boolean }) {
  const clipSeconds = useLibrary((s) => s.settings.clipSeconds)
  const points = useLibrary((s) => s.settings.pointsPerAnswer)
  // 점수를 숨기는 중이면 정답 점수도 쓰지 않는다
  const showPoints = useScoreVisibility() === 'all'
  return (
    <div className="flex shrink-0 flex-col items-center gap-1.5 text-center">
      {allUsed ? (
        <p className="font-pixel pixel-crisp text-base text-gold-300" role="status">
          모든 곡이 나왔어요. 새 게임으로 다시 시작할 수 있어요.
        </p>
      ) : (
        <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-mist-300">
          <PixelSprite sprite={SPRITES.gift} scale={1} />
          <span>선물을 고르면 그 칸의 곡 중 하나가 랜덤으로 나와요</span>
          {showPoints && (
            <span className="whitespace-nowrap">
              <span aria-hidden className="text-mist-400">
                ·{' '}
              </span>
              정답 <span className="font-pixel pixel-crisp text-gold-300">{formatScore(points)}점</span>
            </span>
          )}
          <span className="whitespace-nowrap">
            <span aria-hidden className="text-mist-400">
              ·{' '}
            </span>
            <span className="font-pixel pixel-crisp text-gold-300">{clipSummary(clipSeconds)}</span> 듣기
          </span>
        </p>
      )}
      <p className="text-xs text-mist-400">정답표 번호로 정답을 확인하세요</p>
    </div>
  )
}
