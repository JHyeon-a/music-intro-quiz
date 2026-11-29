import { useEffect, type RefObject } from 'react'
import { YTController } from '../lib/youtube'
import { useGame } from '../store/game'
import { useLibrary } from '../store/library'
import { resetPlayerStatus, setPlayerStatus } from '../store/playerStatus'
import { registerLocalPlayer, type PlaybackCommand } from './playback'

/**
 * 게임용 유튜브 플레이어를 hostRef 안에 만든다.
 * 한 화면 모드의 문제 창, 그리고 관객용 게임 화면 창에서 쓴다 (진행자 창에서는 쓰지 않는다).
 *
 * 중요: 이 훅을 쓰는 컴포넌트(= 플레이어가 들어갈 자리)는 게임 화면이 떠 있는 동안
 * 계속 마운트돼 있어야 한다. 문제 창을 닫을 때 언마운트하지 말고 CSS로 숨길 것.
 * 그래야 다음 문제에서 플레이어를 새로 만들지 않고 바로 재생된다.
 *
 * - 문제가 열리면 그 곡을 미리 불러 둔다 (cue)
 * - 문제가 닫히면 멈춘다
 * - 재생 명령(sendPlayback)을 받아 실행한다
 * - 250ms마다 플레이어 상태를 usePlayerStatus에 넣는다
 */
export function useGamePlayer(hostRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const ctl = new YTController(host, { controls: false })

    const currentSong = () => {
      const q = useGame.getState().current
      if (!q) return null
      return useLibrary.getState().songs.find((s) => s.id === q.songId) ?? null
    }

    const execute = (cmd: PlaybackCommand) => {
      const song = currentSong()
      if (!song) {
        ctl.pause()
        return
      }
      switch (cmd.type) {
        case 'clip':
          ctl.playClip(song.videoId, song.start, cmd.seconds)
          break
        case 'toggle':
          ctl.toggle(song.videoId, song.start)
          break
        case 'seek':
          ctl.seek(cmd.to)
          break
        case 'toStart':
          ctl.toStart(song.start)
          break
        case 'pause':
          ctl.pause()
          break
      }
      setPlayerStatus(ctl.status())
    }
    const unregister = registerLocalPlayer(execute)

    let lastSongId: string | null = null
    const syncCue = () => {
      const song = currentSong()
      const id = song?.id ?? null
      if (id === lastSongId) return
      lastSongId = id
      if (song) void ctl.cue(song.videoId, song.start)
      else ctl.pause()
    }
    syncCue()
    const unsubGame = useGame.subscribe(syncCue)
    const unsubLib = useLibrary.subscribe(syncCue)
    const unsubCtl = ctl.subscribe(() => setPlayerStatus(ctl.status()))
    const timer = window.setInterval(() => setPlayerStatus(ctl.status()), 250)

    return () => {
      unregister()
      unsubGame()
      unsubLib()
      unsubCtl()
      window.clearInterval(timer)
      ctl.destroy()
      resetPlayerStatus()
    }
  }, [hostRef])
}
