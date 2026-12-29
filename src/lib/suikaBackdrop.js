/** 움직이지 않는 그림: 여름 수박밭 풍경, 나무 과일 상자, 그리고 과일을 물어 오는 까치. */
import { BOX } from './suika.js'
import { seededRandom } from './suikaFruits.js'

const TAU = Math.PI * 2
export const POST = 17 // 상자 옆 기둥 두께
export const LIP = 50 // 상자 앞판 높이

/** 시간대별 물감. 큰 과일을 만들수록 낮 → 노을 → 밤으로 넘어간다. */
const SKIES = {
  day: {
    sky: ['#2f8fcb', '#5fb4de', '#a4d9ea', '#d9f0ee'], cloud: ['#8fb7d6', '#d3e6ef', '#fffef8'],
    ridges: ['#7fb0bd', '#4f9180', '#2f7550'], field: ['#4e9a3b', '#6bb344', '#3a8138', '#8cc552'], soil: '#a97b4b', wood: ['#c79a62', '#b98a52', '#d5ab74'], shade: '#1d4a3a',
  },
  dusk: {
    sky: ['#4a4f9c', '#b0679c', '#f08f6c', '#ffd08a'], cloud: ['#8a5a94', '#ee8d7c', '#ffe0b0'],
    ridges: ['#a5718f', '#6a4f7e', '#3f4468'], field: ['#54703f', '#7d8a44', '#3d5a3e', '#a89a4c'], soil: '#8a5a48', wood: ['#b9805a', '#a56e4c', '#cc9468'], shade: '#2b2347',
  },
  night: {
    sky: ['#0d1b45', '#16305f', '#23507a', '#3f7d93'], cloud: ['#1d3a68', '#33598a', '#6c93b5'],
    ridges: ['#2a5470', '#1c4058', '#143043'], field: ['#1d4d44', '#2a6450', '#163d3b', '#3a7859'], soil: '#33414a', wood: ['#6d6a72', '#5d5b66', '#7e7a80'], shade: '#07112b',
  },
}

function dab(ctx, x, y, length, width, angle, color, alpha) {
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.beginPath(); ctx.ellipse(x, y, length, width, angle, 0, TAU); ctx.fill()
}

const pick = (random, list) => list[Math.floor(random() * list.length)]

function paintSky(ctx, random, w, horizon, unit, tone) {
  const gradient = ctx.createLinearGradient(0, 0, 0, horizon)
  tone.sky.forEach((color, i) => gradient.addColorStop(i / 3, color))
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, horizon + unit * 20)
  for (let i = 0; i < 620; i++) {
    const y = random() * horizon
    const stop = Math.min(3, Math.max(0, Math.round((y / horizon) * 3 + (random() - 0.5) * 0.9)))
    dab(ctx, random() * w, y, unit * (26 + random() * 60), unit * (4 + random() * 8), (random() - 0.5) * 0.2, tone.sky[stop], 0.2)
  }
}

/** 가장자리만 살짝 풀린 둥근 붓 */
function softBrush(color) {
  const brush = Object.assign(document.createElement('canvas'), { width: 96, height: 96 })
  const ctx = brush.getContext('2d'), fade = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  fade.addColorStop(0, color); fade.addColorStop(0.62, color); fade.addColorStop(1, `${color}00`)
  ctx.fillStyle = fade; ctx.fillRect(0, 0, 96, 96)
  return brush
}

/** 뭉게구름: 위쪽 덩이부터 앞쪽으로, 덩이마다 그늘 → 중간 → 햇빛을 겹쳐 부풀린다. */
function paintCloud(ctx, random, x, base, width, height, tone) {
  const [shade, body, light] = tone.cloud.map(softBrush)
  const a = random() * 6, b = random() * 6
  const outline = (u) => Math.max(0, 1 - Math.abs(u) ** 2.1) * (0.66 + 0.22 * Math.sin(u * 4.2 + a) + 0.12 * Math.sin(u * 9.5 + b))
  const stamp = (brush, px, py, r, alpha) => { ctx.globalAlpha = alpha; ctx.drawImage(brush, px - r, py - r * 0.9, r * 2, r * 1.8) }
  const puffs = Array.from({ length: 230 }, () => {
    const u = random() * 2 - 1, v = random() ** 0.62
    const rise = outline(u) * v
    return { x: x + (u * width) / 2, y: base - rise * height, rise, r: height * (0.075 + random() * 0.085) * (1.25 - v * 0.45) }
  }).sort((p, q) => q.rise - p.rise)
  for (const { x: px, y, r, rise } of puffs) {
    stamp(shade, px + r * 0.16, y + r * 0.24, r * 1.06, 0.5)
    stamp(body, px, y, r, 0.8)
    stamp(light, px - r * 0.17, y - r * 0.23, r * 0.8, Math.min(0.95, 0.25 + rise * 1.5))
  }
  for (let i = 0; i < 46; i++) dab(ctx, x + (random() - 0.5) * width * 1.12, base + (random() - 0.55) * height * 0.12, width * (0.04 + random() * 0.09), height * (0.012 + random() * 0.022), 0, tone.cloud[i % 3 ? 1 : 0], 0.32)
}

/** 높은 하늘의 새털구름 */
function paintWisp(ctx, random, x, y, width, unit, tone) {
  for (let i = 0; i < 46; i++) {
    const u = random() * 2 - 1
    dab(ctx, x + (u * width) / 2, y - (1 - u * u) * unit * 10 + (random() - 0.5) * unit * 17, width * (0.05 + random() * 0.1), unit * (1 + random() * 2.6), -0.12 + random() * 0.08, tone.cloud[2], 0.16 + random() * 0.22)
  }
}

function paintRidge(ctx, random, w, base, height, color, light, unit) {
  const a = random() * 9, b = random() * 9
  const top = (x) => base - height * (0.55 + 0.3 * Math.sin((x / w) * 5 + a) + 0.15 * Math.sin((x / w) * 13 + b))
  ctx.globalAlpha = 1; ctx.fillStyle = color
  ctx.beginPath(); ctx.moveTo(0, base + unit * 30)
  for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, top(x))
  ctx.lineTo(w, base + unit * 30); ctx.fill()
  for (let i = 0; i < 260; i++) {
    const x = random() * w, depth = random()
    dab(ctx, x, top(x) + unit * 3 + depth * height * 0.7, unit * (5 + random() * 10), unit * (2.5 + random() * 4), -0.5 + random(), light, 0.1 + (1 - depth) * 0.16)
  }
}

/** 멀리 보이는 원두막 */
function paintHut(ctx, x, y, s, tone, night) {
  ctx.globalAlpha = 1
  ctx.strokeStyle = tone.shade; ctx.lineWidth = s * 0.05; ctx.lineCap = 'round'
  for (const dx of [-0.4, -0.13, 0.15, 0.42]) { ctx.beginPath(); ctx.moveTo(x + dx * s, y); ctx.lineTo(x + dx * s * 0.95, y - s * 0.95); ctx.stroke() }
  ctx.fillStyle = tone.wood[1]; ctx.fillRect(x - s * 0.52, y - s * 0.48, s * 1.04, s * 0.1)
  if (night) {
    const lamp = ctx.createRadialGradient(x, y - s * 0.66, 0, x, y - s * 0.66, s * 0.95)
    lamp.addColorStop(0, '#ffe2a0'); lamp.addColorStop(0.07, '#ffcf6bcc'); lamp.addColorStop(0.3, '#ffb94a55'); lamp.addColorStop(1, '#ffb94a00')
    ctx.fillStyle = lamp; ctx.fillRect(x - s, y - s * 1.7, s * 2, s * 2)
  }
  const random = seededRandom(77)
  ctx.fillStyle = tone.wood[0]
  ctx.beginPath(); ctx.moveTo(x - s * 0.74, y - s * 0.84); ctx.quadraticCurveTo(x - s * 0.3, y - s * 1.2, x - s * 0.06, y - s * 1.52); ctx.lineTo(x + s * 0.08, y - s * 1.52); ctx.quadraticCurveTo(x + s * 0.32, y - s * 1.2, x + s * 0.76, y - s * 0.84); ctx.closePath(); ctx.fill()
  for (let i = 0; i < 60; i++) {
    const t = random(), across = (random() - 0.5) * 2
    dab(ctx, x + across * s * (0.08 + t * 0.62), y - s * (1.48 - t * 0.62), s * 0.1, s * 0.012, Math.PI / 2 - across * 0.75, i % 2 ? tone.shade : tone.wood[2], 0.4)
  }
}

function paintMelon(ctx, x, y, r, tone) {
  dab(ctx, x + r * 0.15, y + r * 0.62, r * 1.15, r * 0.3, 0, tone.shade, 0.45)
  dab(ctx, x, y, r, r * 0.8, 0, tone.field[1], 1)
  ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.8, 0, 0, TAU); ctx.clip()
  ctx.globalAlpha = 0.6; ctx.strokeStyle = tone.shade; ctx.lineWidth = r * 0.13
  for (const bend of [-0.75, -0.28, 0.22, 0.7]) { ctx.beginPath(); ctx.ellipse(x, y, Math.abs(bend) * r, r * 0.82, 0, bend < 0 ? Math.PI / 2 : -Math.PI / 2, bend < 0 ? Math.PI * 1.5 : Math.PI / 2); ctx.stroke() }
  ctx.restore()
  dab(ctx, x - r * 0.38, y - r * 0.36, r * 0.24, r * 0.12, -0.6, '#fffce0', 0.5)
}

function paintField(ctx, random, w, h, horizon, unit, tone) {
  ctx.globalAlpha = 1; ctx.fillStyle = tone.field[0]; ctx.fillRect(0, horizon, w, h - horizon)
  const vanish = w * 0.5, depth = h - horizon
  // 소실점으로 모이는 밭고랑
  ctx.fillStyle = tone.soil
  for (let i = -16; i <= 16; i++) {
    ctx.globalAlpha = 0.5
    ctx.beginPath(); ctx.moveTo(vanish + i * unit * 16, horizon); ctx.lineTo(vanish + i * unit * 190 - unit * 22, h); ctx.lineTo(vanish + i * unit * 190 + unit * 22, h); ctx.fill()
  }
  const melons = []
  for (let i = 0; i < 2300; i++) {
    const t = (i / 2300) ** 1.5 // 0 먼 곳 → 1 가까운 곳
    const y = horizon + t * depth, size = unit * (1.8 + t * 17)
    const x = random() * w
    const row = Math.abs((((x - vanish) / (unit * (16 + t * 174))) % 1 + 1) % 1 - 0.5) // 0.5면 고랑 위
    if (row > 0.4 && random() < 0.7) continue
    if (i % 95 === 40 && t > 0.05) melons.push([x, y, size * 1.25])
    dab(ctx, x, y, size * (0.6 + random() * 0.8), size * (0.25 + random() * 0.3), (random() - 0.5) * 1.6, pick(random, tone.field), 0.55 + random() * 0.35)
  }
  for (const [x, y, r] of melons) paintMelon(ctx, x, y, r, tone)
}

/** 상자가 놓인 평상 */
function paintDeck(ctx, random, w, h, top, unit, tone) {
  const plank = unit * 30
  ctx.globalAlpha = 0.45; ctx.fillStyle = tone.shade; ctx.fillRect(0, top - unit * 7, w, unit * 8)
  for (let y = top, row = 0; y < h; y += plank, row++) {
    ctx.globalAlpha = 1; ctx.fillStyle = tone.wood[row % 3]; ctx.fillRect(0, y, w, plank + 1)
    for (let i = 0; i < 60; i++) dab(ctx, random() * w, y + random() * plank, unit * (20 + random() * 70), unit * (0.6 + random() * 1.2), (random() - 0.5) * 0.03, random() < 0.5 ? tone.wood[2] : tone.shade, 0.14)
    ctx.globalAlpha = 0.5; ctx.fillStyle = tone.shade; ctx.fillRect(0, y + plank - unit * 1.6, w, unit * 1.8)
    ctx.globalAlpha = 0.4; ctx.fillStyle = '#fff6da'; ctx.fillRect(0, y, w, unit)
  }
}

export function paintLandscape(canvas, time, { deckTop, unit }) {
  const ctx = canvas.getContext('2d'), { width: w, height: h } = canvas
  const tone = SKIES[time], random = seededRandom(2026)
  const horizon = Math.min(h * 0.62, deckTop - unit * 70)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  paintSky(ctx, random, w, horizon, unit, tone)
  if (time === 'night') {
    for (let i = 0; i < 130; i++) dab(ctx, random() * w, random() * horizon * 0.8, unit * (0.6 + random() * 1.5), unit * (0.6 + random() * 1.5), 0, '#fff6d8', 0.4 + random() * 0.6)
    const mx = w * 0.84, my = h * 0.15, r = unit * 33
    const halo = ctx.createRadialGradient(mx, my, r * 0.6, mx, my, r * 4)
    halo.addColorStop(0, '#fff1c455'); halo.addColorStop(1, '#fff1c400')
    ctx.globalAlpha = 1; ctx.fillStyle = halo; ctx.fillRect(mx - r * 4, my - r * 4, r * 8, r * 8)
    const moon = Object.assign(document.createElement('canvas'), { width: Math.ceil(r * 2), height: Math.ceil(r * 2) }), carve = moon.getContext('2d')
    carve.fillStyle = '#fff1c4'; carve.beginPath(); carve.arc(r, r, r, 0, TAU); carve.fill()
    carve.globalCompositeOperation = 'destination-out'; carve.beginPath(); carve.arc(r * 0.62, r * 0.8, r * 0.88, 0, TAU); carve.fill()
    ctx.drawImage(moon, mx - r, my - r)
  }
  paintCloud(ctx, random, w * 0.13, horizon * 1.0, Math.max(w * 0.46, unit * 330), horizon * 0.7, tone)
  paintCloud(ctx, random, w * 0.9, horizon * 1.0, Math.max(w * 0.4, unit * 290), horizon * 0.46, tone)
  paintWisp(ctx, random, w * 0.66, horizon * 0.24, unit * 330, unit, tone)
  paintWisp(ctx, random, w * 0.3, horizon * 0.13, unit * 220, unit, tone)
  tone.ridges.forEach((color, i) => paintRidge(ctx, random, w, horizon + unit * i * 5, unit * (92 - i * 24), color, tone.ridges[Math.max(0, i - 1)], unit))
  paintField(ctx, random, w, h, horizon + unit * 8, unit, tone)
  paintHut(ctx, w * 0.12, horizon + unit * 46, unit * 92, tone, time === 'night')
  paintDeck(ctx, random, w, h, deckTop, unit, tone)
  ctx.globalAlpha = 1
}

function plank(ctx, random, x, y, w, h, color, upright = false) {
  ctx.globalAlpha = 1; ctx.fillStyle = color; ctx.fillRect(x, y, w, h)
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip()
  const long = upright ? h : w, short = upright ? w : h
  for (let i = 0; i < long / 5; i++) {
    const along = random() * long, across = random() * short
    const [px, py] = upright ? [x + across, y + along] : [x + along, y + across]
    dab(ctx, px, py, 14 + random() * 46, 0.5 + random() * 1.1, (upright ? Math.PI / 2 : 0) + (random() - 0.5) * 0.03, random() < 0.45 ? '#f0cf96' : '#7c4f26', 0.2)
  }
  ctx.restore()
  ctx.globalAlpha = 0.5; ctx.fillStyle = '#ffe9bd'; ctx.fillRect(x, y, upright ? 1.6 : w, upright ? h : 1.6)
  ctx.globalAlpha = 0.4; ctx.fillStyle = '#5b3414'
  if (upright) ctx.fillRect(x + w - 1.8, y, 1.8, h); else ctx.fillRect(x, y + h - 1.8, w, 1.8)
  ctx.globalAlpha = 1
}

const nail = (ctx, x, y) => { dab(ctx, x + 0.5, y + 0.7, 2.5, 2.5, 0, '#4a2c12', 0.5); dab(ctx, x, y, 2.1, 2.1, 0, '#8d8a86', 1); dab(ctx, x - 0.6, y - 0.7, 0.8, 0.8, 0, '#fff', 0.8) }

/** 상자 뒤쪽(과일 뒤에 깔린다): 하늘빛 습자지를 댄 안쪽과 뒷판 테두리 */
export function paintCrateBack(ctx) {
  const random = seededRandom(31)
  ctx.save()
  const lining = ctx.createLinearGradient(0, 0, 0, BOX.height)
  lining.addColorStop(0, '#eef6f3'); lining.addColorStop(1, '#c9dfe0')
  ctx.fillStyle = lining; ctx.fillRect(0, 0, BOX.width, BOX.height)
  ctx.beginPath(); ctx.rect(0, 0, BOX.width, BOX.height); ctx.clip()
  // 구겨진 습자지: 넓고 옅은 접힌 면과, 빛을 받는 가는 접힘선
  for (let i = 0; i < 46; i++) {
    const x = random() * BOX.width, y = random() * BOX.height, reach = 90 + random() * 130, a = random() * TAU
    const ex = x + Math.cos(a) * reach, ey = y + Math.sin(a) * reach
    ctx.globalAlpha = 0.065; ctx.fillStyle = i % 2 ? '#ffffff' : '#6f9fa8'
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.lineTo(x + Math.cos(a + 0.8) * reach * 0.8, y + Math.sin(a + 0.8) * reach * 0.8); ctx.fill()
    for (const [color, shift, alpha] of [['#7fa9b1', 1, 0.16], ['#ffffff', 0, 0.5]]) {
      ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(x + shift, y + shift); ctx.lineTo(ex + shift, ey + shift); ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
  for (const [x0, x1, alpha] of [[0, 46, 0.3], [BOX.width, BOX.width - 30, 0.16]]) {
    const side = ctx.createLinearGradient(x0, 0, x1, 0)
    side.addColorStop(0, `rgba(44,78,92,${alpha})`); side.addColorStop(1, 'rgba(44,78,92,0)')
    ctx.fillStyle = side; ctx.fillRect(0, 0, BOX.width, BOX.height)
  }
  const floor = ctx.createLinearGradient(0, BOX.height, 0, BOX.height - 70)
  floor.addColorStop(0, 'rgba(44,78,92,0.34)'); floor.addColorStop(1, 'rgba(44,78,92,0)')
  ctx.fillStyle = floor; ctx.fillRect(0, BOX.height - 70, BOX.width, 70)
  ctx.restore()
  // 이 테두리가 곧 넘치면 안 되는 선이다.
  plank(ctx, random, -POST, -7, BOX.width + POST * 2, 13, '#b27a43')
}

/** 상자 앞쪽(과일 앞에 온다): 기둥과 앞판 */
export function paintCrateFront(ctx) {
  const random = seededRandom(32)
  plank(ctx, random, -POST, -13, POST, BOX.height + LIP + 10, '#c98f52', true)
  plank(ctx, random, BOX.width, -13, POST, BOX.height + LIP + 10, '#bd8347', true)
  plank(ctx, random, -POST - 5, BOX.height, BOX.width + POST * 2 + 10, LIP, '#d09a5c')
  for (const x of [-POST / 2, BOX.width + POST / 2]) for (const y of [0, BOX.height + 13, BOX.height + LIP - 13]) nail(ctx, x, y)
}

/** 까치. (0,0)이 발끝이고, 오른쪽을 본다. flap은 날갯짓 위상, lean은 몸 기울기. */
export function drawMagpie(ctx, { flap, lean, facing, blink }) {
  const wing = Math.sin(flap)
  const shape = (color, draw) => { ctx.fillStyle = color; ctx.beginPath(); draw(); ctx.fill() }
  ctx.save()
  ctx.scale(facing, 1); ctx.rotate(lean); ctx.translate(0, -27 - wing * 2.5)
  // 뒤쪽 날개
  ctx.save(); ctx.translate(-1, -8); ctx.rotate(-0.55 - wing * 0.75)
  shape('#182a4d', () => { ctx.moveTo(0, 5); ctx.quadraticCurveTo(-8, -28, -34, -40); ctx.quadraticCurveTo(-30, -12, -10, 8) }); ctx.restore()
  // 긴 꼬리
  ctx.save(); ctx.translate(-19, 3); ctx.rotate(0.2 + wing * 0.09)
  shape('#141c2e', () => { ctx.moveTo(4, -6); ctx.quadraticCurveTo(-26, -7, -58, -1); ctx.lineTo(-54, 5); ctx.quadraticCurveTo(-24, 8, 5, 6) })
  shape('#23688a', () => { ctx.moveTo(-4, -3); ctx.quadraticCurveTo(-26, -4, -50, 0); ctx.quadraticCurveTo(-26, 1, -4, 1) }); ctx.restore()
  // 다리
  ctx.strokeStyle = '#26242c'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'
  for (const x of [-4, 5]) { ctx.beginPath(); ctx.moveTo(x, 12); ctx.lineTo(x * 0.7, 25 + wing * 2.5); ctx.stroke() }
  // 몸통, 흰 배, 머리
  shape('#1b2236', () => ctx.ellipse(0, 0, 23, 16, -0.22, 0, TAU))
  shape('#fbfaf3', () => ctx.ellipse(3, 6, 17, 9.5, -0.2, 0, TAU))
  shape('#1b2236', () => ctx.ellipse(18, -13, 13, 12, 0.1, 0, TAU))
  shape('#2f3a57', () => ctx.ellipse(15, -18, 7, 4.5, -0.4, 0, TAU))
  shape('#343741', () => { ctx.moveTo(29, -17); ctx.quadraticCurveTo(40, -15, 43, -10); ctx.quadraticCurveTo(35, -9, 28, -9) })
  shape('#fbfaf3', () => ctx.ellipse(21, -15, 3.7, blink ? 0.6 : 3.9, 0, 0, TAU))
  if (!blink) shape('#141c2e', () => ctx.arc(22.1, -14.4, 2.1, 0, TAU))
  ctx.globalAlpha = 0.5; shape('#ff7d75', () => ctx.ellipse(16, -8, 3.4, 2.2, 0, 0, TAU)); ctx.globalAlpha = 1
  // 앞쪽 날개: 어깨의 흰 깃과 푸른 윤기
  ctx.save(); ctx.translate(-3, -5); ctx.rotate(-0.15 - wing * 0.95)
  shape('#1b2236', () => { ctx.moveTo(9, 3); ctx.quadraticCurveTo(-2, -30, -36, -46); ctx.quadraticCurveTo(-38, -18, -12, 9); ctx.quadraticCurveTo(0, 13, 9, 3) })
  shape('#2b6fa0', () => { ctx.moveTo(-6, -8); ctx.quadraticCurveTo(-14, -28, -32, -39); ctx.quadraticCurveTo(-31, -20, -14, -1) })
  shape('#fbfaf3', () => ctx.ellipse(-3, 0, 9, 5.5, 0.9, 0, TAU)); ctx.restore()
  ctx.restore()
}
