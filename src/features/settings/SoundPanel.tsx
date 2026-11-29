import { PixelPanel } from '../../components/ui'
import { PixelSprite, SPRITES } from '../../components/pixel'
import { playSfx } from '../../lib/sfx'
import { useUi } from '../../store/ui'

/** 효과음 켜기/끄기 */
export function SoundPanel() {
  const soundOn = useUi((s) => s.soundOn)

  const toggle = () => {
    const next = !soundOn
    useUi.getState().setSound(next)
    // 켰을 때만 확인용으로 한 번 들려준다 (끈 직후에는 조용히)
    if (next) playSfx('select')
  }

  return (
    <PixelPanel title="효과음">
      <div className="flex items-center gap-5">
        <PixelSprite sprite={SPRITES.bell} scale={3} className={soundOn ? '' : 'opacity-40'} />
        <div className="min-w-0 flex-1">
          <button
            type="button"
            role="switch"
            aria-checked={soundOn}
            onClick={toggle}
            className="group flex min-h-11 items-center gap-4 py-1 text-left"
          >
            <span className="font-pixel pixel-crisp text-lg text-cream">효과음</span>
            <span
              aria-hidden="true"
              className={`px-frame px-frame-thin relative h-7 w-14 shrink-0 transition-colors duration-100 ${
                soundOn ? 'bg-pine-500 [--px-c:var(--color-pine-300)]' : 'bg-night-900 px-frame-mist'
              } group-hover:[--px-c:var(--color-gold-400)]`}
            >
              <span
                className={`absolute top-1 left-1 size-5 transition-transform duration-100 motion-reduce:transition-none ${
                  soundOn ? 'translate-x-7 bg-gold-400' : 'translate-x-0 bg-night-300'
                }`}
              />
            </span>
            <span aria-hidden="true" className="font-pixel pixel-crisp w-10 text-sm text-mist-300">
              {soundOn ? '켜짐' : '꺼짐'}
            </span>
          </button>
          <p className="mt-1 text-sm leading-relaxed text-mist-300">
            버튼, 선물 열기, 정답 공개, 점수 소리를 들려줘요. 노래 소리는 그대로 나와요.
          </p>
        </div>
      </div>
    </PixelPanel>
  )
}
