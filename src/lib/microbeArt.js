/** 형광 염색한 미생물. 공 모양은 픽셀마다 빛을 계산해 굽고, 긴 몸은 겹친 획으로 매 순간 휘어지게 그린다. */
import { canvasOf, seeded } from './arcadeStage.js'
import { MICROBES } from './microbeWash.js'

/** [밝은 속, 염료색, 짙은 테] */
const DYES = {
  yeast: ['#d6ff9e', '#7ed321', '#3f8a00'], spore: ['#7fffd9', '#00bfa0', '#00705f'], hypha: ['#8ff7ff', '#10b5dc', '#046a94'], pollen: ['#fff08a', '#ffb000', '#b86200'],
  staph: ['#ffb3f0', '#f02fb5', '#8c0a72'], strep: ['#d9b8ff', '#8d4dff', '#4517ad'], ecoli: ['#a8ffb0', '#19cf5b', '#087a3a'], bacillus: ['#ffd49a', '#ff7a1a', '#b33a00'],
  campylo: ['#ffa8b6', '#ff2f5f', '#a40537'], pseudo: ['#9ce8ff', '#159cff', '#0a4fb0'],
  flu: ['#ffc3a0', '#ff6a3d', '#9c2a0c'], corona: ['#ffb0c4', '#ee2f60', '#8c0c33'], adeno: ['#b4d4ff', '#4c78ff', '#1c36a6'], noro: ['#c4ffcf', '#28c46a', '#0b6d3c'], phage: ['#e2c4ff', '#a24cf0', '#54189a'],
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const alphaOf = (hex, alpha) => `rgba(${rgb(hex).join(',')},${alpha})`

/** 반투명한 공. bump(각도, 높이)를 주면 겉이 울퉁불퉁해진다. */
function ball(size, dye, { clear = 0.72, spots = 0, seed = 1, bump = null } = {}) {
  const canvas = canvasOf(size, size), ctx = canvas.getContext('2d'), image = ctx.createImageData(size, size), data = image.data
  const [light, body, dark] = dye.map(rgb), random = seeded(seed)
  const marks = Array.from({ length: spots }, () => [random() * 1.1 - 0.55, random() * 1.1 - 0.55, 0.1 + random() * 0.16])
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const x = ((px + 0.5) / size * 2 - 1) * 1.1, y = ((py + 0.5) / size * 2 - 1) * 1.1, rho = Math.hypot(x, y), i = (py * size + px) * 4
    if (rho > 1.1) continue
    if (rho > 1) { data[i] = data[i + 1] = data[i + 2] = 255; data[i + 3] = 150 * Math.max(0, 1 - (rho - 1) / 0.1); continue } // 바깥의 밝은 테
    const z = Math.sqrt(1 - rho * rho)
    let shade = 0.5 + 0.5 * (-x * 0.55 - y * 0.65 + z * 0.5)
    if (bump) shade += bump(x, y, z)
    const rim = (1 - z) ** 1.8
    let mark = 0
    for (const [mx, my, mr] of marks) mark = Math.max(mark, 1 - Math.hypot(x - mx, y - my) / mr)
    const spark = 0.6 * Math.max(0, 1 - Math.hypot(x + 0.38, y + 0.42) / 0.3) ** 1.5
    const speck = 0.93 + random() * 0.14
    for (let c = 0; c < 3; c++) {
      let value = shade > 0.55 ? body[c] + (light[c] - body[c]) * Math.min(1, (shade - 0.55) * 1.9) : dark[c] + (body[c] - dark[c]) * Math.max(0, shade / 0.55) ** 0.6
      value += (dark[c] - value) * rim * 0.75
      value += (dark[c] - value) * mark * 0.5
      data[i + c] = (value + (255 - value) * spark) * speck
    }
    data[i + 3] = 255 * Math.min(1, clear + rim * 0.6 + spark * 0.3 + mark * 0.15)
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}

function bakePollen(dye) {
  const size = 200, canvas = canvasOf(size, size), ctx = canvas.getContext('2d'), c = size / 2, random = seeded(4)
  const dots = Array.from({ length: 60 }, (_, i) => { const z = 1 - 2 * (i + 0.5) / 60, r = Math.sqrt(1 - z * z), t = i * 2.399; return [r * Math.cos(t), r * Math.sin(t), z] })
  const spike = (x, y, long, wide) => { const d = Math.hypot(x, y) || 1, nx = x / d, ny = y / d; ctx.beginPath(); ctx.moveTo(c + x - ny * wide, c + y + nx * wide); ctx.quadraticCurveTo(c + x + nx * long * 0.35, c + y + ny * long * 0.35, c + x + nx * long, c + y + ny * long); ctx.quadraticCurveTo(c + x + nx * long * 0.35, c + y + ny * long * 0.35, c + x + ny * wide, c + y - nx * wide); ctx.fill() }
  ctx.fillStyle = dye[2]
  for (let i = 0; i < 24; i++) { const t = i / 24 * Math.PI * 2 + random() * 0.08; spike(Math.cos(t) * 74, Math.sin(t) * 74, 20, 7) }
  ctx.drawImage(ball(170, dye, { clear: 0.94 }), 15, 15)
  for (const [x, y, z] of dots) {
    if (z < 0.12) continue
    const px = x * 74, py = y * 74, w = 6.5 * (0.5 + z * 0.5)
    ctx.fillStyle = alphaOf(dye[2], 0.5); ctx.beginPath(); ctx.ellipse(c + px + 2, c + py + 3, w * 1.3, w * 1.1, 0, 0, 7); ctx.fill()
    ctx.fillStyle = dye[0]; spike(px, py, 13 * (1.15 - z * 0.7), w * 0.75)
    ctx.beginPath(); ctx.arc(c + px, c + py, w * 0.72, 0, 7); ctx.fill()
  }
  return canvas
}

function bakeVirus(kind, dye) {
  const size = 180, canvas = canvasOf(size, size), ctx = canvas.getContext('2d'), c = size / 2, [light, body, dark] = dye
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  const golden = (count) => Array.from({ length: count }, (_, i) => { const z = 1 - 2 * (i + 0.5) / count, r = Math.sqrt(1 - z * z), t = i * 2.399; return [r * Math.cos(t), r * Math.sin(t), z] })
  if (kind === 'corona' || kind === 'flu') {
    const club = kind === 'corona', core = club ? 56 : 66, count = club ? 15 : 34
    for (let i = 0; i < count; i++) {
      const t = i / count * Math.PI * 2, x = Math.cos(t), y = Math.sin(t), end = core + (club ? 20 : 12)
      ctx.strokeStyle = dark; ctx.lineWidth = club ? 3.6 : 3.8
      ctx.beginPath(); ctx.moveTo(c + x * core * 0.94, c + y * core * 0.94); ctx.lineTo(c + x * end, c + y * end); ctx.stroke()
      if (club) for (const side of [-0.085, 0.085]) { ctx.fillStyle = body; ctx.strokeStyle = dark; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(c + Math.cos(t + side) * end, c + Math.sin(t + side) * end, 5.6, 0, 7); ctx.fill(); ctx.stroke() }
      else { ctx.fillStyle = i % 5 ? body : light; ctx.beginPath(); ctx.ellipse(c + x * end, c + y * end, 4.2, 3.4, t, 0, 7); ctx.fill() }
    }
    const grit = seeded(8), rough = Array.from({ length: 90 }, () => [grit() * 2 - 1, grit() * 2 - 1])
    ctx.drawImage(ball(150, dye, { clear: 0.93, bump: (x, y) => 0.09 * Math.sin(x * 19 + rough[Math.floor((y + 1.1) * 40) % 90][0] * 0.6) * Math.sin(y * 21) }), c - core * 1.1, c - core * 1.1, core * 2.2, core * 2.2)
    for (const [x, y, z] of golden(club ? 26 : 60)) {
      if (z < 0.2) continue
      const px = c + x * core * 0.86, py = c + y * core * 0.86, w = (club ? 6.2 : 3.6) * (0.55 + z * 0.45)
      ctx.fillStyle = alphaOf(dark, 0.45); ctx.beginPath(); ctx.arc(px + 1.6, py + 2.2, w, 0, 7); ctx.fill()
      ctx.fillStyle = club ? body : light; ctx.beginPath(); ctx.arc(px, py, w, 0, 7); ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(px - w * 0.3, py - w * 0.35, w * 0.35, 0, 7); ctx.fill()
    }
    return canvas
  }
  const face = (points, tone) => { ctx.beginPath(); for (const [x, y] of points) ctx.lineTo(x, y); ctx.closePath(); ctx.fillStyle = tone; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke() }
  /** 정이십면체를 꼭짓점 쪽에서 본 모습: 여섯 모서리 테두리 안에 세모 면. */
  const solid = (x, y, r, tall = 1) => {
    const out = Array.from({ length: 6 }, (_, i) => { const t = -Math.PI / 2 + i * Math.PI / 3; return [x + Math.cos(t) * r, y + Math.sin(t) * r * tall] })
    const inn = [0, 2, 4].map((i) => { const t = -Math.PI / 2 + i * Math.PI / 3; return [x + Math.cos(t) * r * 0.6, y + Math.sin(t) * r * 0.6 * tall] })
    const tones = [light, body, dark], blend = (t) => { const a = rgb(t < 1 ? tones[0] : tones[1]), b = rgb(t < 1 ? tones[1] : tones[2]), k = t % 1; return `rgb(${a.map((v, i) => v + (b[i] - v) * k).join(',')})` }
    for (let i = 0; i < 3; i++) {
      const a = out[i * 2], next = out[(i * 2 + 1) % 6], after = out[(i * 2 + 2) % 6], p = inn[i], q = inn[(i + 1) % 3]
      face([a, next, p], blend([0.5, 1.45, 0.6][i])); face([next, after, q], blend([1.1, 1.55, 0.25][i])); face([p, next, q], blend([0.75, 1.5, 0.35][i]))
    }
    face(inn, blend(0.3))
  }
  if (kind === 'adeno') {
    for (let i = 0; i < 6; i++) {
      const t = -Math.PI / 2 + i * Math.PI / 3, x = Math.cos(t), y = Math.sin(t)
      ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(c + x * 58, c + y * 58); ctx.lineTo(c + x * 78, c + y * 78); ctx.stroke()
      ctx.fillStyle = body; ctx.beginPath(); ctx.arc(c + x * 80, c + y * 80, 6, 0, 7); ctx.fill(); ctx.stroke()
    }
    solid(c, c, 62)
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; for (const [x, y, z] of golden(110)) if (z > 0.15) { ctx.beginPath(); ctx.arc(c + x * 54, c + y * 54, 2.5, 0, 7); ctx.fill() }
  } else if (kind === 'noro') {
    ctx.drawImage(ball(150, dye, { clear: 0.95 }), 24, 24, 132, 132)
    for (const [x, y, z] of golden(46)) {
      if (z < 0) continue
      const px = c + x * 56, py = c + y * 56, w = 9.5 * (0.5 + z * 0.5)
      ctx.fillStyle = body; ctx.strokeStyle = dark; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(px, py, w, 0, 7); ctx.fill(); ctx.stroke()
      ctx.fillStyle = light; ctx.beginPath(); ctx.arc(px - w * 0.2, py - w * 0.25, w * 0.55, 0, 7); ctx.fill()
    }
  } else { // 박테리오파지: 머리, 목, 줄무늬 꼬리, 여섯 다리. 축은 가로(머리가 왼쪽)
    ctx.save(); ctx.translate(c, c); ctx.rotate(-Math.PI / 2); ctx.translate(-c, -c)
    ctx.strokeStyle = dark; ctx.lineWidth = 3.4
    for (const [knee, foot] of [[-30, -44], [-20, -26], [20, 26], [30, 44]]) { ctx.beginPath(); ctx.moveTo(c, 146); ctx.lineTo(c + knee, 124); ctx.lineTo(c + foot, 168); ctx.stroke() }
    for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 2 ? light : body; ctx.strokeStyle = dark; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.roundRect(c - 9, 90 + i * 6, 18, 6.4, 2.4); ctx.fill(); ctx.stroke() }
    ctx.fillStyle = body; ctx.beginPath(); ctx.roundRect(c - 15, 84, 30, 6, 2); ctx.fill(); ctx.stroke()
    ctx.beginPath(); ctx.roundRect(c - 14, 143, 28, 7, 2); ctx.fill(); ctx.stroke()
    solid(c, 46, 35, 1.16)
    ctx.restore()
  }
  return canvas
}

const glowOf = (color) => {
  const canvas = canvasOf(96, 96), ctx = canvas.getContext('2d'), shade = ctx.createRadialGradient(48, 48, 6, 48, 48, 48)
  shade.addColorStop(0, alphaOf(color, 0.42)); shade.addColorStop(0.5, alphaOf(color, 0.16)); shade.addColorStop(1, alphaOf(color, 0))
  ctx.fillStyle = shade; ctx.fillRect(0, 0, 96, 96)
  return canvas
}

/** 몸통 축을 따라가는 점들. 종류마다 휘고 꼬이는 방식이 다르다. */
function spine(germ, time) {
  const phase = germ.seed * 40, count = { ecoli: 5, pseudo: 5, campylo: 22, bacillus: 13, hypha: 17, strep: 5 }[germ.kind]
  const points = []
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1) * 2 - 1, x = t * germ.len
    let y = 0
    if (germ.kind === 'ecoli' || germ.kind === 'pseudo') y = t * t * 2.6 * Math.sin(time * 2.1 + phase)
    if (germ.kind === 'campylo') y = Math.sin(t * 8.6 + time * 13 + phase) * 6.2
    if (germ.kind === 'bacillus') y = Math.sin(t * 2.6 + time * 1.7 + phase) * 6
    if (germ.kind === 'hypha') y = Math.sin(t * 3.1 + phase) * 12 + Math.sin(t * 2 + time * 0.8 + phase) * 2.4
    if (germ.kind === 'strep') y = Math.sin(t * 2.3 + time * 1.5 + phase) * 9
    points.push([x, y])
  }
  return points
}

export function createMicrobeArt() {
  const balls = {}, glows = {}
  for (const kind of ['yeast', 'spore', 'staph', 'strep', 'ecoli']) balls[kind] = [1, 2, 3].map((seed) => ball(kind === 'yeast' ? 76 : 56, DYES[kind], { seed, spots: kind === 'yeast' ? 4 : kind === 'staph' ? 0 : 1, clear: kind === 'yeast' ? 0.46 : 0.66 }))
  balls.pollen = [bakePollen(DYES.pollen)]
  for (const kind of ['flu', 'corona', 'adeno', 'noro', 'phage']) balls[kind] = [bakeVirus(kind, DYES[kind])]
  for (const [kind, dye] of Object.entries(DYES)) glows[kind] = glowOf(dye[1])

  const stamp = (ctx, image, x, y, r) => ctx.drawImage(image, x - r * 1.1, y - r * 1.1, r * 2.2, r * 2.2)
  function trace(ctx, points) {
    ctx.beginPath(); ctx.moveTo(...points[0])
    for (let i = 1; i < points.length - 1; i++) ctx.quadraticCurveTo(...points[i], (points[i][0] + points[i + 1][0]) / 2, (points[i][1] + points[i + 1][1]) / 2)
    ctx.lineTo(...points.at(-1))
  }
  /** 유리관처럼 비치는 긴 몸: 밝은 테, 짙은 막, 염료, 밝은 속, 하이라이트를 겹친다. */
  function tube(ctx, points, r, dye) {
    trace(ctx, points)
    for (const [width, color] of [[r * 2 + 6, 'rgba(255,255,255,0.28)'], [r * 2 + 2.6, 'rgba(255,255,255,0.4)'], [r * 2, alphaOf(dye[2], 0.62)], [r * 2 - 1.7, alphaOf(dye[1], 0.72)], [r * 1.35, alphaOf(dye[1], 0.5)], [r * 0.95, alphaOf(dye[0], 0.4)], [r * 0.5, alphaOf(dye[0], 0.4)]]) { ctx.lineWidth = Math.max(0.8, width); ctx.strokeStyle = color; ctx.stroke() }
    ctx.save(); ctx.translate(-r * 0.12, -r * 0.45); ctx.lineWidth = Math.max(0.7, r * 0.22); ctx.strokeStyle = 'rgba(255,255,255,0.42)'; trace(ctx, points); ctx.stroke(); ctx.restore()
  }
  /** 몸 끝에서 뻗어 물결치는 편모. */
  function tail(ctx, x, y, way, long, time, color, wave = 5) {
    ctx.beginPath(); ctx.moveTo(x, y)
    const cos = Math.cos(way), sin = Math.sin(way)
    for (let i = 1; i <= 12; i++) { const t = i / 12, side = Math.sin(t * (long / 4.6) - time * 16) * wave * Math.min(1, t * 2.4); ctx.lineTo(x + cos * long * t - sin * side, y + sin * long * t + cos * side) }
    ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.stroke(); ctx.lineWidth = 0.95; ctx.strokeStyle = color; ctx.stroke()
  }

  function mat(ctx, germ, time) {
    const random = seeded(77), look = germ.look, r = germ.rad
    const kinds = { mold: ['hypha', 'spore', 'spore', 'yeast'], biofilm: ['ecoli', 'staph', 'strep', 'staph'], virus: ['noro'] }[look], dye = DYES[look === 'virus' ? 'noro' : look === 'mold' ? 'spore' : 'staph']
    // 끈적한 덩어리의 가장자리가 천천히 출렁인다.
    ctx.beginPath()
    for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI * 2, wide = r * (1.08 + 0.07 * Math.sin(t * 3 + time * 0.7) + 0.05 * Math.sin(t * 7 - time)); ctx.lineTo(Math.cos(t) * wide, Math.sin(t) * wide) }
    ctx.closePath(); ctx.fillStyle = alphaOf(dye[1], 0.2); ctx.fill()
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = alphaOf(dye[2], 0.55); ctx.stroke()
    ctx.lineCap = 'round'
    if (look === 'mold') for (let i = 0; i < 9; i++) {
      const t = i / 9 * Math.PI * 2 + 0.3
      const points = Array.from({ length: 7 }, (_, k) => { const far = r * (0.1 + k / 6 * 1.02), way = t + Math.sin(k * 0.8 + i * 2 + time * 0.5) * 0.26; return [Math.cos(way) * far, Math.sin(way) * far] })
      tube(ctx, points, 4.6, DYES.hypha)
    }
    const size = { mold: 9, biofilm: 9.5, virus: 9.5 }[look], count = look === 'mold' ? 16 : 44
    for (let i = 0; i < count; i++) {
      const far = Math.sqrt((i + 0.5) / count) * r * 0.94, way = i * 2.399 + Math.sin(time * 0.9 + i) * 0.03, kind = kinds[Math.floor(random() * kinds.length)]
      stamp(ctx, (balls[kind] ?? balls.spore)[0], Math.cos(way) * far, Math.sin(way) * far, size * (look === 'virus' ? 1.3 : 0.9 + random() * 0.25))
    }
  }

  /** 원점에 놓인 미생물 하나를 그린다. */
  function body(ctx, germ, time) {
    const { kind, seed } = germ, dye = DYES[kind], phase = seed * 40, r = germ.rad
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    if (kind === 'mat') return mat(ctx, germ, time)
    if (kind === 'yeast') {
      const bud = 0.42 + 0.14 * Math.sin(time * 0.5 + phase)
      stamp(ctx, balls.yeast[Math.floor(seed * 3)], r * 1.12, -r * 0.25, r * bud)
      ctx.save(); ctx.scale(1.12, 1 + 0.03 * Math.sin(time * 2 + phase)); stamp(ctx, balls.yeast[Math.floor(seed * 3)], 0, 0, r); ctx.restore()
    } else if (kind === 'spore') {
      ctx.strokeStyle = dye[2]; ctx.lineWidth = 1.3; ctx.beginPath()
      for (let i = 0; i < 13; i++) { const t = i / 13 * Math.PI * 2; ctx.moveTo(Math.cos(t) * r * 0.9, Math.sin(t) * r * 0.9); ctx.lineTo(Math.cos(t) * r * 1.24, Math.sin(t) * r * 1.24) }
      ctx.stroke(); stamp(ctx, balls.spore[Math.floor(seed * 3)], 0, 0, r)
    } else if (kind === 'hypha') {
      const points = spine(germ, time), branch = points[10]
      tube(ctx, [branch, [branch[0] + 12, branch[1] - 14], [branch[0] + 26, branch[1] - 24 + Math.sin(time + phase) * 2]], r * 0.52, dye)
      tube(ctx, points, r * 0.68, dye)
      ctx.lineWidth = 1.5; ctx.strokeStyle = alphaOf(dye[2], 0.8); ctx.beginPath()
      for (const i of [3, 6, 9, 13]) { const [x, y] = points[i]; ctx.moveTo(x, y - r * 0.6); ctx.lineTo(x, y + r * 0.6) }
      ctx.stroke()
    } else if (kind === 'staph') {
      const spots = [[0, 0], [-15, -6], [-6, -16], [9, -13], [16, 1], [10, 14], [-6, 15], [-17, 9], [3, -2]]
      for (let i = 0; i < spots.length; i++) { const [x, y] = spots[i], sway = Math.sin(time * 1.8 + phase + i * 1.9); stamp(ctx, balls.staph[i % 3], x + sway, y + Math.cos(time * 1.6 + i) * 0.9, 9.6) }
    } else if (kind === 'strep') {
      for (const [i, [x, y]] of spine(germ, time).entries()) stamp(ctx, balls.strep[i % 3], x * 1.02, y, 9.8)
    } else if (kind === 'ecoli') {
      for (const [i, way] of [2.86, 3.14, 3.42].entries()) tail(ctx, -germ.len - 4, (i - 1) * 4, way, 36, time * 0.5 + phase + i * 0.06, dye[2], 3.2)
      const points = spine(germ, time); tube(ctx, points, r, dye)
      ctx.fillStyle = alphaOf(dye[2], 0.34); ctx.beginPath(); ctx.ellipse(-5, 1, 6, 3.4, 0.2, 0, 7); ctx.ellipse(7, 0.5, 5, 3.2, -0.2, 0, 7); ctx.fill()
    } else if (kind === 'pseudo') {
      tail(ctx, -germ.len - 6, 0, Math.PI, 38, time + phase, dye[2], 6)
      tube(ctx, spine(germ, time), r, dye)
    } else if (kind === 'campylo') {
      tail(ctx, -germ.len - 3, 0, Math.PI, 18, time + phase, dye[1], 3); tail(ctx, germ.len + 3, 0, 0, 18, -time + phase, dye[1], 3)
      tube(ctx, spine(germ, time), r * 0.68, dye)
    } else if (kind === 'bacillus') {
      const points = spine(germ, time)
      tube(ctx, points, r, dye)
      const [x, y] = points[6]; ctx.lineWidth = 2; ctx.strokeStyle = dye[2]; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke()
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.strokeStyle = alphaOf(dye[2], 0.7); ctx.lineWidth = 1.2
      for (const i of [3, 9]) { ctx.beginPath(); ctx.ellipse(points[i][0], points[i][1], 7, 4.6, 0, 0, 7); ctx.fill(); ctx.stroke() } // 몸속의 포자
    } else {
      const wide = { pollen: 1.24, corona: 1.24, flu: 1.2, adeno: 1.5, noro: 1.36, phage: 2.5 }[kind] * r * (1 + 0.02 * Math.sin(time * 3 + phase))
      ctx.drawImage(balls[kind][0], -wide, -wide, wide * 2, wide * 2)
    }
  }

  return {
    /** alpha와 scale은 떨어져 나가는 순간에 쓴다. */
    draw(ctx, germ, time, alpha = 1, scale = 1) {
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(germ.x, germ.y); ctx.scale(scale, scale)
      const glow = glows[germ.kind]
      if (glow) { ctx.rotate(germ.angle); const wide = (germ.rad + germ.len) * 1.45, tall = germ.rad * 2.1; ctx.drawImage(glow, -wide, -tall, wide * 2, tall * 2) } else ctx.rotate(germ.angle)
      body(ctx, germ, time); ctx.restore()
    },
    colorOf: (kind) => DYES[kind]?.[1] ?? '#ffffff',
  }
}

const portraits = {}
let portraitArt = null
/** 표본 목록과 관찰 기록에 쓰는 작은 그림. */
export function microbePortrait(kind) {
  if (portraits[kind]) return portraits[kind]
  portraitArt ??= createMicrobeArt()
  const size = 160, canvas = canvasOf(size, size), ctx = canvas.getContext('2d'), base = MICROBES[kind]
  const look = kind === 'biofilm' ? { kind: 'mat', look: 'biofilm', len: 0, rad: 60 } : { kind, len: base.len, rad: base.rad }
  const span = look.kind === 'mat' ? 74 : Math.max(look.rad * (kind === 'yeast' || kind === 'adeno' ? 1.62 : 1.4), look.len + look.rad + ({ ecoli: 16, pseudo: 26, campylo: 10, phage: 8 }[kind] ?? 0))
  ctx.translate(size / 2, size / 2); ctx.scale(size / 2 / span, size / 2 / span)
  const shift = { ecoli: 9, pseudo: 14 }[kind] ?? 0, turn = look.len ? -0.55 : 0
  portraitArt.draw(ctx, { ...look, x: Math.cos(turn) * shift, y: Math.sin(turn) * shift, angle: turn, seed: 0.4 }, 0.4)
  return (portraits[kind] = canvas.toDataURL())
}
