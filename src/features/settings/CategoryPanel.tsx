import { useId, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import type { Category } from '../../types'
import { ConfirmDialog, PixelButton, PixelPanel, inputClass } from '../../components/ui'
import { playSfx } from '../../lib/sfx'
import { useGame } from '../../store/game'
import { useLibrary } from '../../store/library'
import { toast } from '../../store/ui'
import { focusAfterRemoval, formatNumber, useAnnouncer } from './helpers'
import { ICON_DOWN, ICON_TRASH, ICON_UP } from './icons'
import { CountBadge, IconButton, InlineError, LiveRegion, PanelNote } from './parts'

export type CategoryKind = 'genres' | 'eras'

const MAX_CATEGORIES = 10
const NAME_MAX = 20
const ERROR_TEXT = '이미 있거나 비어 있어요'

const META = {
  genres: { title: '장르', line: '가로줄', songKey: 'genreId', placeholder: '예: 트로트' },
  eras: { title: '연도', line: '세로줄', songKey: 'eraId', placeholder: '예: 1990년대' },
} as const

interface CategoryRowProps {
  kind: CategoryKind
  category: Category
  index: number
  count: number
  songCount: number
  onMove: (category: Category, dir: -1 | 1) => void
  onRemove: (category: Category, index: number) => void
}

function CategoryRow({ kind, category, index, count, songCount, onMove, onRemove }: CategoryRowProps) {
  const reduce = useReducedMotion()
  const { title } = META[kind]
  /** 고치는 중인 이름 (null이면 저장된 이름을 보여준다) */
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const cancelled = useRef(false)
  const errorId = useId()
  const countId = useId()

  const commit = (value: string) => {
    setDraft(null)
    if (value === category.name) return
    const ok = useLibrary.getState().renameCategory(kind, category.id, value)
    if (!ok) {
      setError(true)
      playSfx('error')
    }
  }

  return (
    <motion.li layout={reduce ? false : 'position'} transition={{ duration: 0.16 }}>
      {/* 좁은 화면에서는 이름 칸이 한 줄을 다 쓰고, 버튼은 아랫줄 오른쪽으로 내려간다 */}
      <div className="flex flex-wrap items-center justify-end gap-2 sm:flex-nowrap">
        <div className="relative w-full min-w-0 sm:w-auto sm:flex-1">
          <input
            type="text"
            className={`${inputClass} pr-16`}
            value={draft ?? category.name}
            maxLength={NAME_MAX}
            autoComplete="off"
            aria-label={`${index + 1}번째 ${title} 이름`}
            aria-invalid={error || undefined}
            aria-describedby={[countId, error ? errorId : null].filter(Boolean).join(' ')}
            onFocus={() => setDraft(category.name)}
            onChange={(e) => {
              setDraft(e.target.value)
              setError(false)
            }}
            onBlur={() => {
              if (cancelled.current) {
                cancelled.current = false
                setDraft(null)
                return
              }
              commit(draft ?? category.name)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                e.currentTarget.blur()
              } else if (e.key === 'Escape') {
                e.preventDefault()
                cancelled.current = true
                e.currentTarget.blur()
              }
            }}
          />
          <span
            id={countId}
            className="font-pixel pixel-crisp pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-mist-400"
          >
            {formatNumber(songCount)}곡
          </span>
        </div>
        <IconButton
          label={`${category.name} 위로 옮기기`}
          icon={ICON_UP}
          disabled={index === 0}
          onClick={() => onMove(category, -1)}
        />
        <IconButton
          label={`${category.name} 아래로 옮기기`}
          icon={ICON_DOWN}
          disabled={index === count - 1}
          onClick={() => onMove(category, 1)}
        />
        <IconButton
          label={`${category.name} 삭제`}
          icon={ICON_TRASH}
          tone="danger"
          disabled={count <= 1}
          data-category-delete=""
          onClick={() => onRemove(category, index)}
        />
      </div>
      {error && <InlineError id={errorId}>{ERROR_TEXT}</InlineError>}
    </motion.li>
  )
}

/** 장르(게임판 가로줄) 또는 연도(세로줄) 목록 편집 */
export function CategoryPanel({ kind }: { kind: CategoryKind }) {
  const { title, line, songKey, placeholder } = META[kind]
  const categories = useLibrary((s) => s.settings[kind])
  const songs = useLibrary((s) => s.songs)
  const [name, setName] = useState('')
  const [addError, setAddError] = useState(false)
  const [pending, setPending] = useState<{ category: Category; index: number; songCount: number } | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [message, announce] = useAnnouncer()
  const listRef = useRef<HTMLOListElement>(null)
  const addInputRef = useRef<HTMLInputElement>(null)
  const addId = useId()
  const addErrorId = useId()
  const full = categories.length >= MAX_CATEGORIES

  const songCounts = useMemo(() => {
    const map = new Map<string, number>()
    for (const song of songs) map.set(song[songKey], (map.get(song[songKey]) ?? 0) + 1)
    return map
  }, [songs, songKey])

  const add = () => {
    if (full) return
    const ok = useLibrary.getState().addCategory(kind, name)
    if (!ok) {
      setAddError(true)
      playSfx('error')
      addInputRef.current?.focus()
      return
    }
    const added = useLibrary.getState().settings[kind].at(-1)
    setName('')
    setAddError(false)
    playSfx('select')
    toast(`${title}를 추가했어요`, 'success')
    if (added) announce(`${added.name} ${title}를 추가했어요`)
  }

  const remove = (category: Category, index: number, songCount: number) => {
    useLibrary.getState().removeCategory(kind, category.id)
    toast(songCount > 0 ? `${title}와 곡 ${formatNumber(songCount)}곡을 삭제했어요` : `${title}를 삭제했어요`)
    focusAfterRemoval(listRef.current, '[data-category-delete]', index, () => addInputRef.current)
  }

  const move = (category: Category, dir: -1 | 1) => {
    useLibrary.getState().moveCategory(kind, category.id, dir)
    const pos = useLibrary.getState().settings[kind].findIndex((c) => c.id === category.id)
    announce(`${category.name}, ${pos + 1}번째로 옮겼어요`)
  }

  const requestRemove = (category: Category, index: number) => {
    if (useLibrary.getState().settings[kind].length <= 1) return
    const open = useGame.getState().current
    if (open && !open.result && (open.genreId === category.id || open.eraId === category.id)) {
      playSfx('error')
      toast('지금 문제 창이 열려 있는 칸이라 지울 수 없어요', 'error')
      return
    }
    setPending({ category, index, songCount: songCounts.get(category.id) ?? 0 })
    setConfirmOpen(true)
  }

  return (
    <PixelPanel title={title} actions={<CountBadge count={categories.length} max={MAX_CATEGORIES} />}>
      <PanelNote className="mb-4">
        게임판의 {line}이에요. 이름을 바꿔도 등록한 곡은 그대로 따라가요.
      </PanelNote>

      <ol ref={listRef} className="flex flex-col gap-3">
        {categories.map((category, i) => (
          <CategoryRow
            key={category.id}
            kind={kind}
            category={category}
            index={i}
            count={categories.length}
            songCount={songCounts.get(category.id) ?? 0}
            onMove={move}
            onRemove={requestRemove}
          />
        ))}
      </ol>

      <form
        className="mt-5"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <label htmlFor={addId} className="mb-1.5 block text-sm font-semibold text-mist-300">
          새 {title}
        </label>
        <div className="flex items-center gap-3">
          <input
            ref={addInputRef}
            id={addId}
            type="text"
            className={`${inputClass} min-w-0 flex-1`}
            value={name}
            maxLength={NAME_MAX}
            placeholder={full ? `${title}는 ${MAX_CATEGORIES}개까지예요` : placeholder}
            autoComplete="off"
            disabled={full}
            aria-invalid={addError || undefined}
            aria-describedby={addError ? addErrorId : undefined}
            onChange={(e) => {
              setName(e.target.value)
              setAddError(false)
            }}
          />
          <PixelButton type="submit" variant="pine" disabled={full}>
            추가
          </PixelButton>
        </div>
        {addError && <InlineError id={addErrorId}>{ERROR_TEXT}</InlineError>}
        {full && <PanelNote className="mt-2">{title}는 {MAX_CATEGORIES}개까지 만들 수 있어요.</PanelNote>}
      </form>
      <LiveRegion message={message} />

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          if (pending) remove(pending.category, pending.index, pending.songCount)
        }}
        danger
        title={pending ? `‘${pending.category.name}’ ${title}를 삭제할까요?` : `${title}를 삭제할까요?`}
        description={
          pending
            ? pending.songCount > 0
              ? `이 ${title}(${line})에 등록한 곡 ${formatNumber(pending.songCount)}곡도 함께 삭제돼요. 되돌릴 수 없어요.`
              : `이 ${title}에는 등록한 곡이 없어서 곡은 지워지지 않아요.`
            : undefined
        }
        confirmLabel={pending && pending.songCount > 0 ? `${formatNumber(pending.songCount)}곡과 함께 삭제` : '삭제'}
      />
    </PixelPanel>
  )
}
