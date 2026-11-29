/** "2팀 차례" 표시 (임시) — 게임판 담당 작업에서 교체 */
export interface TurnBannerProps {
  size?: 'md' | 'lg'
}
export function TurnBanner(_props: TurnBannerProps) {
  return <span className="font-pixel">차례</span>
}
