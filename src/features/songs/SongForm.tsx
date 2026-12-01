import { useImperativeHandle, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type Ref } from 'react'
import { useReducedMotion } from 'motion/react'
import { FieldShell, PixelButton, PixelPanel, SelectField, inputClass } from '../../components/ui'
import { playSfx } from '../../lib/sfx'
import { formatTime, parseTimeStrict } from '../../lib/time'
import { parseYouTubeUrl } from '../../lib/youtube'
import { songNumber, songsInCell } from '../../store/gameLogic'
import { useLibrary, type SongInput } from '../../store/library'
import { toast } from '../../store/ui'
import type { Id, Song } from '../../types'
import { PixelIcon } from './icons'
import { PreviewPlayer } from './PreviewPlayer'
import { usePreviewPlayer } from './usePreviewPlayer'

export interface SongFormHandle {
  /** 폼이 보이게 스크롤하고 해당 칸에 포커스 */
  reveal(field: 'link' | 'title'): void
  /** 새 곡 입력칸에 적어 둔 내용이 있는지 (수정 중이면 false) */
  hasDraft(): boolean
}

/** 새 곡 입력칸 내용 (곡을 고치는 동안 보관했다가 끝나면 되돌린다) */
interface AddDraft {
  url: string
  startText: string
  highlightText: string
  title: string
  artist: string
}

export interface SongFormProps {
  /** 고치는 중인 곡 (없으면 새 곡 추가) */
  editing: Song | null
  genreId: Id
  eraId: Id
  onCellChange(genreId: Id, eraId: Id): void
  /** 수정 저장·취소 뒤 */
  onEditEnd(): void
  ref?: Ref<SongFormHandle>
}

/** 곡 추가·수정 폼 + 미리듣기 */
export function SongForm({ editing, genreId, eraId, onCellChange, onEditEnd, ref }: SongFormProps) {
  const songs = useLibrary((s) => s.songs)
  const genres = useLibrary((s) => s.settings.genres)
  const eras = useLibrary((s) => s.settings.eras)
  const clipSeconds = useLibrary((s) => s.settings.clipSeconds)
  const highlightSeconds = useLibrary((s) => s.settings.highlightSeconds)
  const reduce = useReducedMotion()

  const wrapRef = useRef<HTMLDivElement>(null)
  const linkRef = useRef<HTMLInputElement>(null)
  const startRef = useRef<HTMLInputElement>(null)
  const highlightRef = useRef<HTMLInputElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)

  const [url, setUrl] = useState('')
  const [startText, setStartText] = useState('')
  const [highlightText, setHighlightText] = useState('')
  const [title, setTitle] = useState('')
  const [artist, setArtist] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [urlTouched, setUrlTouched] = useState(false)
  const [startTouched, setStartTouched] = useState(false)
  const [highlightTouched, setHighlightTouched] = useState(false)

  /** 수정을 시작할 때 적어 두던 새 곡 내용 (수정이 끝나면 되돌린다) */
  const [addDraft, setAddDraft] = useState<AddDraft | null>(null)

  // 고칠 곡이 바뀌면 입력칸을 그 곡 내용으로 채운다.
  // 새 곡을 적던 중이었다면 그 내용은 보관했다가, 수정을 저장·취소하면 다시 채운다.
  const editId = editing?.id ?? null
  const [loadedId, setLoadedId] = useState<Id | null>(null)
  if (editId !== loadedId) {
    const restore = editId === null ? addDraft : null
    if (loadedId === null) {
      // 새 곡 입력 → 수정
      setAddDraft(
        url || startText || highlightText || title || artist ? { url, startText, highlightText, title, artist } : null,
      )
    } else if (editId === null) {
      // 수정 → 새 곡 입력
      setAddDraft(null)
    }
    setLoadedId(editId)
    setUrl(editing?.url ?? restore?.url ?? '')
    setStartText(editing ? (editing.start > 0 ? formatTime(editing.start) : '') : (restore?.startText ?? ''))
    setHighlightText(
      editing ? (editing.highlight != null ? formatTime(editing.highlight) : '') : (restore?.highlightText ?? ''),
    )
    setTitle(editing?.title ?? restore?.title ?? '')
    setArtist(editing?.artist ?? restore?.artist ?? '')
    setSubmitted(false)
    setUrlTouched(false)
    setStartTouched(false)
    setHighlightTouched(false)
  }

  const videoId = useMemo(() => parseYouTubeUrl(url).videoId, [url])
  const startTrim = startText.trim()
  /** 알아볼 수 없는 형식이면 null (빈 칸은 영상 처음부터) */
  const startParsed = startTrim === '' ? 0 : parseTimeStrict(startTrim)
  const startInvalid = startParsed === null
  const startSec = startParsed ?? 0
  const highlightTrim = highlightText.trim()
  /** 하이라이트는 넣고 싶을 때만: 빈 칸이면 null(안 틂), 알아볼 수 없는 형식이면 highlightInvalid */
  const highlightSec = highlightTrim === '' ? null : parseTimeStrict(highlightTrim)
  const highlightInvalid = highlightTrim !== '' && highlightSec === null
  const preview = usePreviewPlayer(videoId, startSec)

  const genreName = genres.find((g) => g.id === genreId)?.name ?? ''
  const eraName = eras.find((e) => e.id === eraId)?.name ?? ''
  const cellCount = useMemo(() => songsInCell(songs, genreId, eraId).length, [songs, genreId, eraId])
  const moved = !!editing && (editing.genreId !== genreId || editing.eraId !== eraId)

  const duplicate = useMemo(
    () => (videoId ? (songs.find((s) => s.videoId === videoId && s.id !== editId) ?? null) : null),
    [songs, videoId, editId],
  )

  const urlError = !url.trim()
    ? submitted
      ? '유튜브 링크를 넣어 주세요.'
      : null
    : !videoId && (submitted || urlTouched)
      ? '유튜브 링크를 확인해 주세요. 영상 주소나 공유 링크를 그대로 붙여 넣으면 돼요.'
      : null
  const titleError = submitted && !title.trim() ? '노래 제목을 적어 주세요.' : null
  const startError = startInvalid && (submitted || startTouched) ? '시작 지점을 0:00 형식으로 적어 주세요.' : null
  const highlightError =
    highlightInvalid && (submitted || highlightTouched) ? '하이라이트 지점을 0:00 형식으로 적어 주세요. 안 넣으려면 비워 두세요.' : null
  const duration = preview.status.duration
  const lateHighlight = highlightSec != null && duration > 0 && highlightSec >= duration
  const hasDraft = !!(url || startText || highlightText || title || artist)

  useImperativeHandle(
    ref,
    () => ({
      reveal(field) {
        const el = wrapRef.current
        if (el) {
          const top = el.getBoundingClientRect().top
          if (top < 0 || top > window.innerHeight - 160) {
            el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
          }
        }
        ;(field === 'link' ? linkRef : titleRef).current?.focus({ preventScroll: true })
      },
      hasDraft() {
        return !editing && hasDraft
      },
    }),
    [reduce, editing, hasDraft],
  )

  function clearInputs() {
    setUrl('')
    setStartText('')
    setHighlightText('')
    setTitle('')
    setArtist('')
    setSubmitted(false)
    setUrlTouched(false)
    setStartTouched(false)
    setHighlightTouched(false)
  }

  function handleUrlChange(value: string) {
    setUrl(value)
    const parsed = parseYouTubeUrl(value)
    if (parsed.start != null && parsed.start > 0 && !startText.trim()) {
      setStartText(formatTime(parsed.start))
    }
  }

  function pickCurrentTime() {
    const t = preview.currentTime()
    if (t == null) {
      toast('먼저 영상을 재생해 보세요')
      return
    }
    const text = formatTime(t)
    setStartText(text)
    setStartTouched(false)
    toast(`시작 지점을 바꿨어요 · ${text}`, 'success')
  }

  function pickHighlightTime() {
    const t = preview.currentTime()
    if (t == null) {
      toast('먼저 영상을 재생해 보세요')
      return
    }
    const text = formatTime(t)
    setHighlightText(text)
    setHighlightTouched(false)
    toast(`하이라이트 지점을 정했어요 · ${text}`, 'success')
  }

  function previewHighlight() {
    if (highlightSec == null) return
    preview.playFrom(highlightSec, highlightSeconds)
  }

  function cancelEdit() {
    preview.stop()
    onEditEnd()
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSubmitted(true)
    const cleanTitle = title.trim()
    if (!videoId || startInvalid || highlightInvalid || !cleanTitle) {
      playSfx('error')
      const target = !videoId
        ? linkRef.current
        : startInvalid
          ? startRef.current
          : highlightInvalid
            ? highlightRef.current
            : titleRef.current
      target?.focus()
      return
    }
    // 시작 지점·하이라이트를 안 건드렸으면 원래 값(소수점 포함)을 그대로 둔다
    const start = editing && startTrim === formatTime(editing.start) ? editing.start : startSec
    const highlight =
      highlightSec == null
        ? undefined
        : editing?.highlight != null && highlightTrim === formatTime(editing.highlight)
          ? editing.highlight
          : highlightSec
    const input: SongInput = {
      genreId,
      eraId,
      url: url.trim(),
      videoId,
      start,
      // 비우면 하이라이트를 뺀다 (수정할 때도 undefined로 덮어써서 지운다)
      highlight,
      title: cleanTitle,
      artist: artist.trim(),
    }
    const lib = useLibrary.getState()
    preview.stop()
    playSfx('coin')
    if (editing) {
      lib.updateSong(editing.id, input)
      toast('곡을 수정했어요', 'success')
      onEditEnd()
      return
    }
    const song = lib.addSong(input)
    const no = songNumber(useLibrary.getState().songs, song)
    toast(`곡을 추가했어요 · ${genreName} · ${eraName} ${no}번`, 'success')
    clearInputs()
    linkRef.current?.focus()
  }

  function handleKeyDown(e: KeyboardEvent<HTMLFormElement>) {
    if (e.key === 'Escape' && editing && !(e.target instanceof HTMLSelectElement)) {
      e.preventDefault()
      cancelEdit()
    }
  }

  const dupGenre = duplicate ? genres.find((g) => g.id === duplicate.genreId)?.name : ''
  const dupEra = duplicate ? eras.find((x) => x.id === duplicate.eraId)?.name : ''

  return (
    <div ref={wrapRef} className="scroll-mt-6">
      <PixelPanel
        tone={editing ? 'gold' : 'soft'}
        title={editing ? '곡 수정' : '곡 추가'}
        actions={
          editing ? (
            <span className="bg-gold-400 px-2 py-1 font-pixel pixel-crisp text-xs text-night-900">수정 중</span>
          ) : null
        }
      >
        <form
          noValidate
          onSubmit={handleSubmit}
          onKeyDown={handleKeyDown}
          aria-label={editing ? '곡 수정' : '곡 추가'}
          className="flex flex-col gap-5"
        >
          {editing && (
            <p className="-mt-1 text-sm text-mist-300">
              <span className="font-semibold text-cream">{editing.title}</span> 내용을 고치고 있어요. Esc를 누르면
              취소돼요.
              {addDraft && ' 적던 새 곡은 수정을 마치면 다시 채워져요.'}
            </p>
          )}

          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-4">
              <SelectField
                label="장르"
                value={genreId}
                onChange={(e) => onCellChange(e.target.value, eraId)}
                options={genres.map((g) => ({ value: g.id, label: g.name }))}
              />
              <SelectField
                label="연도"
                value={eraId}
                onChange={(e) => onCellChange(genreId, e.target.value)}
                options={eras.map((x) => ({ value: x.id, label: x.name }))}
              />
            </div>
            <p className="text-xs text-mist-400">
              {editing
                ? moved
                  ? '칸을 옮기면 두 칸의 정답표 번호가 바뀔 수 있어요.'
                  : `이 칸의 ${songNumber(songs, editing)}번 곡이에요.`
                : `이 칸에 ${cellCount}곡이 있어요. 새 곡은 ${cellCount + 1}번이 돼요.`}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <FieldShell
              label="유튜브 링크"
              hint="공유 링크를 붙여 넣어요. 링크에 시작 시간(t=)이 있으면 시작 지점도 채워져요."
              error={urlError}
            >
              {({ inputId, describedBy }) => (
                <input
                  ref={linkRef}
                  id={inputId}
                  aria-describedby={describedBy}
                  aria-invalid={urlError ? true : undefined}
                  aria-required="true"
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={500}
                  placeholder="https://youtu.be/..."
                  className={inputClass}
                  value={url}
                  onChange={(e) => handleUrlChange(e.target.value)}
                  onBlur={() => setUrlTouched(true)}
                />
              )}
            </FieldShell>
            <div aria-live="polite">
              {duplicate && (
                <p className="flex items-start gap-2 text-sm text-gold-300">
                  <PixelIcon name="alert" className="mt-0.5 shrink-0" />
                  <span>
                    이미 등록한 영상이에요 · {dupGenre} · {dupEra} {songNumber(songs, duplicate)}번{' '}
                    <span className="font-semibold">{duplicate.title}</span>
                  </span>
                </p>
              )}
            </div>
          </div>

          <PreviewPlayer
            preview={preview}
            videoId={videoId}
            start={startSec}
            clipSeconds={clipSeconds}
            highlight={highlightSec != null ? { at: highlightSec, seconds: highlightSeconds } : null}
          />

          <FieldShell
            label="시작 지점"
            hint="인트로가 시작되는 곳이에요. 비워 두면 영상 처음부터 들려줘요."
            error={startError}
          >
            {({ inputId, describedBy }) => (
              <div className="flex flex-wrap items-center gap-3">
                <div className="w-28">
                  <input
                    ref={startRef}
                    id={inputId}
                    aria-describedby={describedBy}
                    aria-invalid={startError ? true : undefined}
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="0:00"
                    className={`${inputClass} font-pixel pixel-crisp tabular-nums`}
                    value={startText}
                    onChange={(e) => setStartText(e.target.value)}
                    onBlur={() => setStartTouched(true)}
                  />
                </div>
                <PixelButton size="sm" pixel className="min-h-11" disabled={!videoId} onClick={pickCurrentTime}>
                  <PixelIcon name="flag" />
                  지금 위치를 시작 지점으로
                </PixelButton>
              </div>
            )}
          </FieldShell>

          <FieldShell
            label="하이라이트 (선택)"
            hint={`누가 맞히면 여기서부터 ${highlightSeconds}초 틀어 줘요. 비워 두면 안 틀어요. 길이는 설정에서 바꿀 수 있어요.`}
            error={highlightError}
          >
            {({ inputId, describedBy }) => (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="w-28">
                    <input
                      ref={highlightRef}
                      id={inputId}
                      aria-describedby={describedBy}
                      aria-invalid={highlightError ? true : undefined}
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="없음"
                      className={`${inputClass} font-pixel pixel-crisp tabular-nums`}
                      value={highlightText}
                      onChange={(e) => setHighlightText(e.target.value)}
                      onBlur={() => setHighlightTouched(true)}
                    />
                  </div>
                  <PixelButton size="sm" pixel className="min-h-11" disabled={!videoId} onClick={pickHighlightTime}>
                    <PixelIcon name="flag" />
                    지금 위치를 하이라이트로
                  </PixelButton>
                  <PixelButton
                    size="sm"
                    pixel
                    className="min-h-11"
                    disabled={!videoId || highlightSec == null}
                    onClick={previewHighlight}
                  >
                    <PixelIcon name="play" />
                    {highlightSeconds}초 들어 보기
                  </PixelButton>
                </div>
                {lateHighlight && (
                  <p className="flex items-start gap-2 text-sm text-gold-300">
                    <PixelIcon name="alert" className="mt-0.5 shrink-0" />
                    하이라이트 지점이 영상 길이({formatTime(duration)})보다 뒤예요.
                  </p>
                )}
              </div>
            )}
          </FieldShell>

          <FieldShell
            label="노래 제목"
            hint={preview.status.title ? `영상 제목: ${preview.status.title}` : undefined}
            error={titleError}
          >
            {({ inputId, describedBy }) => (
              <input
                ref={titleRef}
                id={inputId}
                aria-describedby={describedBy}
                aria-invalid={titleError ? true : undefined}
                aria-required="true"
                type="text"
                autoComplete="off"
                maxLength={120}
                placeholder="예: 좋은 날"
                className={inputClass}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            )}
          </FieldShell>

          <FieldShell label="가수">
            {({ inputId, describedBy }) => (
              <input
                id={inputId}
                aria-describedby={describedBy}
                type="text"
                autoComplete="off"
                maxLength={120}
                placeholder="예: 아이유"
                className={inputClass}
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
              />
            )}
          </FieldShell>

          <div className="flex flex-wrap gap-3 pt-1">
            <PixelButton type="submit" variant="gold" size="md" className="grow basis-40">
              {!editing && <PixelIcon name="plus" />}
              {editing ? '수정 저장' : '곡 추가하기'}
            </PixelButton>
            {editing ? (
              <PixelButton size="md" className="grow basis-28" onClick={cancelEdit}>
                수정 취소
              </PixelButton>
            ) : (
              hasDraft && (
                <PixelButton
                  variant="ghost"
                  size="md"
                  onClick={() => {
                    preview.stop()
                    clearInputs()
                    linkRef.current?.focus()
                  }}
                >
                  비우기
                </PixelButton>
              )
            )}
          </div>
        </form>
      </PixelPanel>
    </div>
  )
}
