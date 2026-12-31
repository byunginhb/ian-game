/** 네 공장의 건물. 14m짜리 구간 두 가지를 번갈아 놓고, 달리는 만큼 앞으로 옮겨 끝없이 이어 붙인다. */
import { InstancedMesh, Matrix4 } from 'three'
import { both, box, disc, hose, lathe, part, plate, rod, weld } from './factoryParts.js'

const IRON = '#4d5255', DARK = '#2c2d30', STEEL = '#b9bcbc'
export const BAY = 14, BAYS = 13

export const HALLS = [
  { id: 'foundry', fog: '#46362b', high: '#1c1210', near: 34, far: 150, sky: '#d0c4ba', ground: '#54463c', hemi: 1.6, key: '#fff1e2', keyPower: 2.7, rim: '#ff9a55', rimPower: 1.2, lamp: '#ffd9a8', floor: '#5b534e', stain: 'rgba(20,12,8,.5)', dust: ['#ff9a3c', '#ffd27a', '#ff6a1c'], rise: 1.6 },
  { id: 'paint', fog: '#b4c1be', high: '#8fa09f', near: 44, far: 185, sky: '#e6eeec', ground: '#7f8a86', hemi: 1.25, key: '#ffffff', keyPower: 2.2, rim: '#bfe4ee', rimPower: 1.1, lamp: '#f4fbff', floor: '#878c86', stain: 'rgba(60,70,70,.25)', splats: ['#d4392b', '#e8b21c', '#2f8f5b', '#2a78b8'], dust: ['#d4392b', '#e8b21c', '#2a78b8'], rise: 0.3 },
  { id: 'depot', fog: '#2c3d4c', high: '#101a24', near: 38, far: 165, sky: '#9db4c6', ground: '#3c4852', hemi: 1.5, key: '#e6f1ff', keyPower: 2.3, rim: '#6fb4e8', rimPower: 1.8, lamp: '#dff0ff', floor: '#5b646b', stain: 'rgba(10,16,22,.45)', dust: ['#c9dbe8', '#ffffff', '#9fb8c8'], rise: 0.1 },
  { id: 'launch', fog: '#3a4270', high: '#0c1030', stars: true, near: 46, far: 230, sky: '#93a2d6', ground: '#44485e', hemi: 1.6, key: '#fff0d6', keyPower: 2.6, rim: '#7f9cff', rimPower: 2, lamp: '#fff3d0', floor: '#5c5f6b', stain: 'rgba(12,14,26,.45)', dust: ['#ffffff', '#cfd8ff', '#ffe9b8'], rise: 0.8 },
]

const pillar = (s, color, height = 15) => [
  part(plate(1, height, 0.24, 0.05), 'rivet', color, [s * 15.4, height / 2 - 2.4, -0.4]), part(plate(1, height, 0.24, 0.05), 'rivet', color, [s * 15.4, height / 2 - 2.4, 0.4]),
  part(plate(0.24, height, 0.8, 0.04), 'steel', color, [s * 15.4, height / 2 - 2.4, 0]),
]
const truss = (color, y = 13) => [
  part(plate(32, 0.5, 0.5, 0.06), 'rivet', color, [0, y, 0]), part(plate(32, 0.4, 0.4, 0.06), 'rivet', color, [0, y + 2, 0]),
  ...Array.from({ length: 10 }, (_, i) => part(plate(0.22, 2.7, 0.22, 0.03), 'steel', color, [-14.4 + i * 3.2, y + 1, 0], [0, 0, i % 2 ? 0.86 : -0.86])),
]
const lamps = (color, y = 11.6) => both((s) => [
  part(plate(1.1, 0.34, 5.6, 0.1), 'panel', '#3a3d40', [s * 6.4, y, -5]), part(box(0.8, 0.08, 5.2), 'glow', color, [s * 6.4, y - 0.2, -5]),
  part(rod(0.04, 2, 4), 'steel', STEEL, [s * 6.4, y + 1, -3.4]), part(rod(0.04, 2, 4), 'steel', STEEL, [s * 6.4, y + 1, -6.6]),
]).flat()
const wall = (cell, color, tint, windows) => both((s) => [
  ...[0, 1, 2].flatMap((row) => [0, 1].map((column) => part(box(0.4, 5, 7), cell, row ? color : tint, [s * 16.4, row * 5 - 0.2, -3.5 - column * 7]))),
  ...(windows ? [part(box(0.2, 2.6, 5.4), 'glow', windows, [s * 16.15, 9.4, -3.5]), ...[-1.8, 0, 1.8].map((z) => part(box(0.3, 2.8, 0.14), 'steel', DARK, [s * 16.1, 9.4, -3.5 + z])), part(box(0.3, 0.14, 5.6), 'steel', DARK, [s * 16.1, 9.4, -3.5])] : []),
]).flat()
const pipes = (color, y, r = 0.36) => both((s) => [part(rod(r, BAY, 10), 'paint', color, [s * 14.4, y, -7], [Math.PI / 2, 0, 0]), part(rod(r * 1.35, 0.4, 10), 'steel', STEEL, [s * 14.4, y, -2], [Math.PI / 2, 0, 0])]).flat()

function foundry(b) {
  const ladle = (x, y, z) => [
    part(lathe([[0.9, 0], [1.3, 0.3], [1.6, 2], [1.72, 2.1], [1.72, 2.3], [1.45, 2.3]], 16), 'rust', '#9a8274', [x, y, z]),
    part(disc(1.46, 0.06, 16), 'glow', '#ff8a24', [x, y + 2.06, z], [-Math.PI / 2, 0, 0]),
    ...both((s) => part(plate(0.16, 4.6, 0.3, 0.04), 'steel', '#8c8f90', [x + s * 1.74, y + 3.6, z])), part(plate(3.8, 0.4, 0.5, 0.08), 'rivet', '#a34a22', [x, y + 5.9, z]), part(rod(0.07, 3, 5), 'cable', DARK, [x, y + 7.4, z]),
  ]
  const furnace = (s, z) => [
    part(lathe([[2.5, 0], [2.6, 3.4], [1.9, 5.2], [0.8, 6.6], [0.8, 11]], 16), 'brick', '#c4bab2', [s * 11.8, -2.3, z]),
    part(lathe([[2.62, 0], [2.7, 0.1], [2.7, 0.5], [2.62, 0.6]], 16), 'rivet', IRON, [s * 11.8, -0.4, z]), part(lathe([[2.62, 0], [2.7, 0.1], [2.66, 0.5], [2.56, 0.6]], 16), 'rivet', IRON, [s * 11.8, 1, z]),
    part(plate(0.3, 1.5, 1.7, 0.08), 'rivet', IRON, [s * 9.3, -0.9, z]), part(box(0.12, 1, 1.2), 'glow', '#ff7414', [s * 9.12, -0.9, z]),
  ]
  return weld([
    ...both((s) => pillar(s, '#5c4336')).flat(), ...truss('#5c4336'), ...lamps('#ffc88a'), ...wall('brick', '#cfcac6', '#9a9490', b ? null : '#ff9a4a'), ...pipes('#7a4a34', 8.4, 0.5),
    ...both((s) => part(box(1.3, 0.1, BAY), 'glow', '#ff6a14', [s * 7.6, -2.32, -7])).flat(), ...both((s) => [part(box(0.4, 0.6, BAY), 'brick', '#8a807a', [s * 6.8, -2.1, -7]), part(box(0.4, 0.6, BAY), 'brick', '#8a807a', [s * 8.4, -2.1, -7])]).flat(),
    ...(b ? [...ladle(-10.2, 1.6, -6), ...furnace(1, -7)] : [...furnace(-1, -7), ...ladle(10.4, 2.4, -8)]),
  ])
}
function paint(b) {
  const drums = (x, z, colors) => colors.map((color, i) => part(rod(0.62, 1.7, 14), 'paint', color, [x + (i % 2) * 1.35, -1.55 + (i > 1 ? 1.75 : 0), z + (i > 1 ? 0.2 : (i % 2) * 0.4)]))
  const hanger = (x, z, color) => [part(rod(0.05, 3, 4), 'steel', STEEL, [x, 8.4, z]), part(plate(2.3, 2.6, 0.3, 0.2), 'robot', color, [x, 5.8, z], [0, 0.3, 0]), part(plate(1, 1, 0.36, 0.1), 'grill', '#ffffff', [x, 6.1, z], [0, 0.3, 0])]
  return weld([
    ...both((s) => pillar(s, '#dfe5e0')).flat(), ...truss('#cfd6d1'), ...lamps('#ffffff'), ...wall('corrugated', '#e9eeea', '#6f8c92', '#f6fcff'),
    ...both((s) => part(plate(0.4, 0.4, BAY, 0.06), 'steel', '#8f9598', [s * 9.6, 9.9, -7])).flat(),
    ...hanger(-9.6, -3, b ? '#d4392b' : '#2a78b8'), ...hanger(-9.6, -10, b ? '#e8b21c' : '#e9e6da'), ...hanger(9.6, -5, b ? '#2f8f5b' : '#d4392b'), ...hanger(9.6, -12, b ? '#2a78b8' : '#e8b21c'),
    ...(b ? [...drums(-11.6, -6, ['#d4392b', '#e8b21c', '#2a78b8']), part(plate(3, 5, 5, 0.2), 'panel', '#6f8c92', [12.4, 0, -7]), part(box(0.1, 2.2, 2.6), 'glow', '#c8f0ff', [10.86, 0.8, -7]), part(rod(0.8, 7, 14), 'steel', '#c9cfcc', [12.6, 6, -7])]
      : [...drums(10.8, -8, ['#2f8f5b', '#d4392b', '#e8b21c']), part(rod(2.1, 5.4, 20), 'paint', '#e9eeea', [-12.2, 0.2, -7]), part(rod(2.16, 0.9, 20), 'paint', '#2a78b8', [-12.2, 1, -7]), part(hose([[-12.2, 2.8, -7], [-12.2, 5, -7], [-13.6, 6.4, -6]], 0.3, 10, 8), 'cable', '#8f9598')]),
  ])
}
function depot(b) {
  const rack = (s, shift) => {
    const out = []
    for (const z of [-0.6, -6.9, -13.2]) for (const x of [10.6, 13.6]) out.push(part(plate(0.24, 13, 0.24, 0.03), 'rivet', '#d2691e', [s * x, 4, z]))
    for (let level = 0; level < 5; level++) {
      out.push(part(plate(3.3, 0.2, 13, 0.04), 'steel', '#cf7a34', [s * 12.1, -1.2 + level * 2.6, -7]))
      for (let i = 0; i < 4; i++) if ((i * 7 + level * 5 + shift) % 6) { const h = 1.1 + ((i * 3 + level + shift) % 3) * 0.35, tone = ['#ffffff', '#6f93a8', '#d9c9a4', '#5f7f5a'][(i + level * 2 + shift) % 4]; out.push(part(box(2.1, h, 2.2), tone === '#ffffff' || tone === '#d9c9a4' ? 'crate' : 'panel', tone, [s * 12.1, -1.1 + level * 2.6 + h / 2, -2.2 - i * 3.1])) }
    }
    return out
  }
  return weld([
    ...truss('#3d5264', 13.6), ...lamps('#e6f4ff', 12), ...wall('corrugated', '#5f7484', '#4b5f70', null), ...rack(-1, b ? 1 : 3), ...rack(1, b ? 4 : 0),
    ...(b ? [part(plate(0.9, 14, 0.9, 0.1), 'panel', '#e2a413', [8.7, 5, -8]), part(plate(2.6, 1.6, 2.2, 0.14), 'panel', '#e2a413', [9.2, 3.4, -8]), part(box(1.4, 0.7, 0.1), 'glow', '#9fe6ff', [9.2, 3.7, -6.86])]
      : [part(plate(2.2, 1.3, 3.2, 0.2), 'panel', '#cf6a1c', [-8.9, -1.4, -6]), part(rod(0.42, 2.4, 12), 'rubber', DARK, [-8.9, -2, -5], [0, 0, Math.PI / 2]), part(plate(0.2, 4, 1.4, 0.04), 'steel', STEEL, [-8.9, 0, -7.8], [0, Math.PI / 2, 0]), part(rod(0.16, 0.24, 8), 'glow', '#ff7a1c', [-8.9, -0.6, -5])]),
  ])
}
function launch(b) {
  const tower = (x, z) => [
    ...[[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]].map(([dx, dz]) => part(plate(0.24, 19, 0.24, 0.03), 'rivet', '#c05a1c', [x + dx, 7, z + dz])),
    ...Array.from({ length: 6 }, (_, i) => [part(plate(2, 0.16, 2, 0.03), 'steel', '#7d8182', [x, -0.6 + i * 3, z]), part(plate(0.14, 3.4, 0.14, 0.02), 'steel', '#8c8f90', [x, 0.9 + i * 3, z + 0.9], [0, 0, i % 2 ? 0.55 : -0.55])]).flat(),
    part(plate(2.8, 1.4, 0.6, 0.1), 'panel', '#3a3d40', [x, 17.2, z + 0.6], [0.3, 0, 0]), ...[-0.8, 0, 0.8].map((dx) => part(disc(0.36, 0.2, 12), 'glow', '#fff3d0', [x + dx, 17.1, z + 1], [0.3, 0, 0])),
  ]
  const tank = (x, z, r, color) => [part(lathe([[0.001, r * 0.9], [r * 0.6, r * 0.76], [r, 0], [r, -r * 1.6], [0.6, -r * 1.9]], 18), 'paint', color, [x, 1.6, z]), part(lathe([[r + 0.02, 0], [r + 0.1, 0.06], [r + 0.1, 0.4], [r + 0.02, 0.46]], 18), 'stripe', '#ffffff', [x, 0.6, z]), ...[0, 1.57, 3.14, 4.71].map((a) => part(rod(0.14, 3.4, 7), 'steel', STEEL, [x + Math.cos(a) * r * 0.86, -1.4, z + Math.sin(a) * r * 0.86]))]
  return weld([
    ...both((s) => [part(plate(0.16, 0.16, BAY, 0.03), 'steel', '#d59c12', [s * 9, -0.9, -7]), part(plate(0.16, 0.16, BAY, 0.03), 'steel', '#d59c12', [s * 9, -1.6, -7]), ...[-2, -7, -12].map((z) => part(plate(0.16, 1.6, 0.16, 0.03), 'steel', '#d59c12', [s * 9, -1.6, z]))]).flat(),
    ...both((s) => part(box(0.3, 0.05, 2.4), 'glow', '#ffd98a', [s * 7.4, -2.35, -7])).flat(),
    ...(b ? [...tower(-15, -7), ...tank(14.5, -6, 2.6, '#e9e6da')] : [...tank(-13.6, -6, 2.1, '#d8dde2'), ...tower(17, -9), part(plate(4, 2.4, 5, 0.2), 'panel', '#4b5f70', [12.2, -1.2, -4]), part(box(0.1, 0.8, 3), 'glow', '#ffe2a0', [10.16, -0.7, -4])]),
  ])
}

export function createHall(world, material, shadow) {
  const build = [foundry, paint, depot, launch][world], matrix = new Matrix4()
  const meshes = [false, true].map((b) => { const mesh = new InstancedMesh(build(b), material, Math.ceil(BAYS / 2) + 1); mesh.frustumCulled = false; mesh.receiveShadow = shadow; return mesh })
  let first = null
  return {
    meshes,
    /** 카메라가 있는 z에 맞춰 구간을 옮긴다. 한 구간을 지날 때만 다시 계산한다. */
    follow(z) {
      const start = Math.ceil((z + 30) / BAY)
      if (start === first) return
      first = start
      const used = [0, 0]
      for (let i = 0; i < BAYS; i++) { const bay = start - i, kind = Math.abs(bay) % 2; meshes[kind].setMatrixAt(used[kind]++, matrix.makeTranslation(0, 0, bay * BAY)) }
      meshes.forEach((mesh, kind) => { mesh.count = used[kind]; mesh.instanceMatrix.needsUpdate = true })
    },
    dispose() { for (const mesh of meshes) { mesh.geometry.dispose(); mesh.dispose() } },
  }
}
