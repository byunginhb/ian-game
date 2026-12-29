/** 크레파스. 삐뚤한 선, 빗금 칠, 종이 결을 흉내 내고 살짝 다른 그림 세 장을 만들어 손그림처럼 떨리게 한다. */
import { canvasOf, seeded } from './arcadeStage.js'

const TAU = Math.PI * 2
let grain = null
function paperGrain() {
  if (grain) return grain
  const random = seeded(5), c = canvasOf(180, 180), x = c.getContext('2d'), data = x.createImageData(180, 180)
  for (let i = 0; i < data.data.length; i += 4) data.data[i + 3] = random() < 0.26 ? 80 + random() * 160 : 0
  x.putImageData(data, 0, 0)
  grain = c
  return c
}

export function crayonTools(ctx, seed) {
  const random = seeded(seed)
  const jitter = (amount) => (random() - 0.5) * 2 * amount
  /** 점들을 부드럽게 잇는 손떨림 선 */
  const trace = (points, { closed = false, sharp = false, wobble = 1 } = {}) => {
    const p = points.map(([x, y]) => [x + jitter(wobble), y + jitter(wobble)])
    if (sharp) p.forEach((point, i) => (i ? ctx.lineTo(...point) : ctx.moveTo(...point)))
    else if (closed) {
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      ctx.moveTo(...mid(p.at(-1), p[0]))
      p.forEach((point, i) => ctx.quadraticCurveTo(...point, ...mid(point, p[(i + 1) % p.length])))
    } else {
      ctx.moveTo(...p[0])
      for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(...p[i], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2)
      ctx.lineTo(...p.at(-1))
    }
  }
  const tools = {
    random,
    line(points, color, width = 3, options) {
      ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      for (const [w, alpha] of [[width, 0.8], [width * 0.6, 0.9]]) { ctx.globalAlpha = alpha; ctx.lineWidth = w; ctx.beginPath(); trace(points, { wobble: width * 0.22, ...options }); ctx.stroke() }
      ctx.globalAlpha = 1
    },
    /** 안쪽을 한 방향으로 쓱쓱 칠한다. */
    fill(points, color, { angle = -0.7, gap = 3.2, wide = 4.4, base = 0.72, curved = true } = {}) {
      const xs = points.map(([x]) => x), ys = points.map(([, y]) => y)
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2
      const reach = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + 4
      ctx.save()
      ctx.beginPath()
      if (curved) trace(points, { closed: true, wobble: 0.6 }); else { points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath() }
      ctx.clip()
      ctx.globalAlpha = base; ctx.fillStyle = color; ctx.fillRect(cx - reach, cy - reach, reach * 2, reach * 2)
      ctx.translate(cx, cy); ctx.rotate(angle + jitter(0.1)); ctx.strokeStyle = color; ctx.lineCap = 'round'
      ctx.globalAlpha = 0.6
      for (let y = -reach; y < reach; y += gap) { ctx.lineWidth = wide * (0.7 + random() * 0.6); ctx.beginPath(); ctx.moveTo(-reach, y + jitter(gap)); ctx.quadraticCurveTo(0, y + jitter(gap * 1.5), reach, y + jitter(gap)); ctx.stroke() }
      ctx.restore()
    },
    shape(points, color, { outline = '#33292b', width = 2.6, ...options } = {}) {
      tools.fill(points, color, options)
      if (outline) tools.line(options.curved === false ? [...points, points[0]] : points, outline, width, options.curved === false ? { sharp: true } : { closed: true })
    },
    oval(x, y, rx, ry, turn = 0, steps = 10) {
      return Array.from({ length: steps }, (_, i) => { const a = (i / steps) * TAU, px = Math.cos(a) * rx * 1.05, py = Math.sin(a) * ry * 1.05; return [x + px * Math.cos(turn) - py * Math.sin(turn), y + px * Math.sin(turn) + py * Math.cos(turn)] })
    },
    dot(x, y, r, color = '#33292b') { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x + jitter(r * 0.12), y + jitter(r * 0.12), r, r * (0.9 + random() * 0.2), 0, 0, TAU); ctx.fill() },
  }
  return tools
}

/** 종이 결이 보이도록 군데군데 덜 칠해진 자국을 낸다. */
export function rub(ctx, width, height, strength = 0.75) {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = strength
  ctx.fillStyle = ctx.createPattern(paperGrain(), 'repeat'); ctx.fillRect(0, 0, width, height)
  ctx.restore()
}

/** 원점이 (ox, oy)인 그림을 세 장 굽는다. */
export function crayonFrames(width, height, ox, oy, unit, paint, count = 3) {
  return Array.from({ length: count }, (_, i) => {
    const image = canvasOf(width * unit, height * unit), ctx = image.getContext('2d')
    ctx.scale(unit, unit); ctx.translate(ox, oy)
    paint(crayonTools(ctx, 11 + i * 97), ctx, i)
    rub(ctx, image.width, image.height, 0.5)
    return Object.assign(image, { ox, oy, w: width, h: height })
  })
}
