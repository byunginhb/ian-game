/** 그림자 영화의 세트: 하늘과 안개 겹, 언덕 위 망루, 필름 입자. 한 번 구워 두고 붙인다. */
import { canvasOf, seeded } from './arcadeStage.js'

const INK = '#0a0a0c', TAU = Math.PI * 2
const mono = (level, alpha = 1) => `rgba(${level},${level - 1},${level - 4},${alpha})`
/** 막마다 시간과 날씨가 다르다 */
export const SETS = [
  { top: 58, low: 196, moon: [168, -330, 44], ridge: 'trees', weather: 'none', ground: 132 },
  { top: 40, low: 158, moon: [-190, -350, 30], ridge: 'roofs', weather: 'rain', ground: 104 },
  { top: 78, low: 208, moon: [190, -300, 34], ridge: 'pines', weather: 'snow', ground: 186 },
  { top: 26, low: 172, moon: [-150, -300, 92], ridge: 'spires', weather: 'leaves', ground: 112 },
]

function tree(ctx, random, x, y, angle, length, width, depth) {
  const ex = x + Math.cos(angle) * length, ey = y + Math.sin(angle) * length
  ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x, y)
  ctx.quadraticCurveTo(x + Math.cos(angle + 0.3) * length * 0.5, y + Math.sin(angle + 0.3) * length * 0.5, ex, ey); ctx.stroke()
  if (depth) for (let i = 0; i < (depth > 2 ? 2 : 3); i++) tree(ctx, random, ex, ey, angle - 0.6 + i * (depth > 2 ? 1.1 : 0.6) + (random() - 0.5) * 0.5, length * (0.6 + random() * 0.18), width * 0.6, depth - 1)
}

const RIDGES = {
  trees(ctx, random, half, base, size) {
    for (let x = -half; x < half; x += 34 * size + random() * 74 * size) if (Math.abs(x) > 110 || size < 0.8) tree(ctx, random, x, base + 6, -Math.PI / 2 + (random() - 0.5) * 0.3, (30 + random() * 26) * size, 7 * size, 4)
  },
  roofs(ctx, random, half, base, size) {
    for (let x = -half; x < half;) {
      const w = (34 + random() * 40) * size, h = (46 + random() * 74) * size, tilt = (random() - 0.5) * 10 * size
      ctx.beginPath(); ctx.moveTo(x, base + 10); ctx.lineTo(x + tilt, base - h); ctx.lineTo(x - 7 * size + tilt, base - h + 3); ctx.lineTo(x + w * 0.45 + tilt * 2, base - h - (28 + random() * 30) * size); ctx.lineTo(x + w + 7 * size + tilt, base - h + 3); ctx.lineTo(x + w + tilt, base - h); ctx.lineTo(x + w, base + 10); ctx.fill()
      ctx.fillRect(x + w * 0.66 + tilt, base - h - 24 * size, 7 * size, 22 * size)
      ctx.save(); ctx.globalCompositeOperation = 'destination-out'
      for (let i = 0; i < 3; i++) if (random() < 0.5) ctx.fillRect(x + w * (0.2 + random() * 0.5), base - h * (0.3 + random() * 0.55), 5 * size, 8 * size)
      ctx.restore(); x += w * (0.8 + random() * 0.5)
    }
  },
  pines(ctx, random, half, base, size) {
    for (let x = -half; x < half; x += (18 + random() * 30) * size) {
      const h = (60 + random() * 90) * size, w = h * 0.26, bend = (random() - 0.5) * 8 * size
      ctx.beginPath(); ctx.moveTo(x + bend, base - h)
      for (let i = 1; i <= 5; i++) { const y = base - h + h * i / 5; ctx.lineTo(x + w * i / 5 * 1.1 + bend * (1 - i / 5), y + 3 * size); ctx.lineTo(x + w * i / 5 * 0.55, y - 2 * size) }
      for (let i = 5; i > 0; i--) { const y = base - h + h * i / 5; ctx.lineTo(x - w * i / 5 * 0.55, y - 2 * size); ctx.lineTo(x - w * i / 5 * 1.1 + bend * (1 - i / 5), y + 3 * size) }
      ctx.fill()
    }
  },
  spires(ctx, random, half, base, size) {
    ctx.beginPath(); ctx.moveTo(-half, base + 20)
    for (let x = -half; x < half; x += 26 * size) ctx.lineTo(x, base - (18 + random() * 34) * size)
    ctx.lineTo(half, base + 20); ctx.fill()
    for (let x = -half + random() * 60; x < half; x += (74 + random() * 90) * size) {
      const h = (80 + random() * 100) * size, w = (13 + random() * 12) * size
      ctx.beginPath(); ctx.moveTo(x - w, base); ctx.lineTo(x - w, base - h); ctx.lineTo(x - w * 1.4, base - h); ctx.lineTo(x, base - h - w * 3.6); ctx.lineTo(x + w * 1.4, base - h); ctx.lineTo(x + w, base - h); ctx.lineTo(x + w * 1.2, base); ctx.fill()
      ctx.fillRect(x + w, base - h * 0.5, 40 * size, 8 * size); ctx.fillRect(x + w + 34 * size, base - h * 0.7, 14 * size, h * 0.75)
      ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillRect(x - 2 * size, base - h * 0.85, 4 * size, 9 * size); ctx.restore()
    }
  },
}

/** 부드러운 안개 띠. 가로로 이어 붙일 수 있다. */
function fogStrip(width, height, level, seed) {
  const canvas = canvasOf(width, height), ctx = canvas.getContext('2d'), random = seeded(seed)
  const puff = canvasOf(128, 128), p = puff.getContext('2d'), glow = p.createRadialGradient(64, 64, 0, 64, 64, 64)
  glow.addColorStop(0, mono(level, 0.34)); glow.addColorStop(0.5, mono(level, 0.16)); glow.addColorStop(1, mono(level, 0))
  p.fillStyle = glow; p.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 46; i++) {
    const w = width * (0.16 + random() * 0.26), h = height * (0.34 + random() * 0.36), x = random() * width, y = (height - h) * (0.15 + random() * 0.7)
    for (const shift of [-width, 0, width]) ctx.drawImage(puff, x + shift - w / 2, y, w, h)
  }
  return canvas
}

/** 뒤 하늘과 땅을 한 장에, 앞 능선을 다른 한 장에 굽는다. */
export function bakeSet(reel, view) {
  const { width, height, scale, ground, half } = view, info = SETS[reel], random = seeded(reel * 71 + 5)
  const open = () => { const canvas = canvasOf(width, height), ctx = canvas.getContext('2d'); ctx.setTransform(scale, 0, 0, scale, width / 2, ground); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; return [canvas, ctx] }
  const top = -ground / scale, bottom = (height - ground) / scale
  const [back, b] = open()
  const sky = b.createLinearGradient(0, top, 0, 0)
  sky.addColorStop(0, mono(info.top)); sky.addColorStop(0.45, mono((info.top * 1.3 + info.low) / 2.3)); sky.addColorStop(1, mono(info.low + 20))
  b.fillStyle = sky; b.fillRect(-half, top, half * 2, -top)
  const [mx, my, mr] = info.moon, x = Math.sign(mx) * Math.min(Math.abs(mx), half - mr - 18), y = Math.max(my, top + mr + 16)
  const halo = b.createRadialGradient(x, y, mr * 0.7, x, y, mr * 5)
  halo.addColorStop(0, mono(250, 0.5)); halo.addColorStop(0.3, mono(240, 0.17)); halo.addColorStop(1, mono(240, 0))
  b.fillStyle = halo; b.fillRect(-half, top, half * 2, -top)
  b.fillStyle = mono(240); b.beginPath(); b.arc(x, y, mr, 0, TAU); b.fill()
  b.fillStyle = mono(196, 0.6)
  for (let i = 0; i < 7; i++) { const a = random() * TAU, d = random() * mr * 0.7; b.beginPath(); b.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, mr * (0.08 + random() * 0.16), mr * (0.06 + random() * 0.1), a, 0, TAU); b.fill() }
  // 달을 가르는 구름 몇 줄
  b.fillStyle = mono(info.top + 30, 0.4)
  for (let i = 0; i < 6; i++) { b.beginPath(); b.ellipse((random() - 0.5) * half * 2, top + 30 + random() * -top * 0.45, 60 + random() * 90, 4 + random() * 7, 0, 0, TAU); b.fill() }
  // 창문 구멍이 하늘까지 뚫지 않도록 따로 그려 얹는다
  const [distant, d] = open()
  d.fillStyle = d.strokeStyle = mono(Math.round(info.low * 0.84)); RIDGES[info.ridge](d, random, half + 40, -8, 1.35)
  b.save(); b.setTransform(1, 0, 0, 1, 0, 0); b.drawImage(distant, 0, 0); b.restore()
  const mist = b.createLinearGradient(0, -150, 0, 0)
  mist.addColorStop(0, mono(info.low + 18, 0)); mist.addColorStop(1, mono(info.low + 22, 0.88))
  b.fillStyle = mist; b.fillRect(-half, -150, half * 2, 150)

  const [front, f] = open()
  f.fillStyle = f.strokeStyle = mono(Math.round(info.low * 0.5)); RIDGES[info.ridge](f, random, half + 40, -2, 0.82)
  const veil = f.createLinearGradient(0, -110, 0, 4)
  veil.addColorStop(0, mono(info.low + 20, 0)); veil.addColorStop(1, mono(info.low + 24, 0.7))
  f.globalCompositeOperation = 'source-atop'; f.fillStyle = veil; f.fillRect(-half, -260, half * 2, 270); f.globalCompositeOperation = 'source-over'

  // 달빛이 비스듬히 깔린 땅
  const [land, g] = open()
  const soil = g.createLinearGradient(0, -8, 0, bottom)
  soil.addColorStop(0, mono(info.ground + 62)); soil.addColorStop(0.22, mono(info.ground + 18)); soil.addColorStop(1, mono(Math.round(info.ground * 0.3)))
  g.fillStyle = soil; g.beginPath(); g.moveTo(-half, bottom); g.lineTo(-half, -4)
  for (let at = -half; at <= half; at += 24) g.lineTo(at, -5 + Math.sin(at * 0.035 + reel) * 2.4)
  g.lineTo(half, bottom); g.fill()
  const gleam = g.createRadialGradient(x * 0.5, 10, 4, x * 0.5, 10, half * 0.75)
  gleam.addColorStop(0, mono(250, 0.34)); gleam.addColorStop(1, mono(250, 0))
  g.fillStyle = gleam; g.fillRect(-half, -4, half * 2, bottom + 4)
  g.strokeStyle = mono(30, 0.4); g.lineWidth = 1.1
  for (let i = 0; i < 90; i++) { const at = (random() - 0.5) * half * 2, down = random() ** 1.5 * bottom; g.beginPath(); g.moveTo(at, down); g.quadraticCurveTo(at + 2, down - 5, at + 5 + random() * 5, down - 8 - down * 0.08); g.stroke() }
  return { back, front, land, fogs: [fogStrip(Math.min(1400, width * 1.4), 150 * scale, info.low + 28, 3), fogStrip(Math.min(1400, width * 1.5), 100 * scale, info.low + 40, 8)], weather: info.weather }
}

/** 비뚤비뚤 쌓아 올린 망루. 창 열 개는 무대가 남은 힘만큼 켠다. */
export const WINDOWS = [[-20, -62], [17, -66], [-2, -98], [-26, -122], [22, -126], [-10, -158], [16, -178], [-14, -204], [12, -226], [-4, -256]]
export function bakeTower(scale) {
  const left = -178, top = -348, right = 178, bottom = 40, canvas = canvasOf((right - left) * scale, (bottom - top) * scale), c = canvas.getContext('2d')
  c.setTransform(scale, 0, 0, scale, -left * scale, -top * scale); c.fillStyle = c.strokeStyle = INK; c.lineCap = 'round'; c.lineJoin = 'round'
  const shape = (points) => { c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill() }
  const rope = (w, ...points) => { c.lineWidth = w; c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke() }
  c.beginPath(); c.moveTo(-96, 16); c.bezierCurveTo(-74, -10, -60, -34, -34, -36); c.lineTo(36, -36); c.bezierCurveTo(62, -32, 76, -8, 98, 16); c.quadraticCurveTo(0, 30, -96, 16); c.fill()
  // 층마다 조금씩 어긋난 몸통과 처마
  shape([[-37, -30], [-41, -88], [36, -92], [38, -30]]); shape([[-54, -84], [-38, -100], [34, -104], [52, -86]])
  shape([[-34, -98], [-39, -146], [36, -150], [33, -98]]); shape([[-50, -142], [-34, -158], [34, -162], [50, -146]])
  shape([[-27, -156], [-24, -198], [32, -202], [30, -156]]); shape([[-40, -192], [-23, -208], [31, -212], [47, -198]])
  shape([[-24, -206], [-27, -246], [25, -248], [27, -206]]); shape([[-42, -240], [-26, -254], [23, -256], [40, -243]])
  shape([[-19, -252], [-17, -290], [18, -290], [19, -252]])
  // 등불 발코니
  shape([[-46, -290], [-42, -297], [42, -297], [46, -290]]); rope(2.2, [-42, -297], [-42, -313], [42, -313], [42, -297]); for (const x of [-28, -14, 0, 14, 28]) rope(1.6, [x, -297], [x, -313])
  // 굴뚝과 풍향계
  shape([[34, -146], [34, -182], [44, -183], [44, -146]]); shape([[31, -182], [31, -187], [47, -188], [47, -183]])
  // 무기 놓는 발판과 버팀목
  for (const [x, y, root] of [[128, -84, 38], [110, -170, 32], [90, -256, 24]]) for (const side of [-1, 1]) {
    shape([[side * (root - 8), y + 8], [side * (x + 27), y + 8], [side * (x + 27), y + 14], [side * (root - 8), y + 15]])
    rope(4, [side * (root - 4), y + 44], [side * (x + 6), y + 12]); rope(2, [side * (root + 14), y + 13], [side * (x - 16), y + 30])
    for (let i = 0; i < 4; i++) rope(1.4, [side * (x + 22), y + 14 + i * 5], [side * (x + 22), y + 17 + i * 5])
  }
  // 사다리
  for (const [x, a, b] of [[-62, -72, 6], [70, -158, -80], [-60, -244, -160]]) { rope(2, [x - 5, a], [x - 5, b]); rope(2, [x + 5, a], [x + 5, b]); for (let y = a + 6; y < b; y += 9) rope(1.6, [x - 5, y], [x + 5, y]) }
  // 비틀린 문과 덩굴
  c.save(); c.globalCompositeOperation = 'destination-out'
  c.lineWidth = 1; c.beginPath(); for (const y of [-84, -142, -192, -240]) { c.moveTo(-36, y - 3); c.lineTo(34, y - 6) } c.stroke()
  for (const [x, y] of WINDOWS) { c.beginPath(); c.moveTo(x - 4.6, y + 7); c.lineTo(x - 4.6, y - 3); c.arc(x, y - 3, 4.6, Math.PI, 0); c.lineTo(x + 4.6, y + 7); c.fill() }
  c.restore()
  c.fillStyle = '#26262a'; c.beginPath(); c.moveTo(-9, -36); c.lineTo(-9, -52); c.arc(0, -52, 9, Math.PI, 0); c.lineTo(9, -36); c.fill()
  c.fillStyle = INK; for (const [x, y] of WINDOWS) { c.fillRect(x - 0.7, y - 8, 1.4, 15); c.fillRect(x - 4.6, y - 1, 9.2, 1.3) }
  return { canvas, left, top, width: canvas.width / scale, height: canvas.height / scale }
}

/** 먼지가 떠다니는 빛줄기. 오른쪽으로 뻗은 부채꼴이고 높이는 부채 반각 1에 맞췄다. */
export function bakeBeam(scale) {
  const reach = 660, wide = 200, s = Math.min(1, scale * 0.6), canvas = canvasOf(reach * s, wide * 2 * s), c = canvas.getContext('2d'), random = seeded(40)
  c.setTransform(s, 0, 0, s, 0, wide * s)
  // 가장자리가 흐린 부채꼴을 여러 겹으로 쌓는다
  for (let i = 0; i < 20; i++) {
    const k = 1 - i * 0.036, fade = c.createLinearGradient(0, 0, reach, 0)
    fade.addColorStop(0, mono(255, 0.09)); fade.addColorStop(0.25, mono(255, 0.05)); fade.addColorStop(0.75, mono(255, 0.024)); fade.addColorStop(1, mono(255, 0))
    c.fillStyle = fade; c.beginPath(); c.moveTo(0, -5 * k); c.lineTo(reach, -wide * k); c.lineTo(reach, wide * k); c.lineTo(0, 5 * k); c.fill()
  }
  c.globalCompositeOperation = 'source-atop'
  for (let i = 0; i < 120; i++) { const x = 40 + random() * 560, y = (random() - 0.5) * 2 * wide * x / reach; c.fillStyle = mono(255, random() * 0.5); c.beginPath(); c.arc(x, y, 0.8 + random() * 1.5, 0, TAU); c.fill() }
  for (let i = 0; i < 16; i++) { c.fillStyle = mono(20, 0.05); const a = (random() - 0.5) * 1.8 * wide / reach; c.beginPath(); c.moveTo(0, 0); c.lineTo(reach, reach * (a - 0.012)); c.lineTo(reach, reach * (a + 0.012)); c.fill() }
  return { canvas, reach, wide, slope: Math.atan2(wide, reach) }
}

export function bakeGrain() {
  const random = seeded(77)
  return [0, 1, 2].map(() => {
    const canvas = canvasOf(256, 256), ctx = canvas.getContext('2d'), data = ctx.createImageData(256, 256)
    for (let i = 0; i < data.data.length; i += 4) { const v = random(); data.data[i] = data.data[i + 1] = data.data[i + 2] = v > 0.5 ? 255 : 0; data.data[i + 3] = Math.abs(v - 0.5) * 64 }
    ctx.putImageData(data, 0, 0)
    return canvas
  })
}

/** 쓰러지는 순간에만 터지는 빨간 폭죽 세 가지. */
export function bakeBursts(scale) {
  return [11, 23, 37].map((seed) => {
    const random = seeded(seed), canvas = canvasOf(120 * scale, 120 * scale), c = canvas.getContext('2d')
    c.setTransform(scale, 0, 0, scale, 60 * scale, 60 * scale); c.fillStyle = '#d3141c'
    const rays = 13
    for (let i = 0; i < rays; i++) {
      const a = (i + random() * 0.35) / rays * TAU, from = 13 + random() * 7, to = (i % 2 ? 36 : 48) + random() * 9, w = 0.075 + random() * 0.03
      c.beginPath(); c.moveTo(Math.cos(a) * from, Math.sin(a) * from); c.lineTo(Math.cos(a - w) * to, Math.sin(a - w) * to); c.quadraticCurveTo(Math.cos(a) * (to + 5), Math.sin(a) * (to + 5), Math.cos(a + w) * to, Math.sin(a + w) * to); c.fill()
    }
    return canvas
  })
}
