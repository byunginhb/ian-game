/** 칼바람, 아삭한 껍질, 철퍽 튀는 과즙. 초고속 촬영에 들어가면 낮은 소리로 가라앉는다. */
import { createSynth, pitch } from './synth.js'

const CRISP = { watermelon: [900, 1.5], orange: [1300, 1], lemon: [1500, 0.9], kiwi: [1100, 0.8], pomegranate: [1900, 1.4], strawberry: [1000, 0.7], blueberry: [1700, 0.6], gold: [2300, 1.2] }

export const createFruitAudio = () => createSynth(({ tone, splash }) => ({
  swing(now) { splash(now, 0.13, 0.05, 1400, 4200, 1.2) },
  cut(now, { item, combo = 1 } = {}) {
    const [pitchOf, body] = CRISP[item?.kind] ?? CRISP.orange
    splash(now, 0.035, 0.34, pitchOf * 3.4, pitchOf * 1.6, 1.1) // 껍질이 끊기는 소리
    for (let i = 0; i < 3; i++) splash(now + 0.012 + i * 0.016, 0.02, 0.15, pitchOf * (2 + Math.random()), pitchOf, 3)
    splash(now + 0.03, 0.16 * body, 0.26, 950, 260, 1.3); splash(now + 0.09, 0.22, 0.08, 520, 1500, 2.4)
    tone(150 * (0.9 + Math.random() * 0.2), now, 0.1, 0.16, { slideTo: 62 })
    if (combo >= 3) tone(pitch(76 + Math.min(combo, 14)), now + 0.02, 0.24, 0.045, { attack: 0.003 })
    if (item?.kind === 'gold') [88, 92, 95, 100].forEach((midi, i) => tone(pitch(midi), now + i * 0.045, 0.7, 0.05))
  },
  slow(now) { tone(120, now + 0.05, 0.62, 0.34, { slideTo: 34, attack: 0.03 }); tone(61, now + 0.05, 0.7, 0.24, { slideTo: 30, attack: 0.04 }); splash(now + 0.05, 0.5, 0.1, 1800, 160, 0.8); splash(now + 0.5, 0.2, 0.08, 300, 3200, 1) },
  bulb(now) { splash(now, 0.03, 0.4, 7000, 5200, 1); for (let i = 0; i < 9; i++) tone(2600 + Math.random() * 3600, now + 0.01 + Math.random() * 0.22, 0.09, 0.035, { attack: 0.001 }); tone(210, now, 0.4, 0.2, { type: 'triangle', slideTo: 55 }) },
  rush(now) { [0, 0.09, 0.18].forEach((at, i) => tone(pitch(57 + i * 7), now + at, 0.5, 0.11, { type: 'triangle' })); splash(now, 0.6, 0.1, 300, 5000, 0.7) },
  tick(now) { tone(1650, now, 0.035, 0.05); tone(820, now, 0.03, 0.04) },
  start(now) { splash(now, 0.025, 0.24, 3200, 2400, 2); splash(now + 0.075, 0.03, 0.2, 2200, 1500, 2); tone(880, now + 0.2, 0.09, 0.05) },
  over(now) { splash(now, 0.03, 0.26, 3000, 2000, 2); splash(now + 0.09, 0.04, 0.2, 1700, 1100, 2); [57, 64, 69].forEach((midi, i) => tone(pitch(midi), now + 0.2 + i * 0.02, 1.8, 0.09, { attack: 0.03 })) },
}))
