/** 천장 레일에 매달린 조립 팔 네 대. 줄을 따라가며 부품을 내려 끼우고, 끼울 때마다 불꽃이 튄다. */
import { DynamicDrawUsage, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import { both, disc, hose, part, plate, rod, weld } from './factoryParts.js'

const UPPER = 2.7, FORE = 2.5, ARM = '#e6a514', DOWN = new Vector3(0, -1, 0)
export const ARM_COUNT = 4

const baseGeometry = () => weld([
  part(plate(0.9, 0.5, 1.1, 0.1), 'panel', '#6f7375', [0, 0.35, 0]),
  part(rod(0.42, 0.5, 14), 'steel', '#a9acad', [0, -0.05, 0]),
  part(plate(0.72, 0.6, 0.6, 0.1), 'paint', ARM, [0, -0.3, 0]),
  part(hose([[0.3, 0.3, 0.4], [0.7, -0.2, 0.5], [0.35, -0.5, 0.2]], 0.05, 8, 6), 'cable', '#26272a'),
])
/** 관절이 원점, 아래(-y)로 뻗는다. */
const linkGeometry = (length, w) => weld([
  part(rod(w * 0.86, w * 1.7, 14), 'steel', '#8f9293', [0, 0, 0], [0, 0, Math.PI / 2]),
  part(rod(w * 0.62, w * 1.9, 12), 'rubber', '#2c2d30', [0, 0, 0], [0, 0, Math.PI / 2]),
  part(plate(w * 1.15, length * 0.86, w * 1.3, 0.07), 'paint', ARM, [0, -length * 0.5, 0]),
  part(plate(w * 1.2, length * 0.2, w * 1.36, 0.04), 'stripe', '#ffffff', [0, -length * 0.74, 0]),
  part(hose([[0, -0.1, w * 0.75], [0, -length * 0.4, w * 1.35], [0, -length * 0.9, w * 0.8]], 0.045, 8, 6), 'cable', '#26272a'),
  part(rod(0.06, length * 0.6, 8), 'steel', '#dfe1e1', [0, -length * 0.46, -w * 0.85]),
])
const clawGeometry = () => weld([
  part(rod(0.15, 0.24, 12), 'steel', '#8f9293', [0, 0.08, 0]),
  part(disc(0.24, 0.1, 16), 'steel', '#c9cbcb', [0, -0.05, 0], [Math.PI / 2, 0, 0]),
  ...both((s) => part(plate(0.07, 0.3, 0.2, 0.02), 'steel', '#8c8f90', [s * 0.2, -0.2, 0], [0, 0, s * 0.3])),
  ...both((s) => part(plate(0.06, 0.2, 0.2, 0.02), 'rubber', '#2c2d30', [s * 0.17, -0.4, 0], [0, 0, -s * 0.35])),
])

export function createArms({ material, shadow }) {
  const make = (geometry) => { const mesh = new InstancedMesh(geometry, material, ARM_COUNT); mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = shadow; return mesh }
  const bases = make(baseGeometry()), uppers = make(linkGeometry(UPPER, 0.3)), fores = make(linkGeometry(FORE, 0.23)), claws = make(clawGeometry())
  const meshes = [bases, uppers, fores, claws]
  const tips = Array.from({ length: ARM_COUNT }, () => new Vector3()), targets = tips.map(() => new Vector3()), roots = tips.map(() => new Vector3())
  const matrix = new Matrix4(), spin = new Quaternion(), one = new Vector3(1, 1, 1), elbow = new Vector3(), reach = new Vector3(), out = new Vector3(), direction = new Vector3()
  let started = false
  const lay = (mesh, i, from, to) => { spin.setFromUnitVectors(DOWN, direction.copy(to).sub(from).normalize()); mesh.setMatrixAt(i, matrix.compose(from, spin, one)) }
  return {
    meshes, tips,
    /** jobs[i]: Vector3(잡을 자리) 또는 null(접고 기다림). dz는 이번 프레임에 줄이 움직인 거리 */
    update(dt, x, z, dz, jobs, height = 5.7, half = 6.1) {
      for (let i = 0; i < ARM_COUNT; i++) {
        const side = i % 2 ? 1 : -1, root = roots[i].set(side * half, height, z + 0.3 + Math.floor(i / 2) * 2.6)
        const target = targets[i]
        if (jobs[i]) target.copy(jobs[i]); else target.set(side * (half - 1.5), height - 1.4, root.z - 0.8)
        const tip = tips[i]
        if (!started) tip.copy(target); else { tip.z += dz; tip.lerp(target, Math.min(1, dt * (jobs[i] ? 17 : 6))) }
        reach.copy(tip).sub(root)
        let length = reach.length()
        const limit = UPPER + FORE - 0.06
        if (length > limit) { reach.multiplyScalar(limit / length); tip.copy(root).add(reach); length = limit }
        // 두 마디 팔: 팔꿈치는 바깥 위쪽으로 꺾인다.
        const a = (UPPER ** 2 - FORE ** 2 + length ** 2) / (2 * length), h = Math.sqrt(Math.max(0, UPPER ** 2 - a ** 2))
        reach.normalize(); out.set(side * 0.9, 0.75, 0.35); out.addScaledVector(reach, -out.dot(reach)).normalize()
        elbow.copy(root).addScaledVector(reach, a).addScaledVector(out, h)
        bases.setMatrixAt(i, matrix.makeTranslation(root.x, root.y + 0.3, root.z))
        lay(uppers, i, root, elbow); lay(fores, i, elbow, tip)
        claws.setMatrixAt(i, matrix.makeTranslation(tip.x, tip.y, tip.z))
      }
      started = true
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true
    },
    reset() { started = false },
    dispose() { for (const mesh of meshes) { mesh.geometry.dispose(); mesh.dispose() } },
  }
}
