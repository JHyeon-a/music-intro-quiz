/**
 * 짧은 랜덤 id. crypto.randomUUID는 https/localhost에서만 되므로
 * 같은 와이파이의 다른 기기(http://192.168...)에서도 되게 Math.random을 쓴다.
 */
export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3)
}
