/** 시작 화면 (임시) — 시작 화면 담당 작업에서 교체 */
export interface IntroScreenProps {
  /** START를 누르거나 건너뛰면 호출 → 메뉴로 */
  onDone: () => void
}
export function IntroScreen({ onDone }: IntroScreenProps) {
  return (
    <button type="button" onClick={onDone} className="grid min-h-dvh w-full place-items-center font-pixel text-4xl">
      PRESS START
    </button>
  )
}
