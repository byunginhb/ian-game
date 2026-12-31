/** 공장의 재질과 조명: 한 장의 그림책 재질, 천장등이 비친 반사, 빛 웅덩이. */
import { AdditiveBlending, BackSide, BoxGeometry, Color, DirectionalLight, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, PMREMGenerator, PlaneGeometry, Scene } from 'three'
import { canvasOf } from './arcadeStage.js'
import { CELLS, softDisc, textureOf } from './factoryTextures.js'

function glowMap() {
  const canvas = canvasOf(256, 256), ctx = canvas.getContext('2d')
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 256, 256)
  const at = (name) => [(CELLS[name] % 4) * 64, Math.floor(CELLS[name] / 4) * 64]
  let [x, y] = at('glow'); ctx.fillStyle = '#fff'; ctx.fillRect(x, y, 64, 64)
  ;[x, y] = at('lens')
  const g = ctx.createRadialGradient(x + 32, y + 32, 9, x + 32, y + 32, 23)
  g.addColorStop(0, '#3a1c00'); g.addColorStop(0.1, '#ffb648'); g.addColorStop(0.7, '#8a4408'); g.addColorStop(1, '#000')
  ctx.fillStyle = g; ctx.fillRect(x + 6, y + 6, 52, 52)
  return textureOf(canvas)
}

/** 모든 기계와 로봇이 함께 쓰는 재질. 불빛 칸은 정점 색으로 빛난다. */
export function createSteel(atlas, software) {
  const glow = glowMap()
  const shared = { vertexColors: true, map: atlas.map, emissiveMap: glow, emissive: new Color('#ffffff'), emissiveIntensity: software ? 0.9 : 1.15 }
  const material = software ? new MeshLambertMaterial(shared) : new MeshStandardMaterial({ ...shared, roughness: 1, metalness: 1, roughnessMap: atlas.orm, metalnessMap: atlas.orm, normalMap: atlas.normal })
  material.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor;') }
  material.addEventListener('dispose', () => glow.dispose())
  return material
}

/** 어두운 공장에 천장등이 줄지어 있는 작은 방을 구워, 강판에 긴 등이 비치게 한다. */
export function factoryReflection(renderer, look) {
  const room = new Scene(), box = new BoxGeometry(1, 1, 1), owned = [box]
  const add = (color, power, size, at, side) => {
    const material = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) }); if (side) material.side = side
    owned.push(material)
    const mesh = new Mesh(box, material); mesh.scale.set(...size); mesh.position.set(...at); room.add(mesh)
  }
  add(look.fog, 1.5, [40, 18, 40], [0, 3, 0], BackSide)
  add(look.ground, 0.8, [38, 0.2, 38], [0, -5, 0])
  for (const x of [-6, 6]) for (const z of [-13, -3, 7]) add(look.lamp, 11, [1.6, 0.2, 6.4], [x, 9.4, z])
  add(look.rim, 3.2, [0.3, 5, 14], [-18, 4, -4]); add(look.lamp, 2.2, [0.3, 3, 9], [18, 6, 6])
  const generator = new PMREMGenerator(renderer), target = generator.fromScene(room, 0.03)
  generator.dispose(); owned.forEach((item) => item.dispose())
  return target
}

export function createLights(look, { software, shadow }) {
  const hemi = new HemisphereLight(look.sky, look.ground, look.hemi * (software ? 1.9 : 1)), key = new DirectionalLight(look.key, look.keyPower), rim = new DirectionalLight(look.rim, look.rimPower)
  key.castShadow = shadow
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03; key.shadow.radius = 3
  Object.assign(key.shadow.camera, { left: -15, right: 15, top: 22, bottom: -14, near: 1, far: 60 })
  return {
    all: [hemi, key, key.target, rim, rim.target],
    hemi, key,
    /** front면 로봇의 얼굴 쪽에서, 아니면 등 쪽에서 비춘다. */
    follow(z, front) {
      const s = front ? -1 : 1
      key.position.set(7, front ? 12 : 19, z + 8 * s); key.target.position.set(0, 0, z - (front ? 0 : 6)); rim.position.set(-9, 8, z - 20 * s); rim.target.position.set(0, 1, z)
    },
    dispose() { key.shadow.map?.dispose() },
  }
}

/** 바닥에 눕힌 부드러운 원들. 그림자(어두움)와 조명 웅덩이(밝음)에 쓴다. */
export function createDiscs(count, color, { light = false, opacity = 0.5 } = {}) {
  const geometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), map = softDisc('rgba(255,255,255,1)', 'rgba(255,255,255,0)', light ? 0.4 : 0.6)
  const material = new MeshBasicMaterial({ color, map, transparent: true, opacity, depthWrite: false, fog: !light, ...(light ? { blending: AdditiveBlending } : {}) })
  material.polygonOffset = true; material.polygonOffsetFactor = -2; material.polygonOffsetUnits = -2
  const mesh = new InstancedMesh(geometry, material, count), matrix = new Matrix4()
  mesh.frustumCulled = false; mesh.renderOrder = light ? 2 : 1
  return {
    mesh,
    set(i, x, y, z, w, d = w) { matrix.makeScale(w, 1, d); matrix.setPosition(x, y, z); mesh.setMatrixAt(i, matrix) },
    flush(n) { mesh.count = n; mesh.instanceMatrix.needsUpdate = true },
    dispose() { geometry.dispose(); map.dispose(); material.dispose(); mesh.dispose() },
  }
}
