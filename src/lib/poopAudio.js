import { createSynth } from './synth.js'

/** 우스꽝스러운 뿡, 철퍽, 뽀로롱. */
export const createPoopAudio = () => createSynth(({ tone, splash, marimba }) => {
  let lastSplat = 0
  const toot = (now, low, length, gain) => { for (let i = 0; i < 4; i++) tone(low * (1 + (i % 2) * 0.16), now + (i * length) / 4, length / 3.2, gain, { type: 'sawtooth', slideTo: low * 0.72 }) }
  return {
    drop: (now, { kind }) => { if (kind === 'cow') toot(now, 92, 0.3, 0.09); else if (kind === 'elephant') toot(now, 58, 0.7, 0.17); else if (kind === 'goat') for (let i = 0; i < 5; i++) tone(620 + i * 40, now + i * 0.045, 0.04, 0.05, { slideTo: 420 }); else tone(kind === 'pigeon' ? 380 : 720, now, 0.07, 0.035, { slideTo: 240 }) },
    splat: (now, { r }) => { if (now - lastSplat < 0.05) return; lastSplat = now; splash(now, 0.07 + r * 0.005, 0.07 + r * 0.007, 900 - r * 12, 220, 0.9); if (r > 40) tone(74, now, 0.4, 0.42, { type: 'triangle', slideTo: 38 }) },
    close: (now) => { tone(880, now, 0.08, 0.09, { slideTo: 1500 }); tone(1320, now + 0.08, 0.1, 0.08, { slideTo: 1900 }) },
    bounce: (now) => tone(300, now, 0.12, 0.15, { type: 'triangle', slideTo: 760 }),
    pick: (now) => [84, 88, 91].forEach((midi, i) => marimba(midi, now + i * 0.06, 0.18)),
    arrive: (now) => { tone(330, now, 0.16, 0.12, { type: 'triangle', slideTo: 520 }); tone(520, now + 0.17, 0.26, 0.12, { type: 'triangle', slideTo: 300 }) },
    warn: (now) => { for (let i = 0; i < 3; i++) tone(210 + i * 40, now + i * 0.42, 0.3, 0.12, { type: 'sawtooth', slideTo: 260 + i * 50 }) },
    hit: (now) => { splash(now, 0.3, 0.4, 700, 160, 0.7); tone(300, now, 0.34, 0.2, { type: 'square', slideTo: 90 }) },
    over: (now) => { [67, 66, 65, 64].forEach((midi, i) => marimba(midi - 5, now + 0.35 + i * 0.22, 0.22)); toot(now + 1.35, 80, 0.5, 0.12) },
  }
})
