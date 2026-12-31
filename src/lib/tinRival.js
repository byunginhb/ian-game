/** 상대 장난감의 머리. 정답을 계산한 뒤 사람처럼 빗나가고, 쏠수록 조금씩 맞춰 온다. */
import { seeded } from './arcadeStage.js'
import { ANGLES, TANK, trace } from './tin.js'

export const RIVALS = ['duck', 'beetle', 'rhino']
// miss: 첫 발의 힘 오차, learn: 한 발마다 남는 오차 비율, floor: 끝까지 남는 오차, special: 특수 포탄을 쓰는 마음
export const SKILL = {
  duck: { miss: 0.46, learn: 0.94, floor: 0.21, special: 0.06, think: 1.1, roam: 0.2 },
  beetle: { miss: 0.29, learn: 0.81, floor: 0.09, special: 0.35, think: 0.9, roam: 0.35 },
  rhino: { miss: 0.26, learn: 0.74, floor: 0.068, special: 0.5, think: 0.8, roam: 0.6 },
}

/** 가장 잘 맞는 각도와 힘. prefer에 가까운 각도를 고른다. 몇 발 계산할 때마다 쉬어 화면이 멈추지 않는다. */
export function* solving(match, turn, weapon = 'ball', prefer = 50) {
  const target = match.tanks[1 - turn]
  let best = { cost: Infinity }, tried = 0
  const look = (angle, power, dt) => {
    const end = trace(match, turn, { angle, power, weapon: weapon === 'marbles' ? 'ball' : weapon }, { dt }), far = Math.hypot(end.x - target.x, end.y - target.y + TANK.heart)
    const cost = far * (end.hit ? 0.3 : 1) + Math.abs(angle - prefer) * 0.12
    if (cost < best.cost) best = { angle, power, cost }
    return ++tried % 4 === 0
  }
  for (let angle = 28; angle <= 80; angle += 6.5) for (let power = 30; power <= 100; power += 3.5) if (look(angle, power, 1 / 40)) yield
  const { angle, power } = best
  best = { cost: Infinity }
  for (let a = -4; a <= 4; a += 2) for (let p = -3; p <= 3; p += 0.75) if (look(Math.max(ANGLES[0], Math.min(ANGLES[1], angle + a)), Math.min(100, power + p), 1 / 120)) yield
  return best
}
export function solve(...input) {
  const work = solving(...input)
  for (;;) { const { done, value } = work.next(); if (done) return value }
}

export function createRival(kind, seed = 1) {
  const skill = SKILL[kind], random = seeded(seed), side = random() < 0.35 ? 1 : -1
  let miss = skill.miss * side, plan = null, thinking = null, wind = null, wait = 0, hurt = 100
  const noise = () => random() + random() - 1

  function* prepare(match) {
    const turn = match.turn, me = match.tanks[turn], foe = match.tanks[1 - turn]
    // 바람이 바뀌면 감이 조금 흐려진다.
    if (wind !== null && wind !== match.wind) miss += (random() < 0.5 ? -1 : 1) * Math.abs(match.wind - wind) * skill.floor * 0.4
    // 짧은 것보다 멀리 가는 것이 화면 밖으로 사라져 싱겁다. 넘치는 쪽은 더 좁게 묶는다.
    miss = Math.max(-skill.miss, Math.min(skill.miss * 0.6, miss))
    wind = match.wind
    const close = Math.abs(miss) < skill.floor * 1.8
    const loaded = ['jack', 'banana', 'rocket', 'marbles'].filter((id) => me.ammo[id] > 0)
    let weapon = 'ball'
    if (loaded.length && close && random() < skill.special) weapon = foe.hp <= 40 && kind !== 'duck' ? loaded.at(-1) : loaded[Math.floor(random() * loaded.length)]
    const answer = yield* solving(match, turn, weapon, 42 + random() * 18)
    const power = answer.power * (1 + miss + noise() * skill.floor)
    plan = { weapon, angle: Math.max(ANGLES[0], Math.min(ANGLES[1], answer.angle + noise() * skill.floor * 40)), power: Math.max(20, Math.min(100, power)), roam: me.hp < hurt && random() < skill.roam ? (random() < 0.5 ? -1 : 1) * (0.4 + random() * 0.7) : 0 }
    hurt = me.hp
    miss *= skill.learn
  }
  /** 자리를 옮겼으니 다시 겨눈다. 빗나갈 정도는 그대로 둔다. */
  function* again(match) {
    const answer = yield* solving(match, match.turn, plan.weapon, plan.angle)
    plan = { ...plan, roam: 0, angle: answer.angle, power: Math.max(20, Math.min(100, answer.power * (1 + miss + noise() * skill.floor))) }
  }

  return {
    get plan() { return plan },
    /** 차례가 온 동안 매 걸음 불린다. 사람처럼 고르고, 돌리고, 감고, 놓는다. */
    act(match, dt) {
      const me = match.tanks[match.turn]
      if (match.phase === 'aim') {
        if (!plan && !thinking) { thinking = prepare(match); wait = skill.think }
        wait -= dt
        if (thinking) { if (!thinking.next().done) return; thinking = null }
        if (wait > 0) return
        if (plan.roam) {
          const old = plan.roam
          match.drive(Math.sign(old)); plan.roam -= Math.sign(old) * dt
          if (Math.sign(plan.roam) === Math.sign(old) && me.fuel > 0) return
          match.drive(0); plan = { ...plan, roam: 0 }; thinking = again(match)
          return
        }
        match.pick(plan.weapon)
        const gap = plan.angle - me.angle, turnBy = 55 * dt
        match.aim(Math.abs(gap) <= turnBy ? plan.angle : me.angle + Math.sign(gap) * turnBy)
        if (Math.abs(gap) <= turnBy) match.windUp()
      } else if (match.phase === 'wind' && match.power >= plan.power - 0.3) { plan = null; match.release() }
    },
  }
}
