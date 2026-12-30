import test from 'node:test'
import assert from 'node:assert/strict'
import { CELL, COLS, FREEZE, METEOR, PATH, PATH_CELLS, ROWS, START_GOLD, START_LIVES, TOWERS, WAVES, createDefense, enemyHp, parseSave, progressOf, sellPrice, statsOf, upgradeCost } from '../src/lib/clayRules.js'

const DT = 1 / 120
const run = (game, seconds) => { const all = []; for (let i = 0; i < seconds / DT; i++) all.push(...game.step(DT)); return all }
const fresh = (gold = START_GOLD) => { const game = createDefense(); game.start(); game.state.gold = gold; return game }

/** 길을 많이 덮는 칸부터 채우고, 돈이 남으면 올린다. 사람보다 단순한 전략이다. */
function bot(game, order) {
  const cells = []
  for (let col = 0; col < COLS; col++) for (let row = 0; row < ROWS; row++) {
    if (PATH_CELLS.has(`${col},${row}`)) continue
    let cover = 0
    for (const key of PATH_CELLS) { const [c, r] = key.split(',').map(Number); if (Math.hypot(c - col, r - row) * CELL <= 110) cover++ }
    cells.push({ col, row, cover })
  }
  cells.sort((a, b) => b.cover - a.cover)
  let next = 0
  return () => {
    const { state } = game
    const key = order[next % order.length], up = state.towers.filter((tower) => tower.level < 2).sort((a, b) => upgradeCost(a) - upgradeCost(b))[0]
    const wantUp = up && state.towers.length >= 4 && state.towers.length > state.towers.filter((tower) => tower.level === 2).length * 1.6 + 3
    if (wantUp) { game.upgrade(up.id) } else if (state.gold >= TOWERS[key].levels[0].cost) {
      const cell = cells.find(({ col, row }) => game.canBuild(col, row))
      if (cell && game.build(key, cell.col, cell.row)) next++
    }
    if (state.enemies.length > 5) {
      const lead = [...state.enemies].sort((a, b) => progressOf(b) - progressOf(a))[0]
      game.meteor(lead.x, lead.y); game.thunder()
      if (progressOf(lead) > 1700) { game.freeze(); game.confuse() }
    }
  }
}

test('the road matches the old field and never blocks the last cell', () => {
  assert.equal(PATH_CELLS.size, 55)
  assert.ok(PATH_CELLS.has('0,0') && PATH_CELLS.has('1,11') && !PATH_CELLS.has('0,1'))
})

test('building spends gold, refuses roads, taken cells and empty purses', () => {
  const game = fresh()
  assert.equal(game.build('arrow', 3, 0), null)
  assert.equal(game.build('arrow', -1, 1), null)
  const tower = game.build('arrow', 3, 1)
  assert.equal(game.state.gold, START_GOLD - 50)
  assert.equal(tower.x, 3.5 * CELL)
  game.state.gold = 500
  assert.equal(game.build('frost', 3, 1), null)
  game.state.gold = 69
  assert.equal(game.build('frost', 4, 1), null)
  assert.equal(game.state.gold, 69)
})

test('upgrades change stats twice and selling returns 70 percent', () => {
  const game = fresh(1000), tower = game.build('cannon', 2, 1)
  assert.equal(sellPrice(tower), 63)
  assert.ok(game.upgrade(tower.id) && game.upgrade(tower.id))
  assert.equal(game.upgrade(tower.id), false)
  assert.equal(upgradeCost(tower), null)
  assert.equal(statsOf('cannon', 2).splash, 75)
  const before = game.state.gold
  game.sell(tower.id)
  assert.equal(game.state.gold - before, 210)
  assert.ok(game.canBuild(2, 1))
})

test('waves start after the countdown and leaks cost lives until the game is lost', () => {
  const game = fresh()
  run(game, 2.9); assert.equal(game.state.phase, 'intermission')
  const events = run(game, 90)
  assert.equal(events.filter((event) => event.type === 'wave').length >= 1, true)
  assert.ok(events.some((event) => event.type === 'leak'))
  run(game, 200)
  assert.equal(game.state.phase, 'lost')
  assert.equal(game.state.lives, 0)
  assert.deepEqual(game.step(DT), [])
})

test('a perfect wave pays its bonus and grows the streak', () => {
  const game = fresh(3000)
  for (const col of [2, 3, 4, 5, 6]) game.build('arrow', col, 1)
  const gold = game.state.gold
  const cleared = () => game.state.waveIdx === 1
  for (let i = 0; i < 120 * 60 && !cleared(); i++) game.step(DT)
  assert.ok(cleared())
  assert.equal(game.state.streak, 1)
  assert.equal(game.state.lives, START_LIVES)
  assert.equal(game.state.gold, gold + 6 * 4 + WAVES[0].bonus + 10)
})

test('frost slows, freeze stops, confusion walks back and the meteor lands after a short fall', () => {
  const game = fresh()
  run(game, 6)
  const enemy = game.state.enemies[0], x = enemy.x
  assert.ok(game.freeze()); assert.equal(game.freeze(), false)
  run(game, 1); assert.equal(enemy.x, x)
  run(game, 0.8); assert.ok(enemy.x > x)
  assert.ok(game.state.ready.freeze < FREEZE.cd)
  const further = enemy.x
  game.confuse(); run(game, 1); assert.ok(enemy.x < further)
  game.meteor(enemy.x, enemy.y)
  assert.equal(enemy.dead, undefined)
  run(game, METEOR.fall / 1000 + 0.05); assert.equal(enemy.dead, true)
})

test('thunder removes the three leaders but never a boss, and a splitter leaves two pips', () => {
  const game = fresh()
  run(game, 3.1)
  const put = (type, x) => { game.state.queue = [type]; run(game, 1.2); const enemy = game.state.enemies.at(-1); enemy.x = x; return enemy }
  game.state.enemies = []
  const boss = put('boss', 300), split = put('splitter', 250)
  const events = game.thunder()
  assert.equal(boss.dead, undefined); assert.equal(split.dead, true)
  assert.equal(events.filter((event) => event.type === 'kill').length >= 1, true)
  assert.equal(game.state.enemies.filter((enemy) => enemy.type === 'mini').length, 2)
})

test('progress keeps growing on every stretch of the winding road', () => {
  let last = -1
  for (let seg = 0; seg < PATH.length - 1; seg++) for (const t of [0.2, 0.8]) {
    const a = PATH[seg], b = PATH[seg + 1], now = progressOf({ seg, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    assert.ok(now > last); last = now
  }
  assert.equal(enemyHp('boss', 20, 4), Math.round(980 * (1 + 0.78 * 3)))
})

test('a simple bot can finish all twenty waves', () => {
  const orders = [['arrow', 'frost', 'cannon', 'cannon', 'arrow'], ['arrow', 'cannon', 'frost', 'bolt'], ['arrow', 'arrow', 'frost', 'cannon', 'sniper', 'bolt']]
  const results = orders.map((order) => {
    const game = fresh(), think = bot(game, order)
    for (let i = 0; i < 120 * 60 * 25 && !['won', 'lost'].includes(game.state.phase); i++) { game.step(DT); if (i % 30 === 0) think() }
    return `${game.state.phase} wave ${game.state.waveIdx} lives ${game.state.lives} towers ${game.state.towers.length}`
  })
  if (process.env.SHOW) console.log(results)
  assert.ok(results.some((result) => result.startsWith('won')), results.join(' / '))
})

test('a broken save becomes a clean one', () => {
  assert.deepEqual(parseSave({ best: 'x' }), { best: 0 })
  assert.deepEqual(parseSave({ best: 4210 }), { best: 4210 })
})

test('a meteor thrown as the wave ends still lands on time, and catches the pips a bouncer leaves', () => {
  const game = fresh(), { state } = game
  run(game, 3.1)
  assert.equal(state.phase, 'wave')
  const enemy = state.enemies[0]
  Object.assign(state, { waveIdx: 12, queue: [] })
  Object.assign(enemy, { type: 'splitter', hp: 1, maxHp: 1, x: 200, y: 200 })
  assert.ok(game.meteor(200, 200))
  const kills = run(game, METEOR.fall / 1000 + 0.05).filter((event) => event.type === 'kill').map((event) => event.enemy.type)
  assert.deepEqual(kills, ['splitter', 'mini', 'mini'])

  const late = fresh()
  run(late, 3.1)
  Object.assign(late.state, { queue: [], enemies: [late.state.enemies[0]] })
  assert.ok(late.meteor(5, 5))
  Object.assign(late.state.enemies[0], { dead: true })
  const events = run(late, METEOR.fall / 1000 + 0.05)
  assert.equal(late.state.phase, 'intermission')
  assert.ok(events.some((event) => event.type === 'impact'))
  assert.equal(late.state.meteors.length, 0)
})
