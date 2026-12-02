import { useEffect, type RefObject } from 'react'
import { YTController } from '../lib/youtube'
import { useGame } from '../store/game'
import { useLibrary } from '../store/library'
import { resetPlayerStatus, setPlayerStatus } from '../store/playerStatus'
import type { Song } from '../types'
import { onSyncMessage } from './channel'
import { registerLocalPlayer, type PlaybackCommand } from './playback'

/** 플레이어 스크립트를 못 불러왔을 때 같은 문제에서 다시 불러 보기까지 */
const CUE_RETRY_MS = 3000

/**
 * 게임용 유튜브 플레이어를 hostRef 안에 만든다.
 * 한 화면 모드의 문제 창, 그리고 관객용 게임 화면 창에서 쓴다 (진행자 창에서는 쓰지 않는다).
 *
 * 중요: 이 훅을 쓰는 컴포넌트(= 플레이어가 들어갈 자리)는 게임 화면이 떠 있는 동안
 * 계속 마운트돼 있어야 한다. 문제 창을 닫을 때 언마운트하지 말고 CSS로 숨길 것.
 * 그래야 다음 문제에서 플레이어를 새로 만들지 않고 바로 재생된다.
 *
 * - 문제가 열리면 그 곡을 소리 없이 미리 틀어 광고를 넘겨 둔다 (prepare). 진짜 곡이 나오면 시작 지점에 멈춰 둔다.
 *   플레이어 스크립트를 못 불러오면 문제가 열려 있는 동안 다시 시도한다.
 * - 문제가 닫히면 멈춘다
 * - 재생 명령(sendPlayback)을 받아 실행한다
 * - 250ms마다 플레이어 상태를 usePlayerStatus에 넣는다
 */
export function useGamePlayer(hostRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const ctl = new YTController(host, { controls: false })
    let disposed = false

    const currentSong = () => {
      const q = useGame.getState().current
      if (!q) return null
      return useLibrary.getState().songs.find((s) => s.id === q.songId) ?? null
    }

    const execute = (cmd: PlaybackCommand) => {
      const song = currentSong()
      if (cmd.type === 'prime') {
        // 문제가 열려 있으면 미리 넘기기가 이미 영상을 틀고 있다. 아니면 곡 목록의 첫 곡으로 한 번 틀어 둔다.
        const first = useLibrary.getState().songs[0]
        if (!song && first) ctl.prime(first.videoId, first.start)
        return
      }
      if (!song) {
        ctl.stop()
        return
      }
      switch (cmd.type) {
        case 'clip':
          ctl.playClip(song.videoId, song.start, cmd.seconds)
          break
        case 'highlight':
          ctl.playClip(song.videoId, cmd.at, cmd.seconds)
          break
        case 'play':
          ctl.resume(song.videoId, song.start)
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
        case 'skipPrep':
          ctl.skipPrep()
          break
      }
      setPlayerStatus(ctl.status())
    }
    const unregister = registerLocalPlayer(execute)

    let lastSongId: string | null = null
    let retryTimer: number | null = null
    const clearRetry = () => {
      if (retryTimer != null) window.clearTimeout(retryTimer)
      retryTimer = null
    }
    const cueSong = (song: Song) => {
      void ctl.prepare(song.videoId, song.start).then((ok) => {
        if (ok || disposed || lastSongId !== song.id) return
        clearRetry()
        retryTimer = window.setTimeout(() => {
          retryTimer = null
          const cur = currentSong()
          // 그사이 재생 버튼으로 이미 불러왔으면 건드리지 않는다 (미리 넘기기가 N초 재생을 끊지 않게)
          if (!disposed && cur && cur.id === lastSongId && !ctl.isReady()) cueSong(cur)
        }, CUE_RETRY_MS)
      })
    }
    const syncCue = () => {
      const song = currentSong()
      const id = song?.id ?? null
      if (id === lastSongId) return
      lastSongId = id
      clearRetry()
      if (song) cueSong(song)
      else ctl.stop()
    }
    syncCue()
    const unsubGame = useGame.subscribe(syncCue)
    const unsubLib = useLibrary.subscribe(syncCue)
    const unsubCtl = ctl.subscribe(() => setPlayerStatus(ctl.status()))
    const timer = window.setInterval(() => setPlayerStatus(ctl.status()), 250)
    // 게임 화면 창이 가려지면 위 타이머가 늦어지므로, 진행자 창의 신호(1초마다)를 받을 때마다도 상태를 확인한다
    const unsubSync = onSyncMessage((msg) => {
      if (msg.type !== 'ping') return
      ctl.poll()
      setPlayerStatus(ctl.status())
    })

    return () => {
      disposed = true
      clearRetry()
      unregister()
      unsubGame()
      unsubLib()
      unsubCtl()
      unsubSync()
      window.clearInterval(timer)
      ctl.destroy()
      resetPlayerStatus()
    }
  }, [hostRef])
}
