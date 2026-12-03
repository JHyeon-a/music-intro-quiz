import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ART } from './assets'
import { STAGE_H, STAGE_W, stageFit } from './layout'
import { StageScaleContext } from './stageScale'
import './market.css'

interface Fit {
  sx: number
  sy: number
  x: number
  y: number
}

interface MarketStageProps {
  children: ReactNode
  className?: string
  /** 무대 바깥 여백에 흐리게 깔 그림 (기본: 게임판 배경) */
  backdrop?: string
}

/**
 * 640×360 무대를 부모 크기에 꽉 차게 키운다 (비율을 맞추지 않고, 창이 16:9가 아니면 가로나 세로로 늘어난다).
 */
export function MarketStage({ children, className = '', backdrop = ART.scene }: MarketStageProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState<Fit | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      const { sx, sy } = stageFit(w, h)
      setFit({ sx, sy, x: Math.round((w - STAGE_W * sx) / 2), y: Math.round((h - STAGE_H * sy) / 2) })
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const scale = useMemo(() => ({ x: fit?.sx ?? 1, y: fit?.sy ?? 1 }), [fit])

  return (
    <div ref={ref} className={`relative overflow-hidden bg-night-900 ${className}`}>
      {/* 무대 바깥 여백: 같은 그림을 흐리게 깔아 이어 보이게 */}
      <img
        src={backdrop}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full scale-110 object-cover opacity-60 blur-xl"
      />
      <div
        className="mk-stage"
        style={{
          transform: fit ? `translate(${fit.x}px, ${fit.y}px) scale(${fit.sx}, ${fit.sy})` : undefined,
          visibility: fit ? undefined : 'hidden',
        }}
      >
        <StageScaleContext.Provider value={scale}>{children}</StageScaleContext.Provider>
      </div>
    </div>
  )
}
