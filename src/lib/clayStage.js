/** 규칙과 촬영장을 잇는 무대. 계산은 촘촘히, 그림은 초당 열두 장만 찍는다. */
import { prefersCalm, seeded } from './arcadeStage.js'
import { bakeClayText, CLAY_FONT } from './clayImage.js'
import { createDefense, CELL, COLS, PATH, ROWS, sellPrice, TOWERS, upgradeCost } from './clayRules.js'
import { createClayScene, tintOf } from './clayScene.js'

export const SHOTS_PER_SECOND = 12
/** 화면 크기마다 단추가 차지하는 자리. TowerDefense.css의 배치와 맞춘다. */
export function safeArea(width, height, wide, menu = false) {
  if (wide && menu) return { left: width * 0.46, right: width * 0.06, top: 6, bottom: 6 }
  if (wide) { const side = height < 480 ? Math.max(150, width * 0.2) : 232; return { left: side, right: side, top: 6, bottom: 6 } }
  return { left: 2, right: 2, top: 62, bottom: height < 640 ? 146 : 160 }
}

/** 시작 화면: 젤리몽이 줄지어 길을 걷는 예고편. 길을 다 가면 처음으로 돌아온다. */
const PARADE = ['basic', 'swarm', 'swarm', 'swarm', 'fast', 'tank', 'splitter', 'mini', 'mini', 'dart', 'basic', 'brute', 'boss', 'boss']
function parade(now) {
  const length = PATH.slice(1).reduce((sum, to, i) => sum + Math.hypot(to.x - PATH[i].x, to.y - PATH[i].y), 0)
  const enemies = PARADE.map((type, i) => {
    let left = (now * 34 + 1150 - i * 78 + length) % length, seg = 0, span = 0, a, b
    for (; ; seg++) { [a, b] = [PATH[seg], PATH[seg + 1]]; span = Math.hypot(b.x - a.x, b.y - a.y); if (left <= span) break; left -= span }
    const dx = (b.x - a.x) / span, dy = (b.y - a.y) / span
    return { id: i + 1, type, boss: type === 'boss' ? i - PARADE.indexOf('boss') : -1, x: a.x + dx * left, y: a.y + dy * left, dx, dy, hp: 1, maxHp: 1, slowMul: 1, confusedUntil: 0, hitAt: -Infinity, born: -9999 }
  })
  return { time: 0, enemies, towers: [], shots: [], meteors: [] }
}

export function createClayStage() {
  const game = createDefense(), { state } = game, calm = prefersCalm(), random = seeded(88)
  let scene = null, view = null, now = 0, take = -1, dirty = true, speed = 1, hud = '', flash = 0
  let fx = [], floaters = [], words = new Map()
  const ui = { selected: null, inspectId: null, aiming: false, cursor: null }
  try { scene = createClayScene({ calm }) } catch { /* WebGL이 없으면 화면에서 안내한다. */ }

  // GPU 없이 CPU로 그리는 기기에서는 장수를 줄여 게임 시계를 지킨다.
  const rate = scene?.software ? SHOTS_PER_SECOND / 2 : SHOTS_PER_SECOND
  const word = (text, tint) => {
    const id = text + tint
    if (!words.has(id)) words.set(id, bakeClayText(text, { size: 40, colors: [tint] }))
    return words.get(id)
  }
  const add = (item) => { if (fx.length < 420) fx.push({ at: now, ...item }) }
  const say = (x, y, text, tint, big = 1) => { if (floaters.length < 14) floaters.push({ x, y, text, tint, big, at: now }) }
  function scatter(x, y, tint, count, power, size) {
    for (let i = 0; i < count; i++) {
      const a = random() * 6.283, speedOut = power * (0.35 + random() * 0.65) * CELL
      add({ kind: 'bit', life: 0.75 + random() * 0.5, x, y, h: 0.35, vx: Math.cos(a) * speedOut, vy: Math.sin(a) * speedOut, vh: 1.6 + random() * power, size: size * (0.6 + random() * 0.7), turn: a, tint })
    }
  }

  function react(event) {
    if (event.type === 'kill') {
      const { enemy } = event, tint = tintOf(enemy), boss = enemy.type === 'boss', k = enemy.r / 13
      add({ kind: 'squash', life: 0.17, enemy, x: enemy.x, y: enemy.y })
      add({ kind: 'splat', at: now + 0.15, life: boss ? 2.4 : 0.9, x: enemy.x, y: enemy.y, size: (boss ? 1.15 : 0.42) * Math.min(k, 1.5), tint, turn: enemy.id })
      scatter(enemy.x, enemy.y, tint, boss ? 26 : 4 + Math.round(k * 3), boss ? 3.2 : 1.7, boss ? 0.13 : 0.075)
      if (event.combo >= 3) say(enemy.x, enemy.y, `x${event.combo}`, '#ffd23f', 0.62)
      if (boss) say(enemy.x, enemy.y, `+${event.gain}`, '#f2b632', 1.1)
    } else if (event.type === 'leak') { scatter(event.enemy.x, event.enemy.y, '#d92f45', 6, 1.6, 0.08); say(event.enemy.x, Math.min(event.enemy.y, ROWS * CELL - 20), `-${event.enemy.dmg}`, '#ef4b3a', 1) } else if (event.type === 'hit') {
      if (event.key === 'cannon') { scatter(event.x, event.y, '#4a3a3a', 5, 1.5, 0.07); add({ kind: 'splat', life: 0.45, x: event.x, y: event.y, size: 0.46, tint: '#5a4438', turn: now }) } else if (event.key === 'frost') { scatter(event.x, event.y, '#dff4f7', 4, 1.3, 0.055); add({ kind: 'splat', life: 0.6, x: event.x, y: event.y, size: 0.55, tint: '#cfeef5', turn: now, thick: 0.4 }) } else scatter(event.x, event.y, '#f7e7b4', 2, 1.1, 0.04)
    } else if (event.type === 'chain') add({ kind: 'chain', life: 0.17, x: event.tower.x, y: event.tower.y, level: event.tower.level, points: event.points })
    else if (event.type === 'impact') { add({ kind: 'crater', life: 2.2, x: event.x, y: event.y }); scatter(event.x, event.y, '#e2762f', 22, 3, 0.13); scatter(event.x, event.y, '#7a3a22', 14, 2.4, 0.11) }
  }

  const tower = () => state.towers.find((item) => item.id === ui.inspectId) ?? null
  function snapshot() {
    const picked = tower()
    return {
      type: 'hud', phase: state.phase, gold: state.gold, lives: state.lives, score: state.score, wave: Math.min(state.waveIdx + 1, 20), streak: state.streak, built: state.towers.length,
      timer: state.phase === 'intermission' ? Math.ceil(state.timer / 1000) : 0, selected: ui.selected, aiming: ui.aiming, speed,
      ready: Object.fromEntries(Object.entries(state.ready).map(([key, ms]) => [key, Math.ceil(ms / 1000)])),
      tower: picked && { id: picked.id, key: picked.key, level: picked.level, up: upgradeCost(picked), sell: sellPrice(picked) },
    }
  }

  function layout({ width, height, dpr }) {
    // 배치는 CSS(min-aspect-ratio)와 같은 기준으로 고른다. 놀이판 크기로 따로 재면 정사각형에 가까운 창에서 어긋난다.
    const wide = window.matchMedia('(min-aspect-ratio: 1/1)').matches
    view = { width, height, dpr, wide }; words = new Map(); dirty = true
    scene?.frame({ width, height, dpr, wide, safe: safeArea(width, height, wide, state.phase === 'menu') })
  }

  const touch = () => { dirty = true }
  const cellAt = (point) => ({ col: Math.floor(point.x / CELL), row: Math.floor(point.y / CELL), x: point.x, y: point.y })
  /** 고른 탑을 놓거나, 운석을 떨어뜨리거나, 서 있는 탑을 살핀다. 결과 이름을 돌려준다. */
  function act(cell) {
    touch()
    if (ui.aiming) { ui.aiming = false; ui.cursor = null; return game.meteor(cell.x ?? (cell.col + 0.5) * CELL, cell.y ?? (cell.row + 0.5) * CELL) ? 'meteor' : 'deny' }
    const standing = game.towerAt(cell.col, cell.row)
    if (standing) { ui.inspectId = standing.id; ui.selected = null; ui.cursor = null; return 'pick' }
    if (!ui.selected) { ui.inspectId = null; return null }
    const built = game.build(ui.selected, cell.col, cell.row)
    if (!built) return 'deny'
    scatter(built.x, built.y, TOWERS[built.key].color, 6, 1.2, 0.06)
    if (state.gold < TOWERS[ui.selected].levels[0].cost) ui.selected = null
    if (!ui.cursor?.key) ui.cursor = null
    return 'build'
  }

  return {
    fonts: [[`40px ${CLAY_FONT}`, 'x+-0123456789']],
    element: scene?.element ?? null, game, ui, state, snapshot, touch, act,
    icons: () => scene?.portraits() ?? null,
    stats: () => ({ ...scene?.stats(), fx: fx.length, enemies: state.enemies.length }),
    layout,
    pick(px, py) { const point = scene?.pick(px, py); return point ? cellAt(point) : null },
    start() { game.start(); if (view) layout(view); speed = 1; fx = []; floaters = []; Object.assign(ui, { selected: null, inspectId: null, aiming: false, cursor: null }); touch() },
    select(key) { ui.selected = ui.selected === key ? null : key; ui.inspectId = null; ui.aiming = false; if (!ui.selected && !ui.cursor?.key) ui.cursor = null; touch() },
    hover(cell) { ui.cursor = cell; touch() },
    move(dc, dr) {
      const wide = view?.wide, [c, r] = wide ? [dr, dc] : [dc, dr], from = ui.cursor ?? { col: 4, row: 4 }
      ui.cursor = { col: (from.col + c + COLS) % COLS, row: (from.row + r + ROWS) % ROWS, key: true }; touch()
    },
    cancel() { Object.assign(ui, { selected: null, inspectId: null, aiming: false, cursor: null }); touch() },
    upgrade() { const picked = tower(); if (!picked || !game.upgrade(picked.id)) return false; scatter(picked.x, picked.y, '#f2b632', 8, 1.4, 0.055); touch(); return true },
    sell() { const picked = tower(); if (!picked) return false; scatter(picked.x, picked.y, TOWERS[picked.key].color, 12, 1.6, 0.09); game.sell(picked.id); ui.inspectId = null; touch(); return true },
    toggleSpeed() { speed = speed === 1 ? 2 : 1 },
    skill(name) {
      touch()
      if (state.phase !== 'wave' || state.ready[name] > 0) return false
      if (name === 'meteor') { ui.aiming = !ui.aiming; ui.selected = null; ui.inspectId = null; return true }
      if (name === 'thunder') {
        const events = game.thunder()
        for (const event of events) if (event.type === 'kill') { react(event); add({ kind: 'strike', life: 0.6, x: event.enemy.x, y: event.enemy.y }) }
        flash = calm ? 0 : 0.17
        return true
      }
      return game[name]()
    },

    step(dt) {
      const events = []
      for (let i = state.phase === 'wave' ? speed : 1; i > 0; i--) for (const event of game.step(dt)) { events.push(event); react(event) }
      if (state.phase !== 'wave') ui.aiming = false
      if (state.phase === 'won' || state.phase === 'lost') Object.assign(ui, { selected: null, inspectId: null, aiming: false, cursor: null })
      const next = snapshot(), id = JSON.stringify(next)
      if (id !== hud) { hud = id; events.push(next) }
      return events
    },
    animate(dt) {
      now += dt; flash = Math.max(0, flash - dt)
      for (const item of fx) {
        if (item.kind !== 'bit') continue
        item.vh -= 11 * dt; item.h += item.vh * dt
        if (item.h < 0.07) { item.h = 0.07; item.vx = item.vy = item.vh = 0 } // 점토는 튀지 않고 철퍽 붙는다
        item.x += item.vx * dt; item.y += item.vy * dt
      }
      fx = fx.filter((item) => now - item.at < item.life)
      floaters = floaters.filter((item) => now - item.at < 0.95)
      const next = Math.floor(now * rate)
      if (next !== take) { take = next; dirty = true }
    },
    draw(ctx) {
      if (!dirty || !scene || !view) return
      dirty = false
      scene.flicker(flash > 0)
      const { cursor, selected } = ui, cells = []
      if (selected) for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) if (game.canBuild(col, row)) cells.push({ x: (col + 0.5) * CELL, y: (row + 0.5) * CELL })
      scene.shoot({ state: state.phase === 'menu' ? parade(take / rate) : state, now: take / rate, boil: 1 + take % 4, fx, selected, cursor, aiming: ui.aiming, inspect: tower(), cells, canPlace: Boolean(selected && cursor && game.canBuild(cursor.col, cursor.row) && state.gold >= TOWERS[selected].levels[0].cost) })
      ctx.clearRect(0, 0, view.width, view.height)
      const unit = Math.min(1.5, Math.max(0.55, Math.abs(scene.project(CELL, 0).x - scene.project(0, 0).x + scene.project(0, CELL).x - scene.project(0, 0).x) / 60))
      for (const item of floaters) {
        const age = (now - item.at) / 0.95, image = word(item.text, item.tint), at = scene.project(item.x, item.y, 0.9), k = item.big * unit * (age < 0.12 ? 1.3 : 1) * (age > 0.8 ? (1 - age) * 5 : 1)
        ctx.drawImage(image, at.x - (image.width * k) / 2, at.y - 14 - age * 30 * unit - (image.height * k) / 2, image.width * k, image.height * k)
      }
    },
    dispose() { scene?.dispose(); scene = null },
  }
}
