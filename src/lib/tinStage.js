/** 무대: 규칙을 한 걸음씩 돌리고, 구워 둔 양철 그림을 붙인다. */
import { canvasOf, prefersCalm } from './arcadeStage.js'
import { createMatch, FIELDS, FLOOR, heightAt, TANK, trace, WEAPON_IDS } from './tin.js'
import { forge } from './tinMetal.js'
import { makePlan, makeView, worldWidth } from './tinPlan.js'
import { createRival } from './tinRival.js'
import { CHARM, CLOUD, cutGround, forgeCharm, forgeButton, forgeCloud, forgeDial, forgePanel, forgeRidge, forgeSky, forgeSoil, forgeVane, forgeWinder, paintLight, PRINTS, VANE, WIND } from './tinScene.js'
import { coil, createSparks } from './tinSparks.js'
import { BARREL, dentSpot, forgeBarrel, forgeKey, forgeShot, forgeToy, KEY, TOY } from './tinToys.js'

const TAU = Math.PI * 2, clamp = (value, low, high) => Math.max(low, Math.min(high, value))
const PAINT = { rabbit: ['#c23a2e', '#efdfb8', '#d8d2c2'], beetle: ['#27808a', '#efdfb8', '#d8d2c2'], duck: ['#eab43c', '#d8622c', '#d8d2c2'], rhino: ['#76735c', '#c23a2e', '#d8d2c2'] }
const PREVIEW = { duck: 1, beetle: 0.72, rhino: 0.55, friend: 0.72 }

export function createTinStage() {
  const sparks = createSparks(), calm = prefersCalm()
  let plan = null, view = null, dpr = 1, size = '', watch = null, art = {}, match = null, rival = null, live = false, kinds = ['rabbit', 'duck'], field = 'sunset'
  let toys = [], craters = [], scars = [0, 0], time = 0, shake = 0, spin = 0, unwound = 0, vane = 0, turning = 0, over = 0, numbers = [], recoil = [0, 0], jolt = [0, 0], seed = 1, holdKeys = 0, rounds = 0, shownAngle = 0
  let numberFont = '30px sans-serif', store = new Map(), job = null, ready = false, cuts = [], chores = [], report = null, reported = -1

  const human = () => live && ready && match.winner === null && (match.rival === 'friend' || match.turn === 0)

  // 굽기: 할 일을 잘게 나눠 두고 프레임마다 조금씩 한다. 다 되기 전에는 예전 그림을 그대로 쓴다.
  const sceneKey = (name) => `scene:${name}`, toyKey = (i) => `toy:${kinds[i]}:${i}`
  // 메뉴는 무늬 없는 판과 장난감, 무대만 있으면 뜬다. 조종판은 메뉴를 보는 동안 굽는다.
  const needed = () => ['plain', toyKey(0), toyKey(1), sceneKey(field), ...(live ? ['board', 'dials'] : [])]
  const busy = () => live && match.winner === null
  const COST = { plain: 34, board: 50, dials: 14, toy: 14, scene: 110 }, costOf = (key) => COST[key.split(':')[0]]

  function* makePlain() {
    const plains = []
    for (const [i, panel] of plan.panels.entries()) plains.push(yield* forgePanel(panel, [], dpr, 51 + i).steps())
    return { plains, light: paintLight(plan.w, plan.h, dpr), smallKey: yield* forgeKey(Math.min(4, view.scale * dpr)).steps() }
  }
  function* makeBoard() {
    const unit = dpr, { dial, winder, moves, tray, slot, panels, mode } = plan, wells = [{ ...dial }, { ...winder, round: true }]
    const inside = (panel, one) => one.x + one.w / 2 >= panel.x && one.x + one.w / 2 <= panel.x + panel.w, each = (moves.w - 8) / 2, shots = {}, made = {}
    if (mode !== 'side') wells.push({ ...tray })
    made.panels = []
    for (const [i, panel] of panels.entries()) made.panels.push(yield* forgePanel(panel, wells.filter((one) => inside(panel, one)), unit, 51 + i).steps())
    for (const id of WEAPON_IDS) shots[id] = yield* forgeShot(id, slot * dpr / 27).steps()
    made.shots = shots
    made.winder = yield* forgeWinder(winder.w, unit).steps(); made.key = yield* forgeKey(unit, winder.w * 0.52 / KEY.w).steps()
    made.vane = yield* forgeVane(unit).steps()
    made.push = [yield* forgeButton(each, moves.h - 9, unit, '#e6d3a2', -1).steps(), yield* forgeButton(each, moves.h - 9, unit, '#e6d3a2', 1).steps()]
    made.slot = yield* forgeButton(slot - 4, tray.h - 4, unit, '#d9c48f').steps(); made.slotOn = yield* forgeButton(slot - 4, tray.h - 4, unit, '#f0b93a').steps()
    made.trayBack = mode === 'side' ? yield* forgePanel({ ...tray, x: tray.x - 4, w: tray.w + 8 }, [], unit, 61).steps() : null
    made.knob = yield* forge({ width: 24, height: 24, unit, seed: 3, age: 0.2, depth: 1, ink(ctx) { ctx.fillStyle = '#d59a35'; ctx.beginPath(); ctx.arc(12, 12, 11, 0, TAU); ctx.fill() }, relief(ctx) { const g = ctx.createRadialGradient(10, 9, 0, 12, 12, 12); g.addColorStop(0, '#fff'); g.addColorStop(1, '#404040'); ctx.fillStyle = g; ctx.fillRect(0, 0, 24, 24) } }).steps()
    return made
  }
  function* makeScene(name) {
    const { scene } = plan, u = view.scale, unit = u * dpr, w = scene.w / u, h = scene.h / u
    const sky = yield* forgeSky(name, w, h, unit, FLOOR - 330).steps(), back = canvasOf(scene.w * dpr, scene.h * dpr)
    back.getContext('2d').drawImage(sky, 0, 0, back.width, back.height); yield
    const far = forgeRidge(name, false, w, unit), near = forgeRidge(name, true, w, unit)
    return { field: name, back, far: { image: yield* far.steps(), h: far.height }, near: { image: yield* near.steps(), h: near.height }, cloud: yield* forgeCloud(name, unit).steps(), charm: yield* forgeCharm(name, unit).steps(), soil: yield* forgeSoil(name, w, FLOOR - 225, unit).steps() }
  }
  function* makeToy(kind, i) {
    const unit = Math.min(4, view.scale * dpr), metal = forgeToy(kind, unit, i === 1, 7 + i * 4)
    yield* metal.steps()
    return { kind, metal, image: metal.canvas, barrel: yield* forgeBarrel(kind, unit).steps() }
  }
  const recipe = (key) => { const [what, name, i] = key.split(':'); return what === 'plain' ? makePlain() : what === 'board' ? makeBoard() : what === 'dials' ? (function* () { return [yield* forgeDial(plan.dial.w, dpr, false).steps(), yield* forgeDial(plan.dial.w, dpr, true).steps()] })() : what === 'scene' ? makeScene(name) : makeToy(name, Number(i)) }

  /** 앞으로 쓸 것: 지금 필요한 것 먼저, 다음에 고를 만한 상대와 다음 판 무대는 나중에 */
  function nextKey() {
    if (busy()) return needed().find((key) => !store.has(key)) // 노는 동안에는 미리 굽지 않는다.
    const later = ['board', 'dials', ...(live ? [] : ['duck', 'beetle', 'rhino'].map((kind) => `toy:${kind}:1`)), sceneKey(FIELDS[rounds % FIELDS.length])]
    return [...needed(), ...later].find((key) => !store.has(key))
  }
  function pump(budget) {
    const until = performance.now() + budget
    do {
      if (job && (!ready || busy()) && !needed().includes(job.key)) job = null // 급한 일이 생기거나 놀이가 시작되면 그만둔다.
      if (!job) { const key = nextKey(); if (!key) return; job = { key, work: recipe(key), count: 0 } }
      const { done, value } = job.work.next()
      job.count++
      if (!done) continue
      store.set(job.key, value)
      if (job.key === 'board') Object.assign(art, value)
      if (job.key === 'dials') art.dials = value
      job = null
      if (!ready && needed().every((key) => store.has(key))) adopt()
    } while (performance.now() < until)
  }
  function adopt() {
    const worn = toys
    art = { ...art, ...store.get('plain'), ...store.get('board'), dials: store.get('dials') ?? art.dials, ...store.get(sceneKey(field)), ground: canvasOf(plan.scene.w * dpr, plan.scene.h * dpr) }
    toys = [0, 1].map((i) => { const toy = store.get(toyKey(i)), dents = worn[i]?.kind === toy.kind ? worn[i].dents : []; toy.metal.mend(); for (const one of dents) toy.metal.dent(one); return { ...toy, dents } })
    ready = true; cuts = ['all']; chores = []
  }
  function progress() {
    if (ready) return null
    const list = needed(), total = list.reduce((sum, key) => sum + costOf(key), 0)
    return list.reduce((sum, key) => sum + costOf(key) * (store.has(key) ? 1 : job?.key === key ? Math.min(0.95, job.count / (costOf(key) * 1.6)) : 0), 0) / total
  }
  /** 지금 장면을 그릴 그림이 다 모였는가. 놀이에는 조종판까지 있어야 한다. */
  const complete = () => Boolean(art.back && art.plains && toys.length && (!live || (art.panels && art.dials)))
  function want() { ready = false; if (needed().every((key) => store.has(key))) adopt() }

  function makeWorld(rivalKind, first) {
    seed = (Date.now() ^ (seed * 7919)) >>> 0
    match = createMatch({ width: worldWidth(plan), rival: rivalKind, field, seed, first })
    view = makeView(plan, match.width, FLOOR)
    toys = []; craters = []; scars = [0, 0]; numbers = []; sparks.clear(); shake = 0; over = 0; recoil = [0, 0]; jolt = [0, 0]; turning = 0
    vane = match.wind; want()
  }

  function react(event) {
    if (event.type === 'fire') { recoil[event.turn] = 1; unwound = event.power; for (let i = 0; i < 3; i++) sparks.smoke(event.x + event.ux * 6, event.y + event.uy * 6, 9) }
    if (event.type === 'blast') {
      craters.push({ x: event.x, y: event.pit, r: event.radius * 0.8, seed: craters.length + 5 })
      sparks.blast(event, PRINTS[field].turf, calm); shake = calm ? 0 : Math.min(1, 0.35 + event.radius / 110); cuts.push(craters.at(-1))
    }
    if (event.type === 'hit') {
      const toy = toys[event.turn], tank = match.tanks[event.turn], one = dentSpot(event, ++scars[event.turn])
      toy.dents.push(one); chores.push(() => toy.metal.dent(one)) // 번쩍이는 동안 다음 프레임에 찌그러뜨린다.
      sparks.chips(tank.x + event.dx * 0.7, tank.y + event.dy, PAINT[toy.kind], calm ? 6 : 16); jolt[event.turn] = 1
      numbers.push({ x: tank.x, y: tank.y - 74, text: `-${event.damage}`, age: 0 })
    }
    if (event.type === 'broken') { const tank = match.tanks[event.turn]; sparks.parts(tank.x, tank.y - 30) }
    if (event.type === 'thud') { sparks.dust(event.x, event.y); shake = Math.max(shake, calm ? 0 : 0.22) }
    if (event.type === 'over') over = 0.001
  }

  function step(dt) {
    time += dt
    if (!match || !ready) return []
    const events = []
    if (live) {
      if (rival && match.turn === 1) rival.act(match, dt)
      const tank = match.tanks[match.turn]
      if (turning && human()) { holdKeys += dt; match.aim(tank.angle + turning * (holdKeys > 0.3 ? 34 : 0) * dt) }
      if (tank.drive && Math.floor(time * 9) !== Math.floor((time - dt) * 9)) events.push({ type: 'chug' })
      for (const event of match.step(dt)) { react(event); events.push(event) }
      const angle = Math.round(match.tanks[match.turn].angle)
      if (angle !== shownAngle) { shownAngle = angle; events.push({ type: 'angle', angle }) }
      if (over) { over += dt; if (over > 2.1) { over = 0; live = false; events.push({ type: 'finished' }) } }
    }
    sparks.step(dt, (x) => heightAt(match.ground, x))
    if (live || match.winner !== null) for (let i = 0; i < 2; i++) if (match.tanks[i].hp <= 0 && Math.random() < dt * 9) sparks.smoke(match.tanks[i].x + (Math.random() - 0.5) * 20, match.tanks[i].y - 34, 12)
    shake = Math.max(0, shake - dt * 2.6); vane += (match.wind - vane) * Math.min(1, dt * 3)
    spin += (match.phase === 'wind' ? 3 : live ? 0.5 : 1) * dt; unwound = Math.max(0, unwound - dt * 130)
    for (let i = 0; i < 2; i++) { recoil[i] = Math.max(0, recoil[i] - dt * 4); jolt[i] = Math.max(0, jolt[i] - dt * 1.7) }
    for (const one of numbers) { one.age += dt; one.y -= 26 * dt }
    if (numbers[0]?.age > 1.2) numbers.shift()
    return events
  }

  function drawToy(ctx, i) {
    const tank = match.tanks[i], toy = toys[i], u = view.scale, x = view.x(tank.x), y = view.y(tank.y), dead = tank.hp <= 0, won = match.winner === i && (over || !live)
    const slope = Math.atan2(heightAt(match.ground, tank.x + 22) - heightAt(match.ground, tank.x - 22), 44)
    // 태엽 장난감은 매끄럽게 움직이지 않는다. 한 박자씩 덜컥거린다.
    const beat = Math.floor(time * 9), rattle = tank.drive ? (beat % 2 ? 0.045 : -0.045) : 0, idle = calm ? 0 : Math.sin(Math.floor(time * 5 + i * 3) * 1.7) * 0.007
    const hop = won && !calm ? Math.abs(Math.sin(time * 7)) * 9 : 0
    ctx.save(); ctx.translate(x, y)
    if (!tank.fall) { ctx.globalAlpha = 0.4; ctx.fillStyle = '#120a05'; ctx.beginPath(); ctx.ellipse(0, 0, 36 * u, 4.6 * u, slope, 0, TAU); ctx.fill(); ctx.globalAlpha = 1 }
    ctx.translate(0, (-hop + 1) * u); ctx.rotate(clamp(slope, -0.34, 0.34) + rattle + idle + (won && !calm ? Math.sin(time * 7) * 0.12 : 0) + Math.sin(jolt[i] * 26) * jolt[i] * 0.16 + (dead ? tank.dir * -0.16 : 0))
    // 등 뒤의 태엽 열쇠
    const wound = i === match.turn && match.phase === 'wind' ? match.power * 0.16 : i === match.turn && live && match.phase === 'flight' ? -unwound * 0.3 : spin * (tank.drive ? -5 : 0.6)
    ctx.save(); ctx.translate(-tank.dir * 32 * u, -36 * u); ctx.strokeStyle = '#6e4c1c'; ctx.lineWidth = 4 * u; ctx.beginPath(); ctx.moveTo(tank.dir * 8 * u, 0); ctx.lineTo(-tank.dir * 6 * u, 0); ctx.stroke()
    ctx.translate(-tank.dir * 8 * u, 0); ctx.rotate(Math.PI / 2 + 0.12 * tank.dir); ctx.scale(Math.cos(wound) || 0.02, 0.8); ctx.drawImage(art.smallKey, -16 * u, -16 * u, 32 * u, 32 * u); ctx.restore()
    if (dead) { ctx.save(); ctx.translate(-tank.dir * 4 * u, -50 * u); ctx.rotate(-tank.dir * 0.4 + Math.sin(time * 9) * 0.05); ctx.strokeStyle = '#3f3a33'; ctx.lineWidth = 3.4 * u; coil(ctx, 44 * u, 7 * u, 6); ctx.strokeStyle = '#e2dccb'; ctx.lineWidth = 1.7 * u; coil(ctx, 44 * u, 7 * u, 6); ctx.restore() }
    ctx.save(); ctx.translate(0, -TANK.pivot * u); ctx.scale(tank.dir, 1); ctx.rotate(-(dead ? -18 : tank.angle) * Math.PI / 180); ctx.drawImage(toy.barrel, (-BARREL.x - recoil[i] * 9) * u, -BARREL.h / 2 * u, BARREL.w * u, BARREL.h * u); ctx.restore()
    ctx.drawImage(toy.image, -TOY.cx * u, -TOY.ground * u, TOY.w * u, TOY.h * u)
    ctx.restore()
  }

  function drawAim(ctx) {
    const tank = match.tanks[match.turn], u = view.scale
    if (tank.trail) { ctx.fillStyle = '#2a1a10'; ctx.globalAlpha = 0.42; for (const [x, y] of tank.trail) { ctx.beginPath(); ctx.arc(view.x(x), view.y(y), 1.9 * u, 0, TAU); ctx.fill() } ctx.globalAlpha = 1 }
    const power = match.phase === 'wind' ? Math.max(8, match.power) : tank.lastPower ?? 62
    const { points } = trace(match, match.turn, { angle: tank.angle, power, weapon: tank.weapon }, { seconds: PREVIEW[match.rival], dt: 1 / 40 })
    const total = points.length, every = 3
    for (let i = 2; i < total; i += every) {
      const x = view.x(points[i][0]), y = view.y(points[i][1]), r = (3.6 - 2.1 * i / total) * Math.max(0.8, u)
      ctx.globalAlpha = match.phase === 'wind' ? 1 : 0.8; ctx.fillStyle = '#3a1c12'; ctx.beginPath(); ctx.arc(x, y + 0.6, r + 1.2, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  function drawShells(ctx) {
    const u = view.scale
    for (const shell of match.shells) {
      const x = view.x(shell.x), y = view.y(shell.y), id = shell.split ? 'ball' : shell.weapon, s = (shell.split ? 11 : shell.weapon === 'jack' ? 28 : 22) * u
      if (y < -s) { // 화면 위로 날아간 포탄은 자리만 알려 준다.
        ctx.fillStyle = '#fff3cf'; ctx.strokeStyle = '#3a1c12'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 54); ctx.lineTo(x - 10, 70); ctx.lineTo(x + 10, 70); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.drawImage(art.shots[id], x - 9, 72, 18, 18); continue
      }
      ctx.save(); ctx.translate(x, y); ctx.rotate(shell.weapon === 'rocket' ? Math.atan2(shell.vy, shell.vx) : shell.age * 9 * Math.sign(shell.vx || 1)); ctx.drawImage(art.shots[id], -s / 2, -s / 2, s, s); ctx.restore()
    }
  }

  function drawBoard(ctx) {
    const { dial, winder, moves, tray, slot, scene } = plan, turn = live ? match.turn : 0, tank = match.tanks[turn], flip = tank.dir < 0
    plan.panels.forEach((one, i) => { const set = live && art.panels ? art.panels : art.plains; ctx.drawImage(set[i] ?? set[0], one.x, one.y, one.w, one.h) })
    // 이음매 그늘
    ctx.fillStyle = '#0c0603aa'
    if (plan.mode === 'side') { ctx.fillRect(scene.x, 0, 3, plan.h); ctx.fillRect(scene.x + scene.w - 3, 0, 3, plan.h) } else ctx.fillRect(0, scene.h - 2, plan.w, 3)
    if (!live || !art.dials || !art.shots) return
    ctx.drawImage(art.dials[+flip], dial.x, dial.y, dial.w, dial.h)
    const px = dial.x + (flip ? dial.w - 13 : 13), py = dial.y + dial.h - 13, reach = dial.w - 34, a = tank.angle * Math.PI / 180, dir = flip ? -1 : 1
    ctx.save(); ctx.translate(px, py); ctx.scale(dir, 1); ctx.rotate(-a)
    ctx.fillStyle = '#1a0f0866'; ctx.beginPath(); ctx.moveTo(-4, 1); ctx.lineTo(reach, 3); ctx.lineTo(-4, 8); ctx.fill()
    ctx.fillStyle = '#b8322a'; ctx.beginPath(); ctx.moveTo(-6, -4.6); ctx.lineTo(reach, -1.6); ctx.lineTo(reach, 1.6); ctx.lineTo(-6, 4.6); ctx.fill(); ctx.fillStyle = '#f7b9a0'; ctx.beginPath(); ctx.moveTo(-4, -3.2); ctx.lineTo(reach, -1.2); ctx.lineTo(reach, -0.4); ctx.lineTo(-4, -1); ctx.fill(); ctx.restore()
    const kx = px + dir * Math.cos(a) * reach, ky = py - Math.sin(a) * reach
    ctx.drawImage(art.knob, px - 8, py - 8, 16, 16); ctx.drawImage(art.knob, kx - 14, ky - 14, 28, 28)
    // 태엽
    const cx = winder.x + winder.w / 2, cy = winder.y + winder.h / 2, r = winder.w / 2 - 2, winding = live && match.phase === 'wind' ? match.power : unwound
    ctx.drawImage(art.winder, winder.x, winder.y, winder.w, winder.h)
    if (winding > 0) { ctx.lineWidth = 7; ctx.strokeStyle = winding > 80 ? '#b8322a' : '#2c7d78'; ctx.beginPath(); ctx.arc(cx, cy, r - 21 > r * 0.62 ? r - 21 : r * 0.66, WIND.from, WIND.from + WIND.sweep * winding / 100); ctx.stroke() }
    if (tank.lastPower && human()) { const at = WIND.from + WIND.sweep * tank.lastPower / 100; ctx.save(); ctx.translate(cx + Math.cos(at) * (r - 3), cy + Math.sin(at) * (r - 3)); ctx.rotate(at); ctx.fillStyle = '#25666a'; ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(5, -6); ctx.lineTo(5, 6); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore() }
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(winding / 100 * TAU * 2.25 + (human() && match.phase === 'aim' && !calm ? Math.sin(Math.floor(time * 6) * 1.1) * 0.05 : 0)); const k = winder.w * 0.52; ctx.drawImage(art.key, -k / 2, -k / 2, k, k); ctx.restore()
    // 이동 단추와 남은 태엽
    const each = (moves.w - 8) / 2
    art.push.forEach((image, i) => { const on = live && tank.drive === (i ? 1 : -1); ctx.drawImage(image, moves.x + i * (each + 8), moves.y + (on ? 2 : 0), each, moves.h - 9) })
    ctx.fillStyle = '#2a120c'; ctx.fillRect(moves.x, moves.y + moves.h - 5, moves.w, 5); ctx.fillStyle = '#eab43c'; ctx.fillRect(moves.x + 1, moves.y + moves.h - 4, (moves.w - 2) * tank.fuel / 90, 3)
    // 포탄 선반
    if (art.trayBack) ctx.drawImage(art.trayBack, tray.x - 4, tray.y, tray.w + 8, tray.h)
    WEAPON_IDS.forEach((id, i) => {
      const x = tray.x + (tray.w - slot * 5) / 2 + i * slot + 2, on = tank.weapon === id, s = Math.min(slot, tray.h) - 15, left = tank.ammo[id]
      ctx.drawImage(on ? art.slotOn : art.slot, x, tray.y + 2 + (on ? 1 : 0), slot - 4, tray.h - 4); ctx.globalAlpha = left > 0 ? 1 : 0.22; ctx.drawImage(art.shots[id], x + (slot - 4 - s) / 2, tray.y + 2 + (tray.h - 4 - s) / 2 - 1, s, s); ctx.globalAlpha = 1
    })
    if (!human()) { ctx.fillStyle = '#160b0688'; for (const one of plan.panels) ctx.fillRect(one.x, one.y, one.w, one.h); if (art.trayBack) ctx.fillRect(tray.x - 4, tray.y, tray.w + 8, tray.h) }
  }

  function draw(ctx) {
    if (!match) return
    if (!art.back) { ctx.fillStyle = '#1b100a'; ctx.fillRect(0, 0, plan.w, plan.h); return }
    const { scene } = plan, u = view.scale, w = scene.w
    // 땅은 한 프레임에 한 군데만, 바뀐 자리만 다시 오린다.
    if (cuts.length && ready) { const part = cuts.shift(); cutGround(art.ground.getContext('2d'), { ground: match.ground, craters, print: PRINTS[art.field], soil: art.soil, view: { scale: u, x: view.x, y: (y) => view.y(y) - scene.y }, width: match.width, dpr, left: scene.x, right: scene.x + scene.w, part: part === 'all' ? null : part }) }
    const sx = Math.sin(time * 71) * shake * 7, sy = Math.cos(time * 57) * shake * 5
    ctx.save(); ctx.beginPath(); ctx.rect(scene.x, scene.y, scene.w, scene.h); ctx.clip()
    ctx.drawImage(art.back, scene.x, scene.y, scene.w, scene.h)
    ctx.drawImage(art.far.image, scene.x + sx * 0.5, view.y(172) - sy * 0.5, w, art.far.h * u)
    // 철사에 매달린 구름은 바람 쪽으로 기울어 흔들린다.
    const hang = Math.max(20, scene.h - 300 * u)
    for (const [at, down, scale] of [[0.2, 0.5, 0.82], [0.5, 0.86, 0.62], [0.83, 0.4, 0.92]]) {
      const cx = scene.x + w * at, len = 58 + hang * down, lean = -vane * 0.032 + (calm ? 0 : Math.sin(time * 1.3 + at * 9) * (0.012 + Math.abs(vane) * 0.006)) + sx * 0.01, cw = CLOUD.w * scale * Math.max(u, 0.8), ch = CLOUD.h * scale * Math.max(u, 0.8)
      if (at === 0.5) { // 가운데 철사에는 작은 해나 달을 매단다.
        const s = CHARM.w * Math.max(u, 0.8) * 0.95, wire = 74 + hang * 0.34
        ctx.save(); ctx.translate(scene.x + w * 0.66, -6); ctx.rotate(lean * 1.3); ctx.strokeStyle = '#2a1c14aa'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, wire); ctx.stroke(); ctx.drawImage(art.charm, -s / 2, wire - s * 0.08, s, s); ctx.restore()
      }
      ctx.save(); ctx.translate(cx, -6); ctx.rotate(lean); ctx.strokeStyle = '#2a1c14aa'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-cw * 0.2, 0); ctx.lineTo(-cw * 0.2, len); ctx.moveTo(cw * 0.2, 0); ctx.lineTo(cw * 0.2, len); ctx.stroke(); ctx.drawImage(art.cloud, -cw / 2, len - ch * 0.3, cw, ch); ctx.restore()
    }
    ctx.fillStyle = PRINTS[art.field].ink; ctx.fillRect(scene.x, view.y(326), w, 80 * u)
    ctx.drawImage(art.near.image, scene.x + sx, view.y(276) - sy, w, art.near.h * u)
    ctx.fillStyle = '#1b100a'; ctx.fillRect(scene.x, view.y(402), w, scene.h)
    ctx.translate(sx * 0.35, sy * 0.35)
    if (ready) ctx.drawImage(art.ground, scene.x, scene.y, scene.w, scene.h)
    else { ctx.fillStyle = '#2a1a10'; ctx.fillRect(scene.x, view.y(330), w, scene.h) }
    if (human() && (match.phase === 'aim' || match.phase === 'wind')) drawAim(ctx)
    if (ready) { drawToy(ctx, 0); drawToy(ctx, 1) } drawShells(ctx); sparks.draw(ctx, view, art.shots)
    if (numbers.length) { ctx.font = numberFont; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; for (const one of numbers) { ctx.globalAlpha = clamp((1.2 - one.age) * 3, 0, 1); ctx.lineWidth = 6; ctx.strokeStyle = '#3a130c'; ctx.strokeText(one.text, view.x(one.x), view.y(one.y)); ctx.fillStyle = '#ffd95e'; ctx.fillText(one.text, view.x(one.x), view.y(one.y)) } ctx.globalAlpha = 1 }
    ctx.restore()
    // 매달린 풍향계
    if (live && art.vane) {
      const vx = scene.x + w / 2, vy = 27, s = clamp(w / 340, 0.9, 1.5), flutter = calm ? 0 : Math.sin(time * (3 + Math.abs(vane) * 1.6)) * 0.07
      ctx.save(); ctx.translate(vx, vy); ctx.strokeStyle = '#3b2a18'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(0, 9); ctx.stroke()
      ctx.scale(clamp(vane * 0.8, -1, 1) * (1 - Math.abs(flutter)) || 0.05, 1); ctx.rotate(flutter); ctx.drawImage(art.vane, -VANE.w / 2 * s, -VANE.h / 2 * s, VANE.w * s, VANE.h * s); ctx.restore(); ctx.drawImage(art.knob, vx - 5, vy - 5, 10, 10)
    }
    drawBoard(ctx)
    ctx.drawImage(art.light, 0, 0, plan.w, plan.h)
  }

  return {
    fonts: [['20px Stylish', '0123456789-']],
    layout(box) {
      const next = `${box.width}x${box.height}x${box.dpr}`
      if (next === size && match) { store.delete('dials'); if (job?.key === 'dials') job = null; return } // 글꼴이 도착했다: 눈금판 숫자만 다시 찍는다.
      size = next; dpr = box.dpr; plan = makePlan(box.width, box.height); store = new Map(); job = null
      if (!match || (!live && match.winner === null)) makeWorld('friend', 0)
      else { view = makeView(plan, match.width, FLOOR); want() }
      numberFont = `${Math.round(clamp(30 * view.scale, 22, 44))}px Stylish, sans-serif`
      watch?.(plan)
    },
    step, draw,
    /** 프레임마다 한 번: 미뤄 둔 일 하나와 굽기 몇 조각 */
    animate() {
      if (!plan) return
      chores.shift()?.()
      if (ready && !complete()) want() // 준비됐다고 여겼어도 빠진 그림이 있으면 다시 기다린다.
      pump(!art.back ? 22 : !ready ? 12 : busy() ? 1 : 6)
      const percent = ready ? -1 : Math.floor(progress() * 20) * 5
      if (percent !== reported) { reported = percent; report?.(percent < 0 ? null : percent) }
    },
    watchProgress(callback) { report = callback; reported = -2 },
    plan: () => plan, view: () => view, game: () => match, human, live: () => live,
    watchLayout(callback) { watch = callback; if (plan) callback(plan) },
    /** 메뉴에서 고른 상대를 무대에 미리 세워 둔다. */
    show(kind) { live = false; rival = null; kinds = ['rabbit', kind]; if (plan) makeWorld('friend', 0) },
    start(kind, first = 0) {
      field = FIELDS[rounds++ % FIELDS.length]
      kinds = ['rabbit', kind === 'friend' ? 'beetle' : kind]
      live = true // 조종판까지 필요하다는 것을 먼저 알려야 다 구워질 때까지 기다린다.
      makeWorld(kind, first)
      rival = kind === 'friend' ? null : createRival(kind, seed)
      // 손으로 내려놓은 것처럼 위에서 떨어진다.
      match.tanks.forEach((tank, i) => { tank.y -= 120 + i * 60 })
      return field
    },
    turn(dir) { turning = Math.sign(dir); holdKeys = 0; if (dir && human()) match.aim(Math.round(match.tanks[match.turn].angle) + turning) },
    /** 무대의 한 점(px)을 겨눈다. */
    aimAt(px, py) { if (!human()) return; const tank = match.tanks[match.turn]; match.aim(Math.atan2(view.y(tank.y - TANK.pivot) - py, tank.dir * (px - view.x(tank.x))) * 180 / Math.PI) },
    aimDial(px, py) { if (!human()) return; const { dial } = plan, tank = match.tanks[match.turn], flip = tank.dir < 0; match.aim(Math.atan2(dial.y + dial.h - 13 - py, tank.dir * (px - (dial.x + (flip ? dial.w - 13 : 13)))) * 180 / Math.PI) },
    release() { turning = 0; if (match) { match.cancel(); if (human()) match.drive(0) } },
  }
}
