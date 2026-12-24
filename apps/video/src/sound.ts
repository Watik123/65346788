import { SQUARES, squareAt, T } from './timeline'

/**
 * Звук ролика, порахований формулами: чужої музики тут немає, тож претензій від правовласників не буде.
 * Лише ефекти: під них у самому застосунку зручно підкласти популярний трек.
 */
const RATE = 44100

type Voice = (t: number) => number

const env = (t: number, attack: number, decay: number) => (t < 0 ? 0 : t < attack ? t / attack : Math.exp(-(t - attack) / decay))
const sine = (freq: number, t: number) => Math.sin(2 * Math.PI * freq * t)

/** Глухий удар: тон швидко падає донизу */
const thump = (at: number, gain: number): Voice => (t) => {
  const x = t - at
  return x < 0 || x > 0.7 ? 0 : gain * env(x, 0.003, 0.13) * Math.sin(2 * Math.PI * (48 * x + (110 / 22) * (1 - Math.exp(-22 * x))))
}
/** М'яка нота з обертоном */
const note = (at: number, freq: number, gain: number, decay = 0.25): Voice => (t) => {
  const x = t - at
  return x < 0 || x > decay * 7 ? 0 : gain * env(x, 0.004, decay) * (sine(freq, x) + 0.3 * sine(freq * 2, x) + 0.12 * sine(freq * 3, x))
}
/** Наростання під графік */
const riser = (from: number, to: number, gain: number): Voice => (t) => {
  if (t < from || t > to) return 0
  const x = t - from
  const d = to - from
  const phase = 2 * Math.PI * (160 * x + (260 * x * x) / (2 * d))
  return gain * (x / d) ** 1.5 * Math.min(1, (to - t) / 0.04) * (Math.sin(phase) + 0.25 * Math.sin(2 * phase))
}

export function voices(real: boolean): Voice[] {
  const verdict = real
    ? [523.25, 659.25, 783.99, 1046.5].map((f, i) => note(T.stamp + i * 0.09, f, 0.22, 0.35))
    : [311.13, 293.66, 277.18, 220].map((f, i) => note(T.stamp + 0.02 + i * 0.2, f, 0.24, i === 3 ? 0.5 : 0.16))
  return [
    thump(0, 0.8),
    thump(T.question, 0.45),
    ...T.count.map((at, i) => note(at, i === 2 ? 1174.66 : 880, 0.2, 0.07)),
    riser(T.reveal, T.stamp, 0.16),
    thump(T.stamp, 0.95),
    ...verdict,
    thump(T.outro, 0.4),
    ...SQUARES.map((ok, i) => note(squareAt(i), ok ? 659.25 + i * 40 : 246.94, 0.11, 0.06)),
  ]
}

/** Готовий WAV: 16 біт, моно */
export function soundtrack(real: boolean): Buffer {
  const n = Math.round(T.end * RATE)
  const list = voices(real)
  const out = Buffer.alloc(44 + n * 2)
  out.write('RIFF', 0)
  out.writeUInt32LE(36 + n * 2, 4)
  out.write('WAVEfmt ', 8)
  out.writeUInt32LE(16, 16)
  out.writeUInt16LE(1, 20)
  out.writeUInt16LE(1, 22)
  out.writeUInt32LE(RATE, 24)
  out.writeUInt32LE(RATE * 2, 28)
  out.writeUInt16LE(2, 32)
  out.writeUInt16LE(16, 34)
  out.write('data', 36)
  out.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) {
    const t = i / RATE
    let v = 0
    for (const voice of list) v += voice(t)
    // Насичення замість різкого обрізання
    out.writeInt16LE(Math.round(Math.tanh(v) * 32000), 44 + i * 2)
  }
  return out
}
