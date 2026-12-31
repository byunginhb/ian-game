/** 그림자 영화의 무대: 규칙을 돌리고, 카메라와 필름 효과를 입혀 그린다. */
import { canvasOf, prefersCalm, seeded } from './arcadeStage.js'
import { createFigures, FIGURES } from './noirFigures.js'
import { drawKeeper, drawWeapon } from './noirProps.js'
import { angleTo, createBattle, LAMP, lampHalf, MONSTERS, reelOf, SLOTS, SPAWN_X, WEAPONS } from './noirRules.js'
import { bakeBeam, bakeBursts, bakeGrain, bakeSet, bakeTower, SETS, WINDOWS } from './noirSet.js'

const INK = '#0a0a0c', LIGHT = '#f6f3ea', RED = '#d3141c', TAU = Math.PI * 2
const VIEW_W = 620, VIEW_H = 446
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value))

export function createNoirStage() {
  const calm = prefersCalm()
  let game = null, mode = 'demo', speed = 1, time = 0, beat = 0, view = null, set = null, setKey = '', figures = null, tower = null, beam = null, grain = null, bursts = null, puff = null
  let birds = [], smoke = [], marks = [], bolts = [], pops = [], white = 0, alarm = 0, shake = 0, picked = null, film = 0, frame = 0, rain = [], reelNow = 0, warm = []

  function demo() {
    mode = 'demo'; clear()
    game = createBattle({ reel: 0, random: seeded(3) })
    Object.assign(game.battle, { gold: 1e6, wait: 0.2 })
    for (const [i, kind, power] of [[0, 'arrow', 2], [1, 'magic', 2], [3, 'cannon', 2], [4, 'ice', 1], [5, 'arrow', 4]]) { game.buy(i, kind); while (game.battle.slots[i].power < power) game.upgrade(i, 'power') }
    game.battle.plan = Array.from({ length: 60 }, (_, i) => ({ at: 0.2 + i * 2.1, kind: ['blob', 'stilt', 'brolly', 'golem', 'ghost', 'spider', 'spider'][i % 7], side: i % 2 ? 1 : -1 }))
  }
  function clear() { birds = []; smoke = []; marks = []; bolts = []; pops = []; white = alarm = shake = 0; picked = null }
  demo()

  const addSmoke = (x, y, r, count, spread = 10) => { for (let i = 0; i < count && smoke.length < 70; i++) smoke.push({ x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread, r: r * (0.5 + Math.random() * 0.7), vx: (Math.random() - 0.5) * 26, vy: -12 - Math.random() * 22, life: 1, fade: 0.9 + Math.random() * 0.8 }) }
  /** 쓰러진 그림자는 새 떼가 되어 달아난다. */
  const release = (x, y, count, size) => { for (let i = 0; i < count && birds.length < 90; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.5, v = 90 + Math.random() * 130; birds.push({ x: x + (Math.random() - 0.5) * size * 0.6, y: y + (Math.random() - 0.5) * size * 0.6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 3.4 + Math.random() * 3.6, beat: Math.random() * 6, life: 1.5 + Math.random() * 0.8 }) } }

  function feel(event) {
    if (event.type === 'fell') {
      const info = MONSTERS[event.kind], y = event.y - info.size * 0.5
      marks.push({ x: event.x, y, r: info.boss ? 3.4 : 0.5 + info.size / 130, life: 1, kind: Math.floor(Math.random() * 3), turn: Math.random() * TAU })
      release(event.x, y, info.boss ? 46 : info.size > 55 ? 9 : 4, info.size); addSmoke(event.x, y, info.size * 0.35, info.boss ? 16 : 3, info.size * 0.6)
      if (pops.length < 12) pops.push({ x: event.x, y: y - info.size * 0.4, text: `+${event.gold}`, life: 1 })
      if (info.boss) { alarm = 1; shake = 0.5 }
    } else if (event.type === 'hit') {
      if (event.kind === 'cannon') { addSmoke(event.x, event.y, 22 + event.power * 3, 5, 26); marks.push({ x: event.x, y: event.y, r: 1 + event.power * 0.12, life: 1, kind: 'boom' }); shake = Math.max(shake, 0.12) }
      if (event.kind === 'ice') marks.push({ x: event.x, y: event.y, r: 1 + event.power * 0.1, life: 1, kind: 'snow' })
    } else if (event.type === 'zap') bolts.push({ path: event.path, life: 1, wide: 2.2 + event.power * 0.5, seed: Math.random() * 1000 })
    else if (event.type === 'shot' && event.kind === 'cannon') addSmoke(event.x, event.y - 14, 9, 2)
    else if (event.type === 'bite') { alarm = Math.max(alarm, 0.7); shake = 0.36; addSmoke(event.x, -20, 20, 5, 30) }
    else if (event.type === 'flash') white = 1
    else if (event.type === 'boss') shake = 0.3
  }

  function drift(dt) {
    for (const one of birds) { one.x += one.vx * dt; one.y += one.vy * dt; one.vy -= 26 * dt; one.vx += Math.sin(one.beat) * 60 * dt; one.beat += dt * 17; one.life -= dt }
    for (const one of smoke) { one.x += one.vx * dt; one.y += one.vy * dt; one.r += 14 * dt; one.life -= dt * one.fade }
    for (const one of marks) one.life -= dt * (typeof one.kind === 'number' ? 2.2 : 3.2)
    for (const one of bolts) one.life -= dt * 5.5
    for (const one of pops) { one.y -= 24 * dt; one.life -= dt * 1.2 }
    birds = birds.filter((one) => one.life > 0); smoke = smoke.filter((one) => one.life > 0); marks = marks.filter((one) => one.life > 0); bolts = bolts.filter((one) => one.life > 0); pops = pops.filter((one) => one.life > 0)
    white = Math.max(0, white - dt * 1.4); alarm = Math.max(0, alarm - dt * 1.9); shake = Math.max(0, shake - dt)
  }

  const loadSet = () => {
    const reel = reelOf(game.battle.wave), key = `${reel}-${view.width}-${view.height}-${view.scale}`
    if (key === setKey) return
    setKey = key; reelNow = reel; set = bakeSet(reel, view)
    const random = seeded(9)
    rain = Array.from({ length: set.weather === 'none' ? 0 : set.weather === 'leaves' ? 18 : 60 }, () => ({ x: random(), y: random(), v: 0.6 + random() * 0.8, s: random() }))
  }

  /** 다음 장면에 나올 괴물의 자세를 자막이 나오는 동안 한 장씩 미리 구워 둔다. */
  const prepare = () => {
    warm = [...new Set(game.battle.plan.map((one) => one.kind))].flatMap((kind) => (kind === 'dragon' ? ['dragonHead', 'dragonScale', 'dragonFoot'] : [kind])).flatMap((name) => { const [, , , , , count, stride] = FIGURES[name]; return Array.from({ length: count }, (_, i) => [name, (i + 0.5) / count * stride]) })
  }

  function drawShadow(ctx, one, x, y, flip, alpha) {
    // 달을 등지고 앞으로 길게 눕는다
    ctx.save(); ctx.globalAlpha = alpha; ctx.transform(flip, 0, Math.sign(SETS[reelNow].moon[0]) * 1.05, -0.44, x, y)
    ctx.drawImage(one.shade, one.left, one.top, one.width, one.height); ctx.restore()
  }
  const put = (ctx, one, x, y, flip) => { ctx.save(); ctx.transform(flip, 0, 0, 1, x, y); ctx.drawImage(one.canvas, one.left, one.top, one.width, one.height); ctx.restore() }

  function dragonBody(ctx, m, flip) {
    const at = (back) => m.y - Math.sin(m.walked * 0.05 + m.sway) * 26 + Math.sin((m.walked - back) * 0.05 + m.sway) * 26
    for (let i = 15; i > 0; i--) {
      const back = i * 16 + 8, name = i === 4 || i === 11 ? 'dragonFoot' : 'dragonScale', one = figures.get(name, m.walked * 3 + i * 10), size = i > 11 ? 1 - (i - 11) * 0.19 : 1 - (i < 3 ? 0.1 : 0)
      ctx.save(); ctx.transform(flip * size, 0, 0, size, m.x + m.side * back, at(back)); ctx.rotate(Math.cos((m.walked - back) * 0.05 + m.sway) * 0.7); ctx.drawImage(one.canvas, one.left, one.top, one.width, one.height); ctx.restore()
    }
  }

  function drawMonster(ctx, m) {
    const info = MONSTERS[m.kind], flip = -m.side, frozen = m.chill > 0, size = info.boss ? 1 : 0.9 + m.lane * 0.2
    const one = figures.get(m.kind === 'dragon' ? 'dragonHead' : m.kind, m.walked), jolt = m.hurt > 0 ? m.side * 2.4 : 0
    // 멀리서는 안개에 묻혀 흐리다
    ctx.globalAlpha = clamp((SPAWN_X + 4 - Math.abs(m.x)) / 90) * (0.62 + 0.38 * clamp((SPAWN_X - Math.abs(m.x)) / 180))
    if (m.kind === 'dragon') { dragonBody(ctx, m, flip); put(ctx, one, m.x, m.y, flip) }
    else { ctx.save(); ctx.transform(flip * size, 0, 0, size, m.x + jolt, m.y); if (m.kind === 'ghost' && !m.lit) ctx.globalAlpha *= 0.5; ctx.drawImage(one.canvas, one.left, one.top, one.width, one.height); ctx.restore() }
    ctx.globalAlpha = 1
    const top = m.y - info.size - (m.kind === 'dragon' ? -6 : info.boss ? 34 : 16)
    if (frozen) {
      ctx.strokeStyle = LIGHT; ctx.lineWidth = 1.5; ctx.beginPath()
      for (let i = 0; i < 4; i++) { const x = m.x + (i - 1.5) * info.size * 0.26, y = m.y - info.size * (0.25 + (i % 2) * 0.4), r = 4.5; for (const a of [0, 1.05, 2.1]) { ctx.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) } }
      ctx.stroke()
    }
    if (m.hp < m.maxHp) {
      const w = info.boss ? 90 : clamp(info.size * 0.55, 20, 40), x = m.x - w / 2
      ctx.fillStyle = INK; ctx.fillRect(x - 1, top - 1, w + 2, info.boss ? 7 : 4.6); ctx.fillStyle = LIGHT; ctx.fillRect(x, top, w * clamp(m.hp / m.maxHp), info.boss ? 5 : 2.6)
    }
    if (Math.abs(m.x) < 178 && !info.fly || Math.abs(m.x) < 130) {
      const y = top - 7 - Math.abs(Math.sin(time * 6)) * 4
      ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(m.x - 3.6, y - 17); ctx.lineTo(m.x + 3.6, y - 17); ctx.lineTo(m.x + 1.4, y - 5); ctx.lineTo(m.x - 1.4, y - 5); ctx.fill(); ctx.beginPath(); ctx.arc(m.x, y - 1, 2.3, 0, TAU); ctx.fill()
    }
  }

  function drawShot(ctx, shot) {
    ctx.save(); ctx.translate(shot.x, shot.y); ctx.rotate(shot.look ?? 0); const s = 1 + shot.power * 0.13; ctx.scale(s, s)
    ctx.fillStyle = ctx.strokeStyle = INK
    if (shot.kind === 'arrow') { ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(9, 0); ctx.moveTo(-15, 0); ctx.lineTo(-19, -4); ctx.moveTo(-15, 0); ctx.lineTo(-19, 4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(6, -4); ctx.lineTo(6, 4); ctx.fill() }
    else if (shot.kind === 'cannon') { ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, TAU); ctx.fill(); ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(-34, 0); ctx.lineTo(0, 6); ctx.fill() }
    else { ctx.fillStyle = LIGHT; ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill(); ctx.globalAlpha = 0.5; for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.arc(-i * 8, Math.sin(i * 3 + shot.t * 20) * 3, 4.4 - i * 0.8, 0, TAU); ctx.fill() } }
    ctx.restore()
  }

  function drawEffects(ctx) {
    for (const one of smoke) { ctx.globalAlpha = clamp(one.life) * 0.5; ctx.drawImage(puff, one.x - one.r, one.y - one.r, one.r * 2, one.r * 2) }
    for (const one of marks) {
      if (typeof one.kind === 'number') { const r = 60 * one.r * (1.15 - one.life * 0.45); ctx.save(); ctx.globalAlpha = clamp(one.life * 1.6); ctx.translate(one.x, one.y); ctx.rotate(one.turn); ctx.drawImage(bursts[one.kind], -r, -r, r * 2, r * 2); ctx.restore() }
      else { ctx.globalAlpha = one.life; ctx.strokeStyle = LIGHT; ctx.lineWidth = one.kind === 'boom' ? 7 * one.life : 2; ctx.beginPath(); const r = (one.kind === 'boom' ? 60 : 46) * one.r * (1.1 - one.life * 0.8); ctx.arc(one.x, one.y, r, 0, TAU); if (one.kind === 'snow') for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ctx.moveTo(one.x + Math.cos(a) * r * 0.4, one.y + Math.sin(a) * r * 0.4); ctx.lineTo(one.x + Math.cos(a) * r, one.y + Math.sin(a) * r) } ctx.stroke() }
    }
    for (const bolt of bolts) {
      const random = seeded(Math.floor(bolt.seed + bolt.life * 6)); ctx.globalAlpha = clamp(bolt.life * 1.4); ctx.lineJoin = 'miter'
      ctx.beginPath()
      bolt.path.forEach((to, i) => { if (!i) { ctx.moveTo(to.x, to.y); return } const from = bolt.path[i - 1], n = Math.max(3, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 24)); for (let k = 1; k <= n; k++) { const t = k / n, off = k < n ? 20 : 0; ctx.lineTo(from.x + (to.x - from.x) * t + (random() - 0.5) * off, from.y + (to.y - from.y) * t + (random() - 0.5) * off) } })
      ctx.strokeStyle = INK; ctx.lineWidth = bolt.wide + 4; ctx.stroke(); ctx.strokeStyle = LIGHT; ctx.lineWidth = bolt.wide; ctx.stroke()
    }
    ctx.globalAlpha = 1; ctx.strokeStyle = INK; ctx.lineWidth = 1.7; ctx.beginPath()
    for (const one of birds) { const up = Math.sin(one.beat) * one.r * 0.9, s = clamp(one.life * 2); ctx.moveTo(one.x - one.r * 1.5 * s, one.y - up); ctx.quadraticCurveTo(one.x - one.r * 0.5, one.y - one.r * 0.6, one.x, one.y); ctx.quadraticCurveTo(one.x + one.r * 0.5, one.y - one.r * 0.6, one.x + one.r * 1.5 * s, one.y - up) }
    ctx.stroke()
    ctx.font = '15px "Song Myung", serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.lineJoin = 'round'
    for (const one of pops) { ctx.globalAlpha = clamp(one.life * 2); ctx.strokeText(one.text, one.x, one.y); ctx.fillStyle = LIGHT; ctx.fillText(one.text, one.x, one.y) }
    ctx.globalAlpha = 1
  }

  function branch(ctx, x, y, angle, length, width, depth, seed) {
    const a = angle + (calm ? 0 : Math.sin(time * 0.9 + seed) * 0.035 * (4 - depth)), ex = x + Math.cos(a) * length, ey = y + Math.sin(a) * length
    ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a - 0.3) * length * 0.5, y + Math.sin(a - 0.3) * length * 0.5, ex, ey); ctx.stroke()
    if (depth) { branch(ctx, ex, ey, a + 0.42, length * 0.74, width * 0.6, depth - 1, seed + 1.3); branch(ctx, ex, ey, a - 0.36, length * 0.66, width * 0.55, depth - 1, seed + 2.1) }
  }

  function drawWeather(ctx, w, h) {
    if (!rain.length) return
    const t = calm ? 0 : time
    if (set.weather === 'rain') { ctx.strokeStyle = 'rgba(240,238,232,.3)'; ctx.lineWidth = 1; ctx.beginPath(); for (const one of rain) { const y = (one.y + t * one.v * 1.5) % 1 * (h + 40) - 20, x = ((one.x - t * 0.12 * one.v) % 1 + 1) % 1 * w; ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 20 * one.v) } ctx.stroke() }
    else if (set.weather === 'snow') { ctx.fillStyle = 'rgba(250,248,242,.85)'; ctx.beginPath(); for (const one of rain) { const y = (one.y + t * one.v * 0.09) % 1 * h, x = ((one.x + Math.sin(t * 0.6 + one.s * 9) * 0.02) % 1 + 1) % 1 * w, r = 0.8 + one.s * 1.9; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU) } ctx.fill() }
    else { ctx.fillStyle = INK; for (const one of rain) { const y = (one.y + t * one.v * 0.07) % 1 * h, x = ((one.x - t * 0.06 * one.v) % 1 + 1) % 1 * w; ctx.beginPath(); ctx.ellipse(x, y, 5, 2 * Math.abs(Math.sin(t * 2 + one.s * 9)) + 0.5, t * one.v + one.s * 6, 0, TAU); ctx.fill() } }
  }

  return {
    game: () => game,
    start(reel) { mode = 'play'; clear(); game = createBattle({ reel }); if (view) loadSet(); prepare() },
    demo,
    setSpeed(value) { speed = value },
    pick(index) { picked = index },
    aimAt(px, py) { game.aim((px - view.width / view.dpr / 2) / view.unit, (py - view.ground / view.dpr) / view.unit) },
    sweep(by) { game.sweep(by) },
    slotAt: (index) => ({ x: SLOTS[index].x * view.unit + view.width / view.dpr / 2, y: (SLOTS[index].y - 14) * view.unit + view.ground / view.dpr }),
    fonts: [['15px "Song Myung"', '+0123456789']],

    layout({ width, height, dpr }) {
      const unit = Math.min(width / VIEW_W, height / VIEW_H), spare = height / unit - VIEW_H, scale = unit * dpr
      const next = { width: Math.round(width * dpr), height: Math.round(height * dpr), dpr, unit, scale, half: width / unit / 2 + 6, ground: Math.round((height - (56 + clamp(spare, 0, 200) * 0.24) * unit) * dpr) }
      const same = view && view.width === next.width && view.height === next.height && view.scale === next.scale
      view = next
      if (!same) { figures = createFigures(Math.min(scale * 1.06, 2.4), canvasOf); tower = bakeTower(scale); beam ??= bakeBeam(1.5); grain ??= bakeGrain(); bursts = bakeBursts(Math.min(2, scale)); puff ??= bakePuff() }
      loadSet()
    },

    step(dt) {
      time += dt
      const events = game.step(dt * (mode === 'play' ? speed : 1))
      if (mode === 'demo') {
        const target = game.battle.monsters.filter((m) => Math.abs(m.x) < 310).sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0]
        if (target) game.aim(target.x, game.bodyY(target))
        game.battle.hp = 20
        if (game.battle.next >= game.battle.plan.length || events.some((one) => one.type === 'cleared')) demo()
        events.forEach(feel); drift(dt)
        return []
      }
      events.forEach(feel); drift(dt)
      if (events.some((one) => one.type === 'cleared')) { loadSet(); prepare() }
      if (game.battle.phase === 'wave') { beat += dt * (1 + speed * 0.12); if (beat > 0.3) { beat -= 0.3; events.push({ type: 'beat', boss: game.battle.monsters.some((m) => MONSTERS[m.kind].boss) }) } }
      return events
    },

    draw(ctx) {
      const { battle } = game, w = view.width, h = view.height, u = view.unit, jitter = !calm && shake > 0 ? shake * 9 : 0
      const tick = Math.floor(time * 12), pose = warm.pop()
      if (pose) figures.get(...pose)
      if (tick !== film) { film = tick; frame++ }
      const cx = w / view.dpr / 2 + (Math.random() - 0.5) * jitter, cy = view.ground / view.dpr + (Math.random() - 0.5) * jitter + (calm ? 0 : Math.sin(frame * 2.3) * 0.35), cssW = w / view.dpr, cssH = h / view.dpr
      const fog = (i, y, high, pace, alpha) => { const strip = set.fogs[i], long = strip.width / view.dpr, off = calm ? 0 : (((time * pace) % long) + long) % long; ctx.globalAlpha = alpha; for (let x = -off; x < cssW; x += long) ctx.drawImage(strip, x, y, long, high); ctx.globalAlpha = 1 }
      ctx.drawImage(set.back, 0, 0, cssW, cssH)
      fog(0, cy - 128 * u, 150 * u, 9, 0.9)
      ctx.drawImage(set.front, 0, 0, cssW, cssH)
      ctx.drawImage(set.land, 0, 0, cssW, cssH)

      ctx.save(); ctx.translate(cx, cy); ctx.scale(u, u)
      // 등불 빛줄기와, 그 속에 드리운 괴물의 그림자
      const half = lampHalf(battle.lamp) * 1.25, bright = 0.8 + Math.sin(time * 13) * (calm ? 0 : 0.035) + battle.lamp * 0.05
      ctx.save(); ctx.translate(LAMP.x + Math.sin(battle.aim) * 14, LAMP.y - Math.cos(battle.aim) * 14); ctx.rotate(battle.aim - Math.PI / 2); ctx.scale(1, Math.tan(half) * beam.reach / beam.wide); ctx.globalAlpha = Math.min(1, bright); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(beam.canvas, 0, -beam.wide, beam.reach, beam.wide * 2); ctx.restore()
      ctx.fillStyle = 'rgba(12,12,14,.24)'
      let wedges = 0
      for (const m of battle.monsters) {
        if (!m.lit || wedges++ > 7) continue
        const y = game.bodyY(m), a = angleTo(m.x, y), far = Math.hypot(m.x - LAMP.x, y - LAMP.y), r = Math.min(30, MONSTERS[m.kind].size * 0.3), spread = Math.atan2(r, far), end = far + 190
        ctx.beginPath(); ctx.moveTo(LAMP.x + Math.sin(a - spread) * far, LAMP.y - Math.cos(a - spread) * far); ctx.lineTo(LAMP.x + Math.sin(a - spread) * end, LAMP.y - Math.cos(a - spread) * end); ctx.lineTo(LAMP.x + Math.sin(a + spread) * end, LAMP.y - Math.cos(a + spread) * end); ctx.lineTo(LAMP.x + Math.sin(a + spread) * far, LAMP.y - Math.cos(a + spread) * far); ctx.fill()
      }
      const crowd = [...battle.monsters].sort((a, b) => a.lane - b.lane)
      for (const m of crowd) if (!MONSTERS[m.kind].fly) drawShadow(ctx, figures.get(m.kind, m.walked), m.x, m.lane * 22, -m.side, 0.34 * clamp((SPAWN_X - Math.abs(m.x)) / 90))
      ctx.save(); ctx.globalAlpha = 0.34; ctx.transform(1, 0, Math.sign(SETS[reelNow].moon[0]) * 1.05, -0.34, 0, 14); ctx.drawImage(tower.canvas, tower.left, tower.top, tower.width, tower.height); ctx.restore()
      // 창문 열 개가 남은 힘이다
      const lights = Math.ceil(battle.hp / 2)
      WINDOWS.forEach(([x, y], i) => { ctx.fillStyle = i < lights ? LIGHT : '#19191c'; ctx.fillRect(x - 6, y - 9, 12, 17) })
      ctx.drawImage(tower.canvas, tower.left, tower.top, tower.width, tower.height)
      battle.slots.forEach((slot, i) => { if (slot) drawWeapon(ctx, slot, SLOTS[i].x, SLOTS[i].y, SLOTS[i].side, time) })
      if (picked !== null && battle.slots[picked]) { const { range } = WEAPONS[battle.slots[picked].kind]; ctx.strokeStyle = 'rgba(246,243,234,.75)'; ctx.lineWidth = 1.6; ctx.setLineDash([7, 8]); ctx.beginPath(); ctx.arc(SLOTS[picked].x, SLOTS[picked].y, range, 0, TAU); ctx.stroke(); ctx.setLineDash([]) }
      drawKeeper(ctx, battle.aim, time, { alarmed: battle.monsters.some((m) => Math.abs(m.x) < 150), calm, level: battle.lamp })
      for (const m of crowd) drawMonster(ctx, m)
      for (const shot of battle.shots) drawShot(ctx, shot)
      drawEffects(ctx)
      // 화면 밖에서 다가오는 쪽을 빨간 화살로 알린다
      if (mode === 'play') for (const side of [-1, 1]) {
        const far = battle.monsters.filter((m) => m.side === side && Math.abs(m.x) > view.half + 14)
        if (!far.length) continue
        const x = side * (view.half - 20 - Math.abs(Math.sin(time * 5)) * 5), y = far.some((m) => !MONSTERS[m.kind].fly) ? -34 : -210
        ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(x + side * 11, y); ctx.lineTo(x - side * 5, y - 11); ctx.lineTo(x, y); ctx.lineTo(x - side * 5, y + 11); ctx.fill()
      }
      ctx.restore()

      fog(1, cy - 26 * u, 100 * u, -15, 0.62)
      ctx.save(); ctx.translate(cx, cy); ctx.scale(u, u); ctx.strokeStyle = INK; ctx.lineCap = 'round'
      const top = -view.ground / view.scale
      branch(ctx, -view.half - 6, top + 34, 0.32, 52, 10, 3, 0); branch(ctx, view.half + 6, top + 14, Math.PI - 0.5, 44, 8, 3, 4)
      ctx.restore()
      drawWeather(ctx, cssW, cssH)
      if (white > 0) { ctx.globalAlpha = calm ? white * 0.35 : white; ctx.fillStyle = LIGHT; ctx.fillRect(0, 0, cssW, cssH); ctx.globalAlpha = 1 }
      if (alarm > 0) { ctx.globalAlpha = alarm * 0.3; ctx.fillStyle = RED; ctx.fillRect(0, 0, cssW, cssH); ctx.globalAlpha = 1 }
      // 필름 입자, 긁힘, 깜빡임
      const tile = grain[frame % 3], sx = calm ? 0 : -((frame * 83) % 256), sy = calm ? 0 : -((frame * 47) % 256)
      ctx.globalAlpha = 0.5; for (let x = sx; x < cssW; x += 256) for (let y = sy; y < cssH; y += 256) ctx.drawImage(tile, x, y)
      if (!calm) {
        const random = seeded(frame); ctx.globalAlpha = random() * 0.05; ctx.fillStyle = INK; ctx.fillRect(0, 0, cssW, cssH); ctx.globalAlpha = 0.28; ctx.fillStyle = LIGHT
        const long = Math.floor(frame / 9), line = seeded(long); if (line() < 0.42) ctx.fillRect(line() * cssW + random() * 1.5, 0, 0.9, cssH)
        if (random() < 0.24) { ctx.globalAlpha = 0.6; ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(random() * cssW, random() * cssH, 1 + random() * 3, 1 + random() * 6, random() * 3, 0, TAU); ctx.fill() }
      }
      ctx.globalAlpha = 1
    },
  }
}

function bakePuff() {
  const canvas = canvasOf(96, 96), ctx = canvas.getContext('2d'), glow = ctx.createRadialGradient(48, 48, 4, 48, 48, 48)
  glow.addColorStop(0, 'rgba(14,14,16,.95)'); glow.addColorStop(0.55, 'rgba(14,14,16,.5)'); glow.addColorStop(1, 'rgba(14,14,16,0)')
  ctx.fillStyle = glow; ctx.fillRect(0, 0, 96, 96)
  return canvas
}
