/** 공장 모델의 기본 부품: 모서리를 깎은 강판, 볼트 기둥, 휜 케이블. 한 재질로 합쳐 그리기 횟수를 줄인다. */
import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Euler, LatheGeometry, Matrix4, PlaneGeometry, Quaternion, TubeGeometry, Vector2, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { CELLS } from './factoryTextures.js'

const matrix = new Matrix4(), turn = new Quaternion(), euler = new Euler(), tint = new Color(), PAD = 0.012

/** 모서리를 깎은 상자(삼각형 44개). 면마다 그림책 한 칸이 통째로 붙는다. */
export function plate(w, h, d, c = Math.min(w, h, d) * 0.16) {
  const position = [], normal = [], uv = []
  const X = w / 2, Y = h / 2, Z = d / 2
  const face = (points, n) => {
    const a = new Vector3(...points[0]), b = new Vector3(...points[1]), e = new Vector3(...points[2])
    const cross = b.clone().sub(a).cross(e.clone().sub(a)), order = cross.dot(new Vector3(...n)) >= 0 ? points : [...points].reverse()
    const length = Math.hypot(...n)
    for (let i = 1; i < order.length - 1; i++) for (const p of [order[0], order[i], order[i + 1]]) {
      position.push(...p); normal.push(n[0] / length, n[1] / length, n[2] / length)
      const [ax, ay, az] = n.map(Math.abs)
      uv.push(...(az >= ax && az >= ay ? [p[0] / w + 0.5, p[1] / h + 0.5] : ax >= ay ? [p[2] / d + 0.5, p[1] / h + 0.5] : [p[0] / w + 0.5, p[2] / d + 0.5]))
    }
  }
  const x = X - c, y = Y - c, z = Z - c
  for (const s of [-1, 1]) {
    face([[-x, -y, s * Z], [x, -y, s * Z], [x, y, s * Z], [-x, y, s * Z]], [0, 0, s])
    face([[s * X, -y, -z], [s * X, y, -z], [s * X, y, z], [s * X, -y, z]], [s, 0, 0])
    face([[-x, s * Y, -z], [x, s * Y, -z], [x, s * Y, z], [-x, s * Y, z]], [0, s, 0])
    for (const t of [-1, 1]) {
      face([[s * X, -y, t * z], [s * X, y, t * z], [s * x, y, t * Z], [s * x, -y, t * Z]], [s, 0, t])
      face([[-x, s * Y, t * z], [x, s * Y, t * z], [x, s * y, t * Z], [-x, s * y, t * Z]], [0, s, t])
      face([[s * X, t * y, -z], [s * X, t * y, z], [s * x, t * Y, z], [s * x, t * Y, -z]], [s, t, 0])
      for (const u of [-1, 1]) face([[s * X, t * y, u * z], [s * x, t * Y, u * z], [s * x, t * y, u * Z]], [s, t, u])
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  return geometry
}
export const box = (w, h, d) => new BoxGeometry(w, h, d)
export const rod = (r, length, sides = 10, r2 = r) => new CylinderGeometry(r2, r, length, sides)
export const quad = (w, h) => new PlaneGeometry(w, h)
/** 위로 올라가는 순서일 때 겉면이 바깥을 본다. 거꾸로 적은 윤곽은 뒤집어 준다. */
export const lathe = (points, sides = 14, sweep = Math.PI * 2) => {
  const up = points[points.length - 1][1] >= points[0][1] ? points : [...points].reverse()
  return new LatheGeometry(up.map(([x, y]) => new Vector2(x, y)), sides, 0, sweep)
}
export const hose = (points, r, segments = 12, sides = 6) => new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), segments, r, sides)
/** 납작한 원판: 렌즈나 뚜껑. 그림이 앞면(+z)에 둥글게 붙는다. */
export function disc(r, depth, sides = 18) {
  const geometry = new CylinderGeometry(r, r, depth, sides)
  geometry.rotateX(Math.PI / 2)
  const { position, uv, normal } = geometry.attributes
  for (let i = 0; i < position.count; i++) if (Math.abs(normal.getZ(i)) > 0.5) uv.setXY(i, position.getX(i) / r / 2 + 0.5, position.getY(i) / r / 2 + 0.5)
  return geometry
}

/** 도형 하나에 표면 칸, 색, 자리를 입힌다. at: [x,y,z], spin: [x,y,z] */
export function part(geometry, cell, color = '#ffffff', at = [0, 0, 0], spin = [0, 0, 0], size = 1) {
  const out = geometry.index ? geometry.toNonIndexed() : geometry
  if (out !== geometry) geometry.dispose()
  const { uv, position } = out.attributes, column = CELLS[cell] % 4, row = Math.floor(CELLS[cell] / 4)
  for (let i = 0; i < uv.count; i++) {
    const u = Math.min(1, Math.max(0, uv.getX(i))) * (1 - PAD * 2) + PAD, v = Math.min(1, Math.max(0, uv.getY(i))) * (1 - PAD * 2) + PAD
    uv.setXY(i, (column + u) / 4, 1 - (row + 1 - v) / 4)
  }
  tint.set(color)
  const colors = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i++) tint.toArray(colors, i * 3)
  out.setAttribute('color', new BufferAttribute(colors, 3))
  turn.setFromEuler(euler.set(...spin))
  out.applyMatrix4(matrix.compose(new Vector3(...at), turn, Array.isArray(size) ? new Vector3(...size) : new Vector3(size, size, size)))
  return out
}

export function weld(parts) {
  const merged = mergeGeometries(parts)
  parts.forEach((one) => one.dispose())
  return merged
}
/** 좌우 대칭 부품 */
export const both = (make) => [-1, 1].map(make)
export const triangles = (geometry) => geometry.attributes.position.count / 3
