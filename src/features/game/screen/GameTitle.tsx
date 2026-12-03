import { PixelSprite, SPRITES } from '../../../components/pixel'
import { useLibrary } from '../../../store/library'
import { formatScore } from './gameText'

export interface GameTitleProps {
  /** lg: 게임 화면 창(TV)처럼 멀리서 보는 화면. 크기가 화면 높이(vh)를 따라간다. */
  size?: 'md' | 'lg'
  eyebrow?: string
  title?: string
}

/** 작은 트리 + "CHRISTMAS EDITION" + "인트로 퀴즈" */
export function GameTitle({ size = 'md', eyebrow = 'CHRISTMAS EDITION', title = '인트로 퀴즈' }: GameTitleProps) {
  const lg = size === 'lg'
  return (
    <div className={`flex items-center ${lg ? 'gap-[1.2vw]' : 'gap-3'}`}>
      <PixelSprite sprite={SPRITES.tree} scale={lg ? 3 : 2} fps={2} className={lg ? 'h-[9vh] w-auto' : undefined} />
      <div>
        <p
          className={`font-medium text-gold-400 ${
            lg ? 'text-[length:clamp(0.75rem,1.8vh,1.375rem)] tracking-[0.35em]' : 'text-xs tracking-[0.3em]'
          }`}
        >
          {eyebrow}
        </p>
        <h1
          className={`font-pixel pixel-crisp leading-tight text-cream ${
            lg ? 'text-[length:clamp(2rem,5.6vh,4.25rem)]' : 'text-3xl sm:text-4xl'
          }`}
        >
          {title}
        </h1>
      </div>
    </div>
  )
}

/** "목표 1,000점" (우승 조건이 '진행자가 끝낼 때'면 목표가 없어서 안 보인다) */
export function TargetBadge({ size = 'md' }: { size?: 'md' | 'lg' }) {
  const target = useLibrary((s) => s.settings.targetScore)
  const hostRule = useLibrary((s) => s.settings.winRule === 'host')
  const lg = size === 'lg'
  if (hostRule) return null
  return (
    <p
      className={`px-frame px-frame-soft inline-flex items-center bg-night-800 font-pixel pixel-crisp leading-none ${
        lg
          ? 'shrink-0 gap-[0.7vw] px-[1.3vw] py-[1.5vh] text-[length:clamp(1.25rem,3.3vh,2.5rem)]'
          : 'gap-2 px-3 py-2.5 text-sm'
      }`}
    >
      <PixelSprite sprite={SPRITES.star} scale={lg ? 2 : 1} className={lg ? 'h-[3.3vh] w-auto' : undefined} />
      <span className="text-mist-300">목표</span>
      <span className="text-gold-300">{formatScore(target)}점</span>
    </p>
  )
}
