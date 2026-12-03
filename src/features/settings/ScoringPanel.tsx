import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'
import { ChoiceGroup, PixelButton, PixelPanel, inputClass, type Choice } from '../../components/ui'
import { PixelSprite } from '../../components/pixel'
import { playSfx } from '../../lib/sfx'
import {
  MAX_CLIPS,
  MAX_CLIP_SECONDS,
  MAX_HIGHLIGHT_SECONDS,
  MAX_POINTS,
  MIN_HIGHLIGHT_SECONDS,
  MIN_POINTS,
} from '../../lib/libraryIO'
import { useLibrary } from '../../store/library'
import type { ScoreVisibility, WinRule } from '../../types'
import { ScoreVisibilityPicker } from '../game/ScoreVisibilityPicker'
import { SCORE_VISIBILITY_LABEL } from '../game/screen/gameText'
import { focusAfterRemoval, formatNumber, toNumber } from './helpers'
import { ICON_MINUS, ICON_PLUS, ICON_X } from './icons'
import { IconButton, InlineError, PanelNote } from './parts'

const WIN_RULE_CHOICES: readonly Choice<WinRule>[] = [
  { value: 'target', label: '목표 점수' },
  { value: 'host', label: '직접 끝내기' },
]

/** 우승 조건마다 언제 누가 우승하는지 */
function winRuleHint(rule: WinRule): string {
  if (rule === 'host')
    return "목표 없이 계속하다가, 게임 화면의 '게임 끝내기'를 누를 때 1등인 팀이 우승해요. 1등이 동점이면 공동 우승이에요."
  return "목표 점수에 먼저 닿은 팀이 바로 우승해요. 그 전이라도 '게임 끝내기'를 누르면 그때 1등이 우승해요 (동점이면 공동 우승)."
}

/** 점수 공개 범위마다 무엇이 보이는지 */
function visibilityHint(visibility: ScoreVisibility, points: number, hasTarget: boolean): string {
  if (visibility === 'all') return hasTarget ? '게임 화면에 팀 점수와 목표까지 막대가 보여요.' : '게임 화면에 팀 점수가 보여요.'
  const what =
    visibility === 'leader' ? '게임 화면에서 점수는 숨기고 1등 팀에만 산타 모자를 씌워요.' : '게임 화면에서 점수와 1등을 모두 숨겨요.'
  return (
    `${what} 맞히면 "+${formatNumber(points)}점" 대신 "정답!"으로 나오고, 우승 화면에도 점수 없이 우승 팀만 나와요.` +
    ' 진행자 화면 모드면 진행자 화면에는 늘 점수가 보이고, 한 화면 모드면 진행자도 같이 못 봐요.'
  )
}

const MIN_ROWS = 1
const MIN_TARGET = 100
const MAX_TARGET = 100000
const TARGET_STEP = 100
const POINTS_STEP = 50

interface DraftRow {
  key: number
  seconds: string
}

let rowSeq = 0
/**
 * 저장된 재생 버튼 길이를 입력 줄로 바꾼다. 같은 길이의 줄이 이미 있으면 그 key를 이어 써서
 * 다시 정렬할 때 줄이 새로 만들어지지 않게 한다 (누르던 버튼이 사라지지 않게).
 */
function toDraft(seconds: readonly number[], prev: DraftRow[] = []): DraftRow[] {
  const pool = [...prev]
  return seconds.map((sec) => {
    const i = pool.findIndex((r) => toNumber(r.seconds) === sec)
    const key = i >= 0 ? pool.splice(i, 1)[0].key : ++rowSeq
    return { key, seconds: String(sec) }
  })
}

const sameList = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((n, i) => n === b[i])

/** 입력 중인 줄들을 점검해서, 모두 올바르면 저장할 길이 목록(짧은 순)을 돌려준다 */
function checkRows(rows: DraftRow[]): { seconds: number[] | null; errors: Map<number, string> } {
  const errors = new Map<number, string>()
  const out: number[] = []
  for (const row of rows) {
    const raw = toNumber(row.seconds)
    const sec = raw == null ? null : Math.round(raw * 10) / 10
    if (sec == null || sec <= 0) errors.set(row.key, '재생 시간은 0초보다 길어야 해요')
    else if (sec > MAX_CLIP_SECONDS) errors.set(row.key, `재생 시간은 ${MAX_CLIP_SECONDS}초까지 넣을 수 있어요`)
    else if (out.includes(sec)) errors.set(row.key, '같은 재생 시간이 이미 있어요')
    else out.push(sec)
  }
  return { seconds: errors.size ? null : out.sort((a, b) => a - b), errors }
}

/** 정답 점수 + 재생 버튼 길이 + 하이라이트 길이 + 우승 조건(목표 점수) + 점수 공개 */
export function ScoringPanel() {
  const clipSeconds = useLibrary((s) => s.settings.clipSeconds)
  const points = useLibrary((s) => s.settings.pointsPerAnswer)
  const highlightSeconds = useLibrary((s) => s.settings.highlightSeconds)
  const target = useLibrary((s) => s.settings.targetScore)
  const winRule = useLibrary((s) => s.settings.winRule)
  const hasTarget = winRule === 'target'
  const visibility = useLibrary((s) => s.settings.scoreVisibility)

  /* ---------- 재생 버튼: 입력 중에는 로컬 초안, 칸을 떠날 때 저장 ---------- */
  const [draft, setDraft] = useState<DraftRow[]>(() => toDraft(clipSeconds))
  const [synced, setSynced] = useState(clipSeconds)
  const [editing, setEditing] = useState(false)
  const [showErrors, setShowErrors] = useState(false)
  const [focusRequest, setFocusRequest] = useState<{ index: number; nonce: number } | null>(null)
  const groupRef = useRef<HTMLDivElement>(null)
  const baseId = useId()

  // 다른 곳(불러오기·초기화)에서 바뀌면, 입력 중이 아닐 때 초안을 새로 맞춘다
  if (clipSeconds !== synced && !editing) {
    setSynced(clipSeconds)
    setDraft(toDraft(clipSeconds, draft))
    setShowErrors(false)
  }

  useEffect(() => {
    if (!focusRequest) return
    const inputs = groupRef.current?.querySelectorAll<HTMLInputElement>('input[data-field="seconds"]')
    const el = inputs?.[Math.min(focusRequest.index, inputs.length - 1)]
    el?.focus()
    el?.select()
  }, [focusRequest])

  const check = checkRows(draft)

  /** 올바르면 저장 (바뀐 게 있을 때만). 저장했거나 이미 같으면 true. */
  const commit = (rows: DraftRow[]): boolean => {
    const { seconds: next } = checkRows(rows)
    if (!next) {
      setShowErrors(true)
      return false
    }
    setShowErrors(false)
    const lib = useLibrary.getState()
    if (!sameList(next, lib.settings.clipSeconds)) {
      lib.setClipSeconds(next)
      // 내가 저장한 변경은 "다른 곳에서 바뀜"으로 보지 않는다
      setSynced(useLibrary.getState().settings.clipSeconds)
    }
    return true
  }

  const onGroupBlur = (e: FocusEvent<HTMLDivElement>) => {
    const ok = commit(draft)
    if (groupRef.current?.contains(e.relatedTarget as Node | null)) return
    // 칸 묶음을 완전히 떠나면 짧은 순서대로 다시 정렬해서 보여준다 (틀린 칸이 있으면 그대로 두고 오류 표시)
    setEditing(false)
    if (ok) setDraft((prev) => toDraft(useLibrary.getState().settings.clipSeconds, prev))
  }

  const updateRow = (key: number, value: string) => {
    setDraft((rows) => rows.map((r) => (r.key === key ? { ...r, seconds: value } : r)))
  }

  const addRow = () => {
    if (draft.length >= MAX_CLIPS) return
    const secs = draft.map((r) => toNumber(r.seconds)).filter((n): n is number => n != null && n > 0)
    const maxSec = secs.length ? Math.max(...secs) : 0
    const row: DraftRow = {
      key: ++rowSeq,
      seconds: String(Math.min(MAX_CLIP_SECONDS, maxSec ? Math.round(maxSec + 5) : 3)),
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

  /* ---------- 숫자 하나짜리 입력 (정답 점수, 하이라이트 길이, 목표 점수) ---------- */
  const pointsField = useNumberField({
    value: points,
    min: MIN_POINTS,
    max: MAX_POINTS,
    step: POINTS_STEP,
    unit: '점',
    save: (n) => useLibrary.getState().setPointsPerAnswer(n),
  })
  const highlightField = useNumberField({
    value: highlightSeconds,
    min: MIN_HIGHLIGHT_SECONDS,
    max: MAX_HIGHLIGHT_SECONDS,
    step: 1,
    unit: '초',
    save: (n) => useLibrary.getState().setHighlightSeconds(n),
  })
  const targetField = useNumberField({
    value: target,
    min: MIN_TARGET,
    max: MAX_TARGET,
    step: TARGET_STEP,
    unit: '점',
    save: (n) => useLibrary.getState().setTargetScore(n),
  })

  const answersToWin = points > 0 ? Math.ceil(target / points) : 0

  return (
    <PixelPanel title="점수 규칙">
      <PanelNote className="mb-5">
        몇 초를 듣고 맞혀도 정답 점수는 같아요. 고친 값은 칸을 벗어나면 저장돼요.
      </PanelNote>

      {/* 정답 점수 */}
      <NumberStepper
        label="정답 점수"
        field={pointsField}
        unit="점"
        min={MIN_POINTS}
        max={MAX_POINTS}
        step={POINTS_STEP}
        hint="맞힌 팀이 받는 점수예요. 점수판의 ± 버튼도 이만큼씩 바뀌어요."
      />

      {/* 재생 버튼 */}
      <div className="mt-7">
        <p className="mb-1.5 text-sm font-semibold text-mist-300" id={`${baseId}-clips`}>
          재생 버튼 (초)
        </p>
        <div
          ref={groupRef}
          role="group"
          aria-labelledby={`${baseId}-clips`}
          onFocus={() => setEditing(true)}
          onBlur={onGroupBlur}
        >
          <ol className="flex flex-col gap-3">
            {draft.map((row, i) => {
              const err = showErrors ? check.errors.get(row.key) : undefined
              const errId = `${baseId}-err-${row.key}`
              return (
                <li key={row.key}>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto_2.75rem] items-center gap-3">
                    <input
                      data-field="seconds"
                      type="number"
                      inputMode="decimal"
                      min={0.5}
                      max={MAX_CLIP_SECONDS}
                      step={0.5}
                      className={`${inputClass} font-pixel pixel-crisp`}
                      value={row.seconds}
                      aria-label={`${i + 1}번째 재생 버튼 길이(초)`}
                      aria-invalid={err ? true : undefined}
                      aria-describedby={err ? errId : undefined}
                      onChange={(e) => updateRow(row.key, e.target.value)}
                      onKeyDown={blurOnEnter}
                    />
                    <span className="font-pixel pixel-crisp text-sm text-mist-300" aria-hidden="true">
                      초 듣기
                    </span>
                    <IconButton
                      data-field="remove"
                      label={`${i + 1}번째 재생 버튼 삭제`}
                      icon={ICON_X}
                      tone="danger"
                      disabled={draft.length <= MIN_ROWS}
                      onClick={() => removeRow(row.key)}
                    />
                  </div>
                  {err && <InlineError id={errId}>{err}</InlineError>}
                </li>
              )
            })}
          </ol>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <PixelButton variant="night" onClick={addRow} disabled={draft.length >= MAX_CLIPS}>
              <PixelSprite sprite={ICON_PLUS} scale={2} />
              버튼 추가
            </PixelButton>
            {draft.length >= MAX_CLIPS && <PanelNote>최대 {MAX_CLIPS}개까지 만들 수 있어요.</PanelNote>}
          </div>
          <p className="mt-2 text-sm leading-relaxed text-mist-300">문제 창에 이 길이의 듣기 버튼이 생겨요.</p>
        </div>
      </div>

      {/* 정답 하이라이트 길이 */}
      <div className="mt-7">
        <NumberStepper
          label="정답 하이라이트 길이"
          field={highlightField}
          unit="초"
          min={MIN_HIGHLIGHT_SECONDS}
          max={MAX_HIGHLIGHT_SECONDS}
          step={1}
          hint="누가 맞히면 곡의 하이라이트를 이만큼 틀어 줘요. 곡 관리에서 하이라이트 지점을 넣은 곡만 나와요."
        />
      </div>

      {/* 우승 조건 (+ 목표 점수) */}
      <div className="mt-7">
        <p id={`${baseId}-win`} className="mb-1.5 text-sm font-semibold text-mist-300">
          우승 조건
        </p>
        <ChoiceGroup
          options={WIN_RULE_CHOICES}
          value={winRule}
          onChange={(rule) => {
            useLibrary.getState().setWinRule(rule)
            playSfx('select')
          }}
          labelledBy={`${baseId}-win`}
          describedBy={`${baseId}-win-hint`}
        />
        <p id={`${baseId}-win-hint`} className="mt-2 text-sm leading-relaxed text-mist-300">
          {winRuleHint(winRule)}
        </p>
        {hasTarget && (
          <div className="mt-5">
            <NumberStepper
              label="목표 점수"
              field={targetField}
              unit="점"
              min={MIN_TARGET}
              max={MAX_TARGET}
              step={TARGET_STEP}
              hint={
                answersToWin > 0
                  ? `지금 정답 점수로 ${formatNumber(answersToWin)}번 맞히면 닿아요.`
                  : '이 점수에 먼저 닿은 팀이 우승해요.'
              }
            />
          </div>
        )}
      </div>

      {/* 점수 공개 */}
      <div className="mt-7">
        <p id={`${baseId}-visibility`} className="mb-1.5 text-sm font-semibold text-mist-300">
          점수 공개
        </p>
        <ScoreVisibilityPicker labelledBy={`${baseId}-visibility`} describedBy={`${baseId}-visibility-hint`} />
        <p id={`${baseId}-visibility-hint`} className="mt-2 text-sm leading-relaxed text-mist-300">
          {visibilityHint(visibility, points, hasTarget)}
        </p>
      </div>

      <div className="px-frame px-frame-thin px-frame-mist mt-7 bg-night-900 p-4">
        <p className="mb-2.5 text-sm font-semibold text-mist-300">지금 규칙</p>
        <ul className="flex flex-col gap-2 text-base">
          <li className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-mist-300">정답 하나에</span>
            <span className="font-pixel pixel-crisp text-gold-400">{formatNumber(points)}점</span>
          </li>
          <li className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-mist-300">듣기 버튼</span>
            <span className="font-pixel pixel-crisp text-cream">
              {clipSeconds.map((s) => `${formatNumber(s)}초`).join(' · ')}
            </span>
          </li>
          <li className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-mist-300">맞히면 하이라이트</span>
            <span className="font-pixel pixel-crisp text-cream">{formatNumber(highlightSeconds)}초</span>
            <span className="text-sm text-mist-300">(넣어 둔 곡만)</span>
          </li>
          <li className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-mist-300">우승</span>
            {hasTarget ? (
              <>
                <span className="font-pixel pixel-crisp text-gold-400">{formatNumber(target)}점</span>
                {answersToWin > 0 && <span className="text-sm text-mist-300">(정답 {formatNumber(answersToWin)}번)</span>}
              </>
            ) : (
              <span className="font-pixel pixel-crisp text-gold-400">진행자가 끝낼 때 1등</span>
            )}
          </li>
          <li className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-mist-300">점수</span>
            <span className="font-pixel pixel-crisp text-cream">{SCORE_VISIBILITY_LABEL[visibility]}</span>
          </li>
        </ul>
      </div>
    </PixelPanel>
  )
}

/* ------------------------------------------------------------------ */
/* 숫자 하나 입력 + ± 버튼                                               */
/* ------------------------------------------------------------------ */

interface NumberFieldOptions {
  value: number
  min: number
  max: number
  step: number
  /** 오류 문구에 붙는 단위 ("점", "초") */
  unit: string
  save: (n: number) => void
}

interface NumberField {
  shown: string
  error: string | null
  onFocus(): void
  onChange(text: string): void
  onBlur(): void
  step(dir: -1 | 1): void
  value: number
}

/** 입력 중에는 글자 그대로 두고, 칸을 떠날 때 범위를 확인해서 저장한다 */
function useNumberField({ value, min, max, step, unit, save }: NumberFieldOptions): NumberField {
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  return {
    value,
    shown: draft ?? String(value),
    error,
    onFocus: () => setDraft(String(value)),
    onChange: (text) => {
      setDraft(text)
      setError(null)
    },
    onBlur: () => {
      const text = draft ?? String(value)
      setDraft(null)
      const n = toNumber(text)
      if (n == null || n < min) {
        setError(`${formatNumber(min)}${unit} 이상으로 넣어 주세요`)
        playSfx('error')
        return
      }
      if (n > max) {
        setError(`${formatNumber(max)}${unit}까지 넣을 수 있어요`)
        playSfx('error')
        return
      }
      setError(null)
      if (Math.round(n) !== value) save(n)
    },
    step: (dir) => {
      // step 단위로 맞춘다 (예: 50씩이면 120에서 +는 150, −는 100)
      const base = dir > 0 ? Math.floor(value / step) * step + step : Math.ceil(value / step) * step - step
      const next = Math.min(max, Math.max(min, base))
      setError(null)
      setDraft(null)
      if (next !== value) save(next)
    },
  }
}

interface NumberStepperProps {
  label: string
  field: NumberField
  unit: string
  min: number
  max: number
  step: number
  hint: string
}

function NumberStepper({ label, field, unit, min, max, step, hint }: NumberStepperProps) {
  const id = useId()
  const hintId = useId()
  const errorId = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-mist-300">
        {label}
      </label>
      <div className="flex items-center gap-3">
        <IconButton
          label={`${label} ${formatNumber(step)}${unit} 내리기`}
          icon={ICON_MINUS}
          disabled={field.value <= min}
          onClick={() => field.step(-1)}
        />
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={step}
          className={`${inputClass} font-pixel pixel-crisp max-w-44 text-center text-lg`}
          value={field.shown}
          aria-invalid={field.error ? true : undefined}
          aria-describedby={[hintId, field.error ? errorId : null].filter(Boolean).join(' ')}
          onFocus={field.onFocus}
          onChange={(e) => field.onChange(e.target.value)}
          onBlur={field.onBlur}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              e.currentTarget.blur()
            }
          }}
        />
        <IconButton
          label={`${label} ${formatNumber(step)}${unit} 올리기`}
          icon={ICON_PLUS}
          disabled={field.value >= max}
          onClick={() => field.step(1)}
        />
      </div>
      {field.error && <InlineError id={errorId}>{field.error}</InlineError>}
      <p id={hintId} className="mt-2 text-sm leading-relaxed text-mist-300">
        {hint}
      </p>
    </div>
  )
}
