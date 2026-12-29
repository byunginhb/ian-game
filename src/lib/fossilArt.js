/** 화석 열 점. 200×120 상자 안에 뼈 색 선으로 그린다. */
const TAU = Math.PI * 2
const BONE = '#f1e6c8', SHADE = '#a88b5c'

export const FOSSIL_BOX = { w: 200, h: 120 }

function pen(c) {
  const stroke = (paint, width) => {
    c.lineCap = 'round'; c.lineJoin = 'round'
    c.strokeStyle = SHADE; c.lineWidth = width + 1.8; paint(); c.stroke()
    c.strokeStyle = BONE; c.lineWidth = width; paint(); c.stroke()
  }
  const through = (points) => () => {
    c.beginPath(); c.moveTo(...points[0])
    for (let i = 1; i < points.length - 1; i++) c.quadraticCurveTo(...points[i], (points[i][0] + points[i + 1][0]) / 2, (points[i][1] + points[i + 1][1]) / 2)
    c.lineTo(...points.at(-1))
  }
  const at = (points, t) => { // 꺾은선 위의 한 점
    const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1])), total = lengths.reduce((a, b) => a + b, 0)
    let left = t * total
    for (let i = 0; i < lengths.length; i++) { if (left <= lengths[i] || i === lengths.length - 1) { const k = left / lengths[i], [x, y] = points[i], [nx, ny] = points[i + 1]; return [x + (nx - x) * k, y + (ny - y) * k, Math.atan2(ny - y, nx - x)] } left -= lengths[i] }
  }
  const p = {
    curve: (points, width) => stroke(through(points), width),
    blob(points, fill = BONE) { c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.lineJoin = 'round'; c.strokeStyle = SHADE; c.lineWidth = 3; c.stroke(); c.fillStyle = fill; c.fill(); c.strokeStyle = fill; c.lineWidth = 1.2; c.stroke() },
    oval(x, y, rx, ry, turn = 0, fill = BONE) { c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, TAU); c.fillStyle = SHADE; c.fill(); c.beginPath(); c.ellipse(x, y, rx - 0.9, ry - 0.9, turn, 0, TAU); c.fillStyle = fill; c.fill() },
    hole(x, y, r, ry = r) { c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, TAU); c.fillStyle = '#4a352a'; c.fill() },
    /** 관절이 있는 팔다리뼈 */
    limb(points, width) { for (let i = 1; i < points.length; i++) { p.curve([points[i - 1], points[i]], width); p.oval(...points[i - 1], width * 0.85, width * 0.75) } p.oval(...points.at(-1), width * 0.75, width * 0.65) },
    spine(points, count, big, small) { p.curve(points, 1.4); for (let i = 0; i <= count; i++) { const t = i / count, [x, y, a] = at(points, t), size = big + (small - big) * t; p.oval(x, y, size * 0.62, size, a) } },
    ribs(points, from, to, count, length, lean = 0) { for (let i = 0; i < count; i++) { const t = i / (count - 1), [x, y] = at(points, from + (to - from) * t), l = length * (0.6 + 0.4 * Math.sin(Math.PI * (0.15 + t * 0.75))); p.curve([[x, y], [x - 4 + lean, y + l * 0.55], [x + 5 + lean, y + l]], 1.8) } },
    toes(x, y, dir = 1) { for (const k of [0, 1, 2]) p.curve([[x, y], [x + dir * (6 + k * 2), y + 3 - k * 1.6]], 1.6) },
  }
  return p
}

const ART = {
  ammonite(p) {
    const spiral = (t, k = 1) => { const a = t * TAU * 2.6, r = 6 + t * 38; return [100 + Math.cos(a) * r * k, 60 + Math.sin(a) * r * k] }
    p.oval(100, 60, 54, 54, 0, '#cdb487')
    for (let i = 0; i <= 90; i++) { const t = i / 90; if (t > 0.12) { const [x, y] = spiral(t), a = t * TAU * 2.6, w = 3 + t * 9; p.curve([[x - Math.cos(a) * w, y - Math.sin(a) * w], [x - Math.sin(a) * 2, y + Math.cos(a) * 2], [x + Math.cos(a) * w, y + Math.sin(a) * w]], 1.4) } }
    p.curve(Array.from({ length: 80 }, (_, i) => spiral(i / 79, 0.82)), 2.4)
  },
  trilobite(p) {
    p.oval(100, 60, 52, 36, 0, '#cdb487')
    for (let i = 0; i < 9; i++) { const x = 84 + i * 8, h = 31 * Math.sqrt(Math.max(0, 1 - ((x - 100) / 54) ** 2)); p.curve([[x + 5, 60 - h], [x - 2, 60 - h * 0.4], [x, 60], [x - 2, 60 + h * 0.4], [x + 5, 60 + h]], 4.2) }
    p.blob([[84, 28], [66, 30], [50, 44], [46, 60], [50, 76], [66, 90], [84, 92], [80, 60]]); p.oval(68, 60, 13, 12, 0, '#dccaa0')
    p.oval(66, 43, 5, 6); p.hole(66, 43, 2.4); p.oval(66, 77, 5, 6); p.hole(66, 77, 2.4)
    p.curve([[52, 42], [34, 24], [16, 26]], 1.8); p.curve([[52, 78], [34, 96], [16, 94]], 1.8); p.oval(100, 60, 0.95, 0.95)
  },
  fish(p) {
    const back = [[60, 58], [100, 54], [140, 58], [166, 60]]
    for (let i = 0; i < 13; i++) { const x = 66 + i * 7, l = 25 * Math.sin(Math.PI * (0.32 + i * 0.052)); p.curve([[x, 57], [x + 7, 57 - l]], 1.5); p.curve([[x, 58], [x + 7, 58 + l]], 1.5) }
    p.spine(back, 17, 5, 3)
    for (let i = -4; i <= 4; i++) p.curve([[166, 60], [180, 60 + i * 4], [192, 60 + i * 8.5]], 1.8)
    for (let i = 0; i < 6; i++) p.curve([[92 + i * 6, 32 + i * 0.6], [98 + i * 6, 17 + i * 2.6]], 1.6)
    p.blob([[62, 36], [44, 38], [24, 52], [14, 62], [28, 66], [22, 71], [44, 82], [62, 82], [68, 60]]); p.hole(40, 52, 5.6); p.curve([[57, 42], [52, 60], [57, 77]], 1.6)
  },
  fern(p) {
    const stem = [[24, 104], [70, 80], [120, 48], [178, 18]]
    for (let i = 0; i < 13; i++) {
      const t = i / 13, x = 34 + t * 134, y = 99 - t * 76, l = 40 * (1 - t * 0.78)
      for (const side of [-1, 1]) { const ex = x + l * (side < 0 ? 0.22 : 0.78), ey = y + side * l * 0.82; p.curve([[x, y], [(x + ex) / 2 + 3, (y + ey) / 2], [ex, ey]], 1.6); for (let k = 1; k < 6; k++) { const s = k / 6, lx = x + (ex - x) * s, ly = y + (ey - y) * s; p.oval(lx + 3, ly - 1.4, 4.4 * (1 - s * 0.5), 2, 0.4 * side); p.oval(lx - 2.4, ly + 1.4, 4.4 * (1 - s * 0.5), 2, 1.2 * side) } }
    }
    p.curve(stem, 3); p.curve([[172, 21], [186, 12], [190, 22], [182, 24]], 2)
  },
  dragonfly(p) {
    for (const [dx, dy, sx] of [[-1, -1, 0], [1, -1, 0], [-1, 1, 16], [1, 1, 16]]) {
      const x = 100, y = 38 + sx, tip = [100 + dx * 90, y + (dy < 0 ? -17 : 13)]
      p.blob([[x + dx * 5, y - 3], [x + dx * 45, y + dy * 9 - 10], tip, [x + dx * 84, y + dy * 6 + 12], [x + dx * 40, y + dy * 2 + 10], [x + dx * 5, y + 5]], '#cdb487')
      for (let i = 1; i < 5; i++) p.curve([[x + dx * 6, y], [x + dx * (22 * i), y + dy * 6 + i * 3 - 7]], 0.8)
      for (let i = 1; i < 9; i++) p.curve([[x + dx * (9 * i), y + dy * i * 1.4 - 5], [x + dx * (9 * i + 3), y + dy * i * 1.2 + 6]], 0.6)
    }
    for (let i = 0; i < 9; i++) p.oval(100, 63 + i * 6, 5.4 - i * 0.32, 3.8)
    p.oval(100, 46, 10, 15); p.oval(93, 25, 7, 8); p.oval(107, 25, 7, 8); p.hole(93, 25, 3); p.hole(107, 25, 3)
  },
  triceratops(p) {
    p.blob([[108, 60], [112, 26], [136, 8], [164, 10], [186, 32], [190, 62], [176, 88], [150, 96], [124, 86]], '#dccaa0')
    for (let i = 0; i < 7; i++) { const a = -1.75 + i * 0.52; p.blob([[149 + Math.cos(a - 0.13) * 40, 52 + Math.sin(a - 0.13) * 42], [149 + Math.cos(a) * 50, 52 + Math.sin(a) * 52], [149 + Math.cos(a + 0.13) * 40, 52 + Math.sin(a + 0.13) * 42]]) }
    p.curve([[106, 52], [92, 30], [62, 14], [30, 14]], 8); p.curve([[112, 46], [104, 22], [82, 6], [58, 2]], 6)
    p.blob([[126, 46], [104, 40], [76, 48], [50, 58], [30, 70], [22, 88], [34, 86], [44, 94], [80, 98], [112, 96], [130, 82]])
    p.blob([[56, 57], [48, 34], [70, 51]]); p.hole(104, 60, 8, 7); p.hole(54, 70, 4, 5); p.curve([[44, 90], [78, 86], [116, 84]], 1.2)
    p.hole(150, 40, 8, 11); p.hole(158, 68, 6, 7)
  },
  pteranodon(p) {
    const arm = (d) => { p.limb([[100, 56], [100 + d * 22, 44], [100 + d * 42, 30]], 3.4); p.curve([[100 + d * 42, 30], [100 + d * 70, 26], [100 + d * 96, 52]], 2.6); p.curve([[100 + d * 96, 52], [100 + d * 62, 58], [100 + d * 30, 74], [100 + d * 8, 92]], 0.9); for (const k of [0, 1, 2]) p.curve([[100 + d * 42, 30], [100 + d * (45 + k * 4), 19 + k * 2]], 1.6) }
    arm(-1); arm(1)
    const back = [[100, 48], [101, 72], [100, 90]]
    for (let i = 0; i < 6; i++) for (const d of [-1, 1]) p.curve([[100, 55 + i * 5], [100 + d * 10, 57 + i * 5], [100 + d * 7, 63 + i * 5]], 1.4)
    p.spine(back, 9, 4, 3); p.limb([[97, 90], [90, 103], [93, 115]], 2); p.limb([[103, 90], [110, 103], [107, 115]], 2)
    p.curve([[100, 48], [104, 38], [110, 32]], 4)
    p.blob([[104, 22], [140, 2], [122, 24], [118, 36], [104, 38], [64, 27], [102, 27]]); p.blob([[102, 34], [70, 33], [106, 41]]); p.hole(110, 28, 2.8)
  },
  stegosaurus(p) {
    const back = [[34, 86], [56, 62], [96, 38], [130, 48], [160, 72], [192, 84]]
    for (let i = 0; i < 9; i++) { const t = i / 8, x = 54 + t * 106, y = 64 - Math.sin(Math.PI * (0.12 + t * 0.78)) * 33 + t * 8, s = 8 + Math.sin(Math.PI * t) * 13; p.blob([[x - s * 0.5, y], [x - s * 0.7, y - s], [x + 1, y - s * 1.75], [x + s * 0.7, y - s], [x + s * 0.5, y]], i % 2 ? '#dccaa0' : BONE) }
    p.ribs(back, 0.25, 0.6, 8, 36); p.spine(back, 27, 5, 2.4)
    p.limb([[72, 66], [66, 84], [70, 104]], 4.4); p.limb([[82, 66], [84, 86], [78, 105]], 4); p.limb([[126, 58], [120, 80], [126, 104]], 5.4); p.limb([[136, 60], [140, 82], [136, 105]], 4.8)
    for (const x of [70, 78, 126, 136]) p.toes(x, 106, -1)
    for (const [x, y, d] of [[180, 80, -1], [188, 83, -1], [181, 82, 1], [189, 85, 1]]) p.blob([[x - 2, y], [x + 7, y + d * 17], [x + 3, y]])
    p.blob([[38, 78], [24, 80], [8, 92], [12, 98], [30, 98], [42, 90]]); p.hole(28, 87, 2.6); p.curve([[11, 95], [28, 93]], 1)
  },
  mammoth(p) {
    const back = [[60, 34], [86, 24], [124, 32], [158, 50], [172, 66]]
    p.ribs(back, 0.1, 0.68, 9, 46); p.spine(back, 17, 6, 3); p.curve([[172, 66], [180, 80], [180, 94]], 2)
    p.limb([[78, 52], [82, 78], [76, 108]], 6.4); p.limb([[92, 54], [98, 80], [94, 109]], 5.6); p.limb([[146, 50], [138, 78], [146, 108]], 6.6); p.limb([[156, 54], [156, 80], [160, 109]], 5.6)
    for (const x of [74, 92, 144, 158]) p.oval(x, 111, 8, 4)
    p.blob([[66, 46], [70, 26], [58, 8], [40, 8], [30, 24], [28, 46], [36, 62], [50, 64]]); p.hole(42, 34, 5.5); p.hole(36, 50, 3.4, 5); p.blob([[44, 62], [40, 76], [52, 78], [60, 60]])
    p.curve([[38, 60], [30, 88], [6, 96], [2, 70], [14, 54]], 6); p.curve([[46, 60], [44, 96], [20, 110], [10, 92]], 5)
  },
  tyrannosaurus(p) {
    const back = [[58, 38], [76, 44], [104, 42], [130, 52], [162, 50], [196, 36]]
    p.ribs(back, 0.12, 0.42, 8, 34, 2); p.spine(back, 31, 5.4, 1.8)
    p.blob([[106, 48], [128, 46], [130, 58], [114, 62]]); p.limb([[118, 56], [104, 78], [118, 92], [108, 112]], 5.4); p.limb([[124, 56], [130, 80], [142, 92], [136, 112]], 4.8)
    p.toes(108, 113, -1); p.toes(136, 113, -1)
    p.limb([[78, 60], [72, 70], [64, 68]], 2); p.curve([[64, 68], [59, 71]], 1.3); p.curve([[64, 68], [60, 66]], 1.3)
    p.blob([[64, 30], [58, 14], [38, 6], [18, 10], [4, 20], [4, 32], [30, 32], [48, 38]]); p.blob([[60, 38], [44, 42], [26, 40], [8, 42], [12, 50], [40, 54], [60, 48]])
    p.hole(46, 18, 5.6); p.hole(30, 18, 4, 5); p.hole(12, 19, 2.2)
    for (let i = 0; i < 8; i++) { p.blob([[7 + i * 5, 32], [9 + i * 5, 39], [11 + i * 5, 32]]); if (i < 7) p.blob([[12 + i * 5, 41], [14 + i * 5, 35.5], [16 + i * 5, 41]]) }
  },
}

export function drawFossil(ctx, id, x, y, width, height) {
  const k = Math.min(width / FOSSIL_BOX.w, height / FOSSIL_BOX.h)
  ctx.save()
  ctx.translate(x + (width - FOSSIL_BOX.w * k) / 2, y + (height - FOSSIL_BOX.h * k) / 2); ctx.scale(k, k)
  ART[id](pen(ctx))
  ctx.restore()
}
