import test from 'node:test'
import assert from 'node:assert/strict'
import { DIRS, MAX_TIMES, addCommand, cycleRepeat, firstOpen, keepUntilMistake, rate, readStars, runProgram } from '../src/lib/pixelCat.js'
import { LEVELS, WORLDS } from '../src/lib/pixelCatLevels.js'
import { checkArt } from '../src/lib/pixelCatArt.js'

const go = (...dirs) => dirs.map((dir) => ({ dir, times: 1 }))

/** 보석을 모두 모아 별에 닿는 가장 짧은 프로그램(너비 우선). */
function solve(level) {
  const full = (1 << level.gems.length) - 1, max = level.repeat ? MAX_TIMES : 1
  const blocked = (x, y) => x < 0 || y < 0 || x >= level.cols || y >= level.rows || level.walls.some((w) => w.x === x && w.y === y)
  const seen = new Set([`${level.start.x},${level.start.y},0`])
  let edge = [{ ...level.start, mask: 0, program: [] }]
  while (edge.length) {
    const next = []
    for (const node of edge) for (const dir in DIRS) {
      let { x, y, mask } = node
      for (let times = 1; times <= max; times++) {
        x += DIRS[dir].dx; y += DIRS[dir].dy
        if (blocked(x, y)) break
        const gem = level.gems.findIndex((g) => g.x === x && g.y === y)
        if (gem >= 0) mask |= 1 << gem
        const program = [...node.program, { dir, times }]
        if (x === level.star.x && y === level.star.y) { if (mask === full) return program; break }
        const key = `${x},${y},${mask}`
        if (!seen.has(key)) { seen.add(key); next.push({ x, y, mask, program }) }
      }
    }
    edge = next
  }
  return null
}

test('서른 판 모두 한도 안에 보석을 다 모으고 깰 수 있고, 적어 둔 가장 짧은 길이 맞다', () => {
  assert.equal(LEVELS.length, 30); assert.equal(WORLDS.length, 6)
  for (const level of LEVELS) {
    const program = solve(level)
    assert.ok(program, `${level.index + 1}판을 풀 수 없다`)
    assert.equal(program.length, level.best, `${level.index + 1}판의 best`)
    assert.ok(level.best <= level.limit, `${level.index + 1}판의 한도가 모자란다`)
    const run = runProgram(level, program)
    assert.equal(run.outcome, 'clear'); assert.equal(rate(level, program, run), 3)
  }
})

test('4판은 힌트대로 오른쪽으로 갔다가 위로 꺾어야 한다', () => {
  const program = go('right', 'right', 'up', 'up')
  assert.equal(runProgram(LEVELS[3], program).outcome, 'clear')
  assert.notEqual(LEVELS[3].start.y, LEVELS[3].star.y)
})

test('벽과 울타리에 부딪히면 몇 번째 명령인지 알려 준다', () => {
  const wall = runProgram(LEVELS[5], go('right', 'right', 'right'))
  assert.deepEqual([wall.outcome, wall.at, wall.steps.at(-1).type], ['bump', 1, 'bump'])
  const fence = runProgram(LEVELS[0], go('up', 'up'))
  assert.deepEqual([fence.outcome, fence.at], ['bump', 1])
  assert.equal(keepUntilMistake(go('up', 'up', 'left'), fence).length, 1)
})

test('별에 닿으면 남은 명령은 하지 않고, 못 닿으면 이어 짤 수 있다', () => {
  const extra = go('right', 'down')
  assert.equal(runProgram(LEVELS[0], extra).outcome, 'clear')
  assert.equal(runProgram(LEVELS[0], extra).steps.length, 1)
  const short = go('right')
  assert.equal(runProgram(LEVELS[1], short).outcome, 'short')
  assert.equal(keepUntilMistake(short, runProgram(LEVELS[1], short)).length, 1)
})

test('별 개수: 보석 판은 보석, 다른 판은 짧은 길', () => {
  const stars = (i, program) => rate(LEVELS[i], program, runProgram(LEVELS[i], program))
  assert.equal(stars(0, go('right')), 3)
  assert.equal(stars(1, go('up', 'right', 'right', 'down')), 2)
  assert.equal(stars(10, go('right', 'right', 'right')), 3)
  assert.equal(stars(10, go('up', 'right', 'right', 'right', 'down')), 1)
  assert.equal(stars(1, go('right')), 0)
})

test('한도를 넘겨 넣을 수 없고, 반복은 마지막 월드에서만 1→2→3→1로 돈다', () => {
  let program = []
  for (let i = 0; i < 9; i++) program = addCommand(LEVELS[0], program, 'up')
  assert.equal(program.length, LEVELS[0].limit)
  assert.equal(cycleRepeat(LEVELS[0], program), program)
  let loop = go('down')
  const seen = [0, 0, 0].map(() => { loop = cycleRepeat(LEVELS[25], loop); return loop[0].times })
  assert.deepEqual(seen, [2, 3, 1])
  assert.deepEqual(cycleRepeat(LEVELS[25], []), [])
  assert.equal(runProgram(LEVELS[27], [{ dir: 'up', times: 2 }]).steps.length, 2)
})

test('옛 저장을 이어받고 깨진 저장도 견딘다', () => {
  const stars = readStars({ stars: [3, 9, 'x', 2] }, [1, 3, 99, 'a'])
  assert.deepEqual(stars.slice(0, 5), [3, 1, 0, 2, 0]); assert.equal(stars.length, 30)
  assert.equal(firstOpen(stars), 2)
  assert.equal(readStars({ stars: { a: 1 } }, 'x').reduce((a, b) => a + b), 0)
  assert.equal(firstOpen(Array(30).fill(3)), 0)
})

test('도트 그림의 줄 길이와 색 글자가 모두 맞다', () => { assert.deepEqual(checkArt(), []) })
