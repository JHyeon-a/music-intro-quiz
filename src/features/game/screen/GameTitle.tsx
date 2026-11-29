import { PixelSprite, SPRITES } from '../../../components/pixel'
import { useLibrary } from '../../../store/library'
import { formatScore } from './gameText'

export interface GameTitleProps {
  /** lg: 관객용 게임 화면(TV)처럼 멀리서 보는 화면 */
  size?: 'md' | 'lg'
  eyebrow?: string
  title?: string
}

/** 작은 트리 + "CHRISTMAS EDITION" + "인트로 퀴즈" */
export function GameTitle({ size = 'md', eyebrow = 'CHRISTMAS EDITION', title = '인트로 퀴즈' }: GameTitleProps) {
  const lg = size === 'lg'
  return (
    <div className={`flex items-center ${lg ? 'gap-5' : 'gap-3'}`}>
      <PixelSprite sprite={SPRITES.tree} scale={lg ? 3 : 2} fps={2} />
      <div>
        <p className={`font-medium text-gold-400 ${lg ? 'text-lg tracking-[0.35em]' : 'text-xs tracking-[0.3em]'}`}>
          {eyebrow}
        </p>
        <h1
          className={`font-pixel pixel-crisp leading-tight text-cream ${
            lg ? 'text-5xl xl:text-6xl' : 'text-3xl sm:text-4xl'
          }`}
        >
          {title}
        </h1>
      </div>
    </div>
  )
}

/** "목표 1,000점" */
export function TargetBadge({ size = 'md' }: { size?: 'md' | 'lg' }) {
  const target = useLibrary((s) => s.settings.targetScore)
  const lg = size === 'lg'
  return (
    <p
      className={`px-frame px-frame-soft inline-flex items-center bg-night-800 font-pixel pixel-crisp leading-none ${
        lg ? 'gap-3 px-6 py-4 text-3xl' : 'gap-2 px-3 py-2.5 text-sm'
      }`}
    >
      <PixelSprite sprite={SPRITES.star} scale={lg ? 2 : 1} />
      <span className="text-mist-300">목표</span>
      <span className="text-gold-300">{formatScore(target)}점</span>
    </p>
  )
}
