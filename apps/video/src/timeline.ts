/** Сценарій ролика в секундах: сцена й звук звіряються з одним розкладом */
export const FPS = 30
export const WIDTH = 1080
export const HEIGHT = 1920

export const T = {
  /** Питання й кнопки з'являються після того, як людина прочитала товар і ціни */
  question: 2.7,
  /** Відлік 3, 2, 1 */
  count: [3.5, 4.4, 5.3],
  /** Графік малюється від reveal до stamp, тоді падає вирок */
  reveal: 6.2,
  stamp: 9.0,
  fact: 9.5,
  outro: 12.8,
  end: 15.6,
} as const

/** Квадратики на заставці, як у результаті гри: чергування вгаданих і ні */
export const SQUARES = [true, true, false, true, true, true, false, true, true, true]
export const squareAt = (i: number): number => T.outro + 0.5 + i * 0.09
