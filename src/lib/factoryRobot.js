/** 07호 로봇: 외눈 렌즈, 배낭 배터리, 고무 장화를 가진 작은 작업 로봇. 부위별로 인스턴싱해 조립 과정을 그대로 보여 준다. */
import { DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, Object3D, Quaternion, Euler, Vector3 } from 'three'
import { both, box, disc, hose, lathe, part, plate, quad, rod, weld, weld as weldAll } from './factoryParts.js'

const STEEL = '#c9cbcb', DARK = '#2c2d30', LAMP = '#8dff7a'
const HIP = 0.46, SHOULDER = 0.93, NECK = 1.06
export const ROBOT_HEIGHT = 1.62

function legGeometry() {
  return weld([
    part(rod(0.055, 0.2, 7), 'steel', STEEL, [0, -0.1, 0]),
    part(rod(0.085, 0.12, 8), 'rubber', DARK, [0, -0.2, 0.01]),
    part(plate(0.2, 0.17, 0.32, 0.05), 'rubber', '#3a3b3e', [0, -0.355, -0.04]),
    part(plate(0.21, 0.05, 0.12, 0.015), 'stripe', '#ffffff', [0, -0.3, -0.17]),
  ])
}
function torsoGeometry({ paint, trim }) {
  return weld([
    part(plate(0.4, 0.14, 0.3, 0.04), 'steel', '#8c8f90', [0, HIP + 0.02, 0]),
    part(plate(0.66, 0.44, 0.48, 0.09), 'robot', paint, [0, 0.76, 0]),
    part(plate(0.68, 0.07, 0.5, 0.02), 'stripe', '#ffffff', [0, 0.59, 0]),
    part(quad(0.36, 0.2), 'grill', '#ffffff', [0, 0.8, -0.246], [0, Math.PI, 0]),
    // 뒤에서 보는 게임이라 배낭이 이 로봇의 얼굴이다.
    part(plate(0.48, 0.44, 0.2, 0.05), 'panel', trim, [0, 0.8, 0.31]),
    part(quad(0.3, 0.3), 'plate', '#ffffff', [0, 0.79, 0.415]),
    ...both((s) => part(rod(0.05, 0.36, 8), 'steel', STEEL, [s * 0.29, 0.84, 0.3])),
    ...both((s) => part(rod(0.062, 0.05, 8), 'rubber', DARK, [s * 0.29, 1.03, 0.3])),
    ...both((s) => part(rod(0.12, 0.1, 10), 'steel', '#9b9e9f', [s * 0.37, SHOULDER, 0], [0, 0, Math.PI / 2])),
    ...both((s) => part(hose([[s * 0.12, 1.0, 0.34], [s * 0.17, 1.2, 0.36], [s * 0.12, 1.2, 0.18], [s * 0.05, 1.05, 0.08]], 0.026, 7, 5), 'cable', s < 0 ? '#c23a22' : '#26272a')),
    part(rod(0.13, 0.12, 10), 'rubber', DARK, [0, 1.02, 0]),
  ])
}
function headGeometry({ paint, trim }) {
  return weld([
    part(lathe([[0.001, 0.4], [0.17, 0.37], [0.29, 0.27], [0.35, 0.13], [0.355, 0.03], [0.33, -0.01], [0.001, -0.02]], 14), 'robot', paint, [0, 0, 0], [0, Math.PI / 14, 0], [1.05, 1, 0.9]),
    part(lathe([[0.36, 0.1], [0.385, 0.08], [0.385, 0.03], [0.36, 0.01]], 14), 'steel', '#8d9091', [0, 0, 0], [0, Math.PI / 14, 0], [1.05, 1, 0.9]),
    // 정수리를 가로지르는 도장 띠와 점검 뚜껑: 위에서 봐도 공이 아니라 기계다.
    part(lathe([[0.375, -0.062], [0.392, -0.05], [0.392, 0.05], [0.375, 0.062]], 12, Math.PI * 0.7), 'robot', trim, [0, 0.03, 0], [0, 0, Math.PI / 2], [1, 1, 0.94]),
    part(plate(0.17, 0.05, 0.2, 0.02), 'steel', '#8c8f90', [0, 0.42, 0.04]),
    ...both((s) => part(rod(0.022, 0.03, 6), 'steel', STEEL, [s * 0.2, 0.33, 0.13], [0.5, 0, -s * 0.7])),
    part(rod(0.215, 0.13, 14, 0.235), 'rubber', DARK, [0, 0.16, -0.27], [Math.PI / 2, 0, 0]),
    part(disc(0.195, 0.04, 16), 'lens', '#ffffff', [0, 0.16, -0.34], [0, Math.PI, 0]),
    part(plate(0.46, 0.035, 0.18, 0.012), 'robot', trim, [0, 0.385, -0.3], [-0.22, 0, 0]),
    ...both((s) => part(rod(0.09, 0.07, 10), 'steel', STEEL, [s * 0.375, 0.13, 0], [0, 0, Math.PI / 2])),
    part(quad(0.26, 0.12), 'grill', '#ffffff', [0, 0.15, 0.325], [-0.12, 0, 0]),
    part(rod(0.016, 0.22, 5), 'steel', STEEL, [0.2, 0.44, 0.1]),
    part(rod(0.045, 0.07, 7), 'glow', LAMP, [0.2, 0.57, 0.1]),
  ])
}
function armGeometry({ paint }) {
  return weld([
    part(rod(0.05, 0.22, 7), 'steel', STEEL, [0, -0.13, 0]),
    part(rod(0.075, 0.09, 8), 'rubber', DARK, [0, -0.24, -0.01], [0, 0, Math.PI / 2]),
    part(plate(0.14, 0.24, 0.15, 0.03), 'robot', paint, [0, -0.33, -0.08], [0.6, 0, 0]),
    ...both((s) => part(plate(0.035, 0.14, 0.07, 0.01), 'steel', '#8c8f90', [s * 0.045, -0.46, -0.18], [0.6, 0, s * 0.2])),
  ])
}
/** 반장만 쓰는 안전모와 경광등 */
export function hatGeometry() {
  return weld([
    part(lathe([[0.001, 0.31], [0.16, 0.285], [0.27, 0.19], [0.31, 0.05], [0.31, 0]], 16), 'robot', '#f0b414', [0, 0.2, 0.02], [0, 0, 0], [1.22, 1, 1.1]),
    part(lathe([[0.3, 0.035], [0.4, 0.02], [0.4, 0], [0.3, 0]], 16), 'robot', '#e0a410', [0, 0.2, -0.02], [0, 0, 0], [1.16, 1, 1.18]),
    part(plate(0.1, 0.06, 0.6, 0.02), 'robot', '#f7c945', [0, 0.49, 0.02]),
    part(rod(0.07, 0.1, 8), 'glow', '#ff7a1c', [0, 0.57, 0.02]),
  ])
}
/** 고철 떼와 보스에게 뛰어드는 로봇에 쓰는 한 덩어리 모델 */
export function scrapGeometry() {
  return weld([
    part(plate(0.62, 0.4, 0.46, 0.08), 'rust', '#ffd0a4', [0, 0.42, 0], [0.2, 0.3, 0.18]),
    part(plate(0.5, 0.24, 0.2, 0.05), 'panel', '#8f8a84', [0.05, 0.46, -0.28], [0.2, 0.3, 0.1]),
    part(lathe([[0.001, 0.3], [0.2, 0.26], [0.32, 0.1], [0.32, 0], [0.001, 0]], 9), 'rust', '#ffb27a', [-0.08, 0.68, 0], [0.3, 0, 0.35]),
    part(rod(0.2, 0.12, 12), 'rubber', '#26272a', [-0.06, 0.82, 0.3], [1.4, 0, 0]),
    part(disc(0.16, 0.08, 14), 'glow', '#ff3a1c', [-0.06, 0.83, 0.36], [-0.17, 0, 0]),
    part(rod(0.05, 0.6, 6), 'rust', '#8a8680', [0.42, 0.3, -0.1], [0.9, 0, 0.5]),
    part(rod(0.05, 0.5, 6), 'rust', '#8a8680', [-0.4, 0.24, 0.1], [-0.8, 0, -0.6]),
    part(box(0.2, 0.1, 0.3), 'rubber', '#3a3b3e', [0.2, 0.06, -0.12], [0, 0.4, 0]),
    part(hose([[0, 0.6, 0.2], [0.3, 0.9, 0.3], [0.45, 0.5, 0.35]], 0.03, 6, 4), 'cable', '#c23a22'),
  ])
}

const ease = (t) => t * t * (3 - 2 * t)
const span = (value, from, to) => Math.min(1, Math.max(0, (value - from) / (to - from)))

/** 부위별 인스턴스 네 묶음으로 cap대까지 그린다. build(0~1)는 조립 진행도. */
export function createCrew({ material, skin, cap, shadow }) {
  const make = (geometry, count) => {
    const mesh = new InstancedMesh(geometry, material, count)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0; mesh.castShadow = shadow; mesh.receiveShadow = shadow
    return mesh
  }
  const legs = make(legGeometry(), cap * 2), torsos = make(torsoGeometry(skin), cap), heads = make(headGeometry(skin), cap), arms = make(armGeometry(skin), cap * 2)
  const hat = new Mesh(hatGeometry(), material)
  hat.castShadow = shadow
  const meshes = [legs, torsos, heads, arms]
  const base = new Object3D(), local = new Matrix4(), out = new Matrix4(), position = new Vector3(), turn = new Quaternion(), euler = new Euler(), scale = new Vector3()
  const put = (mesh, index, x, y, z, rx, ry, rz, s) => {
    local.compose(position.set(x, y, z), turn.setFromEuler(euler.set(rx, ry, rz)), scale.setScalar(s))
    mesh.setMatrixAt(index, out.multiplyMatrices(base.matrix, local))
  }
  return {
    meshes, hat,
    set count(n) { legs.count = arms.count = n * 2; torsos.count = heads.count = n },
    /** pose: { turn, step(걸음 각), lean, build, cheer, look, size } */
    pose(i, x, y, z, { turn: facing = 0, step = 0, lean = 0, build = 1, cheer = 0, look = 0, size = 1 }) {
      base.position.set(x, y, z); base.rotation.set(lean, facing, 0); base.scale.setScalar(size); base.updateMatrix()
      const swing = Math.sin(step), dip = Math.abs(Math.cos(step)) * 0.035
      const up = ease(span(build, 0, 0.12)), body = span(build, 0.1, 0.36), limb = span(build, 0.34, 0.56), skull = span(build, 0.5, 0.8), wake = span(build, 0.8, 1)
      const hop = build < 1 ? Math.sin(wake * Math.PI) * 0.14 : 0
      put(legs, i * 2, -0.15, HIP * up - dip + hop, 0, swing * 0.62, 0, 0, up || 0.0001)
      put(legs, i * 2 + 1, 0.15, HIP * up - dip + hop, 0, -swing * 0.62, 0, 0, up || 0.0001)
      const drop = (1 - body ** 2) * 2.5, knock = body >= 1 && build < 0.44 ? Math.sin((build - 0.36) * 39) * 0.05 : 0
      put(torsos, i, 0, drop - dip - knock + hop, 0, 0, swing * 0.07, 0, body > 0 ? 1 : 0.0001)
      const reach = (1 - ease(limb)) * 1.3, wave = cheer * (2.6 + Math.sin(step * 2) * 0.25)
      put(arms, i * 2, -0.43 - reach, SHOULDER - dip + hop, 0, -swing * 0.55 - wave, 0, -0.1 - (1 - limb) * 0.8, limb > 0 ? 1 : 0.0001)
      put(arms, i * 2 + 1, 0.43 + reach, SHOULDER - dip + hop, 0, swing * 0.55 - wave, 0, 0.1 + (1 - limb) * 0.8, limb > 0 ? 1 : 0.0001)
      const fall = (1 - skull ** 2) * 2.7, twist = (1 - ease(span(build, 0.62, 0.86))) * 2.2
      put(heads, i, 0, NECK - dip * 1.4 + fall + hop, 0, 0, look + twist, 0, skull > 0 ? 1 : 0.0001)
      if (i === 0) { heads.getMatrixAt(0, hat.matrix); hat.matrixAutoUpdate = false }
    },
    /** 지금 조립 팔이 붙잡고 있을 부품의 높이. 없으면 null */
    held(build) {
      if (build > 0.04 && build < 0.38) return 1.02 + (1 - span(build, 0.1, 0.36) ** 2) * 2.5
      if (build > 0.44 && build < 0.84) return NECK + 0.42 + (1 - span(build, 0.5, 0.8) ** 2) * 2.7
      return null
    },
    flush() { for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true },
    dispose() { for (const mesh of meshes) { mesh.geometry.dispose(); mesh.dispose() } hat.geometry.dispose() },
  }
}

/** 고장 난 기계로 뛰어드는 로봇: 부위를 나누지 않은 한 덩어리 */
export const wholeGeometry = (skin) => weldAll([torsoGeometry(skin), headGeometry(skin).translate(0, NECK, 0), armGeometry(skin).rotateX(2.4).translate(-0.43, SHOULDER, 0), armGeometry(skin).rotateX(2.4).translate(0.43, SHOULDER, 0), legGeometry().translate(-0.15, HIP, 0), legGeometry().translate(0.15, HIP, 0)])
