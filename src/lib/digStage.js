/** 발굴 현장 화면. 벽돌 뒤에 화석이 묻혀 있고, 두더지 둘이 판자로 공을 받아 올린다. */
import { BALL_R, DIGS, FIELDS, PLANK_H, createDig } from './brickBreaker.js'
import { drawItem, drawMole, paintBrick, paintFossilPlate, paintSoil, strataColor } from './digArt.js'
import { prefersCalm, seeded } from './arcadeStage.js'
import { localize } from './locale.js'

const TAU = Math.PI * 2, FONT = '"Dokdo", "Apple SD Gothic Neo", sans-serif'
export const ITEM_NAMES = { wide: localize('넓은 판자', 'Wide plank'), multi: localize('공 세 개', 'Three balls'), drill: localize('뚫는 공', 'Drill ball'), slow: localize('느린 공', 'Slow ball'), life: localize('공 하나 더', 'Extra ball') }

export function createDigStage() {
  const calm = prefersCalm()
  let view = { width: 1, height: 1, dpr: 1 }, field = { x: 0, y: 0, k: 1 }, unit = 1
  let game = null, demo = true, soil = null, plate = null, bricks = new Map()
  let time = 0, chunks = [], notes = [], blasts = [], trail = [], shake = 0, flash = new Map(), reveal = 0, clearAt = null, input = { direction: 0, target: null }, demoStage = 0

  const shapeOf = () => (view.width > view.height * 1.1 ? 'wide' : 'tall')
  function arrange() {
    const shape = shapeOf(), { W, H } = FIELDS[shape], wide = shape === 'wide'
    const k = wide ? Math.min((view.height - 14) / H, (view.width - 300) / W) : Math.min((view.height - 74) / H, (view.width - 20) / W)
    field = { k, x: (view.width - W * k) / 2, y: wide ? view.height - H * k : 74 + Math.max(0, view.height - 74 - H * k) * 0.12 }
    unit = Math.min(3, k * view.dpr)
    soil = paintSoil(view.width, view.height, Math.min(1.5, view.dpr), { x: field.x, y: field.y, w: W * k, h: view.height - field.y })
    if (game && game.shape !== shape) { game.reshape(shape); input = { ...input, target: null } }
    bake()
  }
  function bake() {
    if (!game) return
    bricks = new Map(); trail = []
    plate = paintFossilPlate(DIGS[game.stage].fossil, game.W - 28, game.rows * game.brickH, unit)
  }
  const spriteOf = (brick) => {
    const key = `${brick.kind}${brick.max}${brick.hp}${brick.row}-${brick.col % 4}`
    if (!bricks.has(key)) { const { w, h } = game.rect(brick); bricks.set(key, paintBrick(w, h, unit, strataColor(game.stage, brick.row, game.rows), brick.kind, brick.hp, brick.max, brick.row * 7 + (brick.col % 4))) }
    return bricks.get(key)
  }
  const load = (stage, options) => { game = createDig(stage, { shape: shapeOf(), ...options }); chunks = []; notes = []; blasts = []; flash = new Map(); shake = 0; reveal = 0; clearAt = null; bake() }
  const say = (text, x, y, size, color) => { notes = [...notes.slice(-6), { text, x: Math.max(60, Math.min(game.W - 60, x)), y, size, color, life: 0 }] }

  function crumble(x, y, color, amount, power) {
    chunks = [...chunks, ...Array.from({ length: calm ? 2 : amount }, () => ({ x: x + (Math.random() - 0.5) * 34, y: y + (Math.random() - 0.5) * 16, vx: (Math.random() - 0.5) * power, vy: -Math.random() * power * 0.6, r: 2 + Math.random() * 4.5, angle: Math.random() * TAU, spin: (Math.random() - 0.5) * 14, color, life: 0 }))].slice(-170)
  }
  function react(event) {
    const color = event.row === undefined ? '#d8b98a' : event.kind === 'amber' ? '#ffb52e' : event.kind === 'tnt' ? '#d4352a' : strataColor(game.stage, event.row, game.rows)
    if (event.type === 'crack') crumble(event.x, event.y, color, 4, 160)
    if (event.type === 'break') { crumble(event.x, event.y, color, 9, 250); if (event.combo >= 5 && event.combo % 5 === 0) say(localize(`${event.combo}연속!`, `${event.combo} in a row!`), event.x, event.y, 28 + Math.min(16, event.combo * 0.6), '#ffe08a') }
    if (event.type === 'blast') { blasts = [...blasts, { x: event.x, y: event.y, life: 0 }]; shake = 1; crumble(event.x, event.y, '#ff9a3d', 16, 480) }
    if (event.type === 'item') say(ITEM_NAMES[event.kind], event.x, game.plankY() - 34, 34, '#fff3c4')
    if (event.type === 'help') say(localize('두더지가 도와줘요', 'The moles are helping'), game.W / 2, game.H * 0.55, 28, '#fff3c4')
    if (event.type === 'plank') flash.set('plank', time)
  }
  function steer() { // 표지 뒤에서 스스로 노는 두더지
    const ball = [...game.balls].sort((a, b) => b.y - a.y)[0]
    if (game.phase === 'ready' && game.time > 0.8) game.launch()
    return { direction: 0, target: ball ? ball.x + Math.sin(time * 1.7) * 30 : game.W / 2 }
  }

  function drawBall(ctx, ball) {
    const drill = game.time < game.effects.drill
    if (drill) { ctx.fillStyle = '#ff8a2b66'; ctx.beginPath(); ctx.arc(ball.x, ball.y, BALL_R * 1.9, 0, TAU); ctx.fill() }
    ctx.save(); ctx.translate(ball.x, ball.y)
    ctx.rotate(drill ? Math.atan2(ball.vy, ball.vx) : (ball.x + ball.y) * 0.05)
    if (drill) { ctx.fillStyle = '#d9dee2'; ctx.beginPath(); ctx.moveTo(BALL_R * 1.8, 0); ctx.lineTo(-BALL_R, -BALL_R); ctx.lineTo(-BALL_R, BALL_R); ctx.fill(); ctx.strokeStyle = '#5b666e'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { const x = -5 + i * 6 + ((time * 30) % 6); ctx.beginPath(); ctx.moveTo(x - 2, -6 + i * 1.6); ctx.lineTo(x + 1, 6 - i * 1.6); ctx.stroke() } } else {
      const steel = ctx.createRadialGradient(-2.5, -3, 0.5, 0, 0, BALL_R)
      steel.addColorStop(0, '#ffffff'); steel.addColorStop(0.45, '#d7e0e6'); steel.addColorStop(1, '#6f7f8b')
      ctx.fillStyle = '#140d0f'; ctx.beginPath(); ctx.arc(0, 0, BALL_R + 1.4, 0, TAU); ctx.fill()
      ctx.rotate(-(ball.x + ball.y) * 0.05); ctx.fillStyle = steel; ctx.beginPath(); ctx.arc(0, 0, BALL_R, 0, TAU); ctx.fill()
    }
    ctx.restore()
  }

  function drawPlank(ctx) {
    const w = game.plankWidth(), y = game.plankY(), { x, vx } = game.plank
    const dip = Math.max(0, 1 - (time - (flash.get('plank') ?? -9)) / 0.16) * 4
    const ball = game.balls[0], sad = game.phase === 'empty', cheer = game.phase === 'clear' && !calm
    for (const side of [-1, 1]) {
      const mx = x + side * (w / 2 - 21)
      ctx.save(); ctx.translate(mx, y + PLANK_H + 6 + dip + (cheer ? Math.abs(Math.sin(time * 9 + side)) * -9 : Math.abs(vx) > 60 && !calm ? Math.abs(Math.sin(x * 0.09 + side)) * -2.5 : 0))
      drawMole(ctx, { look: ball ? Math.max(-1, Math.min(1, (ball.x - mx) / 160)) : 0, up: ball ? Math.max(-0.3, Math.min(1, (y - ball.y) / 300)) : 0, blink: (time + side) % 3.7 < 0.12, sad, cheer, helmet: side < 0 ? '#ffd34d' : '#6fc3b2' })
      ctx.restore()
    }
    const top = y + dip
    ctx.fillStyle = '#140d0f'; ctx.beginPath(); ctx.roundRect(x - w / 2 - 1.5, top - 1.5, w + 3, PLANK_H + 4, 5); ctx.fill()
    ctx.fillStyle = '#d69a55'; ctx.beginPath(); ctx.roundRect(x - w / 2, top, w, PLANK_H, 4); ctx.fill()
    ctx.fillStyle = '#f0c07f'; ctx.fillRect(x - w / 2 + 3, top + 1, w - 6, 3.4)
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(x - w * 0.42, top + 7); ctx.quadraticCurveTo(x - w * 0.1, top + 5, x + w * 0.1, top + 8); ctx.lineTo(x + w * 0.42, top + 7); ctx.stroke()
    for (const side of [-1, 1]) { ctx.fillStyle = '#7f8b93'; ctx.fillRect(x + side * (w / 2 - 6) - 3, top, 6, PLANK_H) }
  }

  return {
    fonts: [[`20px ${FONT.split(',')[0]}`, Object.values(ITEM_NAMES).join('') + '연속!두더지가도와줘요0123456789 inarowThemolesarehelping']],
    game: () => game,
    setInput(patch) { input = { ...input, ...patch } },
    toField: (clientX, rect) => (clientX - rect.left - field.x) / field.k,
    layout(next) { view = next; if (!game) load(demoStage, { random: seeded(4) }); arrange() },
    start(stage) { demo = false; input = { direction: 0, target: null }; load(stage) },
    demo() { demo = true; load(demoStage, { random: seeded(4) }) },
    step(dt) {
      time += dt
      const events = game.step(dt, demo ? steer() : input)
      events.forEach(react)
      if (game.phase === 'clear' && clearAt === null) clearAt = time
      if (demo) { if (game.phase === 'empty' || (clearAt !== null && time - clearAt > 4)) { demoStage = (demoStage + 1) % DIGS.length; load(demoStage, { random: seeded(demoStage + 9) }) } return [] }
      if (clearAt !== null && clearAt !== Infinity && time - clearAt > 2.1) { clearAt = Infinity; return [...events, { type: 'revealed' }] }
      return events
    },
    animate(dt) {
      shake = Math.max(0, shake - dt * 3.4)
      if (game.phase === 'clear') reveal = Math.min(1, reveal + dt / 1.1)
      chunks = chunks.map((p) => ({ ...p, x: p.x + p.vx * dt, y: p.y + p.vy * dt, vy: p.vy + 1000 * dt, angle: p.angle + p.spin * dt, life: p.life + dt })).filter((p) => p.y < game.H + 20)
      notes = notes.map((n) => ({ ...n, life: n.life + dt })).filter((n) => n.life < 1.1)
      blasts = blasts.map((b) => ({ ...b, life: b.life + dt })).filter((b) => b.life < 0.4)
      if (!calm) trail = [...trail, ...(game.phase === 'play' ? game.balls.map(({ x, y }) => ({ x, y, life: 0 })) : [])].map((t) => ({ ...t, life: t.life + dt })).filter((t) => t.life < 0.16)
    },
    draw(ctx) {
      ctx.drawImage(soil, 0, 0, view.width, view.height)
      ctx.save()
      const { W, H, top, brickH, rows } = game
      ctx.beginPath(); ctx.rect(field.x, field.y, W * field.k, view.height); ctx.clip()
      ctx.translate(field.x, field.y); ctx.scale(field.k, field.k)
      if (shake && !calm) ctx.translate(Math.sin(time * 80) * 5 * shake, Math.cos(time * 67) * 4 * shake)
      const eased = 1 - (1 - reveal) ** 3
      if (reveal > 0) { const glow = ctx.createRadialGradient(W / 2, top + (rows * brickH) / 2, 10, W / 2, top + (rows * brickH) / 2, W * 0.6); glow.addColorStop(0, `rgba(255,211,77,${0.5 * eased})`); glow.addColorStop(1, 'rgba(255,211,77,0)'); ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H) }
      ctx.save(); ctx.translate(W / 2, top + (rows * brickH) / 2 + eased * 20); ctx.scale(1 + eased * 0.06, 1 + eased * 0.06)
      ctx.globalAlpha = 0.82 + 0.18 * eased; ctx.drawImage(plate, -(W - 28) / 2, (-rows * brickH) / 2, W - 28, rows * brickH); ctx.restore()
      for (const brick of game.bricks) { const sprite = spriteOf(brick), { x, y } = game.rect(brick); ctx.drawImage(sprite, x - 2, y - 2, sprite.w, sprite.h) }
      for (const t of trail) { ctx.fillStyle = `rgba(215,190,150,${0.3 * (1 - t.life / 0.16)})`; ctx.beginPath(); ctx.arc(t.x, t.y, BALL_R * (1 - t.life * 3), 0, TAU); ctx.fill() }
      for (const p of chunks) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle); ctx.fillStyle = p.color; ctx.beginPath(); ctx.moveTo(-p.r, -p.r * 0.6); ctx.lineTo(p.r * 0.7, -p.r); ctx.lineTo(p.r, p.r * 0.7); ctx.lineTo(-p.r * 0.6, p.r); ctx.fill(); ctx.restore() }
      for (const b of blasts) { const t = b.life / 0.4; ctx.fillStyle = `rgba(255,236,170,${1 - t})`; ctx.beginPath(); for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, r = (i % 2 ? 34 : 62) * (0.4 + t); ctx.lineTo(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r) } ctx.fill(); ctx.strokeStyle = `rgba(255,110,40,${1 - t})`; ctx.lineWidth = 8 * (1 - t); ctx.stroke() }
      for (const item of game.items) { ctx.save(); ctx.translate(item.x, item.y); ctx.rotate(Math.sin(time * 4 + item.id) * 0.2); drawItem(ctx, item.kind); ctx.restore() }
      drawPlank(ctx)
      game.balls.forEach((ball) => drawBall(ctx, ball))
      if (game.phase === 'ready' && !demo) { ctx.strokeStyle = '#ffe9b880'; ctx.lineWidth = 2.5; ctx.setLineDash([2, 10]); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(game.plank.x, game.plankY() - 24); ctx.lineTo(game.plank.x, game.plankY() - 110); ctx.stroke(); ctx.setLineDash([]) }
      ctx.textAlign = 'center'; ctx.lineJoin = 'round'
      for (const n of notes) { ctx.globalAlpha = Math.min(1, (1.1 - n.life) * 3); ctx.font = `${n.size}px ${FONT}`; ctx.strokeStyle = '#1d1310'; ctx.lineWidth = 7; ctx.strokeText(n.text, n.x, n.y - n.life * 30); ctx.fillStyle = n.color; ctx.fillText(n.text, n.x, n.y - n.life * 30) }
      ctx.restore()
    },
  }
}
