/**
 * 이 브라우저 창의 역할.
 * - main: 일반 창 (한 화면 모드 또는 진행자 화면)
 * - audience: 진행자 화면 모드에서 모니터/TV에 띄우는 게임 화면 (?screen=audience)
 */
export type WindowRole = 'main' | 'audience'

export const windowRole: WindowRole =
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('screen') === 'audience'
    ? 'audience'
    : 'main'

export const isAudienceWindow = windowRole === 'audience'

/** 게임 화면(관객용) 창 주소 */
export function audienceUrl(): string {
  const u = new URL(location.href)
  u.search = '?screen=audience'
  u.hash = ''
  return u.toString()
}

export const AUDIENCE_WINDOW_NAME = 'introquiz-audience'
