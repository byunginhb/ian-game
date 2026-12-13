import assert from 'node:assert/strict'
import test from 'node:test'
import { ARENAS, CHARGE_LIMIT, actInBattle, advanceBattle, battleMedals, startBattle } from '../src/lib/hideAndBoom.js'

const start = (arena = ARENAS[0], mode = 'child') => startBattle(arena, mode, 0)

test('a bomb spends ammunition and damages the villain when the projectile lands', () => {
  const initial = start()
  const fired = actInBattle(initial, { type: 'throw', now: 0 })
  assert.equal(fired.ammo, 2)
  assert.equal(fired.boss, initial.boss)
  assert.equal(initial.ammo, 3)
  assert.equal(advanceBattle(fired, 509).boss, initial.boss)
  const landed = advanceBattle(fired, 510)
  assert.equal(landed.boss, initial.boss - 5)
  assert.equal(landed.charge, 1)
  assert.equal(actInBattle(landed, { type: 'throw', now: 610 }).stats.shots, 1)
  assert.equal(advanceBattle(landed, 1480).ammo, 3)
})

test('cover absorbs the entire breaking attack, rebuilds on its timer, and gives no protection while gone', () => {
  let battle = start()
  battle = { ...battle, covers: battle.covers.map((slot, lane) => lane === 1 ? { ...slot, hp: 1 } : slot) }
  const warning = advanceBattle(battle, 1950)
  assert.deepEqual(warning.attack.hits, [0, 1, 0])
  const broken = advanceBattle(warning, warning.attack.impactAt)
  assert.equal(broken.player, battle.player)
  assert.equal(broken.covers[1].hp, 0)
  assert.equal(broken.stats.blocks, 1)
  assert.equal(broken.charge, 1)
  assert.equal(broken.effects.some((effect) => effect.kind === 'break'), true)
  assert.equal(actInBattle(broken, { type: 'throw', now: broken.now }).stats.shots, 0)
  const second = advanceBattle(broken, broken.attackAt)
  const hurt = advanceBattle(second, second.attack.impactAt)
  assert.equal(hurt.player, battle.player - 1)
  assert.equal(hurt.covers[1].hp, 0)
  const restored = advanceBattle(hurt, broken.covers[1].rebuildAt)
  assert.equal(restored.covers[1].hp, broken.covers[1].max)
  assert.equal(restored.stats.rebuilt, 1)
})

test('an attack stays locked after a move, and a completed transfer wins a timestamp tie', () => {
  const battle = advanceBattle(start(), 1950)
  const { impactAt } = battle.attack
  const moving = actInBattle(battle, { type: 'move', lane: 0, now: impactAt - battle.arena.travel })
  assert.equal(moving.lane, 1)
  assert.equal(actInBattle(moving, { type: 'throw', now: moving.now + 30 }).stats.shots, 0)
  const safe = advanceBattle(moving, impactAt)
  assert.equal(safe.lane, 0)
  assert.equal(safe.covers[1].hp, 2)
  assert.equal(safe.covers[0].hp, 3)
  assert.equal(safe.stats.dodges, 1)
  const late = actInBattle(battle, { type: 'move', lane: 0, now: impactAt - 20 })
  assert.equal(advanceBattle(late, impactAt).player, battle.player - 1)
})

test('power shots consume charged energy, and a blast in the recovery window does bonus damage', () => {
  const battle = advanceBattle(start(), 1950)
  const blocked = advanceBattle(battle, battle.attack.impactAt)
  const ready = { ...blocked, charge: CHARGE_LIMIT, ammo: 0 }
  const powered = actInBattle(ready, { type: 'power', now: ready.now })
  assert.equal(powered.ammo, 0)
  assert.equal(powered.charge, 0)
  assert.equal(powered.projectiles[0].power, true)
  const hit = advanceBattle(powered, powered.projectiles[0].at)
  assert.equal(hit.boss, battle.boss - 17)
  assert.equal(hit.stats.powerHits, 1)
})

test('if the last cover is destroyed, an emergency rebuild puts one back within 1.8 seconds', () => {
  const battle = advanceBattle(start(), 1950)
  const setup = { ...battle, covers: battle.covers.map((slot, lane) => ({ ...slot, hp: lane === 1 ? 1 : 0, rebuildAt: lane === 1 ? null : 20000 })) }
  const destroyed = advanceBattle(setup, battle.attack.impactAt)
  assert.equal(destroyed.covers.every((slot) => slot.hp === 0), true)
  const earliest = Math.min(...destroyed.covers.map((slot) => slot.rebuildAt))
  assert.equal(earliest, destroyed.now + 1800)
  assert.equal(advanceBattle(destroyed, earliest).covers.some((slot) => slot.hp > 0), true)
})

test('every arena is winnable in both difficulties by rotating cover and using charged shots', () => {
  for (const arena of ARENAS) {
    for (const mode of ['child', 'adult']) {
      let battle = start(arena, mode)
      for (let now = 0; now <= 45000 && battle.phase === 'fight'; now += 100) {
        battle = advanceBattle(battle, now)
        if (battle.travel || battle.phase !== 'fight') continue
        const threat = battle.attack?.hits ?? [0, 0, 0]
        const sheltered = battle.covers[battle.lane].hp > 0
        const safe = battle.covers.findIndex((slot, lane) => slot.hp && !threat[lane])
        const fallback = battle.covers.findIndex((slot) => slot.hp > 0)
        const destination = safe === -1 && !sheltered ? fallback : safe
        if ((!sheltered || threat[battle.lane] > 0) && destination !== -1 && destination !== battle.lane) {
          battle = actInBattle(battle, { type: 'move', lane: destination, now })
        } else {
          battle = actInBattle(battle, { type: battle.charge === CHARGE_LIMIT ? 'power' : 'throw', now })
        }
      }
      assert.equal(battle.phase, 'won', `${arena.id} / ${mode}`)
      assert.ok(battle.stats.powerHits > 0)
      assert.ok(battle.stats.dodges + battle.stats.blocks > 0)
      assert.equal(battleMedals(battle), 3, `${arena.id} / ${mode}`)
    }
  }
})

test('adult mode is tighter and arena patterns vary their footprint and attack warning', () => {
  const novice = advanceBattle(start(ARENAS[1]), 1950)
  const expert = advanceBattle(start(ARENAS[1], 'adult'), 1950)
  assert.ok(expert.attack.impactAt < novice.attack.impactAt)
  assert.ok(expert.maxBoss > novice.maxBoss)
  assert.ok(expert.maxPlayer < novice.maxPlayer)
  const once = advanceBattle(novice, novice.attack.impactAt)
  assert.deepEqual(advanceBattle(once, once.attackAt).attack.hits, [1, 1, 1])
})

test('a final exposed hit ends the fight and starting over restores both sides and all cover', () => {
  const battle = advanceBattle(start(), 1950)
  const exposed = { ...battle, player: 1, covers: battle.covers.map((slot, lane) =>
    lane === 1 ? { ...slot, hp: 0, rebuildAt: battle.attack.impactAt + 1000 } : slot) }
  const defeated = advanceBattle(exposed, battle.attack.impactAt)
  assert.equal(defeated.phase, 'lost')
  assert.equal(defeated.player, 0)
  assert.equal(battleMedals(defeated), 0)
  assert.equal(actInBattle(defeated, { type: 'throw', now: defeated.now + 1000 }), defeated)
  const retry = startBattle(defeated.arena, defeated.mode, defeated.now + 1000)
  assert.equal(retry.player, 6)
  assert.equal(retry.boss, retry.maxBoss)
  assert.ok(retry.covers.every((slot) => slot.hp === slot.max))
})
