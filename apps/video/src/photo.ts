export type Rgb = [number, number, number]

/** Колір тла фото за його краями. Край строкатий (товар зняли в кімнаті) — єдиного тла немає */
export function edgeColor(edge: Rgb[]): Rgb | null {
  if (!edge.length) return null
  const middle = (k: 0 | 1 | 2) => edge.map((p) => p[k]).sort((a, b) => a - b)[edge.length >> 1] as number
  const back: Rgb = [middle(0), middle(1), middle(2)]
  const near = edge.filter((p) => p.every((v, k) => Math.abs(v - (back[k] as number)) < 20)).length
  return near / edge.length >= 0.75 ? back : null
}

export const isLight = (c: Rgb | null) => c !== null && Math.min(...c) >= 225

export interface Photo {
  data: string
  size: number
  back: Rgb | null
}

/** Краще те, що на світлому тлі: темний квадрат на картці ролика видно одразу. Далі вирішує розмір */
export function betterPhoto(a: Photo, b: Photo | null, minSize: number): boolean {
  if (!b) return true
  const bothFit = a.size >= minSize && b.size >= minSize
  return bothFit && isLight(a.back) !== isLight(b.back) ? isLight(a.back) : a.size > b.size
}
