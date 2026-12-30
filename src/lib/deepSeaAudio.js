import { createSynth, pitch } from './synth.js'

/** 소나, 물방울, 선체를 울리는 낮은 소리. 멜로디 대신 넓은 물속의 울림으로 알려 준다. */
export const createSeaAudio = () => createSynth(({ tone, splash }) => {
  const ping = (now, midi, gain) => { for (const [delay, level] of [[0, 1], [0.34, 0.34], [0.68, 0.13], [1.02, 0.05]]) tone(pitch(midi), now + delay, 0.5, gain * level, { attack: 0.012, slideTo: pitch(midi) * 0.985 }) }
  const drop = (now, from, gain) => tone(from, now, 0.11, gain, { slideTo: from * 2.1 })
  return {
    hum: (now) => { tone(52, now, 5.2, 0.075, { attack: 1.4 }); tone(78.4, now, 5.2, 0.03, { attack: 1.9 }); splash(now, 4.6, 0.012, 260, 180, 0.6) },
    dive: (now) => { tone(120, now, 2.3, 0.12, { type: 'triangle', slideTo: 58, attack: 0.25 }); splash(now, 2.2, 0.1, 900, 160, 0.5); for (let i = 0; i < 11; i++) drop(now + i * 0.16 + Math.random() * 0.08, 340 + Math.random() * 420, 0.05) },
    ask: (now) => ping(now, 86, 0.1),
    aim: (now) => tone(1900, now, 0.02, 0.015, { type: 'square' }),
    caught: (now, streak) => { const base = 72 + Math.min(4, streak) * 2; [0, 7, 12].forEach((step, i) => ping(now + 0.1 + i * 0.1, base + step, 0.12)); for (let i = 0; i < 6; i++) drop(now + 0.05 + i * 0.075, 420 + i * 90, 0.085) },
    missed: (now) => { tone(92, now, 1.1, 0.34, { type: 'triangle', slideTo: 41 }); splash(now, 0.5, 0.18, 240, 70, 0.7); tone(196, now + 0.12, 1.4, 0.05, { type: 'sawtooth', slideTo: 139, attack: 0.3 }) },
    low: (now) => { tone(660, now, 0.09, 0.09); tone(660, now + 0.15, 0.09, 0.07) },
    passed: (now) => [62, 69, 74, 78, 81].forEach((midi, i) => tone(pitch(midi), now + i * 0.2, 2.6 - i * 0.2, 0.09, { attack: 0.18 })),
    failed: (now) => { tone(110, now, 1.8, 0.16, { slideTo: 220, attack: 0.3, type: 'triangle' }); splash(now, 1.6, 0.1, 180, 1100, 0.6) },
  }
})
