import { createSynth } from './synth.js'

const SCALE = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96]

/** 공사장의 묵직한 쿵, 딱 맞으면 실로폰이 한 음씩 올라간다. */
export const createStackAudio = () => createSynth(({ tone, splash, marimba }) => ({
  release: (now) => { splash(now, 0.09, 0.1, 2600, 900); tone(520, now, 0.05, 0.05, { type: 'square', slideTo: 300 }) },
  land: (now, { perfect, streak }) => {
    tone(130, now, 0.16, 0.42, { type: 'triangle', slideTo: 48 }); splash(now, 0.13, 0.26, 420, 130, 0.8)
    if (perfect) { const note = SCALE[Math.min(streak - 1, SCALE.length - 1)]; marimba(note, now + 0.02, 0.26); marimba(note + 7, now + 0.09, 0.15) }
  },
  grow: (now) => [79, 84, 88, 91].forEach((midi, i) => marimba(midi, now + 0.12 + i * 0.06, 0.2)),
  miss: (now) => { tone(420, now, 0.8, 0.2, { type: 'triangle', slideTo: 70 }); splash(now + 0.75, 0.5, 0.42, 300, 70, 0.6) },
  milestone: (now) => [72, 76, 79, 84, 79, 84].forEach((midi, i) => marimba(midi, now + i * 0.09, 0.2)),
}))
