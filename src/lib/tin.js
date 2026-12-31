/** 양철 장난감 포격전의 규칙. 화면과 무관한 순수 계산이며 1/120초씩 나아간다. */
import { seeded } from './arcadeStage.js'

export const FLOOR = 460, GRAVITY = 520, TOP_SPEED = 700, WIND_PUSH = 20, FUEL = 90
export const TANK = { half: 30, tall: 52, pivot: 34, barrel: 38, edge: 72, heart: 22 }
export const ANGLES = [5, 88]
export const FIELDS = ['sunset', 'forest', 'frost']
const WIND_UP = 46 // 태엽이 1초에 감기는 양(%)

export const WEAPONS = {
  ball: { damage: 46, radius: 38, amount: Infinity },
  marbles: { damage: 17, radius: 24, amount: 3 },
  banana: { damage: 48, radius: 66, amount: 2 },
  rocket: { damage: 46, radius: 42, amount: 2 },
  jack: { damage: 72, radius: 92, amount: 1 },
}
export const WEAPON_IDS = Object.keys(WEAPONS)

const clamp = (value, low, high) => Math.max(low, Math.min(high, value))
/** 바람의 세기 한계: 아이가 처음 만나는 상대일수록 약하다. */
const WIND_LIMIT = { duck: 2, beetle: 4, rhino: 5, friend: 3 }

export function makeGround(width, field, random) {
  const a = random() * 6.28, b = random() * 6.28, c = random() * 6.28, tilt = (random() - 0.5) * 50
  const ground = Float32Array.from({ length: width + 1 }, (_, x) => {
    const n = x / width, hill = Math.exp(-(((n - 0.5) / 0.17) ** 2))
    const shape = field === 'sunset' ? 338 + hill * 34 - Math.exp(-(((n - 0.5 - Math.sin(a) * 0.12) / 0.07) ** 2)) * 74
      : field === 'forest' ? 344 + Math.sin(n * 15 + a) * 17 + Math.sin(n * 6 + b) * 26
        : 366 - hill * (72 + 24 * Math.sin(a))
    return clamp(shape + Math.sin(n * 24 + c) * 7 + (n - 0.5) * tilt, 236, 404)
  })
  const flat = TANK.edge + 38, left = ground[TANK.edge], right = ground[width - TANK.edge]
  for (let x = 0; x <= flat + 40; x++) {
    const mix = clamp((x - flat) / 40, 0, 1), ease = mix * mix * (3 - 2 * mix)
    ground[x] = left + (ground[x] - left) * ease
    ground[width - x] = right + (ground[width - x] - right) * ease
  }
  return ground
}

export const heightAt = (ground, x) => {
  const at = clamp(x, 0, ground.length - 1), i = Math.floor(at)
  return i >= ground.length - 1 ? ground[i] : ground[i] + (ground[i + 1] - ground[i]) * (at - i)
}

export function carve(ground, cx, cy, radius) {
  const next = Float32Array.from(ground)
  for (let x = Math.max(0, Math.ceil(cx - radius)); x <= Math.min(ground.length - 1, cx + radius); x++) {
    const depth = cy + Math.sqrt(radius * radius - (x - cx) ** 2)
    if (depth > next[x]) next[x] = Math.min(FLOOR - 14, depth)
  }
  return next
}

/** 포탄 하나를 한 걸음 옮긴다. target은 태엽 로켓이 쫓아갈 탱크다. */
export function fly(shell, dt, wind, target) {
  shell.vx += wind * WIND_PUSH * dt; shell.vy += GRAVITY * dt
  if (shell.weapon === 'rocket' && shell.vy > 0) {
    const dx = target.x - shell.x, dy = target.y - TANK.heart - shell.y, far = Math.hypot(dx, dy) || 1
    shell.vx += dx / far * 640 * dt; shell.vy += dy / far * 640 * dt
  }
  shell.x += shell.vx * dt; shell.y += shell.vy * dt
}

export function muzzle(tank, angle = tank.angle) {
  const rad = angle * Math.PI / 180
  return { x: tank.x + tank.dir * Math.cos(rad) * TANK.barrel, y: tank.y - TANK.pivot - Math.sin(rad) * TANK.barrel, ux: tank.dir * Math.cos(rad), uy: -Math.sin(rad) }
}

const touches = (tank, x, y) => Math.abs(x - tank.x) < TANK.half && y > tank.y - TANK.tall && y < tank.y + 4

/** 쏘면 어디로 갈지 미리 그려 본다. 미리보기 점선과 상대 탱크의 계산이 함께 쓴다. */
export function trace(match, turn, { angle, power, weapon = 'ball' }, { seconds = 6, dt = 1 / 60 } = {}) {
  const tank = match.tanks[turn], target = match.tanks[1 - turn], from = muzzle(tank, angle), speed = TOP_SPEED * power / 100
  const shell = { x: from.x, y: from.y, vx: from.ux * speed, vy: from.uy * speed, weapon }, points = []
  for (let t = 0; t < seconds; t += dt) {
    points.push([shell.x, shell.y])
    fly(shell, dt, match.wind, target)
    if (touches(target, shell.x, shell.y)) return { points, x: shell.x, y: shell.y, hit: true }
    if (shell.x < -150 || shell.x > match.width + 150 || shell.y > FLOOR + 60) break
    if (shell.x >= 0 && shell.x <= match.width && shell.y >= heightAt(match.ground, shell.x)) break
  }
  return { points, x: shell.x, y: shell.y, hit: false }
}

export function blastDamage(weapon, tank, x, y) {
  const { damage, radius } = WEAPONS[weapon], far = Math.hypot(tank.x - x, tank.y - TANK.heart - y)
  return Math.round(damage * clamp(1.2 - far / (radius + 28), 0, 1))
}

export function createMatch({ width = 700, rival = 'friend', field = 'sunset', seed = Date.now(), first = 0 } = {}) {
  const random = seeded(seed), limit = WIND_LIMIT[rival]
  const ground = makeGround(width, field, random)
  const tank = (x, dir) => ({ x, y: heightAt(ground, x), fall: 0, dir, hp: 100, angle: 45, fuel: FUEL, weapon: 'ball', ammo: Object.fromEntries(WEAPON_IDS.map((id) => [id, WEAPONS[id].amount])), lastPower: null, trail: null, shots: 0, drive: 0 })
  const match = {
    width, field, rival, limit, random, ground, tanks: [tank(TANK.edge, 1), tank(width - TANK.edge, -1)],
    turn: first, wind: Math.round((random() * 2 - 1) * Math.min(limit, 2)), phase: 'aim', power: 0, shells: [], time: 0, rest: 0, winner: null, turns: 0, id: 0,
  }
  let queue = []
  const say = (type, detail) => { queue.push({ type, ...detail }) }
  const active = () => match.tanks[match.turn]

  match.aim = (angle) => { if (match.phase === 'aim' || match.phase === 'wind') active().angle = clamp(angle, ...ANGLES) }
  match.drive = (dir) => { active().drive = match.phase === 'aim' ? Math.sign(dir) : 0 }
  match.pick = (weapon) => {
    if (match.phase !== 'aim' || !WEAPONS[weapon] || active().ammo[weapon] <= 0) return false
    active().weapon = weapon
    return true
  }
  match.windUp = () => {
    // 무대로 내려오는 중에 눌러도 받아 준다. 막으면 첫 손길이 씹힌다.
    if (match.phase !== 'aim') return false
    active().drive = 0
    match.phase = 'wind'; match.power = 0
    return true
  }
  match.cancel = () => { if (match.phase === 'wind') { match.phase = 'aim'; match.power = 0 } }
  /** 태엽을 놓으면 감은 만큼 날아간다. 살짝 스친 것은 쏘지 않은 것으로 본다. */
  match.release = () => {
    if (match.phase !== 'wind') return false
    if (match.power < 8) { match.cancel(); return false }
    const tank = active(), from = muzzle(tank), speed = TOP_SPEED * match.power / 100
    match.shells = [{ id: ++match.id, x: from.x, y: from.y, vx: from.ux * speed, vy: from.uy * speed, weapon: tank.weapon, owner: match.turn, age: 0 }]
    tank.ammo[tank.weapon]--; tank.lastPower = match.power; tank.trail = [[from.x, from.y]]; tank.shots++
    match.phase = 'flight'
    say('fire', { turn: match.turn, weapon: tank.weapon, power: match.power, x: from.x, y: from.y, ux: from.ux, uy: from.uy })
    if (tank.ammo[tank.weapon] <= 0) tank.weapon = 'ball'
    return true
  }

  function explode(shell, x, y, direct = false) {
    const { radius } = WEAPONS[shell.weapon], other = match.tanks[1 - shell.owner]
    const damage = Math.min(other.hp, blastDamage(shell.weapon, other, x, y))
    // 탱크 지붕에 맞아도 발밑의 땅은 패인다.
    const pit = direct ? Math.max(y, heightAt(match.ground, x) - 10) : y
    say('blast', { x, y, pit, radius, weapon: shell.weapon, owner: shell.owner })
    match.ground = carve(match.ground, x, pit, radius * 0.8)
    if (!damage) return
    other.hp -= damage
    say('hit', { turn: 1 - shell.owner, damage, hp: other.hp, dx: clamp(x - other.x, -TANK.half, TANK.half), dy: clamp(y - other.y, -TANK.tall, -4) })
    if (other.hp <= 0 && match.winner === null) { match.winner = shell.owner; say('broken', { turn: 1 - shell.owner }) }
  }

  function moveShells(dt) {
    const flying = []
    for (const shell of match.shells) {
      const target = match.tanks[1 - shell.owner], main = shell.id === match.id
      fly(shell, dt, match.wind, target); shell.age += dt
      if (main && Math.floor(shell.age / 0.07) !== Math.floor((shell.age - dt) / 0.07)) match.tanks[shell.owner].trail.push([shell.x, shell.y])
      if (shell.weapon === 'marbles' && !shell.split && shell.vy > 70) {
        say('split', { x: shell.x, y: shell.y })
        for (let i = -2; i <= 2; i++) flying.push({ ...shell, id: -(shell.id * 10 + i + 2), split: true, vx: shell.vx * (1 + i * 0.13), vy: shell.vy - 60 + Math.abs(i) * 14 })
        continue
      }
      if (shell.x < -150 || shell.x > match.width + 150 || shell.y > FLOOR + 60) { say('lost', { x: shell.x }); continue }
      const inside = shell.x >= 0 && shell.x <= match.width, floor = heightAt(match.ground, shell.x)
      if (touches(target, shell.x, shell.y)) explode(shell, shell.x, shell.y, true)
      else if (inside && shell.y >= floor) explode(shell, shell.x, floor)
      else flying.push(shell)
    }
    match.shells = flying
    if (!flying.length) { match.phase = 'settle'; match.rest = 1 }
  }

  function nextTurn() {
    if (match.winner !== null) { match.phase = 'over'; say('over', { winner: match.winner, shots: match.tanks[match.winner].shots }); return }
    match.turn = 1 - match.turn; match.turns++; match.phase = 'aim'; match.power = 0
    active().fuel = FUEL
    // 한 바퀴 돌 때만 바람이 바뀌어 둘 다 같은 바람에서 쏜다.
    if (match.turn === first) {
      const old = match.wind
      match.wind = clamp(old + Math.round((random() * 2 - 1) * 2), -limit, limit)
      if (match.wind !== old) say('wind', { wind: match.wind })
    }
    say('turn', { turn: match.turn })
  }

  match.step = (dt) => {
    match.time += dt
    for (const tank of match.tanks) {
      const floor = heightAt(match.ground, tank.x)
      if (tank.y < floor - 0.5) {
        tank.fall += GRAVITY * dt; tank.y = Math.min(floor, tank.y + tank.fall * dt)
        if (tank.y === floor) { if (tank.fall > 60) say('thud', { x: tank.x, y: floor, speed: tank.fall }); tank.fall = 0 }
      } else { tank.y = floor; tank.fall = 0 }
    }
    if (match.phase === 'aim') {
      const tank = active()
      if (tank.drive && tank.fuel > 0) {
        const x = clamp(tank.x + tank.drive * 62 * dt, TANK.half + 4, match.width - TANK.half - 4)
        const other = match.tanks[1 - match.turn]
        if (Math.abs(x - other.x) > TANK.half * 2.4) { tank.fuel = Math.max(0, tank.fuel - Math.abs(x - tank.x)); tank.x = x }
        if (tank.fuel === 0) { tank.drive = 0; say('empty') }
      }
    } else if (match.phase === 'wind') {
      const old = match.power
      match.power = Math.min(100, old + WIND_UP * dt)
      if (Math.floor(match.power / 5) > Math.floor(old / 5)) say('click', { power: match.power })
    } else if (match.phase === 'flight') moveShells(dt)
    else if (match.phase === 'settle') { match.rest -= dt; if (match.rest <= 0 && match.tanks.every((tank) => !tank.fall)) nextTurn() }
    const out = queue
    queue = []
    return out
  }
  match.flush = () => { const out = queue; queue = []; return out }
  return match
}
