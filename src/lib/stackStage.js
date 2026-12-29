/** 스택 타워 화면: 비스듬히 내려다본 동네, 층이 오를수록 하늘이 바뀐다. */
import { FLOOR_H, FULL, GROW_STREAK, HOIST, SHOPS, createStack } from './stackTower.js'
import { SIGN_FONT, paintWall } from './stackShops.js'
import { prefersCalm, seeded } from './arcadeStage.js'
import { localize } from './locale.js'

const TAU = Math.PI * 2, AX = 0.866, AY = 0.5
const FALL_TIME = 0.15
/** 높이(층)에 따른 하늘 [위, 아래, 밤 정도] */
const SKY = [
  [0, [118, 190, 226], [222, 240, 236], 0], [14, [74, 160, 220], [190, 226, 240], 0], [26, [92, 120, 196], [255, 196, 140], 0.15],
  [36, [58, 52, 128], [240, 126, 108], 0.45], [48, [18, 22, 66], [72, 58, 132], 0.85], [70, [6, 8, 28], [24, 30, 78], 1],
]
const mix = (a, b, t) => a + (b - a) * t
const rgb = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`

function skyAt(floor) {
  const i = Math.max(0, SKY.findLastIndex(([at]) => at <= floor)), a = SKY[i], b = SKY[i + 1] ?? a
  const t = a === b ? 0 : (floor - a[0]) / (b[0] - a[0])
  return { top: a[1].map((v, k) => mix(v, b[1][k], t)), low: a[2].map((v, k) => mix(v, b[2][k], t)), night: mix(a[3], b[3], t) }
}

export function createStackStage() {
  const calm = prefersCalm()
  const random = seeded(7)
  const clouds = Array.from({ length: 16 }, (_, i) => ({ at: 6 + i * 2.6, x: random(), size: 0.7 + random() * 0.9, speed: 4 + random() * 9 }))
  const stars = Array.from({ length: 120 }, () => ({ x: random(), y: random(), r: 0.6 + random() * 1.4, phase: random() * TAU }))
  let view = { width: 1, height: 1, dpr: 1 }, unit = 1
  let game = createStack({ random: seeded(3) }), mode = 'demo', time = 0
  let walls = new Map(), debris = [], confetti = [], labels = [], rings = []
  let camera = 0, squash = 0, squashSpeed = 0, zoom = 0, landed = [], endAt = null, demoPause = 0

  const wallsOf = (floor) => {
    if (!walls.has(floor)) walls.set(floor, bake(floor))
    return walls.get(floor)
  }
  // 잘리기 전 크기로 한 번 굽고, 잘린 뒤에는 남은 부분만 보여 준다. 그래서 간판 글자도 함께 잘린다.
  const bake = (floor, w = floor.fullW ?? floor.w, d = floor.fullD ?? floor.d) => ({ left: paintWall(floor.shop, 'left', w, unit), right: paintWall(floor.shop, 'right', d, unit) })

  // ── 투영 ──────────────────────────────────────
  function frame() {
    const { width, height } = view
    const base = Math.min(width / 520, height / 640)
    const tall = game.floors.length * FLOOR_H + 250
    const wide = width > height * 1.05
    const spread = Math.min(base, (height * (wide ? 0.94 : 0.46)) / tall)
    const s = mix(base, spread, zoom)
    const focusY = height * (mode === 'demo' ? (wide ? 0.62 : 0.4) : 0.6)
    const ground = mix(focusY + camera * s, height * (wide ? 0.97 : 0.47) - 100 * s, zoom)
    const side = mode === 'demo' ? (wide ? 0.7 : 0.5) : mix(0.5, wide ? 0.3 : 0.5, zoom)
    return { s, cx: width * side, ground }
  }
  const project = (f, x, z, h) => [f.cx + (x - z) * AX * f.s, f.ground + (x + z) * AY * f.s - h * f.s]

  function quad(ctx, points, fill) {
    ctx.fillStyle = fill
    ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill()
  }

  /** 단색 상자. 이웃집과 옥상 소품에 쓴다. */
  function block(ctx, f, x, z, w, d, h0, h1, [top, left, right]) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2
    const p = (a, b, h) => project(f, a, b, h)
    quad(ctx, [p(x0, z1, h1), p(x1, z1, h1), p(x1, z1, h0), p(x0, z1, h0)], left)
    quad(ctx, [p(x1, z1, h1), p(x1, z0, h1), p(x1, z0, h0), p(x1, z1, h0)], right)
    quad(ctx, [p(x0, z0, h1), p(x1, z0, h1), p(x1, z1, h1), p(x0, z1, h1)], top)
  }

  function drawFloor(ctx, f, floor, h, night, { lift = 0, image = wallsOf(floor) } = {}) {
    const { x, z, w, d, cutW, cutD } = floor, H = FLOOR_H + 0.6
    const [lx, ly] = project(f, x - w / 2, z + d / 2, h + FLOOR_H), [mx, my] = project(f, x + w / 2, z + d / 2, h + FLOOR_H)
    ctx.save(); ctx.transform(AX * f.s, AY * f.s, 0, f.s, lx, ly)
    ctx.drawImage(image.left, cutW * unit, 0, Math.max(1, w * unit), image.left.height, 0, 0, w + 0.4, H)
    if (night > 0.05) { // 밤에는 벽이 어두워지고 창에 불이 켜진다.
      ctx.fillStyle = `rgba(12,14,52,${night * 0.42})`; ctx.fillRect(0, 0, w + 0.4, H)
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,176,64,${night * 0.34})`; ctx.fillRect(0, 20, w, 23); ctx.globalCompositeOperation = 'source-over'
    }
    ctx.restore()
    ctx.save(); ctx.transform(AX * f.s, -AY * f.s, 0, f.s, mx, my)
    // 옆벽 그림은 앞에서 뒤로 간다. 뒤쪽(-z)이 잘리면 끝을, 앞쪽이 잘리면 시작을 버린다.
    const full = image.right.width / unit, from = Math.max(0, full - cutD - d)
    ctx.drawImage(image.right, from * unit, 0, Math.max(1, d * unit), image.right.height, 0, 0, d + 0.4, H)
    ctx.fillStyle = night > 0.05 ? `rgba(12,14,52,${night * 0.48})` : 'rgba(30,50,80,0.05)'; ctx.fillRect(0, 0, d + 0.4, H)
    ctx.restore()
    const t = h + FLOOR_H + lift
    const top = [project(f, x - w / 2, z - d / 2, t), project(f, x + w / 2, z - d / 2, t), project(f, x + w / 2, z + d / 2, t), project(f, x - w / 2, z + d / 2, t)]
    quad(ctx, top, night > 0.5 ? '#6f7799' : '#dfe4dd')
    // 초록 방수 페인트를 칠한 한국식 옥상
    const inset = Math.min(9, w / 4, d / 4)
    quad(ctx, [project(f, x - w / 2 + inset, z - d / 2 + inset, t), project(f, x + w / 2 - inset, z - d / 2 + inset, t), project(f, x + w / 2 - inset, z + d / 2 - inset, t), project(f, x - w / 2 + inset, z + d / 2 - inset, t)], night > 0.5 ? '#2c6a60' : '#4fa67d')
  }

  // ── 배경 ──────────────────────────────────────
  function drawCloud(ctx, x, y, size, alpha) {
    ctx.fillStyle = `rgba(255,255,255,${alpha})`
    ctx.beginPath()
    for (const [dx, dy, r] of [[-46, 4, 20], [-20, -8, 28], [12, -14, 34], [42, -3, 24], [64, 7, 14]]) { ctx.moveTo(x + (dx + r) * size, y + dy * size); ctx.arc(x + dx * size, y + dy * size, r * size, 0, TAU) }
    ctx.rect(x - 46 * size, y, 110 * size, 21 * size)
    ctx.fill()
  }

  function drawBackdrop(ctx, f, floor, sky) {
    const { width, height } = view
    const paint = ctx.createLinearGradient(0, 0, 0, height)
    paint.addColorStop(0, rgb(sky.top)); paint.addColorStop(1, rgb(sky.low))
    ctx.fillStyle = paint; ctx.fillRect(0, 0, width, height)
    if (sky.night > 0.25) {
      for (const star of stars) { ctx.globalAlpha = (sky.night - 0.25) * (calm ? 0.8 : 0.6 + 0.4 * Math.sin(time * 1.6 + star.phase)); ctx.fillStyle = '#fff'; ctx.fillRect(star.x * width, star.y * height, star.r * 1.5, star.r * 1.5) }
      ctx.globalAlpha = 1
    }
    const far = (at, parallax) => height * 0.5 - (at - floor) * FLOOR_H * f.s * parallax
    // 해와 달은 멀리 있어서 천천히 움직인다.
    const sunY = height * 0.2 + floor * 13, moonY = far(56, 0.3)
    if (sunY < height + 80) { ctx.fillStyle = floor > 20 ? '#ff7a4d' : '#fff2b8'; ctx.beginPath(); ctx.arc(width * 0.82, sunY, 34 + Math.min(26, floor), 0, TAU); ctx.fill() }
    if (moonY > -120 && moonY < height + 120) {
      ctx.fillStyle = '#fdf6d8'; ctx.beginPath(); ctx.arc(width * 0.2, moonY, 58, 0, TAU); ctx.fill()
      ctx.fillStyle = '#e6dcb4'; for (const [dx, dy, r] of [[-20, -14, 11], [16, 8, 15], [-12, 24, 7], [24, -24, 6]]) { ctx.beginPath(); ctx.arc(width * 0.2 + dx, moonY + dy, r, 0, TAU); ctx.fill() }
    }
    drawApartments(ctx, f, floor, sky)
    for (const cloud of clouds) {
      const y = far(cloud.at, 0.62), span = width + 300
      if (y < -90 || y > height + 90) continue
      drawCloud(ctx, ((cloud.x * span + (calm ? 0 : time * cloud.speed)) % span) - 150, y, cloud.size * (0.7 + f.s * 0.5), 0.85 - sky.night * 0.6)
    }
    if (floor > 12 && floor < 34) drawPlane(ctx, width - ((time * 46) % (width + 400)) + 160, far(23, 0.62))
    if (floor > 44) drawSatellite(ctx, ((time * 20) % (width + 240)) - 120, far(58, 0.5))
  }

  function drawPlane(ctx, x, y) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#f7f8f4'
    ctx.beginPath(); ctx.ellipse(0, 0, 44, 9, 0, 0, TAU); ctx.fill()
    ctx.beginPath(); ctx.moveTo(30, -5); ctx.lineTo(48, -25); ctx.lineTo(52, -3); ctx.fill()
    ctx.fillStyle = '#d8232a'; ctx.beginPath(); ctx.moveTo(-6, 2); ctx.lineTo(22, 23); ctx.lineTo(16, 2); ctx.fill(); ctx.fillRect(38, -20, 10, 6)
    ctx.fillStyle = '#31516b'; for (let i = -30; i < 26; i += 8) ctx.fillRect(i, -4, 4, 4)
    ctx.restore()
  }
  function drawSatellite(ctx, x, y) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(0.3)
    ctx.fillStyle = '#4d79d8'; ctx.fillRect(-48, -9, 30, 18); ctx.fillRect(18, -9, 30, 18)
    ctx.fillStyle = '#d9dde8'; ctx.fillRect(-12, -12, 24, 24); ctx.fillStyle = '#ffc61a'; ctx.fillRect(-12, -3, 24, 6)
    ctx.restore()
  }

  /** 멀리 보이는 아파트 단지. 벽에 큼직한 동 번호가 있다. */
  function drawApartments(ctx, f, floor, sky) {
    const foot = f.ground - (f.ground - view.height * 0.62) * 0.55 * (1 - zoom) - 90 * f.s
    if (foot - 330 > view.height) return
    const k = Math.max(0.55, f.s), step = 104 * k, tint = sky.low.map((v, i) => mix(v, [150, 178, 192][i], 0.55))
    ctx.textAlign = 'center'; ctx.font = `${20 * k}px ${SIGN_FONT}`
    for (let i = -1; i * step < view.width + step; i++) {
      const tall = (170 + ((i * 53 + 90) % 110)) * k, x = i * step + 10, w = step * 0.8
      ctx.fillStyle = rgb(tint); ctx.fillRect(x, foot - tall, w, tall + view.height)
      ctx.fillStyle = rgb(tint.map((v) => v * 0.9)); ctx.fillRect(x, foot - tall, w * 0.3, tall + view.height)
      ctx.fillStyle = sky.night > 0.4 ? '#ffe39aa0' : '#ffffff70'
      for (let row = 0; row < Math.floor(tall / (17 * k)) - 1; row++) for (let col = 0; col < 3; col++) if (sky.night < 0.4 || (row * 7 + col * 5 + i) % 3) ctx.fillRect(x + w * (0.38 + col * 0.2), foot - tall + (10 + row * 17) * k, w * 0.14, 8 * k)
      ctx.fillStyle = '#ffffffc0'; ctx.fillText(String(102 + i), x + w * 0.15, foot - tall + 26 * k)
    }
  }

  function drawStreet(ctx, f, night) {
    const [, top] = project(f, -420, -420, 0)
    if (top > view.height) return
    const ground = ctx.createLinearGradient(0, top, 0, top + 200 * f.s)
    ground.addColorStop(0, '#b9c6bd00'); ground.addColorStop(1, '#b7c2b6')
    ctx.fillStyle = ground; ctx.fillRect(0, top, view.width, view.height)
    const p = (x, z) => project(f, x, z, 0)
    quad(ctx, [p(-900, 165), p(900, 165), p(900, 285), p(-900, 285)], '#6d757c')
    quad(ctx, [p(165, -900), p(285, -900), p(285, 900), p(165, 900)], '#6d757c')
    for (let i = -860; i < 900; i += 60) { quad(ctx, [p(i, 222), p(i + 30, 222), p(i + 30, 228), p(i, 228)], '#f4d35e'); quad(ctx, [p(222, i), p(228, i), p(228, i + 30), p(222, i + 30)], '#f4d35e') }
    for (let i = -80; i < 90; i += 30) { quad(ctx, [p(i, 176), p(i + 16, 176), p(i + 16, 274), p(i, 274)], '#eef0ea'); quad(ctx, [p(176, i), p(274, i), p(274, i + 16), p(176, i + 16)], '#eef0ea') }
    quad(ctx, [p(-140, -140), p(150, -140), p(150, 150), p(-140, 150)], '#d8d3c6')
    const houses = [[-330, -330, 170, 170, 120, ['#c8685a', '#e8ddc8', '#cbbfa8']], [-90, -350, 180, 150, 86, ['#5d87a8', '#dfe5e2', '#bdc8c8']], [-350, -90, 150, 180, 100, ['#5f9a78', '#ecd9b4', '#cdb98f']], [90, -330, 120, 130, 70, ['#d9a441', '#e6e1d5', '#c6c0b2']], [-330, 90, 130, 120, 62, ['#a5705e', '#d9e2e6', '#b8c4c9']]]
    for (const [x, z, w, d, h, colors] of houses) {
      block(ctx, f, x, z, w, d, 0, h, colors)
      block(ctx, f, x + w * 0.15, z - d * 0.1, 34, 34, h, h + 20, ['#f7c531', '#e9b21c', '#c79312']) // 노란 물탱크
      for (let r = 0; r * 34 + 24 < h; r++) for (let i = 0; i < 3; i++) {
        const a = x - w / 2 + 16 + i * (w / 3), b = z + d / 2, y = r * 34 + 14
        quad(ctx, [project(f, a, b, y + 18), project(f, a + w / 5, b, y + 18), project(f, a + w / 5, b, y), project(f, a, b, y)], night > 0.4 ? '#ffe08a' : '#7fa6b8')
      }
    }
    for (const [x, z] of [[-60, 330], [-190, 330], [330, -60], [330, -200], [330, 330]]) { // 가로수
      const [tx, ty] = p(x, z)
      ctx.fillStyle = '#7b5636'; ctx.fillRect(tx - 3 * f.s, ty - 34 * f.s, 6 * f.s, 34 * f.s)
      ctx.fillStyle = '#3f8a55'; ctx.beginPath(); ctx.arc(tx, ty - 52 * f.s, 26 * f.s, 0, TAU); ctx.fill()
      ctx.fillStyle = '#5fab6c'; ctx.beginPath(); ctx.arc(tx - 7 * f.s, ty - 60 * f.s, 16 * f.s, 0, TAU); ctx.fill()
    }
    const lane = calm ? 60 : ((time * 90) % 1700) - 850 // 지나가는 마을버스
    block(ctx, f, lane, 252, 92, 34, 7, 46, ['#8bd46a', '#4faf3c', '#357f29'])
    const [ax, ay] = project(f, lane - 40, 269, 40)
    ctx.save(); ctx.transform(AX * f.s, AY * f.s, 0, f.s, ax, ay); ctx.fillStyle = '#d5eef6'; for (let i = 0; i < 4; i++) ctx.fillRect(i * 21, 0, 17, 14); ctx.restore()
  }

  function drawCrane(ctx, f, x, z, w, d, h) {
    const [hx, hy] = project(f, x, z, h + 62)
    ctx.strokeStyle = '#2b2f36'; ctx.lineWidth = Math.max(1.4, 2 * f.s)
    ctx.beginPath()
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [px, py] = project(f, x + (a * w) / 2.3, z + (b * d) / 2.3, h); ctx.moveTo(px, py); ctx.lineTo(hx, hy) }
    ctx.moveTo(hx, hy - 20 * f.s); ctx.lineTo(hx, -10); ctx.stroke()
    ctx.fillStyle = '#ffc61a'; ctx.beginPath(); ctx.roundRect(hx - 9 * f.s, hy - 26 * f.s, 18 * f.s, 26 * f.s, 4 * f.s); ctx.fill()
    ctx.fillStyle = '#2b2f36'; ctx.fillRect(hx - 9 * f.s, hy - 17 * f.s, 18 * f.s, 5 * f.s)
  }

  function drawDebris(ctx, f, night) {
    for (const piece of debris) {
      const floor = { ...piece.floor, x: piece.floor.x + piece.dx, z: piece.floor.z + piece.dz }
      const [px, py] = project(f, floor.x, floor.z, piece.h + FLOOR_H / 2)
      if (py > view.height + 300) continue
      ctx.save(); ctx.translate(px, py); ctx.rotate(piece.angle); ctx.translate(-px, -py)
      drawFloor(ctx, f, floor, piece.h, night, { image: piece.image })
      ctx.restore()
    }
  }

  function drawFx(ctx, f) {
    for (const ring of rings) {
      if (ring.life < 0) continue
      const t = ring.life / 0.5, grow = 8 + t * 46, { x, z, w, d } = ring.floor
      ctx.strokeStyle = `rgba(255,255,255,${1 - t})`; ctx.lineWidth = (7 - 5 * t) * f.s; ctx.lineJoin = 'round'
      ctx.beginPath()
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ctx.lineTo(...project(f, x + a * (w / 2 + grow), z + b * (d / 2 + grow), ring.h))
      ctx.closePath(); ctx.stroke()
    }
    for (const bit of confetti) { ctx.save(); ctx.translate(bit.x, bit.y); ctx.rotate(bit.life * bit.spin); ctx.globalAlpha = Math.min(1, (bit.span - bit.life) * 3); ctx.fillStyle = bit.color; ctx.fillRect(-4, -2.5, 8, 5); ctx.restore() }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'
    for (const label of labels) {
      const t = label.life / label.span, [x, y] = project(f, label.x, label.z, label.h + 30 + t * 34)
      const pop = Math.min(1, label.life * 9), size = label.size * Math.max(0.7, f.s) * (0.6 + 0.4 * pop)
      ctx.globalAlpha = Math.min(1, (1 - t) * 4); ctx.font = `${size}px ${SIGN_FONT}`
      ctx.strokeStyle = '#1b2440'; ctx.lineWidth = size * 0.22; ctx.strokeText(label.text, x, y); ctx.fillStyle = label.color; ctx.fillText(label.text, x, y)
    }
    ctx.globalAlpha = 1
  }

  // ── 진행 ──────────────────────────────────────
  function drop() {
    if (mode === 'over') return null
    const shop = game.moving?.shop, axisSpeed = game.moving && Math.sin(((game.time - game.moving.born) * game.moving.speed) / 235)
    const source = game.moving && { ...game.moving, x: 0, z: 0 }
    const result = game.drop()
    if (!result) return null
    const h = (game.floors.length - (result.type === 'miss' ? 0 : 1)) * FLOOR_H
    if (result.placed) {
      Object.assign(result.placed, { fullW: result.grows ? result.placed.w : source.w, fullD: result.grows ? result.placed.d : source.d, droppedAt: time })
      landed = [...landed, { at: time + FALL_TIME, type: result.type, streak: result.streak ?? 0, height: game.height }]
    }
    if (result.cut) {
      const cut = { ...result.cut, fullW: source.w, fullD: source.d }
      const push = result.type === 'miss' ? axisSpeed * 90 : result.sign * 70
      debris = [...debris, { floor: cut, image: bake(cut), h: h + HOIST * 0.4, dx: 0, dz: 0, vx: result.axis === 'x' ? push : 0, vz: result.axis === 'z' ? push : 0, vh: 20, angle: 0, spin: (result.axis === 'x' ? 1 : -1) * Math.sign(push || 1) * 1.5 }]
    }
    if (result.type === 'perfect') {
      const text = result.grows ? localize('넓어졌다!', 'Wider!') : result.streak > 1 ? localize(`딱! ${result.streak}연속`, `Perfect ×${result.streak}`) : localize('딱!', 'Perfect!')
      labels = [...labels, { text, x: result.placed.x, z: result.placed.z, h: h + FLOOR_H, size: result.grows ? 40 : 32, color: '#ffd53d', life: 0, span: 1.1 }]
      rings = [...rings, { floor: result.placed, h, life: -FALL_TIME }]
    }
    if (result.type === 'miss') { mode = mode === 'demo' ? 'demo-over' : 'over'; endAt = time + 0.9 }
    return { ...result, shop }
  }

  function burst(amount) {
    const f = frame(), top = game.floors.at(-1), [x, y] = project(f, top.x, top.z, game.floors.length * FLOOR_H)
    confetti = [...confetti, ...Array.from({ length: calm ? 6 : amount }, () => ({ x: x + (Math.random() - 0.5) * top.w * f.s, y, vx: (Math.random() - 0.5) * 420, vy: -160 - Math.random() * 300, life: 0, span: 0.9 + Math.random() * 0.6, spin: 4 + Math.random() * 8, color: ['#d8232a', '#ffc61a', '#1f9d55', '#2a62c9', '#ffffff'][Math.floor(Math.random() * 5)] }))].slice(-160)
  }

  return {
    fonts: [[`20px ${SIGN_FONT.split(',')[0]}`, SHOPS.map((shop) => shop.name).join('') + '딱!연속넓어졌다0123456789×PerfectWider']],
    layout(next) {
      view = next
      unit = Math.min(2.4, Math.max(1, Math.min(view.width / 520, view.height / 640) * view.dpr))
      walls = new Map()
      debris = debris.map((piece) => ({ ...piece, image: bake(piece.floor) }))
    },
    start() { game = createStack(); mode = 'play'; walls = new Map(); debris = []; confetti = []; labels = []; rings = []; landed = []; zoom = 0; camera = 0; endAt = null },
    demo() { mode = 'demo' },
    drop,
    game: () => game,
    step(dt) {
      const events = []
      time += dt
      game.step(dt)
      for (const land of landed.filter((item) => item.at <= time)) {
        squashSpeed = -2.6
        if (land.type === 'perfect') burst(land.streak % GROW_STREAK ? 10 : 34)
        if (mode === 'play' || mode === 'over') events.push({ type: 'land', perfect: land.type === 'perfect', streak: land.streak, height: land.height })
      }
      landed = landed.filter((item) => item.at > time)
      if (mode === 'demo') {
        const offset = Math.abs(game.moving.offset)
        if (time > demoPause && offset < 3 + (game.floors.length % 4) * 5) { drop(); demoPause = time + 0.7 }
        if (game.floors.length > 60) { game = createStack(); walls = new Map() }
      } else if (mode === 'demo-over') { game = createStack(); walls = new Map(); mode = 'demo' }
      if (mode === 'over' && endAt !== null && time >= endAt) {
        zoom = Math.min(1, zoom + dt / 0.9)
        if (zoom === 1) { endAt = null; events.push({ type: 'ended', height: game.height, perfects: game.perfects, bestStreak: game.bestStreak, floors: game.floors.slice(1).map((floor) => floor.shop) }) }
      }
      return events
    },
    animate(dt) {
      const goal = (game.floors.length - 1) * FLOOR_H
      camera += (goal - camera) * Math.min(1, dt * 4.5)
      squashSpeed += (-squash * 520 - squashSpeed * 20) * dt; squash += squashSpeed * dt
      debris = debris.map((p) => ({ ...p, dx: p.dx + p.vx * dt, dz: p.dz + p.vz * dt, vh: p.vh - 950 * dt, h: p.h + p.vh * dt, angle: p.angle + p.spin * dt })).filter((p) => p.h > camera - 1400)
      confetti = confetti.map((b) => ({ ...b, x: b.x + b.vx * dt, y: b.y + b.vy * dt, vy: b.vy + 620 * dt, vx: b.vx * (1 - dt), life: b.life + dt })).filter((b) => b.life < b.span)
      labels = labels.map((l) => ({ ...l, life: l.life + dt })).filter((l) => l.life < l.span)
      rings = rings.map((r) => ({ ...r, life: r.life + dt })).filter((r) => r.life < 0.5)
    },
    draw(ctx) {
      const eased = zoom * zoom * (3 - 2 * zoom)
      const linear = zoom; zoom = eased
      const f = frame()
      const floor = (camera / FLOOR_H) * (1 - eased * 0.75), sky = skyAt(floor)
      drawBackdrop(ctx, f, floor, sky)
      drawStreet(ctx, f, sky.night)
      // 떨어지는 조각이 건물 뒤쪽으로 넘어간 것이면 먼저 그린다.
      const behind = debris.filter((p) => p.vx < 0 || p.vz < 0), front = debris.filter((p) => !behind.includes(p)), all = debris
      debris = behind; drawDebris(ctx, f, sky.night)
      game.floors.forEach((item, i) => {
        const falling = item.droppedAt === undefined ? 1 : Math.min(1, (time - item.droppedAt) / FALL_TIME)
        const h = i * FLOOR_H + HOIST * (1 - falling * falling) + (i > game.floors.length - 4 ? squash * 26 * (i - game.floors.length + 4) : 0)
        const y = f.ground - h * f.s
        if (y < -FULL * f.s * 2 || y - FLOOR_H * f.s - FULL * f.s > view.height) return
        drawFloor(ctx, f, item, h, sky.night)
      })
      if (game.moving && mode !== 'over') {
        const { axis, offset, w, d, shop } = game.moving, top = game.floors.at(-1), h = game.floors.length * FLOOR_H + HOIST
        const floating = game.moving.floor ??= { w, d, shop, cutW: 0, cutD: 0 }
        Object.assign(floating, { x: top.x, z: top.z, [axis]: top[axis] + offset })
        // 어디로 내려올지 옥상에 드리운 그림자
        const x0 = Math.max(top.x - top.w / 2, floating.x - w / 2), x1 = Math.min(top.x + top.w / 2, floating.x + w / 2), z0 = Math.max(top.z - top.d / 2, floating.z - d / 2), z1 = Math.min(top.z + top.d / 2, floating.z + d / 2), under = game.floors.length * FLOOR_H
        if (x1 > x0 && z1 > z0) quad(ctx, [project(f, x0, z0, under), project(f, x1, z0, under), project(f, x1, z1, under), project(f, x0, z1, under)], 'rgba(20,30,50,0.32)')
        drawFloor(ctx, f, floating, h, sky.night)
        drawCrane(ctx, f, floating.x, floating.z, w, d, h + FLOOR_H)
      }
      debris = front; drawDebris(ctx, f, sky.night); debris = all
      drawFx(ctx, f)
      zoom = linear
    },
  }
}
