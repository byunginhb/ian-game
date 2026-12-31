/** 그림자 괴물들. 오른쪽을 보고 걷는 자세를 한 바퀴(p: 0~1)로 그린다. 바닥이 y=0, 위가 음수. */
const INK = '#0a0a0c', PAPER = '#f3f0e8', TAU = Math.PI * 2
const wave = (p, shift = 0) => Math.sin((p + shift) * TAU)

const fill = (ctx, draw, style = INK) => { ctx.fillStyle = style; ctx.beginPath(); draw(ctx); ctx.fill() }
const line = (ctx, width, draw, style = INK) => { ctx.strokeStyle = style; ctx.lineWidth = width; ctx.beginPath(); draw(ctx); ctx.stroke() }
/** 가죽 인형처럼 빛이 새는 구멍 */
const cut = (ctx, draw) => { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; fill(ctx, draw, '#000'); ctx.restore() }
const cutLine = (ctx, width, draw) => { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; line(ctx, width, draw, '#000'); ctx.restore() }
const eye = (ctx, x, y, r, lookX = 0.35, lookY = 0.1, pupil = 0.42) => {
  fill(ctx, (c) => c.arc(x, y, r, 0, TAU), PAPER)
  fill(ctx, (c) => c.arc(x + r * lookX, y + r * lookY, r * pupil, 0, TAU))
}

/** 엉덩이(x, y)와 발끝(fx, fy) 사이를 두 마디로 잇는다. bend는 무릎이 꺾이는 쪽. */
function limb(ctx, x, y, fx, fy, upper, lower, bend, thick, thin) {
  const dx = fx - x, dy = fy - y, far = Math.min(upper + lower - 0.5, Math.hypot(dx, dy)), base = Math.atan2(dy, dx)
  const open = Math.acos(Math.max(-1, Math.min(1, (upper * upper + far * far - lower * lower) / (2 * upper * far))))
  const kx = x + Math.cos(base + open * bend) * upper, ky = y + Math.sin(base + open * bend) * upper
  const ex = x + Math.cos(base) * far, ey = y + Math.sin(base) * far
  const seg = (ax, ay, bx, by, wa, wb) => {
    const a = Math.atan2(by - ay, bx - ax), sx = Math.sin(a), cx = Math.cos(a)
    fill(ctx, (c) => { c.arc(ax, ay, wa, a + Math.PI / 2, a - Math.PI / 2); c.lineTo(bx + sx * wb, by - cx * wb); c.arc(bx, by, wb, a - Math.PI / 2, a + Math.PI / 2); c.closePath() })
  }
  seg(x, y, kx, ky, thick, (thick + thin) / 2); seg(kx, ky, ex, ey, (thick + thin) / 2, thin)
  return [ex, ey]
}
/** 걸을 때 발이 지나는 길: 절반은 땅을 딛고 뒤로, 절반은 들려서 앞으로 */
const step = (p, stride, lift) => {
  const t = ((p % 1) + 1) % 1
  return t < 0.5 ? [stride * (0.5 - t * 2), 0] : [stride * (-0.5 + (t - 0.5) * 2), -Math.sin((t - 0.5) * TAU) * lift]
}

function blob(ctx, p) {
  const s = wave(p) * 0.5 + 0.5, w = 25 + s * 9, h = 36 - s * 11, lean = 5 + s * 5
  fill(ctx, (c) => {
    c.moveTo(-w - 12 - s * 8, 0)
    c.quadraticCurveTo(-w, -3, -w * 0.72, -h * 0.55)
    c.bezierCurveTo(-w * 0.5, -h * 1.12, w * 0.45 + lean, -h * 1.2, w * 0.78 + lean, -h * 0.55)
    c.quadraticCurveTo(w + lean, -h * 0.15, w + 7 + lean, 0)
  })
  for (const [at, r] of [[-0.95, 4], [-0.2, 5], [0.5, 4.4]]) fill(ctx, (c) => c.ellipse(w * at, -1, r * 1.8, r * (0.6 + s * 0.4), 0, 0, TAU))
  // 정수리의 새싹이 반 박자 늦게 흔들린다
  const tip = wave(p, -0.2) * 7
  line(ctx, 2.6, (c) => { c.moveTo(lean, -h * 0.95); c.quadraticCurveTo(lean - 2, -h - 9, lean - tip, -h - 15) })
  fill(ctx, (c) => { c.ellipse(lean - tip - 6, -h - 17, 7, 3.2, 0.4, 0, TAU); c.ellipse(lean - tip + 6, -h - 17, 7, 3.2, -0.4, 0, TAU) })
  eye(ctx, lean + 2, -h * 0.66, 6.4); eye(ctx, lean + 16, -h * 0.63, 5.2)
  cut(ctx, (c) => { c.moveTo(lean + 1, -h * 0.34); c.quadraticCurveTo(lean + 12, -h * 0.1, lean + 21, -h * 0.36); c.quadraticCurveTo(lean + 12, -h * 0.26, lean + 1, -h * 0.34) })
  cut(ctx, (c) => { c.arc(-w * 0.45, -h * 0.4, 3, 0, TAU); c.moveTo(-w * 0.2, -h * 0.72); c.arc(-w * 0.24, -h * 0.72, 1.8, 0, TAU) })
}

function stilt(ctx, p) {
  const bob = Math.abs(wave(p)) * -4, hip = -57 + bob
  const leg = (shift) => {
    const [fx, fy] = step(p + shift, 46, 15), [ex, ey] = limb(ctx, 0, hip, fx + 2, fy - 2, 31, 31, -1, 3, 1.7)
    fill(ctx, (c) => { c.moveTo(ex - 4, ey + 2.4); c.lineTo(ex + 11, ey + 2.4); c.quadraticCurveTo(ex + 11, ey - 3, ex + 3, ey - 3.6); c.lineTo(ex - 3, ey - 3) })
  }
  leg(0); leg(0.5)
  // 연미복
  const tail = wave(p, 0.1) * 5
  fill(ctx, (c) => { c.moveTo(-8, hip - 25); c.quadraticCurveTo(-15, hip - 6, -20 - tail, hip + 17); c.lineTo(-9 - tail, hip + 10); c.lineTo(-4, hip + 16 + tail); c.quadraticCurveTo(10, hip + 4, 9, hip - 12); c.quadraticCurveTo(9, hip - 25, 0, hip - 28) })
  cut(ctx, (c) => { for (const y of [-18, -11, -4]) { c.moveTo(5, hip + y); c.arc(4, hip + y, 1.3, 0, TAU) } })
  const swing = wave(p) * 14
  limb(ctx, -3, hip - 21, -8 - swing, hip + 4, 15, 14, 1, 2.6, 1.6)
  const [hx, hy] = limb(ctx, 2, hip - 21, 16 + swing * 0.6, hip - 1, 15, 14, 1, 2.6, 1.6)
  line(ctx, 1.8, (c) => { c.moveTo(hx, hy); c.lineTo(hx + 7 + swing * 0.2, hy + 27); c.moveTo(hx, hy); c.arc(hx - 3, hy, 3.4, 0, Math.PI, true) })
  // 머리: 긴 코와 굴뚝 모자
  ctx.save(); ctx.translate(2, hip - 34); ctx.rotate(wave(p, 0.15) * 0.07)
  fill(ctx, (c) => { c.arc(0, 0, 9, 0, TAU); c.moveTo(5, -4); c.quadraticCurveTo(18, -3, 26, 4); c.quadraticCurveTo(14, 5, 5, 6) })
  fill(ctx, (c) => { c.moveTo(-13, -5); c.quadraticCurveTo(0, -9, 14, -7); c.lineTo(14, -9.4); c.lineTo(8, -10.5); c.lineTo(10, -29); c.quadraticCurveTo(1, -32, -9, -28); c.lineTo(-8, -9.6); c.lineTo(-14, -8) })
  cutLine(ctx, 2, (c) => { c.moveTo(-8, -13); c.quadraticCurveTo(0, -16, 9, -14.4) })
  eye(ctx, 4, -1.4, 3.7)
  ctx.restore()
}

function brolly(ctx, p) {
  const flap = wave(p), w = 33 + flap * 5, dip = 5 - flap * 13, y0 = -28
  ctx.save(); ctx.rotate(-0.1 + flap * 0.03)
  line(ctx, 2.2, (c) => { c.moveTo(0, y0 - 14); c.lineTo(0, -4); c.arc(5, -4, 5, Math.PI, 0.3, true) })
  const rib = (t) => [t * w, y0 + Math.abs(t) ** 1.7 * dip + Math.abs(t) * 6]
  fill(ctx, (c) => {
    c.moveTo(-w, y0 + dip + 6)
    c.bezierCurveTo(-w * 0.8, y0 - 15, -w * 0.3, y0 - 20, 0, y0 - 21)
    c.bezierCurveTo(w * 0.3, y0 - 20, w * 0.8, y0 - 15, w, y0 + dip + 6)
    for (const [a, b] of [[1, 0.5], [0.5, 0], [0, -0.5], [-0.5, -1]]) { const [x, y] = rib(b), [ax, ay] = rib(a); c.quadraticCurveTo((x + ax) / 2, Math.min(y, ay) - 6, x, y) }
  })
  cutLine(ctx, 1.1, (c) => { for (const t of [-0.5, 0.5]) { const [x, y] = rib(t); c.moveTo(t * 3, y0 - 18); c.quadraticCurveTo(x * 0.8, y0 - 14, x, y - 3) } })
  fill(ctx, (c) => { c.moveTo(-2, y0 - 19); c.lineTo(0, y0 - 28); c.lineTo(2, y0 - 19); c.moveTo(-9, y0 - 18); c.lineTo(-9, y0 - 28); c.lineTo(-3, y0 - 20); c.moveTo(9, y0 - 18); c.lineTo(9, y0 - 28); c.lineTo(3, y0 - 20) })
  eye(ctx, -4, y0 - 9, 4.2); eye(ctx, 6, y0 - 9, 4.2)
  fill(ctx, (c) => { c.moveTo(0, y0 - 5); c.lineTo(1.6, y0); c.lineTo(3.2, y0 - 5) }, PAPER)
  ctx.restore()
}

function spider(ctx, p) {
  const bob = wave(p * 2) * 1.3, y = -13 + bob
  for (let i = 0; i < 8; i++) {
    const near = i < 4, k = i % 4, [sx, sy] = step(p + (k % 2 ? 0.5 : 0) + (near ? 0 : 0.5), 9, 5)
    const root = [-20, -9, 8, 19][k]
    limb(ctx, (k - 1.5) * 3, y, root + sx, sy, 14, 15, k < 2 ? 1 : -1, 1.4, 0.7)
  }
  fill(ctx, (c) => { c.ellipse(-5, y - 3, 11, 9, -0.2, 0, TAU); c.moveTo(14, y); c.arc(8, y, 6, 0, TAU) })
  // 바늘꽂이 등
  line(ctx, 1, (c) => { for (const a of [-2.7, -2.25, -1.8, -1.35]) { const l = 19 + (a * 10 % 3); c.moveTo(-5, y - 3); c.lineTo(-5 + Math.cos(a) * l, y - 3 + Math.sin(a) * l) } })
  fill(ctx, (c) => { for (const a of [-2.7, -2.25, -1.8, -1.35]) { const l = 19 + (a * 10 % 3); c.moveTo(-3 + Math.cos(a) * l, y - 3 + Math.sin(a) * l); c.arc(-5 + Math.cos(a) * l, y - 3 + Math.sin(a) * l, 1.9, 0, TAU) } })
  eye(ctx, 8.5, y - 1.4, 2.9); eye(ctx, 13, y - 0.6, 2)
  cutLine(ctx, 1, (c) => { c.moveTo(-13, y - 3); c.lineTo(3, y - 5); c.moveTo(-5, y - 11); c.lineTo(-6, y + 4) })
}

function golem(ctx, p) {
  const sink = Math.abs(wave(p)) * 4, y = -46 + sink
  const back = step(p + 0.5, 26, 7), front = step(p, 26, 7), fistB = step(p, 40, 13), fistF = step(p + 0.5, 40, 13)
  const fist = (f, sx) => {
    const [ex, ey] = limb(ctx, sx, y - 14, sx + 12 + f[0], f[1] - 11, 25, 25, 1, 8, 7)
    fill(ctx, (c) => { c.moveTo(ex - 12, ey - 6); c.lineTo(ex - 3, ey - 11); c.lineTo(ex + 11, ey - 7); c.lineTo(ex + 14, ey + 4); c.lineTo(ex + 7, ey + 11); c.lineTo(ex - 9, ey + 11); c.lineTo(ex - 14, ey + 2) })
    cutLine(ctx, 1.4, (c) => { c.moveTo(ex + 3, ey - 5); c.lineTo(ex + 5, ey + 6); c.moveTo(ex - 4, ey - 4); c.lineTo(ex - 3, ey + 6) })
  }
  fist(fistB, 8)
  limb(ctx, -14, y + 12, -16 + back[0], back[1] - 4, 20, 20, -1, 9, 9)
  limb(ctx, -6, y + 12, -4 + front[0], front[1] - 4, 20, 20, -1, 9, 9)
  fill(ctx, (c) => { c.moveTo(-30, y + 6); c.lineTo(-34, y - 12); c.lineTo(-20, y - 31); c.lineTo(2, y - 38); c.lineTo(23, y - 28); c.lineTo(27, y - 8); c.lineTo(14, y + 13); c.lineTo(-12, y + 21) })
  cutLine(ctx, 1.8, (c) => { c.moveTo(-31, y - 6); c.lineTo(-14, y - 10); c.lineTo(-6, y - 30); c.moveTo(-14, y - 10); c.lineTo(-6, y + 6); c.lineTo(16, y + 4); c.moveTo(-6, y + 6); c.lineTo(-10, y + 18) })
  // 등에 난 풀
  line(ctx, 2, (c) => { for (let i = 0; i < 7; i++) { const x = -27 + i * 5, g = y - 22 - i * 2.6; c.moveTo(x, g); c.quadraticCurveTo(x - 2, g - 7, x - 5 + wave(p, i * 0.09) * 3, g - 12 - (i % 3) * 3) } })
  // 가슴에 파묻힌 작은 머리
  fill(ctx, (c) => { c.moveTo(12, y - 34); c.lineTo(28, y - 36); c.lineTo(37, y - 26); c.lineTo(35, y - 12); c.lineTo(18, y - 10); c.lineTo(9, y - 20) })
  eye(ctx, 22, y - 24, 4.4, 0.4, 0.3); eye(ctx, 31, y - 23, 3.6, 0.4, 0.3)
  line(ctx, 3, (c) => { c.moveTo(15, y - 31); c.lineTo(26, y - 28); c.moveTo(28, y - 27.5); c.lineTo(36, y - 29) })
  cut(ctx, (c) => { c.rect(21, y - 16.5, 12, 2.4) })
  fist(fistF, -4)
}

function ghost(ctx, p) {
  const lift = wave(p) * 2, hem = 9
  fill(ctx, (c) => {
    c.moveTo(-23, -4)
    c.bezierCurveTo(-30, -30, -20, -62 + lift, 2, -63 + lift)
    c.bezierCurveTo(22, -62 + lift, 27, -34, 23, -12)
    for (let i = 0; i <= hem; i++) { const t = i / hem, x = 23 - t * 54; c.quadraticCurveTo(x + 3, -8 + (i % 2 ? 9 : -5) + wave(p, t) * 4, x, -5 + wave(p, t * 0.9) * 5) }
  })
  // 보자기 속에서 들어 올린 두 손
  fill(ctx, (c) => { c.moveTo(12, -40); c.quadraticCurveTo(30, -47 + wave(p, 0.2) * 5, 37, -42 + wave(p, 0.2) * 7); c.quadraticCurveTo(34, -28, 14, -24); c.moveTo(-14, -40); c.quadraticCurveTo(-24, -50 - wave(p, 0.2) * 4, -31, -44 - wave(p, 0.2) * 6); c.quadraticCurveTo(-27, -28, -14, -24) })
  cut(ctx, (c) => { c.ellipse(4, -46 + lift, 4.6, 6.4, 0.1, 0, TAU); c.moveTo(20, -45 + lift); c.ellipse(16, -45 + lift, 3.8, 5.6, 0.1, 0, TAU); c.moveTo(15, -31 + lift); c.ellipse(10, -31 + lift, 4, 5 + wave(p, 0.3) * 1.6, 0, 0, TAU) })
  fill(ctx, (c) => { c.arc(5.4, -44 + lift, 2, 0, TAU); c.moveTo(19, -43 + lift); c.arc(17.2, -43 + lift, 1.7, 0, TAU) })
  cutLine(ctx, 1.2, (c) => { for (const x of [-12, -3, 7]) { c.moveTo(x, -26); c.quadraticCurveTo(x - 4, -16, x - 3 + wave(p, x / 30) * 2, -8) } })
  // 헝겊을 기운 자리
  cutLine(ctx, 1, (c) => { c.rect(-16, -42, 9, 8); c.moveTo(-18, -38); c.lineTo(-14, -38); c.moveTo(-9, -36); c.lineTo(-5, -36) })
}

function twigs(ctx, x, y, angle, length, width, p, depth, seed) {
  const sway = wave(p, seed * 0.17) * 0.06 * (4 - depth), a = angle + sway, ex = x + Math.cos(a) * length, ey = y + Math.sin(a) * length
  line(ctx, width, (c) => { c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a - 0.25) * length * 0.55, y + Math.sin(a - 0.25) * length * 0.55, ex, ey) })
  if (!depth) return
  for (const [i, off] of [-0.62, 0.18, 0.66].entries()) if (depth > 1 || i !== 1) twigs(ctx, ex, ey, a + off + ((seed * 7 + i * 3) % 5 - 2) * 0.07, length * (0.72 - i * 0.05), width * 0.62, p, depth - 1, seed + i + 1)
}

function treant(ctx, p) {
  const sink = Math.abs(wave(p)) * 5, y = -78 + sink, lean = wave(p) * 0.03
  for (const [shift, x] of [[0.5, -10], [0, 9]]) {
    const [fx, fy] = step(p + shift, 48, 14), [ex, ey] = limb(ctx, x, y + 10, x + fx, fy - 4, 38, 40, -1, 14, 9)
    line(ctx, 4, (c) => { for (const r of [-16, -6, 8, 20]) { c.moveTo(ex, ey - 6); c.quadraticCurveTo(ex + r * 0.7, ey - 4, ex + r, ey + 4) } })
  }
  ctx.save(); ctx.translate(0, y); ctx.rotate(lean); ctx.lineCap = 'round'
  twigs(ctx, -20, -58, -2.7, 34, 9, p, 3, 2)
  fill(ctx, (c) => { c.moveTo(-28, 18); c.bezierCurveTo(-24, -20, -34, -52, -30, -80); c.lineTo(-16, -72); c.lineTo(-7, -92); c.lineTo(4, -76); c.lineTo(20, -90); c.lineTo(28, -66); c.bezierCurveTo(26, -34, 24, -10, 30, 20); c.quadraticCurveTo(0, 30, -28, 18) })
  twigs(ctx, -12, -78, -1.95, 27, 7, p, 3, 5); twigs(ctx, 14, -78, -1.25, 25, 7, p, 3, 9)
  // 앞으로 뻗은 가지 팔
  twigs(ctx, 22, -50, 0.05 + wave(p) * 0.13, 36, 9, p, 3, 4)
  // 둥지와 태평한 새
  fill(ctx, (c) => { c.ellipse(3, -92, 13, 5, 0, 0, TAU); c.moveTo(10, -101); c.arc(4, -101, 6, 0, TAU); c.moveTo(9, -106); c.arc(8, -106, 3.8, 0, TAU); c.moveTo(11, -107); c.lineTo(17, -105); c.lineTo(11, -104) })
  fill(ctx, (c) => c.arc(9, -107, 1.1, 0, TAU), PAPER)
  // 옹이 얼굴
  eye(ctx, 2, -48, 9, 0.35, 0.15, 0.36); eye(ctx, 21, -46, 7, 0.35, 0.15, 0.36)
  line(ctx, 5, (c) => { c.moveTo(-9, -58); c.lineTo(10, -56); c.moveTo(14, -54); c.lineTo(28, -57) })
  cut(ctx, (c) => { c.moveTo(-4, -26); c.quadraticCurveTo(12, -34, 25, -25); c.quadraticCurveTo(12, -8 + wave(p, 0.2) * 3, -4, -26) })
  fill(ctx, (c) => { for (const x of [2, 10, 17]) { c.moveTo(x, -31); c.lineTo(x + 5, -31); c.lineTo(x + 2.5, -23) } })
  cutLine(ctx, 1.5, (c) => { c.moveTo(-18, 10); c.quadraticCurveTo(-14, -20, -20, -60); c.moveTo(-8, 16); c.quadraticCurveTo(-4, 0, -9, -14); c.moveTo(16, 14); c.quadraticCurveTo(12, 4, 17, -6) })
  ctx.restore()
}

function cat(ctx, p) {
  const sho = wave(p) * 5, y = -62
  const paw = (x, shift, hip) => {
    const [fx, fy] = step(p + shift, 46, 12), [ex, ey] = limb(ctx, x, hip, x + fx + 6, fy - 5, 32, 33, x > 0 ? 1 : -1, 12, 6.5)
    fill(ctx, (c) => { c.ellipse(ex + 5, ey + 1, 12, 5.5, 0, 0, TAU) })
  }
  // 물음표처럼 말린 꼬리
  ctx.lineCap = 'round'
  line(ctx, 9, (c) => { c.moveTo(-66, y - 6); c.bezierCurveTo(-104, y + 6, -112, y - 44 + wave(p) * 8, -92, y - 72); c.bezierCurveTo(-82, y - 92 - wave(p, 0.2) * 7, -62, y - 78, -72, y - 64 + wave(p, 0.25) * 5) })
  paw(-50, 0.25, y + 6); paw(42, 0.75, y + 4)
  fill(ctx, (c) => {
    c.moveTo(-74, y - 2)
    c.bezierCurveTo(-72, y - 40 + sho * 0.6, -36, y - 34 - sho, -8, y - 20)
    c.bezierCurveTo(12, y - 12, 26, y - 40 - sho, 48, y - 36 - sho)
    c.bezierCurveTo(74, y - 28, 66, y + 14, 44, y + 20)
    c.bezierCurveTo(8, y + 30, -30, y + 10, -52, y + 22)
    c.bezierCurveTo(-68, y + 24, -76, y + 12, -74, y - 2)
  })
  // 등줄기 털
  fill(ctx, (c) => { for (let i = 0; i < 9; i++) { const x = -58 + i * 12, g = y - 26 + Math.sin(i * 0.8) * 5; c.moveTo(x, g + 10); c.lineTo(x - 7, g - 7); c.lineTo(x + 9, g + 8) } })
  paw(-38, 0.75, y + 8); paw(52, 0.25, y + 4)
  ctx.save(); ctx.translate(72, y - 26 + sho * 0.5); ctx.rotate(-0.16 + wave(p, 0.1) * 0.03)
  fill(ctx, (c) => { c.moveTo(-26, 8); c.bezierCurveTo(-34, -16, -20, -30, 2, -30); c.bezierCurveTo(26, -30, 36, -12, 29, 8); c.bezierCurveTo(22, 24, -14, 26, -26, 8) })
  fill(ctx, (c) => { c.moveTo(-26, -14); c.lineTo(-27, -47); c.lineTo(-4, -28); c.moveTo(9, -29); c.lineTo(27, -46); c.lineTo(29, -12) })
  cut(ctx, (c) => { c.moveTo(-22, -24); c.lineTo(-22, -37); c.lineTo(-13, -28); c.moveTo(16, -28); c.lineTo(24, -36); c.lineTo(24, -23) })
  for (const x of [-9, 14]) { fill(ctx, (c) => c.arc(x, -8, 9.4, 0, TAU), PAPER); fill(ctx, (c) => c.ellipse(x + 1.5, -9.5, 2.4, 7.4, 0.12, 0, TAU)) }
  fill(ctx, (c) => { c.moveTo(-1, 3); c.lineTo(7, 3); c.lineTo(3, 8) }, PAPER)
  cut(ctx, (c) => { c.moveTo(-17, 6); c.quadraticCurveTo(3, 25, 23, 5); c.quadraticCurveTo(3, 15, -17, 6) })
  line(ctx, 1.3, (c) => { for (const [s, t] of [[-1, 0], [-1, 5], [1, 0], [1, 5]]) { c.moveTo(3 + s * 18, 4 + t); c.quadraticCurveTo(3 + s * 34, 2 + t * 1.6, 3 + s * 50, -4 + t * 3) } })
  ctx.restore()
}

function dragonHead(ctx, p) {
  const open = 0.16 + (wave(p) * 0.5 + 0.5) * 0.22
  ctx.lineCap = 'round'
  // 갈기와 수염
  line(ctx, 4, (c) => { for (let i = 0; i < 7; i++) { const a = 2.2 + i * 0.32; c.moveTo(-8, 0); c.quadraticCurveTo(-8 + Math.cos(a) * 24, Math.sin(a) * 24, -10 + Math.cos(a + wave(p, i * 0.1) * 0.12) * 42, Math.sin(a + wave(p, i * 0.1) * 0.12) * 34) } })
  ctx.save(); ctx.rotate(open)
  fill(ctx, (c) => { c.moveTo(-14, 4); c.lineTo(38, 8); c.quadraticCurveTo(44, 15, 34, 16); c.quadraticCurveTo(4, 24, -16, 14) })
  fill(ctx, (c) => { for (const x of [12, 20, 28]) { c.moveTo(x, 9); c.lineTo(x + 2.4, 2); c.lineTo(x + 5, 9) } }, PAPER)
  ctx.restore()
  ctx.save(); ctx.rotate(-open * 0.6)
  fill(ctx, (c) => { c.moveTo(-20, 8); c.bezierCurveTo(-24, -16, -4, -24, 12, -14); c.quadraticCurveTo(26, -12, 40, -13); c.quadraticCurveTo(54, -9, 50, 1); c.quadraticCurveTo(30, 6, 12, 5); c.lineTo(-8, 10) })
  fill(ctx, (c) => { for (const x of [18, 27, 36, 44]) { c.moveTo(x, 2); c.lineTo(x + 2.6, 10); c.lineTo(x + 5.4, 1) } }, PAPER)
  // 사슴뿔
  line(ctx, 4, (c) => { c.moveTo(-6, -14); c.quadraticCurveTo(-18, -26, -34, -34); c.moveTo(-18, -25); c.lineTo(-18, -40); c.moveTo(-27, -31); c.lineTo(-37, -26) })
  eye(ctx, 5, -8, 6.4, 0.35, 0.2); line(ctx, 3.4, (c) => { c.moveTo(-4, -17); c.lineTo(14, -13) })
  cut(ctx, (c) => c.ellipse(43, -7, 2.4, 1.6, 0.4, 0, TAU))
  line(ctx, 1.8, (c) => { c.moveTo(45, -3); c.bezierCurveTo(62, 2, 58, 22 + wave(p) * 5, 40, 30 + wave(p, 0.2) * 8) })
  ctx.restore()
}
function dragonScale(ctx, p) {
  fill(ctx, (c) => { c.ellipse(0, 0, 15, 14, 0, 0, TAU) })
  fill(ctx, (c) => { c.moveTo(-9, -10); c.lineTo(-10 - wave(p) * 2, -24); c.lineTo(6, -11) })
  cutLine(ctx, 1.4, (c) => { c.arc(3, 1, 8, 1.9, 4.2) })
  cutLine(ctx, 1.4, (c) => { c.moveTo(-9, 9.5); c.quadraticCurveTo(0, 12.5, 8, 9.5) })
}
function dragonFoot(ctx, p) {
  dragonScale(ctx, p); ctx.lineCap = 'round'
  const [ex, ey] = limb(ctx, 0, 8, 7 + wave(p) * 8, 31, 14, 14, -1, 5, 3)
  line(ctx, 2.4, (c) => { for (const a of [0.1, 0.8, 1.5, 2.4]) { c.moveTo(ex, ey); c.lineTo(ex + Math.cos(a) * 8, ey + Math.sin(a) * 7) } })
}

/** 그림마다 [그리는 함수, 왼쪽, 위, 오른쪽, 아래, 한 바퀴 장수, 한 바퀴에 나아가는 거리] */
export const FIGURES = {
  blob: [blob, -52, -66, 48, 8, 14, 26], stilt: [stilt, -42, -128, 50, 8, 16, 92], brolly: [brolly, -44, -62, 44, 8, 12, 30],
  spider: [spider, -36, -42, 36, 6, 12, 22], golem: [golem, -56, -106, 56, 8, 16, 46], ghost: [ghost, -38, -72, 44, 12, 14, 44],
  treant: [treant, -132, -238, 148, 10, 16, 86], cat: [cat, -122, -158, 134, 10, 16, 88],
  dragonHead: [dragonHead, -62, -66, 72, 52, 12, 60], dragonScale: [dragonScale, -20, -30, 20, 18, 6, 60], dragonFoot: [dragonFoot, -24, -30, 28, 44, 8, 60],
}

/** 한 자세씩, 처음 쓰일 때 구워 둔다. */
export function createFigures(scale, canvasOf) {
  const kept = new Map()
  return {
    scale,
    get(name, walked) {
      const [draw, left, top, right, bottom, count, stride] = FIGURES[name], frame = ((Math.floor(walked / stride * count) % count) + count) % count, key = `${name}${frame}`
      let one = kept.get(key)
      if (!one) {
        const canvas = canvasOf((right - left) * scale, (bottom - top) * scale), ctx = canvas.getContext('2d')
        ctx.setTransform(scale, 0, 0, scale, -left * scale, -top * scale); ctx.lineCap = 'round'; ctx.lineJoin = 'round'
        draw(ctx, frame / count)
        // 땅에 눕는 그림자는 작게 구워 키우면 저절로 가장자리가 흐려진다
        const small = Math.min(1, scale * 0.5), shade = canvasOf((right - left) * small, (bottom - top) * small), soft = shade.getContext('2d')
        soft.drawImage(canvas, 0, 0, shade.width, shade.height); soft.globalCompositeOperation = 'source-in'; soft.fillStyle = INK; soft.fillRect(0, 0, shade.width, shade.height)
        one = { canvas, shade, left, top, width: canvas.width / scale, height: canvas.height / scale }
        kept.set(key, one)
      }
      return one
    },
  }
}
