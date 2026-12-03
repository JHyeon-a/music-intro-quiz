import { ScreenShell } from '../../components/ui'
import { PixelSprite, SPRITES } from '../../components/pixel'
import { useGame } from '../../store/game'
import { CategoryPanel } from './CategoryPanel'
import { DangerPanel } from './DangerPanel'
import { ScoringPanel } from './ScoringPanel'
import { ScreenStylePanel } from './ScreenStylePanel'
import { SoundPanel } from './SoundPanel'
import { TeamsPanel } from './TeamsPanel'

/** 설정 화면: 팀, 장르·연도, 점수 규칙, 게임 화면 모양, 효과음, 초기화 */
export function SettingsScreen() {
  const gameActive = useGame((s) => s.active)

  return (
    <ScreenShell title="설정" eyebrow="SETTINGS" icon={<PixelSprite sprite={SPRITES.santa} scale={2} fps={2} />}>
      {gameActive && (
        <p className="px-frame px-frame-thin mb-8 bg-pine-700 px-4 py-3 text-sm leading-relaxed text-cream [--px-c:var(--color-pine-500)]">
          진행 중인 게임이 있어요. 여기서 바꾼 내용은 이어서 하는 게임에도 바로 반영돼요.
        </p>
      )}
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-8">
          <TeamsPanel />
          <ScoringPanel />
          <ScreenStylePanel />
          <SoundPanel />
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          <CategoryPanel kind="genres" />
          <CategoryPanel kind="eras" />
          <DangerPanel />
        </div>
      </div>
    </ScreenShell>
  )
}
