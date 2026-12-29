import { createSynth } from './synth.js'

const SCALE = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88]

/** 돌 깨지는 소리와 나무 판자. 한 번에 많이 깰수록 음이 올라간다. */
export const createDigAudio = () => createSynth(({ tone, splash, marimba }) => ({
  launch: (now) => tone(260, now, 0.1, 0.16, { type: 'triangle', slideTo: 520 }),
  wall: (now) => tone(190, now, 0.04, 0.07, { type: 'triangle', slideTo: 120 }),
  plank: (now) => { tone(330, now, 0.08, 0.24, { type: 'triangle', slideTo: 210 }); splash(now, 0.03, 0.08, 1800, 900) },
  crack: (now) => { splash(now, 0.07, 0.2, 2600, 900); tone(210, now, 0.05, 0.12, { type: 'square', slideTo: 130 }) },
  break: (now, { combo }) => { splash(now, 0.12, 0.2, 1500, 320, 0.9); marimba(SCALE[Math.min(combo - 1, SCALE.length - 1)], now, 0.17) },
  blast: (now) => { splash(now, 0.5, 0.6, 600, 60, 0.5); tone(90, now, 0.45, 0.5, { type: 'triangle', slideTo: 32 }) },
  item: (now) => [76, 81, 88].forEach((midi, i) => marimba(midi, now + i * 0.06, 0.18)),
  lost: (now) => { tone(300, now, 0.4, 0.2, { type: 'triangle', slideTo: 90 }) },
  empty: (now) => [67, 63, 60, 55].forEach((midi, i) => marimba(midi, now + i * 0.17, 0.22)),
  clear: (now) => { [60, 67, 72, 76, 79, 84, 88, 91].forEach((midi, i) => marimba(midi, now + i * 0.1, 0.22)); splash(now + 0.1, 1.1, 0.08, 3000, 6000, 0.6) },
}))
