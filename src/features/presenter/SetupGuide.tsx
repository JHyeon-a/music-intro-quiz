import { useId, type ReactNode } from 'react'
import { PX, PixelSprite, SPRITES, type Sprite } from '../../components/pixel'
import { PixelButton } from '../../components/ui'

/** 완료한 단계에 붙이는 픽셀 체크 표시 7×6 */
const CHECK: Sprite = {
  w: 7,
  h: 6,
  palette: { C: PX.cream },
  frames: [['......C', '.....CC', 'C...CC.', 'CC.CC..', '.CCC...', '..C....']],
}

type StepStatus = 'done' | 'active' | 'todo'

interface StepProps {
  n: number
  title: string
  status: StepStatus
  children: ReactNode
  action?: ReactNode
}

const STEP_FRAME: Record<StepStatus, string> = {
  done: 'bg-night-700 [--px-c:var(--color-pine-300)]',
  active: 'bg-night-700 [--px-c:var(--color-gold-400)]',
  todo: 'bg-night-700/60 px-frame-mist',
}

const STEP_BADGE: Record<StepStatus, string> = {
  done: 'bg-pine-500 text-cream',
  active: 'bg-gold-400 text-night-900',
  todo: 'bg-night-500 text-mist-300',
}

function Step({ n, title, status, children, action }: StepProps) {
  return (
    <li className={`px-frame px-frame-thin flex flex-col gap-3 p-4 ${STEP_FRAME[status]}`}>
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className={`grid size-9 shrink-0 place-items-center font-pixel pixel-crisp text-lg leading-none ${STEP_BADGE[status]}`}
        >
          {status === 'done' ? <PixelSprite sprite={CHECK} scale={3} /> : n}
        </span>
        <h3 className="font-pixel pixel-crisp text-base leading-snug text-cream">
          {title}
          {status === 'done' && <span className="sr-only-text"> (완료)</span>}
        </h3>
      </div>
      <p className="text-sm leading-relaxed text-mist-300">{children}</p>
      {action && <div className="mt-auto pt-1">{action}</div>}
    </li>
  )
}

function Key({ children }: { children: ReactNode }) {
  return (
    <kbd className="px-frame px-frame-thin px-frame-mist mx-1 inline-block bg-night-900 px-1.5 py-px font-pixel pixel-crisp text-xs leading-tight text-cream">
      {children}
    </kbd>
  )
}

export interface SetupGuideProps {
  connected: boolean
  onOpen: () => void
}

/** 게임 화면(TV) 창이 아직 준비되지 않았을 때 보여 주는 3단계 안내 */
export function SetupGuide({ connected, onOpen }: SetupGuideProps) {
  const titleId = useId()
  const next: StepStatus = connected ? 'active' : 'todo'
  return (
    <section aria-labelledby={titleId} className="px-frame bg-night-800 p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <PixelSprite sprite={SPRITES.sleigh} scale={2} />
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="font-pixel pixel-crisp text-xl text-gold-300">
            TV에 게임 화면 띄우기
          </h2>
          <p className="mt-1 text-sm text-mist-300">
            게임판·문제·음악은 게임 화면(TV)에서, 정답과 진행 버튼은 이 노트북 화면에서 다뤄요.
          </p>
        </div>
      </div>
      <ol className="mt-5 grid gap-5 md:grid-cols-3">
        <Step
          n={1}
          title="게임 화면 열기"
          status={connected ? 'done' : 'active'}
          action={
            !connected && (
              <PixelButton variant="gold" onClick={onOpen}>
                게임 화면 열기
              </PixelButton>
            )
          }
        >
          새 창으로 열려요. 팝업이 막히면 주소창 오른쪽에서 허용해 주세요.
        </Step>
        <Step n={2} title="그 창을 TV·모니터로 옮기기" status={next}>
          창을 TV나 모니터 쪽으로 끌어다 놓아요. Windows는{' '}
          <Key>Win</Key>+<Key>P</Key>에서 &lsquo;확장&rsquo;을 고르면 돼요.
        </Step>
        <Step n={3} title="그 창을 한 번 클릭하기" status={next}>
          전체 화면이 되고 음악을 재생할 준비가 돼요. 브라우저는 한 번 클릭한 창에서만 소리를 내 줘요.
        </Step>
      </ol>
    </section>
  )
}

/** BroadcastChannel이 없는 브라우저 */
export function SyncUnsupported({ onSingle }: { onSingle: () => void }) {
  const titleId = useId()
  return (
    <section
      aria-labelledby={titleId}
      className="px-frame px-frame-berry flex flex-wrap items-center gap-x-5 gap-y-4 bg-night-800 p-5 sm:p-6"
    >
      <PixelSprite sprite={SPRITES.snowman} scale={3} />
      <div className="min-w-0 flex-1">
        <h2 id={titleId} className="font-pixel pixel-crisp text-xl text-cream">
          이 브라우저는 두 창 연결을 지원하지 않아요
        </h2>
        <p className="mt-1 text-sm text-mist-300">
          진행자 화면은 Chrome이나 Edge 최신 버전에서 쓸 수 있어요. 지금은 한 화면 모드로 진행해 주세요.
        </p>
      </div>
      <PixelButton variant="gold" onClick={onSingle}>
        한 화면 모드로
      </PixelButton>
    </section>
  )
}
