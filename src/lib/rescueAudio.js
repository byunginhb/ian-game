import { createSynth, pitch } from './synth.js'

const SCALE = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93]

/** 오르골과 실 튕기는 소리. 별을 꿰맬 때마다 자장가가 한 음씩 쌓인다. */
export const createRescueAudio = () => createSynth(({ tone, splash }) => {
  const box = (midi, now, gain = 0.16) => { tone(pitch(midi), now, 0.9, gain); tone(pitch(midi) * 2.01, now, 0.45, gain * 0.4); tone(pitch(midi) * 5.4, now, 0.08, gain * 0.2) }
  return {
    hook: (now) => { tone(196, now, 0.16, 0.12, { type: 'triangle', slideTo: 294 }); splash(now, 0.05, 0.05, 2600, 1500) },
    release: (now) => tone(520, now, 0.14, 0.07, { type: 'triangle', slideTo: 260 }),
    bump: (now) => tone(150, now, 0.07, 0.1, { slideTo: 90 }),
    pick: (now, { count }) => { box(84 + Math.min(count, 8), now, 0.12); box(91 + Math.min(count, 8), now + 0.07, 0.1) },
    sew: (now, { count }) => { splash(now, 0.05, 0.12, 3000, 1500); splash(now + 0.09, 0.05, 0.12, 3400, 1700); const note = SCALE[Math.min(count - 1, 9)]; box(note, now + 0.14, 0.2); box(note - 12, now + 0.14, 0.12); box(note + 7, now + 0.24, 0.1) },
    hurt: (now) => { splash(now, 0.3, 0.26, 900, 200); tone(330, now, 0.4, 0.18, { type: 'triangle', slideTo: 98 }) },
    complete: (now) => { // 반짝반짝 작은 별 첫 소절
      [72, 72, 79, 79, 81, 81, 79].forEach((midi, i) => { box(midi, now + 0.4 + i * 0.24, 0.2); box(midi - 12, now + 0.4 + i * 0.24, 0.08) }); box(84, now + 2.2, 0.14); box(88, now + 2.2, 0.12); box(91, now + 2.2, 0.12)
    },
    failed: (now) => [79, 76, 72, 67].forEach((midi, i) => box(midi, now + i * 0.26, 0.16)),
  }
})
