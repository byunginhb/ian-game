/** 숫자 특공대 이펙트: 고정 크기 풀을 재사용하는 불꽃 입자와 뛰어드는 로봇 (프레임 중 메모리 할당 없음). */
import { BufferGeometry, BufferAttribute, Points, ShaderMaterial, Color, InstancedMesh, Object3D, DynamicDrawUsage } from 'three'

const PARTICLES = 480
const JUMPERS = 26
const palette = new Map()
// CSS 색 문자열 파싱은 색마다 한 번만 한다.
const colorOf = (hex) => { let color = palette.get(hex); if (!color) { color = new Color(hex); palette.set(hex, color) } return color }

export function createParticles() {
  const position = new Float32Array(PARTICLES * 3), color = new Float32Array(PARTICLES * 3)
  const size = new Float32Array(PARTICLES), alpha = new Float32Array(PARTICLES)
  const velocity = new Float32Array(PARTICLES * 3), life = new Float32Array(PARTICLES), span = new Float32Array(PARTICLES)
  const gravity = new Float32Array(PARTICLES), base = new Float32Array(PARTICLES), solid = new Float32Array(PARTICLES)
  const geometry = new BufferGeometry()
  const attributes = { position: [position, 3], aColor: [color, 3], aSize: [size, 1], aAlpha: [alpha, 1] }
  for (const [name, [array, items]] of Object.entries(attributes)) {
    const attribute = new BufferAttribute(array, items)
    attribute.setUsage(DynamicDrawUsage)
    geometry.setAttribute(name, attribute)
  }
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uScale: { value: 600 } },
    vertexShader: 'attribute float aSize; attribute float aAlpha; attribute vec3 aColor; varying vec3 vColor; varying float vAlpha; uniform float uScale; void main(){ vColor=aColor; vAlpha=aAlpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=aSize*uScale/max(0.1,-mv.z); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'varying vec3 vColor; varying float vAlpha; void main(){ vec2 c=gl_PointCoord-0.5; float d=dot(c,c); if(d>0.25||vAlpha<=0.0) discard; gl_FragColor=vec4(vColor,vAlpha*(1.0-d*2.6)); \n#include <colorspace_fragment>\n }',
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  let cursor = 0

  function emit(x, y, z, vx, vy, vz, hex, pointSize, seconds, pull = 0, opacity = 1) {
    const i = cursor
    cursor = (cursor + 1) % PARTICLES
    position[i * 3] = x; position[i * 3 + 1] = y; position[i * 3 + 2] = z
    velocity[i * 3] = vx; velocity[i * 3 + 1] = vy; velocity[i * 3 + 2] = vz
    colorOf(hex).toArray(color, i * 3)
    base[i] = pointSize; life[i] = seconds; span[i] = seconds; gravity[i] = pull; solid[i] = opacity
  }

  return {
    points,
    emit,
    burst(x, y, z, colors, count, speed, pointSize = 0.5, seconds = 0.7, pull = 9) {
      for (let n = 0; n < count; n++) {
        const a = Math.random() * 6.283, up = Math.random() * 1.2 - 0.2, s = speed * (0.4 + Math.random() * 0.6)
        emit(x, y, z, Math.cos(a) * s, up * s, Math.sin(a) * s, colors[n % colors.length], pointSize * (0.6 + Math.random() * 0.7), seconds * (0.6 + Math.random() * 0.6), pull)
      }
    },
    update(dt) {
      for (let i = 0; i < PARTICLES; i++) {
        if (life[i] <= 0) continue
        life[i] -= dt
        if (life[i] <= 0) { alpha[i] = 0; size[i] = 0; continue }
        velocity[i * 3 + 1] -= gravity[i] * dt
        position[i * 3] += velocity[i * 3] * dt
        position[i * 3 + 1] += velocity[i * 3 + 1] * dt
        position[i * 3 + 2] += velocity[i * 3 + 2] * dt
        const k = life[i] / span[i]
        alpha[i] = Math.min(1, k * 2.2) * solid[i]
        size[i] = base[i] * (solid[i] < 1 ? 1.6 - k * 0.8 : 0.5 + k * 0.5)
      }
      for (const name of Object.keys(attributes)) geometry.attributes[name].needsUpdate = true
    },
    setScale(value) { material.uniforms.uScale.value = value },
    dispose() { geometry.dispose(); material.dispose() },
  }
}

/** 고장 난 기계로 포물선을 그리며 뛰어드는 로봇들 */
export function createJumpers(geometry, material) {
  const mesh = new InstancedMesh(geometry, material, JUMPERS)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  const dummy = new Object3D()
  const from = new Float32Array(JUMPERS * 3), to = new Float32Array(JUMPERS * 3), time = new Float32Array(JUMPERS).fill(-1)
  const hide = (i) => { dummy.position.set(0, -99, 0); dummy.scale.setScalar(0.0001); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix) }
  for (let i = 0; i < JUMPERS; i++) hide(i)

  return {
    mesh,
    /** 빈 자리가 없으면 조용히 건너뛴다: 화면에 보이는 수의 상한이 된다. */
    jump(fx, fy, fz, tx, ty, tz) {
      const i = time.findIndex((value) => value < 0)
      if (i < 0) return
      from.set([fx, fy, fz], i * 3); to.set([tx, ty, tz], i * 3); time[i] = 0
    },
    update(dt, onLand) {
      for (let i = 0; i < JUMPERS; i++) {
        if (time[i] < 0) continue
        time[i] += dt / 0.62
        const t = time[i], a = i * 3
        if (t >= 1) { time[i] = -1; hide(i); onLand(to[a], to[a + 1], to[a + 2]); continue }
        dummy.position.set(from[a] + (to[a] - from[a]) * t, from[a + 1] + (to[a + 1] - from[a + 1]) * t + Math.sin(t * Math.PI) * 4.4, from[a + 2] + (to[a + 2] - from[a + 2]) * t)
        dummy.rotation.set(-0.5 - t * 6.28, 0, Math.sin(i) * 0.4)
        dummy.scale.setScalar(1 - t * 0.25)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    },
    dispose() { geometry.dispose(); mesh.dispose() },
  }
}
