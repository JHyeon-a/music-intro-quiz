import { useCallback, useId, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from 'react'
import { ConfirmDialog, Dialog, PixelButton, TextField } from '../../components/ui'
import {
  cloudConfigProblem,
  codeProblem,
  isCryptoAvailable,
  loadLibrary,
  normalizeCode,
  passwordProblem,
  saveLibrary,
  type CloudPhase,
} from '../../lib/cloud'
import { playSfx } from '../../lib/sfx'
import { useGame } from '../../store/game'
import { emptyGame } from '../../store/gameLogic'
import { useLibrary } from '../../store/library'
import { toast, useUi } from '../../store/ui'
import { sendPlayback } from '../../sync/playback'
import type { Library } from '../../types'
import { CloudUnavailable, type UnavailableReason } from './CloudUnavailable'
import { readLastCode, rememberCode } from './lastCode'
import {
  CODE_ERRORS,
  PASSWORD_ERRORS,
  loadMessage,
  phaseLabel,
  saveMessage,
  type MessageTone,
  type StatusMessage,
} from './messages'
import { PasswordField, PasswordStrengthHint } from './PasswordField'

type Tab = 'save' | 'load'

const TABS: { id: Tab; label: string }[] = [
  { id: 'save', label: '저장하기' },
  { id: 'load', label: '불러오기' },
]

type FieldName = 'code' | 'password' | 'confirm'
type Errors = Partial<Record<FieldName, string>>

/** 확인 창에 띄울 일: 불러온 곡 세트(또는 이전 저장본)로 바꾸기 / 곡이 없는데 저장하기 / 이미 저장된 곡 세트 덮어쓰기 */
type Pending =
  | { kind: 'load'; library: Library; updatedAt?: string; previous: boolean }
  | { kind: 'saveEmpty' }
  | { kind: 'overwrite'; songs?: number; updatedAt?: string }

const KEPT_LOCAL = '곡 목록은 그대로 두었어요'
const KEPT_SERVER = '저장하지 않았어요. 서버의 곡 세트는 그대로예요.'

/** 환경 변수·보안 컨텍스트는 실행 중에 바뀌지 않는다 */
const CONFIG_PROBLEM = cloudConfigProblem()
const UNAVAILABLE: UnavailableReason | null = CONFIG_PROBLEM ?? (isCryptoAvailable() ? null : 'insecure')

const TONE_CLASS: Record<MessageTone, string> = {
  success: 'bg-pine-700 [--px-c:var(--color-pine-300)]',
  error: 'bg-berry-700 [--px-c:var(--color-berry-300)]',
  info: 'bg-night-700 px-frame-soft',
}

const formatSavedAt = (iso: string | undefined): string | null => {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

/** 지금 곡 목록 요약 (저장 탭) */
function LibrarySummary() {
  const songs = useLibrary((s) => s.songs.length)
  const teams = useLibrary((s) => s.teams.length)
  const genres = useLibrary((s) => s.settings.genres.length)
  const eras = useLibrary((s) => s.settings.eras.length)
  return (
    <div className="px-frame px-frame-thin px-frame-mist flex flex-wrap items-baseline gap-x-3 gap-y-1 bg-night-900 px-4 py-3 text-sm text-mist-300">
      <span>지금 곡 목록을 저장해요</span>
      <span className="font-pixel pixel-crisp text-cream">곡 {songs}개</span>
      <span>
        팀 {teams} · 장르 {genres} × 연도 {eras}
      </span>
    </div>
  )
}

/** 진행 중 표시: 깜빡이는 픽셀 세 개 (움직임 줄이기면 정지) */
function BusyDots() {
  return (
    <span className="inline-flex gap-1" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span key={i} className="inline-block size-1.5 animate-blink bg-current" style={{ animationDelay: `${i * 0.2}s` }} />
      ))}
    </span>
  )
}

/** 코드 + 비밀번호로 곡 세트 저장/불러오기 창. useUi의 cloudOpen으로 열고 닫는다. */
export function CloudDialog() {
  const open = useUi((s) => s.cloudOpen)
  const closeCloud = useUi((s) => s.closeCloud)
  const go = useUi((s) => s.go)
  const gameActive = useGame((s) => s.active)
  const localSongs = useLibrary((s) => s.songs.length)

  const [tab, setTab] = useState<Tab>('save')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [result, setResult] = useState<StatusMessage | null>(null)
  const [busy, setBusy] = useState<CloudPhase | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)

  /** 작업 번호: 창을 닫으면 올려서 늦게 도착한 결과를 무시한다 */
  const runRef = useRef(0)
  /** 확인 창에서 "바꾸기"를 눌렀는지 (닫힘 콜백에서 취소와 구분) */
  const confirmedRef = useRef(false)
  /** 확인 창을 취소했을 때 보여 줄 문구 (창을 열 때 정한다) */
  const cancelNoteRef = useRef(KEPT_LOCAL)
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({ save: null, load: null })

  const baseId = useId()
  const tabId = (t: Tab) => `${baseId}-tab-${t}`
  const panelId = `${baseId}-panel`

  // 창이 열릴 때마다 처음 상태로 (마지막에 쓴 코드만 미리 채운다)
  const [wasOpen, setWasOpen] = useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setTab('save')
      setCode(readLastCode())
      setPassword('')
      setConfirm('')
      setShowPassword(false)
      setErrors({})
      setResult(null)
      setBusy(null)
      setPending(null)
    }
  }

  // Dialog가 이 함수를 effect 의존성으로 쓰므로 항상 같은 함수여야 한다
  const handleClose = useCallback(() => {
    runRef.current++
    setBusy(null)
    setPassword('')
    setConfirm('')
    closeCloud()
  }, [closeCloud])

  const handleConfirmClose = useCallback(() => {
    setPending(null)
    if (!confirmedRef.current) setResult({ text: cancelNoteRef.current, tone: 'info' })
    confirmedRef.current = false
  }, [])

  const askConfirm = (next: Pending) => {
    cancelNoteRef.current = next.kind === 'overwrite' ? KEPT_SERVER : KEPT_LOCAL
    setPending(next)
  }

  const clearError = (field: FieldName) => {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev))
  }

  /* ---------------- 탭 ---------------- */

  const selectTab = (next: Tab, focus = false) => {
    if (busy) return
    if (next !== tab) {
      setTab(next)
      setErrors({})
      setResult(null)
      setConfirm('')
    }
    if (focus) tabRefs.current[next]?.focus()
  }

  const onTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const index = TABS.findIndex((t) => t.id === e.currentTarget.dataset.tab)
    let next = -1
    if (e.key === 'ArrowRight') next = (index + 1) % TABS.length
    else if (e.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = TABS.length - 1
    else if (e.key === 'Tab' && e.shiftKey && !e.defaultPrevented) {
      // 선택 안 된 탭(tabindex=-1)이 창의 맨 앞이면 Shift+Tab이 창 밖으로 새지 않게 맨 뒤로 보낸다
      const dialog = e.currentTarget.closest('[role="dialog"]')
      const tabbables = Array.from(
        dialog?.querySelectorAll<HTMLElement>('input,select,textarea,button,[href],[tabindex]') ?? [],
      ).filter((el) => el.tabIndex >= 0 && !el.hasAttribute('disabled'))
      if (tabbables[0] === e.currentTarget) {
        e.preventDefault()
        tabbables[tabbables.length - 1]?.focus()
      }
      return
    }
    if (next < 0) return
    e.preventDefault()
    selectTab(TABS[next].id, true)
  }

  /* ---------------- 저장·불러오기 ---------------- */

  const startRun = () => {
    const run = ++runRef.current
    setResult(null)
    setBusy('derive')
    return {
      isCurrent: () => runRef.current === run,
      onPhase: (phase: CloudPhase) => {
        if (runRef.current === run) setBusy(phase)
      },
    }
  }

  /** overwrite: 이미 저장된 곡 세트가 있어도 덮어쓴다 (확인 창에서 "덮어쓰기"를 누른 뒤) */
  const runSave = async (overwrite = false) => {
    const typedCode = code
    const { isCurrent, onPhase } = startRun()
    const res = await saveLibrary(typedCode, password, useLibrary.getState().snapshot(), { onPhase, overwrite })
    const message = saveMessage(res.status, res.retryAfterSec)
    const ok = res.status === 'created' || res.status === 'updated'
    if (ok) rememberCode(typedCode)
    if (!isCurrent()) {
      // 창을 닫은 뒤에 끝났으면 결과만 알림으로
      toast(message.text, ok ? 'success' : res.status === 'exists' ? 'info' : 'error')
      return
    }
    setBusy(null)
    if (res.status === 'exists') {
      // 같은 코드·비밀번호로 저장된 곡 세트가 있다: 덮어쓰기 전에 묻는다
      playSfx('select')
      askConfirm({ kind: 'overwrite', songs: res.existing?.songs, updatedAt: res.existing?.updatedAt })
      return
    }
    setResult(message)
    playSfx(ok ? 'coin' : 'error')
  }

  /** previous: 덮어쓰기 바로 전 저장본을 불러온다 */
  const runLoad = async (previous = false) => {
    const typedCode = code
    const { isCurrent, onPhase } = startRun()
    const res = await loadLibrary(typedCode, password, { onPhase, previous })
    if (!isCurrent()) return
    setBusy(null)
    if (res.status === 'ok' && res.library) {
      rememberCode(typedCode)
      playSfx('select')
      askConfirm({ kind: 'load', library: res.library, updatedAt: res.updatedAt, previous })
      return
    }
    setResult(loadMessage(res.status, res.retryAfterSec))
    playSfx('error')
  }

  const validate = (): Errors => {
    const next: Errors = {}
    const codeIssue = codeProblem(normalizeCode(code))
    if (codeIssue) next.code = CODE_ERRORS[codeIssue]
    const passwordIssue = passwordProblem(password)
    if (passwordIssue) next.password = PASSWORD_ERRORS[passwordIssue]
    if (tab === 'save' && !passwordIssue) {
      if (!confirm) next.confirm = '비밀번호를 한 번 더 입력해 주세요'
      else if (confirm !== password) next.confirm = '비밀번호가 서로 달라요'
    }
    return next
  }

  /** 입력을 검사한다. 틀린 칸이 있으면 첫 칸으로 포커스를 옮기고 false */
  const checkForm = (form: HTMLFormElement): boolean => {
    const next = validate()
    setErrors(next)
    const firstBad = (['code', 'password', 'confirm'] as const).find((f) => next[f])
    if (!firstBad) return true
    const field = form.elements.namedItem(firstBad)
    if (field instanceof HTMLInputElement) field.focus()
    playSfx('error')
    return false
  }

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (busy || !checkForm(e.currentTarget)) return
    if (tab === 'save') {
      // 새 기기에서 "불러오기" 대신 "저장"을 눌러 빈 목록으로 덮어쓰는 실수를 막는다
      if (useLibrary.getState().songs.length === 0) {
        playSfx('select')
        askConfirm({ kind: 'saveEmpty' })
        return
      }
      playSfx('select')
      void runSave()
    } else {
      playSfx('select')
      void runLoad()
    }
  }

  /** 불러오기 탭: 덮어쓰기 바로 전 저장본 불러오기 */
  const onLoadPrevious = (e: MouseEvent<HTMLButtonElement>) => {
    const form = e.currentTarget.form
    if (busy || !form || !checkForm(form)) return
    playSfx('select')
    void runLoad(true)
  }

  const onConfirm = () => {
    if (!pending) return
    confirmedRef.current = true
    if (pending.kind === 'saveEmpty' || pending.kind === 'overwrite') {
      void runSave(pending.kind === 'overwrite')
      return
    }
    const lib = pending.library
    sendPlayback({ type: 'pause' })
    useLibrary.getState().replaceLibrary(lib)
    useGame.setState({ ...emptyGame() })
    playSfx('coin')
    toast(`곡 세트를 불러왔어요 · 곡 ${lib.songs.length}개`, 'success')
    handleClose()
  }

  const goSongs = () => {
    handleClose()
    go('songs')
  }

  /* ---------------- 그리기 ---------------- */

  const savedAt = pending?.kind === 'load' || pending?.kind === 'overwrite' ? formatSavedAt(pending.updatedAt) : null
  const confirmCopy =
    pending?.kind === 'load'
      ? {
          title: pending.previous
            ? `지금 곡 목록을 이전 저장본(곡 ${pending.library.songs.length}개)으로 바꿀까요?`
            : `지금 곡 목록을 불러온 곡 세트(곡 ${pending.library.songs.length}개)로 바꿀까요?`,
          description: [
            savedAt ? `${savedAt}에 저장된 곡 세트예요.` : null,
            '지금 곡 목록과 팀·설정이 불러온 것으로 바뀌어요.',
            gameActive ? '진행 중인 게임은 처음부터 다시 시작해요.' : null,
          ]
            .filter(Boolean)
            .join(' '),
          confirmLabel: '바꾸기',
          danger: false,
        }
      : pending?.kind === 'overwrite'
        ? {
            title:
              pending.songs != null
                ? `이미 저장된 곡 세트(곡 ${pending.songs}개)를 덮어쓸까요?`
                : '이미 저장된 곡 세트를 덮어쓸까요?',
            description: [
              savedAt ? `이 코드에 ${savedAt}에 저장된 곡 세트가 있어요.` : '이 코드에 저장된 곡 세트가 있어요.',
              `지금 곡 목록(곡 ${localSongs}개)으로 바꿔 저장해요.`,
              '덮어쓰기 바로 전 세트는 "불러오기" 탭의 "이전 저장본 불러오기"로 되찾을 수 있어요.',
            ].join(' '),
            confirmLabel: '덮어쓰기',
            danger: true,
          }
        : {
            title: '곡 없이 저장할까요?',
            description:
              '지금 곡 목록에 곡이 하나도 없어요. 이 코드에 저장된 곡 세트가 있다면 빈 목록으로 덮어써져요. 다른 기기에서 만든 곡을 가져오려면 "불러오기"를 써 주세요.',
            confirmLabel: '그래도 저장',
            danger: true,
          }

  const isSave = tab === 'save'
  const submitLabel = busy ? phaseLabel(tab, busy) : isSave ? '저장하기' : '불러오기'

  return (
    <>
      <Dialog
        open={open && !pending}
        onClose={handleClose}
        title="코드로 저장·불러오기"
        description="코드와 비밀번호만 알면 다른 기기에서도 같은 곡 세트를 쓸 수 있어요."
        width={520}
      >
        {UNAVAILABLE ? (
          <CloudUnavailable reason={UNAVAILABLE} onClose={handleClose} onGoSongs={goSongs} />
        ) : (
          <div className="flex flex-col gap-5">
            <div role="tablist" aria-label="저장 또는 불러오기" className="grid grid-cols-2 gap-3">
              {TABS.map((t) => {
                const selected = t.id === tab
                return (
                  <button
                    key={t.id}
                    ref={(el) => {
                      tabRefs.current[t.id] = el
                    }}
                    type="button"
                    role="tab"
                    id={tabId(t.id)}
                    data-tab={t.id}
                    aria-selected={selected}
                    aria-controls={selected ? panelId : undefined}
                    aria-disabled={busy && !selected ? true : undefined}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => selectTab(t.id)}
                    onKeyDown={onTabKeyDown}
                    className={`px-frame min-h-11 px-3 font-pixel pixel-crisp text-base transition-colors ${
                      selected
                        ? 'bg-night-600 text-gold-300'
                        : 'px-frame-soft bg-night-700 text-mist-300 hover:bg-night-600 hover:text-cream'
                    } aria-disabled:cursor-not-allowed`}
                  >
                    {t.label}
                  </button>
                )
              })}
            </div>

            <div role="tabpanel" id={panelId} aria-labelledby={tabId(tab)}>
              <form noValidate onSubmit={onSubmit} aria-busy={busy != null} className="flex flex-col gap-5">
                {isSave && <LibrarySummary />}

                <TextField
                  label="코드"
                  name="code"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value)
                    clearError('code')
                  }}
                  placeholder="예: hyeona-xmas"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={80}
                  hint="코드는 곡 세트의 이름이에요. 다른 사람이 쓰는 코드와 겹치면 저장이 안 돼요. 대소문자는 구분하지 않아요."
                  error={errors.code}
                />

                <PasswordField
                  label="비밀번호"
                  name="password"
                  value={password}
                  onChange={(v) => {
                    setPassword(v)
                    clearError('password')
                  }}
                  visible={showPassword}
                  onToggleVisible={() => setShowPassword((v) => !v)}
                  autoComplete={isSave ? 'new-password' : 'current-password'}
                  hint={isSave ? <PasswordStrengthHint password={password} /> : undefined}
                  error={errors.password}
                />

                {isSave && (
                  <PasswordField
                    label="비밀번호 확인"
                    name="confirm"
                    value={confirm}
                    onChange={(v) => {
                      setConfirm(v)
                      clearError('confirm')
                    }}
                    visible={showPassword}
                    autoComplete="new-password"
                    error={errors.confirm}
                  />
                )}

                {isSave && (
                  <p className="flex items-start gap-2.5 text-sm leading-relaxed text-gold-300">
                    <span
                      aria-hidden="true"
                      className="mt-0.5 grid size-5 shrink-0 place-items-center bg-gold-400 font-pixel pixel-crisp text-xs text-night-900"
                    >
                      !
                    </span>
                    <span>비밀번호를 잊으면 아무도 복구할 수 없어요. 파일 백업도 같이 해 두세요.</span>
                  </p>
                )}

                {/* 비어 있을 때는 위쪽 간격을 없앤다 (알림 영역은 항상 있어야 화면 낭독기가 변화를 읽는다) */}
                <div role="status" aria-live="polite" className={result && !busy ? undefined : '-mt-5'}>
                  {busy && <span className="sr-only-text">{phaseLabel(tab, busy)}</span>}
                  {result && !busy && (
                    <div className={`px-frame px-frame-thin px-4 py-3 text-cream ${TONE_CLASS[result.tone]}`}>
                      <p className="text-sm font-semibold">{result.text}</p>
                      {result.detail && <p className="mt-1 text-sm text-cream/85">{result.detail}</p>}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3">
                  {!isSave && (
                    <PixelButton
                      size="sm"
                      variant="ghost"
                      pixel
                      onClick={onLoadPrevious}
                      aria-disabled={busy != null || undefined}
                      className="mr-auto min-h-11 aria-disabled:cursor-wait max-sm:order-last max-sm:w-full"
                    >
                      이전 저장본 불러오기
                    </PixelButton>
                  )}
                  <PixelButton variant="night" onClick={handleClose}>
                    닫기
                  </PixelButton>
                  <PixelButton
                    type="submit"
                    variant="gold"
                    aria-disabled={busy != null || undefined}
                    className="min-w-40 aria-disabled:cursor-wait"
                  >
                    {busy && <BusyDots />}
                    {submitLabel}
                  </PixelButton>
                </div>

                <p className="text-xs leading-relaxed text-mist-400">
                  코드와 비밀번호는 이 기기 안에서만 쓰여요. 서버에는 이 기기에서 암호화한 곡 목록만 저장돼서, 서버도 곡
                  내용을 볼 수 없어요.
                </p>
              </form>
            </div>
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={open && pending != null}
        onClose={handleConfirmClose}
        onConfirm={onConfirm}
        title={confirmCopy.title}
        description={confirmCopy.description}
        confirmLabel={confirmCopy.confirmLabel}
        danger={confirmCopy.danger}
      />
    </>
  )
}
