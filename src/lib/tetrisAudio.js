/** 유리와 종. 배음이 어긋난 높은 소리를 길게 끌고, 조금 늦은 메아리로 성당의 울림을 낸다. */
import { createSynth, pitch } from './synth.js'

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19]

export const createTetrisAudio = () => createSynth(({ tone, splash }) => {
  const echo = (start, gain, make) => { make(start, gain); make(start + 0.19, gain * 0.34); make(start + 0.43, gain * 0.13) }
  const glass = (midi, start, gain, length = 0.7) => {
    tone(pitch(midi), start, length, gain, { attack: 0.002 })
    tone(pitch(midi) * 2.76, start, length * 0.5, gain * 0.36, { attack: 0.002 })
    tone(pitch(midi) * 5.4, start, length * 0.16, gain * 0.2, { attack: 0.002 })
  }
  const bell = (midi, start, gain, length = 3.2) => {
    for (const [ratio, power, long] of [[0.5, 0.5, 1], [1, 0.9, 0.8], [1.2, 0.5, 0.55], [1.5, 0.3, 0.5], [2, 0.6, 0.4], [2.52, 0.24, 0.24], [3.01, 0.16, 0.16]]) tone(pitch(midi) * ratio, start, length * long, gain * power, { attack: 0.004 })
  }
  return {
    move(now) { glass(98, now, 0.018, 0.05) },
    rotate(now) { glass(91, now, 0.04, 0.12) },
    hold(now) { glass(79, now, 0.06, 0.3); glass(86, now + 0.07, 0.05, 0.3) },
    // 납틀에 유리가 끼워지는 소리
    lock(now, { distance = 0 } = {}) {
      tone(150, now, 0.12, 0.12 + Math.min(0.12, distance * 0.008), { slideTo: 70 })
      splash(now, 0.05, 0.1, 2400, 1200, 2)
      echo(now, 0.05, (at, gain) => glass(84, at, gain, 0.3))
    },
    crack(now) { for (let i = 0; i < 4; i++) splash(now + i * 0.035, 0.03, 0.12, 5200 + i * 700, 3800, 5) },
    break(now, { count = 1 } = {}) {
      echo(now, 0.3 + count * 0.05, (at, gain) => { splash(at, 0.34, gain, 7600, 3000, 0.8); splash(at, 0.12, gain * 0.6, 2600, 900, 1) })
      for (let i = 0; i < 7 + count * 4; i++) glass(94 + Math.floor(Math.random() * 20), now + 0.03 + Math.random() * 0.5, 0.03, 0.22)
    },
    clink(now) { glass(98 + Math.floor(Math.random() * 14), now, 0.028, 0.16) },
    // 줄을 지우면 종이 울리고, 이어서 지울수록 높아진다.
    clear(now, { count = 1, combo = 1 } = {}) {
      const base = 60 + SCALE[Math.min(combo - 1, SCALE.length - 1)]
      for (let i = 0; i < count; i++) bell(base + SCALE[i * 2 % 6], now + 0.16 + i * 0.13, 0.1)
      if (count === 4) { bell(36, now + 0.16, 0.24, 4.6); bell(48, now + 0.7, 0.14, 4) }
    },
    rose(now) { [60, 64, 67, 72, 76, 79].forEach((midi, i) => bell(midi, now + 0.4 + i * 0.16, 0.085)); bell(36, now + 0.4, 0.2, 5) },
    over(now) { [67, 64, 60, 55].forEach((midi, i) => bell(midi, now + 0.1 + i * 0.3, 0.1)); bell(36, now + 1.3, 0.18, 4.5) },
  }
})
