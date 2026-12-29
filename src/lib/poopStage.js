/** 그림일기 한 장. 크레파스 그림이 1초에 일곱 번 다시 그려지듯 떨린다. */
import { BIRDS, GROUND, H, PLAYER, UMBRELLA_TIME, WIRE, createPoopDodge, widthFor } from './poopDodge.js'
import { createSprites, paintPage } from './poopArt.js'
import { prefersCalm, seeded } from './arcadeStage.js'
import { localize } from './locale.js'

const FONT = '"Gaegu", "Apple SD Gothic Neo", sans-serif'
const TAU = Math.PI * 2

export function createPoopStage() {
  const calm = prefersCalm()
  let view = { width: 1, height: 1, dpr: 1 }, scale = 1, left = 0, unit = 1
  let game = null, mode = 'demo', sprites = null, page = null
  let time = 0, notes = [], bits = [], shake = 0, endAt = null, input = { direction: 0, target: null }, demoSeed = 1

  const reset = (random) => { game = createPoopDodge({ width: widthFor(view.width, view.height), random }); page = null; notes = []; bits = []; shake = 0; endAt = null }
  const fit = () => { scale = Math.min(view.width / game.width, view.height / H); left = (view.width - game.width * scale) / 2; unit = Math.min(2.5, scale * view.dpr) }
  const say = (text, x, y, color, size = 26) => { notes = [...notes.slice(-6), { text, x: Math.max(50, Math.min(game.width - 50, x)), y, color, size, life: 0 }] }

  function dodgeForDemo() {
    const threat = game.poops.filter((p) => Math.abs(p.x - game.player.x) < p.r + 40 && p.y > 200).sort((a, b) => b.y - a.y)[0]
    if (!threat) return { direction: 0, target: game.width / 2 + Math.sin(time * 0.7) * game.width * 0.3 }
    return { direction: threat.x > game.player.x ? -1 : 1, target: null }
  }

  function react(event) {
    if (event.type === 'close') say(localize('아슬아슬 +2', 'Close! +2'), event.x, PLAYER.top - 14, '#d8432f')
    if (event.type === 'pick' && event.kind === 'tissue') say('+10', event.x, event.y - 24, '#2f62c4', 32)
    if (event.type === 'pick' && event.kind === 'shirt') say(localize('새 옷!', 'Clean shirt!'), event.x, event.y - 24, '#2c7a35', 32)
    if (event.type === 'bounce') say('+2', event.x, event.y - 20, '#b26a00', 24)
    if (event.type === 'hit') { say(localize('으악!', 'Yuck!'), game.player.x, PLAYER.top - 26, '#7b4a1f', 44); shake = 1 }
    if (event.type === 'splat') {
      if (event.r > 40) shake = 1
      const amount = calm ? 3 : Math.min(16, 4 + event.r * 0.3)
      bits = [...bits, ...Array.from({ length: amount }, () => ({ x: event.x + (Math.random() - 0.5) * event.r, y: GROUND - 4, vx: (Math.random() - 0.5) * (120 + event.r * 7), vy: -90 - Math.random() * (90 + event.r * 6), r: 1.6 + Math.random() * (1.6 + event.r * 0.09), life: 0 }))].slice(-90)
    }
  }

  function stamp(ctx, frames, x, y, { flip = 1, sx = 1, sy = 1, turn = 0, alpha = 1, phase = 0 } = {}) {
    const image = frames[calm ? 0 : (Math.floor(time * 7) + phase) % frames.length]
    ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.scale(flip * sx, sy); ctx.globalAlpha = alpha
    ctx.drawImage(image, -image.ox, -image.oy, image.w, image.h)
    ctx.restore()
  }

  function drawBird(ctx, bird) {
    const strain = bird.state === 'strain', wired = bird.y > WIRE - 3 && bird.seat === WIRE
    const quiver = strain && !calm ? Math.sin(time * 60) * 2 : 0, bob = wired ? 0 : Math.sin(time * 3 + bird.id) * 5
    stamp(ctx, sprites[bird.kind], bird.x + quiver, bird.y + bob, { flip: bird.side, sx: strain ? 1.12 : 1, sy: strain ? 0.86 : 1, phase: bird.id, turn: wired || bird.seat !== WIRE ? 0 : bird.side * 0.25 })
    if (strain) { // 힘주는 표시와 떨어질 자리
      ctx.strokeStyle = '#d8432f'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'
      const top = bird.y + bob - ({ sparrow: 28, pigeon: 44, goat: 70, cow: 62, elephant: 92 }[bird.kind])
      for (const a of [-0.7, 0, 0.7]) { ctx.beginPath(); ctx.moveTo(bird.x + Math.sin(a) * 12, top - Math.cos(a) * 3); ctx.lineTo(bird.x + Math.sin(a) * 23, top - Math.cos(a) * 13); ctx.stroke() }
      const { r } = BIRDS[bird.kind], wide = bird.kind === 'goat' ? 54 : r
      ctx.globalAlpha = 0.24; ctx.fillStyle = '#4b2f16'; ctx.beginPath(); ctx.ellipse(bird.x, GROUND, wide * 1.15, 5 + r * 0.12, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1
    }
  }

  function drawKid(ctx) {
    const { player } = game, moving = Math.abs(player.vx) > 40, blink = game.time < player.safeUntil && !game.over
    const hurt = game.over || game.time < player.safeUntil - 1.1
    const pose = hurt ? 'hit' : moving ? (Math.floor(player.stride / 26) % 2 ? 'a' : 'b') : 'stand'
    const hop = moving && !calm ? Math.abs(Math.sin((player.stride / 26) * Math.PI)) * 4 : 0
    stamp(ctx, sprites.kid[pose], player.x, GROUND + 2 - hop, { flip: player.facing, turn: game.over ? 0 : player.vx / 3600, alpha: blink && Math.floor(time * 12) % 2 ? 0.45 : 1 })
    if (hurt) stamp(ctx, sprites.poops[game.killer ?? 'pigeon'], player.x, GROUND - 74, { sx: game.killer === 'elephant' ? 0.7 : game.killer === 'goat' ? 1.6 : 1, sy: game.killer === 'elephant' ? 0.7 : game.killer === 'goat' ? 1.6 : 1 })
    const left = player.umbrellaUntil - game.time
    if (left > 0 && (left > 1.4 || Math.floor(time * 10) % 2)) stamp(ctx, sprites.umbrella, player.x + player.facing * 6, GROUND - 44 - hop, { flip: player.facing })
  }

  return {
    fonts: [['700 20px "Gaegu"', '아슬아슬새옷!으악+0123456789 Close!YuckCleanshirt']],
    setInput(patch) { input = { ...input, ...patch } },
    toField: (clientX, rect) => (clientX - rect.left - left) / scale,
    game: () => game,
    layout(next) {
      view = next
      if (!game || mode === 'demo') reset(seeded(demoSeed++))
      else if (Math.abs(widthFor(view.width, view.height) / game.width - 1) > 0.2) { game.reshape(widthFor(view.width, view.height)); input = { ...input, target: null } }
      fit()
      sprites = createSprites(unit); page = paintPage(game.width, unit)
    },
    start() { mode = 'play'; reset(); fit(); page = paintPage(game.width, unit); input = { direction: 0, target: null } },
    step(dt) {
      time += dt
      const events = game.step(dt, mode === 'demo' ? dodgeForDemo() : input)
      events.forEach(react)
      if (mode === 'demo') { if (game.over) { reset(seeded(demoSeed++)); fit(); page = paintPage(game.width, unit) } return [] }
      if (game.over && endAt === null) endAt = time + 1.5
      if (game.over && time >= endAt) { endAt = Infinity; events.push({ type: 'ended' }) }
      return events
    },
    animate(dt) {
      shake = Math.max(0, shake - dt * 3)
      notes = notes.map((n) => ({ ...n, life: n.life + dt })).filter((n) => n.life < 1)
      bits = bits.map((b) => ({ ...b, x: b.x + b.vx * dt, y: b.y + b.vy * dt, vy: b.vy + 900 * dt, life: b.life + dt })).filter((b) => b.y < GROUND + 26)
    },
    draw(ctx) {
      ctx.fillStyle = '#fffefa'; ctx.fillRect(0, 0, view.width, view.height)
      ctx.save()
      ctx.translate(left, 0); ctx.scale(scale, scale)
      ctx.beginPath(); ctx.rect(0, 0, game.width, H); ctx.clip()
      ctx.fillStyle = '#fffefa'; ctx.fillRect(0, 0, game.width, H)
      if (shake > 0 && !calm) ctx.translate(Math.sin(time * 70) * 6 * shake, Math.cos(time * 61) * 4 * shake)
      ctx.drawImage(page, 0, 0, game.width, H)
      for (const puddle of game.puddles) stamp(ctx, sprites.splat, puddle.x, GROUND + 3, { sx: puddle.r / 22, sy: 0.7 + puddle.r / 60, alpha: Math.min(1, (puddle.until - game.time) * 1.5), phase: puddle.id })
      game.birds.forEach((bird) => drawBird(ctx, bird))
      for (const item of game.items) {
        const falling = item.landedAt === null, blink = !falling && game.time - item.landedAt > 2.6 && Math.floor(time * 8) % 2
        if (!blink) stamp(ctx, sprites[item.kind], item.x, item.y, { sx: item.kind === 'umbrella' ? 0.62 : 1.15, sy: item.kind === 'umbrella' ? 0.62 : 1.15, turn: falling ? Math.sin(time * 3 + item.id) * 0.25 : 0, phase: item.id })
      }
      drawKid(ctx)
      for (const poop of game.poops) stamp(ctx, sprites.poops[poop.kind], poop.x, poop.y, { turn: poop.bounced ? time * 9 : Math.sin(time * 6 + poop.spin) * 0.14, phase: poop.id })
      ctx.fillStyle = '#8a5426'; for (const b of bits) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill() }
      const cover = game.player.umbrellaUntil - game.time
      if (cover > 0) { ctx.fillStyle = '#2e273030'; ctx.fillRect(game.player.x - 26, GROUND + 12, 52, 6); ctx.fillStyle = '#e09a12'; ctx.fillRect(game.player.x - 26, GROUND + 12, (52 * cover) / UMBRELLA_TIME, 6) }
      ctx.textAlign = 'center'; ctx.lineJoin = 'round'
      for (const n of notes) { ctx.globalAlpha = Math.min(1, (1 - n.life) * 3); ctx.font = `700 ${n.size}px ${FONT}`; ctx.strokeStyle = '#fffefa'; ctx.lineWidth = 6; ctx.strokeText(n.text, n.x, n.y - n.life * 30); ctx.fillStyle = n.color; ctx.fillText(n.text, n.x, n.y - n.life * 30) }
      ctx.restore()
    },
  }
}
