import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'
import type { ClipRule } from '../../types'
import { PixelButton, PixelPanel, inputClass } from '../../components/ui'
import { PixelSprite } from '../../components/pixel'
import { playSfx } from '../../lib/sfx'
import { useLibrary } from '../../store/library'
import { sortClips } from '../../store/gameLogic'
import { focusAfterRemoval, formatNumber, toNumber } from './helpers'
import { ICON_MINUS, ICON_PLUS, ICON_X } from './icons'
import { IconButton, InlineError, PanelNote } from './parts'

const MIN_ROWS = 1
const MAX_ROWS = 6
const MAX_SECONDS = 600
const MAX_POINTS = 99999
const MIN_TARGET = 100
const MAX_TARGET = 100000
const TARGET_STEP = 100

interface DraftRow {
  key: number
  seconds: string
  points: string
}

interface RowError {
  field: 'seconds' | 'points'
  message: string
}

let rowSeq = 0
/**
 * 저장된 규칙을 입력 줄로 바꾼다. 같은 재생 시간의 줄이 이미 있으면 그 key를 이어 써서
 * 다시 정렬할 때 줄이 새로 만들어지지 않게 한다 (누르던 버튼이 사라지지 않게).
 */
function toDraft(clips: ClipRule[], prev: DraftRow[] = []): DraftRow[] {
  const pool = [...prev]
  return sortClips(clips).map((c) => {
    const i = pool.findIndex((r) => toNumber(r.seconds) === c.seconds)
    const key = i >= 0 ? pool.splice(i, 1)[0].key : ++rowSeq
    return { key, seconds: String(c.seconds), points: String(c.points) }
  })
}

const sameClips = (a: ClipRule[], b: ClipRule[]) =>
  a.length === b.length && a.every((c, i) => c.seconds === b[i].seconds && c.points === b[i].points)

/** 입력 중인 줄들을 점검해서, 모두 올바르면 저장할 점수 규칙을 돌려준다 */
function checkRows(rows: DraftRow[]): { clips: ClipRule[] | null; errors: Map<number, RowError> } {
  const errors = new Map<number, RowError>()
  const out: ClipRule[] = []
  const seen = new Set<number>()
  for (const row of rows) {
    const rawSec = toNumber(row.seconds)
    const sec = rawSec == null ? null : Math.round(rawSec * 10) / 10
    const pts = toNumber(row.points)
    let err: RowError | null = null
    if (sec == null || sec <= 0) err = { field: 'seconds', message: '재생 시간은 0초보다 길어야 해요' }
    else if (sec > MAX_SECONDS) err = { field: 'seconds', message: `재생 시간은 ${MAX_SECONDS}초까지 넣을 수 있어요` }
    else if (seen.has(sec)) err = { field: 'seconds', message: '같은 재생 시간이 이미 있어요' }
    else if (pts == null || pts < 0) err = { field: 'points', message: '점수는 0점 이상이어야 해요' }
    else if (pts > MAX_POINTS) err = { field: 'points', message: `점수는 ${formatNumber(MAX_POINTS)}점까지 넣을 수 있어요` }
    if (err || sec == null || pts == null) {
      if (err) errors.set(row.key, err)
      continue
    }
    seen.add(sec)
    out.push({ seconds: sec, points: Math.round(pts) })
  }
  return { clips: errors.size ? null : sortClips(out), errors }
}

/** 재생 시간별 점수 + 목표 점수 */
export function ScoringPanel() {
  const clips = useLibrary((s) => s.settings.clips)
  const target = useLibrary((s) => s.settings.targetScore)

  /* ---------- 점수 규칙: 입력 중에는 로컬 초안, 칸을 떠날 때 저장 ---------- */
  const [draft, setDraft] = useState<DraftRow[]>(() => toDraft(clips))
  const [synced, setSynced] = useState(clips)
  const [editing, setEditing] = useState(false)
  const [showErrors, setShowErrors] = useState(false)
  const [focusRequest, setFocusRequest] = useState<{ index: number; nonce: number } | null>(null)
  const groupRef = useRef<HTMLDivElement>(null)
  const baseId = useId()

  // 다른 곳(불러오기·초기화)에서 규칙이 바뀌면, 입력 중이 아닐 때 초안을 새로 맞춘다
  if (clips !== synced && !editing) {
    setSynced(clips)
    setDraft(toDraft(clips, draft))
    setShowErrors(false)
  }

  useEffect(() => {
    if (!focusRequest) return
    const inputs = groupRef.current?.querySelectorAll<HTMLInputElement>('input[data-field="seconds"]')
    const el = inputs?.[Math.min(focusRequest.index, inputs.length - 1)]
    el?.focus()
    el?.select()
  }, [focusRequest])

  const sorted = sortClips(clips)
  const check = checkRows(draft)

  /** 올바르면 저장 (바뀐 게 있을 때만). 저장했거나 이미 같으면 true. */
  const commit = (rows: DraftRow[]): boolean => {
    const { clips: next } = checkRows(rows)
    if (!next) {
      setShowErrors(true)
      return false
    }
    setShowErrors(false)
    const lib = useLibrary.getState()
    if (!sameClips(next, sortClips(lib.settings.clips))) {
      lib.setClips(next)
      // 내가 저장한 변경은 "다른 곳에서 바뀜"으로 보지 않는다
      setSynced(useLibrary.getState().settings.clips)
    }
    return true
  }

  const onGroupBlur = (e: FocusEvent<HTMLDivElement>) => {
    const ok = commit(draft)
    if (groupRef.current?.contains(e.relatedTarget as Node | null)) return
    // 칸 묶음을 완전히 떠나면 짧은 순서대로 다시 정렬해서 보여준다 (틀린 칸이 있으면 그대로 두고 오류 표시)
    setEditing(false)
    if (ok) setDraft((prev) => toDraft(useLibrary.getState().settings.clips, prev))
  }

  const updateRow = (key: number, field: 'seconds' | 'points', value: string) => {
    setDraft((rows) => rows.map((r) => (r.key === key ? { ...r, [field]: value } : r)))
  }

  const addRow = () => {
    if (draft.length >= MAX_ROWS) return
    const secs = draft.map((r) => toNumber(r.seconds)).filter((n): n is number => n != null && n > 0)
    const pts = draft.map((r) => toNumber(r.points)).filter((n): n is number => n != null && n >= 0)
    const maxSec = secs.length ? Math.max(...secs) : 0
    const minPts = pts.length ? Math.min(...pts) : 150
    const row: DraftRow = {
      key: ++rowSeq,
      seconds: String(Math.min(MAX_SECONDS, maxSec ? Math.round(maxSec + 5) : 3)),
      points: String(Math.max(0, minPts - 50)),
    }
    const rows = [...draft, row]
    setDraft(rows)
    commit(rows)
    setFocusRequest({ index: rows.length - 1, nonce: Date.now() })
    playSfx('select')
  }

  const removeRow = (key: number) => {
    if (draft.length <= MIN_ROWS) return
    const index = draft.findIndex((r) => r.key === key)
    const rows = draft.filter((r) => r.key !== key)
    setDraft(rows)
    commit(rows)
    // 지운 줄 자리의 다음 버튼으로 포커스를 옮겨 묶음 밖으로 튕기지 않게
    focusAfterRemoval(groupRef.current, 'button[data-field="remove"]', index, () =>
      groupRef.current?.querySelector<HTMLInputElement>('input[data-field="seconds"]'),
    )
  }

  const blurOnEnter = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      e.currentTarget.blur()
    }
  }

  const decreasing = sorted.every((c, i) => i === 0 || c.points <= sorted[i - 1].points)
  const lowest = sorted.at(-1)

  /* ---------- 목표 점수 ---------- */
  const [targetDraft, setTargetDraft] = useState<string | null>(null)
  const [targetError, setTargetError] = useState<string | null>(null)
  const targetId = useId()
  const targetHintId = useId()
  const targetErrorId = useId()

  const commitTarget = (value: string) => {
    setTargetDraft(null)
    const n = toNumber(value)
    if (n == null || n < MIN_TARGET) {
      setTargetError(`${formatNumber(MIN_TARGET)}점 이상으로 넣어 주세요`)
      playSfx('error')
      return
    }
    if (n > MAX_TARGET) {
      setTargetError(`${formatNumber(MAX_TARGET)}점까지 넣을 수 있어요`)
      playSfx('error')
      return
    }
    setTargetError(null)
    if (Math.round(n) !== target) useLibrary.getState().setTargetScore(n)
  }

  const stepTarget = (dir: -1 | 1) => {
    const next = Math.min(MAX_TARGET, Math.max(MIN_TARGET, target + dir * TARGET_STEP))
    setTargetError(null)
    setTargetDraft(null)
    if (next !== target) useLibrary.getState().setTargetScore(next)
  }

  const bestPoints = Math.max(0, ...sorted.map((c) => c.points))

  return (
    <PixelPanel title="점수 규칙">
      <PanelNote className="mb-4">짧게 듣고 맞힐수록 점수가 높아요. 줄을 고치면 칸을 벗어날 때 저장돼요.</PanelNote>

      <div
        ref={groupRef}
        role="group"
        aria-label="재생 시간별 점수"
        onFocus={() => setEditing(true)}
        onBlur={onGroupBlur}
      >
        <div className="mb-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.75rem] gap-3 text-sm font-semibold text-mist-300" aria-hidden="true">
          <span>재생 시간(초)</span>
          <span>점수</span>
          <span />
        </div>
        <ol className="flex flex-col gap-3">
          {draft.map((row, i) => {
            const err = showErrors ? check.errors.get(row.key) : undefined
            const errId = `${baseId}-err-${row.key}`
            return (
              <li key={row.key}>
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.75rem] items-center gap-3">
                  <input
                    data-field="seconds"
                    type="number"
                    inputMode="decimal"
                    min={0.5}
                    max={MAX_SECONDS}
                    step={0.5}
                    className={`${inputClass} font-pixel pixel-crisp`}
                    value={row.seconds}
                    aria-label={`${i + 1}번째 줄 재생 시간(초)`}
                    aria-invalid={err?.field === 'seconds' || undefined}
                    aria-describedby={err ? errId : undefined}
                    onChange={(e) => updateRow(row.key, 'seconds', e.target.value)}
                    onKeyDown={blurOnEnter}
                  />
                  <input
                    data-field="points"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={MAX_POINTS}
                    step={10}
                    className={`${inputClass} font-pixel pixel-crisp`}
                    value={row.points}
                    aria-label={`${i + 1}번째 줄 점수`}
                    aria-invalid={err?.field === 'points' || undefined}
                    aria-describedby={err ? errId : undefined}
                    onChange={(e) => updateRow(row.key, 'points', e.target.value)}
                    onKeyDown={blurOnEnter}
                  />
                  <IconButton
                    data-field="remove"
                    label={`${i + 1}번째 줄 삭제`}
                    icon={ICON_X}
                    tone="danger"
                    disabled={draft.length <= MIN_ROWS}
                    onClick={() => removeRow(row.key)}
                  />
                </div>
                {err && <InlineError id={errId}>{err.message}</InlineError>}
              </li>
            )
          })}
        </ol>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <PixelButton variant="night" onClick={addRow} disabled={draft.length >= MAX_ROWS}>
            <PixelSprite sprite={ICON_PLUS} scale={2} />줄 추가
          </PixelButton>
          {draft.length >= MAX_ROWS && <PanelNote>최대 {MAX_ROWS}줄까지 만들 수 있어요.</PanelNote>}
        </div>
      </div>

      <div className="px-frame px-frame-thin px-frame-mist mt-6 bg-night-900 p-4">
        <p className="mb-2.5 text-sm font-semibold text-mist-300">지금 규칙</p>
        <ul className="flex flex-col gap-2">
          {sorted.map((c, i) => (
            <li key={`${c.seconds}-${i}`} className="flex flex-wrap items-baseline gap-x-2 text-base">
              <span className="font-pixel pixel-crisp min-w-14 text-cream">{formatNumber(c.seconds)}초</span>
              <span className="text-mist-300">안에 맞히면</span>
              <span className="font-pixel pixel-crisp text-gold-400">{formatNumber(c.points)}점</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 border-t-2 border-night-500 pt-3 text-sm leading-relaxed text-mist-300">
          재생 버튼 말고 자유 재생이나 탐색을 하면 가장 낮은 점수
          {lowest ? `(${formatNumber(lowest.points)}점)` : ''}가 돼요.
        </p>
        {!decreasing && (
          <p className="mt-2 text-sm leading-relaxed text-gold-300">보통은 짧게 들을수록 점수를 더 높게 줘요.</p>
        )}
      </div>

      <div className="mt-7">
        <label htmlFor={targetId} className="mb-1.5 block text-sm font-semibold text-mist-300">
          목표 점수
        </label>
        <div className="flex items-center gap-3">
          <IconButton
            label={`목표 점수 ${TARGET_STEP}점 내리기`}
            icon={ICON_MINUS}
            disabled={target <= MIN_TARGET}
            onClick={() => stepTarget(-1)}
          />
          <input
            id={targetId}
            type="number"
            inputMode="numeric"
            min={MIN_TARGET}
            max={MAX_TARGET}
            step={TARGET_STEP}
            className={`${inputClass} font-pixel pixel-crisp max-w-44 text-center text-lg`}
            value={targetDraft ?? String(target)}
            aria-invalid={targetError ? true : undefined}
            aria-describedby={[targetHintId, targetError ? targetErrorId : null].filter(Boolean).join(' ')}
            onFocus={() => setTargetDraft(String(target))}
            onChange={(e) => {
              setTargetDraft(e.target.value)
              setTargetError(null)
            }}
            onBlur={() => commitTarget(targetDraft ?? String(target))}
            onKeyDown={blurOnEnter}
          />
          <IconButton
            label={`목표 점수 ${TARGET_STEP}점 올리기`}
            icon={ICON_PLUS}
            disabled={target >= MAX_TARGET}
            onClick={() => stepTarget(1)}
          />
        </div>
        {targetError && <InlineError id={targetErrorId}>{targetError}</InlineError>}
        <p id={targetHintId} className="mt-2 text-sm leading-relaxed text-mist-300">
          이 점수에 먼저 닿은 팀이 우승해요.
          {target <= bestPoints ? ' 지금은 한 문제만 맞혀도 우승할 수 있어요.' : ''}
        </p>
      </div>
    </PixelPanel>
  )
}
