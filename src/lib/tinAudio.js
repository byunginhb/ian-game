/** 양철 장난감 소리: 태엽 톱니, 땡그랑, 용수철, 데굴거림 */
import { createSynth } from './synth.js'

const any = (from, to) => from + Math.random() * (to - from)

export const createTinAudio = () => createSynth(({ tone, splash }) => {
  // 얇은 양철판은 배음이 어긋나고 금방 잦아든다.
  const clank = (now, pitch, gain, length = 0.28) => {
    for (const [ratio, power, long] of [[1, 0.8, 1], [1.62, 0.7, 0.7], [2.41, 0.6, 0.6], [3.37, 0.42, 0.4], [5.13, 0.3, 0.22]]) tone(pitch * ratio * any(0.985, 1.015), now, length * long, gain * power, { type: 'triangle', attack: 0.001 })
    splash(now, 0.04, gain * 1.1, 5200, 2400, 1.2)
  }
  const boing = (now, from, gain) => { for (let i = 0; i < 5; i++) tone(from * (i % 2 ? 1.5 : 1), now + i * 0.075, 0.085, gain * (1 - i * 0.16), { type: 'triangle', slideTo: from * (i % 2 ? 0.9 : 1.6) }) }
  const click = (now, pitch, gain) => { tone(pitch, now, 0.022, gain, { type: 'square', attack: 0.001 }); splash(now, 0.018, gain * 1.6, 4200, 3000, 3) }
  return {
    click(now, { power = 0 } = {}) { click(now, 620 + power * 7, 0.045); click(now + 0.03, 420 + power * 5, 0.03) },
    chug(now) { click(now, 330, 0.028); click(now + 0.045, 250, 0.022) },
    pick(now) { clank(now, 900, 0.045, 0.1) },
    tap(now) { clank(now, 640, 0.05, 0.12) },
    empty(now) { click(now, 200, 0.05); click(now + 0.09, 160, 0.04) },
    fire(now, { power = 60, weapon } = {}) {
      tone(210, now, 0.18, 0.22, { type: 'triangle', slideTo: 60 }); splash(now, 0.12, 0.26, 1500, 380, 0.8); clank(now, 420, 0.07, 0.16)
      for (let i = 0; i < 9; i++) click(now + 0.03 + i * 0.021, 900 - i * 60, 0.022)
      if (weapon === 'rocket') splash(now + 0.05, 0.9, 0.09, 900, 3200, 1.6)
      else tone(500 + power * 6, now + 0.08, 0.7, 0.03, { slideTo: 300 })
    },
    split(now) { for (let i = 0; i < 6; i++) tone(any(1500, 2600), now + i * 0.03, 0.08, 0.05, { type: 'triangle', attack: 0.001 }) },
    blast(now, { radius = 40, weapon } = {}) {
      const big = Math.min(1, radius / 92)
      tone(120, now, 0.35 + big * 0.3, 0.26 + big * 0.12, { slideTo: 34 }); splash(now, 0.3 + big * 0.3, 0.3 + big * 0.12, 1700, 180, 0.7)
      for (let i = 0; i < 4 + big * 6; i++) clank(now + 0.05 + any(0, 0.42), any(500, 1500), 0.022, 0.12)
      if (weapon === 'jack') boing(now + 0.05, 260, 0.16)
      if (weapon === 'banana') { tone(320, now + 0.04, 0.3, 0.12, { slideTo: 900 }); tone(900, now + 0.3, 0.24, 0.08, { slideTo: 260 }) }
    },
    hit(now, { damage = 20 } = {}) { clank(now + 0.02, 270 - damage, 0.12 + damage * 0.0016, 0.6); clank(now + 0.12, 190, 0.05, 0.5) },
    thud(now) { clank(now, 230, 0.08, 0.22); clank(now + 0.09, 310, 0.04, 0.14) },
    lost(now) { tone(700, now, 0.5, 0.05, { slideTo: 180 }); clank(now + 0.55, 1100, 0.02, 0.2) },
    wind(now) { tone(900, now, 0.5, 0.03, { slideTo: 620, attack: 0.08 }); tone(1010, now + 0.22, 0.4, 0.024, { slideTo: 700, attack: 0.08 }) },
    turn(now) { clank(now, 760, 0.04, 0.2); clank(now + 0.1, 1010, 0.035, 0.24) },
    broken(now) { boing(now + 0.1, 190, 0.18); boing(now + 0.5, 300, 0.12); for (let i = 0; i < 12; i++) clank(now + 0.15 + any(0, 1.1), any(300, 1700), 0.035, 0.18) },
    win(now) { [392, 523, 659, 784, 659, 784, 1047].forEach((pitch, i) => { tone(pitch, now + i * 0.13, 0.3, 0.09, { type: 'triangle', attack: 0.002 }); tone(pitch * 4.02, now + i * 0.13, 0.12, 0.03, { attack: 0.001 }) }) },
    lose(now) { [392, 370, 330, 262].forEach((pitch, i) => tone(pitch, now + i * 0.24, 0.34, 0.08, { type: 'triangle', attack: 0.01 })) },
  }
})
