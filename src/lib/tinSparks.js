/** 터지는 순간의 양철 조각, 벗겨진 페인트, 용수철, 연기. 수가 정해진 통을 돌려쓴다. */
import { canvasOf } from './arcadeStage.js'

const MOST = 220, TAU = Math.PI * 2

function soft(size, stops) {
  const canvas = canvasOf(size, size), ctx = canvas.getContext('2d'), glow = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  for (const [at, color] of stops) glow.addColorStop(at, color)
  ctx.fillStyle = glow; ctx.fillRect(0, 0, size, size)
  return canvas
}

export function createSparks() {
  const list = []
  const puff = soft(96, [[0, 'rgba(94,80,68,.62)'], [0.5, 'rgba(94,80,68,.34)'], [1, 'rgba(94,80,68,0)']])
  const flash = soft(160, [[0, 'rgba(255,252,230,1)'], [0.22, 'rgba(255,232,150,.95)'], [0.5, 'rgba(247,150,56,.55)'], [1, 'rgba(200,60,20,0)']])
  const add = (one) => { if (list.length >= MOST) list.shift(); list.push({ age: 0, spin: 0, turn: Math.random() * TAU, ...one }) }
  const any = (from, to) => from + Math.random() * (to - from)

  return {
    clear() { list.length = 0 },
    get size() { return list.length },
    blast({ x, y, radius, weapon }, soil, calm) {
      add({ kind: 'flash', x, y, size: radius * 2.7, life: 0.24 })
      if (weapon === 'jack') add({ kind: 'jack', x, y, size: radius, life: 0.95 })
      const many = calm ? 0.4 : 1
      for (let i = 0; i < (8 + radius * 0.24) * many; i++) { const a = any(-Math.PI, 0), v = any(120, 250 + radius * 3); add({ kind: 'shard', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: any(2, 5.4), color: Math.random() < 0.5 ? soil : '#cfc8b6', spin: any(-16, 16), life: any(0.6, 1.3) }) }
      for (let i = 0; i < (9 + radius * 0.1) * many; i++) { const a = any(-Math.PI, 0.2), v = any(260, 560); add({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: any(0.14, 0.4) }) }
      for (let i = 0; i < 5 * many + 1; i++) add({ kind: 'puff', x: x + any(-0.4, 0.4) * radius, y: y - any(0, 0.3) * radius, vx: any(-18, 18), vy: any(-42, -14), size: radius * any(0.7, 1.2), life: any(0.7, 1.3) })
    },
    chips(x, y, colors, amount) { for (let i = 0; i < amount; i++) { const a = any(-Math.PI, 0), v = any(70, 260); add({ kind: 'chip', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: any(1.4, 3.6), color: colors[i % colors.length], spin: any(-12, 12), life: any(0.7, 1.5) }) } },
    parts(x, y) {
      for (let i = 0; i < 4; i++) add({ kind: 'spring', x, y, vx: any(-150, 150), vy: any(-380, -220), size: any(6, 11), spin: any(-7, 7), life: 2.2 })
      for (let i = 0; i < 6; i++) add({ kind: 'gear', x, y, vx: any(-200, 200), vy: any(-360, -160), size: any(3.6, 7), spin: any(-10, 10), life: 2.2 })
    },
    smoke(x, y, size = 10) { add({ kind: 'puff', x, y, vx: any(-7, 7), vy: any(-34, -18), size, life: any(0.7, 1.2) }) },
    dust(x, y) { for (const side of [-1, 1]) for (let i = 0; i < 2; i++) add({ kind: 'puff', x: x + side * 22, y: y - 3, vx: side * any(20, 60), vy: any(-16, -4), size: any(14, 22), life: any(0.3, 0.6) }) },
    step(dt, floorAt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const one = list[i]
        one.age += dt
        if (one.age > one.life) { list.splice(i, 1); continue }
        if (!one.vx && !one.vy) continue
        if (one.kind !== 'puff') one.vy += 620 * dt
        one.x += one.vx * dt; one.y += one.vy * dt; one.turn += one.spin * dt
        if (one.kind === 'puff' || one.kind === 'spark') continue
        const floor = floorAt(one.x)
        if (one.y > floor) { one.y = floor; one.vy *= -0.42; one.vx *= 0.6; one.spin *= 0.5 }
      }
    },
    draw(ctx, view, shots) {
      const u = view.scale
      for (const one of list) {
        const t = one.age / one.life, x = view.x(one.x), y = view.y(one.y)
        if (one.kind === 'puff') { const s = one.size * u * (0.7 + t * 1.1); ctx.globalAlpha = (1 - t) * 0.85; ctx.drawImage(puff, x - s, y - s, s * 2, s * 2); continue }
        if (one.kind === 'flash') { const s = one.size * u * (0.55 + t * 0.7) / 2; ctx.globalAlpha = 1 - t * t; ctx.drawImage(flash, x - s, y - s, s * 2, s * 2); continue }
        ctx.globalAlpha = Math.min(1, (1 - t) * 3)
if (one.kind === 'spark') { ctx.fillStyle = '#ffe9a6'; ctx.beginPath(); ctx.arc(x, y, (2.6 - t * 1.6) * u, 0, TAU); ctx.fill(); continue }
        ctx.save(); ctx.translate(x, y)
        if (one.kind === 'jack') {
          // 상자 속 용수철 인형이 튀어나온다.
          const pop = Math.sin(Math.min(1, t * 2.6) * Math.PI * 0.5) * (1 + Math.sin(t * 34) * 0.1 * (1 - t)), tall = one.size * 1.15 * pop * u, s = one.size * 0.9 * u
          ctx.strokeStyle = '#3f3a33'; ctx.lineWidth = 5 * u; coil(ctx, tall, 13 * u, 7); ctx.strokeStyle = '#d6d0c0'; ctx.lineWidth = 2.4 * u; coil(ctx, tall, 13 * u, 7)
          ctx.drawImage(shots.jack, 0, 0, shots.jack.width, shots.jack.height * 0.44, -s / 2, -tall - s * 0.42, s, s * 0.44)
        } else {
          ctx.rotate(one.turn)
          const flip = Math.cos(one.turn * 2.3), s = one.size * u
          if (one.kind === 'spring') { ctx.strokeStyle = '#4a443c'; ctx.lineWidth = 2.6 * u; coil(ctx, s * 2.4, s * 0.55, 5); ctx.strokeStyle = '#ddd6c4'; ctx.lineWidth = 1.2 * u; coil(ctx, s * 2.4, s * 0.55, 5) } else if (one.kind === 'gear') {
            ctx.fillStyle = flip > 0 ? '#d59a35' : '#8c5e1e'; ctx.beginPath()
            for (let i = 0; i < 16; i++) { const a = i * TAU / 16, r = i % 4 < 2 ? s : s * 0.74; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) }
            ctx.moveTo(s * 0.3, 0); ctx.arc(0, 0, s * 0.3, 0, TAU, true); ctx.fill()
          } else { ctx.scale(1, flip); ctx.fillStyle = flip > 0.2 ? one.color : flip > -0.3 ? '#fff8e2' : '#6f675a'; ctx.beginPath(); ctx.moveTo(-s, -s * 0.6); ctx.lineTo(s * 0.8, -s * 0.9); ctx.lineTo(s, s * 0.5); ctx.lineTo(-s * 0.4, s); ctx.fill() }
        }
        ctx.restore()
      }
      ctx.globalAlpha = 1
    },
  }
}

/** 원점에서 위로 뻗는 용수철 */
export function coil(ctx, tall, wide, turns) {
  ctx.beginPath(); ctx.moveTo(0, 0)
  for (let i = 0; i < turns; i++) { const y = -tall * i / turns, h = tall / turns; ctx.bezierCurveTo(wide * 1.5, y, wide * 1.5, y - h * 0.7, 0, y - h * 0.62); ctx.bezierCurveTo(-wide * 1.5, y - h * 0.5, -wide * 1.5, y - h, 0, y - h) }
  ctx.stroke()
}
