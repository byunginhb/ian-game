/** 8비트 소리. 사각파와 삼각파만 쓴다. 음악은 한 박에 한 번씩 불러 주는 32칸 악보다. */
import { createSynth, pitch } from './synth.js'

const _ = 0
/** 월드마다 [가락 32칸, 낮은음 8칸, 빠르기 배수]. */
const TUNES = [
  { lead: [72, _, 76, _, 79, _, 76, _, 77, _, 74, _, 72, _, _, _, 71, _, 74, _, 77, _, 74, _, 76, 74, 72, _, 67, _, _, _], bass: [48, 55, 53, 48, 43, 50, 48, 43] },
  { lead: [69, _, _, 70, 73, _, 70, _, 69, _, _, _, 64, _, 65, _, 67, _, _, 65, 64, _, 62, _, 61, _, 62, _, 57, _, _, _], bass: [45, 45, 46, 45, 43, 43, 45, 45] },
  { lead: [62, _, 65, _, _, _, 69, _, 67, _, 65, _, 62, _, _, _, 60, _, 64, _, _, _, 67, _, 65, _, 64, _, 57, _, _, _], bass: [38, 45, 43, 38, 36, 43, 41, 45] },
  { lead: [84, _, 79, _, 83, _, 79, _, 81, _, 76, _, 79, _, _, _, 77, _, 72, _, 76, _, 72, _, 74, _, 79, _, 71, _, _, _], bass: [48, 52, 45, 52, 41, 48, 43, 43] },
  { lead: [67, _, 67, 67, 72, _, _, _, 75, _, 74, _, 72, _, _, _, 68, _, 68, 68, 72, _, _, _, 71, _, 72, _, 67, _, _, _], bass: [36, 36, 48, 43, 44, 44, 43, 43] },
  { lead: [76, _, _, 83, _, _, 81, _, _, _, 78, _, _, _, 76, _, 74, _, _, 81, _, _, 79, _, _, _, 76, _, _, _, _, _], bass: [40, 47, 45, 47, 38, 45, 40, 47] },
]

export const createPixelCatAudio = () => createSynth(({ tone, splash }) => {
  const square = (midi, at, length, gain = 0.07, slideTo = 0) => tone(pitch(midi), at, length, gain, { type: 'square', attack: 0.003, slideTo: slideTo ? pitch(slideTo) : 0 })
  const run = (notes, at, gap, gain) => notes.forEach((note, i) => square(note, at + i * gap, gap * 1.5, gain))
  return {
    beat(at, { beat, world }) {
      const tune = TUNES[world], note = tune.lead[beat % 32]
      if (note) square(note, at, 0.17, 0.026)
      if (beat % 4 === 0) tone(pitch(tune.bass[Math.floor(beat / 4) % 8]), at, 0.3, 0.09, { type: 'triangle' })
      if (beat % 4 === 2) splash(at, 0.03, 0.03, 6000, 5000, 0.7)
    },
    move(at) { square(76, at, 0.05, 0.05) },
    add(at, { dir }) { square({ up: 84, right: 81, left: 77, down: 74 }[dir], at, 0.07, 0.07) },
    repeat(at, { times }) { for (let i = 0; i < times; i++) square(79 + i * 4, at + i * 0.06, 0.05, 0.06) },
    undo(at) { square(72, at, 0.09, 0.06, 62) },
    full(at) { square(55, at, 0.08, 0.07); square(55, at + 0.11, 0.1, 0.07) },
    go(at) { run([72, 76, 79], at, 0.06, 0.06) },
    step(at) { square(64, at, 0.04, 0.035, 69) },
    gem(at) { run([88, 93, 100], at, 0.055, 0.07) },
    bump(at) { splash(at, 0.16, 0.3, 900, 200, 0.8); square(52, at, 0.22, 0.09, 38) },
    short(at) { run([67, 66, 65, 64], at, 0.12, 0.06) },
    clear(at) { run([72, 76, 79, 84, 79, 84, 88], at, 0.09, 0.08); tone(pitch(48), at, 0.7, 0.14, { type: 'triangle' }) },
    star(at, { nth }) { square(84 + nth * 4, at, 0.12, 0.08); square(91 + nth * 4, at + 0.06, 0.2, 0.07) },
    ending(at) { run([72, 72, 72, 72, 68, 70, 72, 70, 72, 79, 84], at, 0.14, 0.08) },
  }
})
