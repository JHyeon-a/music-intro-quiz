import type { CloudPhase, CodeProblem, LoadStatus, PasswordProblem, SaveStatus } from '../../lib/cloud'

/** 코드로 저장/불러오기 창의 문구 */

export type MessageTone = 'success' | 'error' | 'info'

export interface StatusMessage {
  text: string
  tone: MessageTone
  /** 둘째 줄 도움말 */
  detail?: string
}

const SHARED = {
  locked: {
    text: '비밀번호를 여러 번 틀려서 잠겼어요',
    tone: 'error',
    detail: '잠시 뒤에 다시 해 주세요. 계속 틀리면 잠기는 시간이 최대 1시간까지 늘어나요.',
  },
  invalid: { text: '코드나 비밀번호 형식을 확인해 주세요', tone: 'error' },
  network: {
    text: '인터넷 연결이나 서버 설정을 확인해 주세요',
    tone: 'error',
    detail: '오래 안 쓰면 Supabase 무료 프로젝트가 잠시 멈춰요. 대시보드에서 다시 켤 수 있어요.',
  },
  insecure: { text: 'https 주소에서만 쓸 수 있어요', tone: 'error' },
  unsupported: { text: '이 브라우저에서는 암호화를 쓸 수 없어요', tone: 'error', detail: '최신 브라우저로 열어 주세요.' },
  not_configured: { text: '아직 서버가 연결되지 않았어요', tone: 'error' },
} as const satisfies Record<string, StatusMessage>

const SAVE: Record<SaveStatus, StatusMessage> = {
  ...SHARED,
  created: { text: '새로 저장했어요', tone: 'success', detail: '다른 기기에서 같은 코드와 비밀번호로 불러올 수 있어요.' },
  updated: {
    text: '덮어써서 저장했어요',
    tone: 'success',
    detail: '덮어쓰기 바로 전 세트는 "불러오기" 탭의 "이전 저장본 불러오기"로 되찾을 수 있어요.',
  },
  exists: { text: '저장하지 않았어요', tone: 'info', detail: '이 코드에는 이미 저장된 곡 세트가 있어요.' },
  wrong: {
    text: '코드가 이미 쓰이고 있거나 비밀번호가 틀렸어요',
    tone: 'error',
    detail: '처음 저장하는 거라면 다른 코드를 써 보세요.',
  },
  too_large: { text: '곡 세트가 너무 커서 저장할 수 없어요', tone: 'error', detail: '곡 수를 줄이거나 파일로 백업해 주세요.' },
  full: {
    text: '서버 저장 공간이 가득 찼어요',
    tone: 'error',
    detail: '지금은 곡 관리의 "파일로 내보내기"로 백업해 주세요. 서버를 관리하는 사람이 오래된 곡 세트를 지우면 다시 저장돼요.',
  },
  rate_limited: {
    text: '잠시 뒤에 다시 저장해 주세요',
    tone: 'error',
    detail: '저장 요청이 너무 잦아요. 새 코드는 같은 인터넷에서 하루에 10개까지 만들 수 있어요.',
  },
}

const LOAD: Record<LoadStatus, StatusMessage> = {
  ...SHARED,
  ok: { text: '곡 세트를 불러왔어요', tone: 'success' },
  not_found: { text: '이 코드로 저장된 곡 세트가 없어요', tone: 'error', detail: '코드 철자를 확인해 주세요.' },
  no_previous: {
    text: '이전 저장본이 없어요',
    tone: 'error',
    detail: '같은 코드에 덮어써서 저장한 적이 있어야 그 전 세트가 남아요.',
  },
  wrong: { text: '비밀번호가 틀렸어요', tone: 'error' },
  corrupt: { text: '불러온 데이터를 읽을 수 없어요', tone: 'error' },
}

/** 잠김 안내에 남은 시간을 넣는다 (서버가 알려 줬을 때만) */
function withRetry(message: StatusMessage, retryAfterSec: number | undefined): StatusMessage {
  if (!retryAfterSec) return message
  const minutes = Math.max(1, Math.ceil(retryAfterSec / 60))
  return { ...message, detail: `${minutes}분 뒤에 다시 해 주세요. 계속 틀리면 잠기는 시간이 최대 1시간까지 늘어나요.` }
}

export const saveMessage = (status: SaveStatus, retryAfterSec?: number): StatusMessage =>
  status === 'locked' ? withRetry(SAVE.locked, retryAfterSec) : SAVE[status]
export const loadMessage = (status: LoadStatus, retryAfterSec?: number): StatusMessage =>
  status === 'locked' ? withRetry(LOAD.locked, retryAfterSec) : LOAD[status]

export const CODE_ERRORS: Record<CodeProblem, string> = {
  empty: '코드를 입력해 주세요',
  short: '코드는 3자 이상이에요',
  long: '코드는 40자까지 쓸 수 있어요',
  chars: '코드에 쓸 수 없는 문자가 들어 있어요',
}

export const PASSWORD_ERRORS: Record<PasswordProblem, string> = {
  empty: '비밀번호를 입력해 주세요',
  short: '비밀번호는 6자 이상이에요',
}

/** 진행 중 버튼 문구 */
export function phaseLabel(mode: 'save' | 'load', phase: CloudPhase): string {
  if (phase === 'derive') return '암호화하는 중…'
  if (phase === 'decrypt') return '암호를 푸는 중…'
  return mode === 'save' ? '저장하는 중…' : '불러오는 중…'
}
