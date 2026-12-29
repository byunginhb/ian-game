/** 수박 게임 소리: 나무 마림바와 과즙 튀는 소리. */
import { createSynth } from './synth.js'

// 과일이 커질수록 낮고 묵직하게, 콤보가 이어질수록 5음 음계를 따라 위로.
const ROOTS = [91, 88, 86, 84, 81, 79, 76, 74, 72, 69, 67]
const COMBO_STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19]

export const createSuikaAudio = () => createSynth(({ tone, splash, marimba }) => {
  let lastThud = 0
  return {
    drop: (now) => { tone(2500, now, 0.05, 0.035, { slideTo: 3300 }); tone(2900, now + 0.07, 0.05, 0.03, { slideTo: 2300 }) },
    thud: (now, { level, speed }) => {
      if (now - lastThud < 0.045) return
      lastThud = now
      const strength = Math.min(1, speed / 1000)
      tone(230 - level * 14, now, 0.09, 0.05 + strength * 0.16, { type: 'triangle', slideTo: 90 - level * 4 })
    },
    merge: (now, { level, combo }) => {
      const root = ROOTS[level] + COMBO_STEPS[Math.min(combo - 1, COMBO_STEPS.length - 1)]
      splash(now, 0.1 + level * 0.012, 0.16 + level * 0.018, 900 - level * 45, 2600 - level * 140)
      marimba(root, now)
      if (level > 3) marimba(root - 12, now + 0.05, 0.14)
      if (level > 6) { marimba(root + 4, now + 0.09, 0.16); marimba(root + 7, now + 0.17, 0.16) }
    },
    watermelon: (now) => { [67, 71, 74, 79, 83, 86, 91].forEach((midi, i) => marimba(midi, now + 0.12 + i * 0.085, 0.22)); splash(now, 0.35, 0.3, 500, 1700, 0.8) },
    punch: (now) => { [72, 76, 79, 84, 88, 91, 96].forEach((midi, i) => marimba(midi, now + i * 0.07, 0.22)); splash(now, 0.38, 0.4, 400, 3200, 0.7) },
    shake: (now) => { for (let i = 0; i < 6; i++) { tone(170 + (i % 2) * 45, now + i * 0.115, 0.07, 0.22, { type: 'triangle', slideTo: 80 }); splash(now + i * 0.115, 0.04, 0.12, 1200, 700) } },
    reward: (now) => { marimba(84, now + 0.3, 0.14); marimba(91, now + 0.4, 0.14) },
    warn: (now) => { tone(330, now, 0.09, 0.12, { type: 'triangle' }); tone(330, now + 0.14, 0.09, 0.12, { type: 'triangle' }) },
    over: (now) => [79, 76, 72, 67].forEach((midi, i) => marimba(midi, now + i * 0.16, 0.2)),
  }
})
