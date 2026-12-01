import { useEffect, useState } from 'react'
import { gameSnapshot, useGame } from '../store/game'
import { useLibrary } from '../store/library'
import { setPlayerStatus, usePlayerStatus, resetPlayerStatus } from '../store/playerStatus'
import { onSyncMessage, post } from './channel'
import { executeLocalPlayback, setRemotePlayback } from './playback'

/**
 * 진행자 창(노트북)에서 쓴다.
 * - 라이브러리·게임 상태가 바뀔 때마다 게임 화면 창으로 보낸다
 * - 재생 명령을 게임 화면 창으로 보내도록 전환한다
 * - 게임 화면 창의 플레이어 상태를 받아서 재생바에 보여준다
 * 반환: 게임 화면 창이 연결됐는지, 첫 클릭(재생 허용)을 받았는지
 */
export function usePresenterSync(): { connected: boolean; armed: boolean } {
  const [connected, setConnected] = useState(false)
  const [armed, setArmed] = useState(false)

  useEffect(() => {
    setRemotePlayback(true)
    resetPlayerStatus()

    let queued = false
    const sendState = () => {
      if (queued) return
      queued = true
      queueMicrotask(() => {
        queued = false
        post({ type: 'state', library: useLibrary.getState().snapshot(), game: gameSnapshot() })
      })
    }

    const unsubGame = useGame.subscribe(sendState)
    const unsubLib = useLibrary.subscribe(sendState)
    let lastSeen = 0
    const unsubMsg = onSyncMessage((msg) => {
      if (msg.type === 'hello') {
        lastSeen = Date.now()
        setConnected(true)
        sendState()
      } else if (msg.type === 'status') {
        lastSeen = Date.now()
        setConnected(true)
        setPlayerStatus(msg.status)
      } else if (msg.type === 'audience') {
        lastSeen = Date.now()
        setConnected(true)
        setArmed(msg.armed)
      } else if (msg.type === 'bye' && msg.from === 'audience') {
        setConnected(false)
        setArmed(false)
        resetPlayerStatus()
      }
    })
    // 게임 화면 창이 상태를 2초 넘게 안 보내면 연결 끊김으로 본다
    const watchdog = window.setInterval(() => {
      if (lastSeen && Date.now() - lastSeen > 2000) {
        setConnected(false)
        setArmed(false)
      }
    }, 1000)
    // 상태가 안 바뀌어도 게임 화면 창이 끊김으로 보지 않게 가벼운 신호를 보낸다 (전체 상태는 바뀔 때만)
    const heartbeat = window.setInterval(() => post({ type: 'ping' }), 1000)
    // 이미 열려 있는 게임 화면 창에 알린다
    sendState()

    const onUnload = () => post({ type: 'bye', from: 'main' })
    window.addEventListener('pagehide', onUnload)

    return () => {
      // 진행자 화면을 떠나면(메뉴 버튼, 브라우저 뒤로 가기 등) TV에서 나오던 노래도 멈춘다
      post({ type: 'playback', cmd: { type: 'pause' } })
      setRemotePlayback(false)
      unsubGame()
      unsubLib()
      unsubMsg()
      window.clearInterval(watchdog)
      window.clearInterval(heartbeat)
      window.removeEventListener('pagehide', onUnload)
      resetPlayerStatus()
    }
  }, [])

  return { connected, armed }
}

/**
 * 게임 화면 창(모니터/TV)에서 쓴다.
 * - 진행자 창의 상태를 받아 그대로 반영한다 (이 창은 저장하지 않음: store/storage.ts)
 * - 받은 재생 명령을 이 창의 플레이어로 실행한다
 * - 이 창의 플레이어 상태를 진행자 창으로 보낸다
 * - 진행자 창이 닫히거나(bye) 조용해지면 노래를 멈춘다 (이 창에는 조작 버튼이 없으므로)
 * armed: 사용자가 이 창을 한 번 클릭했는지 (브라우저 자동재생 허용 조건). 바뀌면 진행자 창에 알린다.
 */
export function useAudienceSync(armed: boolean): { connected: boolean } {
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    let lastSeen = 0
    let alive = false
    /** 진행자 창에서 온 메시지는 무엇이든 살아 있다는 뜻 */
    const seen = () => {
      lastSeen = Date.now()
      if (!alive) {
        alive = true
        setConnected(true)
      }
    }
    const lost = () => {
      if (!alive) return
      alive = false
      setConnected(false)
      executeLocalPlayback({ type: 'pause' })
    }
    const unsubMsg = onSyncMessage((msg) => {
      if (msg.type === 'state') {
        seen()
        useLibrary.setState(msg.library)
        useGame.setState(msg.game)
      } else if (msg.type === 'playback') {
        seen()
        executeLocalPlayback(msg.cmd)
      } else if (msg.type === 'ping') {
        seen()
      } else if (msg.type === 'bye' && msg.from === 'main') {
        lastSeen = 0
        lost()
      }
    })
    post({ type: 'hello' })

    // 플레이어 상태를 진행자 창으로 (250ms마다, 바뀐 경우만 store가 갱신되므로 매번 보내도 가볍다)
    const statusTimer = window.setInterval(() => {
      post({ type: 'status', status: usePlayerStatus.getState() })
    }, 250)
    // 진행자 창이 3초 넘게 조용하면(신호는 1초마다 온다) 끊긴 것으로 보고 hello를 다시 보내 본다
    const watchdog = window.setInterval(() => {
      if (!lastSeen || Date.now() - lastSeen > 3000) {
        lost()
        post({ type: 'hello' })
      }
    }, 1500)

    const onUnload = () => post({ type: 'bye', from: 'audience' })
    window.addEventListener('pagehide', onUnload)
    return () => {
      unsubMsg()
      window.clearInterval(statusTimer)
      window.clearInterval(watchdog)
      window.removeEventListener('pagehide', onUnload)
    }
  }, [])

  useEffect(() => {
    post({ type: 'audience', armed })
    const t = window.setInterval(() => post({ type: 'audience', armed }), 1000)
    return () => window.clearInterval(t)
  }, [armed])

  return { connected }
}
