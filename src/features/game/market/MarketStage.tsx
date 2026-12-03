import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ART } from './assets'
import { STAGE_H, STAGE_W, stageScale } from './layout'
import { StageScaleContext } from './stageScale'
import './market.css'

interface Fit {
  scale: number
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
 * 640×360 무대를 부모 크기에 맞춰 키운다 (가로세로 비율 유지, 남는 곳은 흐린 배경).
 * 정수 배율에 가까우면 정수로 맞추고 위치도 정수 픽셀로 반올림해서 픽셀 그림이 번지지 않게 한다.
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
      const scale = stageScale(w, h)
      setFit({ scale, x: Math.round((w - STAGE_W * scale) / 2), y: Math.round((h - STAGE_H * scale) / 2) })
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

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
          transform: fit ? `translate(${fit.x}px, ${fit.y}px) scale(${fit.scale})` : undefined,
          visibility: fit ? undefined : 'hidden',
        }}
      >
        <StageScaleContext.Provider value={fit?.scale ?? 1}>{children}</StageScaleContext.Provider>
      </div>
    </div>
  )
}
