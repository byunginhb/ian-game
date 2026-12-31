/** 수영장 소리: 관중의 웅성임과 함성, 물소리, 출발 신호. 쉬는 동안에는 소리 장치도 멈춘다. */
import { gameClock } from './gameClock.js'

export function createSwimAudio() {
  let context = null, master = null, noise = null, crowd = null, roar = null, enabled = true

  const tone = (frequency, at, length, gain, type = 'sine', slide = 0) => {
    const o = context.createOscillator(), g = context.createGain()
    o.type = type; o.frequency.setValueAtTime(frequency, at); if (slide) o.frequency.exponentialRampToValueAtTime(slide, at + length)
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + 0.012); g.gain.setValueAtTime(gain, at + length * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, at + length)
    o.connect(g).connect(master); o.start(at); o.stop(at + length + 0.02)
  }
  const water = (at, length, gain, from, to, q = 0.8, attack = 0.01) => {
    const s = context.createBufferSource(), f = context.createBiquadFilter(), g = context.createGain()
    s.buffer = noise; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + length)
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + length)
    s.connect(f).connect(g).connect(master); s.start(at, Math.random() * 1.5); s.stop(at + length + 0.02)
  }
  /** 울림이 있는 물방울 */
  const drip = (at, gain) => tone(500 + Math.random() * 700, at, 0.05, gain, 'sine', 1500 + Math.random() * 900)
  function bed(low, high, gain) {
    const s = context.createBufferSource(), f = context.createBiquadFilter(), h = context.createBiquadFilter(), g = context.createGain()
    s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = high; h.type = 'highpass'; h.frequency.value = low; g.gain.value = gain
    s.connect(h).connect(f).connect(g).connect(master); s.start()
    return g.gain
  }
  function setup() {
    const limiter = context.createDynamicsCompressor(); limiter.threshold.value = -15
    master = context.createGain(); master.gain.value = enabled ? 0.62 : 0; master.connect(limiter).connect(context.destination)
    noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate)
    const data = noise.getChannelData(0); let brown = 0
    // 여러 사람의 목소리처럼 천천히 부풀고 꺼지는 소음
    for (let i = 0; i < data.length; i++) { brown = brown * 0.94 + (Math.random() * 2 - 1) * 0.3; const t = (i / data.length) * 6.283; data[i] = brown * (0.75 + 0.14 * Math.sin(t * 7) + 0.11 * Math.sin(t * 17 + 2)) }
    crowd = bed(240, 1100, 0.05); roar = bed(500, 2600, 0.0001)
  }
  const swell = (gain, length) => { const at = context.currentTime; roar.cancelScheduledValues(at); roar.setValueAtTime(Math.max(0.0001, roar.value), at); roar.linearRampToValueAtTime(gain, at + 0.22); roar.exponentialRampToValueAtTime(0.012, at + length) }

  const sounds = {
    marks(t) { tone(620, t, 0.16, 0.12, 'triangle'); swell(0.05, 1.4) },
    go(t) { for (const f of [880, 1320, 1765]) tone(f, t, 0.42, 0.1, 'square'); swell(0.32, 3.2) },
    early(t) { tone(210, t, 0.2, 0.12, 'square'); tone(180, t + 0.22, 0.24, 0.12, 'square') },
    dive(t) { water(t, 0.35, 0.14, 700, 2400, 0.7, 0.12) },
    splash(t, near) { water(t, 0.75, near ? 0.75 : 0.22, 2600, 380, 0.5); water(t + 0.03, 0.4, near ? 0.4 : 0.1, 5200, 1500, 0.6); if (near) { tone(120, t, 0.18, 0.24, 'sine', 48); for (let i = 0; i < 5; i++) drip(t + 0.3 + i * 0.07, 0.03) } },
    stroke(t, { side, grade, combo }) { const good = grade === 'perfect', base = side === 'left' ? 900 : 1060; water(t, 0.24, good ? 0.42 : 0.24, base * 2.2, base * 0.55, 0.9, 0.03); if (good) { tone(330 * 2 ** (Math.min(combo, 10) / 12), t, 0.07, 0.05, 'triangle') ; drip(t + 0.1, 0.035) } },
    slip(t) { water(t, 0.16, 0.3, 420, 200, 1.4); tone(165, t, 0.13, 0.1, 'triangle', 120) },
    turnPress(t, good) { tone(good ? 784 : 520, t, 0.09, 0.1, 'triangle') },
    turn(t) { water(t, 0.6, 0.5, 1500, 300, 0.6); tone(95, t + 0.55, 0.16, 0.26, 'sine', 50) },
    ready(t) { tone(660, t, 0.08, 0.08, 'triangle'); tone(990, t + 0.09, 0.14, 0.08, 'triangle') },
    spurt(t) { water(t, 0.9, 0.35, 500, 3600, 0.8, 0.3); tone(220, t, 0.5, 0.08, 'sawtooth', 660); swell(0.4, 4) },
    touch(t) { tone(150, t, 0.1, 0.3, 'sine', 70); tone(1480, t + 0.02, 0.22, 0.09, 'square') },
    cheer(t, big) { swell(big ? 0.62 : 0.28, big ? 6 : 3); if (big) for (let i = 0; i < 4; i++) tone(1900 + i * 160, t + i * 0.21, 0.15, 0.018, 'sine', 2700) },
    replay(t) { water(t, 0.5, 0.28, 300, 3000, 0.9, 0.2) },
    anthem(t) { [[60, 0, 0.3], [60, 0.32, 0.14], [65, 0.48, 0.5], [69, 1, 0.3], [67, 1.32, 0.14], [65, 1.48, 0.3], [72, 1.8, 1.1]].forEach(([n, d, l]) => { for (const [k, g] of [[0, 0.075], [-12, 0.05], [7, 0.02]]) tone(440 * 2 ** ((n + k - 69) / 12), t + 0.3 + d, l, g, 'sawtooth') }) },
    tap(t) { tone(520, t, 0.05, 0.07, 'triangle') },
  }
  const follow = () => { if (!context) return; if (gameClock.isPaused()) context.suspend().catch(() => {}); else context.resume().catch(() => {}) }
  const leave = gameClock.subscribe(follow)

  return {
    unlock() {
      try {
        if (!context) { context = new (window.AudioContext || window.webkitAudioContext)(); setup() }
        if (context.state !== 'running' && !gameClock.isPaused()) context.resume().catch(() => {})
      } catch { /* 소리 없이도 놀 수 있다. */ }
    },
    play(name, detail) {
      if (!enabled || context?.state !== 'running') return
      if (name === 'crowd') crowd.setTargetAtTime(0.05 + detail * 0.13, context.currentTime, 0.4); else sounds[name]?.(context.currentTime, detail)
    },
    setEnabled(value) { enabled = value; if (master) master.gain.setTargetAtTime(value ? 0.62 : 0, context.currentTime, 0.02) },
    dispose() { leave(); context?.close().catch(() => {}); context = null },
  }
}
