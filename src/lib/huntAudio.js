import { createSynth, pitch } from './synth.js'

// 평조(솔라도레미) 가락
const PYEONG = [67, 69, 72, 74, 76, 79, 81, 84, 86, 88]

/** 북과 꽹과리, 피리 소리를 흉내 낸다. */
export const createHuntAudio = () => createSynth(({ tone, splash, marimba }) => {
  let lastHit = 0
  const drum = (now, gain = 0.4) => { tone(120, now, 0.2, gain, { type: 'triangle', slideTo: 52 }); splash(now, 0.05, gain * 0.3, 700, 200) }
  const gong = (now, gain = 0.1) => { for (const [f, g] of [[1180, 1], [1730, 0.7], [2510, 0.5], [3370, 0.3]]) tone(f, now, 0.4, gain * g, { type: 'square', slideTo: f * 0.97 }) }
  const pipe = (midi, now, length = 0.22, gain = 0.09) => { tone(pitch(midi), now, length, gain, { type: 'triangle', attack: 0.03 }); tone(pitch(midi) * 2, now, length, gain * 0.35, { attack: 0.03 }) }
  return {
    shoot: (now) => splash(now, 0.09, 0.045, 1500, 4200, 0.8),
    hit: (now) => { if (now - lastHit < 0.05) return; lastHit = now; tone(420, now, 0.04, 0.07, { type: 'square', slideTo: 260 }) },
    spark: (now) => { if (now - lastHit < 0.08) return; lastHit = now; tone(2400, now, 0.05, 0.03, { type: 'square', slideTo: 1900 }) },
    burst: (now, { combo, kind }) => { splash(now, 0.3, kind === 'fire' ? 0.42 : 0.22, 900, 120, 0.6); drum(now, kind === 'fire' ? 0.5 : 0.24); marimba(PYEONG[Math.min(combo - 1, PYEONG.length - 1)], now + 0.03, 0.15) },
    snuff: (now) => splash(now, 0.12, 0.12, 2400, 700),
    aim: (now) => tone(180, now, 0.5, 0.08, { type: 'sawtooth', slideTo: 330, attack: 0.2 }),
    spit: (now) => { splash(now, 0.28, 0.2, 500, 1300, 0.7) },
    rage: (now) => { drum(now); drum(now + 0.16); drum(now + 0.32, 0.55); tone(110, now, 0.9, 0.2, { type: 'sawtooth', slideTo: 58 }) },
    bomb: (now) => { splash(now, 0.75, 0.24, 400, 3200, 0.7) },
    boom: (now) => { splash(now, 1.1, 0.75, 500, 50, 0.4); drum(now, 0.75); gong(now + 0.05) },
    item: (now) => [79, 84, 88].forEach((midi, i) => pipe(midi, now + i * 0.07, 0.16)),
    guard: (now) => gong(now, 0.08),
    hurt: (now) => { drum(now, 0.6); tone(260, now, 0.35, 0.2, { type: 'square', slideTo: 80 }) },
    headdown: (now) => { splash(now, 0.9, 0.6, 700, 60, 0.4); drum(now, 0.7); gong(now, 0.12) },
    clear: (now) => { [72, 74, 76, 79, 81, 79, 84].forEach((midi, i) => pipe(midi, now + 0.3 + i * 0.16, 0.24, 0.12)); for (let i = 0; i < 7; i++) drum(now + 0.3 + i * 0.32, 0.3) },
    lost: (now) => [76, 74, 72, 69, 67].forEach((midi, i) => pipe(midi, now + i * 0.24, 0.34, 0.12)),
  }
})
