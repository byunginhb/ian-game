/** 재질마다 두드리면 나는 소리가 다르다. delay는 블록이 맞부딪힐 때까지의 시간. */
import { createSynth } from './synth.js'

export const createBlockAudio = () => createSynth(({ tone, splash }) => {
  const ring = (t, base, parts, length, gain) => parts.forEach(([ratio, level, life]) => tone(base * ratio, t, length * life, gain * level, { attack: 0.002 }))
  const knock = (t, pitch, dry) => { tone(pitch, t, 0.11, 0.42, { type: 'triangle', slideTo: pitch * 0.72, attack: 0.002 }); tone(pitch * 2.7, t, 0.045, 0.16, { attack: 0.001 }); splash(t, 0.04, dry, 1900, 700, 1.2) }
  const clack = (t, pitch, gain) => { splash(t, 0.05, gain, pitch * 4, pitch * 2, 2.6); tone(pitch, t, 0.07, 0.3, { slideTo: pitch * 0.8, attack: 0.001 }); tone(pitch * 2.31, t, 0.05, 0.14, { attack: 0.001 }) }
  const metal = [[1, 1, 1], [2.76, 0.55, 0.7], [5.4, 0.3, 0.42], [8.93, 0.16, 0.25]], glass = [[1, 1, 1], [2.32, 0.5, 0.8], [4.25, 0.32, 0.55], [6.63, 0.2, 0.4]]
  const hits = {
    pine: (t) => knock(t, 330, 0.2), walnut: (t) => knock(t, 235, 0.24),
    granite: (t) => clack(t, 520, 0.5), marble: (t) => clack(t, 760, 0.36),
    copper: (t) => { ring(t, 392, metal, 0.7, 0.13); clack(t, 420, 0.16) },
    steel: (t) => { ring(t, 587, metal, 1.1, 0.12); clack(t, 640, 0.18) },
    gold: (t) => { ring(t, 294, metal, 0.9, 0.17); tone(98, t, 0.16, 0.3) },
    jade: (t) => { ring(t, 988, [[1, 1, 1], [2.9, 0.35, 0.4]], 0.6, 0.2) },
    ruby: (t) => ring(t, 1175, glass, 1, 0.13), sapphire: (t) => ring(t, 1319, glass, 1.15, 0.13),
    diamond: (t) => [0, 0.07, 0.15, 0.24].forEach((wait, i) => ring(t + wait, [1047, 1319, 1568, 2093][i], glass, 1.6, 0.1)),
    opal: (t) => [0, 0.06, 0.12].forEach((wait, i) => ring(t + wait, [880, 1109, 1480][i], glass, 1.2, 0.1)),
    meteorite: (t) => { ring(t, 147, metal, 1.6, 0.22); splash(t, 0.4, 0.2, 900, 120, 1) },
  }
  return {
    slide: (t) => splash(t, 0.13, 0.07, 500, 1300, 0.8),
    set: (t, { delay }) => { tone(260, t + delay, 0.05, 0.1, { type: 'triangle', slideTo: 190, attack: 0.002 }); splash(t + delay, 0.025, 0.08, 1500, 800) },
    hit: (t, { key, delay = 0 }) => { tone(82, t + delay, 0.12, 0.26, { slideTo: 52, attack: 0.002 }); hits[key](t + delay) },
    back: (t) => splash(t, 0.12, 0.08, 1300, 500, 0.8),
    over: (t) => { knock(t, 196, 0.2); knock(t + 0.16, 147, 0.2) },
  }
})
