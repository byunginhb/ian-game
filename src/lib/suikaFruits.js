/**
 * 과일 그림. 구아슈 물감처럼 붓자국을 겹쳐 캔버스에 그린 뒤 스프라이트로 굳힌다.
 * 몸통(body)은 과일과 함께 구르고, 빛(light)은 돌지 않아서 어느 각도에서도 해가 왼쪽 위에 있다.
 */
export const SPRITE_REACH = 1.4 // 반지름 1인 과일 주위로 꼭지·잎이 삐져나올 여백

export function seededRandom(seed) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TAU = Math.PI * 2
const rad = (degrees) => (degrees * Math.PI) / 180

/** 꼭지가 위에서 살짝 앞으로 기운 구. 위도·경도를 화면 좌표로 옮긴다. */
function project(lat, lon, tilt = 26) {
  const x = Math.cos(rad(lat)) * Math.sin(rad(lon))
  const y = Math.sin(rad(lat)), z = Math.cos(rad(lat)) * Math.cos(rad(lon))
  const t = rad(tilt)
  return { x, y: -(y * Math.cos(t) - z * Math.sin(t)), z: y * Math.sin(t) + z * Math.cos(t) }
}

/** 표정이 놓일 자리. 무늬가 눈·입을 가리지 않게 비운다. */
const onFace = (p, width, height) => (p.x / width) ** 2 + ((p.y - 0.2) / height) ** 2 < 1

function disc(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU) }

/** 손으로 그린 듯 아주 조금 울퉁불퉁한 원 */
function bodyPath(ctx, random, wobble = 0.012) {
  const a = random() * TAU, b = random() * TAU
  ctx.beginPath()
  for (let i = 0; i <= 72; i++) {
    const t = (i / 72) * TAU
    const r = 0.988 + wobble * (Math.sin(t * 3 + a) + Math.sin(t * 5 + b)) / 2
    if (i) ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r)
    else ctx.moveTo(r, 0)
  }
  ctx.closePath()
}

/** 구의 둥근 결을 따라 마른 붓질을 겹친다. */
function brush(ctx, random, colors, count, { size = 0.2, alpha = 0.3 } = {}) {
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(random()), t = random() * TAU
    ctx.save()
    ctx.translate(Math.cos(t) * r, Math.sin(t) * r)
    ctx.rotate(t + Math.PI / 2 + (random() - 0.5) * 0.7)
    ctx.globalAlpha = alpha * (0.5 + random() * 0.7)
    ctx.fillStyle = colors[Math.floor(random() * colors.length)]
    ctx.beginPath()
    ctx.ellipse(0, 0, size * (0.6 + random() * 0.9), size * (0.14 + random() * 0.24), 0, 0, TAU)
    ctx.fill()
    ctx.restore()
  }
  ctx.globalAlpha = 1
}

/** 꼭지에서 아래로 흐르는 띠. width(위도)로 폭을 정하고 jag로 가장자리를 흔든다. */
function band(ctx, random, lon, width, { from = 86, to = -72, jag = 0, tilt = 26 } = {}) {
  const left = [], right = []
  for (let lat = from; lat >= to; lat -= 4) {
    const half = width(lat) / 2
    const l = project(lat, lon - half * (1 + (random() - 0.5) * jag), tilt)
    const r = project(lat, lon + half * (1 + (random() - 0.5) * jag), tilt)
    if (l.z < -0.02 && r.z < -0.02) { if (left.length) break; else continue }
    left.push(l); right.push(r)
  }
  if (left.length < 2) return
  ctx.beginPath()
  ;[...left, ...right.reverse()].forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
  ctx.closePath()
  ctx.fill()
}

function speckle(ctx, random, count, color, size, alpha = 0.8) {
  ctx.fillStyle = color
  for (let i = 0; i < count; i++) {
    const p = project(-80 + random() * 160, random() * 360 - 180)
    if (p.z < 0.12) continue
    ctx.globalAlpha = alpha * (0.5 + random() * 0.5)
    ctx.beginPath()
    ctx.ellipse(p.x, p.y, size * (0.6 + random() * 0.7), size * (0.6 + random() * 0.7) * (0.5 + p.z / 2), 0, 0, TAU)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

function leaf(ctx, x, y, length, angle, color, vein = '#ffffff55', plump = 0.32) {
  ctx.save()
  ctx.translate(x, y); ctx.rotate(angle)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.bezierCurveTo(length * 0.25, -length * plump * 1.3, length * 0.75, -length * plump, length, 0)
  ctx.bezierCurveTo(length * 0.7, length * plump * 0.7, length * 0.25, length * plump * 0.9, 0, 0)
  ctx.fill()
  ctx.strokeStyle = vein; ctx.lineWidth = length * 0.05; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(length * 0.08, 0); ctx.quadraticCurveTo(length * 0.5, -length * 0.1, length * 0.86, 0); ctx.stroke()
  ctx.restore()
}

function stem(ctx, points, width, color, light) {
  const [[x0, y0], [cx, cy], [x1, y1]] = points
  ctx.lineCap = 'round'
  for (const [offset, w, c] of [[0, width, color], [-width * 0.18, width * 0.35, light]]) {
    ctx.strokeStyle = c; ctx.lineWidth = w
    ctx.beginPath(); ctx.moveTo(x0 + offset, y0); ctx.quadraticCurveTo(cx + offset, cy, x1 + offset, y1); ctx.stroke()
  }
}

/** 꼭지 자리의 그늘진 오목 */
function dimple(ctx, y, rx, ry, color) {
  const gradient = ctx.createRadialGradient(0, y, 0, 0, y, rx)
  gradient.addColorStop(0, color); gradient.addColorStop(1, `${color.slice(0, 7)}00`)
  ctx.save(); ctx.translate(0, y); ctx.scale(1, ry / rx); ctx.translate(0, -y)
  ctx.fillStyle = gradient; disc(ctx, 0, y, rx); ctx.fill(); ctx.restore()
}

/** 각 과일: base 물감, 붓자국 색, 무늬(skin, 몸통 안쪽만), 꼭지·잎(top), 윤기(gloss 0~1), 표정 색, 튀는 과즙 색 */
const PAINT = [
  { // 블루베리
    base: '#4a5da3', tones: ['#33437f', '#6379bd', '#5a55a0', '#7f93cd'], gloss: 0.25, edge: '#28335f', ink: '#f3f0ff', juice: ['#4a5da3', '#8c5fb0', '#c5b4e6'],
    skin(ctx, random) {
      brush(ctx, random, ['#b9c6ea'], 26, { size: 0.24, alpha: 0.2 })
      ctx.fillStyle = '#2b3566'
      ctx.beginPath()
      for (let i = 0; i < 10; i++) {
        const t = (i / 10) * TAU - Math.PI / 2, r = i % 2 ? 0.15 : 0.36
        ctx.lineTo(Math.cos(t) * r, -0.62 + Math.sin(t) * r * 0.62)
      }
      ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#6d7fc0'; ctx.beginPath(); ctx.ellipse(0, -0.62, 0.11, 0.07, 0, 0, TAU); ctx.fill()
    },
  },
  { // 딸기
    base: '#e23a41', tones: ['#c62437', '#f2584f', '#ee4a55', '#d42b2f'], gloss: 0.85, edge: '#9f1a2c', ink: '#4a1016', juice: ['#e23a41', '#ff7d75', '#ffd0c4'],
    skin(ctx) {
      for (let row = 0; row < 6; row++) {
        for (let i = 0; i < 14; i++) {
          const p = project(52 - row * 23, i * (360 / 14) + (row % 2) * 13 - 180, 22)
          if (p.z < 0.1 || onFace(p, 0.5, 0.3)) continue
          ctx.fillStyle = '#a91a2b'; ctx.beginPath(); ctx.ellipse(p.x, p.y - 0.012, 0.052, 0.072 * (0.4 + p.z * 0.6), 0, 0, TAU); ctx.fill()
          ctx.fillStyle = '#ffdf7e'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 0.008, 0.032, 0.05 * (0.4 + p.z * 0.6), 0, 0, TAU); ctx.fill()
        }
      }
    },
    top(ctx) {
      stem(ctx, [[0, -0.86], [0.03, -1.08], [0.16, -1.2]], 0.1, '#4d8a35', '#9cca5a')
      ;[200, 168, 140, 112, 86, 62, 36, 8, -18].forEach((degrees, i) => leaf(ctx, 0, -0.88, i % 2 ? 0.46 : 0.58, rad(degrees), i % 2 ? '#4f9a3c' : '#66b045', '#d8f0a088', 0.24))
    },
  },
  { // 샤인머스캣
    base: '#b4d254', tones: ['#9ec244', '#cbe272', '#dcec94', '#a5c74c'], gloss: 0.8, edge: '#6f8f2c', ink: '#33461a', juice: ['#b4d254', '#e5f2a5', '#8fb43a'],
    skin(ctx, random) {
      const glow = ctx.createRadialGradient(0.28, 0.34, 0, 0.28, 0.34, 0.9)
      glow.addColorStop(0, '#f6fbc6cc'); glow.addColorStop(1, '#f6fbc600')
      ctx.fillStyle = glow; ctx.fillRect(-1, -1, 2, 2)
      ctx.fillStyle = '#f0f7c066'
      for (let i = 0; i < 9; i++) band(ctx, random, i * 40 + 12, () => 2.4, { from: 70, to: -50, jag: 1.2 })
      dimple(ctx, -0.8, 0.26, 0.13, '#7c8f3acc')
    },
    top(ctx) { stem(ctx, [[0, -0.82], [0.02, -1.02], [0.13, -1.17]], 0.13, '#8a7a3b', '#c9ba6d') },
  },
  { // 귤
    base: '#f4912a', tones: ['#e67a19', '#ffa945', '#ffb75c', '#ee8420'], gloss: 0.6, edge: '#b9560f', ink: '#5a2608', juice: ['#f4912a', '#ffc36b', '#ffe3a8'],
    skin(ctx, random) {
      speckle(ctx, random, 210, '#cf6a12', 0.022, 0.55)
      speckle(ctx, random, 90, '#ffd08a', 0.018, 0.6)
      dimple(ctx, -0.76, 0.34, 0.2, '#b9560fbb')
    },
    top(ctx) {
      for (let i = 0; i < 5; i++) leaf(ctx, 0, -0.78, 0.2, rad(i * 72 + 18), '#4d8f3a', '#cfe9a0aa', 0.4)
      disc(ctx, 0, -0.79, 0.06); ctx.fillStyle = '#c4c96d'; ctx.fill()
      leaf(ctx, 0.04, -0.84, 0.62, rad(-28), '#3f8a3f', '#b9dd8f')
    },
  },
  { // 자두
    base: '#8d2b52', tones: ['#6f2149', '#a83a5c', '#7b2c5f', '#b94a5f'], gloss: 0.55, edge: '#4c1433', ink: '#ffeef0', juice: ['#8d2b52', '#e0607a', '#ffc27a'],
    skin(ctx, random) {
      brush(ctx, random, ['#d9b4d6'], 34, { size: 0.26, alpha: 0.16 })
      ctx.strokeStyle = '#571638aa'; ctx.lineWidth = 0.045; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(0.02, -0.84); ctx.bezierCurveTo(0.42, -0.5, 0.5, 0.2, 0.26, 0.9); ctx.stroke()
      dimple(ctx, -0.82, 0.28, 0.15, '#4c1433cc')
    },
    top(ctx) { stem(ctx, [[0, -0.8], [0, -1.02], [-0.12, -1.2]], 0.075, '#6b4a2b', '#b08a55') },
  },
  { // 사과
    base: '#cf2e2b', tones: ['#b32026', '#e0453a', '#d8382f', '#bd2430'], gloss: 0.8, edge: '#841420', ink: '#3f0d10', juice: ['#fff0c9', '#f6d98f', '#cf2e2b'],
    skin(ctx, random) {
      const glow = ctx.createRadialGradient(0, -0.76, 0, 0, -0.76, 0.75)
      glow.addColorStop(0, '#e9c65acc'); glow.addColorStop(0.4, '#e59b4566'); glow.addColorStop(1, '#e59b4500')
      ctx.fillStyle = glow; ctx.fillRect(-1, -1, 2, 2)
      for (let i = 0; i < 74; i++) {
        ctx.fillStyle = ['#f7d374', '#a3182a', '#f08a52'][i % 3]
        ctx.globalAlpha = 0.18 + random() * 0.3
        band(ctx, random, random() * 360, () => 1 + random(), { from: 80, to: 40 - random() * 90, jag: 1 })
      }
      ctx.globalAlpha = 1
      dimple(ctx, -0.8, 0.36, 0.18, '#6e4a18dd')
    },
    top(ctx) {
      stem(ctx, [[0, -0.76], [-0.02, -1], [0.1, -1.24]], 0.09, '#6a4526', '#b98b56')
      leaf(ctx, 0.05, -0.98, 0.58, rad(-22), '#4a9440', '#c0e08d')
    },
  },
  { // 배
    base: '#d8a653', tones: ['#c8913e', '#e6bb6c', '#dfae5c', '#cf9c49'], gloss: 0.3, edge: '#8f6122', ink: '#4c300d', juice: ['#fff6da', '#f3dda1', '#d8a653'],
    skin(ctx, random) {
      brush(ctx, random, ['#b9c06a'], 12, { size: 0.3, alpha: 0.14 })
      speckle(ctx, random, 330, '#fbe7b4', 0.021, 0.85)
      speckle(ctx, random, 90, '#a77428', 0.016, 0.6)
      dimple(ctx, -0.79, 0.34, 0.18, '#7a5018cc')
    },
    top(ctx) { stem(ctx, [[0, -0.76], [0.02, -1.02], [-0.1, -1.28]], 0.095, '#6b4a2a', '#b28d5b') },
  },
  { // 복숭아
    base: '#f9bd9c', tones: ['#f6a98e', '#fcd0a6', '#f79c8c', '#fbc7a4'], gloss: 0.12, edge: '#c76358', ink: '#7a2b2e', juice: ['#ffd9a0', '#f79c8c', '#fff0d5'],
    skin(ctx, random) {
      const blush = ctx.createRadialGradient(-0.35, -0.4, 0.1, -0.2, -0.2, 1.15)
      blush.addColorStop(0, '#e2425cee'); blush.addColorStop(0.5, '#ee747b88'); blush.addColorStop(1, '#f0808500')
      ctx.fillStyle = blush; ctx.fillRect(-1, -1, 2, 2)
      brush(ctx, random, ['#e6596b', '#ffe0b8', '#f28a84'], 70, { size: 0.16, alpha: 0.2 })
      ctx.strokeStyle = '#cf5a63aa'; ctx.lineWidth = 0.05; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(0, -0.86); ctx.bezierCurveTo(0.5, -0.62, 0.62, 0.05, 0.42, 0.62); ctx.stroke()
      dimple(ctx, -0.84, 0.34, 0.16, '#b8434fcc')
    },
    top(ctx) {
      leaf(ctx, -0.02, -0.86, 0.68, rad(-152), '#3f8a45', '#b9dd8f', 0.26)
      leaf(ctx, 0.02, -0.86, 0.6, rad(-24), '#5aa348', '#d0ec9d', 0.26)
    },
  },
  { // 참외
    base: '#f5c21f', tones: ['#eab010', '#ffd445', '#fbcb2f', '#e7a90d'], gloss: 0.65, edge: '#a87306', ink: '#5b3b04', juice: ['#fffbe6', '#f9e08a', '#f5c21f'],
    skin(ctx, random) {
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = '#d79a0a88'; band(ctx, random, i * 36 + 18, (lat) => 11 * Math.cos(rad(lat * 0.95)) + 1, { from: 80, to: -84 })
        ctx.fillStyle = '#fff9dd'; band(ctx, random, i * 36 + 18, (lat) => 6.5 * Math.cos(rad(lat * 0.98)) + 0.8, { from: 78, to: -82, jag: 0.35 })
      }
      brush(ctx, random, ['#ffe27a', '#e4a50a'], 40, { size: 0.12, alpha: 0.18 })
      dimple(ctx, -0.86, 0.22, 0.11, '#7f8a2bcc')
    },
    top(ctx) { stem(ctx, [[0, -0.85], [0.01, -1.02], [0.12, -1.17]], 0.1, '#7f8f3a', '#c6d37a') },
  },
  { // 멜론
    base: '#a9c77c', tones: ['#97b869', '#bcd691', '#b1cd84', '#8fb063'], gloss: 0.25, edge: '#5e7d3c', ink: '#2f4420', juice: ['#d7f0a4', '#a9c77c', '#f4fbd8'],
    skin(ctx, random) {
      // 그물 무늬: 세로 금과 가로 금이 삐뚤빼뚤 만난다.
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      const crack = (points, width) => {
        for (const [color, w] of [['#7f9d58', width * 1.7], ['#f3efcf', width]]) {
          ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath()
          let drawing = false
          for (const p of points) {
            if (p.z < 0) { drawing = false; continue }
            if (drawing) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y)
            drawing = true
          }
          ctx.stroke()
        }
      }
      for (let i = 0; i < 17; i++) {
        let lon = (i * 360) / 17
        const points = []
        for (let lat = 80; lat > -80; lat -= 7) {
          lon += (random() - 0.5) * 13
          const p = project(lat, lon)
          points.push(onFace(p, 0.44, 0.24) ? { ...p, z: -1 } : p)
        }
        crack(points, 0.02 + random() * 0.012)
      }
      for (let i = 0; i < 150; i++) {
        const lat = -72 + random() * 142, lon = random() * 360
        if (onFace(project(lat, lon), 0.62, 0.36)) continue
        const span = (14 + random() * 16) / Math.max(0.3, Math.cos(rad(lat)))
        crack([0, 0.35, 0.7, 1].map((t) => project(lat + (random() - 0.5) * 9, lon + span * t)), 0.014 + random() * 0.012)
      }
    },
    top(ctx) {
      stem(ctx, [[0, -0.84], [0, -1], [0.01, -1.17]], 0.11, '#6f8a45', '#b7cb84')
      stem(ctx, [[-0.27, -1.2], [0, -1.12], [0.29, -1.22]], 0.095, '#6f8a45', '#b7cb84')
    },
  },
  { // 수박
    base: '#3f9447', tones: ['#33843f', '#56a953', '#4a9e4a', '#2c7a3a'], gloss: 0.7, edge: '#12401f', ink: '#fff8e6', juice: ['#ee3b46', '#ff7b78', '#2a2326'],
    skin(ctx, random) {
      brush(ctx, random, ['#7cc163', '#2f7f3c'], 60, { size: 0.14, alpha: 0.22 })
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = '#12441f'
        band(ctx, random, i * 40, (lat) => 15 * Math.cos(rad(lat * 0.9)) + 1.5, { from: 84, to: -86, jag: 0.95 })
        ctx.fillStyle = '#1d5b2c99'
        band(ctx, random, i * 40 + 20, () => 2.6, { from: 60, to: -60, jag: 1.8 })
      }
      dimple(ctx, -0.86, 0.2, 0.1, '#0d3317cc')
    },
    top(ctx) {
      stem(ctx, [[0, -0.86], [0.02, -1.03], [0.14, -1.13]], 0.085, '#5d7f35', '#a9c768')
      ctx.strokeStyle = '#5d8a38'; ctx.lineWidth = 0.035; ctx.beginPath()
      for (let t = 0; t <= 1; t += 0.04) {
        const a = t * 11, r = 0.13 * (1 - t * 0.75)
        ctx.lineTo(0.32 + t * 0.16 + Math.cos(a + 2.4) * r, -1.13 + Math.sin(a + 2.4) * r)
      }
      ctx.stroke()
    },
  },
]

export const juiceOf = (level) => PAINT[level].juice

const makeCanvas = (size) => Object.assign(document.createElement('canvas'), { width: size, height: size })

function unitContext(canvas, radius) {
  const ctx = canvas.getContext('2d')
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.scale(radius, radius)
  return ctx
}

function paintBody(level, radius) {
  const canvas = makeCanvas(Math.ceil(radius * SPRITE_REACH * 2))
  const ctx = unitContext(canvas, radius)
  const paint = PAINT[level], random = seededRandom(level * 97 + 5)
  ctx.save()
  bodyPath(ctx, random)
  ctx.fillStyle = paint.base; ctx.fill(); ctx.clip()
  brush(ctx, random, paint.tones, 210, { alpha: 0.34 })
  paint.skin(ctx, random)
  ctx.restore()
  // 외곽선 대신 같은 계열의 짙은 물감이 가장자리에 고인다.
  bodyPath(ctx, seededRandom(level * 97 + 5))
  ctx.strokeStyle = paint.edge; ctx.globalAlpha = 0.6; ctx.lineWidth = 0.035; ctx.stroke()
  ctx.globalAlpha = 1
  paint.top?.(ctx)
  return canvas
}

function paintLight(level, radius) {
  const canvas = makeCanvas(Math.ceil(radius * SPRITE_REACH * 2))
  const ctx = unitContext(canvas, radius)
  const { gloss, edge } = PAINT[level]
  ctx.save()
  disc(ctx, 0, 0, 0.985); ctx.clip()
  const shade = ctx.createRadialGradient(-0.34, -0.42, 0.25, -0.2, -0.24, 1.32)
  shade.addColorStop(0, `${edge}00`); shade.addColorStop(0.5, `${edge}14`); shade.addColorStop(0.78, `${edge}70`); shade.addColorStop(1, `${edge}d0`)
  ctx.fillStyle = shade; ctx.fillRect(-1, -1, 2, 2)
  const sun = ctx.createRadialGradient(-0.4, -0.46, 0, -0.4, -0.46, 0.72)
  sun.addColorStop(0, `rgba(255,252,226,${0.3 + gloss * 0.2})`); sun.addColorStop(1, 'rgba(255,252,226,0)')
  ctx.fillStyle = sun; ctx.fillRect(-1, -1, 2, 2)
  // 하늘빛이 아래쪽 가장자리에 되비친다.
  const bounce = ctx.createRadialGradient(-0.2, -0.24, 1.0, -0.2, -0.24, 1.3)
  bounce.addColorStop(0, 'rgba(214,240,246,0)'); bounce.addColorStop(0.72, 'rgba(214,240,246,0.34)'); bounce.addColorStop(1, 'rgba(214,240,246,0.06)')
  ctx.fillStyle = bounce; ctx.fillRect(-1, -1, 2, 2)
  // 윤기: 붓으로 툭 찍은 흰 물감 두 점
  ctx.fillStyle = `rgba(255,255,255,${0.2 + gloss * 0.68})`
  ctx.save(); ctx.translate(-0.47, -0.55); ctx.rotate(rad(-42)); ctx.beginPath(); ctx.ellipse(0, 0, 0.2, 0.085, 0, 0, TAU); ctx.fill(); ctx.restore()
  ctx.save(); ctx.translate(-0.7, -0.27); ctx.rotate(rad(-66)); ctx.beginPath(); ctx.ellipse(0, 0, 0.062, 0.04, 0, 0, TAU); ctx.fill(); ctx.restore()
  ctx.restore()
  return canvas
}

/** 반지름(실제 픽셀)에 맞춘 스프라이트 한 벌 */
export function createSprite(level, radius) {
  const size = Math.max(8, radius)
  return { radius: size, body: paintBody(level, size), light: paintLight(level, size) }
}

const rounded = (ctx, points) => { ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke() }

/**
 * 표정. 반지름 1 좌표계에서 부른다. look은 시선(-1~1), blink는 감은 정도(0~1).
 * mood: calm | happy | fall | ouch | worry | sleep | dizzy
 */
export function drawFace(ctx, level, mood, { lookX = 0, lookY = 0, blink = 0 } = {}) {
  const { ink } = PAINT[level]
  const big = level < 3 ? 1.32 : level < 6 ? 1.08 : 0.88 // 작은 과일일수록 얼굴이 커야 읽힌다.
  ctx.save()
  ctx.translate(0, 0.12); ctx.scale(big, big)
  ctx.fillStyle = '#ff6f6f'; ctx.globalAlpha = 0.34
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * 0.45, 0.13, 0.11, 0.07, 0, 0, TAU); ctx.fill() }
  ctx.globalAlpha = 1
  ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineWidth = 0.062; ctx.lineCap = 'round'; ctx.lineJoin = 'round'

  for (const side of [-1, 1]) {
    const x = side * 0.28
    if (mood === 'happy') { ctx.beginPath(); ctx.arc(x, 0.04, 0.095, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke() }
    else if (mood === 'sleep') { ctx.beginPath(); ctx.arc(x, -0.05, 0.09, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke() }
    else if (mood === 'ouch') rounded(ctx, [[x - side * -0.08, -0.08], [x - side * 0.06, 0], [x - side * -0.08, 0.08]])
    else if (mood === 'dizzy') { rounded(ctx, [[x - 0.075, -0.075], [x + 0.075, 0.075]]); rounded(ctx, [[x + 0.075, -0.075], [x - 0.075, 0.075]]) }
    else {
      const size = mood === 'fall' ? 1.25 : 1
      ctx.beginPath(); ctx.ellipse(x + lookX * 0.045, lookY * 0.04, 0.074 * size, Math.max(0.014, 0.098 * size * (1 - blink)), 0, 0, TAU); ctx.fill()
      if (blink < 0.5) {
        ctx.save(); ctx.fillStyle = level === 0 || level === 4 || level === 10 ? '#26304f' : '#fff'
        disc(ctx, x + lookX * 0.045 - 0.022, lookY * 0.04 - 0.035, 0.026 * size); ctx.fill(); ctx.restore()
      }
      if (mood === 'worry') rounded(ctx, [[x + side * 0.09, -0.14], [x - side * 0.07, -0.2]])
    }
  }

  ctx.beginPath()
  if (mood === 'happy') { ctx.arc(0, 0.13, 0.12, 0, Math.PI); ctx.closePath(); ctx.fill() }
  else if (mood === 'fall') { ctx.ellipse(0, 0.21, 0.06, 0.08, 0, 0, TAU); ctx.fill() }
  else if (mood === 'sleep') { ctx.ellipse(0, 0.16, 0.035, 0.03, 0, 0, TAU); ctx.fill() }
  else if (mood === 'ouch' || mood === 'worry' || mood === 'dizzy') {
    ctx.moveTo(-0.12, 0.2); ctx.quadraticCurveTo(-0.06, 0.13, 0, 0.19); ctx.quadraticCurveTo(0.06, 0.25, 0.12, 0.18); ctx.stroke()
  } else { ctx.arc(0, 0.1, 0.085, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke() }
  ctx.restore()
}

/** 화면 밖(간판·영수증)에서 쓰는 정지 그림 */
export function drawFruitIcon(canvas, level, { face = true } = {}) {
  const radius = canvas.width / 2 / SPRITE_REACH
  const ctx = canvas.getContext('2d')
  const sprite = createSprite(level, radius)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  for (const layer of [sprite.body, sprite.light]) ctx.drawImage(layer, 0, 0, canvas.width, canvas.height)
  if (!face) return
  ctx.translate(canvas.width / 2, canvas.height / 2); ctx.scale(radius, radius)
  drawFace(ctx, level, 'calm')
}
