import test from 'node:test'
import assert from 'node:assert/strict'
import { bestMove, cellsOf, CLEAR_TIME, COLS, createTetris, intervalOf, KINDS, LOCK_DELAY, PETALS, ROWS } from '../src/lib/tetris.js'
import { seeded } from '../src/lib/arcadeStage.js'

const run = (game, seconds) => { for (let t = 0; t < seconds; t += 1 / 120) game.step(1 / 120) }
const playBest = (game) => {
  const move = bestMove(game)
  for (let i = 0; i < move.turns; i++) game.turn(1)
  for (let i = 0; i < Math.abs(move.shift); i++) game.shift(Math.sign(move.shift))
  game.drop()
}
const kindNow = (game) => game.view().active.kind

test('일곱 조각이 한 번씩 고르게 나온다', () => {
  for (let seed = 1; seed < 40; seed++) {
    const game = createTetris({ random: seeded(seed) })
    assert.ok(!['S', 'Z'].includes(kindNow(game)))
    const seen = []
    for (let i = 0; i < 7; i++) { if (game.phase === 'clearing') run(game, CLEAR_TIME + 0.05); seen.push(kindNow(game)); if (i < 6) playBest(game) }
    assert.deepEqual([...seen].sort(), [...KINDS].sort())
  }
})

test('난수가 고정돼도 멈추거나 겹치지 않는다', () => {
  for (const value of [0, 0.2, 0.999999]) {
    const game = createTetris({ random: () => value })
    for (let i = 0; i < 30; i++) { if (game.phase === 'clearing') run(game, CLEAR_TIME + 0.05); playBest(game) }
    assert.notEqual(game.phase, 'over')
  }
})

test('모든 조각은 네 칸이고 네 번 돌리면 제자리다', () => {
  for (const kind of KINDS) for (let turn = 0; turn < 4; turn++) {
    const cells = cellsOf(kind, turn)
    assert.equal(new Set(cells.map(String)).size, 4)
    assert.deepEqual(cellsOf(kind, 4).map(String).sort(), cellsOf(kind).map(String).sort())
  }
})

test('벽에 붙어도 돌아간다', () => {
  for (let seed = 1; seed < 60; seed++) {
    const game = createTetris({ random: seeded(seed) })
    game.lower(); game.lower(); game.turn(1)
    while (game.shift(-1));
    assert.ok(game.turn(1), `${kindNow(game)} 왼쪽 벽`)
    game.turn(1)
    while (game.shift(1));
    assert.ok(game.turn(-1), `${kindNow(game)} 오른쪽 벽`)
    assert.ok(game.view().cells.every(({ x }) => x >= 0 && x < COLS))
  }
})

test('바닥에 닿아도 잠깐은 움직일 수 있고, 끝없이 버틸 수는 없다', () => {
  const game = createTetris({ random: seeded(3) })
  while (game.lower());
  const id = game.view().active.id
  run(game, LOCK_DELAY * 0.8); game.shift(1); run(game, LOCK_DELAY * 0.8)
  assert.equal(game.view().active.id, id)
  for (let i = 0; i < 40; i++) { game.shift(i % 2 ? 1 : -1); run(game, LOCK_DELAY * 0.5) }
  assert.notEqual(game.view().active.id, id)
})

test('꾹 누르면 벽까지 가고, 떼면 멈춘다', () => {
  const game = createTetris({ random: seeded(5) })
  const x = game.view().active.x
  game.push(-1)
  assert.equal(game.view().active.x, x - 1)
  run(game, 0.1); assert.equal(game.view().active.x, x - 1)
  run(game, 0.6); assert.equal(Math.min(...game.view().cells.map((cell) => cell.x)), 0)
  game.push(1); game.stopPush(-1) // 늦게 떼진 반대쪽 손가락이 지금 방향을 멈추면 안 된다.
  run(game, 0.8); assert.equal(Math.max(...game.view().cells.map((cell) => cell.x)), COLS - 1)
  game.stopPush(); game.push(-1); game.push(1); game.stopPush(1) // 겹쳐 누르다 하나를 떼면 남은 쪽으로 간다.
  run(game, 0.8); assert.equal(Math.min(...game.view().cells.map((cell) => cell.x)), 0)
})

test('줄이 깨지는 동안에는 조각을 잠글 수 없고 점수도 한 번만 오른다', () => {
  const game = createTetris({ random: seeded(9) })
  while (game.phase === 'playing') playBest(game)
  assert.equal(game.phase, 'clearing')
  const { score, lines } = game
  for (let i = 0; i < 5; i++) { assert.equal(game.drop(), false); game.hold(); game.turn(1); game.push(1); game.lower() }
  assert.deepEqual([game.score, game.lines], [score, lines])
  run(game, CLEAR_TIME + 0.02)
  assert.equal(game.phase, 'playing')
  assert.ok(game.rows.every((row) => !row.every(Boolean)))
  assert.ok(game.drop())
})

test('네 줄과 연속 줄은 점수를 더 준다', () => {
  const game = createTetris({ random: seeded(2) })
  const board = game.board
  for (let y = board.length - 4; y < board.length; y++) for (let x = 0; x < COLS - 1; x++) board[y][x] = { kind: 'T', id: -y, u: 0, v: 0 }
  while (kindNow(game) !== 'I') { if (game.hold()) continue; game.drop() }
  // 앞 조각들이 쌓였어도 오른쪽 끝 우물은 비어 있다.
  game.turn(1); while (game.shift(1));
  const before = game.score, view = game.view()
  game.drop()
  const clear = game.drain().find((event) => event.type === 'clear')
  assert.equal(clear.count, 4)
  assert.equal(clear.gained, 800)
  assert.equal(game.score, before + 800 + (view.ghost[0].y - view.cells[0].y) * 2)
  assert.deepEqual(game.rose.length, 4)
})

test('보관은 한 조각에 한 번, 바꾼 조각은 처음 모양으로 나온다', () => {
  const game = createTetris({ random: seeded(4) })
  const first = kindNow(game), second = game.next[0]
  game.turn(1)
  assert.ok(game.hold())
  assert.deepEqual([game.held, kindNow(game)], [first, second])
  assert.equal(game.hold(), false)
  game.drop(); assert.ok(game.hold())
  assert.deepEqual([kindNow(game), game.view().active.turn], [first, 0])
})

test('열 줄마다 장미창이 완성되고 빨라진다', () => {
  const game = createTetris({ random: seeded(11) })
  let roses = 0
  for (let i = 0; i < 400 && game.level < 4; i++) {
    if (game.phase === 'clearing') run(game, CLEAR_TIME + 0.02)
    playBest(game)
    for (const event of game.drain()) if (event.type === 'rose') { roses++; assert.equal(event.petals.length, PETALS); assert.ok(event.petals.every((kind) => KINDS.includes(kind))) }
    assert.equal(game.rose.length, game.lines % PETALS)
  }
  assert.equal(game.level, 4); assert.equal(roses, 3)
  for (let level = 1; level < 30; level++) assert.ok(intervalOf(level + 1) <= intervalOf(level))
})

test('가운데로만 떨어뜨리면 창이 가득 차 끝난다', () => {
  const game = createTetris({ random: seeded(6) })
  for (let i = 0; i < 60 && game.phase !== 'over'; i++) game.drop()
  assert.equal(game.phase, 'over')
  assert.equal(game.drain().filter((event) => event.type === 'over').length, 1)
  assert.equal(game.drop(), false); run(game, 1)
  assert.equal(game.rows.length, ROWS)
})
