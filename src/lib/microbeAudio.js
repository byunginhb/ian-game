/** 도와줘의 소리: 젖은 손을 뽀드득 문지르는 소리와 거품 터지는 소리. */
import { createSynth, pitch } from './synth.js'

export const createMicrobeAudio = () => createSynth(({ tone, splash }) => {
  let rubbed = 0, popped = 0
  const blip = (now, high, gain) => tone(high, now, 0.05, gain, { slideTo: high * 1.9 })
  return {
    rub(now) {
      if (now - rubbed < 0.085) return
      rubbed = now
      const high = 900 + Math.random() * 700
      splash(now, 0.09, 0.16, high * 2.2, high * 3.4, 5)
      tone(high, now, 0.075, 0.035, { type: 'triangle', slideTo: high * (Math.random() < 0.5 ? 1.35 : 0.75), attack: 0.015 })
    },
    pop(now) { if (now - popped < 0.03) return; popped = now; blip(now, 900 + Math.random() * 1500, 0.05) },
    stick(now) { tone(300 + Math.random() * 90, now, 0.06, 0.05, { slideTo: 470 }) },
    lifted(now, { r = 14 } = {}) {
      const low = 620 - Math.min(380, r * 7)
      tone(low, now, 0.16, 0.24, { slideTo: low * 2.3 })
      for (let i = 0; i < 4; i++) blip(now + 0.05 + i * 0.035, 1300 + Math.random() * 1400, 0.06)
    },
    layer(now) { tone(120, now, 0.34, 0.3, { slideTo: 260 }); splash(now, 0.3, 0.2, 500, 1600, 2); for (let i = 0; i < 8; i++) blip(now + 0.06 + i * 0.03, 1000 + Math.random() * 1500, 0.05) },
    lens(now) { for (const at of [0, 0.34]) { tone(1900, now + at, 0.03, 0.12, { type: 'square' }); splash(now + at, 0.04, 0.3, 3000, 1500, 3) } splash(now + 0.05, 0.28, 0.06, 700, 1100, 6) },
    beam(now) { tone(70, now, 0.9, 0.16, { type: 'sawtooth', slideTo: 520 }); tone(2600, now + 0.5, 0.35, 0.04) },
    rinse(now) { splash(now, 1.25, 0.34, 700, 3600, 0.8); splash(now + 0.1, 1, 0.16, 2600, 900, 1.2) },
    cleared(now) { for (const [i, midi] of [79, 83, 86, 91].entries()) tone(pitch(midi), now + 0.75 + i * 0.09, 0.9, 0.11, { attack: 0.02 }) },
    found(now) { for (const [i, midi] of [88, 95].entries()) tone(pitch(midi), now + i * 0.1, 0.5, 0.08, { attack: 0.02 }) },
    second(now) { tone(1200, now, 0.05, 0.09, { type: 'triangle' }) },
    late(now) { tone(330, now, 0.4, 0.16, { slideTo: 230 }); tone(247, now + 0.24, 0.6, 0.14, { slideTo: 175 }) },
  }
})
