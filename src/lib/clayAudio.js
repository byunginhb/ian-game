/** 말랑한 점토 소리. 뽁, 철퍽, 그리고 입으로 낸 듯한 "우와" 소리. */
import { createSynth, pitch } from './synth.js'

export const createClayAudio = () => createSynth(({ tone, splash }) => {
  const pop = (t, note, gain = 0.2) => { tone(pitch(note), t, 0.09, gain, { slideTo: pitch(note + 14), attack: 0.004 }); splash(t, 0.03, gain * 0.5, 1800, 900, 3) }
  const squish = (t, gain = 0.3, low = 300) => { splash(t, 0.16, gain, low * 4, low, 2.2); tone(low * 0.6, t, 0.13, gain * 0.6, { slideTo: low * 0.25 }) }
  /** 모음이 바뀌는 입소리 */
  const voice = (t, from, to, length, gain = 0.16) => {
    tone(pitch(from), t, length, gain * 0.7, { type: 'triangle', slideTo: pitch(to), attack: 0.05 })
    tone(pitch(from) * 2.02, t, length * 0.9, gain * 0.35, { slideTo: pitch(to) * 2.6, attack: 0.07 })
    tone(pitch(from) * 3.4, t + 0.03, length * 0.6, gain * 0.12, { slideTo: pitch(to) * 2.9, attack: 0.05 })
  }
  let popped = 0, shot = 0
  const often = (t, last, gap) => t - last < gap
  return {
    build: (t) => { squish(t, 0.34, 260); pop(t + 0.1, 55) },
    upgrade: (t) => { squish(t, 0.26, 360); [60, 64, 69].forEach((note, i) => pop(t + 0.08 + i * 0.07, note, 0.17)) },
    sell: (t) => { squish(t, 0.3, 200); pop(t + 0.1, 48, 0.14) },
    pick: (t) => pop(t, 62, 0.1),
    deny: (t) => voice(t, 45, 40, 0.16, 0.12),
    shoot(t, key) {
      if (often(t, shot, 0.05)) return
      shot = t
      if (key === 'cannon') { tone(110, t, 0.18, 0.26, { slideTo: 46 }); splash(t, 0.08, 0.2, 700, 250, 1) } else if (key === 'frost') pop(t, 74, 0.07)
      else if (key === 'bolt') { tone(1500, t, 0.09, 0.05, { type: 'square', slideTo: 300 }); splash(t, 0.07, 0.1, 5200, 1800, 2) } else if (key === 'sniper') { splash(t, 0.05, 0.24, 2600, 800, 1.5); tone(320, t, 0.07, 0.14, { slideTo: 90 }) } else splash(t, 0.045, 0.1, 2400, 1300, 4)
    },
    kill(t, combo) { if (often(t, popped, 0.045)) return; popped = t; squish(t, 0.16, 420); pop(t + 0.02, 58 + Math.min(12, combo), 0.17) },
    boss: (t) => { voice(t, 38, 31, 0.5, 0.3); voice(t + 0.38, 36, 29, 0.6, 0.3); squish(t, 0.35, 130) },
    bossDown: (t) => { squish(t, 0.5, 150); voice(t, 52, 34, 0.7, 0.26); for (let i = 0; i < 6; i++) pop(t + 0.14 + i * 0.06, 50 + i * 4, 0.14) },
    leak: (t) => { voice(t, 57, 45, 0.32, 0.22); squish(t, 0.2, 180) },
    clap: (t) => { splash(t, 0.05, 0.7, 2600, 1100, 0.8); splash(t + 0.004, 0.13, 0.3, 900, 400, 1.2) },
    meteor: (t) => tone(900, t, 0.24, 0.13, { slideTo: 120, type: 'triangle' }),
    impact: (t) => { squish(t, 0.7, 110); tone(70, t, 0.34, 0.45, { slideTo: 30 }) },
    freeze: (t) => [86, 91, 95, 98].forEach((note, i) => tone(pitch(note), t + i * 0.045, 0.3, 0.06)),
    confuse: (t) => { voice(t, 60, 69, 0.22, 0.17); voice(t + 0.2, 69, 58, 0.3, 0.17) },
    thunder: (t) => { splash(t, 0.4, 0.55, 3800, 180, 0.7); tone(140, t + 0.02, 0.4, 0.3, { slideTo: 36, type: 'triangle' }) },
    won: (t) => { [60, 64, 67, 72, 76].forEach((note, i) => pop(t + i * 0.1, note, 0.24)); voice(t + 0.52, 60, 72, 0.6, 0.24) },
    lost: (t) => { voice(t, 55, 48, 0.3, 0.24); voice(t + 0.3, 50, 38, 0.65, 0.24); squish(t + 0.75, 0.3, 140) },
  }
})
