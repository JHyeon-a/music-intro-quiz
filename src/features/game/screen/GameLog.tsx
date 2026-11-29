import { useEffect, useState } from 'react'
import type { Category, Id, LogEntry, Song, Team } from '../../../types'
import { ConfirmDialog, Dialog, PixelButton, inputClass, type ButtonSize } from '../../../components/ui'
import { PixelSprite, SPRITES } from '../../../components/pixel'
import { playSfx } from '../../../lib/sfx'
import { useGame } from '../../../store/game'
import { songNumber } from '../../../store/gameLogic'
import { useLibrary } from '../../../store/library'
import { toast } from '../../../store/ui'
import { formatScore, signedPoints } from './gameText'

interface LogButtonProps {
  size?: ButtonSize
  className?: string
  /**
   * 정답을 공개하지 않고 넘어간 곡의 제목을 가릴지.
   * 한 화면 모드는 모두가 보는 화면이라 가리고(보기 버튼으로 잠깐 확인), 진행자 화면은 보여준다.
   */
  hideUnrevealed: boolean
}

/** "기록" 버튼 + 진행 기록 창 */
export function LogButton({ size = 'md', className, hideUnrevealed }: LogButtonProps) {
  const [open, setOpen] = useState(false)
  const count = useGame((s) => s.log.length)
  return (
    <>
      <PixelButton
        size={size}
        className={className}
        aria-haspopup="dialog"
        onClick={() => {
          playSfx('select')
          setOpen(true)
        }}
      >
        기록
        {count > 0 && <span className="font-sans text-xs font-semibold text-mist-300">{count}</span>}
      </PixelButton>
      <GameLogDialog open={open} onClose={() => setOpen(false)} hideUnrevealed={hideUnrevealed} />
    </>
  )
}

interface GameLogDialogProps {
  open: boolean
  onClose: () => void
  hideUnrevealed: boolean
}

function GameLogDialog({ open, onClose, hideUnrevealed }: GameLogDialogProps) {
  const log = useGame((s) => s.log)
  const teams = useLibrary((s) => s.teams)
  const songs = useLibrary((s) => s.songs)
  const genres = useLibrary((s) => s.settings.genres)
  const eras = useLibrary((s) => s.settings.eras)
  const [confirm, setConfirm] = useState<LogEntry | null>(null)
  // 기록을 고쳐서 우승 팀이 생기면 기록 창을 닫고 우승 화면을 보여 준다 (두 창이 겹치지 않게)
  const winnerShowing = useGame((s) => !!s.winnerTeamId && !s.winnerDismissed && !s.current)
  useEffect(() => {
    if (open && winnerShowing) onClose()
  }, [open, winnerShowing, onClose])

  const teamName = (id: Id | 'none') => (id === 'none' ? '아무도 못 맞힘' : (teams.find((t) => t.id === id)?.name ?? '삭제된 팀'))

  const reassign = (e: LogEntry, teamId: Id | 'none') => {
    if (!useGame.getState().reassignAnswer(e.id, teamId)) return
    playSfx(teamId === 'none' ? 'pass' : 'coin')
    toast(`맞힌 팀을 바꿨어요: ${teamName(e.teamId)} → ${teamName(teamId)}`, 'success')
  }

  const doVoid = (e: LogEntry) => {
    if (!useGame.getState().voidEntry(e.id)) return
    playSfx('select')
    const lost = e.kind === 'answer' && e.teamId !== 'none' && e.points > 0
    toast(
      lost
        ? `무효로 했어요. ${teamName(e.teamId)} ${formatScore(e.points)}점을 빼고, 곡은 다시 뽑힐 수 있어요.`
        : '곡을 되살렸어요. 다시 뽑힐 수 있어요.',
      'success',
    )
  }

  // 최근 것이 위로. 번호는 일어난 순서 (1부터)
  const rows = log.map((e, i) => ({ e, order: i + 1 })).reverse()
  const confirmLost = confirm && confirm.kind === 'answer' && confirm.teamId !== 'none' && confirm.points > 0

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        title="진행 기록"
        description="지난 문제를 하나씩 고칠 수 있어요. 고친 것도 위쪽 되돌리기로 되돌릴 수 있어요."
        width={760}
        footer={
          // 처음 포커스는 닫기 버튼에 (맞힌 팀 칸에 포커스가 가면 키 하나로 바로 바뀔 수 있어서)
          <PixelButton onClick={onClose} data-autofocus="" data-log-close="">
            닫기
          </PixelButton>
        }
      >
        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <PixelSprite sprite={SPRITES.snowman} scale={3} />
            <p className="text-sm text-mist-300">아직 기록이 없어요. 문제를 풀면 여기에 쌓여요.</p>
          </div>
        ) : (
          <ol className="flex flex-col gap-3" aria-label="최근 기록부터">
            {rows.map(({ e, order }) => (
              <LogRow
                key={e.id}
                e={e}
                order={order}
                teams={teams}
                songs={songs}
                genres={genres}
                eras={eras}
                hideUnrevealed={hideUnrevealed}
                teamName={teamName}
                onReassign={(teamId) => reassign(e, teamId)}
                onVoid={() => setConfirm(e)}
              />
            ))}
          </ol>
        )}
      </Dialog>

      <ConfirmDialog
        open={confirm != null}
        onClose={() => setConfirm(null)}
        onConfirm={() => confirm && doVoid(confirm)}
        title={confirmLost ? '이 문제를 무효로 할까요?' : '이 곡을 되살릴까요?'}
        description={
          confirmLost && confirm
            ? `${teamName(confirm.teamId)}의 ${formatScore(confirm.points)}점이 취소되고, 이 곡은 다시 뽑힐 수 있어요. 차례는 그대로예요.`
            : '이 곡이 다시 뽑힐 수 있어요. 점수와 차례는 그대로예요.'
        }
        confirmLabel={confirmLost ? '무효로 하기' : '되살리기'}
        danger={!!confirmLost}
        // 무효로 하면 그 줄의 버튼이 사라지므로 기록 창의 닫기 버튼으로 포커스를 돌려준다
        returnFocus={() => document.querySelector<HTMLElement>('[data-log-close]')}
      />
    </>
  )
}

interface LogRowProps {
  e: LogEntry
  order: number
  teams: Team[]
  songs: Song[]
  genres: Category[]
  eras: Category[]
  hideUnrevealed: boolean
  teamName: (id: Id | 'none') => string
  onReassign: (teamId: Id | 'none') => void
  onVoid: () => void
}

const BADGE = {
  answer: 'bg-pine-500 text-cream',
  none: 'bg-night-500 text-cream',
  skip: 'bg-night-500 text-mist-300',
  adjust: 'bg-berry-500 text-cream',
} as const

function LogRow({ e, order, teams, songs, genres, eras, hideUnrevealed, teamName, onReassign, onVoid }: LogRowProps) {
  const [peek, setPeek] = useState(false)
  const song = e.songId ? songs.find((s) => s.id === e.songId) : undefined
  const genre = genres.find((g) => g.id === e.genreId)?.name
  const era = eras.find((x) => x.id === e.eraId)?.name
  const number = song ? songNumber(songs, song) : 0
  const category = [genre, era].filter(Boolean).join(' · ') + (number ? ` · ${number}번` : '')
  const title = e.title || song?.title || '알 수 없는 곡'
  const artist = e.artist || song?.artist || ''
  const hidden = hideUnrevealed && !e.revealed && !peek && e.kind !== 'adjust'

  const kind = e.kind === 'answer' ? (e.teamId === 'none' ? 'none' : 'answer') : e.kind
  const badge = { answer: '정답', none: '못 맞힘', skip: '넘김', adjust: '점수 조정' }[kind]
  const teamKnown = e.teamId === 'none' || teams.some((t) => t.id === e.teamId)

  return (
    <li
      className={`px-frame px-frame-soft flex flex-col gap-3 bg-night-700 p-3.5 sm:flex-row sm:items-center sm:gap-4 sm:p-4 ${
        e.voided ? 'opacity-60' : ''
      }`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-0.5 grid size-8 shrink-0 place-items-center bg-night-900 font-pixel pixel-crisp text-sm text-mist-300"
        >
          {order}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            <span className={`px-1.5 py-1 font-pixel pixel-crisp text-[11px] leading-none ${BADGE[kind]}`}>{badge}</span>
            {e.voided && (
              <span className="bg-berry-700 px-1.5 py-1 font-pixel pixel-crisp text-[11px] leading-none text-cream">
                {kind === 'answer' ? '무효 · 곡 되살림' : '곡 되살림'}
              </span>
            )}
            {category && <span className="font-pixel pixel-crisp text-xs text-mist-300">{category}</span>}
          </p>

          {e.kind === 'adjust' ? (
            <p className="mt-1.5 font-pixel pixel-crisp text-lg leading-tight text-cream">
              {teamName(e.teamId)} <span className="text-gold-400">{signedPoints(e.points)}점</span>
              <span className="ms-2 font-sans text-sm text-mist-300">직접 조정</span>
            </p>
          ) : hidden ? (
            <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-mist-300">
              정답을 공개하지 않고 넘어간 곡이에요.
              <button
                type="button"
                onClick={() => setPeek(true)}
                className="min-h-8 bg-night-900 px-2.5 font-pixel pixel-crisp text-xs text-cream hover:bg-night-600"
              >
                제목 보기
              </button>
            </p>
          ) : (
            <p className="mt-1.5 min-w-0 leading-snug">
              <span className="font-semibold text-cream break-keep">{title}</span>
              {artist && <span className="text-sm text-gold-400"> — {artist}</span>}
            </p>
          )}

          {e.kind === 'answer' && (
            <p className="mt-1 text-sm text-mist-300">
              {e.teamId === 'none' ? (
                '아무도 못 맞혔어요'
              ) : (
                <>
                  {teamName(e.teamId)} <span className="font-pixel pixel-crisp text-gold-300">+{formatScore(e.points)}점</span>
                </>
              )}
            </p>
          )}
        </div>
      </div>

      {!e.voided && e.kind !== 'adjust' && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
          {e.kind === 'answer' && (
            <select
              aria-label={`${order}번 기록의 맞힌 팀`}
              className={`${inputClass} min-h-10 w-auto py-1.5 text-sm`}
              value={e.teamId}
              onChange={(ev) => onReassign(ev.target.value)}
            >
              {!teamKnown && <option value={e.teamId}>삭제된 팀</option>}
              {teams.map((t) => (
                <option key={t.id} value={t.id} className="bg-night-900">
                  {t.name} 맞힘
                </option>
              ))}
              <option value="none" className="bg-night-900">
                아무도 못 맞힘
              </option>
            </select>
          )}
          <PixelButton size="sm" onClick={onVoid}>
            {e.kind === 'answer' && e.teamId !== 'none' ? '무효로 하기' : '곡 되살리기'}
          </PixelButton>
        </div>
      )}
    </li>
  )
}
