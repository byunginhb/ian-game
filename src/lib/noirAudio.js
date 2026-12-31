/** 그림자 영화의 소리: 영사기, 살금살금 저음 현, 북, 그리고 달아나는 새들. */
import { createSynth, pitch } from './synth.js'

const SNEAK = [38, null, 45, null, 41, null, 45, 44, 38, null, 45, null, 43, 41, 40, null]
const STOMP = [26, null, 26, 33, 26, null, 32, 31]

export const createNoirAudio = () => createSynth(({ tone, splash }) => {
  let at = 0, fell = 0, shot = 0
  const pluck = (now, midi, gain) => { tone(pitch(midi), now, 0.2, gain, { type: 'triangle', attack: 0.008 }); tone(pitch(midi) * 2.01, now, 0.08, gain * 0.35) }
  const drum = (now, gain, low = 62) => { tone(low * 1.7, now, 0.26, gain, { slideTo: low }); splash(now, 0.05, gain * 0.5, 420, 160, 1) }
  const bow = (now, midi, length, gain) => { for (const off of [-0.6, 0.7]) tone(pitch(midi) * (1 + off / 180), now, length, gain, { type: 'sawtooth', attack: length * 0.3 }) }
  return {
    beat(now, { boss } = {}) {
      splash(now, 0.018, 0.035, 2600, 1800, 4); splash(now + 0.15, 0.014, 0.022, 2100, 1500, 4)
      const notes = boss ? STOMP : SNEAK, midi = notes[at++ % notes.length]
      if (midi) pluck(now, midi + (boss ? 12 : 0), boss ? 0.15 : 0.1)
      if (boss && at % 4 === 1) drum(now, 0.22, 48)
    },
    wave(now) { drum(now, 0.34); drum(now + 0.16, 0.3); drum(now + 0.42, 0.4, 54); bow(now + 0.1, 38, 1.1, 0.045); bow(now + 0.1, 45, 1.1, 0.03) },
    boss(now) { for (let i = 0; i < 3; i++) drum(now + i * 0.42, 0.48, 44); bow(now, 32, 1.7, 0.07); bow(now + 0.3, 38, 1.4, 0.05); bow(now + 0.6, 44, 1.2, 0.045) },
    shot(now, { kind } = {}) {
      if (now - shot < 0.045) return
      shot = now
      if (kind === 'cannon') { drum(now, 0.3, 58); splash(now, 0.2, 0.2, 700, 120, 0.8) }
      else if (kind === 'ice') splash(now, 0.22, 0.1, 5200, 2600, 2)
      else { splash(now, 0.09, 0.09, 1500, 3400, 3); tone(330, now, 0.05, 0.05, { type: 'triangle', slideTo: 190 }) }
    },
    hit(now, { kind } = {}) { if (kind === 'cannon') { drum(now, 0.34, 46); splash(now, 0.34, 0.24, 900, 90, 0.7) } else if (kind === 'ice') for (let i = 0; i < 3; i++) tone(2300 + i * 540, now + i * 0.03, 0.16, 0.025) },
    zap(now) { splash(now, 0.16, 0.2, 6200, 900, 1.2); tone(1400, now, 0.12, 0.05, { type: 'square', slideTo: 110 }) },
    fell(now) {
      if (now - fell < 0.05) return
      fell = now; tone(170, now, 0.13, 0.14, { slideTo: 60 })
      for (let i = 0; i < 4; i++) splash(now + 0.03 + i * 0.055, 0.035, 0.1, 1500, 900, 1.5)
    },
    triumph(now) { drum(now, 0.5, 40); for (let i = 0; i < 16; i++) splash(now + 0.08 + i * 0.05, 0.04, 0.12, 1700, 900, 1.4); for (const [i, midi] of [50, 57, 62, 66].entries()) bow(now + 0.3 + i * 0.12, midi, 1.2, 0.035) },
    bite(now) { drum(now, 0.5, 40); splash(now, 0.3, 0.26, 500, 90, 0.8); tone(220, now + 0.02, 0.4, 0.09, { type: 'sawtooth', slideTo: 98 }) },
    build(now) { for (const i of [0, 1, 2]) { tone(520 - i * 60, now + i * 0.09, 0.05, 0.14, { type: 'triangle' }); splash(now + i * 0.09, 0.03, 0.2, 1500, 700, 2) } },
    better(now) { for (let i = 0; i < 6; i++) splash(now + i * 0.045, 0.02, 0.13, 3000, 2200, 5); pluck(now + 0.27, 62, 0.16); pluck(now + 0.36, 69, 0.16) },
    sell(now) { pluck(now, 62, 0.12); pluck(now + 0.09, 55, 0.12) },
    no(now) { tone(110, now, 0.12, 0.12, { type: 'triangle' }) },
    flash(now) { splash(now, 0.7, 0.4, 5000, 300, 0.6); tone(980, now, 0.8, 0.08, { slideTo: 120 }); drum(now, 0.4, 50) },
    cleared(now) { for (const [i, midi] of [50, 54, 57, 62].entries()) pluck(now + i * 0.13, midi, 0.16); bow(now + 0.5, 50, 0.9, 0.035) },
    over(now) { for (const [i, midi] of [50, 49, 47, 45, 38].entries()) pluck(now + i * 0.26, midi, 0.17); bow(now + 1.05, 38, 1.4, 0.05) },
    finale(now) { for (const [i, midi] of [50, 57, 62, 66, 69, 74].entries()) { pluck(now + i * 0.14, midi, 0.17); bow(now + 0.8, midi, 1.6, 0.022) } },
  }
})
