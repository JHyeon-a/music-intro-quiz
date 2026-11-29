import { useRef, useState, type ChangeEvent } from 'react'
import { ConfirmDialog, PixelButton, PixelPanel } from '../../components/ui'
import { parseLibrary, toLibraryFile } from '../../lib/libraryIO'
import { playSfx } from '../../lib/sfx'
import { useGame } from '../../store/game'
import { emptyGame } from '../../store/gameLogic'
import { useLibrary } from '../../store/library'
import { toast, useUi } from '../../store/ui'
import type { Library } from '../../types'
import { PixelIcon } from './icons'

export interface BackupPanelProps {
  /** 파일에서 불러와 곡 목록을 통째로 바꾼 뒤 (화면 상태 초기화용) */
  onReplaced(): void
}

const MAX_FILE_BYTES = 5 * 1024 * 1024

function dateStamp(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(href), 1000)
}

/** 파일로 내보내기·불러오기, 코드로 저장·불러오기 */
export function BackupPanel({ onReplaced }: BackupPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<Library | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  function exportFile() {
    const lib = useLibrary.getState().snapshot()
    downloadJson(toLibraryFile(lib), `intro-quiz-${dateStamp()}.json`)
    toast(`파일로 내보냈어요 · 곡 ${lib.songs.length}개`, 'success')
  }

  function fail(message: string) {
    playSfx('error')
    toast(message, 'error')
  }

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget
    const file = input.files?.[0]
    input.value = '' // 같은 파일을 다시 골라도 동작하게
    if (!file) return
    if (file.size > MAX_FILE_BYTES) {
      fail('파일이 너무 커요. 이 앱에서 내보낸 파일인지 확인해 주세요.')
      return
    }
    let lib: Library | null = null
    try {
      lib = parseLibrary(JSON.parse(await file.text()))
    } catch {
      lib = null
    }
    if (!lib) {
      fail('곡 목록 파일이 아니거나 내용이 깨져 있어요.')
      return
    }
    setPending(lib)
    setConfirmOpen(true)
  }

  function applyPending() {
    if (!pending) return
    const game = useGame.getState()
    game.stopPlayback()
    useLibrary.getState().replaceLibrary(pending)
    useGame.setState({ ...emptyGame() })
    playSfx('select')
    toast(`곡 ${pending.songs.length}개를 불러왔어요`, 'success')
    onReplaced()
  }

  return (
    <PixelPanel title="백업 · 옮기기">
      <p className="text-sm text-mist-300">
        곡 목록과 장르·연도·팀·점수 설정을 한꺼번에 저장해요. 다른 기기에서는 파일이나 코드로 불러오면 돼요.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <PixelButton size="sm" pixel className="min-h-11 grow basis-36" onClick={exportFile}>
          <PixelIcon name="down" />
          파일로 내보내기
        </PixelButton>
        <PixelButton size="sm" pixel className="min-h-11 grow basis-36" onClick={() => fileRef.current?.click()}>
          <PixelIcon name="up" />
          파일 불러오기
        </PixelButton>
        <PixelButton
          size="sm"
          pixel
          className="min-h-11 grow basis-full"
          onClick={() => {
            playSfx('select')
            useUi.getState().openCloud()
          }}
        >
          <PixelIcon name="key" />
          코드로 저장 · 불러오기
        </PixelButton>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => void handleFile(e)}
      />

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={applyPending}
        title={`지금 곡 목록을 이 파일 내용(곡 ${pending?.songs.length ?? 0}개)으로 바꿀까요?`}
        description="장르·연도·팀·점수 설정도 파일 내용으로 바뀌고, 진행 중인 게임은 처음부터 다시 시작해요. 지금 목록이 필요하면 먼저 파일로 내보내 두세요."
        confirmLabel="바꾸기"
        danger
      />
    </PixelPanel>
  )
}
