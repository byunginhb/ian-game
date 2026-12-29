import test from 'node:test'
import assert from 'node:assert/strict'
import { FULL, GROW, PERFECT, SHOPS, SWING, createStack, speedAt, swingAt } from '../src/lib/stackTower.js'
import { seeded } from '../src/lib/arcadeStage.js'

const place = (game, offset) => { game.time += 1; game.moving.offset = offset; return game.drop() }

test('어긋난 만큼 잘리고, 남은 조각과 잘린 조각을 합치면 원래 크기다', () => {
  for (const offset of [-60, 60]) {
    const game = createStack({ random: seeded(1) })
    const { type, placed, cut } = place(game, offset)
    assert.equal(type, 'cut')
    assert.equal(placed.w, FULL - 60); assert.equal(cut.w, 60); assert.equal(placed.d, FULL)
    assert.equal(placed.x, offset / 2)
    const edges = [placed, cut].flatMap((part) => [part.x - part.w / 2, part.x + part.w / 2])
    assert.equal(Math.min(...edges), offset - FULL / 2); assert.equal(Math.max(...edges), offset + FULL / 2)
  }
})

test('층마다 움직이는 방향이 번갈아 바뀐다', () => {
  const game = createStack({ random: seeded(2) })
  const axes = []
  for (let i = 0; i < 4; i++) { axes.push(game.moving.axis); place(game, 0) }
  assert.deepEqual(axes, ['x', 'z', 'x', 'z'])
  assert.equal(game.height, 4)
})

test('조금 어긋난 것은 딱 맞은 것으로 치고, 세 번 연속이면 넓어지되 처음보다 커지지 않는다', () => {
  const game = createStack({ random: seeded(3) })
  place(game, 50); place(game, 50)
  const before = game.floors.at(-1).w
  const results = [PERFECT, -PERFECT, 2].map((offset) => place(game, offset))
  assert.deepEqual(results.map(({ type }) => type), ['perfect', 'perfect', 'perfect'])
  assert.deepEqual(results.map(({ grows }) => grows), [false, false, true])
  assert.equal(game.floors.at(-1).w, before + GROW)
  for (let i = 0; i < 60; i++) place(game, 0)
  assert.equal(game.floors.at(-1).w, FULL); assert.equal(game.floors.at(-1).d, FULL)
})

test('건물을 완전히 벗어나면 끝나고 더는 놓을 수 없다', () => {
  const game = createStack({ random: seeded(4) })
  place(game, 0)
  assert.equal(place(game, FULL).type, 'miss')
  assert.ok(game.over); assert.equal(game.height, 1); assert.equal(game.drop(), null)
})

test('크레인은 정해진 폭을 오가고 높을수록 빨라지되 한계가 있다', () => {
  for (let t = 0; t < 20; t += 0.05) assert.ok(Math.abs(swingAt(t, speedAt(10))) <= SWING)
  assert.ok(speedAt(20) > speedAt(1)); assert.equal(speedAt(500), speedAt(900))
})

test('가게는 한 바퀴 돌 때까지 겹치지 않는다', () => {
  const game = createStack({ random: seeded(5) })
  for (let i = 0; i < SHOPS.length - 1; i++) place(game, 0)
  assert.equal(new Set(game.floors.map(({ shop }) => shop)).size, SHOPS.length)
})

test('두 번 톡톡 눌러도 새 층이 건물 위로 들어오기 전에는 놓이지 않는다', () => {
  const game = createStack({ random: seeded(6) })
  place(game, 0)
  for (let t = 0; t < 0.5; t += 1 / 120) { game.step(1 / 120); assert.equal(game.drop(), null) }
  assert.equal(game.height, 1); assert.equal(game.over, false)
  while (game.moving.offset < 0) game.step(1 / 120)
  assert.equal(game.drop().type, 'perfect')
})
