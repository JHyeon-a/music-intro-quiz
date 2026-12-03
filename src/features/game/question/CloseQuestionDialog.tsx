import { Dialog, PixelButton } from '../../../components/ui'
import type { QuestionActions } from './useQuestionActions'

/** 이미 들려줬거나 정답을 공개한 문제를 닫을 때: 아무도 못 맞힘 / 문제 취소 고르기 */
export function CloseQuestionDialog({ dialog }: { dialog: QuestionActions['closeDialog'] }) {
  return (
    <Dialog
      open={dialog.open}
      onClose={dialog.onClose}
      title="이 문제를 어떻게 닫을까요?"
      description="이미 노래를 들려줬거나 정답을 공개한 문제예요."
      width={520}
      footer={
        <PixelButton onClick={dialog.onClose} data-autofocus="">
          계속 진행
        </PixelButton>
      }
    >
      <div className="flex flex-col gap-3">
        <CloseChoice
          title="아무도 못 맞힘"
          detail="0점으로 끝내고 차례를 다음 팀으로 넘겨요. 이 곡은 이번 게임에서 다시 안 나와요."
          onClick={dialog.onPass}
        />
        <CloseChoice
          title="문제 취소 (곡 되돌리기)"
          detail="없던 문제로 해요. 이 곡은 다시 뽑힐 수 있고, 차례는 그대로예요. 칸을 잘못 열었을 때 써요."
          onClick={dialog.onCancel}
        />
      </div>
    </Dialog>
  )
}

/** 닫는 방법 고르기 버튼 (제목 + 설명) */
function CloseChoice({ title, detail, onClick }: { title: string; detail: string; onClick(): void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="px-frame px-frame-soft flex flex-col items-start gap-1.5 bg-night-700 px-4 py-3.5 text-left transition-colors hover:bg-night-600 hover:[--px-c:var(--color-gold-400)]"
    >
      <span className="font-pixel pixel-crisp text-lg leading-tight text-cream">{title}</span>
      <span className="text-sm leading-relaxed text-mist-300">{detail}</span>
    </button>
  )
}
