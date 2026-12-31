/** 관절이 있는 수영 선수. 단면을 이어 붙여 근육 있는 몸을 만들고 뼈대에 입힌다. */
import { Bone, BoxGeometry, BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial, MeshStandardMaterial, PlaneGeometry, Skeleton, SkinnedMesh, SphereGeometry, SRGBColorSpace, TorusGeometry, Uint16BufferAttribute, Vector3 } from 'three'
import { canvasOf } from './arcadeStage.js'

let plain = false
/** GPU 없이 CPU로 그리는 기기는 셰이더를 만드는 데만 몇 초가 걸린다. 그때는 가벼운 재질로 바꾼다. */
export const setPlain = (value) => { plain = value }
export function solid({ roughness = 0.5, metalness = 0, ...rest }) { return plain ? new MeshLambertMaterial(rest) : new MeshStandardMaterial({ roughness, metalness, ...rest }) }

/** 두 팔을 벌리고 앞(+z)을 보고 선 자세. 왼쪽이 +x. */
const JOINTS = {
  hips: [null, 0, 0.95, 0], spine: ['hips', 0, 1.1, 0], chest: ['spine', 0, 1.27, 0], neck: ['chest', 0, 1.47, -0.005], head: ['neck', 0, 1.55, 0.005],
  armL: ['chest', 0.172, 1.4, -0.005], foreL: ['armL', 0.452, 1.4, -0.005], handL: ['foreL', 0.702, 1.4, -0.005],
  armR: ['chest', -0.172, 1.4, -0.005], foreR: ['armR', -0.452, 1.4, -0.005], handR: ['foreR', -0.702, 1.4, -0.005],
  legL: ['hips', 0.088, 0.9, 0], shinL: ['legL', 0.092, 0.49, 0.005], footL: ['shinL', 0.092, 0.085, -0.012],
  legR: ['hips', -0.088, 0.9, 0], shinR: ['legR', -0.092, 0.49, 0.005], footR: ['shinR', -0.092, 0.085, -0.012],
}
const NAMES = Object.keys(JOINTS), BONE = Object.fromEntries(NAMES.map((name, i) => [name, i]))
export const LIMB = { arm: 0.28, fore: 0.25, hand: 0.19, thigh: 0.41, shin: 0.405, hip: 0.95 }

export const LOOKS = {
  coral: { skin: '#efc3a0', eye: '#5b3a22', brow: '#8a4a2a', suit: '#e2465c', trim: '#ffd9cf', cap: '#e2465c', ink: '#fff3ea', lens: '#40141c', cut: 'full' },
  wave: { skin: '#b67a50', eye: '#2c1a10', brow: '#2a1810', suit: '#1b3f9e', trim: '#8fd0ff', cap: '#f4f8ff', ink: '#1b3f9e', lens: '#0f2a50', cut: 'full' },
  ian: { skin: '#eab48a', eye: '#4a2c17', brow: '#3b2416', suit: '#12203f', trim: '#f6c12f', cap: '#f6c12f', ink: '#12203f', lens: '#1a1a22', cut: 'jammer' },
  shark: { skin: '#d9a37c', eye: '#35506e', brow: '#2c2320', suit: '#32363f', trim: '#d9dee6', cap: '#3a3f4a', ink: '#eef2f6', lens: '#7b1420', cut: 'jammer' },
  turtle: { skin: '#8a5636', eye: '#2a1a10', brow: '#1c110b', suit: '#156b42', trim: '#d8ef8d', cap: '#1c8a54', ink: '#e9f7bf', lens: '#0c2f1d', cut: 'jammer' },
  rocket: { skin: '#e6b48c', eye: '#3f6b4a', brow: '#6b3f1f', suit: '#e2661a', trim: '#1c1c22', cap: '#1c1c22', ink: '#ff8a34', lens: '#ff7a1e', cut: 'jammer' },
}

/** 팀 문장. 모자, 국기, 자막이 함께 쓴다. 가운데가 (0,0), 반지름 1쯤. */
export function drawEmblem(ctx, id, color) {
  ctx.save(); ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath()
  if (id === 'ian') { for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.42 : 1, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) } ctx.closePath(); ctx.fill() }
  else if (id === 'shark') { ctx.moveTo(-0.95, 0.7); ctx.quadraticCurveTo(-0.3, -0.75, 0.75, -0.95); ctx.quadraticCurveTo(0.25, -0.1, 0.95, 0.7); ctx.closePath(); ctx.fill() }
  else if (id === 'wave') { ctx.lineWidth = 0.3; for (const y of [-0.5, 0.1, 0.7]) { ctx.moveTo(-0.95, y); ctx.bezierCurveTo(-0.5, y - 0.55, -0.3, y + 0.45, 0.1, y); ctx.bezierCurveTo(0.4, y - 0.4, 0.6, y + 0.3, 0.95, y - 0.1) } ctx.stroke() }
  else if (id === 'coral') { ctx.lineWidth = 0.24; ctx.moveTo(0, 0.95); ctx.lineTo(0, -0.9); ctx.moveTo(0, 0.45); ctx.quadraticCurveTo(-0.7, 0.3, -0.7, -0.35); ctx.moveTo(0, 0.15); ctx.quadraticCurveTo(0.7, 0, 0.7, -0.6); ctx.moveTo(-0.62, 0); ctx.lineTo(-0.98, -0.2); ctx.moveTo(0.6, -0.2); ctx.lineTo(0.35, -0.75); ctx.stroke() }
  else if (id === 'turtle') { ctx.ellipse(0, 0, 0.95, 0.8, 0, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'destination-out'; ctx.lineWidth = 0.13; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = Math.cos(a), y = Math.sin(a) * 0.86; ctx.moveTo(x * 0.4, y * 0.4); ctx.lineTo(x, y); ctx.moveTo(x * 0.4, y * 0.4); ctx.lineTo(Math.cos(a + Math.PI / 3) * 0.4, Math.sin(a + Math.PI / 3) * 0.344) } ctx.stroke() }
  else { ctx.moveTo(0, -1); ctx.quadraticCurveTo(0.5, -0.4, 0.42, 0.45); ctx.lineTo(0.85, 0.95); ctx.lineTo(0.3, 0.72); ctx.lineTo(0, 1); ctx.lineTo(-0.3, 0.72); ctx.lineTo(-0.85, 0.95); ctx.lineTo(-0.42, 0.45); ctx.quadraticCurveTo(-0.5, -0.4, 0, -1); ctx.fill() }
  ctx.restore()
}

const mix = (a, b, k) => a + (b - a) * Math.min(1, Math.max(0, k))
const span = (value, from, to) => { const k = Math.min(1, Math.max(0, (value - from) / (to - from))); return k * k * (3 - 2 * k) }

const shade = new Color(), bump = (x, y, cx, cy, wide, tall) => Math.exp(-(((x - cx) / wide) ** 2) - (((y - cy) / tall) ** 2))
/** 가슴, 배, 등뼈, 날개뼈의 굴곡. q > 0이 앞이다. */
function muscle(x, y, q) {
  const a = Math.abs(x), k = Math.min(1, Math.abs(q) * 1.6)
  if (q > 0) return k * (0.017 * bump(a, y, 0.078, 1.335, 0.055, 0.04) - 0.008 * bump(a, y, 0.07, 1.278, 0.06, 0.012) - 0.009 * bump(a, y, 0, 1.33, 0.016, 0.07) - 0.006 * bump(a, y, 0, 1.12, 0.012, 0.12) + 0.004 * (bump(a, y, 0.036, 1.21, 0.026, 0.022) + bump(a, y, 0.036, 1.15, 0.026, 0.022) + bump(a, y, 0.034, 1.09, 0.026, 0.024)))
  return k * (0.014 * bump(a, y, 0.085, 1.335, 0.05, 0.055) - 0.012 * bump(a, y, 0, 1.24, 0.02, 0.17) + 0.014 * bump(a, y, 0.075, 0.9, 0.07, 0.075) - 0.007 * bump(a, y, 0, 0.88, 0.02, 0.06))
}

/** 단면 고리들을 매끄러운 살로 잇는다. ring: { c, u, v, bones, tone } */
class Flesh {
  constructor() { this.position = []; this.color = []; this.skinIndex = []; this.skinWeight = []; this.index = [] }
  vertex(x, y, z, tone, bones) {
    this.position.push(x, y - LIMB.hip, z); this.color.push(tone.r, tone.g, tone.b)
    for (let i = 0; i < 4; i++) { this.skinIndex.push(BONE[bones[i]?.[0]] ?? 0); this.skinWeight.push(bones[i]?.[1] ?? 0) }
    return this.position.length / 3 - 1
  }
  loft(rings, sides, square = 1, carve = null) {
    const flip = (() => { const [a, b] = rings, n = new Vector3(...b.c).sub(new Vector3(...a.c)), cross = new Vector3(...a.u).cross(new Vector3(...a.v)); return cross.dot(n) < 0 })()
    const rows = rings.map(({ c, u, v, bones, tone }) => Array.from({ length: sides }, (_, i) => {
      const angle = (i / sides) * Math.PI * 2, cos = Math.cos(angle), sin = Math.sin(angle), p = Math.sign(cos) * Math.abs(cos) ** square, q = Math.sign(sin) * Math.abs(sin) ** square
      const x = c[0] + u[0] * p + v[0] * q, y = c[1] + u[1] * p + v[1] * q, z = c[2] + u[2] * p + v[2] * q, cut = carve?.(x, y, q) ?? 0
      return this.vertex(x, y, z + cut * Math.sign(q), cut < 0 ? shade.copy(tone).multiplyScalar(1 + cut * 22) : tone, bones)
    }))
    const face = (a, b, c) => { if (flip) this.index.push(a, c, b); else this.index.push(a, b, c) }
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; face(rows[r][i], rows[r][j], rows[r + 1][j]); face(rows[r][i], rows[r + 1][j], rows[r + 1][i]) }
    for (const [row, end] of [[rows[0], 0], [rows.at(-1), 1]]) {
      const ring = rings.at(end ? -1 : 0), mid = this.vertex(...ring.c, ring.tone, ring.bones)
      for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; if (end) face(row[i], row[j], mid); else face(row[j], row[i], mid) }
    }
  }
  geometry() {
    const made = new BufferGeometry()
    made.setAttribute('position', new Float32BufferAttribute(this.position, 3)); made.setAttribute('color', new Float32BufferAttribute(this.color, 3))
    made.setAttribute('skinIndex', new Uint16BufferAttribute(this.skinIndex, 4)); made.setAttribute('skinWeight', new Float32BufferAttribute(this.skinWeight, 4))
    made.setIndex(this.index); made.computeVertexNormals()
    return made
  }
}

function bodyGeometry(look) {
  const flesh = new Flesh(), skin = new Color(look.skin), suit = new Color(look.suit), trim = new Color(look.trim), warm = skin.clone().lerp(new Color('#d9785c'), 0.16), full = look.cut === 'full'
  const chain = (list) => list.filter(([, weight]) => weight > 0.001)
  // 색이 바뀌는 곳에는 고리를 두 번 놓아 수영복 끝선이 또렷하다.
  const split = (rows, at, below, above, band) => rows.flatMap((row, i) => {
    const tone = row[0] < at ? below : above, next = rows[i + 1]
    if (!next || !(row[0] < at && next[0] >= at)) return [[...row, tone]]
    const k = (at - row[0]) / (next[0] - row[0]), cut = row.map((value, j) => mix(value, next[j], k)), low = row.map((value, j) => mix(value, next[j], Math.max(0, k - 0.018 / (next[0] - row[0]))))
    return [[...row, tone], [...low, below], [...low, band], [...cut, band], [...cut, above]]
  })
  // 몸통: 높이, 반너비, 반두께, 앞뒤 치우침
  const torso = split([[0.8, 0.09, 0.07, -0.005], [0.83, 0.124, 0.092, -0.01], [0.86, 0.147, 0.106, -0.014], [0.89, 0.159, 0.113, -0.017], [0.92, 0.163, 0.114, -0.017], [0.97, 0.158, 0.106, -0.01], [1.04, 0.142, 0.092, 0], [1.07, 0.137, 0.089, 0.002], [1.1, 0.135, 0.088, 0.004], [1.135, 0.138, 0.091, 0.004], [1.17, 0.143, 0.095, 0.004], [1.21, 0.152, 0.101, 0.004], [1.25, 0.163, 0.108, 0.004], [1.28, 0.171, 0.112, 0.004], [1.31, 0.178, 0.116, 0.004], [1.335, 0.182, 0.117, 0.002], [1.36, 0.184, 0.114, 0], [1.4, 0.181, 0.101, -0.006], [1.43, 0.166, 0.087, -0.012], [1.455, 0.134, 0.074, -0.016], [1.475, 0.098, 0.067, -0.014], [1.495, 0.072, 0.064, -0.01], [1.53, 0.061, 0.062, -0.002], [1.6, 0.058, 0.06, 0.004]], full ? 1.45 : 1.0, suit, skin, trim)
  flesh.loft(torso.map(([y, w, d, z, tone]) => ({ c: [0, y, z], u: [w, 0, 0], v: [0, 0, d], tone, bones: chain([['hips', 1 - span(y, 0.96, 1.1)], ['spine', span(y, 0.96, 1.1) * (1 - span(y, 1.14, 1.28))], ['chest', span(y, 1.14, 1.28) * (1 - span(y, 1.44, 1.5))], ['neck', span(y, 1.44, 1.5)]]) })), 36, 0.86, muscle)
  const arm = [[0.1, 0.05, 0.05, 0], [0.14, 0.066, 0.064, 0], [0.18, 0.071, 0.067, 0.004], [0.22, 0.064, 0.063, 0.002], [0.27, 0.053, 0.056, 0], [0.33, 0.049, 0.053, 0], [0.39, 0.043, 0.046, 0], [0.44, 0.038, 0.041, 0], [0.48, 0.04, 0.043, 0], [0.53, 0.042, 0.044, 0], [0.59, 0.036, 0.038, 0], [0.65, 0.027, 0.031, 0], [0.7, 0.021, 0.028, 0], [0.73, 0.02, 0.034, 0], [0.765, 0.019, 0.043, 0], [0.8, 0.016, 0.044, -0.002], [0.835, 0.013, 0.041, -0.004], [0.87, 0.011, 0.035, -0.007], [0.892, 0.006, 0.022, -0.009]]
  const leg = split([[0.085, 0.036, 0.042, -0.012], [0.12, 0.033, 0.038, -0.014], [0.18, 0.035, 0.04, -0.014], [0.25, 0.043, 0.05, -0.016], [0.32, 0.052, 0.061, -0.018], [0.38, 0.053, 0.062, -0.014], [0.44, 0.049, 0.056, -0.004], [0.49, 0.051, 0.056, 0.004], [0.55, 0.056, 0.062, 0.004], [0.63, 0.067, 0.076, 0.003], [0.71, 0.078, 0.089, 0], [0.79, 0.085, 0.098, -0.004], [0.85, 0.082, 0.099, -0.01], [0.9, 0.072, 0.092, -0.012], [0.95, 0.045, 0.07, -0.012]], 0.565, skin, suit, trim)
  for (const [side, tag] of [[1, 'L'], [-1, 'R']]) {
    const [upper, fore, hand, thigh, shin, foot] = [`arm${tag}`, `fore${tag}`, `hand${tag}`, `leg${tag}`, `shin${tag}`, `foot${tag}`]
    flesh.loft(arm.map(([x, h, d, y]) => ({ c: [x * side, 1.4 + y, -0.005], u: [0, h, 0], v: [0, 0, d], tone: x > 0.74 ? warm : full && x < 0.12 ? suit : skin, bones: chain([['chest', 1 - span(x, 0.12, 0.2)], [upper, span(x, 0.12, 0.2) * (1 - span(x, 0.41, 0.49))], [fore, span(x, 0.41, 0.49) * (1 - span(x, 0.675, 0.73))], [hand, span(x, 0.675, 0.73)]]) })), 12)
    flesh.loft([[0.715, 0.012, 0.022], [0.745, 0.015, 0.046], [0.775, 0.013, 0.064], [0.8, 0.006, 0.073]].map(([x, r, z]) => ({ c: [x * side, 1.394, z - 0.005], u: [r * 0.7 * side, 0, -r * 0.7], v: [0, r * 0.8, 0], tone: warm, bones: [[hand, 1]] })), 7)
    flesh.loft(leg.map(([y, w, d, z, tone]) => ({ c: [(0.092 - (y > 0.8 ? 0.004 : 0)) * side, y, z], u: [w, 0, 0], v: [0, 0, d], tone, bones: chain([[foot, 1 - span(y, 0.07, 0.14)], [shin, span(y, 0.07, 0.14) * (1 - span(y, 0.44, 0.54))], [thigh, span(y, 0.44, 0.54) * (1 - span(y, 0.84, 0.95))], ['hips', span(y, 0.84, 0.95)]]) })), 14)
    flesh.loft([[-0.07, 0.022, 0.024, 0.036], [-0.045, 0.034, 0.038, 0.042], [0, 0.037, 0.046, 0.048], [0.05, 0.04, 0.034, 0.038], [0.1, 0.046, 0.022, 0.026], [0.14, 0.045, 0.015, 0.018], [0.172, 0.028, 0.009, 0.012]].map(([z, w, h, y]) => ({ c: [0.094 * side + z * 0.1 * side, y, z], u: [w, 0, 0], v: [0, h, 0], tone: z > 0.12 ? warm : skin, bones: [[foot, 1]] })), 10)
  }
  return flesh.geometry()
}

/** 몸보다 한 겹 큰 재킷과 바지. 소매와 바지 옆에 흰 줄, 가슴에 색띠. */
function tracksuit(look) {
  const flesh = new Flesh(), base = new Color(look.suit), top = new Color(look.cap), stripe = new Color(look.ink), sole = new Color('#f4f6f8'), chain = (list) => list.filter(([, weight]) => weight > 0.001)
  if (look.suit === look.cap) base.multiplyScalar(0.55)
  const white = new Color('#f7f9fb')
  const torso = [[0.845, 0.186, 0.142, -0.012, base], [0.85, 0.204, 0.158, -0.012, base], [0.895, 0.206, 0.156, -0.01, base], [0.897, 0.214, 0.162, -0.01, top], [0.97, 0.208, 0.15, -0.004, top], [1.08, 0.196, 0.139, 0.002, top], [1.17, 0.193, 0.136, 0.004, top], [1.2, 0.193, 0.137, 0.004, top], [1.2, 0.193, 0.137, 0.004, white], [1.215, 0.194, 0.138, 0.004, white], [1.215, 0.194, 0.138, 0.004, base], [1.255, 0.197, 0.139, 0.004, base], [1.255, 0.197, 0.139, 0.004, white], [1.27, 0.198, 0.14, 0.004, white], [1.27, 0.198, 0.14, 0.004, top], [1.3, 0.2, 0.137, 0.004, top], [1.36, 0.207, 0.132, 0, top], [1.405, 0.2, 0.118, -0.006, top], [1.44, 0.18, 0.103, -0.012, top], [1.468, 0.14, 0.09, -0.014, top], [1.488, 0.1, 0.084, -0.01, top], [1.5, 0.086, 0.084, -0.006, base], [1.542, 0.09, 0.09, 0, base], [1.542, 0.09, 0.09, 0, white], [1.552, 0.09, 0.09, 0, white], [1.554, 0.074, 0.074, 0, white]]
  flesh.loft(torso.map(([y, w, d, z, tone]) => ({ c: [0, y, z], u: [w, 0, 0], v: [0, 0, d], tone, bones: chain([['hips', 1 - span(y, 0.96, 1.1)], ['spine', span(y, 0.96, 1.1) * (1 - span(y, 1.14, 1.28))], ['chest', span(y, 1.14, 1.28) * (1 - span(y, 1.5, 1.56) * 0.5)], ['neck', span(y, 1.5, 1.56) * 0.5]]) })), 32, 0.86, (x, y, q) => 0.003 * Math.max(0, Math.sin(y * 46 + x * 22)) * Math.abs(q))
  const sleeve = [[0.1, 0.066], [0.14, 0.084], [0.18, 0.091], [0.23, 0.084], [0.3, 0.073], [0.38, 0.066], [0.45, 0.061], [0.52, 0.062], [0.6, 0.056], [0.67, 0.047], [0.695, 0.04], [0.71, 0.041], [0.712, 0.028]]
  const pants = [[0.1, 0.055, 0.062, -0.012], [0.12, 0.062, 0.07, -0.012], [0.25, 0.066, 0.074, -0.012], [0.4, 0.071, 0.08, -0.006], [0.5, 0.075, 0.081, 0.003], [0.63, 0.086, 0.094, 0.002], [0.76, 0.099, 0.112, -0.004], [0.86, 0.098, 0.118, -0.012], [0.93, 0.076, 0.1, -0.012]]
  for (const [side, tag] of [[1, 'L'], [-1, 'R']]) {
    const [upper, fore, hand, thigh, shin, foot] = [`arm${tag}`, `fore${tag}`, `hand${tag}`, `leg${tag}`, `shin${tag}`, `foot${tag}`]
    const from = flesh.color.length / 3
    flesh.loft(sleeve.map(([x, r]) => ({ c: [x * side, 1.4, -0.005], u: [0, r, 0], v: [0, 0, r * 0.98], tone: x > 0.69 ? base : top, bones: chain([['chest', 1 - span(x, 0.12, 0.2)], [upper, span(x, 0.12, 0.2) * (1 - span(x, 0.41, 0.49))], [fore, span(x, 0.41, 0.49) * (1 - span(x, 0.7, 0.75))], [hand, span(x, 0.7, 0.75)]]) })), 16)
    for (let i = 0; i < sleeve.length - 3; i++) for (const k of [0, 1, 15]) flesh.color.splice((from + i * 16 + k) * 3, 3, stripe.r, stripe.g, stripe.b)
    const begin = flesh.color.length / 3
    flesh.loft(pants.map(([y, w, d, z]) => ({ c: [0.094 * side, y, z], u: [w * side, 0, 0], v: [0, 0, d], tone: base, bones: chain([[shin, 1 - span(y, 0.44, 0.54)], [thigh, span(y, 0.44, 0.54) * (1 - span(y, 0.84, 0.95))], ['hips', span(y, 0.84, 0.95)]]) })), 16)
    for (let i = 0; i < pants.length; i++) for (const k of [0, 1]) flesh.color.splice((begin + i * 16 + k) * 3, 3, stripe.r, stripe.g, stripe.b)
    flesh.loft([[-0.082, 0.03, 0.03, 0.035], [-0.06, 0.044, 0.05, 0.043], [0, 0.049, 0.058, 0.048], [0.07, 0.054, 0.044, 0.036], [0.14, 0.056, 0.028, 0.024], [0.185, 0.042, 0.018, 0.018]].map(([z, w, h, y]) => ({ c: [0.094 * side + z * 0.1 * side, y, z], u: [w, 0, 0], v: [0, h, 0], tone: sole, bones: [[foot, 1]] })), 12)
  }
  return flesh.geometry()
}

/** 얼굴과 목을 한 덩어리로. 물안경과 모자가 위를 덮는다. */
function headGeometry(grow = 0) {
  const made = new SphereGeometry(1.07, 28, 24), at = made.attributes.position
  for (let i = 0; i < at.count; i++) {
    let x = at.getX(i), y = at.getY(i), z = at.getZ(i)
    const down = Math.max(0, -y), front = Math.max(0, z)
    x *= 0.078 * (1 - 0.3 * down * down) + grow; y *= 0.112 + grow; z *= 0.098 * (1 - 0.16 * down) + grow
    z += front * down * 0.012 // 턱
    if (!grow && z > 0) z += 0.019 * Math.exp(-((x / 0.0115) ** 2) - (((y + 0.024) / 0.02) ** 2)) + 0.007 * Math.exp(-((x / 0.028) ** 2) - (((y + 0.058) / 0.012) ** 2))
    at.setXYZ(i, x, y, z)
  }
  made.computeVertexNormals()
  return made
}
function faceTexture(look) {
  const canvas = canvasOf(1024, 512), ctx = canvas.getContext('2d'), cx = 256 // 구의 uv에서 앞(+z)은 u=0.25
  ctx.fillStyle = look.skin; ctx.fillRect(0, 0, 1024, 512)
  const blob = (x, y, rx, ry, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill() }
  for (const side of [-1, 1]) {
    const x = cx + side * 68, y = 262
    const blush = ctx.createRadialGradient(x + side * 18, y + 54, 3, x + side * 18, y + 54, 38); blush.addColorStop(0, '#e2604f66'); blush.addColorStop(1, '#e2604f00'); ctx.fillStyle = blush; ctx.fillRect(x - 60, y, 140, 110)
    blob(x, y, 31, 35, '#fffdf8'); blob(x - side * 3, y + 2, 20, 25, look.eye); blob(x - side * 3, y + 3, 11, 15, '#120d0c'); blob(x - side * 3 - 7, y - 9, 7, 8, '#ffffff'); blob(x - side * 3 + 7, y + 12, 3.5, 4, '#ffffffaa')
    ctx.strokeStyle = '#2a1a15'; ctx.lineCap = 'round'; ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(x, y + 2, 33, 38, 0, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke()
    ctx.strokeStyle = look.brow; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(x - 27, y - 53 + (side > 0 ? 1 : -1) * -3); ctx.quadraticCurveTo(x, y - 69, x + 27, y - 53 + (side > 0 ? 1 : -1) * 3); ctx.stroke()
    blob(cx + side * 10, 305, 4.5, 3, '#00000033')
  }
  // 활짝 웃는 입
  ctx.fillStyle = '#7c1f22'; ctx.beginPath(); ctx.moveTo(cx - 46, 332); ctx.quadraticCurveTo(cx, 344, cx + 46, 332); ctx.quadraticCurveTo(cx + 32, 378, cx, 379); ctx.quadraticCurveTo(cx - 32, 378, cx - 46, 332); ctx.fill()
  ctx.save(); ctx.clip(); ctx.fillStyle = '#fffdf8'; ctx.fillRect(cx - 50, 326, 100, 23); blob(cx, 382, 24, 14, '#e2706c'); ctx.restore()
  ctx.strokeStyle = '#8c3b32'; ctx.lineWidth = 5; for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + side * 43, 333); ctx.quadraticCurveTo(cx + side * 51, 329, cx + side * 53, 322); ctx.stroke() }
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.anisotropy = 4
  return map
}
function capTexture(id, look) {
  const canvas = canvasOf(1024, 256), ctx = canvas.getContext('2d')
  ctx.fillStyle = look.cap; ctx.fillRect(0, 0, 1024, 256)
  ctx.fillStyle = look.ink; ctx.globalAlpha = 0.95
  ctx.fillRect(0, 236, 1024, 7)
  ctx.globalAlpha = 1
  for (const u of [0.02, 0.5, 0.98]) { ctx.save(); ctx.translate(u * 1024, 168); ctx.scale(44, 38); drawEmblem(ctx, id, look.ink); ctx.restore() }
  // 정수리 줄: 위에서 내려다보는 카메라에서 팀이 바로 보인다.
  ctx.globalAlpha = 0.9; for (const u of [0.25, 0.75]) ctx.fillRect(u * 1024 - 26, 0, 52, 150)
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.anisotropy = 4
  return map
}

/** patch는 물속 색을 입히는 셰이더 손질. 풀 쪽에서 넘겨받는다. */
export function buildSwimmer(id, patch) {
  const look = LOOKS[id], bones = NAMES.map((name) => Object.assign(new Bone(), { name })), joint = Object.fromEntries(NAMES.map((name, i) => [name, bones[i]]))
  for (const name of NAMES) {
    const [parent, x, y, z] = JOINTS[name], from = parent ? JOINTS[parent].slice(1) : [0, LIMB.hip, 0]
    joint[name].position.set(x - from[0], y - from[1], z - from[2])
    if (parent) joint[parent].add(joint[name])
  }
  const skin = patch(solid({ vertexColors: true, roughness: 0.44, metalness: 0 })), geometry = bodyGeometry(look)
  const mesh = new SkinnedMesh(geometry, skin); mesh.frustumCulled = false; mesh.castShadow = true
  mesh.add(joint.hips); mesh.updateMatrixWorld(true); mesh.bind(new Skeleton(bones))

  const face = faceTexture(look), capMap = capTexture(id, look), made = [geometry, skin, face, capMap]
  const add = (shape, material, set, parent = joint.head) => { const part = new Mesh(shape, patch(material)); part.frustumCulled = false; set?.(part); parent.add(part); made.push(shape, material); return part }
  add(headGeometry(), solid({ map: face, roughness: 0.5 }), (part) => part.position.set(0, 0.085, 0.012))
  const cap = headGeometry(0.0045)
  const uv = cap.attributes.uv, at = cap.attributes.position
  for (let i = 0; i < at.count; i++) {
    const z = at.getZ(i), hem = z > 0 ? 0.012 + z * 0.24 : 0.012 + z * 0.42
    if (at.getY(i) < hem) at.setXYZ(i, at.getX(i) * 0.9, at.getY(i), z * 0.9) // 이마선 아래는 머리 안으로 숨긴다
    uv.setY(i, Math.max(0, (uv.getY(i) - 0.36) / 0.64))
  }
  add(cap, solid({ map: capMap, roughness: 0.24, metalness: 0.02 }), (part) => part.position.set(0, 0.087, 0.012))
  const lobe = solid({ color: look.skin, roughness: 0.6 })
  for (const side of [-1, 1]) add(new SphereGeometry(0.02, 8, 8), lobe, (part) => { part.position.set(0.078 * side, 0.068, 0.004); part.scale.set(0.4, 1.15, 0.7) })
  const lens = solid({ color: look.lens, roughness: 0.06, metalness: 0.55 }), rubber = solid({ color: look.trim, roughness: 0.5 })
  // 물안경. 이마 위로 올릴 수 있게 머리 가운데를 축으로 돈다.
  const goggles = new Group(); goggles.position.set(0, 0.085, 0.012); joint.head.add(goggles)
  for (const side of [-1, 1]) {
    add(new SphereGeometry(0.0265, 14, 10), lens, (part) => { part.position.set(0.0305 * side, 0.004, 0.09); part.scale.set(1.12, 0.8, 0.6); part.rotation.y = 0.36 * side }, goggles)
    add(new TorusGeometry(0.0255, 0.005, 7, 18), rubber, (part) => { part.position.set(0.0305 * side, 0.004, 0.091); part.scale.set(1.14, 0.84, 1); part.rotation.y = 0.36 * side }, goggles)
  }
  add(new TorusGeometry(0.089, 0.0052, 6, 30), rubber, (part) => { part.position.set(0, 0.012, -0.004); part.rotation.x = Math.PI / 2 - 0.06; part.scale.set(0.95, 1.17, 1.5) }, goggles)

  // 바깥 틀: 자리와 방향(yaw, pitch), 안쪽 틀: 몸통 비틀기(roll)
  const root = new Group(), twist = new Group()
  root.rotation.order = 'YXZ'; root.add(twist); twist.add(mesh)
  /** 시상식과 선수 소개 때 입는 팀 트레이닝복. 몸과 같은 뼈대로 움직인다. 여는 시간을 아끼려고 나중에 짓는다. */
  let wear = null, dressed = null
  function sew() {
    if (wear) return false
    const wearGeometry = tracksuit(look), cloth = solid({ vertexColors: true, roughness: 0.78 }), worn = new SkinnedMesh(wearGeometry, cloth); made.push(wearGeometry, cloth)
    worn.frustumCulled = false; worn.visible = false; worn.bind(mesh.skeleton, mesh.bindMatrix)
    // 지퍼: 옷깃에서 밑단까지
    const zip = [[0.875, 0.147], [1.08, 0.142], [1.255, 0.144], [1.33, 0.144], [1.43, 0.107], [1.545, 0.092]], teeth = solid({ color: '#f7f9fb', roughness: 0.5 })
    const zipper = zip.slice(1).map(([y, z], i) => { const [y0, z0] = zip[i], chest = y > 1.2, at = chest ? 1.27 : 1.1; return add(new BoxGeometry(0.011, Math.hypot(y - y0, z - z0) + 0.004, 0.006), teeth, (part) => { part.position.set(0, (y + y0) / 2 - at, (z + z0) / 2); part.rotation.x = Math.atan2(z - z0, y - y0); part.visible = false }, chest ? joint.chest : joint.spine) })
    const badge = canvasOf(96, 96), pen = badge.getContext('2d'); pen.translate(48, 48); pen.scale(40, 40); drawEmblem(pen, id, look.ink)
    const badgeMap = new CanvasTexture(badge); badgeMap.colorSpace = SRGBColorSpace; made.push(badgeMap)
    const patches = [[0.08, 0.085, 0.085, 0.139, 0], [0.19, 0, 0.05, -0.142, Math.PI]].map(([size, px, py, pz, turn]) => add(new PlaneGeometry(size, size), solid({ map: badgeMap, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }), (part) => { part.position.set(px, py, pz); part.rotation.set(turn ? 0.06 : -0.1, turn, 0); part.visible = false }, joint.chest))
    twist.add(worn); wear = [worn, ...patches, ...zipper]
    return true
  }
  /** close: 얼굴이 가까이 보이는 장면. 머리가 커지고 물안경이 이마로 올라간다. */
  function dress(close) {
    if (close === dressed) return
    dressed = close
    if (close) sew()
    for (const part of wear ?? []) part.visible = close
    joint.head.scale.setScalar(close ? 1.42 : 1.14); goggles.rotation.x = close ? -0.72 : 0; goggles.scale.setScalar(close ? 1.06 : 1)
  }
  dress(false)
  return { id, look, root, twist, joint, mesh, dress, sew, dispose() { for (const one of new Set(made)) one.dispose(); mesh.skeleton.dispose() } }
}
