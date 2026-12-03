import { RIBBON, RIBBON_ART, type RibbonKind } from './assets'

/**
 * 큰 리본 (본판 높이 34px, 양쪽 꼬리). cx: 가운데, y: 본판 윗줄, w: 본판 너비 (3의 배수로 올림).
 * 시안의 banner(s, cx, y, w, 34, { tail: 16 })와 같은 자리에 그려진다.
 */
export function Ribbon({ kind, cx, y, w }: { kind: RibbonKind; cx: number; y: number; w: number }) {
  const body = Math.max(RIBBON.body * 2, Math.ceil(w / 3) * 3)
  const left = Math.round(cx - (body + RIBBON.tail * 2) / 2)
  const mid = body - RIBBON.body * 2
  const art = RIBBON_ART[kind]
  return (
    <div aria-hidden="true" className="mk-abs" style={{ left, top: y - 1, width: body + RIBBON.tail * 2, height: RIBBON.h }}>
      <img src={art.left} alt="" style={{ left: 0, top: 0, width: RIBBON.cap, height: RIBBON.h }} />
      <div
        className="mk-abs mk-tile-x"
        style={{ left: RIBBON.cap, top: 0, width: mid, height: RIBBON.h, backgroundImage: `url(${art.mid})` }}
      />
      <img src={art.right} alt="" style={{ left: RIBBON.cap + mid, top: 0, width: RIBBON.cap, height: RIBBON.h }} />
    </div>
  )
}
