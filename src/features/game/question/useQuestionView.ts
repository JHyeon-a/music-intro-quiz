import { useMemo, useState } from 'react'
import type { ClipRule, QuestionState, Song } from '../../../types'
import { useGame } from '../../../store/game'
import { currentPoints, pointsForTier, songNumber, sortClips } from '../../../store/gameLogic'
import { useLibrary } from '../../../store/library'

/** 지금 문제를 화면에 보여주기 좋게 풀어 둔 값 */
export interface QuestionView {
  q: QuestionState
  /** 곡이 지워졌으면 null */
  song: Song | null
  genre: string
  era: string
  /** 정답표 번호 (칸 안에서 몇 번째 곡인지, 1부터). 모르면 0. */
  number: number
  /** "발라드 · 2000년대 · 3번" */
  category: string
  /** 짧은 것부터 정렬된 재생 버튼 규칙 */
  clips: ClipRule[]
  /** 지금 맞히면 받는 점수 (결과가 났으면 받은 점수) */
  points: number
  /** 자유 재생·이동하면 내려가는 최저 점수 */
  lowestPoints: number
  /** 결과가 났고 맞힌 팀이 있으면 그 팀 이름 */
  winnerName: string | null
}

/**
 * 지금 열린 문제를 화면용으로 풀어 준다.
 * 문제가 닫혀도 마지막 문제를 기억해 두어, 닫히는 애니메이션 동안 내용이 비어 보이지 않게 한다.
 * open: 지금 실제로 문제가 열려 있는지
 */
export function useQuestionView(): { open: boolean; view: QuestionView | null } {
  const current = useGame((s) => s.current)
  const [kept, setKept] = useState<QuestionState | null>(current)
  if (current && current !== kept) setKept(current)
  const q = current ?? kept

  const songs = useLibrary((s) => s.songs)
  const settings = useLibrary((s) => s.settings)
  const teams = useLibrary((s) => s.teams)

  const view = useMemo<QuestionView | null>(() => {
    if (!q) return null
    const song = songs.find((s) => s.id === q.songId) ?? null
    const genre = settings.genres.find((g) => g.id === q.genreId)?.name ?? '장르'
    const era = settings.eras.find((e) => e.id === q.eraId)?.name ?? '연도'
    const number = song ? songNumber(songs, song) : 0
    const clips = sortClips(settings.clips)
    const result = q.result
    const winnerName =
      result && result.teamId !== 'none' ? (teams.find((t) => t.id === result.teamId)?.name ?? '맞힌 팀') : null
    return {
      q,
      song,
      genre,
      era,
      number,
      category: number > 0 ? `${genre} · ${era} · ${number}번` : `${genre} · ${era}`,
      clips,
      points: currentPoints(settings.clips, q),
      lowestPoints: pointsForTier(settings.clips, clips.length - 1),
      winnerName,
    }
  }, [q, songs, settings, teams])

  return { open: current != null, view }
}
