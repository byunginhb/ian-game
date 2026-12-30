import { createSynth, pitch } from './synth.js'

/** 네온 전기공의 소리: 지지직, 스위치 딸깍, 퓨즈 퍽, 가게가 켜지는 전기 화음, 빗소리. */
export const createNeonAudio = () => createSynth(({ tone, splash }) => {
  const buzz = (t, length, gain) => { tone(120, t, length, gain, { type: 'sawtooth' }); tone(240, t, length, gain * 0.4, { type: 'square' }); splash(t, length, gain * 1.2, 5200, 3800, 3) }
  const click = (t) => { splash(t, 0.025, 0.3, 2600, 1500, 1); tone(190, t, 0.03, 0.12, { type: 'square', slideTo: 90 }) }
  return {
    rain(t) { splash(t, 0.95, 0.018, 1500, 1100, 0.4) },
    switch(t) { click(t) },
    light(t, { found = 1 } = {}) {
      click(t); buzz(t + 0.02, 0.07, 0.07); buzz(t + 0.3, 0.16, 0.06)
      const note = pitch([64, 67, 69, 71, 74, 76, 79][Math.min(6, found - 1)])
      tone(note, t + 0.3, 0.5, 0.12, { type: 'triangle' }); tone(note * 2, t + 0.3, 0.3, 0.03, { type: 'square' })
    },
    blown(t) { click(t); splash(t + 0.03, 0.12, 0.5, 3200, 300, 0.7); tone(150, t + 0.03, 0.4, 0.2, { type: 'sawtooth', slideTo: 38 }) },
    lost(t) { splash(t, 0.2, 0.5, 2600, 200, 0.7); tone(196, t + 0.05, 1.1, 0.16, { type: 'sawtooth', slideTo: 32 }); tone(98, t + 0.05, 1.2, 0.18, { slideTo: 28 }) },
    won(t) {
      buzz(t + 0.45, 0.12, 0.08)
      splash(t + 0.7, 0.8, 0.12, 700, 1700, 2)
      for (const [i, midi] of [52, 64, 68, 71, 76, 80].entries()) tone(pitch(midi), t + 0.6 + i * 0.09, 1.5 - i * 0.1, i ? 0.075 : 0.14, { type: i ? 'square' : 'triangle' })
    },
  }
})
