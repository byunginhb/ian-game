/** 바느질한 밤하늘. 실의 팽팽함, 꼬리에 매달린 별, 완성될 때 피어나는 펠트 그림. */
import { SKIES, createRescue, fieldFor } from './starRescue.js'
import { STAR_COLORS, THREAD, chalkFigure, drawButton, drawHole, drawMoth, drawShip, drawStar, paintCloth, paintFigure, stitch } from './feltArt.js'
import { canvasOf, prefersCalm } from './arcadeStage.js'
import { createPilot } from './rescuePilot.js'
import { localize } from './locale.js'

const TAU = Math.PI * 2, FONT = '"Jua", "Apple SD Gothic Neo", sans-serif', TOP = 62

export function createRescueStage() {
  const calm = prefersCalm()
  let view = { width: 1, height: 1, dpr: 1 }, k = 1, left = 0, top = 0
  let game = null, demo = true, demoMission = 0, cloth = null, figure = null, hold = false, pilot = createPilot()
  let time = 0, bits = [], notes = [], rings = [], heading = -Math.PI / 2, shake = 0, reveal = 0, doneAt = null, ended = false

  const fieldOf = () => fieldFor(view.width, Math.max(180, view.height - TOP))
  const load = (mission) => { game = createRescue(mission, { ...fieldOf(), seed: demo ? mission * 13 + 5 : undefined }); bits = []; notes = []; rings = []; shake = 0; reveal = 0; doneAt = null; ended = false; hold = false; pilot = createPilot(); fit() }
  function fit() {
    k = Math.min((view.width - 8) / game.W, (view.height - TOP - 6) / game.H)
    left = (view.width - game.W * k) / 2; top = TOP + (view.height - TOP - 6 - game.H * k) / 2
    cloth = paintCloth(view.width, view.height, Math.min(1.5, view.dpr), { x: left, y: top, w: game.W * k, h: game.H * k })
    figure = paintFigure(game.mission, game.W, game.H, game.sky, Math.min(2, k * view.dpr))
  }
  /** 매 프레임 바느질까지 다시 그리면 휴대폰이 힘들다. 크기마다 한 번만 그려 두고 붙인다. */
  let stamps = new Map(), stampUnit = 1
  function stamp(ctx, name, size, paint, scale = 1) {
    if (stampUnit !== k * view.dpr) { stampUnit = k * view.dpr; stamps = new Map() }
    if (!stamps.has(name)) { const image = canvasOf(size * stampUnit, size * stampUnit), c = image.getContext('2d'); c.scale(stampUnit, stampUnit); c.translate(size / 2, size / 2); paint(c); stamps.set(name, image) }
    const wide = size * scale
    ctx.drawImage(stamps.get(name), -wide / 2, -wide / 2, wide, wide)
  }
  const glow = (c, r, from, color) => { const light = c.createRadialGradient(0, 0, from, 0, 0, r); light.addColorStop(0, `${color}`); light.addColorStop(1, '#fff3c400'); c.fillStyle = light; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill() }
  const stampStar = (ctx, look, mood, blink, scale = 1) => stamp(ctx, `star${look}${mood}${blink}`, 64, (c) => drawStar(c, look, 17, mood, blink), scale)
  const say = (text, x, y, color, size = 28) => { notes = [...notes.slice(-5), { text, x: Math.max(70, Math.min(game.W - 70, x)), y: Math.max(40, y), color, size, life: 0 }] }
  const fluff = (x, y, colors, amount, power) => { bits = [...bits, ...Array.from({ length: calm ? 3 : amount }, (_, i) => { const a = Math.random() * TAU, v = power * (0.3 + Math.random() * 0.7); return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, turn: Math.random() * TAU, long: 5 + Math.random() * 8, color: colors[i % colors.length], life: 0, span: 0.5 + Math.random() * 0.5 } })].slice(-160) }

  function react(event) {
    if (event.type === 'hook') rings = [...rings, { x: event.x, y: event.y, life: 0 }]
    if (event.type === 'pick') { fluff(event.x, event.y, STAR_COLORS, 8, 130); if (event.count > 1) say(localize(`별 ${event.count}개`, `${event.count} stars`), event.x, event.y - 30, '#fff3c4', 26) }
    if (event.type === 'sew') { fluff(event.x, event.y, [THREAD, '#f2b632'], 14, 170); rings = [...rings, { x: event.x, y: event.y, life: 0, big: true }] }
    if (event.type === 'hurt') { shake = 1; fluff(event.x, event.y, ['#d94f45', THREAD, '#8a9be0'], 20, 240); say(localize('으앗!', 'Ouch!'), event.x, event.y - 34, '#ff9d8a', 34) }
    if (event.type === 'complete') { for (const slot of game.slots) fluff(slot.x, slot.y, STAR_COLORS, 14, 230) }
  }

  function drawRope(ctx) {
    const { ship, rope } = game, target = rope?.anchor ?? null
    if (target) {
      const wrap = [[target.x, target.y]], dx = ship.x - target.x, dy = ship.y - target.y, gap = Math.hypot(dx, dy) || 1
      ctx.strokeStyle = '#0a103080'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(target.x + 2, target.y + 3); ctx.lineTo(ship.x + 2, ship.y + 3); ctx.stroke()
      ctx.strokeStyle = THREAD; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(...wrap[0]); ctx.lineTo(ship.x, ship.y); ctx.stroke()
      ctx.lineWidth = 2; for (const r of [23.5, 26]) { ctx.beginPath(); ctx.arc(target.x, target.y, r, Math.atan2(dy, dx) - 0.2, Math.atan2(dy, dx) + 5.4); ctx.stroke() }
      if (game.phase === 'fly' && !calm) { ctx.strokeStyle = '#f6ecd21c'; ctx.setLineDash([4, 9]); ctx.beginPath(); ctx.arc(target.x, target.y, Math.max(gap, 30), 0, TAU); ctx.stroke(); ctx.setLineDash([]) }
    } else if (game.phase === 'fly') { // 누르면 걸릴 단추를 미리 알려 준다.
      const next = game.target()
      if (next) { ctx.strokeStyle = '#f6ecd270'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.setLineDash([2, 10]); ctx.beginPath(); ctx.moveTo(ship.x, ship.y); ctx.lineTo(next.x, next.y); ctx.stroke(); ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(next.x, next.y, 29 + (calm ? 0 : Math.sin(time * 7) * 2), 0, TAU); ctx.stroke(); ctx.setLineDash([]) }
    }
  }

  function drawSky(ctx) {
    const { slots, sky, mission } = game, open = 1 - (1 - reveal) ** 3
    if (reveal < 1) { ctx.globalAlpha = 1 - open; chalkFigure(ctx, mission, sky); ctx.globalAlpha = 1 }
    if (reveal > 0) { ctx.save(); ctx.translate(game.W / 2, game.H / 2); ctx.scale(0.86 + 0.14 * open, 0.86 + 0.14 * open); ctx.globalAlpha = open; ctx.drawImage(figure, -game.W / 2, -game.H / 2, game.W, game.H); ctx.restore() }
    for (const [a, b] of SKIES[mission].lines) {
      const from = slots[a], to = slots[b]
      if (from.star && to.star) {
        const t = Math.min(1, Math.max(0, (game.time - Math.max(from.at, to.at) - 0.25) / 0.4)), [p, q] = from.at > to.at ? [from, to] : [to, from]
        if (t > 0) stitch(ctx, [[p.x, p.y], [p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t]], { width: 4, dash: [13, 7] })
      } else { ctx.strokeStyle = '#c8d3f24d'; ctx.lineWidth = 2; ctx.setLineDash([2, 9]); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke(); ctx.setLineDash([]) }
    }
    for (const slot of slots) {
      const near = game.tail.length && !slot.star
      if (!slot.star) {
        ctx.save(); ctx.translate(slot.x, slot.y); if (near && !calm) { const s = 1 + Math.sin(time * 6 + slot.id) * 0.09; ctx.scale(s, s) }
        ctx.fillStyle = near ? '#f2b63230' : '#0d153866'; ctx.strokeStyle = near ? '#ffd968' : '#c8d3f2a0'; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.setLineDash([5, 5])
        ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * TAU, r = i % 2 ? 10.5 : 20; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore()
      } else {
        const t = Math.min(1, (game.time - slot.at) / 0.3), ease = game.phase === 'complete' ? 1 : t * (2 - t), { star } = slot
        ctx.save(); ctx.translate(star.fromX + (slot.x - star.fromX) * ease, star.fromY + (slot.y - star.fromY) * ease); ctx.rotate((1 - ease) * 5)
        const pop = t < 1 ? 1 : 1 + Math.max(0, 0.35 - (game.time - slot.at - 0.3)) * 0.9; ctx.scale(pop, pop)
        stamp(ctx, 'shine', 76, (c) => glow(c, 36, 6, '#fff3c466')); stampStar(ctx, star.look, 'proud', (time + slot.id * 0.7) % 4 < 0.13); ctx.restore()
      }
    }
  }

  function drawStars(ctx) {
    const { tail, ship } = game
    if (tail.length) { ctx.strokeStyle = THREAD; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(ship.x, ship.y); for (const star of tail) ctx.lineTo(star.x, star.y); ctx.stroke() }
    for (const star of game.stars) {
      if (star.state === 'sewn') continue
      const lost = star.state === 'lost'
      ctx.save(); ctx.translate(star.x, star.y + (lost && !calm ? Math.sin(star.drift * 2) * 4 : 0)); ctx.rotate(lost ? Math.sin(star.drift * 1.3) * 0.2 : Math.sin(time * 9 + star.id) * 0.2)
      if (lost) stamp(ctx, 'dim', 76, (c) => glow(c, 34, 4, '#fff3c44d'))
      stampStar(ctx, star.look, lost ? 'sleep' : 'awake', false, 14 / 17)
      ctx.restore()
      if (lost && !calm) { const t = (time * 0.5 + star.id * 0.37) % 1; ctx.globalAlpha = Math.sin(t * Math.PI) * 0.85; ctx.save(); ctx.translate(star.x + 20 + t * 9, star.y - 16 - t * 17); stamp(ctx, 'z', 30, (c) => { c.fillStyle = '#dfe6ff'; c.font = `17px ${FONT}`; c.textAlign = 'center'; c.fillText('z', 0, 5) }, 0.7 + t * 0.4); ctx.restore(); ctx.globalAlpha = 1 }
    }
  }

  return {
    fonts: [[`20px ${FONT.split(',')[0]}`, '별개으앗!z0123456789 starsOuch']],
    game: () => game,
    hold(value) { hold = value },
    layout(next) { view = next; if (!game || demo) load(demoMission); else { const next = fieldOf(); if (Math.abs(next.W / game.W - 1) > 0.2) game.reshape(next); fit() } },
    start(mission) { demo = false; load(mission) },
    demo(mission = 0) { demo = true; demoMission = mission; load(mission) },
    step(dt) {
      time += dt
      const events = game.step(dt, demo ? pilot(game, dt) || game.phase === 'parked' : hold)
      events.forEach(react)
      if (['complete', 'failed'].includes(game.phase) && doneAt === null) doneAt = time
      if (demo) { if (doneAt !== null && time - doneAt > 4) { demoMission = (demoMission + 1) % SKIES.length; load(demoMission) } return [] }
      if (doneAt !== null && !ended && time - doneAt > (game.phase === 'complete' ? 2.6 : 1.1)) { ended = true; events.push({ type: 'ended', won: game.phase === 'complete' }) }
      return events
    },
    animate(dt) {
      const { ship } = game, want = Math.atan2(ship.vy, ship.vx)
      heading += Math.atan2(Math.sin(want - heading), Math.cos(want - heading)) * Math.min(1, dt * 14)
      shake = Math.max(0, shake - dt * 3)
      if (game.phase === 'complete' && time - doneAt > 0.7) reveal = Math.min(1, reveal + dt / 0.8)
      bits = bits.map((b) => ({ ...b, x: b.x + b.vx * dt, y: b.y + b.vy * dt, vx: b.vx * (1 - 2.6 * dt), vy: b.vy * (1 - 2.6 * dt), turn: b.turn + dt * 3, life: b.life + dt })).filter((b) => b.life < b.span)
      notes = notes.map((n) => ({ ...n, life: n.life + dt })).filter((n) => n.life < 1)
      rings = rings.map((r) => ({ ...r, life: r.life + dt })).filter((r) => r.life < 0.45)
    },
    draw(ctx) {
      ctx.drawImage(cloth, 0, 0, view.width, view.height)
      ctx.save()
      if (!demo && reveal > 0) { // 완성된 그림이 결과 카드 옆(세로 화면은 위)으로 비켜난다.
        const t = 1 - (1 - reveal) ** 3, wide = view.width > view.height, shrink = 1 - t * (wide ? 0.3 : 0.42)
        ctx.translate(view.width / 2 - (wide ? view.width * 0.21 * t : 0), (view.height / 2) * (1 - (wide ? 0 : 0.42 * t))); ctx.scale(shrink, shrink); ctx.translate(-view.width / 2, -view.height / 2)
      }
      ctx.translate(left, top); ctx.scale(k, k)
      if (shake && !calm) ctx.translate(Math.sin(time * 74) * 5 * shake, Math.cos(time * 61) * 4 * shake)
      const { ship } = game
      const at = (thing, paint) => { ctx.save(); ctx.translate(thing.x, thing.y); paint(); ctx.restore() }
      const fade = 1 - reveal
      ctx.globalAlpha = Math.max(0.001, fade); game.holes.forEach((hole) => at(hole, () => { ctx.rotate(calm ? 0 : time * -0.5); stamp(ctx, 'hole', 96, drawHole) })); ctx.globalAlpha = 1
      drawSky(ctx)
      for (const r of rings) { const t = r.life / 0.45; ctx.strokeStyle = `rgba(246,236,210,${1 - t})`; ctx.lineWidth = 3; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.arc(r.x, r.y, 24 + t * (r.big ? 60 : 26), 0, TAU); ctx.stroke(); ctx.setLineDash([]) }
      ctx.globalAlpha = Math.max(0.001, fade); game.buttons.forEach((button) => at(button, () => stamp(ctx, `button${button.look}`, 54, (c) => drawButton(c, button.look)))); ctx.globalAlpha = 1
      drawRope(ctx); drawStars(ctx)
      ctx.globalAlpha = Math.max(0.001, fade); game.moths.forEach((moth) => at(moth, () => { ctx.rotate(Math.cos(moth.t) * 0.3); drawMoth(ctx, time, moth.id, calm) })); ctx.globalAlpha = 1
      if (game.phase !== 'failed' && (game.time > ship.safeUntil || Math.floor(time * 12) % 2)) at(ship, () => { ctx.rotate(heading); drawShip(ctx, time, calm) })
      for (const b of bits) { ctx.globalAlpha = 1 - b.life / b.span; ctx.strokeStyle = b.color; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.x - Math.cos(b.turn) * b.long * 0.5, b.y - Math.sin(b.turn) * b.long * 0.5); ctx.quadraticCurveTo(b.x + 3, b.y - 3, b.x + Math.cos(b.turn) * b.long * 0.5, b.y + Math.sin(b.turn) * b.long * 0.5); ctx.stroke() }
      ctx.textAlign = 'center'; ctx.lineJoin = 'round'
      for (const n of notes) { ctx.globalAlpha = Math.min(1, (1 - n.life) * 3); ctx.font = `${n.size}px ${FONT}`; ctx.strokeStyle = '#17214f'; ctx.lineWidth = 7; ctx.strokeText(n.text, n.x, n.y - n.life * 26); ctx.fillStyle = n.color; ctx.fillText(n.text, n.x, n.y - n.life * 26) }
      ctx.restore()
    },
  }
}
