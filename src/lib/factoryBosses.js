/** 고장 난 거대 기계 넷. 로봇이 한 대씩 뛰어들어 고치면 경고등이 초록으로 바뀐다. 앞면은 +z(플레이어 쪽). */
import { both, box, disc, hose, lathe, part, plate, quad, rod, weld } from './factoryParts.js'

const IRON = '#565a5d', DARK = '#2c2d30', STEEL = '#c4c7c7'
const eye = (r, at, spin = [0, 0, 0]) => [part(rod(r * 1.18, 0.5, 18), 'rubber', DARK, [at[0], at[1], at[2] - 0.12], [Math.PI / 2, 0, 0]), part(disc(r, 0.3, 24), 'lens', '#ffffff', at, spin)]
const ringLamps = (count, r, y, z, squash = 0.5, from = 0.15, to = Math.PI - 0.15) => Array.from({ length: count }, (_, i) => { const a = from + (to - from) * i / (count - 1); return [Math.cos(a) * r, y, z + Math.sin(a) * r * squash] })

function moltenGiant() {
  const pot = [[2.2, 0], [2.9, 0.3], [3.5, 2.2], [3.8, 4.4], [4.05, 4.6], [4.05, 5], [3.6, 5], [3.5, 4.5]]
  const arm = weld([
    part(rod(0.95, 1.5, 16), 'steel', '#8f9293', [0, 0, 0], [0, 0, Math.PI / 2]),
    part(plate(1.2, 3.2, 1.3, 0.16), 'rivet', '#6d4a36', [0, -1.7, 0]),
    part(rod(0.7, 1.4, 14), 'rubber', DARK, [0, -3.3, 0.1], [0, 0, Math.PI / 2]),
    part(plate(1.5, 2, 1.6, 0.2), 'panel', '#a34a22', [0, -4.4, 0.5], [-0.35, 0, 0]),
    ...both((s) => part(plate(0.4, 1.4, 0.7, 0.08), 'steel', '#8c8f90', [s * 0.55, -5.8, 1.1], [-0.35, 0, -s * 0.2])),
  ])
  return {
    height: 10.4, lamps: ringLamps(14, 4.15, 6.6, 0, 1),
    body: weld([
      ...both((s) => part(plate(2.4, 2.8, 3, 0.25), 'rivet', IRON, [s * 1.9, 1.2, 0])),
      ...both((s) => part(plate(2.8, 0.7, 3.8, 0.16), 'stripe', '#ffffff', [s * 1.9, 0.1, 0.3])),
      part(lathe(pot, 26), 'rust', '#8b7468', [0, 2.4, 0]),
      part(lathe([[3.62, 0], [3.9, 0.1], [3.9, 0.6], [3.66, 0.7]], 26), 'rivet', '#a34a22', [0, 5.4, 0]),
      part(disc(3.6, 0.1, 26), 'glow', '#ff8a24', [0, 7.15, 0], [-Math.PI / 2, 0, 0]),
      part(plate(4, 1.9, 0.6, 0.18), 'rivet', IRON, [0, 3.75, 3.1], [0.16, 0, 0]),
      part(quad(3.2, 1.2), 'glow', '#ff6a14', [0, 3.72, 3.44], [0.16, 0, 0]),
      ...[-1.2, -0.6, 0, 0.6, 1.2].map((x) => part(plate(0.2, 1.4, 0.2, 0.04), 'steel', '#4a4d4f', [x, 3.74, 3.5], [0.16, 0, 0])),
      ...both((s) => eye(0.62, [s * 1.25, 5.5, 3.55], [0.1, 0, 0])).flat(),
      ...both((s) => part(plate(1.7, 0.36, 0.5, 0.08), 'panel', '#a34a22', [s * 1.25, 6.35, 3.6], [0.2, 0, s * 0.2])),
      ...both((s) => part(rod(0.5, 4, 14), 'rust', '#8b7468', [s * 2.4, 8, -2.6])),
      ...both((s) => part(rod(0.62, 0.4, 14), 'stripe', '#ffffff', [s * 2.4, 9.6, -2.6])),
    ]),
    limbs: both((s) => ({ geometry: s < 0 ? arm : arm.clone(), at: [s * 4.7, 6.1, 0], move: (o, t, k) => { o.rotation.x = -0.3 - Math.sin(t * 1.1 + s) * 0.2 * k - (1 - k) * 0.4; o.rotation.z = s * (0.16 + Math.sin(t * 0.8) * 0.06) } })),
  }
}

function paintOctopus() {
  const inks = ['#d4392b', '#e8b21c', '#2f8f5b', '#2a78b8', '#d8d4c6', '#c8571c']
  const tentacle = (color, s) => weld([
    part(hose([[0, 0, 0], [s * 1.4, 0.7, 0.8], [s * 2.6, -0.9, 1.8], [s * 2.2, -3, 2.4], [s * 3, -3.9, 3.3]], 0.34, 18, 9), 'cable', '#4a4d50'),
    ...[0.24, 0.5, 0.76].map((t) => part(rod(0.42, 0.24, 12), 'paint', color, [s * (t < 0.4 ? 1.4 : t < 0.6 ? 2.6 : 2.2), t < 0.4 ? 0.7 : t < 0.6 ? -0.9 : -3, t < 0.4 ? 0.8 : t < 0.6 ? 1.8 : 2.4], [0.5, 0, s * 0.6])),
    part(lathe([[0.2, 0], [0.42, 0.3], [0.5, 1], [0.7, 1.35], [0.6, 1.4], [0.3, 1.1]], 14), 'paint', color, [s * 3, -3.8, 3.3], [2.2, 0, 0]),
  ])
  return {
    height: 10, lamps: ringLamps(14, 3.75, 7.1, 0, 1),
    body: weld([
      part(plate(6.4, 1.3, 5, 0.25), 'panel', '#4f6c78', [0, 0.9, 0]),
      part(plate(6.8, 0.4, 5.4, 0.1), 'stripe', '#ffffff', [0, 0.2, 0]),
      ...both((s) => part(rod(0.75, 0.6, 18), 'rubber', DARK, [s * 3.3, 0.6, 1.6], [0, 0, Math.PI / 2])),
      part(lathe([[2.5, 0], [3.3, 0.9], [3.7, 2.4], [3.6, 3.8], [2.9, 5.2], [1.7, 6.1], [0.001, 6.4]], 28), 'paint', '#c8d3cf', [0, 1.6, 0]),
      part(lathe([[3.76, 0], [3.86, 0.1], [3.86, 0.55], [3.76, 0.65]], 28), 'rivet', '#4f6c78', [0, 3.6, 0]),
      ...eye(1.45, [0, 5, 3.4], [-0.08, 0, 0]),
      part(lathe([[1.5, 0], [1.8, 0], [1.8, 0.4], [1.5, 0.4]], 26), 'rivet', '#8f9293', [0, 5, 3.0], [Math.PI / 2, 0, 0]),
      part(plate(3.6, 0.5, 0.8, 0.14), 'paint', '#4f6c78', [0, 6.85, 3.0], [-0.35, 0, 0.12]),
      ...inks.slice(0, 4).map((color, i) => part(rod(0.6, 2.2, 14), 'paint', color, [-2.1 + i * 1.4, 7.6, -2.1])),
      ...[['#d4392b', 2.4, 0.9], ['#e8b21c', -2.6, 1.6], ['#2a78b8', 1.8, -0.2]].map(([color, x, y]) => part(disc(0.55, 0.04, 12), 'paint', color, [x, 3 + y, Math.sqrt(Math.max(0.4, 13.3 - x * x)) + 0.02], [0, Math.atan2(x, 3), 0])),
    ]),
    limbs: inks.map((color, i) => { const s = i % 2 ? 1 : -1, row = Math.floor(i / 2); return { geometry: tentacle(color, s), at: [s * 2.8, 3.1 + row * 0.9, 1.2 - row * 1.5], move: (o, t, k) => { o.rotation.y = s * (row * 0.42) + Math.sin(t * 1.3 + i) * 0.22 * k; o.rotation.z = Math.sin(t * 1.7 + i * 1.4) * 0.16 * k - s * (1 - k) * 0.25 } } }),
  }
}

function bossClaw() {
  const claw = weld([
    part(rod(0.09, 4, 7), 'cable', DARK, [-0.5, 1.6, 0]), part(rod(0.09, 4, 7), 'cable', DARK, [0.5, 1.6, 0]),
    part(rod(1.1, 0.8, 18), 'rivet', '#8f9293', [0, -0.5, 0]),
    ...[0, 2.094, 4.189].flatMap((a) => [
      part(plate(0.5, 2, 0.45, 0.08), 'steel', '#a9acad', [Math.sin(a) * 1.35, -1.5, Math.cos(a) * 1.35], [-0.55 * Math.cos(a), 0, 0.55 * Math.sin(a)]),
      part(plate(0.45, 1.7, 0.4, 0.08), 'stripe', '#ffffff', [Math.sin(a) * 1.45, -2.9, Math.cos(a) * 1.45], [0.5 * Math.cos(a), 0, -0.5 * Math.sin(a)]),
    ]),
    part(box(1.5, 1.4, 1.5), 'crate', '#ffffff', [0, -2.6, 0], [0.1, 0.4, 0.06]),
  ])
  const leg = [[-5.6, -1.6], [5.6, -1.6], [-5.6, 1.6], [5.6, 1.6]]
  return {
    height: 11.5, lamps: Array.from({ length: 14 }, (_, i) => [-5.2 + i * 0.8, 10.95, 1.5]),
    body: weld([
      ...leg.map(([x, z]) => part(plate(0.8, 10, 0.8, 0.1), 'rivet', '#cf6a1c', [x, 5, z])),
      ...leg.map(([x, z]) => part(plate(1.1, 1, 1.2, 0.1), 'stripe', '#ffffff', [x, 0.4, z])),
      ...both((s) => [1.8, 4.4, 7].map((y) => part(plate(0.3, 4, 0.3, 0.05), 'steel', '#8c8f90', [s * 5.6, y + 0.6, 0], [0.9, 0, 0]))).flat(),
      part(plate(13, 1.2, 1, 0.12), 'rivet', '#cf6a1c', [0, 10.3, 1.5]), part(plate(13, 1.2, 1, 0.12), 'rivet', '#cf6a1c', [0, 10.3, -1.5]),
      part(plate(5, 3, 3.4, 0.3), 'panel', '#4b5f70', [0, 8.2, 0.4]),
      part(plate(5.2, 0.4, 3.6, 0.1), 'stripe', '#ffffff', [0, 6.75, 0.4]),
      ...both((s) => eye(0.8, [s * 1.25, 8.4, 2.2])).flat(),
      ...both((s) => part(plate(2, 0.36, 0.5, 0.08), 'paint', '#cf6a1c', [s * 1.25, 9.5, 2.2], [0, 0, s * 0.22])),
      part(quad(2.6, 0.5), 'grill', '#ffffff', [0, 7.25, 2.12]),
      part(rod(0.6, 4.6, 16), 'steel', '#8f9293', [0, 10.4, 0], [0, 0, Math.PI / 2]),
    ]),
    limbs: [{ geometry: claw, at: [0, 5.6, 0.6], move: (o, t, k) => { o.rotation.z = Math.sin(t * 1.4) * 0.34 * k + (1 - k) * 0.1; o.rotation.x = Math.sin(t * 0.9) * 0.14 * k } }],
  }
}

function stuckLauncher() {
  const rocket = weld([
    part(lathe([[0.9, 0], [1.5, 0.6], [1.75, 2.4], [1.75, 5.4], [1.35, 7.4], [0.6, 8.8], [0.001, 9.4]], 24), 'paint', '#e9e6da'),
    part(lathe([[1.78, 0], [1.82, 0.05], [1.82, 0.9], [1.78, 0.95]], 24), 'stripe', '#ffffff', [0, 1.7, 0]),
    part(lathe([[1.4, 0], [1.42, 0.02], [0.62, 1.42], [0.001, 2.05]], 24), 'paint', '#c8391f', [0, 7.4, 0]),
    ...eye(0.82, [0, 5, 1.68]),
    part(lathe([[0.86, 0], [1.06, 0], [1.06, 0.3], [0.86, 0.3]], 20), 'rivet', '#8f9293', [0, 5, 1.6], [Math.PI / 2, 0, 0]),
    ...[0.6, 2.2, 4.1, 5.7].map((a) => part(plate(0.24, 2.6, 1.7, 0.07), 'paint', '#c8391f', [Math.sin(a) * 2.1, 0.9, Math.cos(a) * 2.1], [0, a, 0])),
    part(lathe([[0.5, 0.8], [1, 0], [0.92, 0], [0.42, 0.8]], 18), 'steel', '#7d8182', [0, -0.7, 0]),
    part(quad(0.9, 1.8), 'plate', '#ffffff', [0, 3.2, 1.79]),
  ])
  const clamp = (s) => weld([part(plate(2.6, 0.5, 0.7, 0.08), 'rivet', '#d59c12', [-s * 1.2, 0, 0]), part(plate(0.6, 0.9, 1.8, 0.1), 'rubber', DARK, [-s * 2.4, 0, 0])])
  return {
    height: 13, rocket: 0, lamps: Array.from({ length: 14 }, (_, i) => [-4.6, 1.4 + i * 0.78, 1.4]),
    body: weld([
      part(plate(8, 0.9, 6, 0.2), 'rivet', IRON, [0, 0.3, 0]), part(plate(8.3, 0.36, 6.3, 0.08), 'stripe', '#ffffff', [0, 0.8, 0]),
      ...[[-5.2, -1], [-3.8, -1], [-5.2, 1], [-3.8, 1]].map(([x, z]) => part(plate(0.3, 13, 0.3, 0.05), 'rivet', '#c05a1c', [x, 6.4, z])),
      ...Array.from({ length: 7 }, (_, i) => [part(plate(1.9, 0.2, 2.3, 0.05), 'steel', '#7d8182', [-4.5, 1.6 + i * 1.8, 0]), part(plate(0.18, 2.2, 0.18, 0.03), 'steel', '#8c8f90', [-4.5, 2.5 + i * 1.8, 1], [0, 0, i % 2 ? 0.75 : -0.75])]).flat(),
      part(plate(1.6, 1.4, 1.6, 0.2), 'panel', '#4b5f70', [-4.5, 13.6, 0]),
      part(plate(1.4, 6, 1.2, 0.14), 'panel', '#4b5f70', [4.4, 3.4, -0.4]),
      part(hose([[4.2, 4.5, 0.2], [3.2, 3.4, 1], [2.3, 4.2, 0.8]], 0.2, 12, 8), 'cable', DARK),
    ]),
    limbs: [
      { geometry: rocket, at: [0, 1.9, 0], move: (o, t, k) => { o.rotation.z = -0.13 * k + Math.sin(t * 22) * 0.004 * k } },
      { geometry: clamp(-1), at: [-3.9, 5.6, 0], move: (o, t, k) => { o.rotation.y = (1 - k) * 1.3 } },
      { geometry: clamp(1), at: [4, 4.4, 0], move: (o, t, k) => { o.rotation.y = -(1 - k) * 1.3 } },
    ],
  }
}

export const buildBoss = (world) => [moltenGiant, paintOctopus, bossClaw, stuckLauncher][world]()
export const BOSS_SPRAY = [['#ffb347', '#ff7a1c', '#fff1c4'], ['#d4392b', '#e8b21c', '#2f8f5b', '#2a78b8'], ['#f0b63c', '#fff1c4', '#cf6a1c'], ['#ffd98a', '#ffffff', '#ff7a1c']]
