/** 로봇 공장의 소리: 프레스와 공기압이 박자를 맞추는 배경음과 조립 효과음. 파일 없이 WebAudio로 합성한다. */
const pitch = (midi) => 440 * 2 ** ((midi - 69) / 12)
// 공장마다 [기준음, 빠르기, 음계]. 쇳소리 선율이 음계 위를 걷는다.
const THEMES = [[45, 104, [0, 3, 5, 7, 10]], [48, 112, [0, 2, 4, 7, 9]], [43, 100, [0, 2, 3, 7, 9]], [47, 118, [0, 2, 5, 7, 11]]]
const BASS = [0, -1, 0, -1, 0, -1, 3, -1, 2, -1, 2, -1, 4, -1, 3, 1]
const TUNE = [-1, -1, 4, -1, -1, 5, -1, 4, -1, -1, 2, -1, 3, -1, -1, -1, -1, -1, 4, -1, -1, 6, -1, 5, -1, 4, -1, 2, -1, -1, -1, -1]

export function createSquadAudio() {
  let context = null, master = null, noise = null, enabled = true, paused = false, theme = -1, step = 0, nextTime = 0, timer = 0

  const volume = () => { if (master) master.gain.setTargetAtTime(enabled && !paused ? 0.55 : 0, context.currentTime, 0.05) }
  const envelope = (start, length, gain, attack = 0.004) => {
    const node = context.createGain()
    node.gain.setValueAtTime(0.0001, start); node.gain.exponentialRampToValueAtTime(gain, start + attack); node.gain.exponentialRampToValueAtTime(0.0001, start + length)
    node.connect(master)
    return node
  }
  function tone(frequency, start, length, type = 'triangle', gain = 0.1, slideTo = 0) {
    const oscillator = context.createOscillator(), env = envelope(start, length, gain)
    oscillator.type = type; oscillator.frequency.setValueAtTime(frequency, start)
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + length)
    oscillator.connect(env); oscillator.start(start); oscillator.stop(start + length + 0.02)
    oscillator.onended = () => { oscillator.disconnect(); env.disconnect() }
  }
  function air(start, length, gain, from, to = from, q = 1, kind = 'bandpass') {
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), env = envelope(start, length, gain, 0.008)
    source.buffer = noise; source.loop = true; filter.type = kind; filter.Q.value = q
    filter.frequency.setValueAtTime(from, start); filter.frequency.exponentialRampToValueAtTime(to, start + length)
    source.connect(filter).connect(env); source.start(start, Math.random() * 0.5); source.stop(start + length + 0.02)
    source.onended = () => { source.disconnect(); filter.disconnect(); env.disconnect() }
  }
  /** 쇠 두드리는 소리: 서로 안 맞는 배음 셋 */
  const clang = (frequency, start, gain = 0.05, length = 0.3) => [1, 2.76, 5.4].forEach((k, i) => tone(frequency * k, start, length / (i + 1), 'sine', gain / (i + 1)))
  const thud = (start, gain = 0.22) => { tone(120, start, 0.2, 'sine', gain, 42); air(start, 0.06, gain * 0.4, 900, 300, 0.7) }

  function schedule() {
    if (!context || !enabled || theme < 0 || context.state !== 'running') return
    const [root, bpm, scale] = THEMES[theme], beat = 60 / bpm / 4, at = (n) => pitch(root + scale[n % 5] + 12 * Math.floor(n / 5))
    if (nextTime < context.currentTime) nextTime = context.currentTime + 0.05
    while (nextTime < context.currentTime + 0.25) {
      const s = step % 16
      if (s === 0 || s === 8 || (s === 11 && step % 32 > 16)) thud(nextTime, 0.15)
      if (s === 4 || s === 12) { clang(620, nextTime, 0.018, 0.16); air(nextTime, 0.09, 0.035, 3200, 1800, 0.8) }
      if (s === 6 || s === 14) air(nextTime, 0.16, 0.022, 5200, 7400, 0.6, 'highpass')
      if (s % 2) air(nextTime, 0.02, 0.012, 7800, 7800, 0.8, 'highpass')
      if (BASS[s] >= 0) tone(at(BASS[s]), nextTime, beat * 1.7, 'sawtooth', 0.045)
      const note = TUNE[step % TUNE.length]
      if (note >= 0 && step % 64 >= 16) clang(at(note) * 4, nextTime, 0.026, 0.34)
      step += 1; nextTime += beat
    }
  }

  const SOUNDS = {
    good: (now, combo = 1) => [0, 7, 12].forEach((k, i) => clang(pitch(69 + Math.min(combo, 7) + k), now + i * 0.07, 0.07, 0.4)),
    // 조립 팔: 공기압 - 철컥 - 드르륵
    build: (now, count = 1) => { const n = Math.min(6, count); for (let i = 0; i < n; i++) { const t = now + 0.12 + i * 0.12; air(t, 0.08, 0.05, 2600, 5200, 0.8); thud(t + 0.09, 0.1); clang(900 + i * 60, t + 0.1, 0.03, 0.12) } for (let i = 0; i < 5; i++) air(now + 0.3 + n * 0.12 + i * 0.03, 0.02, 0.05, 3400, 3400, 3) },
    bad: (now) => { air(now, 0.45, 0.14, 900, 180, 0.8); tone(150, now, 0.4, 'sawtooth', 0.06, 60) },
    coin: (now, combo = 0) => { clang(1500 + Math.min(combo, 8) * 90, now, 0.035, 0.22) },
    hit: (now) => { thud(now, 0.4); clang(210, now, 0.09, 0.5) },
    pack: (now) => { air(now, 0.3, 0.07, 1800, 700, 0.7); thud(now + 0.2, 0.2); thud(now + 0.34, 0.2) },
    perfect: (now) => { thud(now, 0.2); [0, 4, 7, 12, 16].forEach((k, i) => clang(pitch(72 + k), now + 0.08 + i * 0.07, 0.08, 0.5)) },
    shot: (now) => { for (let i = 0; i < 3; i++) air(now + i * 0.022, 0.018, 0.07, 3600, 3600, 4) },
    boss: (now) => [0, 1, 2].forEach((i) => { tone(392, now + i * 0.42, 0.2, 'sawtooth', 0.05, 370); tone(294, now + i * 0.42 + 0.21, 0.2, 'sawtooth', 0.05, 280) }),
    win: (now) => { air(now, 1.1, 0.12, 700, 5200, 0.7); [0, 7, 12, 16, 19, 24].forEach((k, i) => clang(pitch(60 + k), now + 0.15 + i * 0.11, 0.1, 0.9)) },
    lose: (now) => { tone(220, now, 1.2, 'sawtooth', 0.07, 36); air(now + 0.2, 1, 0.08, 1400, 200, 0.7) },
    tap: (now) => { thud(now, 0.08); air(now, 0.02, 0.08, 2800, 2800, 3) },
    buy: (now) => { air(now, 0.5, 0.09, 5200, 3600, 0.6, 'highpass'); clang(880, now + 0.42, 0.06, 0.4) },
  }

  return {
    unlock() {
      try {
        if (!context) {
          context = new (window.AudioContext || window.webkitAudioContext)()
          const limiter = context.createDynamicsCompressor()
          master = context.createGain(); master.gain.value = enabled ? 0.55 : 0; master.connect(limiter).connect(context.destination)
          noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
          const data = noise.getChannelData(0)
          for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
          timer = window.setInterval(schedule, 80)
        }
        if (!paused) context.resume().catch(() => {})
      } catch { /* 소리 없이도 게임은 계속된다. */ }
    },
    play(name, value) { if (enabled && !paused && context?.state === 'running') SOUNDS[name]?.(context.currentTime, value) },
    music(world) { theme = world; step = 0 },
    setEnabled(value) { enabled = value; volume() },
    setPaused(value) {
      paused = value
      if (!context) return
      // suspend는 예약된 음까지 함께 멈춰 일시정지 중 음악이 새지 않는다.
      if (value) context.suspend().catch(() => {})
      else context.resume().catch(() => {})
    },
    dispose() { window.clearInterval(timer); context?.close().catch(() => {}); context = null },
  }
}
