import { useUi } from '../store/ui'

/**
 * 8비트 효과음 — WebAudio로 즉석에서 합성하는 칩튠 소리 (음원 파일 없음).
 * AudioContext는 처음 부를 때 만든다 → 반드시 클릭 같은 사용자 동작 안에서 부를 것.
 * 소리 끔(useUi.soundOn)이면 조용히 넘어가고, 어떤 경우에도 오류를 던지지 않는다.
 */
export type SfxName =
  | 'start' // 시작 화면 START
  | 'select' // 메뉴·버튼 선택
  | 'open' // 칸 열기 (선물 여는 소리)
  | 'tick' // 재생 버튼
  | 'reveal' // 정답 공개 팡파르 짧게
  | 'coin' // 점수 획득
  | 'pass' // 아무도 못 맞힘
  | 'win' // 우승
  | 'draw' // 공 뽑기: 공이 섞이는 소리 (~0.75초)
  | 'drawn' // 공 뽑기: 공이 톡 나오는 소리
  | 'error'

type Wave = 'pulse' | 'square' | 'triangle'

interface Note {
  /** 시작 시각 (초, 소리 시작 기준) */
  at: number
  /** MIDI 음 번호 (69 = A4 440Hz) */
  note: number
  /** 길이 (초) */
  dur: number
  wave?: Wave
  /** 0~1 상대 음량 (기본 1) */
  vol?: number
  /** 끝날 때 이 음으로 미끄러짐 */
  slideTo?: number
  /** true면 치자마자 사그라드는 소리, 아니면 살짝 유지 후 끝 */
  pluck?: boolean
}

const MASTER_GAIN = 0.07
/** 파형마다 체감 음량이 달라서 맞춘다 */
const WAVE_GAIN: Record<Wave, number> = { pulse: 0.55, square: 0.42, triangle: 0.95 }

let ctx: AudioContext | null = null
let master: GainNode | null = null
let pulse25: PeriodicWave | null = null
let noise: AudioBuffer | null = null
let unavailable = false

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

/** 듀티 25% 펄스파 (패미컴 느낌). 푸리에 계수로 만든다. */
function makePulse(c: AudioContext, duty: number): PeriodicWave {
  const n = 48
  const real = new Float32Array(n)
  const imag = new Float32Array(n)
  for (let k = 1; k < n; k++) {
    real[k] = Math.sin(2 * Math.PI * k * duty) / (Math.PI * k)
    imag[k] = (2 * Math.sin(Math.PI * k * duty) ** 2) / (Math.PI * k)
  }
  return c.createPeriodicWave(real, imag)
}

function getAudio(): { c: AudioContext; out: AudioNode } | null {
  if (unavailable || typeof window === 'undefined') return null
  if (!ctx || ctx.state === 'closed') {
    const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }
    const AC = w.AudioContext || w.webkitAudioContext
    if (!AC) {
      unavailable = true
      return null
    }
    const c = new AC()
    // 네모파의 거친 고음을 살짝 깎아 귀가 편하게
    const soften = c.createBiquadFilter()
    soften.type = 'lowpass'
    soften.frequency.value = 7200
    soften.Q.value = 0.4
    const gain = c.createGain()
    gain.gain.value = MASTER_GAIN
    gain.connect(soften)
    soften.connect(c.destination)

    const len = Math.floor(c.sampleRate * 0.3)
    const buf = c.createBuffer(1, len, c.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1

    ctx = c
    master = gain
    noise = buf
    try {
      pulse25 = makePulse(c, 0.25)
    } catch {
      pulse25 = null
    }
  }
  if (ctx.state !== 'running') {
    ctx.resume().catch(() => {
      // 사용자 동작 밖이면 거절될 수 있다 — 다음 클릭 때 다시 시도
    })
  }
  return master ? { c: ctx, out: master } : null
}

function play(c: AudioContext, out: AudioNode, t0: number, n: Note) {
  const wave = n.wave ?? 'pulse'
  const osc = c.createOscillator()
  if (wave === 'pulse' && pulse25) osc.setPeriodicWave(pulse25)
  else osc.type = wave === 'triangle' ? 'triangle' : 'square'

  const start = t0 + n.at
  const end = start + n.dur
  osc.frequency.setValueAtTime(hz(n.note), start)
  if (n.slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(hz(n.slideTo), end)

  const peak = (n.vol ?? 1) * WAVE_GAIN[wave]
  const attack = Math.min(0.006, n.dur / 4)
  const g = c.createGain()
  g.gain.setValueAtTime(0, start)
  g.gain.linearRampToValueAtTime(peak, start + attack)
  if (n.pluck) {
    g.gain.exponentialRampToValueAtTime(0.0001, end)
  } else {
    const release = Math.min(0.04, n.dur / 3)
    g.gain.linearRampToValueAtTime(peak * 0.6, Math.max(start + attack, end - release))
    g.gain.linearRampToValueAtTime(0, end)
  }

  osc.connect(g)
  g.connect(out)
  osc.start(start)
  osc.stop(end + 0.02)
  osc.onended = () => {
    osc.disconnect()
    g.disconnect()
  }
}

/** 짧은 잡음 (선물 포장지 찢는 느낌). 대역 필터 주파수를 쓸어 올린다. */
function rustle(c: AudioContext, out: AudioNode, t0: number, at: number, dur: number, vol: number) {
  if (!noise) return
  const src = c.createBufferSource()
  src.buffer = noise
  const band = c.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = 1.2
  const start = t0 + at
  const end = start + dur
  band.frequency.setValueAtTime(1400, start)
  band.frequency.exponentialRampToValueAtTime(5200, end)
  const g = c.createGain()
  g.gain.setValueAtTime(0, start)
  g.gain.linearRampToValueAtTime(vol, start + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, end)
  src.connect(band)
  band.connect(g)
  g.connect(out)
  src.start(start)
  src.stop(end + 0.02)
  src.onended = () => {
    src.disconnect()
    band.disconnect()
    g.disconnect()
  }
}

/** 아주 짧은 '딸깍' (공끼리 부딪는 소리): 좁은 대역의 잡음을 순간만 */
function clack(c: AudioContext, out: AudioNode, t0: number, at: number, freq: number, vol: number) {
  if (!noise) return
  const src = c.createBufferSource()
  src.buffer = noise
  const band = c.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = 5
  band.frequency.value = freq
  const start = t0 + at
  const g = c.createGain()
  g.gain.setValueAtTime(0, start)
  g.gain.linearRampToValueAtTime(vol, start + 0.002)
  g.gain.exponentialRampToValueAtTime(0.0001, start + 0.04)
  src.connect(band)
  band.connect(g)
  g.connect(out)
  // 잡음 버퍼(0.3초)의 아무 데서나 시작해서 딸깍마다 소리가 조금씩 다르게
  src.start(start, (freq % 997) / 4000)
  src.stop(start + 0.05)
  src.onended = () => {
    src.disconnect()
    band.disconnect()
    g.disconnect()
  }
}

/** 낮게 깔리는 바람 소리 (추첨기 송풍): 잡음을 되풀이하며 저역만 */
function air(c: AudioContext, out: AudioNode, t0: number, dur: number, vol: number) {
  if (!noise) return
  const src = c.createBufferSource()
  src.buffer = noise
  src.loop = true
  const low = c.createBiquadFilter()
  low.type = 'lowpass'
  low.frequency.value = 700
  const g = c.createGain()
  const end = t0 + dur
  g.gain.setValueAtTime(0, t0)
  g.gain.linearRampToValueAtTime(vol, t0 + 0.08)
  g.gain.linearRampToValueAtTime(vol * 0.7, end - 0.12)
  g.gain.linearRampToValueAtTime(0, end)
  src.connect(low)
  low.connect(g)
  g.connect(out)
  src.start(t0)
  src.stop(end + 0.02)
  src.onended = () => {
    src.disconnect()
    low.disconnect()
    g.disconnect()
  }
}

type Recipe = (c: AudioContext, out: AudioNode, t0: number) => void

const notes =
  (list: Note[]): Recipe =>
  (c, out, t0) => {
    for (const n of list) play(c, out, t0, n)
  }

/* MIDI 번호: C4 60, C5 72, C6 84, C7 96 */
const RECIPES: Record<SfxName, Recipe> = {
  // 반짝이는 상승 아르페지오 (~0.6초)
  start: notes([
    ...[72, 76, 79, 84, 88, 91].map((note, i): Note => ({ at: i * 0.06, note, dur: 0.1, vol: 0.8 })),
    { at: 0.36, note: 96, dur: 0.26, vol: 0.6 },
    { at: 0.36, note: 72, dur: 0.26, wave: 'triangle', vol: 0.9 },
  ]),

  // 아주 짧은 '삑'
  select: notes([{ at: 0, note: 88, slideTo: 93, dur: 0.05, vol: 0.5, pluck: true }]),

  // 상승 스윕 + 포장지 잡음 + 반짝임
  open: (c, out, t0) => {
    rustle(c, out, t0, 0, 0.14, 0.55)
    play(c, out, t0, { at: 0.02, note: 57, slideTo: 81, dur: 0.24, vol: 0.55 })
    play(c, out, t0, { at: 0.26, note: 100, dur: 0.07, vol: 0.32, pluck: true })
    play(c, out, t0, { at: 0.31, note: 103, dur: 0.07, vol: 0.32, pluck: true })
    play(c, out, t0, { at: 0.36, note: 108, dur: 0.09, vol: 0.3, pluck: true })
  },

  // 재생 버튼: 짧고 단단한 '톡'
  tick: notes([{ at: 0, note: 81, dur: 0.04, wave: 'square', vol: 0.5, pluck: true }]),

  // 짧은 4음 팡파르
  reveal: notes([
    { at: 0, note: 79, dur: 0.08, vol: 0.75 },
    { at: 0.085, note: 84, dur: 0.08, vol: 0.75 },
    { at: 0.17, note: 88, dur: 0.08, vol: 0.75 },
    { at: 0.255, note: 91, dur: 0.34, vol: 0.75 },
    { at: 0.255, note: 88, dur: 0.34, wave: 'square', vol: 0.3 },
    { at: 0.255, note: 60, dur: 0.34, wave: 'triangle', vol: 0.9 },
  ]),

  // 두 음 동전 소리
  coin: notes([
    { at: 0, note: 83, dur: 0.07, wave: 'square', vol: 0.6 },
    { at: 0.07, note: 88, dur: 0.34, wave: 'square', vol: 0.6, pluck: true },
  ]),

  // 부드럽게 내려가는 세 음 (마지막은 살짝 처짐)
  pass: notes([
    { at: 0, note: 76, dur: 0.14, wave: 'triangle', vol: 0.85 },
    { at: 0.15, note: 72, dur: 0.14, wave: 'triangle', vol: 0.85 },
    { at: 0.3, note: 67, slideTo: 66, dur: 0.32, wave: 'triangle', vol: 0.85 },
  ]),

  // 우승 징글 (~1.6초, 이 앱을 위해 새로 지은 짧은 선율)
  win: (c, out, t0) => {
    const s = 0.1 // 8분음표 한 칸
    const melody: Array<[number, number, number]> = [
      // [칸, 음, 길이(칸)]
      [0, 79, 1],
      [1, 84, 1],
      [2, 88, 1],
      [3, 91, 2],
      [5, 88, 1],
      [6, 91, 1],
      [7, 93, 2],
      [9, 89, 1],
      [10, 93, 1],
      [11, 96, 4],
    ]
    for (const [at, note, len] of melody) play(c, out, t0, { at: at * s, note, dur: len * s - 0.01, vol: 0.7 })
    // 마지막 화음
    play(c, out, t0, { at: 11 * s, note: 88, dur: 0.4, wave: 'square', vol: 0.28 })
    play(c, out, t0, { at: 11 * s, note: 91, dur: 0.4, wave: 'square', vol: 0.24 })
    // 통통 튀는 베이스
    const bass: Array<[number, number, number]> = [
      [0, 60, 1],
      [2, 67, 1],
      [4, 72, 1],
      [6, 67, 1],
      [7, 65, 2],
      [9, 72, 2],
      [11, 60, 4],
    ]
    for (const [at, note, len] of bass) {
      play(c, out, t0, { at: at * s, note, dur: len * s - 0.015, wave: 'triangle', vol: 0.9 })
    }
    // 끝 반짝임
    play(c, out, t0, { at: 1.4, note: 100, dur: 0.06, vol: 0.3, pluck: true })
    play(c, out, t0, { at: 1.46, note: 103, dur: 0.06, vol: 0.3, pluck: true })
    play(c, out, t0, { at: 1.52, note: 108, dur: 0.09, vol: 0.28, pluck: true })
  },

  // 추첨기 바람 + 공이 이리저리 부딪는 딸깍 소리 (간격·높이는 정해진 순서로 흔들어 매번 같게)
  draw: (c, out, t0) => {
    const dur = 0.75
    air(c, out, t0, dur, 0.22)
    let t = 0
    for (let k = 0; t < dur - 0.06; k++) {
      clack(c, out, t0, t, 2300 + ((k * 1543) % 2900), 0.38 + ((k * 7) % 5) * 0.06)
      if (k % 3 === 1) {
        play(c, out, t0, { at: t, note: 86 + ((k * 5) % 10), dur: 0.03, wave: 'square', vol: 0.16, pluck: true })
      }
      t += 0.03 + ((k * 37) % 45) / 1000
    }
  },

  // 공이 '뽕' 하고 나온 뒤 반짝 세 음
  drawn: (c, out, t0) => {
    rustle(c, out, t0, 0, 0.06, 0.45)
    play(c, out, t0, { at: 0, note: 64, slideTo: 79, dur: 0.08, wave: 'square', vol: 0.5 })
    play(c, out, t0, { at: 0.09, note: 88, dur: 0.07, vol: 0.5, pluck: true })
    play(c, out, t0, { at: 0.15, note: 91, dur: 0.07, vol: 0.45, pluck: true })
    play(c, out, t0, { at: 0.21, note: 96, dur: 0.22, vol: 0.45, pluck: true })
    play(c, out, t0, { at: 0.21, note: 72, dur: 0.22, wave: 'triangle', vol: 0.8 })
  },

  // 낮고 짧은 '부-부'
  error: notes([
    { at: 0, note: 45, slideTo: 43, dur: 0.09, wave: 'square', vol: 0.65 },
    { at: 0.11, note: 43, slideTo: 41, dur: 0.13, wave: 'square', vol: 0.65 },
  ]),
}

const noop = () => {}

/** 가장 긴 효과음(우승 징글)보다 넉넉히: 이 시간이 지나면 소리 하나의 볼륨 노드를 정리한다 */
const SFX_CLEANUP_MS = 4000

/**
 * 효과음 재생. 사용자 동작(클릭·키) 처리기 안에서만, 조작하는 창에서만 부를 것.
 * 돌려주는 함수를 부르면 그 소리를 바로 줄여서 끈다 (건너뛰기 등).
 */
export function playSfx(name: SfxName): () => void {
  try {
    if (!useUi.getState().soundOn) return noop
    const audio = getAudio()
    if (!audio) return noop
    const recipe = RECIPES[name]
    if (!recipe) return noop
    const { c, out } = audio
    // 소리마다 볼륨 노드를 따로 둬서 중간에 끊을 수 있게 한다
    const gain = c.createGain()
    gain.connect(out)
    recipe(c, gain, c.currentTime + 0.012)
    let done = false
    const release = (fade: boolean) => {
      if (done) return
      done = true
      try {
        if (fade) gain.gain.setTargetAtTime(0, c.currentTime, 0.012)
        window.setTimeout(() => gain.disconnect(), fade ? 150 : 0)
      } catch {
        /* 오디오가 이미 닫힘 */
      }
    }
    window.setTimeout(() => release(false), SFX_CLEANUP_MS)
    return () => release(true)
  } catch {
    // 소리는 실패해도 게임은 계속된다
    return noop
  }
}
