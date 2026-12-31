/** 몬스터 디펜스의 규칙. 언덕 위 망루가 원점이고, 위쪽이 음수 y다. 그림과 소리는 모른다. */
import { localize } from './locale.js'
import { seeded } from './arcadeStage.js'

export const SPAWN_X = 470
/** 가장 좁은 화면에서도 보이는 곳까지만 무기가 닿는다. */
export const REACH_X = 318
export const DOOR_X = 84
export const MAX_HP = 20
export const START_GOLD = 150
export const FINALE = 20
export const LAMP = { x: 0, y: -335 }
/** 0~2는 왼쪽 아래→위, 3~5는 오른쪽 아래→위 */
export const SLOTS = [-1, 1].flatMap((side) => [[128, -84], [110, -170], [90, -256]].map(([x, y]) => ({ x: side * x, y, side })))

export const MONSTERS = {
  blob: { name: localize('꾸물이', 'Blobby'), hint: localize('꿀렁꿀렁 기어 와요. 겁먹을 것 없어요.', 'It just wobbles along. Nothing to fear.'), hp: 9, speed: 25, gold: 7, bite: 1, size: 40 },
  stilt: { name: localize('성큼이', 'Long Legs'), hint: localize('긴 다리로 성큼성큼, 꾸물이보다 빨라요.', 'Long strides make it quicker than Blobby.'), hp: 15, speed: 38, gold: 9, bite: 1, size: 92 },
  brolly: { name: localize('우산박쥐', 'Umbrella Bat'), hint: localize('하늘로 날아와요. 등불을 위로 올려요!', 'It comes from the sky. Tilt your lamp up!'), hp: 9, speed: 46, gold: 9, bite: 1, size: 46, fly: true },
  spider: { name: localize('바늘거미', 'Needle Spider'), hint: localize('떼로 몰려와요. 대포나 얼음이 좋아요.', 'They come in packs. Try cannon or ice.'), hp: 5, speed: 58, gold: 4, bite: 1, size: 26 },
  golem: { name: localize('돌주먹', 'Rock Fist'), hint: localize('느리지만 아주 단단해요. 빛을 오래 비춰요.', 'Slow but tough. Keep the light on it.'), hp: 62, speed: 16, gold: 22, bite: 2, size: 84 },
  ghost: { name: localize('보자기 유령', 'Sheet Ghost'), hint: localize('어둠 속에서는 잘 안 맞아요. 등불로 비춰요!', 'Hard to hit in the dark. Shine your lamp on it!'), hp: 24, speed: 30, gold: 14, bite: 1, size: 60, float: true },
  treant: { name: localize('나무 거인', 'Tree Giant'), hint: localize('숲이 통째로 걸어와요!', 'The forest itself is walking!'), hp: 300, speed: 13, gold: 110, bite: 6, size: 190, boss: true },
  dragon: { name: localize('그림자 용', 'Shadow Dragon'), hint: localize('구불구불 밤하늘을 헤엄쳐 와요!', 'It swims through the night sky!'), hp: 340, speed: 17, gold: 130, bite: 6, size: 90, boss: true, fly: true },
  cat: { name: localize('달 먹는 고양이', 'Moon-Eating Cat'), hint: localize('등불을 달인 줄 알고 살금살금 다가와요!', 'It thinks your lamp is the moon!'), hp: 420, speed: 14, gold: 150, bite: 8, size: 170, boss: true },
}

export const WEAPONS = {
  arrow: { name: localize('화살탑', 'Archer'), hint: localize('빠르게 콕콕', 'Quick shots'), cost: 50, damage: 3.4, rate: 1.35, range: 300 },
  cannon: { name: localize('대포탑', 'Cannon'), hint: localize('여럿을 한꺼번에', 'Hits a crowd'), cost: 110, damage: 9, rate: 0.55, range: 290, splash: 62 },
  ice: { name: localize('얼음탑', 'Ice'), hint: localize('느려지게 꽁꽁', 'Slows them down'), cost: 90, damage: 2, rate: 0.8, range: 260, splash: 48, chill: 2.4 },
  magic: { name: localize('번개탑', 'Lightning'), hint: localize('셋을 꿰뚫어 찌릿', 'Zaps three at once'), cost: 200, damage: 8, rate: 0.75, range: 280, chain: 3 },
}
export const MAX_LEVEL = 5
export const LAMP_MAX = 5
const SHOT_SPEED = { arrow: 620, cannon: 330, ice: 400 }

export const speedCost = (slot) => Math.round(WEAPONS[slot.kind].cost * 0.7 * 1.6 ** slot.speed / 5) * 5
export const powerCost = (slot) => Math.round(WEAPONS[slot.kind].cost * 0.8 * 1.6 ** slot.power / 5) * 5
export const lampCost = (level) => Math.round(70 * 1.75 ** level / 5) * 5
export const sellPrice = (slot) => Math.round(slot.spent * 0.6 / 5) * 5
export const damageOf = (slot) => WEAPONS[slot.kind].damage * 1.42 ** slot.power
export const rateOf = (slot) => WEAPONS[slot.kind].rate * 1.24 ** slot.speed
export const lampHalf = (level) => 0.13 + level * 0.022
export const lampBurn = (level) => 3 * 1.6 ** level

export const reelOf = (wave) => Math.min(3, Math.floor((wave - 1) / 5) % 4)
export const bossOf = (wave) => (wave % 5 ? null : ['treant', 'dragon', 'cat', 'dragon', 'treant', 'cat'][(wave / 5 - 1) % 6])
export const NEW_AT = { 1: 'blob', 2: 'stilt', 3: 'brolly', 4: 'spider', 6: 'golem', 8: 'ghost' }
/** 막을 골라 시작할 때 주는 돈. 앞 막을 거쳐 온 사람과 비슷하게 맞췄다. */
export const REELS = [
  { wave: 1, gold: START_GOLD, name: localize('안개 들판', 'Misty Field') },
  { wave: 6, gold: 700, name: localize('비 오는 마을', 'Rainy Town') },
  { wave: 11, gold: 2400, name: localize('눈 덮인 숲', 'Snowy Wood') },
  { wave: 16, gold: 6400, name: localize('보름달 성', 'Moonlit Castle') },
]

const hardness = (wave) => 1.215 ** Math.min(wave - 1, 9) * 1.18 ** Math.max(0, wave - 10) * (wave > FINALE ? 1.04 ** (wave - FINALE) : 1)

/** 한 장면에 나올 괴물들의 등장 순서: [{ at, kind, side }] */
export function planWave(wave) {
  const random = seeded(wave * 977 + 13), plan = []
  const known = Object.entries(NEW_AT).filter(([at]) => Number(at) <= wave).map(([, kind]) => kind)
  const fresh = NEW_AT[wave], groups = Math.min(11, 3 + Math.floor(wave * 0.55))
  let at = 0.6
  for (let i = 0; i < groups; i++) {
    const kind = fresh && i % 2 === 0 ? fresh : known[Math.floor(random() * known.length)]
    const count = { blob: 3 + wave * 0.2, stilt: 2 + wave * 0.16, brolly: 2 + wave * 0.2, spider: 4 + wave * 0.3, golem: 0.7 + wave * 0.07, ghost: 1.6 + wave * 0.12 }[kind]
    // 첫 두 장면은 한쪽씩, 그 뒤로는 양쪽을 번갈아 흔든다.
    const side = wave < 3 ? (i % 2 ? -1 : 1) : random() < 0.5 ? -1 : 1
    const gap = { blob: 1.1, stilt: 1.2, brolly: 0.9, spider: 0.34, golem: 2.4, ghost: 1.3 }[kind]
    const total = Math.min(8, Math.round(count))
    for (let n = 0; n < total; n++) plan.push({ at: at + n * gap, kind, side: wave > 6 && n % 4 === 3 ? -side : side })
    at += Math.max(1.6, 4.2 - wave * 0.14) + total * gap * 0.4
  }
  const boss = bossOf(wave)
  if (boss) {
    plan.push({ at: at * 0.45, kind: boss, side: wave % 10 ? 1 : -1 })
    if (wave > FINALE) plan.push({ at: at * 0.8, kind: boss, side: wave % 10 ? -1 : 1 })
  }
  return plan.sort((a, b) => a.at - b.at)
}

export function parseNoir(raw, oldBest = 0) {
  const whole = (value) => (Number.isInteger(value) && value > 0 && value < 1000 ? value : 0)
  const best = Math.max(whole(raw?.best), whole(oldBest))
  // 옛 게임에서 온 기록이라도 그만큼 온 막은 열어 준다. 새 막은 돈을 넉넉히 받고 시작하므로 어려워 막히지 않는다.
  return { best, reel: Math.min(3, Math.max(whole(raw?.reel), Math.floor(Math.max(0, best - 1) / 5))), ended: raw?.ended === true, speed: [1, 2, 3].includes(raw?.speed) ? raw.speed : 1 }
}

/** 등불에서 본 점의 방향. 0이 똑바로 위, 오른쪽이 양수. */
export const angleTo = (x, y) => Math.atan2(x - LAMP.x, LAMP.y - y)
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a))

export function createBattle({ reel = 0, random = Math.random } = {}) {
  const start = REELS[reel]
  const battle = {
    wave: start.wave, phase: 'card', time: 0, wait: start.wave === 1 ? 24 : 9, hp: MAX_HP, gold: start.gold, charge: 0,
    lamp: 0, aim: 1.9, aimTo: 1.9, slots: SLOTS.map(() => null), monsters: [], shots: [], kills: 0, stun: 0,
    plan: planWave(start.wave), next: 0,
  }
  let serial = 0
  const events = []

  const bodyY = (m) => m.y - (MONSTERS[m.kind].boss && !MONSTERS[m.kind].fly ? 0.42 : 0.5) * MONSTERS[m.kind].size
  const lit = (m) => {
    const dx = m.x - LAMP.x, dy = bodyY(m) - LAMP.y, far = Math.hypot(dx, dy)
    return Math.abs(turn(Math.atan2(dx, -dy) - battle.aim)) < lampHalf(battle.lamp) + Math.atan2(MONSTERS[m.kind].size * 0.32, far)
  }

  function spawn(kind, side) {
    const info = MONSTERS[kind], hp = info.hp * hardness(battle.wave) * (info.boss ? 1 + battle.wave * 0.09 : 1)
    battle.monsters.push({ id: ++serial, kind, side, x: side * SPAWN_X, y: 0, lane: info.boss ? 0.4 : random(), sway: random() * 6.28, high: random(), hp, maxHp: hp, walked: random() * 40, chill: 0, lit: false, hurt: 0 })
    place(battle.monsters.at(-1))
    if (info.boss) events.push({ type: 'boss', kind })
  }

  function place(m) {
    const info = MONSTERS[m.kind], near = Math.min(1, Math.abs(m.x) / SPAWN_X)
    if (info.fly) {
      const top = m.kind === 'dragon' ? -285 : -230 - m.high * 130
      m.y = -168 + (top + 168) * near ** 0.6 + Math.sin(m.walked * 0.05 + m.sway) * (m.kind === 'dragon' ? 26 : 13)
    } else if (info.float) m.y = -14 - m.high * 26 + Math.sin(m.walked * 0.07 + m.sway) * 8
    else m.y = m.lane * 22
  }

  function hurt(m, amount, by) {
    if (m.hp <= 0) return
    const ghostly = m.kind === 'ghost' && !m.lit ? 0.3 : 1
    m.hp -= amount * ghostly * (m.lit && by !== 'lamp' ? 1.75 : 1)
    if (by !== 'lamp') m.hurt = 0.14
    if (m.hp > 0) return
    const info = MONSTERS[m.kind]
    battle.kills++; battle.gold += info.gold
    // 섬광으로 쓰러뜨린 것은 다시 섬광을 채우지 않는다.
    if (by !== 'flash') battle.charge = Math.min(100, battle.charge + (info.boss ? 30 : info.hp > 40 ? 8 : 3))
    events.push({ type: 'fell', kind: m.kind, x: m.x, y: m.y, lane: m.lane, side: m.side, gold: info.gold, by })
  }

  function aimAt(slot, at) {
    const range = WEAPONS[slot.kind].range
    let best = null, score = Infinity
    for (const m of battle.monsters) {
      if (m.hp <= 0 || Math.abs(m.x) > REACH_X) continue
      const far = Math.hypot(m.x - at.x, bodyY(m) - at.y)
      if (far > range + (MONSTERS[m.kind].boss ? 60 : 0)) continue
      const rank = Math.abs(m.x) - (m.lit ? 160 : 0) + (m.kind === 'ghost' && !m.lit ? 200 : 0) + (slot.kind === 'ice' && m.chill > 0.6 ? 150 : 0)
      if (rank < score) { score = rank; best = m }
    }
    return best
  }

  function fire(slot, index) {
    const at = SLOTS[index], target = aimAt(slot, at), info = WEAPONS[slot.kind]
    if (!target) { slot.cool = 0.1; return }
    slot.cool = 1 / rateOf(slot); slot.kick = 1
    slot.look = Math.atan2(bodyY(target) - at.y, target.x - at.x)
    const damage = damageOf(slot)
    if (slot.kind === 'magic') {
      const path = [{ x: at.x, y: at.y - 34 }], struck = []
      let from = target
      for (let n = 0; n < info.chain && from; n++) {
        struck.push(from); path.push({ x: from.x, y: bodyY(from) })
        const here = from
        from = battle.monsters.filter((m) => m.hp > 0 && !struck.includes(m)).map((m) => [Math.hypot(m.x - here.x, bodyY(m) - bodyY(here)), m]).filter(([far]) => far < 130).sort((a, b) => a[0] - b[0])[0]?.[1]
      }
      events.push({ type: 'zap', path, power: slot.power })
      struck.forEach((m, n) => hurt(m, damage * 0.8 ** n, 'magic'))
      return
    }
    const far = Math.hypot(target.x - at.x, bodyY(target) - at.y)
    battle.shots.push({ kind: slot.kind, x: at.x, y: at.y - 10, fromX: at.x, fromY: at.y - 10, toX: target.x, toY: bodyY(target), target: target.id, damage, power: slot.power, t: 0, span: Math.max(0.12, far / SHOT_SPEED[slot.kind]) })
    events.push({ type: 'shot', kind: slot.kind, x: at.x, y: at.y })
  }

  function flyShots(dt) {
    for (const shot of battle.shots) {
      const target = battle.monsters.find((m) => m.id === shot.target && m.hp > 0)
      if (target) { shot.toX = target.x; shot.toY = bodyY(target) }
      shot.t += dt / shot.span
      const t = Math.min(1, shot.t), px = shot.x, py = shot.y
      shot.x = shot.fromX + (shot.toX - shot.fromX) * t
      shot.y = shot.fromY + (shot.toY - shot.fromY) * t - (shot.kind === 'cannon' ? 62 : shot.kind === 'ice' ? 26 : 8) * 4 * t * (1 - t)
      shot.look = Math.atan2(shot.y - py, shot.x - px)
      if (shot.t < 1) continue
      const info = WEAPONS[shot.kind]
      if (info.splash) {
        for (const m of battle.monsters) {
          if (m.hp <= 0) continue
          const far = Math.hypot(m.x - shot.x, bodyY(m) - shot.y) - MONSTERS[m.kind].size * 0.3
          if (far > info.splash) continue
          if (info.chill) m.chill = Math.max(m.chill, info.chill * (MONSTERS[m.kind].boss ? 0.5 : 1))
          hurt(m, shot.damage * (far > info.splash * 0.5 ? 0.6 : 1), shot.kind)
        }
      } else if (target) hurt(target, shot.damage, shot.kind)
      events.push({ type: 'hit', kind: shot.kind, x: shot.x, y: shot.y, power: shot.power })
    }
    battle.shots = battle.shots.filter((shot) => shot.t < 1)
  }

  function march(dt) {
    for (const m of battle.monsters) {
      const info = MONSTERS[m.kind], was = m.lit
      m.lit = Math.abs(m.x) < REACH_X && lit(m)
      if (m.lit && !was) events.push({ type: 'lit', kind: m.kind })
      m.hurt = Math.max(0, m.hurt - dt); m.chill = Math.max(0, m.chill - dt)
      if (m.lit) hurt(m, lampBurn(battle.lamp) * dt, 'lamp')
      if (m.hp <= 0) continue
      const pace = info.speed * (battle.stun > 0 ? 0.08 : 1) * (m.lit ? (info.boss ? 0.72 : 0.5) : 1) * (m.chill > 0 ? (info.boss ? 0.75 : 0.5) : 1)
      m.x -= m.side * pace * dt; m.walked += pace * dt
      place(m)
      if (m.x * m.side > DOOR_X - (info.fly ? 34 : 0)) continue
      m.hp = 0; m.bit = true
      battle.hp = Math.max(0, battle.hp - info.bite)
      events.push({ type: 'bite', x: m.x, y: m.y, side: m.side, bite: info.bite })
    }
    battle.monsters = battle.monsters.filter((m) => m.hp > 0)
  }

  return {
    battle,
    bodyY,
    step(dt) {
      if (battle.phase === 'over') return []
      battle.time += dt
      battle.aim += turn(battle.aimTo - battle.aim) * Math.min(1, dt * 9)
      battle.stun = Math.max(0, battle.stun - dt)
      for (const slot of battle.slots) if (slot) slot.kick = Math.max(0, slot.kick - dt * 5)
      if (battle.phase === 'card') {
        battle.wait -= dt
        if (battle.wait <= 0) this.begin()
      } else {
        battle.clock += dt
        while (battle.next < battle.plan.length && battle.plan[battle.next].at <= battle.clock) { const one = battle.plan[battle.next++]; spawn(one.kind, one.side) }
        march(dt)
        battle.slots.forEach((slot, index) => { if (slot) { slot.cool -= dt; if (slot.cool <= 0) fire(slot, index) } })
      }
      flyShots(dt)
      battle.monsters = battle.monsters.filter((m) => m.hp > 0)
      if (battle.hp <= 0) { battle.phase = 'over'; events.push({ type: 'over', wave: battle.wave, kills: battle.kills }) }
      else if (battle.phase === 'wave' && battle.next >= battle.plan.length && !battle.monsters.length) {
        const cleared = battle.wave, bonus = 20 + cleared * 6
        battle.gold += bonus
        battle.hp = Math.min(MAX_HP, battle.hp + (cleared % 5 ? 1 : 5))
        battle.wave++; battle.plan = planWave(battle.wave); battle.next = 0
        battle.phase = 'card'; battle.wait = cleared % 5 ? 7 : 10
        events.push({ type: 'cleared', wave: cleared, bonus, finale: cleared === FINALE })
      }
      return events.splice(0)
    },
    begin() {
      if (battle.phase !== 'card') return
      battle.phase = 'wave'; battle.clock = 0
      events.push({ type: 'wave', wave: battle.wave })
    },
    aim(x, y) { if (Math.hypot(x - LAMP.x, y - LAMP.y) > 12) battle.aimTo = angleTo(x, y) },
    sweep(by) { battle.aimTo = turn(battle.aimTo + by) },
    buy(index, kind) {
      const info = WEAPONS[kind]
      if (battle.phase === 'over' || battle.slots[index] !== null || !info || battle.gold < info.cost) return false
      battle.gold -= info.cost
      battle.slots[index] = { kind, speed: 0, power: 0, spent: info.cost, cool: 0.2, kick: 0, look: SLOTS[index].side > 0 ? 0.35 : Math.PI - 0.35 }
      // 첫 무기를 놓으면 곧 막이 오른다.
      if (battle.wave === 1 && battle.phase === 'card') battle.wait = Math.min(battle.wait, 5)
      return true
    },
    upgrade(index, track) {
      const slot = battle.slots[index]
      if (battle.phase === 'over' || !slot || !['speed', 'power'].includes(track) || slot[track] >= MAX_LEVEL) return false
      const cost = track === 'speed' ? speedCost(slot) : powerCost(slot)
      if (battle.gold < cost) return false
      battle.gold -= cost; slot.spent += cost; slot[track]++
      return true
    },
    sell(index) {
      const slot = battle.slots[index]
      if (battle.phase === 'over' || !slot) return false
      battle.gold += sellPrice(slot); battle.slots[index] = null
      return true
    },
    brighten() {
      const cost = lampCost(battle.lamp)
      if (battle.phase === 'over' || battle.lamp >= LAMP_MAX || battle.gold < cost) return false
      battle.gold -= cost; battle.lamp++
      return true
    },
    flash() {
      if (battle.phase !== 'wave' || battle.charge < 100) return false
      battle.charge = 0; battle.stun = 2.6
      for (const m of battle.monsters) { m.lit = true; hurt(m, (MONSTERS[m.kind].boss ? 60 : 22) * hardness(battle.wave), 'flash') }
      events.push({ type: 'flash' })
      return true
    },
  }
}
