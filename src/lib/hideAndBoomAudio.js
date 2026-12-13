const CUES = {
  enter: [[261, 0, .14], [392, .12, .17], [523, .26, .23]],
  move: [[270, 0, .12, 410]],
  slide: [[510, 0, .30, 155]],
  throw: [[280, 0, .16, 640]],
  power: [[159, 0, .27, 405], [396, .18, .22, 715]],
  warning: [[150, 0, .25], [204, .21, .26]],
  boom: [[120, 0, .28, 42], [370, .02, .13, 226]],
  bigBoom: [[150, 0, .32, 37], [660, .05, .20, 278], [880, .14, .28, 523]],
  block: [[276, 0, .17, 94], [415, .07, .13]],
  break: [[217, 0, .17, 100], [143, .065, .19, 55], [109, .14, .24, 50]],
  rebuild: [[382, 0, .17], [571, .09, .26]],
  hurt: [[285, 0, .15, 126], [164, .11, .26, 73]],
  won: [[392, 0, .18], [523, .15, .20], [659, .31, .20], [784, .46, .45]],
  lost: [[367, 0, .17], [294, .15, .18], [219, .32, .39]],
}

export function createBattleAudio() {
  let context

  return {
    async unlock() {
      try {
        const Audio = window.AudioContext ?? window.webkitAudioContext
        if (!Audio) return
        context ??= new Audio()
        if (context.state !== 'running') await context.resume()
      } catch { /* Combat also has visual indicators for every cue. */ }
    },
    play(name) {
      if (context?.state !== 'running') return
      for (const [frequency, delay, duration, endFrequency] of CUES[name] ?? []) {
        const start = context.currentTime + delay
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.type = frequency < 260 ? 'triangle' : 'sine'
        oscillator.frequency.setValueAtTime(frequency, start)
        if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration)
        gain.gain.setValueAtTime(.001, start)
        gain.gain.exponentialRampToValueAtTime(.15, start + .024)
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
