/** WebAudio로 효과음을 합성하는 공용 악기. 게임마다 소리 목록만 만들어 넘긴다. */
import { gameClock } from './gameClock.js'

export const pitch = (midi) => 440 * 2 ** ((midi - 69) / 12)

export function createSynth(makeSounds) {
  let context = null, master = null, noise = null, sounds = null, enabled = true

  function tone(frequency, start, length, gain, { type = 'sine', slideTo = 0, attack = 0.005 } = {}) {
    const oscillator = context.createOscillator(), envelope = context.createGain()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency, start)
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + length)
    envelope.gain.setValueAtTime(0.0001, start)
    envelope.gain.exponentialRampToValueAtTime(gain, start + attack)
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + length)
    oscillator.connect(envelope).connect(master)
    oscillator.start(start); oscillator.stop(start + length + 0.02)
  }

  function splash(start, length, gain, from, to, q = 1.4) {
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), envelope = context.createGain()
    source.buffer = noise; source.loop = true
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

  function setup() {
    const limiter = context.createDynamicsCompressor()
    limiter.threshold.value = -14
    master = context.createGain(); master.gain.value = 0.6
    master.connect(limiter).connect(context.destination)
    noise = context.createBuffer(1, context.sampleRate * 0.4, context.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    sounds = makeSounds({ tone, splash, marimba })
  }

  // 일시정지하면 이미 예약된 소리까지 함께 멈추고, 이어 하면 그 자리부터 난다.
  const leave = gameClock.subscribe(() => {
    if (gameClock.isPaused()) context?.suspend().catch(() => {})
    else context?.resume().catch(() => {})
  })

  return {
    unlock() {
      try {
        if (!context) { context = new (window.AudioContext || window.webkitAudioContext)(); setup() }
        if (context.state !== 'running' && !gameClock.isPaused()) context.resume().catch(() => {})
      } catch { /* 소리 없이도 놀 수 있다. */ }
    },
    play(name, detail) {
      if (!enabled || context?.state !== 'running') return
      sounds[name]?.(context.currentTime, detail)
    },
    setEnabled(value) { enabled = value },
    dispose() { leave(); context?.close().catch(() => {}); context = null },
  }
}
