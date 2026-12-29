import test from 'node:test'
import assert from 'node:assert/strict'
import { CART_Y, LIVES, STAGES, createHunt, lapOf, pathAt, widthFor } from '../src/lib/missileShoot.js'
import { STEP, seeded } from '../src/lib/arcadeStage.js'

const run = (game, seconds, input) => { const events = []; for (let i = 0; i < seconds / STEP; i++) events.push(...game.step(STEP, input)); return events }

test('이무기 길은 끊기지 않고 내려오며 화면 안에 있다', () => {
  for (const width of [380, 700, 980]) for (const mirror of [1, -1]) {
    let last = pathAt(0, width, mirror)
    for (let s = 1; s < lapOf(width) * 7; s++) {
      const next = pathAt(s, width, mirror)
      assert.ok(Math.hypot(next.x - last.x, next.y - last.y) < 9, `${width} ${s}`)
      assert.ok(next.x > 10 && next.x < width - 10)
      last = next
    }
    assert.ok(last.y > 400)
  }
})

test('마디를 없애면 점수가 오르고 뒤 마디가 앞으로 붙는다', () => {
  const game = createHunt(0, { random: seeded(1) })
  run(game, 3); game.arrows = []; game.fireAt = Infinity
  const [snake] = game.snakes, target = snake.segments[2], tail = snake.segments.at(-1), before = snake.segments.length, back = tail.back
  game.arrows = [{ id: 1, x: target.x, y: target.y + 8, vx: 0, vy: -10, damage: 99 }]
  assert.ok(game.step(STEP).some(({ type }) => type === 'burst'))
  assert.equal(snake.segments.length, before - 1); assert.ok(game.score > 0)
  run(game, 1); assert.ok(tail.back < back - 20)
})

test('몸이 남아 있으면 머리는 다치지 않고, 몸이 없어지면 머리와 겨룬다', () => {
  const game = createHunt(0, { random: seeded(2) }); run(game, 3)
  const [snake] = game.snakes, hp = snake.head.hp
  const shoot = () => { game.arrows = [{ id: 1, x: snake.x, y: snake.y, vx: 0, vy: -1, damage: 5 }]; return game.step(STEP) }
  game.fireAt = Infinity; snake.segments = snake.segments.slice(-1)
  assert.ok(shoot().some(({ type }) => type === 'spark')); assert.equal(snake.head.hp, hp)
  const [last] = snake.segments; game.arrows = [{ id: 2, x: last.x, y: last.y, vx: 0, vy: -1, damage: 99 }]
  assert.ok(game.step(STEP).some(({ type }) => type === 'rage'))
  while (snake.head.hp > 5) shoot()
  assert.ok(shoot().some(({ type }) => type === 'clear')); assert.equal(game.phase, 'clear')
})

test('불덩이는 화살로 끌 수 있고, 방패는 한 번 막아 준다', () => {
  const game = createHunt(3, { random: seeded(3) })
  game.fireAt = Infinity
  game.fires = [{ id: 1, x: 200, y: 300, vx: 0, vy: 0 }]; game.arrows = [{ id: 2, x: 200, y: 305, vx: 0, vy: -10, damage: 1 }]
  game.step(STEP); assert.equal(game.fires.length, 0)
  const hit = () => { game.fires = [{ id: 3, x: game.cart.x, y: CART_Y, vx: 0, vy: 0 }]; return game.step(STEP).map(({ type }) => type) }
  game.shield = true; assert.ok(hit().includes('guard')); assert.equal(game.lives, LIVES)
  hit(); assert.equal(game.lives, LIVES, '방금 맞은 뒤에는 잠깐 무적')
  game.cart.safeUntil = 0; assert.ok(hit().includes('hurt')); assert.equal(game.lives, LIVES - 1)
})

test('성벽에 닿으면 목숨을 잃고 이무기는 위에서 다시 온다', () => {
  const game = createHunt(0, { random: seeded(4) }); game.fireAt = Infinity
  let bites = 0
  for (let i = 0; i < 120 / STEP && game.phase === 'play'; i++) bites += game.step(STEP).filter(({ type }) => type === 'bite').length
  assert.equal(bites, LIVES); assert.equal(game.phase, 'lost')
})

test('대신기전은 화면의 불덩이를 지우고 모든 마디를 다치게 한다', () => {
  const game = createHunt(2, { random: seeded(5) }); run(game, 5); game.fireAt = Infinity; game.arrows = []
  const total = () => game.snakes[0].segments.reduce((sum, { hp }) => sum + hp, 0), before = total()
  assert.ok(game.bomb()); assert.equal(game.bomb(), false)
  assert.ok(run(game, 1.5).some(({ type }) => type === 'boom')); assert.ok(total() < before * 0.6)
})

test('봇이 여덟 탄을 이어서 모두 깬다', () => {
  for (const width of [widthFor(390, 787), widthFor(1440, 943)]) {
    let carry = {}
    STAGES.forEach((_, stage) => {
      let game
      for (let attempt = 0; attempt < 4; attempt++) {
        game = createHunt(stage, { width, random: seeded(stage * 7 + attempt + 1), carry: { ...carry, lives: LIVES } })
        for (let t = 0; t < 200 && game.phase === 'play'; t += STEP) {
          const danger = game.fires.find((fire) => fire.y > 430 && Math.abs(fire.x - game.cart.x) < 44)
          const item = game.items[0], parts = game.snakes.filter(({ state }) => state !== 'gone').flatMap((snake) => (snake.segments.length ? snake.segments : [snake])).filter(({ x }) => x > 20 && x < width - 20)
          const goal = item && item.y > 300 ? item : parts.sort((a, b) => b.y - a.y)[0]
          game.step(STEP, danger ? { direction: danger.x > game.cart.x ? -1 : 1, target: null } : { direction: 0, target: goal ? goal.x : width / 2 })
        }
        if (game.phase === 'clear') break
      }
      assert.equal(game.phase, 'clear', `${width} 폭 ${stage + 1}탄`)
      carry = { power: game.power, spread: game.spread, bombs: game.bombs }
    })
  }
})

test('화면을 돌려도 이무기는 같은 높이에서 이어 내려온다', () => {
  const game = createHunt(2, { width: 900, random: seeded(6) }); run(game, 9); game.fireAt = Infinity
  const [snake] = game.snakes, row = snake.y
  game.reshape(380); game.step(STEP)
  assert.ok(Math.abs(snake.y - row) < 45, `${row} → ${snake.y}`); assert.ok(snake.x > 0 && snake.x < 380 && game.cart.x < 380)
})

test('폭죽 마디가 마지막까지 이어 터져도 머리만 남았다는 신호는 한 번뿐이다', () => {
  const game = createHunt(0, { random: seeded(8) }); run(game, 3); game.fireAt = Infinity
  const [snake] = game.snakes; snake.segments = snake.segments.slice(0, 3).map((segment) => ({ ...segment, kind: 'fire', hp: 1 }))
  const { x, y } = snake.segments[1]; game.arrows = [{ id: 1, x, y, vx: 0, vy: -1, damage: 9 }]
  assert.equal(game.step(STEP).filter(({ type }) => type === 'rage').length, 1)
})
