import { AUDIENCE_WINDOW_NAME, audienceUrl } from '../../sync/role'

export type OpenAudienceResult = 'opened' | 'focused' | 'blocked'

const FEATURES = 'popup=yes,width=1280,height=720'

/**
 * 관객용 게임 화면 창을 연다. 클릭 핸들러 안에서 부를 것 (팝업 차단 예외 조건).
 * 이미 열려 있으면 새로 불러오지 않고 앞으로만 가져온다
 * (다시 불러오면 그 창의 "클릭해서 시작"을 또 눌러야 하므로).
 */
export function openAudienceWindow(): OpenAudienceResult {
  let win: Window | null = null
  try {
    // 빈 주소로 열면 같은 이름의 창이 있을 때 그 창을 그대로 돌려준다
    win = window.open('', AUDIENCE_WINDOW_NAME, FEATURES)
  } catch {
    win = null
  }
  if (!win) return 'blocked'

  let alreadyOpen = false
  try {
    alreadyOpen = new URLSearchParams(win.location.search).get('screen') === 'audience'
  } catch {
    alreadyOpen = false
  }
  if (!alreadyOpen) {
    try {
      win.location.href = audienceUrl()
    } catch {
      return 'blocked'
    }
  }
  try {
    win.focus()
  } catch {
    /* 포커스를 막는 브라우저 */
  }
  return alreadyOpen ? 'focused' : 'opened'
}
