import type { ReactNode } from 'react'
import { PixelSprite, SPRITES } from '../../components/pixel'
import { PixelButton } from '../../components/ui'
import type { CloudConfigProblem } from '../../lib/cloud'

export type UnavailableReason = CloudConfigProblem | 'insecure'

const Path = ({ children }: { children: ReactNode }) => (
  <code className="bg-night-900 px-1.5 py-0.5 font-mono text-[0.8125rem] break-words text-cream">{children}</code>
)

const COPY: Record<UnavailableReason, { title: string; body: ReactNode }> = {
  missing: {
    title: '아직 서버가 연결되지 않았어요',
    body: (
      <>
        코드로 저장하려면 무료 Supabase 프로젝트를 하나 만들고, 주소와 공개 키를 <Path>.env.local</Path> 파일에 넣어야
        해요. 순서는 프로젝트 폴더의 <Path>docs/supabase-setup.md</Path>에 차근차근 적어 두었어요.
      </>
    ),
  },
  bad_url: {
    title: '서버 주소가 올바르지 않아요',
    body: (
      <>
        <Path>VITE_SUPABASE_URL</Path>에는 https://로 시작하는 Project URL을 넣어야 해요 (예:
        https://abcd1234.supabase.co). <Path>docs/supabase-setup.md</Path>를 확인해 주세요.
      </>
    ),
  },
  secret_key: {
    title: '비밀 키는 넣으면 안 돼요',
    body: (
      <>
        지금 넣은 키는 secret(service_role) 키예요. 브라우저에 들어간 키는 누구나 볼 수 있어요. Supabase에서 이 키를 새로
        발급해 바꾸고, 대신 publishable 키를 넣어 주세요. 자세한 내용은 <Path>docs/supabase-setup.md</Path>에 있어요.
      </>
    ),
  },
  insecure: {
    title: 'https 주소에서만 쓸 수 있어요',
    body: (
      <>
        암호화 기능은 보안 연결(https)이나 이 컴퓨터 주소(localhost)에서만 켜져요. 휴대폰에서 http://192.168… 같은
        주소로 열었다면, 배포한 https 주소나 컴퓨터의 localhost 주소로 열어 주세요.
      </>
    ),
  },
}

interface CloudUnavailableProps {
  reason: UnavailableReason
  onClose: () => void
  onGoSongs: () => void
}

/** 서버 설정이 없거나 암호화를 못 쓸 때 보여 주는 안내 */
export function CloudUnavailable({ reason, onClose, onGoSongs }: CloudUnavailableProps) {
  const copy = COPY[reason]
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-4">
        <div className="mt-1 hidden shrink-0 sm:block">
          <PixelSprite sprite={SPRITES.snowman} scale={3} />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <h3 className="font-pixel pixel-crisp text-lg text-gold-300">{copy.title}</h3>
          <p className="text-sm leading-relaxed text-mist-300">{copy.body}</p>
        </div>
      </div>

      <div className="px-frame px-frame-thin px-frame-mist bg-night-900 p-4">
        <p className="font-pixel pixel-crisp text-sm text-cream">그동안은 파일로 백업해 두세요</p>
        <p className="mt-2 text-sm leading-relaxed text-mist-300">
          곡 관리 화면의 <strong className="font-semibold text-cream">파일로 내보내기</strong>로 곡 목록을 파일에 저장하고,
          다른 기기에서 <strong className="font-semibold text-cream">파일 불러오기</strong>로 가져올 수 있어요.
        </p>
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        <PixelButton variant="night" onClick={onClose}>
          닫기
        </PixelButton>
        <PixelButton variant="gold" onClick={onGoSongs}>
          곡 관리로 가기
        </PixelButton>
      </div>
    </div>
  )
}
