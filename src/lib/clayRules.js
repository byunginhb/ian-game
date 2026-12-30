/** 으악! 오지마의 규칙. 화면과 무관한 순수 JS이고, 시간은 모두 게임 안의 ms(state.time)로 잰다. */
import { localize } from './locale.js'

export const COLS = 10, ROWS = 12, CELL = 42
export const FIELD_W = COLS * CELL, FIELD_H = ROWS * CELL
export const START_GOLD = 75, START_LIVES = 10
export const PREP_TIME = 3000, INTER_TIME = 3000, COMBO_WINDOW = 1200
export const METEOR = { cd: 34000, dmg: 85, radius: 62, fall: 240 }
export const FREEZE = { cd: 50000, dur: 1600 }
export const CONFUSE = { cd: 46000, dur: 3000 }
export const THUNDER = { cd: 42000, kills: 3 }
export const BOSS_NAMES = [localize('여왕', 'Queen'), localize('마왕', 'Dark Lord'), localize('대장여왕', 'High Queen'), localize('대마왕', 'Overlord')]

const WAY = [[-1, 0], [8, 0], [8, 2], [1, 2], [1, 4], [8, 4], [8, 6], [1, 6], [1, 8], [8, 8], [8, 10], [1, 10], [1, 12]]
export const PATH = WAY.map(([c, r]) => ({ x: c * CELL + CELL / 2, y: r * CELL + CELL / 2 }))
/** 각 꺾이는 점까지 걸어온 거리. 누가 가장 앞섰는지 잴 때 쓴다. */
const WALKED = PATH.reduce((sums, point, i) => [...sums, i ? sums[i - 1] + Math.hypot(point.x - PATH[i - 1].x, point.y - PATH[i - 1].y) : 0], [])

export const PATH_CELLS = new Set()
for (let i = 0; i < WAY.length - 1; i++) {
  let [c, r] = WAY[i]
  const [toC, toR] = WAY[i + 1], dc = Math.sign(toC - c), dr = Math.sign(toR - r)
  while (c !== toC || r !== toR) { if (c >= 0 && r < ROWS) PATH_CELLS.add(`${c},${r}`); c += dc; r += dr }
  if (toC >= 0 && toR < ROWS) PATH_CELLS.add(`${toC},${toR}`)
}

export const TOWERS = {
  arrow: {
    name: localize('화살탑', 'Arrow'), about: localize('빠르고 값싼 기본 탑', 'Quick and cheap'), color: '#6fa23a', kind: 'single',
    levels: [{ cost: 50, dmg: 10, range: 120, cd: 1000, pspeed: 320 }, { cost: 40, dmg: 16, range: 140, cd: 800, pspeed: 340 }, { cost: 70, dmg: 24, range: 160, cd: 667, pspeed: 360 }],
  },
  frost: {
    name: localize('서리탑', 'Frost'), about: localize('여럿을 느리게', 'Slows a group'), color: '#8fd0e0', kind: 'frost',
    levels: [
      { cost: 70, dmg: 4, range: 110, cd: 1000, pspeed: 260, splash: 40, slow: 0.35, slowDur: 2000 },
      { cost: 60, dmg: 6, range: 110, cd: 1000, pspeed: 260, splash: 55, slow: 0.45, slowDur: 2500 },
      { cost: 100, dmg: 9, range: 110, cd: 1000, pspeed: 260, splash: 70, slow: 0.55, slowDur: 3000 },
    ],
  },
  cannon: {
    name: localize('대포탑', 'Cannon'), about: localize('뭉친 적을 한꺼번에', 'Blasts a crowd'), color: '#e2762f', kind: 'splash',
    levels: [{ cost: 90, dmg: 18, range: 100, cd: 1430, pspeed: 220, splash: 50 }, { cost: 80, dmg: 28, range: 110, cd: 1250, pspeed: 240, splash: 60 }, { cost: 130, dmg: 42, range: 120, cd: 1110, pspeed: 260, splash: 75 }],
  },
  bolt: {
    name: localize('번개탑', 'Volt'), about: localize('옆으로 튀는 번개', 'Jumps between foes'), color: '#8a5cc4', kind: 'chain',
    levels: [
      { cost: 180, dmg: 30, range: 150, cd: 1110, chain: 2, chainRange: 80, falloff: 0.7 },
      { cost: 150, dmg: 45, range: 170, cd: 1000, chain: 3, chainRange: 80, falloff: 0.7 },
      { cost: 220, dmg: 65, range: 190, cd: 909, chain: 4, chainRange: 80, falloff: 0.7 },
    ],
  },
  sniper: {
    name: localize('저격탑', 'Sniper'), about: localize('멀리서 세게 한 발', 'One hard long shot'), color: '#c9404a', kind: 'single',
    levels: [{ cost: 150, dmg: 60, range: 200, cd: 1600, pspeed: 520 }, { cost: 120, dmg: 95, range: 230, cd: 1500, pspeed: 560 }, { cost: 200, dmg: 150, range: 260, cd: 1400, pspeed: 600 }],
  },
}
export const TOWER_ORDER = Object.keys(TOWERS)
export const MAX_LEVEL = 2

export const ENEMIES = {
  basic: { name: localize('콩알이', 'Bean'), hp: 38, speed: 55, gold: 4, dmg: 1, r: 13 },
  fast: { name: localize('쌩쌩이', 'Dash'), hp: 20, speed: 122, gold: 5, dmg: 1, r: 11 },
  tank: { name: localize('둥글탱', 'Tank'), hp: 180, speed: 34, gold: 9, dmg: 3, r: 17 },
  swarm: { name: localize('옹기종', 'Swarm'), hp: 16, speed: 72, gold: 2, dmg: 1, r: 10 },
  boss: { name: localize('왕방울', 'Boss'), hp: 980, speed: 30, gold: 55, dmg: 6, r: 24 },
  dart: { name: localize('번개돌이', 'Zap'), hp: 24, speed: 150, gold: 6, dmg: 1, r: 10 },
  brute: { name: localize('우락부락', 'Brute'), hp: 340, speed: 28, gold: 16, dmg: 4, r: 20 },
  splitter: { name: localize('퐁퐁이', 'Bouncer'), hp: 70, speed: 60, gold: 8, dmg: 2, r: 14 },
  mini: { name: localize('퐁알', 'Pip'), hp: 16, speed: 88, gold: 1, dmg: 1, r: 8 },
}

export const WAVES = [
  { bonus: 25, gap: 1100, groups: [['basic', 6]] },
  { bonus: 28, gap: 1000, groups: [['basic', 8], ['fast', 3]] },
  { bonus: 30, gap: 850, groups: [['basic', 6], ['swarm', 12]] },
  { bonus: 33, gap: 880, groups: [['basic', 8], ['fast', 5], ['tank', 2]] },
  { bonus: 50, gap: 780, groups: [['boss', 1], ['basic', 10], ['fast', 4]] },
  { bonus: 38, gap: 780, groups: [['tank', 4], ['fast', 8]] },
  { bonus: 42, gap: 560, groups: [['swarm', 20], ['basic', 8]] },
  { bonus: 45, gap: 700, groups: [['tank', 5], ['dart', 6]] },
  { bonus: 48, gap: 680, groups: [['basic', 14], ['tank', 4], ['fast', 8]] },
  { bonus: 75, gap: 620, groups: [['boss', 1], ['tank', 5], ['swarm', 16]] },
  { bonus: 52, gap: 560, groups: [['dart', 10], ['fast', 12]] },
  { bonus: 55, gap: 430, groups: [['swarm', 34], ['tank', 6]] },
  { bonus: 58, gap: 600, groups: [['splitter', 6], ['tank', 8], ['fast', 12]] },
  { bonus: 62, gap: 520, groups: [['brute', 3], ['swarm', 24], ['dart', 8]] },
  { bonus: 80, gap: 560, groups: [['boss', 1], ['brute', 2], ['tank', 6], ['fast', 10]] },
  { bonus: 60, gap: 500, groups: [['splitter', 10], ['dart', 12], ['tank', 6]] },
  { bonus: 64, gap: 440, groups: [['brute', 4], ['swarm', 30], ['fast', 14]] },
  { bonus: 68, gap: 460, groups: [['dart', 16], ['splitter', 10], ['tank', 8]] },
  { bonus: 72, gap: 420, groups: [['brute', 6], ['tank', 10], ['swarm', 28], ['dart', 12]] },
  { bonus: 120, gap: 480, groups: [['boss', 2], ['brute', 4], ['splitter', 8], ['dart', 14], ['tank', 8]] },
]

export const enemyHp = (type, wave, bossSeen) => Math.round(ENEMIES[type].hp * (type === 'boss' ? 1 + 0.78 * (bossSeen - 1) : 1 + 0.23 * (wave - 1)))
export const enemySpeed = (type, wave) => ENEMIES[type].speed * Math.min(1.5, 1 + 0.028 * (wave - 1))
export const statsOf = (key, level) => TOWERS[key].levels[level]
export const upgradeCost = (tower) => (tower.level < MAX_LEVEL ? TOWERS[tower.key].levels[tower.level + 1].cost : null)
export const sellPrice = (tower) => Math.floor(TOWERS[tower.key].levels.slice(0, tower.level + 1).reduce((sum, level) => sum + level.cost, 0) * 7 / 10)
export const progressOf = (enemy) => {
  const to = PATH[Math.min(enemy.seg + 1, PATH.length - 1)]
  return WALKED[Math.min(enemy.seg + 1, PATH.length - 1)] - Math.hypot(to.x - enemy.x, to.y - enemy.y)
}
const near = (ax, ay, bx, by, range) => (ax - bx) ** 2 + (ay - by) ** 2 <= range * range

export function createDefense() {
  const state = {
    phase: 'menu', time: 0, gold: START_GOLD, lives: START_LIVES, score: 0, waveIdx: 0, bossSeen: 0, streak: 0, combo: 0,
    towers: [], enemies: [], shots: [], queue: [], timer: 0, meteors: [], ready: { meteor: 0, freeze: 0, confuse: 0, thunder: 0 },
  }
  let ids = 0, spawnIn = 0, livesAtWave = START_LIVES, lastKill = -Infinity, events = []

  const towerAt = (col, row) => state.towers.find((tower) => tower.col === col && tower.row === row)
  const canBuild = (col, row) => col >= 0 && row >= 0 && col < COLS && row < ROWS && !PATH_CELLS.has(`${col},${row}`) && !towerAt(col, row)
  const live = () => state.phase === 'wave' || state.phase === 'intermission'

  function spawn(type, x, y, seg) {
    const { r, gold, dmg } = ENEMIES[type], hp = enemyHp(type, state.waveIdx + 1, state.bossSeen)
    const enemy = {
      id: ++ids, type, r, gold, dmg, x, y, seg, hp, maxHp: hp, base: enemySpeed(type, state.waveIdx + 1),
      slowMul: 1, slowUntil: 0, confusedUntil: 0, hitAt: -Infinity, born: state.time, dx: 1, dy: 0,
      boss: type === 'boss' ? Math.min(state.bossSeen, BOSS_NAMES.length) - 1 : -1,
    }
    state.enemies.push(enemy)
    return enemy
  }

  function kill(enemy) {
    enemy.dead = true
    state.combo = state.time - lastKill < COMBO_WINDOW ? state.combo + 1 : 1
    lastKill = state.time
    state.score += Math.round(10 * (1 + Math.min(state.combo, 10) * 0.1))
    let gain = enemy.gold
    if (enemy.type === 'boss') { gain += 30; state.score += 200 }
    state.gold += gain
    events.push({ type: 'kill', enemy, gain, combo: state.combo })
    if (enemy.type === 'splitter') { spawn('mini', enemy.x - 12, enemy.y, enemy.seg); spawn('mini', enemy.x + 12, enemy.y, enemy.seg) }
  }

  function hurt(enemy, damage) {
    if (enemy.dead) return
    enemy.hp -= damage; enemy.hitAt = state.time
    if (enemy.hp <= 0) kill(enemy)
  }

  function walk(enemy, dt) {
    if (enemy.slowUntil && state.time > enemy.slowUntil) { enemy.slowMul = 1; enemy.slowUntil = 0 }
    let move = enemy.base * enemy.slowMul * dt
    const back = state.time < enemy.confusedUntil
    while (move > 0 && (back ? enemy.seg >= 0 : enemy.seg < PATH.length - 1)) {
      const to = PATH[back ? enemy.seg : enemy.seg + 1], dx = to.x - enemy.x, dy = to.y - enemy.y, d = Math.hypot(dx, dy)
      if (d <= move) { enemy.x = to.x; enemy.y = to.y; enemy.seg += back ? -1 : 1; move -= d } else {
        enemy.dx = dx / d; enemy.dy = dy / d
        enemy.x += enemy.dx * move; enemy.y += enemy.dy * move; move = 0
      }
    }
    if (enemy.seg < 0) enemy.seg = 0
    if (!back && enemy.seg >= PATH.length - 1) { enemy.dead = true; state.lives -= enemy.dmg; events.push({ type: 'leak', enemy }) }
  }

  function chain(tower, target, stats) {
    const used = new Set(), points = []
    let from = target, damage = stats.dmg
    for (let i = 0; i <= stats.chain && from; i++) {
      used.add(from); points.push({ x: from.x, y: from.y })
      hurt(from, damage)
      let next = null, best = stats.chainRange ** 2
      for (const enemy of state.enemies) {
        const d = (from.x - enemy.x) ** 2 + (from.y - enemy.y) ** 2
        if (!enemy.dead && !used.has(enemy) && d < best) { best = d; next = enemy }
      }
      from = next; damage *= stats.falloff
    }
    events.push({ type: 'chain', tower, points })
  }

  function fire(tower) {
    const stats = statsOf(tower.key, tower.level)
    if (state.time - tower.last < stats.cd) return
    let target = null, best = -Infinity
    for (const enemy of state.enemies) {
      if (enemy.dead || !near(tower.x, tower.y, enemy.x, enemy.y, stats.range)) continue
      const progress = progressOf(enemy)
      if (progress > best) { best = progress; target = enemy }
    }
    if (!target) return
    tower.last = state.time; tower.aim = Math.atan2(target.y - tower.y, target.x - tower.x)
    const { kind } = TOWERS[tower.key]
    events.push({ type: 'shoot', tower })
    if (kind === 'chain') chain(tower, target, stats)
    else state.shots.push({ id: ++ids, key: tower.key, kind, x: tower.x, y: tower.y, fromX: tower.x, fromY: tower.y, target, stats })
  }

  function fly(shot, dt) {
    const { target, stats } = shot
    if (target.dead) { shot.dead = true; return }
    const dx = target.x - shot.x, dy = target.y - shot.y, d = Math.hypot(dx, dy) || 1, step = stats.pspeed * dt
    if (d > step + target.r) { shot.x += (dx / d) * step; shot.y += (dy / d) * step; return }
    shot.dead = true
    events.push({ type: 'hit', key: shot.key, x: target.x, y: target.y })
    if (shot.kind === 'single') { hurt(target, stats.dmg); return }
    const { x, y } = target
    for (const enemy of state.enemies) { // 터지며 갈라져 나온 퐁알도 같은 폭발에 맞는다.
      if (enemy.dead || !near(x, y, enemy.x, enemy.y, stats.splash)) continue
      if (shot.kind === 'frost') { enemy.slowMul = Math.min(enemy.slowMul, 1 - stats.slow); enemy.slowUntil = state.time + stats.slowDur }
      hurt(enemy, stats.dmg)
    }
  }

  function finishWave() {
    state.streak = state.lives >= livesAtWave ? state.streak + 1 : 0
    state.gold += WAVES[state.waveIdx].bonus + Math.min(state.streak, 5) * 10
    state.score += 100
    state.waveIdx += 1
    if (state.waveIdx < WAVES.length) { state.phase = 'intermission'; state.timer = INTER_TIME; events.push({ type: 'cleared' }); return }
    state.score += state.lives * 50 + state.gold + (state.lives >= START_LIVES ? 500 : 0)
    state.phase = 'won'; state.meteors = []; events.push({ type: 'won' })
  }

  function startWave() {
    state.queue = WAVES[state.waveIdx].groups.flatMap(([type, n]) => Array(n).fill(type))
    spawnIn = 0; livesAtWave = state.lives; state.combo = 0
    state.phase = 'wave'; events.push({ type: 'wave', wave: state.waveIdx + 1 })
  }

  /** dt초만큼 진행하고 그동안 생긴 사건을 돌려준다. */
  function step(dt) {
    events = []
    if (!live()) return events
    const ms = dt * 1000
    state.time += ms
    for (const key of Object.keys(state.ready)) state.ready[key] = Math.max(0, state.ready[key] - ms)
    // 웨이브가 끝나는 순간 날아가던 운석도 제때 떨어진다.
    for (const meteor of state.meteors) {
      if (state.time < meteor.at) continue
      meteor.dead = true; events.push({ type: 'impact', x: meteor.x, y: meteor.y })
      for (const enemy of state.enemies) if (!enemy.dead && near(meteor.x, meteor.y, enemy.x, enemy.y, METEOR.radius)) hurt(enemy, METEOR.dmg)
    }
    state.meteors = state.meteors.filter((meteor) => !meteor.dead)
    if (state.phase === 'intermission') { state.timer -= ms; if (state.timer <= 0) startWave(); return events }

    if (state.queue.length) {
      spawnIn -= ms
      if (spawnIn <= 0) {
        const type = state.queue.shift()
        if (type === 'boss') state.bossSeen += 1
        const enemy = spawn(type, PATH[0].x, PATH[0].y, 0)
        if (type === 'boss') events.push({ type: 'boss', enemy, name: BOSS_NAMES[enemy.boss] })
        spawnIn = WAVES[state.waveIdx].gap
      }
    }
    for (const enemy of state.enemies) if (!enemy.dead) walk(enemy, dt)
    for (const tower of state.towers) fire(tower)
    for (const shot of state.shots) fly(shot, dt)
    state.enemies = state.enemies.filter((enemy) => !enemy.dead)
    state.shots = state.shots.filter((shot) => !shot.dead)
    if (state.lives <= 0) { state.lives = 0; state.phase = 'lost'; events.push({ type: 'lost' }) } else if (!state.queue.length && !state.enemies.length) finishWave()
    return events
  }

  const spend = (cost) => { if (cost === null || state.gold < cost) return false; state.gold -= cost; return true }
  /** 웨이브 중이고 준비가 끝났을 때만 스킬을 쓴다. */
  const cast = (name, cooldown) => { if (state.phase !== 'wave' || state.ready[name] > 0) return false; state.ready[name] = cooldown; return true }

  return {
    state, step, towerAt, canBuild,
    start() {
      Object.assign(state, {
        phase: 'intermission', time: 0, gold: START_GOLD, lives: START_LIVES, score: 0, waveIdx: 0, bossSeen: 0, streak: 0, combo: 0,
        towers: [], enemies: [], shots: [], queue: [], timer: PREP_TIME, meteors: [], ready: { meteor: 0, freeze: 0, confuse: 0, thunder: 0 },
      })
      lastKill = -Infinity
    },
    build(key, col, row) {
      if (!live() || !TOWERS[key] || !canBuild(col, row) || !spend(TOWERS[key].levels[0].cost)) return null
      const tower = { id: ++ids, key, level: 0, col, row, x: (col + 0.5) * CELL, y: (row + 0.5) * CELL, last: -Infinity, aim: Math.PI / 2, born: state.time }
      state.towers.push(tower)
      return tower
    },
    upgrade(id) {
      const tower = state.towers.find((item) => item.id === id)
      if (!live() || !tower || !spend(upgradeCost(tower))) return false
      tower.level += 1; tower.born = state.time
      return true
    },
    sell(id) {
      const tower = state.towers.find((item) => item.id === id)
      if (!live() || !tower) return false
      state.gold += sellPrice(tower); state.towers = state.towers.filter((item) => item !== tower)
      return true
    },
    meteor(x, y) { if (!cast('meteor', METEOR.cd)) return false; state.meteors.push({ x, y, from: state.time, at: state.time + METEOR.fall }); return true },
    freeze() { if (!cast('freeze', FREEZE.cd)) return false; for (const enemy of state.enemies) { enemy.slowMul = 0; enemy.slowUntil = state.time + FREEZE.dur } return true },
    confuse() { if (!cast('confuse', CONFUSE.cd)) return false; for (const enemy of state.enemies) enemy.confusedUntil = state.time + CONFUSE.dur; return true },
    /** 가장 앞선 셋을 없앤다. 보스에게는 듣지 않는다. 맞은 자리를 돌려준다. */
    thunder() {
      if (!cast('thunder', THUNDER.cd)) return null
      events = []
      const struck = state.enemies.filter((enemy) => enemy.type !== 'boss').sort((a, b) => progressOf(b) - progressOf(a)).slice(0, THUNDER.kills)
      struck.forEach(kill)
      state.enemies = state.enemies.filter((enemy) => !enemy.dead)
      return events
    },
  }
}

export const parseSave = (raw) => ({ best: Number.isInteger(raw.best) && raw.best > 0 ? raw.best : 0 })
