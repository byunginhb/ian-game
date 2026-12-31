import test from 'node:test'
import assert from 'node:assert/strict'
import { bossOf, createBattle, lampCost, LAMP_MAX, MAX_HP, MAX_LEVEL, MONSTERS, NEW_AT, parseNoir, planWave, powerCost, REELS, sellPrice, SLOTS, speedCost, START_GOLD, WEAPONS } from '../src/lib/noirRules.js'
import { seeded } from '../src/lib/arcadeStage.js'

const run = (game, seconds, until = () => false) => {
  const seen = []
  for (let t = 0; t < seconds && !until(seen); t += 1 / 60) seen.push(...game.step(1 / 60))
  return seen
}
const battleAt = (options) => createBattle({ random: seeded(5), ...options })
const near = (battle) => [...battle.monsters].sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0]

test('monsters come from both sides, new kinds appear on schedule and bosses close each reel', () => {
  for (let wave = 1; wave <= 40; wave++) {
    const plan = planWave(wave)
    assert.ok(new Set(plan.map((one) => one.side)).size === 2, `wave ${wave}`)
    assert.ok(plan.every((one, i) => MONSTERS[one.kind] && (!i || one.at >= plan[i - 1].at)))
    if (NEW_AT[wave]) assert.ok(plan.some((one) => one.kind === NEW_AT[wave]))
    assert.equal(plan.some((one) => MONSTERS[one.kind].boss), wave % 5 === 0)
    assert.ok(plan.every((one) => MONSTERS[one.kind].boss || Number(Object.entries(NEW_AT).find(([, kind]) => kind === one.kind)[0]) <= wave))
  }
  assert.deepEqual(planWave(7), planWave(7))
  assert.equal(bossOf(5), 'treant'); assert.equal(bossOf(15), 'cat')
})

test('buying, upgrading and selling keep the purse honest', () => {
  const game = battleAt(), { battle } = game
  assert.equal(battle.gold, START_GOLD)
  assert.equal(game.buy(0, 'arrow'), true); assert.equal(battle.gold, 100)
  assert.equal(game.buy(0, 'arrow'), false); assert.equal(game.buy(1, 'magic'), false); assert.equal(game.buy(9, 'arrow'), false); assert.equal(game.buy(1, 'nope'), false)
  const cost = powerCost(battle.slots[0])
  assert.equal(game.upgrade(0, 'power'), true); assert.equal(battle.gold, 100 - cost)
  assert.equal(game.upgrade(3, 'power'), false); assert.equal(game.upgrade(0, 'nope'), false)
  battle.gold = 1e6
  while (game.upgrade(0, 'speed')); while (game.upgrade(0, 'power'));
  assert.deepEqual([battle.slots[0].speed, battle.slots[0].power], [MAX_LEVEL, MAX_LEVEL])
  assert.ok(speedCost(battle.slots[0]) > speedCost({ kind: 'arrow', speed: 0 }))
  // 올린 단계 값도 되돌려받는다. 다만 산 값보다는 적다.
  const before = battle.gold, price = sellPrice(battle.slots[0])
  assert.ok(price > WEAPONS.arrow.cost && price < battle.slots[0].spent)
  assert.equal(game.sell(0), true); assert.equal(battle.gold, before + price); assert.equal(battle.slots[0], null); assert.equal(game.sell(0), false)
  for (let i = 0; i < LAMP_MAX; i++) { const held = battle.gold, need = lampCost(battle.lamp); assert.equal(game.brighten(), true); assert.equal(battle.gold, held - need) }
  assert.equal(game.brighten(), false)
})

test('the lamp slows and burns what it lights, and reveals ghosts', () => {
  const walk = (aimed) => {
    const game = battleAt(), { battle } = game
    game.begin(); battle.plan = [{ at: 0, kind: 'golem', side: 1 }]
    game.step(1 / 60)
    for (let t = 0; t < 16; t += 1 / 60) { const m = near(battle); if (aimed) game.aim(m.x, game.bodyY(m)); else game.aim(-300, -500); game.step(1 / 60) }
    return near(battle)
  }
  const bright = walk(true), dark = walk(false)
  assert.ok(bright.x > dark.x + 20); assert.ok(bright.hp < bright.maxHp); assert.equal(dark.hp, dark.maxHp)

  const shootGhost = (aimed) => {
    const game = battleAt(), { battle } = game
    battle.gold = 999; game.buy(3, 'arrow'); game.begin(); battle.plan = [{ at: 0, kind: 'ghost', side: 1 }]
    battle.lamp = 0
    let time = 0
    for (; time < 40 && (battle.monsters.length || !battle.next); time += 1 / 60) { const m = near(battle); if (m && aimed) game.aim(m.x, game.bodyY(m)); else game.aim(-300, -500); game.step(1 / 60); if (battle.hp < MAX_HP || battle.kills) break }
    return { kills: battle.kills, time }
  }
  const seen = shootGhost(true), unseen = shootGhost(false)
  assert.equal(seen.kills, 1); assert.ok(unseen.time > seen.time * 2)
})

test('weapons do what they promise: splash, chill and chain', () => {
  const crowd = (kind) => {
    const game = battleAt(), { battle } = game
    battle.gold = 999; game.buy(3, kind); game.begin(); game.aim(-300, -500)
    battle.plan = [0, 0.4, 0.8].map((at) => ({ at, kind: 'golem', side: 1 }))
    run(game, 25, () => battle.monsters.filter((m) => m.hp < m.maxHp).length > 1)
    return battle.monsters
  }
  assert.ok(crowd('cannon').filter((m) => m.hp < m.maxHp).length > 1)
  assert.ok(crowd('magic').filter((m) => m.hp < m.maxHp).length > 1)
  assert.ok(crowd('ice').some((m) => m.chill > 0))
})

test('a wave clears with a bonus, heals a little and waits for the next title card', () => {
  const game = battleAt(), { battle } = game
  battle.gold = 1e5
  for (const [i, kind] of ['arrow', 'arrow', 'magic', 'arrow', 'arrow', 'magic'].entries()) { game.buy(i, kind); while (game.upgrade(i, 'power')); }
  battle.hp = 10; game.begin()
  const seen = run(game, 80, (all) => all.some((one) => one.type === 'cleared'))
  const cleared = seen.find((one) => one.type === 'cleared')
  assert.equal(cleared.wave, 1); assert.ok(cleared.bonus > 0); assert.equal(battle.hp, 11)
  assert.equal(battle.wave, 2); assert.equal(battle.phase, 'card')
  assert.equal(seen.filter((one) => one.type === 'fell').length, planWave(1).length)
  assert.ok(run(game, 12, (all) => all.some((one) => one.type === 'wave')).some((one) => one.type === 'wave'))
})

test('an unguarded tower falls once and then nothing moves', () => {
  const game = battleAt(), { battle } = game
  const seen = run(game, 400, (all) => all.some((one) => one.type === 'over'))
  assert.equal(seen.filter((one) => one.type === 'over').length, 1); assert.equal(battle.hp, 0)
  assert.deepEqual(run(game, 1), []); assert.equal(game.buy(0, 'arrow'), false)
})

test('the flash needs a full charge and stuns everyone', () => {
  const game = battleAt(), { battle } = game
  game.begin(); run(game, 4)
  assert.equal(game.flash(), false)
  battle.charge = 100
  assert.equal(game.flash(), true); assert.equal(battle.charge, 0); assert.ok(battle.stun > 2)
})

test('later reels start further on with money to spend', () => {
  for (const [reel, info] of REELS.entries()) { const { battle } = battleAt({ reel }); assert.equal(battle.wave, info.wave); assert.equal(battle.gold, info.gold) }
  assert.equal(SLOTS.length, 6)
})

test('saves keep the old record, open the reels it reached and survive nonsense', () => {
  assert.deepEqual([1, 5, 6, 10, 11, 16, 40].map((best) => parseNoir({}, best).reel), [0, 0, 1, 1, 2, 3, 3])
  assert.deepEqual(parseNoir({}, 12), { best: 12, reel: 2, ended: false, speed: 1 })
  assert.deepEqual(parseNoir({ best: 11, reel: 1, ended: true, speed: 2 }, 3), { best: 11, reel: 2, ended: true, speed: 2 })
  for (const raw of [null, { best: 'x', reel: 99, speed: 9 }, { best: -4, reel: NaN }]) assert.ok([0, 3].includes(parseNoir(raw).reel))
  assert.equal(parseNoir({ best: Infinity }).best, 0)
})
