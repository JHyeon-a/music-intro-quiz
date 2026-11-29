type LinkState = 'off' | 'waiting' | 'ready'

const LABEL: Record<LinkState, string> = {
  off: '연결 안 됨',
  waiting: '연결됨 · 클릭 대기',
  ready: '준비 완료',
}

const DOT: Record<LinkState, string> = {
  off: 'bg-berry-300',
  waiting: 'bg-gold-400 animate-blink',
  ready: 'bg-pine-300',
}

const FRAME: Record<LinkState, string> = {
  off: 'px-frame-mist text-mist-300',
  waiting: '[--px-c:var(--color-gold-400)] text-cream',
  ready: '[--px-c:var(--color-pine-300)] text-cream',
}

/** 진행자 화면 위쪽: 게임 화면(TV) 창과의 연결 상태 */
export function ConnectionPill({ connected, armed }: { connected: boolean; armed: boolean }) {
  const state: LinkState = !connected ? 'off' : armed ? 'ready' : 'waiting'
  return (
    <p
      role="status"
      aria-live="polite"
      className={`px-frame px-frame-thin inline-flex min-h-9 items-center gap-2.5 bg-night-800 px-3 font-pixel pixel-crisp text-sm leading-none ${FRAME[state]}`}
    >
      <span className="sr-only-text">게임 화면 연결 상태:</span>
      <span aria-hidden className={`size-2.5 shrink-0 ${DOT[state]}`} />
      {LABEL[state]}
    </p>
  )
}
