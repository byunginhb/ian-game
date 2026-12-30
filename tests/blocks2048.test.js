import test from 'node:test'
import assert from 'node:assert/strict'
import { canMove, keepPlaying, move, newGame, pack, parseSave, toGrid, undo, unpack } from '../src/lib/blocks2048.js'

const zero = () => 0
const board = (grid, extra = {}) => ({ ...unpack({ grid, score: 0, kept: false }), ...extra })
const pad = (...rows) => [...rows, ...Array.from({ length: 4 - rows.length }, () => [0, 0, 0, 0])]

test('처음 두 블록은 왼쪽으로 밀면 합쳐져 4점이 된다', () => {
  const game = newGame(zero)
  assert.deepEqual(toGrid(game.tiles)[0], [2, 2, 0, 0])
  const result = move(game, 'left', zero)
  assert.equal(result.game.score, 4)
  assert.deepEqual(toGrid(result.game.tiles)[0], [4, 2, 0, 0])
  assert.equal(result.merges.length, 1)
  assert.equal(game.score, 0, '원래 판은 바뀌지 않는다')
})

test('한 블록은 한 수에 한 번만 합쳐지고, 미는 쪽 끝부터 짝을 짓는다', () => {
  const start = board(pad([2, 2, 4, 0], [2, 2, 2, 0], [4, 4, 4, 4]))
  assert.deepEqual(toGrid(move(start, 'left', () => 0.999).game.tiles).slice(0, 3), [[4, 4, 0, 0], [4, 2, 0, 0], [8, 8, 0, 0]])
  assert.deepEqual(toGrid(move(start, 'right', zero).game.tiles).slice(1, 3), [[0, 0, 2, 4], [0, 0, 8, 8]])
  assert.equal(move(start, 'left', zero).game.score, 4 + 4 + 16)
})

test('위아래로도 똑같이 움직인다', () => {
  const start = board([[2, 0, 0, 0], [2, 4, 0, 0], [4, 0, 0, 0], [4, 4, 0, 0]])
  const up = toGrid(move(start, 'up', () => 0.999).game.tiles), down = toGrid(move(start, 'down', zero).game.tiles)
  assert.deepEqual([up[0].slice(0, 2), up[1][0]], [[4, 8], 8])
  assert.deepEqual([down[3].slice(0, 2), down[2][0]], [[8, 8], 4])
})

test('움직인 것이 없으면 새 블록도 생기지 않는다', () => {
  assert.equal(move(board(pad([2, 4, 0, 0])), 'left', zero), null)
})

test('미끄러진 길에는 합쳐지는 두 블록이 모두 있고 새 블록의 부모로 이어진다', () => {
  const { steps, merges } = move(board(pad([0, 2, 0, 2])), 'left', zero)
  assert.deepEqual(steps.map(({ from, to }) => [from.c, to.c]), [[1, 0], [3, 0]])
  assert.deepEqual(merges[0].parents, steps.map(({ id }) => id))
})

test('꽉 차고 이웃이 모두 다르면 끝난다', () => {
  const stuck = [[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]]
  assert.equal(canMove(board(stuck).tiles), false)
  assert.equal(board(stuck).status, 'over')
  assert.equal(move(board(stuck), 'left', zero), null)
  assert.equal(board([...stuck.slice(0, 3), [4, 2, 4, 4]]).status, 'playing')
  const last = move(board([[4, 8, 16, 0], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]]), 'right', zero)
  assert.equal(last.game.status, 'over')
})

test('2048을 만들면 멈추고, 계속하기를 고르면 이어진다', () => {
  const won = move(board(pad([1024, 1024, 0, 0])), 'left', zero).game
  assert.equal(won.status, 'won')
  assert.equal(move(won, 'right', zero), null)
  const on = keepPlaying(won)
  assert.equal(on.status, 'playing')
  assert.equal(move(on, 'right', zero).game.status, 'playing')
})

test('되돌리기는 딱 한 수만 된다', () => {
  const first = move(newGame(zero), 'left', zero).game, second = move(first, 'right', zero).game
  const back = undo(second)
  assert.deepEqual(toGrid(back.tiles), toGrid(first.tiles))
  assert.equal(back.score, first.score)
  assert.equal(undo(back), null)
  assert.ok(back.tiles.every(({ id }) => id >= second.nextId), '블록 id는 다시 쓰지 않는다')
})

test('판을 저장했다가 그대로 이어 한다', () => {
  const game = move(newGame(zero), 'left', zero).game
  const loaded = parseSave(JSON.parse(JSON.stringify({ best: 40, top: 4, game: pack(game), muted: true })), 90)
  assert.equal(loaded.best, 90)
  assert.equal(loaded.top, 4)
  assert.equal(loaded.muted, true)
  assert.deepEqual(toGrid(loaded.game.tiles), toGrid(game.tiles))
  assert.deepEqual(toGrid(undo(loaded.game).tiles), [[2, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]])
})

test('망가진 저장값은 버린다', () => {
  for (const game of [null, 'x', { grid: 3 }, { grid: [[2]] }, { grid: pad([3, 2, 0, 0]), score: 0 }, { grid: pad([2, 2, 0, 0]), score: 'x' }, { grid: pad([2, 0, 0, 0]), score: 0 }, { grid: pad([2 ** 30, 2, 0, 0]), score: 0 }]) assert.equal(parseSave({ game }).game, null)
  assert.deepEqual(parseSave(null), { best: 0, top: 0, game: null, muted: false })
  assert.deepEqual(parseSave({ best: 'x', top: 7, muted: 'yes' }), { best: 0, top: 0, game: null, muted: false })
})
