import { useId } from 'react'
import { PixelSprite, SPRITES } from '../../../components/pixel'
import { PixelButton } from '../../../components/ui'
import { playSfx } from '../../../lib/sfx'
import { useUi } from '../../../store/ui'

/** 등록된 곡이 하나도 없을 때. overlay면 무대 위에 어둡게 덮어 띄운다 (마켓 모양). */
export function EmptyLibrary({ overlay = false }: { overlay?: boolean }) {
  const go = useUi((s) => s.go)
  const titleId = useId()
  const card = (
    <section
      aria-labelledby={titleId}
      className={`px-frame px-frame-soft flex w-full max-w-xl flex-col items-center gap-5 bg-night-800 px-6 py-10 text-center sm:px-10 ${
        overlay ? '' : 'mx-auto mt-4'
      }`}
    >
      <PixelSprite sprite={SPRITES.snowman} scale={5} className="animate-bob motion-reduce:animate-none" />
      <h2 id={titleId} className="font-pixel pixel-crisp text-2xl text-cream">
        아직 등록된 곡이 없어요
      </h2>
      <p className="text-mist-300">곡 관리에서 장르·연도별로 유튜브 링크를 넣으면 게임판이 채워져요.</p>
      <PixelButton
        variant="gold"
        size="lg"
        onClick={() => {
          playSfx('select')
          go('songs')
        }}
      >
        곡 관리로 가기
      </PixelButton>
    </section>
  )
  if (!overlay) return card
  return <div className="absolute inset-0 z-25 flex items-center justify-center bg-night-950/60 p-4">{card}</div>
}
