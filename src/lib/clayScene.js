/** 점토 촬영장. 규칙(defense)은 읽기만 하고, 부를 때마다 한 장을 찍는다. */
import {
  Color, DirectionalLight, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, Plane, PlaneGeometry,
  Quaternion, Raycaster, RepeatWrapping, Scene, SpotLight, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { canvasOf, seeded } from './arcadeStage.js'
import { clayMaterial, fingerprintTexture, lump } from './clayKit.js'
import { benchTexture, buildGround } from './clayGround.js'
import * as models from './clayModels.js'
import { CELL, COLS, ENEMIES, METEOR, PATH, PATH_CELLS, ROWS, TOWERS, TOWER_ORDER, statsOf } from './clayRules.js'

const PUPPET = { basic: 0.4, fast: 0.35, tank: 0.5, swarm: 0.31, dart: 0.34, brute: 0.58, splitter: 0.42, mini: 0.27, boss: 0.78 }
export const JELLY_TINT = { basic: '#7fbf3f', fast: '#3f9bd0', tank: '#a8612c', swarm: '#f0b91f', dart: '#e8562a', brute: '#6e6a78', splitter: '#e2609b', mini: '#f08db4', boss: '#7d4aa8' }
const BOSS_TINT = ['#e5558f', '#c8302a', '#7d4aa8', '#5a1c26']
const SHOT = { arrow: { r: 0.028, long: 0.36, tint: '#d9a868' }, sniper: { r: 0.04, long: 0.5, tint: '#c9404a' }, frost: { ball: 0.11, tint: '#dff4f7' }, cannon: { ball: 0.16, tint: '#4a3a3a' } }
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
export const tintOf = (enemy) => (enemy.type === 'boss' ? BOSS_TINT[enemy.boss] : JELLY_TINT[enemy.type])

const matrix = new Matrix4(), spot = new Vector3(), turn = new Quaternion(), size = new Vector3(), shade = new Color(), UP = new Vector3(0, 1, 0), roll = new Quaternion(), FRONT = new Vector3(0, 0, 1)

/** 같은 모형 여럿을 한 번에 그린다. */
class Crowd {
  constructor(scene, geometry, material, cap, { cast = true } = {}) {
    this.mesh = new InstancedMesh(geometry, material, cap); this.cap = cap; this.n = 0
    this.mesh.castShadow = cast; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false
    this.mesh.setColorAt(0, shade.set('#ffffff'))
    scene.add(this.mesh)
  }

  begin() { this.n = 0 }

  add(x, y, z, sx, sy = sx, sz = sx, yaw = 0, tint = null, quaternion = null) {
    if (this.n >= this.cap) return
    matrix.compose(spot.set(x, y, z), quaternion ?? turn.setFromAxisAngle(UP, yaw), size.set(sx, sy, sz))
    this.mesh.setMatrixAt(this.n, matrix); this.mesh.setColorAt(this.n, tint ?? shade.set('#ffffff')); this.n++
  }

  end() {
    this.mesh.count = this.n; this.mesh.visible = this.n > 0
    if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true }
  }
}

export function createClayScene({ calm }) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  const info = renderer.getContext().getExtension('WEBGL_debug_renderer_info')
  const software = /swiftshader|llvmpipe|software/i.test(info ? renderer.getContext().getParameter(info.UNMASKED_RENDERER_WEBGL) : '')
  renderer.shadowMap.enabled = !software; renderer.shadowMap.type = PCFShadowMap
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.02
  renderer.setClearColor('#1d110c', 1)
  const element = renderer.domElement
  element.className = 'td-canvas'; element.setAttribute('aria-hidden', 'true')

  const prints = fingerprintTexture()
  const puppetClay = clayMaterial(prints, { boils: true, scale: 0.42, depth: 0.8 }), setClay = clayMaterial(prints, { boils: false, scale: 0.8, depth: 0.95 }), towerClay = clayMaterial(prints, { boils: true, scale: 1.25, depth: 1 })

  const scene = new Scene(), camera = new PerspectiveCamera(20, 1, 5, 90)
  const key = new SpotLight('#ffe9cc', 1500, 0, 0.42, 0.75, 2), fill = new HemisphereLight('#d3d9e6', '#8a5a3c', 1.05), rim = new DirectionalLight('#9fc3ff', 0.55)
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03
  key.shadow.camera.near = 8; key.shadow.camera.far = 40
  rim.position.set(6, 5, -9)
  scene.add(key, key.target, fill, rim)

  const bench = new Mesh(new PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: benchTexture(software ? 256 : 512), roughness: 0.7 }))
  bench.material.map.wrapS = bench.material.map.wrapT = RepeatWrapping; bench.material.map.repeat.set(5, 5)
  bench.position.y = -0.34; bench.receiveShadow = true
  scene.add(bench)
  const groundKit = buildGround(software ? 26 : 48), ground = new Mesh(groundKit.geometry, groundKit.material)
  ground.receiveShadow = true; ground.matrixAutoUpdate = false
  scene.add(ground)

  /* 세로 화면은 칸 그대로, 가로 화면은 판을 옆으로 눕혀(x와 y를 바꿔) 크게 쓴다. */
  let wide = false, pixels = { width: 1, height: 1 }
  const X = (x, y) => (wide ? y / CELL - ROWS / 2 : x / CELL - COLS / 2)
  const Z = (x, y) => (wide ? x / CELL - COLS / 2 : y / CELL - ROWS / 2)
  const floor = (x, y) => groundKit.heightAt(x / CELL, y / CELL)
  const yawOf = (dx, dy) => { const [wx, wz] = wide ? [dy, dx] : [dx, dy]; return wz < -0.6 ? 2.35 : Math.atan2(wx, wz + 0.85) }

  const crowd = (geometry, material, cap, options) => new Crowd(scene, geometry, material, cap, options)
  const jellies = Object.fromEntries(Object.keys(ENEMIES).filter((type) => type !== 'boss').map((type) => [type, crowd(models.enemyModel(type), puppetClay, 70)]))
  const bosses = [0, 1, 2, 3].map((i) => crowd(models.bossModel(i), puppetClay, 3))
  const towers = Object.fromEntries(TOWER_ORDER.map((name) => [name, [0, 1, 2].map((level) => { const { body, head } = models.towerModel(name, level); return { body: crowd(body, towerClay, 66), head: crowd(head, towerClay, 66) } })]))
  const bits = {
    pellet: crowd(models.pellet(), setClay, 260), pancake: crowd(models.pancake(), setClay, 60), stick: crowd(models.stick(), setClay, 90), boulder: crowd(models.boulder(), puppetClay, 3),
    ice: crowd(models.iceShell(), puppetClay, 80), swirl: crowd(models.swirl(), puppetClay, 80), bolt: crowd(models.boltPlate(), puppetClay, 4),
    bar: crowd(lump({ size: [0.5, 0.5, 0.5], square: [2.4, 6], tint: '#ffffff', detail: 0.5, dents: 1, dent: 0.03, rough: 0.02, shade: 0 }), setClay, 150, { cast: false }), spot: crowd(models.button(), setClay, 66, { cast: false }),
  }
  const everyone = [...Object.values(jellies), ...bosses, ...Object.values(towers).flatMap((levels) => levels.flatMap(({ body, head }) => [body, head])), ...Object.values(bits)]

  /* ── 움직이지 않는 촬영장 ── */
  const props = [], random = seeded(31)
  const prop = (geometry, material = setClay) => { const mesh = new Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); props.push(mesh); return mesh }
  const houses = [models.house('#f1dcb8', '#c9404a', '#e36a5c', 201), models.house('#cfe0e0', '#e2762f', '#f2b632', 211), models.house('#f3d9c9', '#3f7fa8', '#7cc7e8', 221)].map((geometry) => prop(geometry))
  const trees = [['#4f8a3c', '#7fae4a', 231], ['#3f7a52', '#6fa86a', 241], ['#7a9a34', '#a9c24a', 251]].map(([a, b, s]) => prop(models.tree(a, b, s)))
  const tub = prop(models.tub()), knife = prop(models.tool()), pin = prop(models.rollingPin())
  const balls = ['#c9404a', '#f2b632', '#3f9bd0', '#7d4aa8'].map((tint, i) => prop(lump({ size: [0.42 - i * 0.03, 0.34, 0.4], tint, seed: 261 + i, dents: 4, dent: 0.14 })))
  const stones = crowd(models.pebble(), setClay, 150), flowers = crowd(models.flower(), setClay, 40)

  function dress() {
    const put = (mesh, x, y, yaw, scale = 1, lift = 0) => { mesh.position.set(X(x * CELL, y * CELL), lift, Z(x * CELL, y * CELL)); mesh.rotation.y = yaw; mesh.scale.setScalar(scale) }
    ground.matrix.set(...(wide ? [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0] : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]), 0, 0, 0, 1)
    ground.matrixWorldNeedsUpdate = true
    // 마을은 길 끝에, 점토 통은 길 처음에
    put(houses[0], 2.75, 12.95, -0.25, 1.15, -0.3); put(houses[1], 0.15, 13.05, 0.35, 1.05, -0.3); put(houses[2], 4.15, 13.15, -0.1, 0.95, -0.3)
    put(trees[0], 5.35, 13.05, 0, 0.95, -0.32); put(trees[1], 9.3, -0.95, 1, 1.05, -0.32); put(trees[2], 6.35, 13.2, 2, 0.75, -0.32)
    put(tub, wide ? -1.15 : 0.35, wide ? -1.25 : -1.3, 0.4, 0.95, -0.34); put(knife, wide ? -1.5 : 5.2, wide ? 6 : -1.4, wide ? 1.25 : 1.35, 0.95, -0.34)
    put(pin, wide ? 11.5 : 7.6, wide ? 3.4 : 14.6, wide ? 0.06 : -0.12, 1, -0.34)
    balls.forEach((ball, i) => put(ball, wide ? -1.25 + (i % 2) * 0.25 : 7.4 + (i % 2) * 0.75 + i * 0.2, wide ? 8.6 + i * 0.85 : -1.2 - (i % 2) * 0.5, i, 0.85, -0.1))
    // 길가에 눌러 박은 조약돌
    const pick = seeded(9)
    stones.begin(); flowers.begin()
    for (let i = 0; i < PATH.length - 1; i++) {
      const a = PATH[i], b = PATH[i + 1], length = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / length, uy = (b.y - a.y) / length
      for (let d = 14; d < length; d += 26 + pick() * 26) for (const side of [-1, 1]) {
        const x = a.x + ux * d - uy * side * (0.55 + pick() * 0.05) * CELL, y = a.y + uy * d + ux * side * (0.55 + pick() * 0.05) * CELL
        if (pick() < 0.45 || x < -8 || y < -8 || x > COLS * CELL + 8 || y > ROWS * CELL + 8 || PATH_CELLS.has(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`)) continue
        const r = 0.045 + pick() * 0.04
        stones.add(X(x, y), floor(x, y) + r * 0.3, Z(x, y), r, r, r, pick() * 6, shade.set(['#cfc2ae', '#a99b8a', '#e3d6bf', '#8f8780'][Math.floor(pick() * 4)]))
      }
    }
    for (let i = 0; i < 34; i++) {
      const col = Math.floor(pick() * COLS), row = Math.floor(pick() * ROWS), x = (col + (pick() < 0.5 ? 0.1 : 0.9)) * CELL, y = (row + (pick() < 0.5 ? 0.14 : 0.86)) * CELL
      if (!PATH_CELLS.has(`${col},${row}`)) flowers.add(X(x, y), floor(x, y) - 0.005, Z(x, y), 0.075, 0.075, 0.075, pick() * 6, shade.set(['#f7efe0', '#f7a3c4', '#ffd76a'][Math.floor(pick() * 3)]))
    }
    stones.end(); flowers.end()
  }

  /* ── 카메라: 판이 안전 영역에 꽉 차도록 맞춘다 ── */
  const corner = new Vector3(), shift = new Vector2()
  function frame({ width, height, dpr, safe, wide: nextWide }) {
    pixels = { width, height }
    renderer.setPixelRatio(software ? 0.5 : Math.min(2, dpr)); renderer.setSize(width, height)
    if (nextWide !== wide || !stones.n) { wide = nextWide; dress() }
    const halfX = (wide ? ROWS : COLS) / 2 + 0.36, halfZ = (wide ? COLS : ROWS) / 2 + 0.36, tilt = wide ? 0.66 : 0.6
    camera.aspect = width / height; camera.updateProjectionMatrix(); shift.set(0, 0)
    const fit = (distance) => {
      camera.position.set(0, Math.cos(tilt) * distance, Math.sin(tilt) * distance); camera.lookAt(0, 0, 0); camera.updateMatrixWorld()
      const box = { l: 9, r: -9, t: -9, b: 9 }
      for (const x of [-halfX, halfX]) for (const z of [-halfZ, halfZ]) for (const y of [0, z < 0 ? 0.5 : 0]) {
        corner.set(x, y, z).project(camera)
        box.l = Math.min(box.l, corner.x); box.r = Math.max(box.r, corner.x); box.b = Math.min(box.b, corner.y); box.t = Math.max(box.t, corner.y)
      }
      return box
    }
    const wantW = ((width - safe.left - safe.right) / width) * 2, wantH = ((height - safe.top - safe.bottom) / height) * 2
    let low = 14, high = 85
    for (let i = 0; i < 22; i++) { const mid = (low + high) / 2, box = fit(mid); if (box.r - box.l > wantW || box.t - box.b > wantH) low = mid; else high = mid }
    const box = fit(high)
    // 렌즈를 옆으로 미는 방식(시프트)으로 판을 안전 영역 가운데에 놓는다.
    const dx = ((safe.left - safe.right) / width) - (box.l + box.r) / 2, dy = ((safe.bottom - safe.top) / height) - (box.b + box.t) / 2
    camera.projectionMatrix.elements[8] -= dx; camera.projectionMatrix.elements[9] -= dy
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    const reach = Math.hypot(halfX, halfZ)
    key.position.set(-reach * 1.05, 17, reach * 0.42); key.target.position.set(0.6, 0, 0.3)
    key.angle = Math.atan((reach + 3) / key.position.distanceTo(key.target.position))
    key.intensity = 4.7 * key.position.distanceToSquared(key.target.position)
  }

  const ray = new Raycaster(), table = new Plane(UP, -0.08), hit = new Vector3()
  /** 화면 좌표 → 판 위 좌표. 판 밖이면 null. */
  function pick(px, py) {
    ray.setFromCamera(shift.set((px / pixels.width) * 2 - 1, 1 - (py / pixels.height) * 2), camera)
    if (!ray.ray.intersectPlane(table, hit)) return null
    const [x, y] = wide ? [hit.z + COLS / 2, hit.x + ROWS / 2] : [hit.x + COLS / 2, hit.z + ROWS / 2]
    return x < 0 || y < 0 || x >= COLS || y >= ROWS ? null : { x: x * CELL, y: y * CELL }
  }
  function project(x, y, lift = 0) {
    corner.set(X(x, y), lift, Z(x, y)).project(camera)
    return { x: (corner.x + 1) / 2 * pixels.width, y: (1 - corner.y) / 2 * pixels.height }
  }

  /* ── 한 장 찍기 ── */
  const cool = new Color(0.8, 0.95, 1.1), frozen = new Color(0.7, 1, 1.4), pale = new Color('#fff3dc'), body = new Color()
  function poseJelly(enemy, state, now) {
    const group = enemy.type === 'boss' ? bosses[enemy.boss] : jellies[enemy.type], scale = PUPPET[enemy.type]
    const stopped = enemy.slowMul === 0, pace = enemy.type === 'boss' || enemy.type === 'brute' || enemy.type === 'tank' ? 7.2 : 10.5
    // 한 걸음마다 눌렸다가 늘어나며 튀어 오른다
    const stride = stopped ? 0.6 : now * pace * (0.55 + 0.45 * enemy.slowMul) + enemy.id * 1.7, wave = Math.sin(stride), hop = Math.max(0, wave) * (pace > 8 ? 0.17 : 0.06)
    let tall = 1 + wave * 0.13, fat = 1 - wave * 0.075
    const hurt = (state.time - enemy.hitAt) / 150
    if (hurt >= 0 && hurt < 1) { tall *= 0.68; fat *= 1.2 }
    const grow = clamp((state.time - enemy.born) / 420, 0.2, 1), k = scale * grow, x = X(enemy.x, enemy.y), z = Z(enemy.x, enemy.y), y = floor(enemy.x, enemy.y)
    const lean = Math.sin(stride * 0.5) * 0.09, dizzy = state.time < enemy.confusedUntil
    turn.setFromAxisAngle(UP, yawOf(enemy.dx, enemy.dy) + (dizzy ? now * 7 : 0)); roll.setFromAxisAngle(FRONT, lean); turn.multiply(roll)
    body.set('#ffffff')
    if (stopped) body.copy(frozen); else if (enemy.slowMul < 1) body.copy(cool)
    if (hurt >= 0 && hurt < 0.6) body.set('#ffd9c9').multiplyScalar(1.5)
    group.add(x, y + hop * scale, z, fat * k, tall * k, fat * k, 0, body, turn)
    if (stopped) bits.ice.add(x, y, z, k * 1.25, k * 1.15, k * 1.25, enemy.id)
    if (dizzy) bits.swirl.add(x, y + scale * 2.5, z, 0.26 + scale * 0.2, 0.4, 0.26 + scale * 0.2, now * 9)
    if (enemy.hp < enemy.maxHp) {
      const ratio = clamp(enemy.hp / enemy.maxHp, 0.04, 1), length = 0.3 + scale * 0.75, top = y + scale * (enemy.type === 'boss' ? 3.1 : 2.55) + 0.06
      bits.bar.add(x, top, z, length + 0.07, 0.13, 0.06, 0, body.set('#3a2420'), camera.quaternion)
      corner.set(-(length * (1 - ratio)) / 2, 0, 0.05).applyQuaternion(camera.quaternion)
      bits.bar.add(x + corner.x, top + corner.y, z + corner.z, length * ratio, 0.085, 0.06, 0, body.set(ratio > 0.5 ? '#8fcf3f' : ratio > 0.25 ? '#ffc52e' : '#ef4b3a'), camera.quaternion)
    }
  }

  function poseTower(tower, state, now, ghost = 0) {
    const { body: base, head } = towers[tower.key][tower.level], age = ghost ? 1 : (state.time - tower.born) / 340, fired = (state.time - tower.last) / 170
    const pop = age < 1 ? 1 + Math.sin(age * Math.PI * 2.5) * 0.28 * (1 - age) : 1, wide1 = age < 1 ? 2 - pop : 1
    const x = X(tower.x, tower.y), z = Z(tower.x, tower.y), y = floor(tower.x, tower.y) * 0.4 + ghost, sway = calm ? 0 : Math.sin(now * 2.1 + tower.id) * 0.012
    const heading = wide ? Math.PI / 2 - tower.aim : tower.aim, spin = tower.key === 'bolt' ? Math.sin(now * 2.2 + tower.id) * 0.5 : tower.key === 'frost' ? now * 1.4 : Math.PI / 2 - heading
    const kick = fired >= 0 && fired < 1 ? 1 - fired : 0
    if (ghost < 0) return
    base.add(x, y, z, wide1, pop, wide1, sway, ghost ? pale : null)
    head.add(x - Math.sin(spin) * kick * 0.09, y + (tower.key === 'bolt' ? kick * 0.05 : 0), z - Math.cos(spin) * kick * 0.09, wide1, pop * (1 - kick * 0.1), wide1, spin, ghost ? pale : null)
  }

  /** 점토 구슬을 둥글게 놓아 사거리를 보인다. */
  function ring(x, y, radius, tint, now) {
    const count = Math.round(radius / 3.6)
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + now * 0.12, px = x + Math.cos(a) * radius, py = y + Math.sin(a) * radius
      const inside = px > -14 && py > -14 && px < COLS * CELL + 14 && py < ROWS * CELL + 14
      if (inside) bits.pellet.add(X(px, py), floor(px, py) + 0.05, Z(px, py), 0.1, 0.085, 0.1, i, body.set(tint))
    }
  }

  const between = new Vector3(), aim = new Quaternion()
  function rod(ax, ay, az, bx, by, bz, r, tint) {
    between.set(bx - ax, by - ay, bz - az)
    const length = between.length() || 0.01
    aim.setFromUnitVectors(FRONT, between.divideScalar(length))
    bits.stick.add((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, r, r, length, 0, body.set(tint), aim)
  }

  function shoot({ state, now, boil, fx, selected, cursor, canPlace, inspect, aiming, cells }) {
    for (const group of everyone) group.begin()
    puppetClay.clay.uBoil.value = towerClay.clay.uBoil.value = calm ? 0 : boil
    for (const enemy of state.enemies) poseJelly(enemy, state, now)
    for (const tower of state.towers) poseTower(tower, state, now)
    for (const shot of state.shots) {
      const look = SHOT[shot.key], from = Math.hypot(shot.x - shot.fromX, shot.y - shot.fromY), left = Math.hypot(shot.target.x - shot.x, shot.target.y - shot.y), t = from / (from + left + 1)
      const x = X(shot.x, shot.y), z = Z(shot.x, shot.y), y = 0.85 - t * 0.45 + (shot.key === 'cannon' ? Math.sin(t * Math.PI) * 0.7 : 0)
      if (look.ball) { bits.pellet.add(x, y, z, look.ball, look.ball, look.ball, now * 8, body.set(look.tint)); continue }
      const dx = X(shot.target.x, shot.target.y) - x, dz = Z(shot.target.x, shot.target.y) - z, d = Math.hypot(dx, dz) || 1
      rod(x - (dx / d) * look.long, y + 0.06, z - (dz / d) * look.long, x, y, z, look.r, look.tint)
      bits.pellet.add(x, y, z, 0.05, 0.05, 0.05, 0, body.set('#c9404a'))
    }
    for (const meteor of state.meteors) {
      const t = (state.time - meteor.from) / METEOR.fall, h = (1 - t * t) * 7
      bits.boulder.add(X(meteor.x, meteor.y) - h * 0.25, h + 0.6, Z(meteor.x, meteor.y) - h * 0.1, 0.95, 1.15, 0.95, now * 5)
    }
    for (const item of fx) {
      const t = (now - item.at) / item.life
      if (item.kind === 'squash') { // 터지는 순간: 납작해진 인형
        const group = item.enemy.type === 'boss' ? bosses[item.enemy.boss] : jellies[item.enemy.type], k = PUPPET[item.enemy.type]
        group.add(X(item.x, item.y), floor(item.x, item.y), Z(item.x, item.y), k * (1.35 + t * 0.4), k * (0.4 - t * 0.28), k * (1.35 + t * 0.4), yawOf(item.enemy.dx, item.enemy.dy))
      } else if (item.kind === 'splat') {
        const k = item.size * (t < 0.6 ? 1 : 1 - (t - 0.6) / 0.42)
        if (t >= 0) bits.pancake.add(X(item.x, item.y), floor(item.x, item.y) + 0.03, Z(item.x, item.y), k, item.thick ?? 0.7, k * 0.94, item.turn, body.set(item.tint))
      } else if (item.kind === 'bit') bits.pellet.add(X(item.x, item.y), item.h, Z(item.x, item.y), item.size * (item.h < 0.09 ? 1.25 : 1), item.size * (item.h < 0.09 ? 0.6 : 1), item.size, item.turn, body.set(item.tint))
      else if (item.kind === 'chain') {
        let [ax, ay, az] = [X(item.x, item.y), 0.95 + item.level * 0.17, Z(item.x, item.y)]
        item.points.forEach((point, i) => {
          const bx = X(point.x, point.y), bz = Z(point.x, point.y), by = 0.4
          for (let s = 1, px = ax, py = ay, pz = az; s <= 3; s++) {
            const f = s / 3, off = s < 3 ? (random() - 0.5) * 0.5 : 0, nx = ax + (bx - ax) * f + off, ny = ay + (by - ay) * f + (s < 3 ? 0.18 : 0), nz = az + (bz - az) * f - off
            rod(px, py, pz, nx, ny, nz, 0.055 - i * 0.006, '#ffe14d'); px = nx; py = ny; pz = nz
          }
          ax = bx; ay = by; az = bz
        })
      } else if (item.kind === 'strike') bits.bolt.add(X(item.x, item.y), Math.max(0, 0.5 - t * 2) * 5, Z(item.x, item.y), 1.25, 1.25 * (t > 0.75 ? 1 - (t - 0.75) * 3 : 1), 1.25, 0.2)
      else if (item.kind === 'crater') {
        const k = t < 0.8 ? 1 : 1 - (t - 0.8) * 4.8
        bits.boulder.add(X(item.x, item.y), 0.02, Z(item.x, item.y), 1.3 * k, 0.24 * k, 1.25 * k, 1)
      }
    }
    if (selected) for (const cell of cells) bits.spot.add(X(cell.x, cell.y), floor(cell.x, cell.y) + 0.035, Z(cell.x, cell.y), 0.25, 0.2, 0.25, cell.x + cell.y, body.set('#f7e7b4'))
    if (selected && cursor) {
      const x = (cursor.col + 0.5) * CELL, y = (cursor.row + 0.5) * CELL
      ring(x, y, TOWERS[selected].levels[0].range, canPlace ? '#ffe14d' : '#ef4b3a', now)
      if (canPlace) poseTower({ key: selected, level: 0, x, y, aim: Math.PI / 2, id: 0, last: -9999 }, state, now, 0.16)
      else bits.pancake.add(X(x, y), floor(x, y) + 0.1, Z(x, y), 0.42, 0.7, 0.42, 0, body.set('#ef4b3a'))
    } else if (aiming) {
      const x = cursor ? (cursor.x ?? (cursor.col + 0.5) * CELL) : COLS * CELL / 2, y = cursor ? (cursor.y ?? (cursor.row + 0.5) * CELL) : ROWS * CELL / 2
      ring(x, y, METEOR.radius, '#ff8a3c', now); ring(x, y, METEOR.radius * 0.35, '#ff8a3c', -now)
    } else if (inspect) ring(inspect.x, inspect.y, statsOf(inspect.key, inspect.level).range, '#ffe14d', now)
    else if (cursor?.key) bits.pancake.add(X((cursor.col + 0.5) * CELL, 0) * (wide ? 0 : 1) + (wide ? X(0, (cursor.row + 0.5) * CELL) : 0), 0.14, wide ? Z((cursor.col + 0.5) * CELL, 0) : Z(0, (cursor.row + 0.5) * CELL), 0.4, 0.4, 0.4, 0, body.set('#fff3dc'))
    for (const group of everyone) group.end()
    renderer.render(scene, camera)
  }

  /** 단추에 쓸 그림을 인형으로 직접 찍어 둔다. */
  function portraits(px = 132) {
    const studio = new Scene(), lens = new PerspectiveCamera(20, 1, 1, 40), lamp = new DirectionalLight('#fff0dc', 3.4), soft = new HemisphereLight('#dfe8f5', '#a06a4a', 1.7), back = new DirectionalLight('#bcd4ff', 1.2)
    lamp.position.set(-3, 5, 4); back.position.set(4, 3, -4)
    studio.add(lamp, soft, back)
    const clear = renderer.getClearAlpha(), oldRatio = renderer.getPixelRatio(), old = renderer.getSize(new Vector2())
    renderer.setPixelRatio(1); renderer.setSize(px, px, false); renderer.setClearAlpha(0)
    const snap = (parts, tilt = 0.5) => {
      const meshes = parts.map((geometry) => new Mesh(geometry, setClay)), low = new Vector3(9, 9, 9), top = new Vector3(-9, -9, -9)
      for (const mesh of meshes) { mesh.geometry.computeBoundingBox(); low.min(mesh.geometry.boundingBox.min); top.max(mesh.geometry.boundingBox.max); studio.add(mesh) }
      const middle = low.clone().add(top).multiplyScalar(0.5), reach = Math.max(top.x - low.x, (top.y - low.y) * Math.cos(tilt) + (top.z - low.z) * Math.sin(tilt)) * 0.5, d = (reach * 1.16) / Math.tan(Math.PI / 18)
      lens.near = d * 0.2; lens.far = d * 3; lens.position.set(middle.x, middle.y + Math.sin(tilt) * d, middle.z + Math.cos(tilt) * d); lens.lookAt(middle); lens.updateProjectionMatrix()
      renderer.render(studio, lens)
      const out = canvasOf(px, px)
      out.getContext('2d').drawImage(element, 0, 0, px, px)
      for (const mesh of meshes) studio.remove(mesh)
      return out.toDataURL()
    }
    const own = (geometry) => { const url = snap([geometry], 0.12); geometry.dispose(); return url }
    const pictures = { tower: {}, jelly: {}, boss: [] }
    for (const name of TOWER_ORDER) pictures.tower[name] = [0, 1, 2].map((level) => snap([towers[name][level].body.mesh.geometry, towers[name][level].head.mesh.geometry], 0.55))
    for (const type of Object.keys(jellies)) pictures.jelly[type] = snap([jellies[type].mesh.geometry], 0.4)
    pictures.boss = bosses.map((group) => snap([group.mesh.geometry], 0.35))
    for (const [name, make] of Object.entries(models.ICONS)) pictures[name] = own(make())
    renderer.setClearAlpha(clear); renderer.setPixelRatio(oldRatio); renderer.setSize(old.x, old.y, false)
    lamp.dispose(); soft.dispose(); back.dispose()
    return pictures
  }

  return {
    element, software, frame, shoot, pick, project, portraits,
    flicker(on) { key.color.set(on ? '#fff6b0' : '#ffe9cc'); fill.intensity = on ? 0.35 : 1.05 },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, software }),
    dispose() {
      for (const group of [...everyone, stones, flowers]) { group.mesh.geometry.dispose(); group.mesh.dispose() }
      for (const mesh of props) mesh.geometry.dispose()
      bench.geometry.dispose(); bench.material.map.dispose(); bench.material.dispose(); groundKit.dispose(); ground.material.dispose()
      puppetClay.dispose(); setClay.dispose(); towerClay.dispose(); prints.dispose(); key.dispose(); renderer.dispose(); renderer.forceContextLoss()
    },
  }
}
