/** 블록 모형 만들기: 재질 입힌 상자, 깎은 보석, 받침대, 스튜디오 조명. */
import {
  AdditiveBlending, BackSide, BoxGeometry, BufferGeometry, CanvasTexture, Color, DataTexture, ExtrudeGeometry, Float32BufferAttribute, Group, LinearFilter, LinearMipmapLinearFilter,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Path, PlaneGeometry, PMREMGenerator, RepeatWrapping, Scene, Shape, SRGBColorSpace, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { canvasOf, seeded } from './arcadeStage.js'
import { bakeFace, bakeInlay } from './blocks2048Textures.js'

export const BLOCK = 0.9, TALL = 0.52
const GEMS = {
  ruby: { color: '#e01236', deep: '#5c0010', shadow: '#c0183a', ior: 1.77, shine: 1 },
  sapphire: { color: '#1f5cf0', deep: '#04125c', shadow: '#2350c8', ior: 1.77, shine: 1.15 },
  diamond: { color: '#f3f9ff', deep: '#33424f', shadow: '#7d95a8', ior: 2.33, shine: 0.85 },
}

function texture(data, size, colorSpace) {
  const map = new DataTexture(data, size, size)
  if (colorSpace) map.colorSpace = colorSpace
  map.wrapS = map.wrapT = RepeatWrapping
  map.minFilter = LinearMipmapLinearFilter; map.magFilter = LinearFilter
  map.generateMipmaps = true; map.anisotropy = 8; map.needsUpdate = true
  return map
}

/** 면마다 실제 크기에 맞는 좌표를 준다. 그래야 옆면의 결이 눌리지 않는다. */
export function blockGeometry() {
  const geometry = new RoundedBoxGeometry(BLOCK, TALL, BLOCK, 4, 0.075), { position, uv } = geometry.attributes
  geometry.groups.forEach(({ start, count }, side) => {
    for (let i = start; i < start + count; i++) {
      const x = position.getX(i) / BLOCK, y = position.getY(i) / BLOCK, z = position.getZ(i) / BLOCK
      if (side < 2) uv.setXY(i, (side ? z : -z) + 0.5, y + 0.5)
      else if (side < 4) uv.setXY(i, x + 0.5, (side === 2 ? -z : z) + 0.5)
      else uv.setXY(i, (side === 4 ? x : -x) + 0.5, y + 0.5)
    }
  })
  return geometry.translate(0, TALL / 2, 0)
}

const ring = (y, half, cut) => [[-half + cut, -half], [half - cut, -half], [half, -half + cut], [half, half - cut], [half - cut, half], [-half + cut, half], [-half, half - cut], [-half, -half + cut]].map(([x, z]) => [x, y, z])
const midway = (a, b) => a.map((point, i) => point.map((v, k) => (v + a[(i + 1) % 8][k]) / 2 * 0.5 + b[i][k] * 0.25 + b[(i + 1) % 8][k] * 0.25))

/** steep: 면의 기울기를 부풀린다. 빛이 돌 속에서 여러 번 꺾이는 효과를 면마다 다른 방향으로 흉내 낸다. */
function facets(triangles, steep = 1) {
  const geometry = new BufferGeometry(), random = seeded(29)
  geometry.setAttribute('position', new Float32BufferAttribute(triangles.flat(2), 3))
  geometry.computeVertexNormals()
  if (steep > 1) {
    const { normal, position } = geometry.attributes, at = new Vector3()
    for (let i = 0; i < normal.count; i += 3) {
      if (normal.getY(i) < 0.2 || position.getY(i) > 0.31) continue // 바깥 벽은 그대로 둔다.
      at.set(normal.getX(i) * steep + (random() - 0.5) * 1.1, normal.getY(i), normal.getZ(i) * steep + (random() - 0.5) * 1.1).normalize()
      for (let k = 0; k < 3; k++) normal.setXYZ(i + k, at.x, at.y, at.z)
    }
  }
  return geometry
}
const band = (low, high) => low.flatMap((a, i) => { const j = (i + 1) % 8; return [[a, high[i], low[j]], [low[j], high[i], high[j]]] })
/** 두 고리 사이를 별 모양 삼각면으로 쪼갠다. 면이 많을수록 반짝임이 살아난다. */
function starBand(outer, inner) {
  const mid = midway(outer, inner)
  return outer.flatMap((a, i) => { const j = (i + 1) % 8, m = mid[i]; return [[a, m, outer[j]], [a, inner[i], m], [m, inner[i], inner[j]], [outer[j], m, inner[j]]] })
}

export function gemGeometry() {
  const base = ring(0, 0.38, 0.1), girdle = ring(0.27, 0.455, 0.13), shoulder = ring(0.42, 0.425, 0.12), table = ring(TALL, 0.36, 0.1)
  const bowl = [ring(0.3, 0.45, 0.13), ring(0.24, 0.37, 0.12), ring(0.17, 0.28, 0.1), ring(0.1, 0.19, 0.07), ring(0.05, 0.1, 0.035)]
  const tip = [0, 0.03, 0]
  const core = facets([...band(base, girdle), ...bowl.slice(1).flatMap((inner, i) => starBand(bowl[i], inner)), ...bowl[4].map((a, i) => [a, tip, bowl[4][(i + 1) % 8]])], 1.5)
  const top = table.map((a, i) => [a, [0, TALL, 0], table[(i + 1) % 8]])
  return { core, shell: facets([...band(base, girdle), ...band(girdle, shoulder), ...band(shoulder, table), ...top]) }
}

const FANCY = new Set(['clearcoat', 'clearcoatRoughness', 'iridescence', 'iridescenceIOR', 'iridescenceThicknessRange', 'ior'])
const glossy = (options, plain) => plain ? new MeshStandardMaterial(Object.fromEntries(Object.entries(options).filter(([name]) => !FANCY.has(name)))) : new MeshPhysicalMaterial(options)

/** plain: GPU가 없는 기기에서는 덧칠 광택을 빼고 가벼운 재질로 그린다. */
export function createKit(pickSize, sparkle, plain) {
  const block = blockGeometry(), gem = gemGeometry(), chip = new BoxGeometry(0.1, 0.07, 0.085), decal = new PlaneGeometry(0.72, 0.72).rotateX(-Math.PI / 2).translate(0, TALL + 0.002, 0)
  const cache = new Map()

  function surface(baked, extra = {}) {
    const { size, color, orm, normal } = baked, ormMap = texture(orm, size)
    return glossy({ map: texture(color, size, SRGBColorSpace), normalMap: texture(normal, size), roughnessMap: ormMap, metalnessMap: ormMap, roughness: 1, metalness: 1, ...extra }, plain)
  }

  function boxed(item, size, variant) {
    const polish = { marble: { clearcoat: 0.5, clearcoatRoughness: 0.08 }, granite: { clearcoat: 0.35, clearcoatRoughness: 0.15 }, walnut: { clearcoat: 0.22, clearcoatRoughness: 0.35 }, jade: { clearcoat: 0.8, clearcoatRoughness: 0.06, emissive: '#1d5a3c', emissiveIntensity: 0.18 }, opal: { clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [240, 520] } }[item.key]
    const small = Math.max(64, size / 2), top = surface(bakeFace(item.key, item.value, 'top', size, variant), polish), side = surface(bakeFace(item.key, item.value, 'side', small, variant), polish)
    const end = item.key === 'pine' || item.key === 'walnut' ? surface(bakeFace(item.key, item.value, 'end', small, variant), polish) : side
    return { chip: side, shadow: '#1c1a18', build() { const mesh = new Mesh(block, [end, end, top, side, side, side]); mesh.castShadow = mesh.receiveShadow = true; return [mesh] }, materials: [top, side, end] }
  }

  function cut(item, size) {
    const look = GEMS[item.key], ink = surface(bakeInlay(item.key, item.value, size), { transparent: true, depthWrite: false })
    const core = new MeshStandardMaterial({ color: look.color, metalness: 1, roughness: 0.05, emissive: look.deep, emissiveIntensity: 0.8, envMap: sparkle, envMapIntensity: look.shine })
    // 겉면은 색 없이 비치는 빛만 더한다. 투과 계산 없이도 유리질로 보인다.
    const shell = glossy({ color: '#000000', roughness: 0.03, ior: look.ior, flatShading: true, transparent: true, blending: AdditiveBlending, depthWrite: false }, plain)
    return {
      chip: core, shadow: look.shadow, materials: [core, shell, ink],
      build() {
        const body = new Mesh(gem.core, core), glass = new Mesh(gem.shell, shell), number = new Mesh(decal, ink)
        body.castShadow = true; glass.renderOrder = 2; number.renderOrder = 3
        return [body, glass, number]
      },
    }
  }

  return {
    chip,
    has: (item, variant = 0) => cache.has(`${item.key}:${item.value}:${variant}:${pickSize()}`),
    look(item, variant = 0, size = pickSize()) {
      const key = `${item.key}:${item.value}:${variant}:${size}`
      if (!cache.has(key)) cache.set(key, GEMS[item.key] ? cut(item, size) : boxed(item, size, variant))
      return cache.get(key)
    },
    forget() {
      for (const { materials } of cache.values()) for (const material of materials) { for (const map of [material.map, material.normalMap, material.roughnessMap]) map?.dispose(); material.dispose() }
      cache.clear()
    },
    dispose() { this.forget(); for (const geometry of [block, gem.core, gem.shell, chip, decal]) geometry.dispose() },
  }
}

const roundedSquare = (Kind, half, r) => {
  const path = new Kind()
  path.moveTo(-half + r, -half); path.lineTo(half - r, -half); path.absarc(half - r, -half + r, r, -Math.PI / 2, 0)
  path.lineTo(half, half - r); path.absarc(half - r, half - r, r, 0, Math.PI / 2)
  path.lineTo(-half + r, half); path.absarc(-half + r, half - r, r, Math.PI / 2, Math.PI)
  path.lineTo(-half, -half + r); path.absarc(-half + r, -half + r, r, Math.PI, Math.PI * 1.5)
  return path
}
export const TRAY_HALF = 2.26

/** 부드러운 사각 그림자. 블록 밑과 받침대 밑에 깔아 바닥에 붙어 보이게 한다. */
export function softSquare(inner, spread) {
  const size = 128, canvas = canvasOf(size, size), ctx = canvas.getContext('2d'), image = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = Math.max(0, Math.abs(x / size - 0.5) * 2 - inner), py = Math.max(0, Math.abs(y / size - 0.5) * 2 - inner), k = Math.max(0, 1 - Math.hypot(px, py) / spread)
    image.data[(y * size + x) * 4 + 3] = 255 * k * k * (3 - 2 * k)
    image.data.fill(255, (y * size + x) * 4, (y * size + x) * 4 + 3)
  }
  ctx.putImageData(image, 0, 0)
  return new CanvasTexture(canvas)
}

function trayFloor() {
  const size = 512, canvas = canvasOf(size, size), ctx = canvas.getContext('2d'), random = seeded(11), unit = size / 4.24
  ctx.fillStyle = '#b9b7b3'; ctx.fillRect(0, 0, size, size)
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const x = (c - 2 + 2.12 + 0.03) * unit, y = (r - 2 + 2.12 + 0.03) * unit, w = 0.94 * unit
    ctx.fillStyle = '#d6d4d0'; ctx.beginPath(); ctx.roundRect(x, y + 1.6, w, w, 10); ctx.fill()
    ctx.fillStyle = '#a5a39f'; ctx.beginPath(); ctx.roundRect(x, y, w, w, 10); ctx.fill()
  }
  const image = ctx.getImageData(0, 0, size, size)
  for (let i = 0; i < image.data.length; i += 4) { const n = (random() - 0.5) * 9; for (let k = 0; k < 3; k++) image.data[i + k] += n }
  ctx.putImageData(image, 0, 0)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace; map.anisotropy = 8
  return map
}

export function createTray() {
  const group = new Group(), rim = roundedSquare(Shape, TRAY_HALF, 0.2)
  rim.holes.push(roundedSquare(Path, 2.05, 0.12))
  const stone = new MeshStandardMaterial({ color: '#dcdad6', roughness: 0.62 }), floor = new MeshStandardMaterial({ map: trayFloor(), roughness: 0.7 })
  const wall = new Mesh(new ExtrudeGeometry(rim, { depth: 0.2, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0, -0.1, 0), stone)
  const plate = new Mesh(new PlaneGeometry(4.24, 4.24).rotateX(-Math.PI / 2), floor)
  wall.castShadow = wall.receiveShadow = plate.receiveShadow = true
  group.add(wall, plate)
  return group
}

function bakeRoom(renderer, wall, panels, blur) {
  const room = new Scene(), made = []
  const add = (mesh) => { room.add(mesh); made.push(mesh); return mesh }
  add(new Mesh(new BoxGeometry(24, 14, 24), new MeshBasicMaterial({ color: new Color(wall), side: BackSide })))
  for (const [color, power, [w, h], at] of panels) {
    const mesh = add(new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) })))
    mesh.position.set(...at); mesh.lookAt(0, 0, 0)
  }
  const pmrem = new PMREMGenerator(renderer), target = pmrem.fromScene(room, blur)
  pmrem.dispose(); made.forEach((mesh) => { mesh.geometry.dispose(); mesh.material.dispose() })
  return target
}

/** 흰 방, 큰 소프트박스 셋, 검은 판 하나. 금속과 돌은 이 방을 비추며 살아난다. */
export const studioLight = (renderer) => bakeRoom(renderer, '#9e9e9f', [
  ['#ffffff', 5.2, [8, 5], [-3, 6.6, -5]], ['#fff4e4', 4.2, [3, 8], [-10, 3, 1]], ['#e6f0ff', 2.8, [2, 9], [10, 3, -4]],
  ['#ffffff', 2.4, [5, 1.4], [5, 6.4, 4]], ['#050505', 1, [7, 4], [4, 4.5, -10]], ['#050505', 1, [5, 3], [-5, 5, 9]],
], 0.012)

/** 보석 속에서만 보이는 방: 어두운 벽에 밝은 창이 흩어져 있어 면마다 밝기가 크게 갈린다. */
export function gemLight(renderer) {
  const random = seeded(5), panels = Array.from({ length: 40 }, (_, i) => {
    const angle = i * 2.4, up = -0.75 + (i / 40) * 1.72, flat = Math.sqrt(1 - up * up), size = 1.1 + random() * 2.2
    return [i % 5 === 0 ? '#ffe9d2' : i % 7 === 0 ? '#d6e6ff' : '#ffffff', 1.4 + random() * 5, [size, size * (0.6 + random())], [Math.cos(angle) * flat * 6.7, up * 6.7, Math.sin(angle) * flat * 6.7]]
  })
  return bakeRoom(renderer, '#4a4a4e', panels, 0)
}
