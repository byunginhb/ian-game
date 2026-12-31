/** 벨트 위의 기계들: 조립기·복제 프레스·파쇄기·절단기·검사대·포장기·쾅 프레스, 그리고 모으는 너트. */
import { both, box, disc, hose, lathe, part, plate, quad, rod, weld } from './factoryParts.js'

const IRON = '#5f6467', PALE = '#d8d9d5', DARK = '#2c2d30', STEEL = '#c4c7c7'
export const LANE = { gate: 4.72, quiz: 3.12 }

/** 문 앞뒤를 잇는 틀. x마다 기둥 하나 */
export function frameGeometry(xs, height = 5.9) {
  return weld([
    ...xs.flatMap((x) => {
      const edge = Math.abs(x) > 5, w = edge ? 0.62 : 0.34
      return [
        part(plate(w, height, edge ? 1.2 : 0.7, 0.07), 'panel', IRON, [x, height / 2, 0]),
        part(plate(w + 0.1, 0.9, edge ? 1.3 : 0.8, 0.06), 'stripe', '#ffffff', [x, 0.45, 0]),
      ]
    }),
    part(plate(11.4, 0.42, 0.7, 0.07), 'rivet', IRON, [0, height + 0.05, -0.1]),
    ...both((s) => part(hose([[s * 5.3, 0.6, 0.7], [s * 5.8, 1.6, 1], [s * 5.5, 3.4, 0.9], [s * 4.8, height, 0.5]], 0.07, 10, 6), 'cable', DARK)),
    ...both((s) => part(rod(0.3, 0.5, 10), 'steel', STEEL, [s * 5.3, height + 0.45, 0])),
  ])
}

/** 한 차선을 덮는 기계 머리. 앞면(+z)에 숫자판이 붙을 자리를 비워 둔다. */
function housing(w, color, extra) {
  return weld([
    part(plate(w, 2.5, 1.5, 0.16), 'panel', color, [0, 4.75, -0.15]),
    part(plate(w * 0.98, 0.16, 1.56, 0.04), 'stripe', '#ffffff', [0, 3.5, -0.13]),
    ...both((s) => part(plate(0.14, 2.1, 0.1, 0.03), 'steel', STEEL, [s * (w / 2 - 0.16), 4.75, 0.62])),
    ...extra,
  ])
}
export const machineGeometry = {
  // 부품 호퍼가 얹힌 조립기
  add: () => housing(4.5, '#e2a413', [
    part(lathe([[0.35, 0], [0.4, 0.2], [1.05, 0.9], [1.08, 1], [0.98, 1], [0.34, 0.25]], 14), 'paint', '#d8d4c6', [-1.05, 5.95, -0.2]),
    ...[[-1.4, 0], [-0.8, 0.2], [-1.1, -0.4]].map(([x, z]) => part(lathe([[0.001, 0.34], [0.2, 0.28], [0.32, 0.08], [0.3, 0]], 10), 'robot', '#8fa7b5', [x, 6.8, z - 0.2], [x, 0, z])),
    part(plate(1.5, 0.7, 1.1, 0.1), 'grill', '#ffffff', [1.1, 6.3, -0.2]),
    part(rod(0.16, 1.1, 10), 'steel', STEEL, [1.1, 7, -0.2]),
  ]),
  // 같은 것을 두 번 찍는 복제 프레스
  mul: () => housing(4.5, '#2f7f86', [
    ...both((s) => part(disc(0.86, 0.28, 22), 'rivet', '#dfe1de', [s * 1.35, 6.55, 0.1])),
    ...both((s) => part(rod(0.2, 0.5, 12), 'steel', STEEL, [s * 1.35, 6.55, 0.24], [Math.PI / 2, 0, 0])),
    part(plate(3.4, 0.24, 0.24, 0.05), 'steel', '#8f9293', [0, 7, 0.36], [0, 0, 0.12]),
    part(plate(4, 0.5, 1.1, 0.08), 'paint', '#1f5b61', [0, 6.15, -0.3]),
  ]),
  // 이빨 롤러가 도는 파쇄기
  sub: () => housing(4.5, '#8c2f22', [
    part(plate(4.2, 0.5, 1.3, 0.1), 'rust', '#ffffff', [0, 6.2, -0.15]),
    ...Array.from({ length: 7 }, (_, i) => part(lathe([[0.001, 0], [0.24, 0.55], [0.24, 0.6]], 6), 'steel', '#a9acad', [-1.95 + i * 0.65, 2.9, 0.35])),
    ...both((s) => part(rod(0.18, 1.5, 9), 'rubber', DARK, [s * 1.4, 7, -0.3])),
  ]),
  // 원형 톱 절단기
  div: () => housing(4.5, '#6e2a3a', [
    part(plate(0.9, 1.4, 1.2, 0.1), 'panel', '#44474a', [0, 6.4, -0.1]),
    part(rod(0.34, 1.3, 12), 'steel', STEEL, [0, 7, 0], [Math.PI / 2, 0, 0]),
    ...both((s) => part(plate(1.1, 0.4, 1, 0.08), 'grill', '#ffffff', [s * 1.4, 6.2, -0.2])),
  ]),
  // 카메라 눈이 달린 검사대
  quiz: () => housing(2.96, '#c9cbc4', [
    part(plate(1.1, 0.5, 0.8, 0.1), 'paint', '#3d5a66', [0, 6.22, -0.1]),
    part(disc(0.36, 0.3, 16), 'lens', '#ffffff', [0, 6.24, 0.4]),
    ...both((s) => part(plate(0.12, 3.1, 0.3, 0.03), 'glow', '#4fdc72', [s * 1.42, 1.9, 0.1])),
  ]),
}
/** 위아래로 찍는 추, 도는 롤러, 도는 톱날 */
export const toolGeometry = {
  ram: () => weld([
    ...both((s) => part(rod(0.13, 1.3, 9), 'steel', '#e4e6e6', [s * 0.8, 0.65, 0])),
    part(plate(2.5, 0.34, 0.9, 0.07), 'steel', '#8f9293', [0, 0, 0]),
    ...both((s) => part(plate(0.3, 0.4, 0.5, 0.05), 'rubber', DARK, [s * 0.85, -0.3, 0])),
  ]),
  roller: () => weld([
    part(rod(0.3, 4.1, 12), 'steel', '#8f9293', [0, 0, 0], [0, 0, Math.PI / 2]),
    ...Array.from({ length: 24 }, (_, i) => { const a = (i % 6) * 1.047 + Math.floor(i / 6) * 0.5; return part(lathe([[0.001, 0.26], [0.14, 0]], 5), 'steel', '#c9cbcb', [-1.7 + (i % 12) * 0.31, Math.cos(a) * 0.28, Math.sin(a) * 0.28], [a, 0, 0]) }),
  ]),
  saw: () => {
    const teeth = Array.from({ length: 22 }, (_, i) => { const a = i * 0.2856; return part(plate(0.26, 0.2, 0.05, 0.01), 'steel', '#eef0f0', [Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0], [0, 0, a + 0.5]) })
    return weld([part(disc(1.16, 0.06, 26), 'steel', '#d4d6d6'), part(disc(0.36, 0.2, 14), 'rivet', '#8c2f22'), ...teeth])
  },
}

/** 좌우로 움직이며 쾅쾅 내리찍는 프레스 */
export const pressGeometry = () => weld([
  part(plate(3.4, 1.15, 2, 0.12), 'stripe', '#ffffff', [0, 0.6, 0]),
  part(plate(3.5, 0.3, 2.1, 0.06), 'steel', '#7d8182', [0, 0.14, 0]),
  part(plate(2.4, 0.5, 1.5, 0.1), 'rivet', IRON, [0, 1.35, 0]),
  ...both((s) => part(rod(0.24, 4.4, 12), 'steel', '#e4e6e6', [s * 0.75, 3.7, 0])),
])
export const pressRailGeometry = () => weld([
  ...both((s) => part(plate(0.62, 6.4, 1.4, 0.08), 'panel', '#8c2f22', [s * 5.75, 3.2, 0])),
  ...both((s) => part(plate(0.74, 0.9, 1.5, 0.06), 'stripe', '#ffffff', [s * 5.75, 0.45, 0])),
  part(plate(12.2, 0.8, 1.3, 0.1), 'rivet', '#8c2f22', [0, 6.5, 0]),
  ...both((s) => part(plate(1, 0.4, 0.5, 0.06), 'glow', '#ff3a1c', [s * 5.75, 7.1, 0])),
])

/** 상자가 쌓인 포장 터널 */
export const packerGeometry = () => weld([
  ...both((s) => part(plate(0.9, 4.2, 3.4, 0.1), 'panel', '#3f6d4c', [s * 5.6, 2.1, 0])),
  ...both((s) => part(plate(1, 0.8, 3.5, 0.06), 'stripe', '#ffffff', [s * 5.6, 0.4, 0])),
  part(plate(12.1, 1.9, 3.2, 0.14), 'panel', '#3f6d4c', [0, 4.6, 0]),
  part(plate(10.2, 0.14, 3.3, 0.04), 'steel', STEEL, [0, 3.6, 0]),
  ...[[-4.2, 0.9, 0.2], [-2.9, 0.9, -0.1], [-3.5, 1.9, 0.1], [3.6, 0.9, 0], [4.7, 0.7, 0.3], [4.1, 1.8, 0]].map(([x, y, a]) => part(box(1.15, 0.95, 1.15), 'crate', '#ffffff', [x, 5.1 + y, -0.2], [0, a, 0])),
  ...Array.from({ length: 13 }, (_, i) => part(box(0.62, 1.5, 0.05), 'rubber', '#3b3d41', [-4.6 + i * 0.767, 3, 1.5], [0.12 * ((i % 3) - 1), 0, 0])),
])

/** 황동 육각 너트 */
export const nutGeometry = () => weld([
  part(rod(0.42, 0.22, 6), 'paint', '#ffc83c', [0, 0, 0], [Math.PI / 2, 0, 0]),
  part(disc(0.21, 0.24, 12), 'rubber', '#4a3208'),
])

/** 벨트 옆 롤러 틀 한 토막(4m) */
export const railGeometry = () => weld([
  ...both((s) => part(plate(0.5, 0.5, 4, 0.08), 'panel', '#d59c12', [s * 5.4, -0.05, 0])),
  ...both((s) => part(plate(0.3, 0.12, 4, 0.03), 'steel', STEEL, [s * 5.4, 0.27, 0])),
  ...[-1.2, 1.2].flatMap((z) => both((s) => part(plate(0.36, 2.2, 0.4, 0.05), 'rivet', IRON, [s * 5.1, -1.3, z]))),
  ...[-1.6, 0, 1.6].map((z) => part(rod(0.24, 10.4, 8), 'steel', '#7d8182', [0, -0.5, z], [0, 0, Math.PI / 2])),
])

export const boardQuad = (w, h, uvRect) => {
  const geometry = quad(w, h), { uv } = geometry.attributes, [u, v, du, dv] = uvRect
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u + uv.getX(i) * du, v + uv.getY(i) * dv)
  return geometry
}
