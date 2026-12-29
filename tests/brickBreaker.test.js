import test from 'node:test'
import assert from 'node:assert/strict'
import { BALL_R, COLS, DIGS, FIELDS, LIVES, createDig } from '../src/lib/brickBreaker.js'
import { STEP, seeded } from '../src/lib/arcadeStage.js'

const run = (game, seconds, input) => { const events = []; for (let i = 0; i < seconds / STEP; i++) events.push(...game.step(STEP, typeof input === 'function' ? input() : input)); return events }
const aim = (game, brick, vy = -300) => { const { x, y, w, h } = game.rect(brick); game.phase = 'play'; game.balls = [{ id: 1, x: x + w / 2, y: y + (vy < 0 ? h + 40 : -40), vx: 0, vy, speed: 300 }] }

test('모든 발굴지는 열 칸 폭이고 판자와 넉넉히 떨어져 있다', () => {
  assert.equal(new Set(DIGS.map(({ fossil }) => fossil)).size, DIGS.length)
  for (const { wall, name } of DIGS) for (const field of Object.values(FIELDS)) {
    assert.ok(wall.every((line) => line.length === COLS && /^[123at.]+$/.test(line)), name)
    assert.ok(field.top + wall.length * field.brickH < field.H - 66 - 130, name)
  }
})

test('두드린 횟수만큼 금이 가고 마지막에 깨진다', () => {
  const game = createDig(0, { random: seeded(1), wall: ['....3.....', '1.........'] })
  const types = []
  for (let i = 0; i < 3; i++) { aim(game, game.bricks.find(({ max }) => max === 3)); types.push(run(game, 0.3).find(({ type }) => ['crack', 'break'].includes(type)).type) }
  assert.deepEqual(types, ['crack', 'crack', 'break'])
  assert.equal(game.bricks.length, 1)
})

test('폭약은 둘레 여덟 칸을 함께 터뜨린다', () => {
  const game = createDig(0, { random: seeded(2), wall: ['3333333333', '333t333333', '3333333333'] })
  const tnt = game.bricks.find(({ kind }) => kind === 'tnt')
  game.bricks = game.bricks.filter((brick) => !(brick.row === 2 && brick.col === 3))
  aim(game, tnt); run(game, 0.4)
  assert.equal(game.bricks.length, 30 - 9)
})

test('호박에서는 늘 아이템이 나오고, 받으면 효과가 난다', () => {
  const game = createDig(0, { random: seeded(3), wall: ['....a.....', '1.........'] })
  aim(game, game.bricks.find(({ kind }) => kind === 'amber')); run(game, 0.3)
  assert.equal(game.items.length, 1)
  for (const kind of ['wide', 'multi', 'drill', 'slow', 'life']) {
    const dig = createDig(1, { random: seeded(3) }); dig.launch(); dig.lives = 2
    dig.items = [{ id: 9, kind, x: dig.plank.x, y: dig.plankY() }]
    const width = dig.plankWidth(); dig.step(STEP)
    if (kind === 'wide') assert.ok(dig.plankWidth() > width)
    else if (kind === 'multi') assert.equal(dig.balls.length, 3)
    else if (kind === 'life') assert.equal(dig.lives, 3)
    else assert.ok(dig.effects[kind] > dig.time)
  }
})

test('공을 다 쓰면 멈추고, 이어서 파면 벽이 그대로다', () => {
  const game = createDig(2, { random: seeded(4) })
  aim(game, game.bricks.at(-1)); run(game, 0.4)
  const left = game.bricks.length
  for (let i = 0; i < LIVES; i++) { game.phase = 'play'; game.balls = [{ id: 1, x: 5, y: game.H + 20, vx: 0, vy: 300, speed: 300 }]; run(game, 0.1) }
  assert.equal(game.phase, 'empty'); assert.deepEqual(game.step(STEP), [])
  game.retry()
  assert.deepEqual([game.phase, game.lives, game.retries, game.bricks.length], ['ready', LIVES, 1, left])
})

test('화면을 돌려도 공과 벽돌이 새 판 안에 있다', () => {
  const game = createDig(5, { random: seeded(5) }); game.launch(); run(game, 0.5)
  game.reshape('wide')
  assert.ok(game.balls.every(({ x, y }) => x >= 0 && x <= FIELDS.wide.W && y >= 0 && y <= FIELDS.wide.H))
  assert.ok(game.bricks.every((brick) => { const { x, w } = game.rect(brick); return x >= 0 && x + w <= FIELDS.wide.W }))
})

test('공을 따라다니는 봇이 열 발굴지를 두 화면 모양에서 모두 끝낸다', () => {
  for (const shape of ['tall', 'wide']) DIGS.forEach((_, stage) => {
    const random = seeded(stage + 20), game = createDig(stage, { shape, random })
    let sway = 0
    for (let t = 0; t < 420 && game.phase !== 'clear'; t += STEP) {
      if (game.phase === 'ready') game.launch(); if (game.phase === 'empty') game.retry()
      const ball = game.balls.reduce((low, other) => (other.y > low.y ? other : low), game.balls[0])
      if (Math.floor(t / 0.7) !== Math.floor((t - STEP) / 0.7)) sway = (random() - 0.5) * game.plankWidth() * 0.7
      game.step(STEP, { direction: 0, target: ball.x + sway })
      for (const { x, y } of game.balls) assert.ok(x >= BALL_R - 0.01 && x <= game.W - BALL_R + 0.01 && Number.isFinite(y))
    }
    assert.equal(game.phase, 'clear', `${shape} ${stage + 1}번, ${game.bricks.length}개 남음`)
  })
})
