/** 중계 카메라가 보는 장면: 수영장, 선수 여섯, 물보라, 시상대. 규칙은 모르고 받은 상태만 그린다. */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DynamicDrawUsage, Fog, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  NeutralToneMapping, PerspectiveCamera, PlaneGeometry, Points, Quaternion, Scene, ShaderMaterial, Vector3, WebGLRenderer, DoubleSide, Euler,
} from 'three'
import { seeded } from './arcadeStage.js'
import { buildSwimmer, LOOKS, solid, setPlain } from './swimBody.js'
import { courseX, createPool, drawFlag, LANE, laneZ, paint, TITLE, WIDTH } from './swimPool.js'
import { applyPose, mixPose, poseFor, reframe } from './swimPose.js'
import { clock, PLAYER, POOL, SWIMMERS } from './swimRules.js'

const DROPS = 420, BITS = 150, MID = laneZ(PLAYER), PODIUM = { x: 12.5, z: -2.7 }, STEPS = [[0, 0.62], [-1.05, 0.42], [1.05, 0.28]]
const clamp = (value, low, high) => Math.max(low, Math.min(high, value)), ease = (k) => { const c = clamp(k, 0, 1); return c * c * (3 - 2 * c) }

export function createSwimScene({ calm }) {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), software = /swiftshader|llvmpipe|software/i.test(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '')
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.04
  const element = renderer.domElement
  element.className = 'aq-view'; element.setAttribute('aria-hidden', 'true')
  const scene = new Scene(), camera = new PerspectiveCamera(45, 1, 0.1, 90), random = seeded(31)
  scene.background = new Color('#0a1320'); scene.fog = new Fog('#12243a', 26, 62)
  const front = new DirectionalLight('#ffffff', 2.1), back = new DirectionalLight('#bfe2ff', 1.1); front.position.set(6, 14, 9); back.position.set(-9, 8, -10)
  scene.add(new HemisphereLight('#eef7ff', '#4f97b8', 1.55), front, back)

  setPlain(software)
  const pool = createPool(scene, { software, calm }), { keep, uniforms } = pool
  const swimmers = SWIMMERS.map((one) => { const body = buildSwimmer(one.id, pool.wet); scene.add(body.root); return { body, pose: poseFor({ mode: 'stand', lane: 0, d: 0, split: null, t: 0 }, 0), from: null, blend: 1, mode: 'stand', beat: 0 } })

  /* 발밑 그림자 */
  const shade = keep(paint(64, 64, (ctx) => { const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 31); g.addColorStop(0, 'rgba(10,24,44,.55)'); g.addColorStop(1, 'rgba(10,24,44,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64) }))
  const spots = swimmers.map(() => { const mesh = pool.add(new PlaneGeometry(1, 0.8), new MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false })); mesh.rotation.x = -Math.PI / 2; mesh.visible = false; return mesh })

  /* 물보라: 물방울 뭉치를 그린 네모를 흩뿌린다 */
  const spray = keep(paint(128, 128, (ctx) => {
    for (let tile = 0; tile < 4; tile++) {
      const ox = (tile % 2) * 64 + 32, oy = Math.floor(tile / 2) * 64 + 32
      const g = ctx.createRadialGradient(ox, oy, 1, ox, oy, 22); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(ox - 32, oy - 32, 64, 64)
      for (let i = 0; i < 34; i++) { const a = random() * 6.283, r = random() ** 0.7 * 27; ctx.fillStyle = `rgba(255,255,255,${0.5 + random() * 0.5})`; ctx.beginPath(); ctx.arc(ox + Math.cos(a) * r, oy + Math.sin(a) * r, 0.7 + random() * 2.4 * (1 - r / 40), 0, 7); ctx.fill() }
    }
  }))
  const drops = { at: new Float32Array(DROPS * 3), look: new Float32Array(DROPS * 3), v: new Float32Array(DROPS * 3), life: new Float32Array(DROPS), span: new Float32Array(DROPS), size: new Float32Array(DROPS), next: 0 }
  const cloud = keep(new BufferGeometry()); cloud.setAttribute('position', new BufferAttribute(drops.at, 3).setUsage(DynamicDrawUsage)); cloud.setAttribute('look', new BufferAttribute(drops.look, 3).setUsage(DynamicDrawUsage))
  const dropPaint = keep(new ShaderMaterial({
    uniforms: { map: { value: spray }, scale: { value: 400 } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec3 look; uniform float scale; varying vec2 kind; void main() { kind = look.yz; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = min(220., look.x * scale / -p.z); }',
    fragmentShader: 'uniform sampler2D map; varying vec2 kind; void main() { vec2 c = (gl_PointCoord + vec2(mod(kind.y, 2.), floor(kind.y / 2.))) * .5; float a = texture2D(map, vec2(c.x, 1. - c.y)).a * kind.x; if (a < .01) discard; gl_FragColor = vec4(vec3(.93, .98, 1.), a); }',
  }))
  const mist = new Points(cloud, dropPaint); mist.frustumCulled = false; mist.renderOrder = 5; scene.add(mist)
  function splash(x, y, z, count, power, size, drift = 0) {
    const many = software ? Math.ceil(count * 0.4) : calm ? Math.ceil(count * 0.5) : count
    for (let n = 0; n < many; n++) {
      const i = drops.next = (drops.next + 1) % DROPS, a = random() * 6.283, out = power * (0.25 + random() * 0.6)
      drops.at.set([x + (random() - 0.5) * size, y, z + (random() - 0.5) * size], i * 3)
      drops.v.set([Math.cos(a) * out * 0.6 + drift * (0.4 + random() * 0.5), power * (0.55 + random() * 0.95), Math.sin(a) * out * 0.6], i * 3)
      drops.span[i] = drops.life[i] = 0.32 + random() * 0.42 * Math.min(1.7, power * 0.5 + 0.3); drops.size[i] = size * (0.45 + random() * 0.85); drops.look[i * 3 + 2] = Math.floor(random() * 4)
    }
  }
  let ring = 0
  const ripple = (x, z, power) => { uniforms.rings.value[ring = (ring + 1) % 4].set(x, z, 0, power) }

  /* 세계기록 선에 붙는 꼬리표 */
  let recordText = ''
  const recordMap = keep(paint(256, 72, (ctx, w, h) => { ctx.fillStyle = '#f6c12f'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#0a1f44'; ctx.font = `52px ${TITLE}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(recordText, w / 2, h / 2 + 3) })); pool.text.push(recordMap)
  const recordTag = pool.add(new PlaneGeometry(1.05, 0.3), new MeshBasicMaterial({ map: recordMap, transparent: true })); recordTag.rotation.order = 'YXZ'; recordTag.visible = false

  /* 시상대 */
  const stageParts = [], medals = []
  const lay = (geometry, material, x, y, z) => { const mesh = pool.add(geometry, material, x, y, z); mesh.visible = false; stageParts.push(mesh); return mesh }
  STEPS.forEach(([x, high], i) => {
    lay(new BoxGeometry(1.03, high, 0.95), solid({ color: '#f2f6f9', roughness: 0.4 }), PODIUM.x + x, 0.12 + high / 2, PODIUM.z)
    lay(new BoxGeometry(1.035, 0.07, 0.955), solid({ color: ['#e8b32a', '#b9c3cc', '#b9743c'][i], roughness: 0.3, metalness: 0.5 }), PODIUM.x + x, 0.12 + high - 0.034, PODIUM.z)
    const number = keep(paint(96, 96, (ctx) => { ctx.fillStyle = '#10264a'; ctx.font = `92px ${TITLE}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(i + 1, 48, 53) })); pool.text.push(number)
    lay(new PlaneGeometry(0.26, 0.26), new MeshBasicMaterial({ map: number, transparent: true }), PODIUM.x + x, 0.12 + high / 2 - 0.03, PODIUM.z + 0.48)
  })
  const gold = ['#f0b92c', '#d3dbe2', '#c9803f'].map((color) => keep(solid({ color, roughness: 0.3, metalness: 0.25, emissive: color, emissiveIntensity: 0.3 }))), ribbon = keep(solid({ color: '#1a4fb0', roughness: 0.7, side: DoubleSide }))
  const coin = keep(new CylinderGeometry(0.066, 0.066, 0.014, 32)), band = keep(new PlaneGeometry(0.03, 1)), upward = new Vector3(0, 1, 0)
  const flags = STEPS.map(([x]) => ({ x, mesh: lay(new PlaneGeometry(1.25, 0.84, 10, 1), new MeshBasicMaterial({ side: DoubleSide }), PODIUM.x + x * 1.25, 3, PODIUM.z - 1.5), map: null, id: null }))
  const paper = new InstancedMesh(keep(new PlaneGeometry(0.075, 0.045)), keep(new MeshBasicMaterial({ side: DoubleSide })), BITS), bits = Array.from({ length: BITS }, (_, i) => { paper.setColorAt(i, new Color(['#f6c12f', '#ffffff', '#e2465c', '#1a63c4', '#1f9a58'][i % 5])); return [(random() - 0.5) * 5.5, random() * 5, (random() - 0.35) * 3, random() * 6, 0.5 + random() * 0.5] })
  paper.visible = false; paper.frustumCulled = false; scene.add(paper)
  let crowned = ''
  function crown(order) {
    const id = order?.slice(0, 3).join() ?? ''
    if (id === crowned) return
    crowned = id
    for (const one of medals.splice(0)) one.removeFromParent()
    for (const part of stageParts) part.visible = Boolean(id)
    paper.visible = Boolean(id) && !calm
    if (!id) return
    order.slice(0, 3).forEach((lane, place) => {
      // 우승자는 메달을 얼굴 옆으로 들어 보이고, 나머지는 목에 걸고 있다. 끈은 목에서 메달까지 곧게 잇는다.
      const chest = swimmers[lane].body.joint.chest, medal = new Mesh(coin, gold[place]), at = place ? [0, 0.0, 0.182] : [0.285, 0.375, 0.37]
      medal.position.set(...at); medal.rotation.x = Math.PI / 2 - (place ? 0.1 : 0); chest.add(medal); medals.push(medal)
      for (const side of [-1, 1]) {
        const strap = new Mesh(band, ribbon), from = new Vector3(0.08 * side, 0.2, 0.085), to = new Vector3(at[0] + 0.012 * side, at[1] + (place ? 0.06 : -0.04), at[2] - 0.004), way = to.clone().sub(from)
        strap.scale.y = way.length(); strap.position.copy(from).addScaledVector(way, 0.5); strap.quaternion.setFromUnitVectors(upward, way.normalize()); chest.add(strap); medals.push(strap)
      }
      const flag = flags[place]; flag.map?.dispose(); flag.id = SWIMMERS[lane].id; flag.map = paint(256, 172, (ctx, w, h) => drawFlag(ctx, flag.id, 0, 0, w, h)); flag.mesh.material.map = flag.map; flag.mesh.material.needsUpdate = true
    })
  }

  let size = { width: 1, height: 1, tall: true }, now = 0, shot = '', podiumAt = 0
  const eye = new Vector3(), look = new Vector3(), wantEye = new Vector3(), wantLook = new Vector3(), matrix = new Matrix4(), quaternion = new Quaternion(), euler = new Euler(), place = new Vector3(), one1 = new Vector3(1, 1, 1)
  function frame({ width, height, dpr }) {
    size = { width, height, tall: width / height < 0.95 }
    renderer.setPixelRatio(software ? 0.36 : Math.min(1.75, dpr)); renderer.setSize(width, height)
    camera.aspect = width / height; dropPaint.uniforms.scale.value = element.height * 1.1
  }

  /** 카메라 자리. 헤엄치는 동안에는 언제나 등 뒤에서 따라가 왼팔이 화면 왼쪽에 있다. */
  function aim(name, me, x, k) {
    const { tall, width, height } = size, way = me.d < POOL ? 1 : -1, slim = width / height
    let fov = tall ? 50 : 38, shiftX = 0, shiftY = 0
    if (name.startsWith('menu')) {
      // 첫 화면은 물이 주인공: 수면 바로 위 앞쪽, 비스듬한 위, 뒤쪽 옆을 번갈아 잡는다.
      const drift = calm ? 0 : k * 0.09
      if (name === 'menu0') { wantEye.set(x + 2.75 - drift, 0.62, MID + 0.8); wantLook.set(x + 0.45, 0.08, MID - 0.05); fov = tall ? 43 : 36 } else if (name === 'menu1') { wantEye.set(x + 1.5, 2.0 - drift * 0.6, MID + 2.6); wantLook.set(x + 0.15, 0, MID - 0.1); fov = tall ? 47 : 38 } else { wantEye.set(x - 1.5 + drift, 0.85, MID - 1.7); wantLook.set(x + 0.35, 0.05, MID); fov = tall ? 48 : 40 }
      if (tall) shiftY = 0.24; else shiftX = -0.2
    } else if (name === 'intro') {
      wantEye.set(1.3 - k * 0.12, 1.75, MID + 0.45); wantLook.set(-1.62, tall ? 1.42 : 1.56, MID + (tall ? 0.07 : 0.1)); fov = tall ? 38 : 28; shiftY = tall ? 0.03 : 0
    } else if (name === 'set') {
      wantEye.set(4.62 - Math.min(k, 3) * 0.1, tall ? 2.0 : 1.75, MID + 1.05); wantLook.set(tall ? 0.6 : 0.4, 0.8, MID + (tall ? 0.1 : 0.5)); fov = tall ? 53 : 45; shiftY = tall ? 0.06 : 0
    } else if (name === 'chase') {
      const near = clamp((way > 0 ? POOL - x : x) / 5, 0, 1), far = tall ? 4.9 : 5.6
      wantEye.set(x - way * (far + (1 - near) * 0.5), (tall ? 6.2 : 3.3) + (1 - near) * 0.5, MID + (WIDTH / 2 - MID) * 0.12); wantLook.set(x + way * (tall ? 0.75 : 2.1), -0.1, MID + (WIDTH / 2 - MID) * 0.1)
      fov = tall ? clamp(34 / slim, 44, 66) : 43; shiftY = tall ? 0.03 : 0.04
    } else if (name === 'turn') {
      wantEye.set(POOL + 1.5 - k * 0.3, 2.35, MID + 2.7); wantLook.set(POOL - 1.6 - k * 0.7, -0.2, MID - 0.1); fov = tall ? 52 : 38; shiftY = 0.08
    } else if (name === 'result') {
      wantEye.set(4.6, 2.1, MID + 1.9); wantLook.set(0.7, 0.35, MID - 0.25); fov = tall ? 46 : 40
      if (tall) shiftY = 0.25; else shiftX = -0.2
    } else if (name === 'wall') {
      wantEye.set(4.6 - k * 0.25, 1.75, MID + 3 - k * 0.2); wantLook.set(0.9, 0.1, MID); fov = tall ? 44 : 34; shiftY = 0.05
    } else if (name === 'replay') {
      wantEye.set(4.3 - k * 0.55, 3.3 - k * 0.3, MID + (tall ? 0.6 : 1.4)); wantLook.set(1.15, -0.1, MID); fov = tall ? 52 : 40; shiftY = tall ? 0.02 : 0
    } else {
      const drift = calm ? 0 : Math.sin(k * 0.3) * 0.7
      wantEye.set(PODIUM.x + drift, 1.85, PODIUM.z + 6.4); wantLook.set(PODIUM.x, tall ? 1.95 : 1.98, PODIUM.z); fov = tall ? clamp((Math.atan(0.255 / slim) * 360) / Math.PI, 26, 60) : 30
      if (tall) shiftY = 0.245; else shiftX = height < 480 ? -0.27 : -0.19
    }
    if (!tall && height < 480 && !/^(menu|intro|podium|result)/.test(name)) shiftY += 0.13 // 낮은 가로 화면에서는 단추 위로 선수를 올린다
    return [fov, shiftX, shiftY]
  }

  return {
    element, software, frame,
    lost: () => renderer.getContext().isContextLost(),
    record(time) { recordText = `WR ${clock(time)}`; recordMap.redraw() },
    /**
     * racers: 그릴 선수 상태, dt: 이 장면에서 흐른 시간(느린 화면이면 짧다), name: 카메라, k: 그 카메라로 바뀐 뒤 흐른 시간
     * recordAt: 기록 선의 거리(없으면 null), live: 등수 꼬리표를 보일지, order: 등수대로 선 레인
     */
    shoot({ racers, dt, name, k, recordAt = null, live = false, order = [], podium = null, winner = null }) {
      now += dt; uniforms.now.value = now
      const fresh = shot !== name; if (fresh) { shot = name; if (name === 'podium') podiumAt = now }
      crown(podium)
      const close = Boolean(podium) || name === 'intro'; if (fresh) pool.hush(close || name === 'set')
      racers.forEach((state, lane) => {
        const it = swimmers[lane], { body } = it, stand = podium?.indexOf(lane) ?? -1
        body.root.visible = !podium || (stand >= 0 && stand < 3); spots[lane].visible = false
        if (podium) {
          if (stand < 0 || stand > 2) { uniforms.swimmers.value[lane].set(-9, 1, 0, 0); return }
          const [px, high] = STEPS[stand]; body.dress(true)
          applyPose(body, poseFor({ ...state, mode: 'stand', t: now }, now, { yaw: 0, ground: 0.12 + high, manner: ['hero', 'hip', 'wave'][stand], hop: calm ? 0 : 1 }), PODIUM.x + px, PODIUM.z)
          uniforms.swimmers.value[lane].set(-9, 1, 0, 0); it.mode = ''
          return
        }
        body.dress(close)
        const waiting = state.mode === 'stand', x = waiting ? -1.62 : courseX(state.d) - (state.mode === 'block' ? 0.2 : 0), z = laneZ(lane), way = state.split === null ? 1 : -1
        const goal = poseFor(state, now, waiting ? { ground: 0.12, manner: lane % 2 ? 'hip' : 'wave' } : { cheer: winner === lane ? 1 : 0, face: 1.25 })
        if (it.mode !== state.mode) {
          const turned = it.mode === 'turn' && state.mode === 'under'
          it.from = turned ? reframe(it.pose) : { ...it.pose }; it.blend = !it.mode || (fresh && name === 'replay') || Math.abs(goal.yaw - it.from.yaw) > 2 ? 1 : 0
          it.span = { flight: 0.1, turn: 0.12, swim: 0.3, done: 0.22, block: 0.5 }[state.mode] ?? 0.18; it.mode = state.mode; it.beat = Math.floor(state.phase / Math.PI)
          if (dt > 0 && dt < 0.2) {
            if (state.mode === 'under' && !turned) { splash(x + 0.6, 0.05, z, 58, 3.5, 0.6, 1.4); splash(x + 0.2, 0.02, z, 26, 2, 0.8); ripple(x + 0.5, z, 1) } else if (state.mode === 'turn') { splash(x + 0.4, 0.02, z, 16, 2, 0.36); ripple(x + 0.3, z, 0.8) } else if (state.mode === 'done') { splash(1, 0.04, z, 22, 2.1, 0.32); ripple(0.9, z, 0.9) } else if (state.mode === 'swim') ripple(x, z, 0.5)
          }
        }
        if (it.blend < 1) { it.blend = Math.min(1, it.blend + dt / it.span); mixPose(it.from, goal, ease(it.blend), it.pose) } else Object.assign(it.pose, goal)
        applyPose(body, it.pose, x, z)
        if (waiting) { spots[lane].visible = true; spots[lane].position.set(x, 0.126, z) }
        const swimming = state.mode === 'swim', force = swimming ? clamp(state.v / 2.3, 0.25, 1.2) * (state.spurting ? 1.25 : 1) : 0
        uniforms.swimmers.value[lane].set(x, way, swimming ? force : state.mode === 'under' ? 0.12 : 0, 0)
        if (swimming && dt > 0) {
          const beat = Math.floor(state.phase / Math.PI - 0.22)
          if (beat !== it.beat) { it.beat = beat; const side = beat % 2 ? 1 : -1; splash(x + way * 0.95, 0.03, z + side * way * -0.2, state.spurting ? 13 : 9, 1.25, 0.3, way * 0.5) } // 손이 물에 들어가는 자리
          it.spray = (it.spray ?? 0) + dt * (state.spurting ? 80 : 48) * force
          for (; it.spray >= 1; it.spray--) splash(x - way * (0.72 + random() * 0.25), 0.03, z + (random() - 0.5) * 0.25, 1, 1.5, 0.34, -way * 0.2)
          if (random() < dt * 14) splash(x + way * 0.62, 0.03, z + (random() < 0.5 ? -0.17 : 0.17), 1, 0.7, 0.17, way * 0.8)
        }
      })

      const me = racers[PLAYER], x = courseX(me.d), [fov, shiftX, shiftY] = aim(name, me, x, k)
      // 방송처럼 장면이 바뀔 때는 자르고, 같은 카메라 안에서만 부드럽게 따라간다.
      const follow = fresh ? 1 : name === 'chase' ? 1 - Math.exp(-dt * 9) : 1
      eye.lerp(wantEye, follow); look.lerp(wantLook, follow)
      camera.position.copy(eye); camera.lookAt(look); camera.fov = fov
      if (shiftX || shiftY) camera.setViewOffset(size.width, size.height, shiftX * size.width, shiftY * size.height, size.width, size.height); else camera.clearViewOffset()
      camera.updateProjectionMatrix()

      const lineX = recordAt === null || recordAt >= 50 ? -9 : courseX(recordAt) + (recordAt < POOL ? 0.86 : -0.86)
      uniforms.record.value = lineX; recordTag.visible = lineX > 0 && live && name === 'chase'
      const way = me.d < POOL ? 1 : -1
      if (recordTag.visible) { recordTag.position.set(lineX, 0.1, MID + way * LANE * 0.5); recordTag.rotation.set(-Math.PI / 2, (-way * Math.PI) / 2, 0) }
      pool.plates.forEach(({ mesh, rank }, lane) => {
        const state = racers[lane], show = live && !podium && ['swim', 'under'].includes(state.mode) && name === 'chase' && lane !== PLAYER
        mesh.material.opacity = clamp(mesh.material.opacity + (show ? dt * 3 : -dt * 6), 0, 0.92); mesh.visible = mesh.material.opacity > 0.02 && name === 'chase'
        if (!mesh.visible) return
        const heading = state.d < POOL ? 1 : -1; rank(order.indexOf(lane) + 1 || lane + 1)
        mesh.position.set(courseX(state.d) - heading * 1.75, 0.09, laneZ(lane)); mesh.rotation.y = (-way * Math.PI) / 2
      })

      for (const ringed of uniforms.rings.value) if (ringed.w > 0) { ringed.z += dt; if (ringed.z > 3) ringed.w = 0 }
      for (let i = 0; i < DROPS; i++) {
        if (drops.life[i] <= 0) { drops.look[i * 3 + 1] = 0; drops.look[i * 3] = 0; continue }
        drops.life[i] -= dt; drops.v[i * 3 + 1] -= 9 * dt
        for (let c = 0; c < 3; c++) drops.at[i * 3 + c] += drops.v[i * 3 + c] * dt
        if (drops.at[i * 3 + 1] < -0.03) drops.life[i] = 0
        const age = 1 - Math.max(0, drops.life[i]) / drops.span[i]
        drops.look[i * 3] = drops.size[i] * (0.55 + age * 0.75); drops.look[i * 3 + 1] = Math.min(1, age * 9) * (1 - age) ** 0.8
      }
      cloud.attributes.position.needsUpdate = true; cloud.attributes.look.needsUpdate = true

      if (podium) {
        const up = ease((now - podiumAt - 0.4) / 2.6)
        flags.forEach(({ mesh }, i) => { mesh.position.y = 1.4 + up * [1.85, 1.35, 1.2][i]; const at = mesh.geometry.attributes.position; for (let v = 0; v < at.count; v++) at.setZ(v, Math.sin(at.getX(v) * 5 - now * 3) * 0.05); at.needsUpdate = true })
        if (paper.visible) { bits.forEach(([bx, by, bz, spin, fall], i) => { const y = 5 - ((by + now * fall) % 5); paper.setMatrixAt(i, matrix.compose(place.set(PODIUM.x + bx + Math.sin(now + spin) * 0.2, y, PODIUM.z + bz), quaternion.setFromEuler(euler.set(now * 3 * fall + spin, now * 2 + spin, 0)), one1)) }); paper.instanceMatrix.needsUpdate = true }
      }
      renderer.render(scene, camera)
    },
    /** 첫 화면이 도는 동안 트레이닝복을 한 벌씩 미리 짓는다. */
    prepare: () => swimmers.some(({ body }) => body.sew()),
    rewrite: () => pool.rewrite(),
    /** 메뉴와 순위표에 쓰는 국기 그림 */
    flagUrls: () => Object.fromEntries(Object.keys(LOOKS).map((id) => { const map = paint(96, 64, (ctx, w, h) => drawFlag(ctx, id, 0, 0, w, h)), url = map.image.toDataURL(); map.dispose(); return [id, url] })),
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, programs: renderer.info.programs.length, software }),
    dispose() { crown(null); for (const flag of flags) flag.map?.dispose(); for (const { body } of swimmers) body.dispose(); paper.dispose(); pool.dispose(); renderer.dispose(); renderer.forceContextLoss() },
  }
}
