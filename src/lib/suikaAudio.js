/** 수박 게임 소리: 나무 마림바와 과즙 튀는 소리를 WebAudio로 합성한다. */
const pitch = (midi) => 440 * 2 ** ((midi - 69) / 12)
// 과일이 커질수록 낮고 묵직하게, 콤보가 이어질수록 5음 음계를 따라 위로.
const ROOTS = [91, 88, 86, 84, 81, 79, 76, 74, 72, 69, 67]
const COMBO_STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19]

export function createSuikaAudio() {
  let context = null, master = null, noise = null, enabled = true, lastThud = 0

  function setup() {
    const limiter = context.createDynamicsCompressor()
    limiter.threshold.value = -14
    master = context.createGain(); master.gain.value = 0.6
    master.connect(limiter).connect(context.destination)
    noise = context.createBuffer(1, context.sampleRate * 0.4, context.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  }

  function tone(frequency, start, length, gain, { type = 'sine', slideTo = 0 } = {}) {
    const oscillator = context.createOscillator(), envelope = context.createGain()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency, start)
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + length)
    envelope.gain.setValueAtTime(0.0001, start)
    envelope.gain.exponentialRampToValueAtTime(gain, start + 0.005)
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + length)
    oscillator.connect(envelope).connect(master)
    oscillator.start(start); oscillator.stop(start + length + 0.02)
  }

  function splash(start, length, gain, from, to, q = 1.4) {
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), envelope = context.createGain()
    source.buffer = noise
    filter.type = 'bandpass'; filter.Q.value = q
    filter.frequency.setValueAtTime(from, start)
    filter.frequency.exponentialRampToValueAtTime(to, start + length)
    envelope.gain.setValueAtTime(gain, start)
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + length)
    source.connect(filter).connect(envelope).connect(master)
    source.start(start, Math.random() * 0.1); source.stop(start + length)
  }

  const marimba = (midi, start, gain = 0.24) => {
    tone(pitch(midi), start, 0.55, gain)
    tone(pitch(midi) * 3.93, start, 0.11, gain * 0.3)
    tone(pitch(midi) * 9.2, start, 0.03, gain * 0.12)
  }

  const SOUNDS = {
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

  return {
    unlock() {
      try {
        if (!context) { context = new (window.AudioContext || window.webkitAudioContext)(); setup() }
        if (context.state !== 'running') context.resume().catch(() => {})
      } catch { /* 소리 없이도 놀 수 있다. */ }
    },
    play(name, detail) {
      if (!enabled || context?.state !== 'running') return
      SOUNDS[name]?.(context.currentTime, detail)
    },
    setEnabled(value) { enabled = value },
    dispose() { context?.close().catch(() => {}); context = null },
  }
}
