/** 신기전 전투 화면: 병풍 앞에서 이무기가 꿈틀거리고, 맞은 마디는 불꽃놀이가 된다. */
import { CART_Y, H, STAGES, createHunt, widthFor } from './missileShoot.js'
import { INK, createImugiSprites, drawCart, drawHuntItem, paintScreen } from './huntArt.js'
import { prefersCalm, seeded } from './arcadeStage.js'
import { localize } from './locale.js'

const TAU = Math.PI * 2, FONT = '"Song Myung", "Apple SD Gothic Neo", serif'
const SPARKS = ['#ffd75e', '#ff7a4d', '#7fe0c4', '#8ec8ff', '#ffb3d1', '#ffffff']
export const HUNT_ITEMS = { power: localize('화약 듬뿍', 'More powder'), spread: localize('화살 더 많이', 'More arrows'), bomb: localize('대신기전 +1', 'Big rocket +1'), shield: localize('방패', 'Shield'), heart: localize('목숨 +1', 'Life +1') }

export function createHuntStage() {
  const calm = prefersCalm()
  let view = { width: 1, height: 1, dpr: 1 }, k = 1, left = 0, unit = 1, span = 1
  let game = null, demo = true, demoStage = 0, screen = null, sprites = null
  let time = 0, sparks = [], notes = [], smoke = [], waves = [], shake = 0, flash = 0, roll = 0, recoil = 0, endAt = null, input = { direction: 0, target: null }, finale = 0

  /** 세로 화면은 엄지와 대신기전 단추가 놓일 자리를 아래에 남긴다. */
  const room = () => (view.width < view.height ? view.height - 64 : view.height)
  const fit = () => {
    k = Math.min(view.width / game.width, room() / H); left = (view.width - game.width * k) / 2; unit = Math.min(2.6, k * view.dpr)
    span = Math.max(game.width, view.width / k) // 병풍은 싸움터보다 넓어도 화면 끝까지 편다.
    screen = paintScreen(span, Math.max(H, view.height / k), Math.min(2, unit))
    sprites = createImugiSprites(game.stage, STAGES[game.stage].look, unit)
  }
  const load = (stage, options) => { game = createHunt(stage, { width: widthFor(view.width, room()), ...options }); sparks = []; notes = []; smoke = []; waves = []; shake = 0; flash = 0; endAt = null; finale = 0; fit() }
  const say = (text, x, y, size, color) => { notes = [...notes.slice(-9), { text, x: Math.max(50, Math.min(game.width - 50, x)), y: Math.max(40, y), size, color, life: 0 }] }

  /** 국화꽃처럼 둥글게 퍼지는 불꽃 */
  function firework(x, y, amount, power, color = SPARKS[Math.floor(Math.random() * SPARKS.length)]) {
    const count = calm ? Math.ceil(amount / 4) : amount
    sparks = [...sparks, ...Array.from({ length: count }, (_, i) => { const a = (i / count) * TAU + Math.random() * 0.2, v = power * (i % 3 ? 1 : 0.6) * (0.85 + Math.random() * 0.3); return { x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: i % 4 ? color : '#fff3c4', life: 0, span: 0.55 + Math.random() * 0.45 } })].slice(-420)
  }
  function react(event) {
    if (event.type === 'shoot') recoil = 4
    if (event.type === 'hit' || event.type === 'spark') firework(event.x, event.y + 12, 4, 110, event.type === 'spark' ? '#cfd8e6' : '#ffd75e')
    if (event.type === 'burst') { firework(event.x, event.y, event.kind === 'fire' ? 44 : 26, event.kind === 'fire' ? 330 : 210); if (event.kind === 'fire') { shake = 0.7; waves = [...waves, { x: event.x, y: event.y, life: 0, r: 70 }] } if (event.combo > 2) say(localize(`${event.combo}연발!`, `${event.combo} chain!`), event.x, event.y - 24, 24 + Math.min(14, event.combo), '#ffd75e') }
    if (event.type === 'snuff') firework(event.x, event.y, 8, 120, '#ff7a4d')
    if (event.type === 'rage') { shake = 1; say(localize('머리만 남았다!', 'Only the head is left!'), game.width / 2, 300, 36, '#ffd75e') }
    if (event.type === 'boom') { flash = 1; shake = 1; waves = [...waves, { x: event.x, y: event.y, life: 0, r: game.width * 0.6 }]; for (const c of SPARKS) firework(event.x, event.y, 26, 240 + Math.random() * 320, c) }
    if (event.type === 'headdown') { shake = 1; for (const c of SPARKS) firework(event.x, event.y, 22, 160 + Math.random() * 280, c) }
    if (event.type === 'item') say(HUNT_ITEMS[event.kind], event.x, CART_Y - 72, 26, '#fffdf0')
    if (event.type === 'hurt' || event.type === 'guard') { shake = 1; firework(game.cart.x, CART_Y - 10, 22, 200, event.type === 'guard' ? '#8ec8ff' : '#ff7a4d') }
  }
  function pilot() { // 표지 뒤의 시범 사격
    const target = game.snakes.flatMap((snake) => (snake.segments.length ? snake.segments : [snake])).filter((part) => part.x > 0 && part.x < game.width).sort((a, b) => b.y - a.y)[0]
    return { direction: 0, target: target ? target.x : game.width / 2 }
  }

  function drawSnake(ctx, snake) {
    if (snake.state === 'gone') return
    const put = (sprite, part, size, sx = 1) => { ctx.save(); ctx.translate(part.x, part.y); const back = Math.cos(part.angle) < 0; ctx.scale(back ? -1 : 1, 1); ctx.rotate(back ? Math.PI - part.angle : part.angle); ctx.scale(sx, sx); ctx.drawImage(sprite, -size / 2, -size / 2, size, size); ctx.restore() }
    const count = snake.segments.length
    for (let i = count - 1; i >= 0; i--) {
      const part = snake.segments[i]
      if (part.x < -40 || part.x > game.width + 40) continue
      const size = Math.max(0.74, 1.06 - i * 0.016) * (part.kind === 'pearl' && !calm ? 1 + Math.sin(time * 6 + i) * 0.03 : 1)
      if (part.kind === 'pearl') { ctx.fillStyle = `rgba(150,230,255,${0.22 + Math.sin(time * 5 + i) * 0.08})`; ctx.beginPath(); ctx.arc(part.x, part.y, 29, 0, TAU); ctx.fill() }
      put(sprites.segments[part.kind], part, 72, size)
      const worn = 1 - part.hp / part.max
      if (worn > 0) { // 다친 만큼 금이 간다.
        ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath()
        for (let c = 0; c < Math.ceil(worn * 4); c++) { const a = c * 1.9 + i; ctx.moveTo(part.x + Math.cos(a) * 4, part.y + Math.sin(a) * 4); ctx.lineTo(part.x + Math.cos(a + 0.35) * 10, part.y + Math.sin(a + 0.35) * 10); ctx.lineTo(part.x + Math.cos(a) * 17, part.y + Math.sin(a) * 17) }
        ctx.stroke()
      }
      if (game.time - part.hit < 0.07) { ctx.fillStyle = '#ffffffb0'; ctx.beginPath(); ctx.arc(part.x, part.y, 19 * size, 0, TAU); ctx.fill() }
    }
    const mood = snake.aiming ? 'aim' : snake.state === 'rage' ? 'rage' : 'calm', quake = snake.aiming && !calm ? Math.sin(time * 70) * 1.6 : 0
    put(sprites.heads[mood], { ...snake, x: snake.x + quake }, 132, snake.state === 'rage' ? 1.28 : 1.06)
    if (game.time - snake.head.hit < 0.07) { ctx.fillStyle = '#ffffff90'; ctx.beginPath(); ctx.arc(snake.x, snake.y - 4, 36, 0, TAU); ctx.fill() }
    if (snake.state === 'rage') { const w = 76; ctx.fillStyle = INK; ctx.fillRect(snake.x - w / 2 - 2, snake.y - 66, w + 4, 10); ctx.fillStyle = '#d63a2b'; ctx.fillRect(snake.x - w / 2, snake.y - 64, w * Math.max(0, snake.head.hp / snake.head.max), 6) }
  }

  function drawArrow(ctx, arrow) {
    ctx.save(); ctx.translate(arrow.x, arrow.y); ctx.rotate(Math.atan2(arrow.vx, -arrow.vy))
    const flame = 14 + game.power * 4 + Math.sin(time * 90 + arrow.id) * 4
    ctx.fillStyle = '#ff7a2bb0'; ctx.beginPath(); ctx.moveTo(-3.4, 8); ctx.quadraticCurveTo(0, 14 + flame * 1.5, 3.4, 8); ctx.fill()
    ctx.fillStyle = '#ffe58a'; ctx.beginPath(); ctx.moveTo(-1.8, 8); ctx.quadraticCurveTo(0, 8 + flame, 1.8, 8); ctx.fill()
    ctx.fillStyle = '#f3e7c2'; ctx.fillRect(-1.1, -12, 2.2, 24); ctx.fillStyle = ['#c98f4e', '#d63a2b', '#2e6796', '#7f4fa8', '#e0b454'][game.power - 1]; ctx.fillRect(-2.6, -2, 5.2, 9)
    ctx.fillStyle = '#eef3f7'; ctx.beginPath(); ctx.moveTo(-3.4, -11); ctx.lineTo(0, -19); ctx.lineTo(3.4, -11); ctx.fill()
    ctx.restore()
  }
  function drawRocket(ctx, rocket) {
    ctx.save(); ctx.translate(rocket.x, rocket.y); ctx.scale(1.5, 1.5)
    ctx.fillStyle = '#ff9a3d'; ctx.beginPath(); ctx.moveTo(-8, 20); ctx.quadraticCurveTo(0, 66 + Math.sin(time * 80) * 10, 8, 20); ctx.fill(); ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.moveTo(-4, 20); ctx.quadraticCurveTo(0, 44, 4, 20); ctx.fill()
    ctx.fillStyle = INK; ctx.fillRect(-9, -22, 18, 44); ctx.fillStyle = '#b7322a'; ctx.fillRect(-7, -20, 14, 40); ctx.fillStyle = '#e0b454'; ctx.fillRect(-7, -10, 14, 4); ctx.fillRect(-7, 8, 14, 4); ctx.fillStyle = '#eef3f7'; ctx.beginPath(); ctx.moveTo(-10, -21); ctx.lineTo(0, -42); ctx.lineTo(10, -21); ctx.fill()
    ctx.restore()
  }

  return {
    fonts: [[`20px ${FONT.split(',')[0]}`, Object.values(HUNT_ITEMS).join('') + '연발!머리만남았다0123456789 chainOnlytheheadisleft']],
    game: () => game,
    setInput(patch) { input = { ...input, ...patch } },
    toField: (clientX, rect) => (clientX - rect.left - left) / k,
    layout(next) { view = next; if (!game || demo) load(demoStage, { random: seeded(2) }); else { const next = widthFor(view.width, room()); if (Math.abs(next / game.width - 1) > 0.2) { game.reshape(next); input = { ...input, target: null } } fit() } },
    start(stage, carry) { demo = false; input = { direction: 0, target: null }; load(stage, { carry }) },
    demo() { demo = true; load(demoStage, { random: seeded(3) }) },
    step(dt) {
      time += dt
      const events = game.step(dt, demo ? pilot() : input)
      events.forEach(react)
      if (demo) { if (game.phase !== 'play') { if (endAt === null) endAt = time + 2; else if (time > endAt) { demoStage = (demoStage + 1) % STAGES.length; load(demoStage, { random: seeded(demoStage), carry: { power: 2, spread: 2 } }) } } return [] }
      if (game.phase !== 'play' && endAt === null) endAt = time + (game.phase === 'clear' ? 2.3 : 1.2)
      if (endAt !== null && time >= endAt) { endAt = Infinity; events.push({ type: 'ended', won: game.phase === 'clear' }) }
      return events
    },
    animate(dt) {
      shake = Math.max(0, shake - dt * 3); flash = Math.max(0, flash - dt * 2.6); recoil = Math.max(0, recoil - dt * 40); roll += (game.cart.vx * dt) / 14
      if (game.phase === 'clear' && time > finale) { finale = time + 0.28; firework(60 + Math.random() * (game.width - 120), 90 + Math.random() * 240, 40, 180 + Math.random() * 160) }
      sparks = sparks.map((s) => ({ ...s, px: s.x, py: s.y, x: s.x + s.vx * dt, y: s.y + s.vy * dt, vx: s.vx * (1 - 2.4 * dt), vy: s.vy * (1 - 2.4 * dt) + 170 * dt, life: s.life + dt })).filter((s) => s.life < s.span)
      if (!calm) { smoke = [...smoke, ...game.arrows.map((a) => ({ x: a.x, y: a.y + 18, r: 2.5, life: 0 })), ...(game.rocket ? [{ x: game.rocket.x, y: game.rocket.y + 60, r: 9, life: 0 }] : [])].map((s) => ({ ...s, r: s.r + dt * 9, life: s.life + dt })).filter((s) => s.life < 0.35).slice(-160) }
      notes = notes.map((n) => ({ ...n, life: n.life + dt })).filter((n) => n.life < 1.1)
      waves = waves.map((w) => ({ ...w, life: w.life + dt })).filter((w) => w.life < 0.5)
    },
    draw(ctx) {
      ctx.fillStyle = '#132a4c'; ctx.fillRect(0, 0, view.width, view.height)
      ctx.save(); ctx.translate(left, 0); ctx.scale(k, k)
      if (shake && !calm) ctx.translate(Math.sin(time * 77) * 6 * shake, Math.cos(time * 63) * 5 * shake)
      ctx.drawImage(screen, (game.width - span) / 2, 0, span, screen.height / Math.min(2, unit))
      for (const s of smoke) { ctx.fillStyle = `rgba(240,236,220,${0.26 * (1 - s.life / 0.35)})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill() }
      game.snakes.forEach((snake) => drawSnake(ctx, snake))
      game.arrows.forEach((arrow) => drawArrow(ctx, arrow))
      if (game.rocket) drawRocket(ctx, game.rocket)
      for (const fire of game.fires) { const wob = 1 + Math.sin(time * 26 + fire.id) * 0.1; ctx.fillStyle = '#ff5a2a55'; ctx.beginPath(); ctx.arc(fire.x, fire.y, 17 * wob, 0, TAU); ctx.fill(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(fire.x, fire.y, 12, 0, TAU); ctx.fill(); ctx.fillStyle = '#e8481f'; ctx.beginPath(); ctx.arc(fire.x, fire.y, 10, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.arc(fire.x, fire.y, 5.6 * wob, 0, TAU); ctx.fill() }
      for (const item of game.items) if (item.age < 3.2 || Math.floor(time * 9) % 2 || !item.age) { ctx.save(); ctx.translate(item.x, item.y); ctx.rotate(Math.sin(time * 3 + item.sway) * 0.16); drawHuntItem(ctx, item.kind); ctx.restore() }
      const { cart } = game
      if (game.phase !== 'lost' && (game.time > cart.safeUntil || Math.floor(time * 13) % 2)) { ctx.save(); ctx.translate(cart.x, CART_Y); drawCart(ctx, { roll, lean: Math.max(-0.1, Math.min(0.1, cart.vx / 4200)), recoil, shield: game.shield, time }); ctx.restore() }
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'
      for (const s of sparks) { ctx.globalAlpha = 1 - (s.life / s.span) ** 2; ctx.strokeStyle = s.color; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(s.x - s.vx * 0.045, s.y - s.vy * 0.045); ctx.lineTo(s.x, s.y); ctx.stroke() }
      ctx.globalAlpha = 1
      for (const w of waves) { const t = w.life / 0.5; ctx.strokeStyle = `rgba(255,225,140,${1 - t})`; ctx.lineWidth = 16 * (1 - t); ctx.beginPath(); ctx.arc(w.x, w.y, w.r * (0.2 + t * 0.8), 0, TAU); ctx.stroke() }
      ctx.globalCompositeOperation = 'source-over'
      ctx.textAlign = 'center'; ctx.lineJoin = 'round'
      for (const n of notes) { ctx.globalAlpha = Math.min(1, (1.1 - n.life) * 3); ctx.font = `${n.size}px ${FONT}`; ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.strokeText(n.text, n.x, n.y - n.life * 26); ctx.fillStyle = n.color; ctx.fillText(n.text, n.x, n.y - n.life * 26) }
      ctx.globalAlpha = 1
      ctx.restore()
      if (flash > 0) { ctx.fillStyle = `rgba(255,243,196,${flash * (calm ? 0.2 : 0.55)})`; ctx.fillRect(0, 0, view.width, view.height) }
    },
  }
}
