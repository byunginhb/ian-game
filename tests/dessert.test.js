import test from 'node:test'
import assert from 'node:assert/strict'
import { containsPoint, createWorld, MAX_LEVEL } from '../src/lib/conquest.js'
import { flowInto, flowTimes, GLAZES, pourGlaze } from '../src/lib/dessertBake.js'
import { toppingSpots } from '../src/lib/dessertStage.js'

// 40x40 윗면 아래로 옆면 10줄이 붙은 가짜 케이크
const fakeCake = () => {
  const w = 40, h = 50, size = w * h, glaze = new Float32Array(size).fill(1), depth = new Float32Array(size).fill(-1), edge = new Int16Array(size)
  for (let i = 0; i < size; i++) { const y = Math.floor(i / w); edge[i] = Math.min(y, 39); if (y > 39) depth[i] = (y - 39) / 10 }
  return { w, h, x: 0, y: 0, scale: 1, wall: 10, seed: 3, glaze, depth, edge, light: new Float32Array(size).fill(0.5), shine: new Float32Array(size) }
}

test('glaze starts where the attackers land, crosses the cake and drips last', () => {
  const bake = fakeCake(), times = flowTimes(bake, { x: 1, y: 0 }), column = (x) => { let sum = 0; for (let y = 0; y < 40; y++) sum += times[y * 40 + x]; return sum / 40 }
  assert.ok(column(2) < column(20) && column(20) < column(37))
  assert.ok(times[45 * 40 + 20] > times[39 * 40 + 20], 'the side is covered after the top')
  const back = flowTimes(bake, { x: -1, y: 0 })
  assert.ok(back[20 * 40 + 37] < back[20 * 40 + 2])
  assert.ok(times.every((time) => time >= 0 && time <= 1), 'the whole cake is covered by the end')
})

test('the pour begins empty and finishes as the full coat', () => {
  const bake = fakeCake(), color = pourGlaze(bake, 2), times = flowTimes(bake, { x: 1, y: 0.4 }), frame = { data: new Uint8ClampedArray(color.length) }
  const covered = (t) => { flowInto(frame, color, times, t); return frame.data.filter((value, i) => i % 4 === 3 && value > 128).length }
  const amounts = [0, 0.3, 0.6, 1.1].map(covered)
  assert.equal(amounts[0], 0)
  assert.ok(amounts[1] < amounts[2] && amounts[2] < amounts[3])
  assert.equal(amounts[3], bake.w * bake.h)
})

test('every team has its own colour and its own pattern', () => {
  assert.equal(new Set(GLAZES.map((one) => one.motif)).size, 6)
  assert.equal(new Set(GLAZES.map((one) => one.css)).size, 6)
  const bake = fakeCake(), marks = GLAZES.map((_, team) => { const out = pourGlaze(bake, team); return Array.from({ length: 1600 }, (_, i) => (out[i * 4] !== out[0] || out[i * 4 + 1] !== out[1] ? 1 : 0)).join('') })
  assert.equal(new Set(marks).size, 6)
})

test('toppings stay on their cake and never cover the hero or the number, on every stage', () => {
  for (const portrait of [true, false]) for (let level = 1; level <= MAX_LEVEL; level++) for (const land of createWorld(level, 0, portrait).territories) {
    for (const spot of toppingSpots(land, land.id + level * 40, 2)) {
      assert.ok(containsPoint(land.polygon, spot))
      assert.ok(Math.abs(spot.x - land.x) >= 42 || spot.y <= land.y - 80 || spot.y >= land.y + 54)
    }
  }
})
