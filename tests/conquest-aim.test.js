import test from 'node:test'
import assert from 'node:assert/strict'
import { createAim, landNear, REACH } from '../src/lib/conquestAim.js'

const square = (id, x, y, owner) => ({ id, x, y, owner, troops: 9, polygon: [[x - 50, y - 50], [x + 50, y - 50], [x + 50, y + 50], [x - 50, y + 50]] })
const world = { player: 0, territories: [square(0, 100, 100, 0), square(1, 400, 100, 2), square(2, 400, 400, -1)] }
const mine = { x: 100, y: 90 }, enemy = { x: 400, y: 90 }

test('dropping just outside an island still counts, far out at sea cancels', () => {
  const aim = createAim()
  aim.down(1, world, mine, 40)
  assert.deepEqual(aim.up(1, world, { x: 400, y: 180 }, 40), { send: [0, 1] })
  aim.down(1, world, mine, 40)
  assert.deepEqual(aim.up(1, world, { x: 250, y: 250 }, 40), { cancel: true })
})

test('grabbing just beside my island works even over an enemy neighbour', () => {
  assert.equal(landNear(world, { x: 175, y: 100 }, 40).id, 0)
  const close = { player: 0, territories: [square(0, 100, 100, 0), square(1, 205, 100, 2)] }, aim = createAim()
  aim.down(1, close, { x: 160, y: 100 }, 40)
  assert.deepEqual(aim.up(1, close, { x: 220, y: 100 }, 40), { send: [0, 1] })
})

test('a resting finger never blocks a drag and is not a tap afterwards', () => {
  const aim = createAim()
  aim.down(1, world, { x: 400, y: 400 }, 40)
  aim.down(2, world, mine, 40)
  assert.deepEqual(aim.up(2, world, enemy, 40), { send: [0, 1] })
  assert.deepEqual(aim.up(1, world, { x: 400, y: 400 }, 40), { cancel: true })
  assert.equal(aim.busy, false)
})

test('a flick without any move event is judged by where it ended', () => {
  const aim = createAim()
  aim.down(1, world, mine, 40)
  assert.deepEqual(aim.up(1, world, enemy, 40), { send: [0, 1] })
})

test('taps, returning home and cancelled fingers do not send', () => {
  const aim = createAim()
  aim.down(1, world, mine, 40)
  assert.deepEqual(aim.up(1, world, { x: 103, y: 92 }, 40), { tap: 0 })
  aim.down(1, world, mine, 40); aim.move(1, world, enemy, 40)
  assert.deepEqual(aim.up(1, world, { x: 120, y: 120 }, 40), { cancel: true })
  aim.down(1, world, mine, 40); aim.drop(1)
  assert.equal(aim.up(1, world, enemy, 40), null)
})

test('a wobbly tap is still a tap on a small screen', () => {
  const scale = 0.5, reach = REACH / scale, aim = createAim() // 지도 1칸이 화면 0.5px
  aim.down(1, world, enemy, reach)
  aim.move(1, world, { x: enemy.x + 9 / scale, y: enemy.y }, reach)
  assert.deepEqual(aim.up(1, world, { x: enemy.x + 8 / scale, y: enemy.y }, reach), { tap: 1 })
  aim.down(1, world, enemy, reach)
  assert.deepEqual(aim.up(1, world, { x: enemy.x + 14 / scale, y: enemy.y }, reach), { cancel: true })
})
