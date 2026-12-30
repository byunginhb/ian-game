/** 픽셀 고양이의 규칙. 명령은 { dir, times }이고, 프로그램은 명령의 배열이다. */
import { LEVELS } from './pixelCatLevels.js'

export const DIRS = { up: { dx: 0, dy: -1 }, down: { dx: 0, dy: 1 }, left: { dx: -1, dy: 0 }, right: { dx: 1, dy: 0 } }
export const MAX_TIMES = 3

const at = (list, x, y) => list.findIndex((cell) => cell.x === x && cell.y === y)

export const addCommand = (level, program, dir) => (program.length >= level.limit ? program : [...program, { dir, times: 1 }])

/** 마지막 명령의 반복 수를 1 → 2 → 3 → 1로 돌린다. */
export function cycleRepeat(level, program) {
  if (!level.repeat || !program.length) return program
  const last = program.at(-1)
  return [...program.slice(0, -1), { ...last, times: (last.times % MAX_TIMES) + 1 }]
}

/**
 * 프로그램을 끝까지 돌려 본 기록. 한 칸이 한 걸음이다.
 * outcome: clear(별에 도착), bump(벽이나 울타리에 부딪힘), short(명령이 끝났는데 별이 아님). at은 멈춘 명령의 번호.
 */
export function runProgram(level, program) {
  const steps = [], gems = []
  let { x, y } = level.start
  for (let index = 0; index < program.length; index++) {
    const { dir, times } = program[index], { dx, dy } = DIRS[dir]
    for (let turn = 0; turn < times; turn++) {
      const from = { x, y }, to = { x: x + dx, y: y + dy }
      const blocked = to.x < 0 || to.y < 0 || to.x >= level.cols || to.y >= level.rows || at(level.walls, to.x, to.y) >= 0
      if (blocked) return { steps: [...steps, { type: 'bump', index, dir, from, to }], outcome: 'bump', at: index, gems }
      x = to.x; y = to.y
      const gem = at(level.gems, x, y), found = gem >= 0 && !gems.includes(gem)
      if (found) gems.push(gem)
      const star = x === level.star.x && y === level.star.y
      steps.push({ type: star ? 'star' : found ? 'gem' : 'walk', index, dir, from, to, gem: found ? gem : -1 })
      if (star) return { steps, outcome: 'clear', at: index, gems }
    }
  }
  return { steps, outcome: 'short', at: program.length - 1, gems }
}

/** 보석이 있는 판은 보석을, 없는 판은 짧은 길을 별로 친다. */
export function rate(level, program, run) {
  if (run.outcome !== 'clear') return 0
  if (level.gems.length) return run.gems.length === level.gems.length ? 3 : run.gems.length ? 2 : 1
  const used = run.at + 1
  return used <= level.best ? 3 : used <= level.best + 2 ? 2 : 1
}

/** 틀린 명령부터 지워 앞부분을 이어 짜게 한다. */
export const keepUntilMistake = (program, run) => (run.outcome === 'bump' ? program.slice(0, run.at) : program)

const isStars = (value) => Number.isInteger(value) && value >= 0 && value <= 3
/** 새 저장과, 깬 판 번호만 적혀 있던 옛 저장을 합친다. */
export function readStars(raw, oldCleared) {
  const old = Array.isArray(oldCleared) ? oldCleared : [], saved = Array.isArray(raw?.stars) ? raw.stars : []
  return LEVELS.map((_, i) => Math.max(isStars(saved[i]) ? saved[i] : 0, old.includes(i) ? 1 : 0))
}
export const firstOpen = (stars) => { const i = stars.indexOf(0); return i < 0 ? 0 : i }
