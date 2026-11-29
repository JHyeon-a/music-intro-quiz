import type { HTMLAttributes, ReactNode } from 'react'

export interface PixelPanelProps extends HTMLAttributes<HTMLElement> {
  /** soft: 은은한 골드 테두리(기본), gold: 진한 골드, mist: 회색 */
  tone?: 'soft' | 'gold' | 'mist'
  as?: 'section' | 'div' | 'aside' | 'article'
  title?: string
  /** 제목 오른쪽에 놓을 버튼 등 */
  actions?: ReactNode
  children?: ReactNode
}

/** 픽셀 테두리 패널 (짙은 남색 바탕). 테두리가 바깥으로 3px 나오므로 주변에 여백을 둘 것. */
export function PixelPanel({ tone = 'soft', as = 'section', title, actions, className = '', children, ...rest }: PixelPanelProps) {
  const Tag = as
  const frame = tone === 'gold' ? '' : tone === 'mist' ? 'px-frame-mist' : 'px-frame-soft'
  return (
    <Tag className={`px-frame ${frame} bg-night-800 p-5 sm:p-6 ${className}`} {...rest}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="font-pixel pixel-crisp text-xl text-gold-400">{title}</h2>}
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </Tag>
  )
}
