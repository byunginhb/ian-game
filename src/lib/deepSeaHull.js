/** 잠수정 안쪽 벽과 계기. 벽은 한 번 굽고, 바늘·숫자·전등·표본병만 프레임마다 얹는다. */
import { canvasOf, seeded } from './arcadeStage.js'
import { MONO, TAU, mix, sprinkle } from './deepSeaArt.js'
import { localize } from './locale.js'

/** 창과 계기의 자리. 세로 화면은 창 아래에, 가로 화면은 창 양옆에 계기를 둔다. */
export function cockpit(width, height) {
  if (width > height * 1.05) {
    const R = Math.min((height - 10) / 2, width * 0.28), cx = width / 2, cy = height / 2, space = cx - R - 26, w = Math.min(space, 380)
    const leftX = 13 + (space - w) / 2, rightX = cx + R + 13 + (space - w) / 2, top = 62, room = height - top - 12
    const screen = { x: leftX, w, h: Math.min(170, room * 0.46) }, jars = { x: leftX, w, h: Math.min(96, room * 0.36) }, dial = { r: Math.min(w * 0.24, room * 0.24, 84) }, drum = { w: Math.min(w, 260), h: Math.min(64, room * 0.24) }
    const leftY = top + Math.max(0, (room - screen.h - jars.h - 16) / 2), rightH = dial.r * 2 + drum.h + 22, rightY = top + Math.max(0, (room - rightH) / 2)
    return {
      wide: true, port: { x: cx, y: cy, R }, screen: { ...screen, y: leftY }, jars: { ...jars, y: leftY + screen.h + 16 },
      drum: { ...drum, x: rightX + (w - drum.w) / 2, y: rightY }, dial: { ...dial, x: rightX + w * 0.3, y: rightY + drum.h + 22 + dial.r }, lamps: { x: rightX + w * 0.77, y: rightY + drum.h + 22 + dial.r, r: Math.min(dial.r * 0.27, 19), gap: dial.r * 0.7 },
    }
  }
  const R = Math.min(width / 2 - 5, (height - 212) / 2 - 4), cx = width / 2, cy = R + 5, top = cy + R + 9, room = height - top - 12, w = Math.min(width - 24, 560), x = (width - w) / 2
  const screen = { x, y: top, w, h: Math.min(104, room * 0.36) }, jars = { x, w, h: Math.min(72, room * 0.27) }, gauges = room - screen.h - jars.h - 20, y = screen.y + screen.h + 10
  const r = Math.min(gauges / 2, w * 0.18, 76), mid = y + gauges / 2, lampR = Math.min(gauges / 9.4, 15), drumX = x + r * 2 + 22, drumW = Math.min(x + w - lampR * 3 - 20 - drumX, 230)
  return {
    wide: false, port: { x: cx, y: cy, R }, screen, jars: { ...jars, y: y + gauges + 10 },
    dial: { x: x + r + 4, y: mid, r }, drum: { x: drumX, y: mid - Math.min(38, gauges * 0.36), w: drumW, h: Math.min(56, gauges * 0.54) }, lamps: { x: x + w - lampR * 1.6, y: mid, r: lampR, gap: gauges / 3 },
  }
}

const bolt = (ctx, x, y, r, turn) => {
  ctx.fillStyle = 'rgba(20,18,14,.45)'; ctx.beginPath(); ctx.arc(x + r * 0.16, y + r * 0.26, r * 1.16, 0, TAU); ctx.fill()
  ctx.fillStyle = mix(ctx, [[0, '#d9d7cc'], [0.6, '#8b8a80'], [1, '#4a4943']], x - r * 0.4, y - r * 0.5, 0, x, y, r * 1.1); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill()
  ctx.fillStyle = '#3b3a35'; ctx.beginPath(); for (let i = 0; i < 6; i++) ctx.lineTo(x + Math.cos(turn + (i * TAU) / 6) * r * 0.5, y + Math.sin(turn + (i * TAU) / 6) * r * 0.5); ctx.fill()
}
const inset = (ctx, x, y, w, h, r, fill) => { // 벽에 파 넣은 자리
  ctx.fillStyle = mix(ctx, [[0, '#2c2b27'], [1, '#d2cfc0']], 0, y - 5, 0, y + h + 5); ctx.beginPath(); ctx.roundRect(x - 4, y - 4, w + 8, h + 8, r + 4); ctx.fill()
  ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill()
}

export function bakeHull(width, height, dpr, plan) {
  const canvas = canvasOf(width * dpr, height * dpr), ctx = canvas.getContext('2d'), random = seeded(21), { port, dial, drum, jars, lamps } = plan
  ctx.scale(dpr, dpr)
  // 오래된 베이지색 에나멜. 창에서 새어 든 물빛이 가까운 곳을 식힌다.
  ctx.fillStyle = '#7d7a6d'; ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = mix(ctx, [[0, '#fff2cf38'], [0.6, '#fff2cf00'], [1, '#1a181360']], 0, 0, width * 0.35, height); ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = mix(ctx, [[0, '#2f6b80aa'], [0.4, '#3c687655'], [1, '#3c687600']], port.x, port.y, port.R * 0.95, port.x, port.y, port.R * 1.55); ctx.fillRect(0, 0, width, height)
  for (let i = 0; i < 90; i++) { ctx.globalAlpha = 0.04 + random() * 0.09; ctx.strokeStyle = random() > 0.5 ? '#f4ecd2' : '#2b2923'; ctx.lineWidth = 0.6 + random(); const x = random() * width, y = random() * height; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (random() - 0.5) * 60, y + (random() - 0.3) * 50); ctx.stroke() }
  ctx.globalAlpha = 1
  sprinkle(ctx, canvas.width, canvas.height, 0.75)
  // 판 이음매
  const seam = (x0, y0, x1, y1) => { ctx.lineWidth = 2; ctx.strokeStyle = '#34322b'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.lineWidth = 1; ctx.strokeStyle = '#cfcab580'; ctx.beginPath(); ctx.moveTo(x0 + 1.5, y0 + 1.5); ctx.lineTo(x1 + 1.5, y1 + 1.5); ctx.stroke() }
  if (plan.wide) { seam(port.x, 0, port.x, height); seam(0, 54, width, 54) } else seam(0, plan.screen.y + plan.screen.h + 4, width, plan.screen.y + plan.screen.h + 4)
  // 창틀: 두꺼운 강철 고리, 볼트, 안쪽 고무
  const R = port.R, rim = R * 0.905
  ctx.fillStyle = 'rgba(15,14,11,.4)'; ctx.beginPath(); ctx.arc(port.x + 2, port.y + 5, R * 1.012, 0, TAU); ctx.fill()
  const steel = ctx.createConicGradient ? ctx.createConicGradient(-2.2, port.x, port.y) : null
  if (steel) for (const [at, color] of [[0, '#e6e4da'], [0.12, '#a09e94'], [0.27, '#5c5b55'], [0.42, '#8d8b82'], [0.55, '#4b4a45'], [0.7, '#77756d'], [0.86, '#c4c2b7'], [1, '#e6e4da']]) steel.addColorStop(at, color)
  ctx.fillStyle = steel ?? '#97958b'; ctx.beginPath(); ctx.arc(port.x, port.y, R, 0, TAU); ctx.fill()
  for (let i = 0; i < 26; i++) { ctx.globalAlpha = 0.09; ctx.strokeStyle = i % 2 ? '#fff' : '#111'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.arc(port.x, port.y, rim + ((R - rim) * i) / 26, 0, TAU); ctx.stroke() }
  ctx.globalAlpha = 1
  const bolts = R > 240 ? 28 : 20
  for (let i = 0; i < bolts; i++) { const a = (i / bolts) * TAU + 0.12; bolt(ctx, port.x + Math.cos(a) * (R + rim) / 2, port.y + Math.sin(a) * (R + rim) / 2, (R - rim) * 0.27, a * 3.1) }
  ctx.fillStyle = '#15171a'; ctx.beginPath(); ctx.arc(port.x, port.y, rim, 0, TAU); ctx.fill()
  // 유리 자리를 뚫는다
  const glass = R * 0.87
  ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(port.x, port.y, glass, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'
  // 두꺼운 아크릴 창: 가장자리로 갈수록 어둡고, 안쪽 모서리에 옅은 빛
  ctx.fillStyle = mix(ctx, [[0, '#00060a00'], [0.72, '#00060a00'], [0.93, '#00060a9a'], [1, '#00060af0']], port.x, port.y, 0, port.x, port.y, glass); ctx.beginPath(); ctx.arc(port.x, port.y, glass, 0, TAU); ctx.fill()
  ctx.lineWidth = R * 0.012; ctx.strokeStyle = 'rgba(190,232,240,.24)'; ctx.beginPath(); ctx.arc(port.x, port.y, glass * 0.965, 2.5, 4.1); ctx.stroke()
  ctx.strokeStyle = 'rgba(190,232,240,.1)'; ctx.beginPath(); ctx.arc(port.x, port.y, glass * 0.93, -0.5, 0.75); ctx.stroke()
  // 산소계 문자판
  ctx.fillStyle = 'rgba(15,14,11,.45)'; ctx.beginPath(); ctx.arc(dial.x + 1, dial.y + 3, dial.r * 1.03, 0, TAU); ctx.fill()
  ctx.fillStyle = mix(ctx, [[0, '#dcdacf'], [0.5, '#7c7a71'], [1, '#c0beb2']], dial.x - dial.r, dial.y - dial.r, dial.x + dial.r, dial.y + dial.r); ctx.beginPath(); ctx.arc(dial.x, dial.y, dial.r, 0, TAU); ctx.fill()
  const face = dial.r * 0.87
  ctx.fillStyle = mix(ctx, [[0, '#f3efdf'], [1, '#cfc9b4']], dial.x, dial.y - face * 0.3, 0, dial.x, dial.y, face); ctx.beginPath(); ctx.arc(dial.x, dial.y, face, 0, TAU); ctx.fill()
  ctx.lineCap = 'butt'; ctx.lineWidth = face * 0.12; ctx.strokeStyle = '#b4452f'; ctx.beginPath(); ctx.arc(dial.x, dial.y, face * 0.8, DIAL_FROM, DIAL_FROM + DIAL_SWEEP * 0.25); ctx.stroke()
  for (let i = 0; i <= 20; i++) { const a = DIAL_FROM + (DIAL_SWEEP * i) / 20, big = i % 5 === 0; ctx.strokeStyle = '#23231f'; ctx.lineWidth = big ? 2.2 : 1; ctx.beginPath(); ctx.moveTo(dial.x + Math.cos(a) * face * 0.92, dial.y + Math.sin(a) * face * 0.92); ctx.lineTo(dial.x + Math.cos(a) * face * (big ? 0.68 : 0.78), dial.y + Math.sin(a) * face * (big ? 0.68 : 0.78)); ctx.stroke() }
  const label = (text, x, y, size, color) => { ctx.font = `700 ${size}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = color; ctx.fillText(text, x, y) }
  label(localize('산소', 'Oxygen'), dial.x, dial.y + face * 0.55, Math.max(11, face * 0.27), '#23231f')
  // 수심계 창
  inset(ctx, drum.x, drum.y, drum.w, drum.h, 4, '#121310')
  if (!plan.wide) label(localize('수심', 'Depth'), drum.x + drum.w / 2, drum.y + drum.h + 15, 13, '#201f1a')
  // 목숨 전등 받침
  for (const [x, y] of lampSpots(lamps)) { ctx.fillStyle = 'rgba(15,14,11,.4)'; ctx.beginPath(); ctx.arc(x + 1, y + 2.5, lamps.r * 1.5, 0, TAU); ctx.fill(); ctx.fillStyle = mix(ctx, [[0, '#d5d3c8'], [1, '#615f58']], x - lamps.r, y - lamps.r, x + lamps.r, y + lamps.r); ctx.beginPath(); ctx.arc(x, y, lamps.r * 1.42, 0, TAU); ctx.fill(); ctx.fillStyle = '#26251f'; ctx.beginPath(); ctx.arc(x, y, lamps.r * 1.1, 0, TAU); ctx.fill() }
  // 표본병 선반
  inset(ctx, jars.x, jars.y, jars.w, jars.h, 6, mix(ctx, [[0, '#1d2322'], [1, '#33393a']], 0, jars.y, 0, jars.y + jars.h))
  ctx.fillStyle = '#5e5c52'; ctx.fillRect(jars.x, jars.y + jars.h * 0.9, jars.w, jars.h * 0.1)
  return canvas
}
export const DIAL_FROM = Math.PI * 0.78, DIAL_SWEEP = Math.PI * 1.44
export const lampSpots = ({ x, y, r, gap }) => [-1, 0, 1].map((i) => [x, y + i * Math.max(gap, r * 3.05)])

/** 불 켜진 전등, 꺼진 전등 */
export function bakeLamp(r, dpr, on) {
  const S = r * 5 * dpr, canvas = canvasOf(S, S), ctx = canvas.getContext('2d'), c = r * 2.5
  ctx.scale(dpr, dpr)
  if (on) { ctx.fillStyle = mix(ctx, [[0, '#ffe3a880'], [1, '#ffe3a800']], c, c, r * 0.6, c, c, r * 2.5); ctx.fillRect(0, 0, c * 2, c * 2) }
  ctx.fillStyle = on ? mix(ctx, [[0, '#fffbe8'], [0.45, '#ffe2a0'], [1, '#c98f3c']], c - r * 0.2, c - r * 0.3, 0, c, c, r) : mix(ctx, [[0, '#6b675b'], [1, '#2d2b25']], c - r * 0.3, c - r * 0.4, 0, c, c, r)
  ctx.beginPath(); ctx.arc(c, c, r, 0, TAU); ctx.fill()
  ctx.strokeStyle = '#ffffff50'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(c, c, r * 0.72, 3.5, 5); ctx.stroke()
  return canvas
}

/** 표본병. full이면 작은 해파리가 떠 있다. state: wait | full | empty */
export function bakeJar(w, h, dpr, state, [r, g, b]) {
  const canvas = canvasOf(w * dpr, h * dpr), ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)
  const x = w * 0.18, y = h * 0.2, bw = w * 0.64, bh = h * 0.74
  if (state === 'full') { ctx.fillStyle = mix(ctx, [[0, `rgba(${r},${g},${b},.5)`], [1, `rgba(${r},${g},${b},0)`]], w / 2, h * 0.56, 0, w / 2, h * 0.56, w * 0.6); ctx.fillRect(0, 0, w, h) }
  ctx.fillStyle = state === 'full' ? `rgba(${r * 0.35},${g * 0.45},${b * 0.5},.75)` : 'rgba(120,150,152,.16)'; ctx.beginPath(); ctx.roundRect(x, y, bw, bh, w * 0.12); ctx.fill()
  if (state === 'full') {
    const cx = w / 2, cy = h * 0.5, q = Math.min(bw * 0.32, bh * 0.26)
    ctx.fillStyle = `rgba(${r},${g},${b},.9)`; ctx.beginPath(); ctx.moveTo(cx - q, cy + q * 0.3); ctx.bezierCurveTo(cx - q, cy - q * 1.1, cx + q, cy - q * 1.1, cx + q, cy + q * 0.3); ctx.quadraticCurveTo(cx, cy + q * 0.7, cx - q, cy + q * 0.3); ctx.fill()
    ctx.strokeStyle = `rgba(${r},${g},${b},.75)`; ctx.lineWidth = 1.1; ctx.beginPath(); for (let i = -2; i <= 2; i++) { ctx.moveTo(cx + i * q * 0.36, cy + q * 0.5); ctx.quadraticCurveTo(cx + i * q * 0.5, cy + q * 1.1, cx + i * q * 0.3, cy + q * 1.7) } ctx.stroke()
    ctx.fillStyle = '#ffffff80'; ctx.beginPath(); ctx.ellipse(cx - q * 0.3, cy - q * 0.25, q * 0.26, q * 0.14, -0.5, 0, TAU); ctx.fill()
  }
  if (state === 'empty') { ctx.strokeStyle = 'rgba(190,200,198,.35)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(w * 0.38, h * 0.5); ctx.lineTo(w * 0.62, h * 0.7); ctx.moveTo(w * 0.62, h * 0.5); ctx.lineTo(w * 0.38, h * 0.7); ctx.stroke() }
  ctx.strokeStyle = `rgba(214,236,238,${state === 'empty' ? 0.3 : 0.6})`; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.roundRect(x, y, bw, bh, w * 0.12); ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,.32)'; ctx.fillRect(x + bw * 0.12, y + bh * 0.14, bw * 0.07, bh * 0.6)
  ctx.fillStyle = mix(ctx, [[0, '#cfcdc2'], [1, '#6f6d64']], 0, h * 0.08, 0, h * 0.22); ctx.beginPath(); ctx.roundRect(x + bw * 0.06, h * 0.08, bw * 0.88, h * 0.14, 2); ctx.fill()
  return canvas
}

/** 드럼 숫자 띠: 0~9, 0. 한 칸의 높이는 h. */
export function bakeDigits(w, h, dpr) {
  const canvas = canvasOf(w * dpr, h * 11 * dpr), ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)
  ctx.fillStyle = '#1a1b18'; ctx.fillRect(0, 0, w, h * 11)
  ctx.font = `700 ${Math.min(h * 0.86, w * 1.5)}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#f2eedd'
  for (let i = 0; i <= 10; i++) ctx.fillText(String(i % 10), w / 2, h * (i + 0.53))
  return canvas
}
export function drawDrum(ctx, digits, { x, y, w, h }, depth) {
  const cell = w / 5, scale = digits.height / 11
  let carry = depth % 1
  for (let i = 4; i >= 0; i--) {
    const unit = 10 ** (4 - i), digit = Math.floor(depth / unit) % 10, offset = digit + carry
    ctx.drawImage(digits, 0, offset * scale, digits.width, scale, x + i * cell + 1, y, cell - 2, h)
    carry = digit === 9 ? carry : 0
  }
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x, y, w, h * 0.14); ctx.fillRect(x, y + h * 0.86, w, h * 0.14)
}

/** 뒤에서 빛이 드는 옅은 바다빛 액정. lines는 [글, 크기 비율] 목록이다. */
export function bakeScreen({ w, h }, dpr, lines, alarm) {
  const canvas = canvasOf((w + 8) * dpr, (h + 8) * dpr), ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr); ctx.translate(4, 4)
  inset(ctx, 0, 0, w, h, 6, alarm ? '#d8b9a2' : '#a9c5ba')
  ctx.fillStyle = mix(ctx, [[0, '#f2fff855'], [1, '#26443c55']], w * 0.4, h * 0.3, 0, w * 0.5, h * 0.5, w * 0.62); ctx.beginPath(); ctx.roundRect(0, 0, w, h, 6); ctx.fill()
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#10211e'
  const total = lines.reduce((sum, [, size]) => sum + size, 0)
  let y = h * (0.5 - total / 2) + h * 0.015
  for (const [text, ratio] of lines) {
    let size = h * ratio * 0.86
    ctx.font = `700 ${size}px ${MONO}`
    const wide = ctx.measureText(text).width
    if (wide > w * 0.92) { size *= (w * 0.92) / wide; ctx.font = `700 ${size}px ${MONO}` }
    ctx.fillText(text, w / 2, y + (h * ratio) / 2); y += h * ratio
  }
  return { canvas, w: w + 8, h: h + 8 }
}

/** 메뉴 바다에 떠 있는 우리 잠수정. 300x190 좌표. */
export function paintSub(canvas) {
  const ctx = canvas.getContext('2d'), k = canvas.width / 300
  ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, 300, 190)
  const body = (path, stops, box) => { ctx.fillStyle = mix(ctx, stops, ...box); ctx.fill(path) }
  const hull = [[0, '#fdf6df'], [0.42, '#e0d3a9'], [1, '#6f6544']], steel = [[0, '#aeb6b6'], [1, '#3c4648']]
  const skid = new Path2D('M52 160h176q12 0 16-9h8q-3 18-22 18H52q-10 0-10-5t10-4Z'); body(skid, steel, [0, 150, 0, 172])
  for (const x of [84, 150, 206]) { ctx.fillStyle = '#566062'; ctx.fillRect(x, 134, 7, 30) }
  body(new Path2D('M28 74h30v54H28q-10-8-10-27t10-27Z'), steel, [0, 74, 0, 128])
  for (let i = 0; i < 4; i++) { ctx.fillStyle = '#20282a66'; ctx.fillRect(22, 82 + i * 11, 34, 3) }
  body(new Path2D('M118 48q0-20 16-20h32q16 0 16 20v8h-64Z'), hull, [0, 24, 0, 70])
  body(new Path2D('M50 60q14-12 46-12h92q80 0 80 52t-80 52H96q-32 0-46-12-10-14-10-40t10-40Z'), hull, [0, 46, 0, 152])
  ctx.fillStyle = '#c0452c'; ctx.beginPath(); ctx.roundRect(56, 92, 104, 10, 2); ctx.fill()
  ctx.strokeStyle = '#5d553866'; ctx.lineWidth = 1.4; for (const x of [96, 142]) { ctx.beginPath(); ctx.moveTo(x, 49); ctx.quadraticCurveTo(x - 5, 100, x, 151); ctx.stroke() }
  ctx.fillStyle = mix(ctx, [[0, '#e2e4de'], [1, '#5f625e']], 190, 60, 260, 140); ctx.beginPath(); ctx.arc(222, 99, 40, 0, TAU); ctx.fill()
  ctx.fillStyle = mix(ctx, [[0, '#a8e2ea'], [0.4, '#2b6f86'], [1, '#062231']], 210, 84, 2, 222, 99, 34); ctx.beginPath(); ctx.arc(222, 99, 31, 0, TAU); ctx.fill()
  for (let i = 0; i < 12; i++) bolt(ctx, 222 + Math.cos(i * 0.5236) * 35.6, 99 + Math.sin(i * 0.5236) * 35.6, 2, i)
  ctx.strokeStyle = '#ffffffa0'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(222, 99, 24, 3.5, 4.5); ctx.stroke()
  for (const [x, y] of [[188, 40], [246, 150]]) { ctx.fillStyle = '#596365'; ctx.fillRect(x - 14, y - 6, 16, 13); ctx.fillStyle = '#fff6d0'; ctx.beginPath(); ctx.ellipse(x + 3, y, 5, 8, 0, 0, TAU); ctx.fill() }
}
