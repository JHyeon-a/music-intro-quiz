import type { ReactNode } from 'react'
import { NightSky } from '../fx'
import { useUi, type View } from '../../store/ui'
import { playSfx } from '../../lib/sfx'
import { PixelButton } from './Button'

export interface ScreenShellProps {
  /** 화면 제목 (픽셀 폰트) */
  title: string
  /** 제목 위 작은 영문 라벨 */
  eyebrow?: string
  /** 제목 왼쪽 아이콘 (픽셀 그림 등) */
  icon?: ReactNode
  /** 뒤로 가기 버튼이 갈 화면 (기본 menu). null이면 버튼 없음. */
  backTo?: View | null
  backLabel?: string
  /** 제목 줄 오른쪽 버튼들 */
  actions?: ReactNode
  /** 본문 최대 너비 (기본 1200px) */
  maxWidth?: number
  /** 배경 전구 줄 (기본 true) */
  garland?: boolean
  children: ReactNode
}

/** 밤하늘 배경 + 제목 줄 + 본문. 메뉴 외의 일반 화면(곡 관리, 설정, 정답표)에서 쓴다. */
export function ScreenShell({
  title,
  eyebrow = 'CHRISTMAS EDITION',
  icon,
  backTo = 'menu',
  backLabel = '메뉴로',
  actions,
  maxWidth = 1200,
  garland = true,
  children,
}: ScreenShellProps) {
  const go = useUi((s) => s.go)
  return (
    <div className="relative min-h-dvh overflow-hidden bg-night-900 print:min-h-0 print:overflow-visible print:bg-white">
      <NightSky garland={garland} className="print:hidden" />
      <div className="relative z-10 mx-auto px-4 pb-16 pt-12 sm:px-8 print:p-0" style={{ maxWidth }}>
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 print:mb-4">
          <div className="flex items-center gap-4">
            <span className="print:hidden">{icon}</span>
            <div>
              <p className="text-xs font-medium tracking-[0.3em] text-gold-400 print:text-black">{eyebrow}</p>
              <h1 className="font-pixel pixel-crisp text-3xl leading-tight text-cream sm:text-4xl print:text-black">{title}</h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 print:hidden">
            {actions}
            {backTo && (
              <PixelButton
                size="sm"
                onClick={() => {
                  playSfx('select')
                  go(backTo)
                }}
              >
                ← {backLabel}
              </PixelButton>
            )}
          </div>
        </header>
        {children}
      </div>
    </div>
  )
}
