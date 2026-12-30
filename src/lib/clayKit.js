/** 점토 만들기: 손으로 빚은 듯한 덩어리와 지문이 남은 재질. three.js 기본 도형은 그대로 쓰지 않는다. */
import { BufferAttribute, BufferGeometry, Color, DataTexture, ExtrudeGeometry, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RGBAFormat, RepeatWrapping, Shape, SphereGeometry, Vector2, Vector3 } from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { seeded } from './arcadeStage.js'

const fract = (v) => v - Math.floor(v)
const hash3 = (x, y, z) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453)
const ease = (t) => t * t * (3 - 2 * t)
const roll = seeded(1234), SLOTS = Uint8Array.from({ length: 512 }, () => roll() * 256), VALUES = Float32Array.from({ length: 256 }, () => roll() * 2 - 1)
const mix = (a, b, t) => a + (b - a) * t
/** 부드러운 3차원 잡음, -1~1. 굽는 동안 수백만 번 부르므로 표를 찾아 쓴다. */
export function noise3(x, y, z) {
  const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z), u = ease(x - fx), v0 = ease(y - fy), w = ease(z - fz), ix = fx & 255, iy = fy & 255, iz = fz & 255
  const at = (i, j, k) => VALUES[SLOTS[SLOTS[SLOTS[(ix + i) & 255] + ((iy + j) & 255)] + ((iz + k) & 255)]]
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v0), mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v0), w)
}

const color = new Color(), v = new Vector3(), n = new Vector3()

/** 위치와 색을 손본 뒤 매끈한 법선을 다시 구한다. soft=1이면 말랑한 젤리 점토. */
function finish(geometry, { tint, mix: blend, seed = 1, rough = 0.035, freq = 2.4, dents = 2, dent = 0.09, soft = 0, shade = 0.3 }) {
  geometry.deleteAttribute('uv'); geometry.deleteAttribute('normal')
  const mesh = mergeVertices(geometry, 1e-4)
  mesh.computeVertexNormals(); mesh.computeBoundingBox()
  const position = mesh.attributes.position, normal = mesh.attributes.normal, { min, max } = mesh.boundingBox
  const size = Math.max(max.x - min.x, max.y - min.y, max.z - min.z), random = seeded(seed * 7919)
  // 손가락으로 누른 자리: 표면의 한 점을 골라 안쪽으로 민다.
  const presses = Array.from({ length: dents }, () => new Vector3().fromBufferAttribute(position, Math.floor(random() * position.count)))
  const colors = new Float32Array(position.count * 3), softs = new Float32Array(position.count).fill(soft)
  const base = new Color(tint), other = new Color(blend ?? tint)
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i); n.fromBufferAttribute(normal, i)
    const f = freq / size
    let push = noise3(v.x * f + seed, v.y * f, v.z * f) * rough + noise3(v.x * f * 2.7, v.y * f * 2.7 + seed, v.z * f * 2.7) * rough * 0.4
    for (const press of presses) { const d = v.distanceTo(press) / (size * 0.3); if (d < 1) push -= dent * (1 - d * d) ** 2 }
    // 두 색이 덜 섞인 점토 결
    const streak = noise3(v.x * f * 1.3 + seed * 3, v.y * f * 4 + v.x * f, v.z * f * 1.3) * 0.5 + 0.5
    color.copy(base).lerp(other, blend ? ease(Math.min(1, Math.max(0, streak * 1.8 - 0.5))) * 0.65 : 0)
    const low = (v.y - min.y) / (max.y - min.y || 1)
    color.multiplyScalar(1 - shade * (1 - Math.min(1, low * 1.7)) + (hash3(seed, 3, i % 7) - 0.5) * 0.015)
    color.toArray(colors, i * 3)
    v.addScaledVector(n, push * size)
    position.setXYZ(i, v.x, v.y, v.z)
  }
  mesh.setAttribute('color', new BufferAttribute(colors, 3)); mesh.setAttribute('aSoft', new BufferAttribute(softs, 1))
  mesh.computeVertexNormals()
  return mesh
}

function place(geometry, { at = [0, 0, 0], turn = [0, 0, 0] }) {
  if (turn[2]) geometry.rotateZ(turn[2])
  if (turn[0]) geometry.rotateX(turn[0])
  if (turn[1]) geometry.rotateY(turn[1])
  return geometry.translate(...at)
}

/**
 * 굴리고 눌러 만든 덩어리. size는 반지름 셋, square가 클수록 네모지고, taper는 위로 갈수록 가늘어지는 정도.
 * flat은 바닥을 눌러 편 정도, bend는 옆으로 휜 정도.
 */
export function lump({ size = [1, 1, 1], square = 2, taper = 0, flat = 0, bend = 0, detail = 1, ...rest }) {
  const geometry = new SphereGeometry(1, Math.round(22 * detail), Math.round(15 * detail)), position = geometry.attributes.position
  const [ey, exz] = Array.isArray(square) ? square : [square, square]
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i)
    const ring = (Math.abs(v.x) ** exz + Math.abs(v.z) ** exz) ** (1 / exz) || 1e-6, k = 1 / ((ring ** ey + Math.abs(v.y) ** ey) ** (1 / ey))
    v.multiplyScalar(k)
    if (flat && v.y < 0) v.y *= 1 - flat
    const s = Math.max(0.02, 1 - taper * (v.y * 0.5 + 0.5))
    position.setXYZ(i, (v.x * s + bend * (v.y * 0.5 + 0.5) ** 2) * size[0], v.y * size[1], v.z * s * size[2])
  }
  return place(finish(geometry, rest), rest)
}

/** 손바닥으로 민 점토 뱀. points를 따라가고 radius(t)로 굵기가 바뀐다. */
export function snake({ points, radius = 0.1, ends = 0.12, segments = 0, sides = 9, ...rest }) {
  const path = points.map((point) => new Vector3(...point)), count = segments || path.length * 5, rings = []
  const at = (t) => {
    const f = Math.min(path.length - 1.0001, Math.max(0, t * (path.length - 1))), i = Math.floor(f), k = f - i
    const a = path[Math.max(0, i - 1)], b = path[i], c = path[i + 1], d = path[Math.min(path.length - 1, i + 2)]
    const h = (p0, p1, p2, p3) => 0.5 * (2 * p1 + (p2 - p0) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k * k + (3 * p1 - p0 - 3 * p2 + p3) * k ** 3)
    return new Vector3(h(a.x, b.x, c.x, d.x), h(a.y, b.y, c.y, d.y), h(a.z, b.z, c.z, d.z))
  }
  const side = new Vector3(0, 1, 0), up = new Vector3(), dir = new Vector3()
  const positions = [], index = []
  for (let i = 0; i <= count; i++) {
    const t = i / count, here = at(t)
    dir.copy(at(Math.min(1, t + 0.02))).sub(at(Math.max(0, t - 0.02))).normalize()
    if (Math.abs(dir.dot(side)) > 0.95) side.set(dir.z, dir.x, dir.y)
    up.crossVectors(dir, side).normalize(); side.crossVectors(up, dir).normalize()
    const edge = Math.min(t, 1 - t), r = (typeof radius === 'function' ? radius(t) : radius) * Math.sqrt(Math.min(1, edge / ends + 0.0004))
    rings.push(r)
    for (let j = 0; j < sides; j++) { const a = (j / sides) * Math.PI * 2; positions.push(...v.copy(here).addScaledVector(up, Math.cos(a) * r).addScaledVector(side, Math.sin(a) * r).toArray()) }
    if (i < count) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides; index.push(a, b, a + sides, b, b + sides, a + sides) }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3)); geometry.setIndex(index)
  return place(finish(geometry, { rough: 0.012, dents: 1, dent: 0.02, ...rest }), rest)
}

/** 밀대로 편 점토를 모양대로 오려 낸 판. outline은 [x, y] 목록. */
export function plate({ outline, thick = 0.12, bevel = 0.05, ...rest }) {
  const shape = new Shape(outline.map(([x, y]) => new Vector2(x, y)))
  const geometry = new ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, steps: 2, curveSegments: 4 }).translate(0, 0, -thick / 2)
  return place(finish(geometry, { rough: 0.012, dents: 0, shade: 0.12, ...rest }), rest)
}

export function join(parts, { scale = 1, turnY = 0 } = {}) {
  const merged = mergeGeometries(parts)
  for (const part of parts) part.dispose()
  if (turnY) merged.rotateY(turnY)
  return scale === 1 ? merged : merged.scale(scale, scale, scale)
}

/** 지문 소용돌이, 손톱자국, 고운 알갱이가 섞인 높이 지도. 이어 붙여도 티가 안 난다. rgb = 기울기와 높이. */
export function fingerprintTexture(size = 256) {
  const height = new Float32Array(size * size), random = seeded(4021)
  const prints = Array.from({ length: 15 }, () => ({ x: random() * size, y: random() * size, r: size * (0.1 + random() * 0.06), turn: random() * 6.28, wave: random() * 6, kind: random() }))
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = (x / size) * 6.2832, py = (y / size) * 6.2832
    let h = (noise3(Math.cos(px) * 1.6 + 5, Math.sin(px) * 1.6 + Math.cos(py) * 1.6, Math.sin(py) * 1.6) * 0.9)
    h += (hash3(x, y, 1) - 0.5) * 0.22
    for (const print of prints) {
      let dx = x - print.x, dy = y - print.y
      dx -= Math.round(dx / size) * size; dy -= Math.round(dy / size) * size
      const c = Math.cos(print.turn), s = Math.sin(print.turn), a = dx * c + dy * s, b = (-dx * s + dy * c) * 1.35, d = Math.hypot(a, b) / print.r
      if (d >= 1) continue
      const fade = ease(Math.min(1, (1 - d) * 2.4)), warp = Math.sin(a * 0.05 + print.wave) * 3 + Math.sin(b * 0.09) * 2
      const ridge = print.kind < 0.75 ? Math.sin((Math.hypot(a, b * 0.8 + 6) + warp) * 1.28) : Math.sin((b + warp) * 1.1)
      h += (ridge * 0.42 - 0.5) * fade
    }
    height[y * size + x] = h
  }
  const data = new Uint8Array(size * size * 4), get = (x, y) => height[((y + size) % size) * size + ((x + size) % size)]
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4
    data[i] = 128 + Math.max(-127, Math.min(127, (get(x + 1, y) - get(x - 1, y)) * 80))
    data[i + 1] = 128 + Math.max(-127, Math.min(127, (get(x, y + 1) - get(x, y - 1)) * 80))
    data[i + 2] = Math.max(0, Math.min(255, 150 + get(x, y) * 60)); data[i + 3] = 255
  }
  const texture = new DataTexture(data, size, size, RGBAFormat)
  Object.assign(texture, { wrapS: RepeatWrapping, wrapT: RepeatWrapping, magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true })
  return texture
}

/**
 * 세 방향에서 지문을 찍는 점토 재질. boil이 바뀔 때마다 지문 자리와 표면이 조금씩 달라져
 * 한 장 한 장 손으로 고쳐 찍은 것처럼 보인다.
 */
export function clayMaterial(prints, { scale = 1.1, depth = 0.9, boils = true, ...options } = {}) {
  const uniforms = { uPrints: { value: prints }, uBoil: { value: 0 }, uScale: { value: scale }, uDepth: { value: depth } }
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.74, metalness: 0, ...options })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aSoft; varying vec3 vClay; varying vec3 vClayN; varying float vSoft; uniform float uBoil;
        float wob(vec3 p) { return sin(p.x * 5.1 + uBoil * 2.3) * sin(p.y * 4.3 + uBoil * 4.1) * sin(p.z * 4.7 + uBoil * 1.7); }`)
      .replace('#include <color_vertex>', `#include <color_vertex>
        #ifdef USE_INSTANCING_COLOR
          // 파랗게 물들인 인스턴스는 차가운 점토를 덧바른 것처럼 섞는다(곱하면 노란 몸이 탁해진다).
          float chill = clamp(instanceColor.b - instanceColor.r, 0.0, 1.0);
          vColor.rgb = mix(vColor.rgb, vec3(0.36, 0.68, 0.9), chill);
        #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSoft = aSoft; vClay = position; vClayN = normal;
        #ifdef USE_INSTANCING
          vClay += vec3(instanceMatrix[3][0] * 0.37, 0.0, instanceMatrix[3][2] * 0.61) * float(${boils ? 0 : 1});
        #endif
        ${boils ? 'transformed += normal * wob(position) * 0.016 * step(0.5, uBoil);' : ''}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vClay; varying vec3 vClayN; varying float vSoft; uniform sampler2D uPrints; uniform float uBoil, uScale, uDepth; uniform mat3 normalMatrix;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.3, vSoft);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 q = vClay * uScale + floor(uBoil) * vec3(0.017, 0.011, 0.014), w = abs(normalize(vClayN)); w = pow(w, vec3(4.0)); w /= w.x + w.y + w.z;
          vec4 px = texture2D(uPrints, q.zy), py = texture2D(uPrints, q.xz), pz = texture2D(uPrints, q.xy);
          vec3 grad = vec3(0.0, px.g - 0.502, px.r - 0.502) * w.x + vec3(py.r - 0.502, 0.0, py.g - 0.502) * w.y + vec3(pz.r - 0.502, pz.g - 0.502, 0.0) * w.z;
          float relief = dot(vec3(px.b, py.b, pz.b), w);
          float amount = uDepth * mix(1.0, 0.45, vSoft);
          normal = normalize(normal - normalMatrix * grad * amount * 1.7);
          diffuseColor.rgb *= mix(1.0, 0.72 + relief * 0.5, amount * 0.6);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          // 말랑이 점토: 가장자리와 얇은 곳으로 빛이 새어 나온다.
          float edge = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
          totalEmissiveRadiance += diffuseColor.rgb * vSoft * (0.1 + 0.5 * edge * edge);
        }`)
  }
  material.customProgramCacheKey = () => `clay-${boils}`
  return Object.assign(material, { clay: uniforms })
}
