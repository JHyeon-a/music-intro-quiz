import { useRef } from 'react'
import { useGamePlayer } from '../../../sync/useGamePlayer'

/**
 * 게임용 유튜브 플레이어가 들어가는 자리.
 * - 한 창에 하나만 마운트할 것 (재생 명령을 받는 플레이어가 하나여야 한다)
 * - 게임 화면이 떠 있는 동안 계속 마운트해 둘 것 (문제 창을 닫아도 언마운트하지 말고 숨기기)
 * - 크기는 부모가 정한다 (보통 aspect-video 상자 안에 absolute inset-0)
 */
export function PlayerSlot({ className = 'absolute inset-0' }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useGamePlayer(ref)
  return <div ref={ref} className={className} />
}
