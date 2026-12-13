const CUES = {
  ready: [[392, 0, .12], [523, .12, .15]],
  friend: [[523, 0, .16], [659, .10, .12]],
  villain: [[155, 0, .25], [116, .13, .34]],
  success: [[523, 0, .19], [659, .09, .22], [784, .18, .34]],
  miss: [[330, 0, .20], [247, .12, .24]],
  slip: [[620, 0, .28, 145], [206, .21, .16]],
  heat: [[185, 0, .21, 320], [230, .15, .18]],
  wind: [[410, 0, .30, 200]],
  crumble: [[105, 0, .23], [78, .10, .22]],
  finish: [[523, 0, .22], [659, .15, .20], [784, .30, .20], [1047, .46, .42]],
}

export function createWhoIsThereAudio() {
  let context

  return {
    async unlock() {
      try {
        const Audio = window.AudioContext ?? window.webkitAudioContext
        if (!Audio) return
        context ??= new Audio()
        if (context.state !== 'running') await context.resume()
      } catch { /* The visual cues are sufficient on their own. */ }
    },
    play(name) {
      if (context?.state !== 'running') return
      const cue = CUES[name] ?? CUES.miss
      for (const [frequency, delay, duration, endFrequency] of cue) {
        const start = context.currentTime + delay
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.type = name === 'villain' ? 'triangle' : 'sine'
        oscillator.frequency.setValueAtTime(frequency, start)
        if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration)
        gain.gain.setValueAtTime(.001, start)
        gain.gain.exponentialRampToValueAtTime(.16, start + .025)
        gain.gain.exponentialRampToValueAtTime(.001, start + duration)
        oscillator.connect(gain).connect(context.destination)
        oscillator.start(start)
        oscillator.stop(start + duration)
      }
    },
    close() {
      if (context && context.state !== 'closed') void context.close().catch(() => {})
      context = undefined
    },
  }
}
