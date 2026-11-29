import { useMemo } from 'react'
import { useGame } from '../../../store/game'
import { useLibrary } from '../../../store/library'

/** 등록된 곡 수와 이번 게임에서 아직 안 나온 곡 수 */
export function useSongStock(): { total: number; remaining: number } {
  const songs = useLibrary((s) => s.songs)
  const used = useGame((s) => s.usedSongIds)
  return useMemo(() => {
    const usedSet = new Set(used)
    let remaining = 0
    for (const song of songs) if (!usedSet.has(song.id)) remaining++
    return { total: songs.length, remaining }
  }, [songs, used])
}
