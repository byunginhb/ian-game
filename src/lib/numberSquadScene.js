/** 로봇 공장 무대. 규칙(run)은 numberSquad.js가 소유하고 여기서는 그리기만 한다. */
import {
  ACESFilmicToneMapping, Color, DoubleSide, DynamicDrawUsage, Fog, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial,
  Object3D, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, Scene, Sprite, SpriteMaterial, Vector3, WebGLRenderer,
} from 'three'
import { prefersCalm } from './arcadeStage.js'
import { hazardX, opIsGain, opLabel, packLabel, TRACK_HALF } from './numberSquad.js'
import { backdropTexture, beltTexture, boardSheet, createAtlas, floorTexture } from './factoryTextures.js'
import { createDiscs, createLights, createSteel, factoryReflection } from './factoryLight.js'
import { createCrew, scrapGeometry, wholeGeometry } from './factoryRobot.js'
import { ARM_COUNT, createArms } from './factoryArms.js'
import { boardQuad, frameGeometry, LANE, machineGeometry, nutGeometry, packerGeometry, pressGeometry, pressRailGeometry, railGeometry, toolGeometry } from './factoryMachines.js'
import { BAY, createHall, HALLS } from './factoryHalls.js'
import { BOSS_SPRAY, buildBoss } from './factoryBosses.js'
import { part, plate, weld } from './factoryParts.js'
import { createJumpers, createParticles } from './numberSquadFx.js'
import { createSign } from './factorySign.js'

const SPARK = ['#fff6d8', '#ffd27a', '#ff9a3c'], BAD = ['#ff5a3c', '#6b6660', '#ffb347'], NUTS = ['#ffd98a', '#f0b63c'], SMOKE = ['#6d6a68', '#8a8784', '#55524f']
const BUILD = 0.78, LEAVERS = 14, GREEN = new Color('#5fe07a'), RED = new Color('#ff3a1c'), OFF = new Color('#4a1510')
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const { sin, cos, abs, floor, ceil, random, PI } = Math

export function createSquadScene(canvas) {
  const coarse = window.matchMedia('(pointer: coarse)').matches, calm = prefersCalm(), deviceRatio = window.devicePixelRatio || 1
  // 고해상도 화면은 픽셀 밀도가 계단 현상을 가려 주므로 MSAA 비용을 아낀다.
  const renderer = new WebGLRenderer({ canvas, antialias: deviceRatio < 2, powerPreference: 'high-performance' })
  // GPU 없이 CPU로 그리는 환경은 반사 재질과 그림자를 빼고 가볍게 시작한다.
  const debug = renderer.getContext().getExtension('WEBGL_debug_renderer_info')
  const software = /swiftshader|llvmpipe|software/i.test(debug ? renderer.getContext().getParameter(debug.UNMASKED_RENDERER_WEBGL) : '')
  const shadow = !coarse && !software, cap = software ? 40 : coarse ? 90 : 200
  let pixelRatio = software ? 0.4 : Math.min(deviceRatio, coarse ? 1.75 : 2), restUntil = 0
  const pixel = new Uint8Array(4)
  renderer.setPixelRatio(pixelRatio)
  renderer.shadowMap.enabled = shadow; renderer.shadowMap.type = PCFSoftShadowMap
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12

  const scene = new Scene(), camera = new PerspectiveCamera(50, 1, 0.3, 400), particles = createParticles()
  scene.add(particles.points)
  const dummy = new Object3D(), camPos = new Vector3(), camLook = new Vector3(), goal = new Vector3(), look = new Vector3(), jobs = Array.from({ length: ARM_COUNT }, () => new Vector3()), jobList = Array(ARM_COUNT).fill(null)
  let view = null, owned = [], frameAverage = 1 / 60, framesSinceChange = 0, inset = null, width = 1, height = 1, close = false

  function resize() {
    width = canvas.clientWidth || 1; height = canvas.clientHeight || 1
    renderer.setSize(width, height, false)
    frame()
    // 크기를 바꾸면 그림이 지워진다. 쉬는 중에 돌려도 빈 화면을 보이지 않는다.
    if (view?.drawn) renderer.render(scene, camera)
  }
  /** 조작판이 가리지 않는 자리(inset)에 주인공이 오도록 화면 중심을 옮긴다. */
  function frame() {
    const free = inset ?? { left: 0, top: 0, right: 0, bottom: 0 }, w = Math.max(80, width - free.left - free.right), h = Math.max(80, height - free.top - free.bottom)
    camera.aspect = w / h
    // 세로 화면에서도 벨트 전체 폭이 보이도록 수직 시야각을 넓힌다.
    camera.fov = close ? clamp(33 / Math.min(1, camera.aspect * 1.05), 33, 52) : clamp((2 * Math.atan(Math.tan(0.6) / camera.aspect) * 180) / PI, 54, 80)
    camera.setViewOffset(w, h, -free.left, -free.top, width, height)
    camera.updateProjectionMatrix()
    particles.setScale((h * pixelRatio * 0.5) / Math.tan((camera.fov * PI) / 360))
  }

  function unload() {
    if (!view) return
    scene.remove(view.group)
    scene.environment = null
    owned.forEach((item) => item.dispose())
    owned = []; view = null
  }

  function load(stage, skin) {
    unload()
    const own = (item) => { owned.push(item); return item }
    const hallLook = HALLS[stage.cfg.world], length = stage.length, group = new Group()
    const atlas = own(createAtlas(skin, { normals: !software })), steel = own(createSteel(atlas, software))
    scene.fog = new Fog(hallLook.fog, hallLook.near, hallLook.far); scene.background = own(backdropTexture(hallLook))
    if (!software) { const target = own(factoryReflection(renderer, hallLook)); scene.environment = target.texture; scene.environmentIntensity = 0.85 }
    const lights = own(createLights(hallLook, { software, shadow }))
    group.add(...lights.all)

    const many = (geometry, count, moving, material = steel) => {
      const mesh = own(new InstancedMesh(own(geometry), material, Math.max(1, count)))
      mesh.count = count; mesh.frustumCulled = false; mesh.castShadow = shadow; mesh.receiveShadow = shadow
      if (moving) mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      group.add(mesh)
      return mesh
    }
    const put = (mesh, i, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz); dummy.scale.setScalar(s); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix) }
    const surface = (options) => own(software ? new MeshLambertMaterial(options) : new MeshStandardMaterial(options))

    // 벨트와 바닥
    const beltLength = length + 34, beltMap = own(beltTexture())
    beltMap.repeat.set(1, beltLength / 5)
    const belt = new Mesh(own(new PlaneGeometry(TRACK_HALF * 2.04, beltLength)), surface({ map: beltMap, roughness: 0.78, metalness: 0.05 }))
    belt.rotation.x = -PI / 2; belt.position.z = -length / 2 + 14; belt.receiveShadow = shadow
    const floorMap = own(floorTexture(hallLook)); floorMap.repeat.set(12, (length + 260) / 7)
    const ground = new Mesh(own(new PlaneGeometry(84, length + 260)), surface({ map: floorMap, roughness: hallLook.id === 'paint' ? 0.32 : 0.62, metalness: 0.08 }))
    ground.rotation.x = -PI / 2; ground.position.set(0, -2.4, -length / 2); ground.receiveShadow = shadow
    group.add(belt, ground)
    const railCount = ceil(beltLength / 4), rails = many(railGeometry(), railCount)
    for (let i = 0; i < railCount; i++) put(rails, i, 0, 0, 29 - i * 4)
    const hall = own(createHall(stage.cfg.world, steel, shadow))
    group.add(...hall.meshes)

    // 기계: 종류마다 한 번에 그린다.
    const slots = { add: [], mul: [], sub: [], div: [], quiz: [] }, tools = { ram: [], roller: [], saw: [] }, boards = []
    const rows = { gate: [], quiz: [], hazard: [], pack: [] }
    stage.rows.forEach((row, index) => {
      if (row.type === 'gate') {
        rows.gate.push(row)
        row.options.forEach((op, j) => {
          const x = j ? 2.5 : -2.5
          slots[op.kind].push([x, row.z, index]); tools[op.kind === 'sub' ? 'roller' : op.kind === 'div' ? 'saw' : 'ram'].push([x, row.z, index])
          boards.push({ text: opLabel(op), tone: opIsGain(op) ? 'gain' : 'loss', w: 3.9, h: 1.7, x, y: 4.82, z: row.z - 0.78, row: index })
        })
      } else if (row.type === 'quiz') {
        rows.quiz.push(row)
        row.quiz.choices.forEach((choice, j) => { const x = (j - 1) * 3.4; slots.quiz.push([x, row.z, index]); boards.push({ text: String(choice), tone: 'quiz', w: 2.55, h: 1.48, x, y: 4.85, z: row.z - 0.78, row: index }) })
      } else if (row.type === 'pack') { rows.pack.push(row); boards.push({ text: packLabel(row.size), tone: 'pack', small: true, w: 5, h: 2.18, x: 0, y: 4.75, z: row.z - 1.75, row: index }) }
      else if (row.type === 'hazard') rows.hazard.push(row)
      else boards.push({ text: `−${row.value}`, tone: 'scrap', w: 3.2, h: 1.4, x: 0, y: 3.6, z: row.z + 0.5, pole: true, row: index })
    })
    // 지나간 기계는 위로 들려 올라가, 뒤에서 벌어지는 조립을 가리지 않는다. 줄 번호 → 옮길 인스턴스
    const lifts = stage.rows.map(() => [])
    const place = (geometry, list) => { const mesh = many(geometry, list.length, true); list.forEach(([x, z, index], i) => { put(mesh, i, x, 0, -z); lifts[index].push({ mesh, i, x, z }) }) }
    const at = (list) => list.map((row) => [0, row.z, stage.rows.indexOf(row)])
    if (rows.gate.length) place(frameGeometry([-5.3, 0, 5.3]), at(rows.gate))
    if (rows.quiz.length) place(frameGeometry([-5.3, -1.7, 1.7, 5.3]), at(rows.quiz))
    for (const [kind, list] of Object.entries(slots)) if (list.length) place(machineGeometry[kind](), list)
    if (rows.pack.length) place(packerGeometry(), at(rows.pack))
    if (rows.hazard.length) place(pressRailGeometry(), at(rows.hazard))
    const toolMeshes = Object.entries(tools).filter(([, list]) => list.length).map(([kind, list]) => { const mesh = many(toolGeometry[kind](), list.length, true); list.forEach(([x, z], i) => put(mesh, i, x, 3, -z)); return { kind, list, mesh } })
    const presses = rows.hazard.length ? many(pressGeometry(), rows.hazard.length, true) : null
    const sheet = boardSheet(boards)
    own(sheet.texture)
    const boardSkin = own(new MeshBasicMaterial({ map: sheet.texture, toneMapped: false }))
    const boardMeshes = stage.rows.map((_, index) => { const mine = boards.map((board, i) => ({ ...board, i })).filter((board) => board.row === index); if (!mine.length) return null; const mesh = new Mesh(own(weldBoards(mine, sheet)), boardSkin); group.add(mesh); return mesh })
    const marks = [0, 1].map(() => { const mark = new Mesh(own(new PlaneGeometry(1, 1)), own(new MeshBasicMaterial({ color: '#7dff9a', transparent: true, opacity: 0, depthWrite: false, side: DoubleSide, toneMapped: false }))); mark.visible = false; group.add(mark); return { mark, life: 0 } })

    // 고철 떼와 너트
    const swarm = stage.rows.flatMap((row, index) => (row.type === 'enemy' ? Array.from({ length: Math.min(14, row.value) }, (_, i) => ({ index, x: ((i % 5) - 2) * 1.9 + sin(i * 9.1) * 0.4, z: -row.z - floor(i / 5) * 1.9 + cos(i * 5.3) * 0.3, a: sin(i * 3.7) * 0.7 })) : []))
    const scrap = swarm.length ? many(scrapGeometry(), swarm.length, true) : null
    const nuts = many(nutGeometry(), stage.coins.length, true)

    const crew = own(createCrew({ material: steel, skin, cap: cap + LEAVERS, shadow })), arms = own(createArms({ material: steel, shadow }))
    const shades = own(createDiscs(cap + LEAVERS + 40, '#000000', { opacity: 0.55 })), pools = own(createDiscs(24, hallLook.lamp, { light: true, opacity: hallLook.id === 'paint' ? 0.1 : 0.2 }))
    const jumpers = own(createJumpers(wholeGeometry(skin), steel)), sign = own(createSign())
    group.add(...crew.meshes, crew.hat, ...arms.meshes, shades.mesh, pools.mesh, jumpers.mesh, sign.sprite)

    // 고장 난 거대 기계
    const plan = buildBoss(stage.cfg.world), bossZ = -(length + 17), boss = new Group()
    const body = new Mesh(own(plan.body), steel); boss.add(body)
    const limbs = plan.limbs.map(({ geometry, at, move }) => { const mesh = new Mesh(own(geometry), steel); mesh.position.set(...at); boss.add(mesh); return { mesh, move } })
    const lamps = own(new InstancedMesh(own(lampGeometry()), own(new MeshBasicMaterial({ toneMapped: false })), plan.lamps.length))
    plan.lamps.forEach(([x, y, z], i) => { put(lamps, i, x, y, z); lamps.setColorAt(i, RED) })
    boss.add(lamps); boss.position.set(0, -2.3, bossZ); boss.scale.setScalar(1.2)
    const base = new Mesh(own(weld([part(plate(24, 0.5, 19, 0.2), 'rivet', '#6f7375'), part(plate(24.3, 0.3, 19.3, 0.1), 'stripe', '#ffffff', [0, -0.12, 0])])), steel)
    base.position.set(0, -2.35, bossZ + 1); base.receiveShadow = shadow; group.add(base)
    for (const one of [body, ...limbs.map((limb) => limb.mesh)]) one.castShadow = shadow
    group.add(boss)
    const flare = new Sprite(own(new SpriteMaterial({ map: pools.mesh.material.map, color: '#ffb347', transparent: true, depthWrite: false, opacity: 0 })))
    flare.scale.setScalar(16); flare.position.set(0, 5, bossZ + 5); group.add(flare)
    scene.add(group)

    const size = cap + 1
    view = {
      stage, skin, hallLook, group, belt, beltMap, hall, lights, crew, arms, shades, pools, jumpers, sign, toolMeshes, presses, hazards: rows.hazard, lifts, lifting: [], boardMeshes, marks, swarm, scrap, scrapGone: new Set(), nuts,
      plan, boss, limbs, lamps, bossZ, flare, boards,
      sx: new Float32Array(size), sz: new Float32Array(size), born: new Float32Array(size), leavers: Array.from({ length: LEAVERS }, () => ({ t: 9 })), nextLeaver: 0,
      shown: 0, size: 1, stride: 0, lean: 0, lastX: 0, lastZ: 0, shake: 0, punch: 0, broken: 1, bossState: 'broken', bossTime: 0, ambient: 0, snap: true, flash: 0, menuNext: 0, front: 0, up: new Float32Array(stage.rows.length),
    }
    frameAverage = 1 / 60; framesSinceChange = -60 // 새 코스의 셰이더 준비 시간은 성능 판정에서 뺀다
    resize()
  }

  function weldBoards(boards, sheet) {
    return weld(boards.map((board) => boardQuad(board.w, board.h, sheet.uv(board.i)).rotateX(-0.12).translate(board.x, board.y, -board.z + (board.pole ? 0 : 0.04))))
  }
  const lampGeometry = () => { const geometry = new PlaneGeometry(0.5, 0.5); geometry.translate(0, 0, 0.4); return geometry }

  function mark(slot, board, color) {
    const { marks } = view, one = marks[slot]
    one.mark.position.set(board.x, board.y, -board.z + 0.12); one.mark.scale.set(board.w * 1.04, board.h * 1.06, 1); one.mark.material.color.set(color); one.mark.visible = true; one.life = 1; one.row = board.row; one.y = board.y
  }

  function handle(event, run, lz) {
    const v = view
    if (event.type === 'gate' || event.type === 'quiz') {
      const row = v.stage.rows[event.row], here = v.boards.filter((board) => board.row === event.row)
      v.lifting.push({ index: event.row, t: 0 })
      mark(0, here[event.choice], event.good ? '#7dff9a' : '#ff5a3c')
      if (event.type === 'quiz' && !event.good) mark(1, here[row.quiz.choices.indexOf(row.quiz.answer)], '#7dff9a')
      if (event.after < event.before) { v.shake = Math.max(v.shake, 0.3); particles.burst(run.x, 1.4, lz, BAD, 16, 6, 0.34) }
    } else if (event.type === 'pack') { v.lifting.push({ index: event.row, t: 0 }); particles.burst(run.x, 3, lz, event.perfect ? ['#7dff9a', '#ffffff', '#ffd98a'] : ['#8a8784'], event.perfect ? 30 : 8, 7, 0.3) } else if (event.type === 'enemy') {
      v.scrapGone.add(event.row); v.lifting.push({ index: event.row, t: 0 })
      for (const one of v.swarm) if (one.index === event.row) particles.burst(one.x, 0.7, one.z, ['#8a5330', '#c9cbcb', '#ff9a3c'], 5, 7, 0.3, 0.6)
      v.shake = Math.max(v.shake, 0.4)
    } else if (event.type === 'hazard') {
      v.lifting.push({ index: event.row, t: 0 })
      if (!event.hit) return
       particles.burst(run.x, 0.8, lz, SPARK, 26, 9, 0.24, 0.5); v.shake = Math.max(v.shake, 0.6) } else if (event.type === 'coin') { const nut = v.stage.coins[event.index]; particles.burst(nut.x, 1, -nut.z, NUTS, 5, 3.5, 0.22, 0.35) } else if (event.type === 'shot') {
      const i = v.shown ? floor(random() * v.shown) : 0
      v.jumpers.jump(v.sx[i], 0.4, v.sz[i], (random() - 0.5) * 5, 2 + random() * 4.6, v.bossZ + 3.4)
    } else if (event.type === 'end') { v.bossState = event.win ? 'fixed' : 'dead'; v.bossTime = 0; v.shake = event.win ? 0.35 : 0.6 }
  }

  /** 남거나 떨어져 나간 로봇이 옆 벨트로 뛰어내린다. */
  function leave(x, z, size) { const v = view, one = v.leavers[v.nextLeaver++ % LEAVERS]; Object.assign(one, { t: 0, x, z, size, side: x < 0 ? -1 : 1 }) }

  function crewUpdate(run, dt, mode, lz) {
    const v = view, time = run.time, running = run.phase === 'run' && mode === 'play', won = run.phase === 'won', menu = mode === 'menu'
    let want
    if (menu) {
      // 시작 화면: 한 대씩 조립해 다섯 대가 서면, 가장 오래된 자리부터 새로 만든다.
      want = 5
      if (time > v.menuNext) { const i = v.shown < want ? v.shown : 1 + (v.front++ % (want - 1)); if (i < v.shown) leave(v.sx[i], v.sz[i], 1.15); v.born[i] = time; v.shown = Math.max(v.shown, i + 1); v.menuNext = time + 1.7 }
    } else {
      const left = run.phase === 'run' ? run.count : Math.max(run.win ? run.count - run.toFire : 1, run.count - run.fired, 1)
      want = clamp(won ? Math.max(left, Math.min(run.count, 24)) : left, 1, cap)
      if (want > v.shown) { const fresh = want - v.shown, step = Math.min(0.11, 0.8 / fresh); for (let i = v.shown; i < want; i++) { v.sx[i] = run.x; v.sz[i] = lz + 1.5; v.born[i] = v.snap || won ? -9 : time + 0.18 + (i - v.shown) * step } }
      else if (running) for (let i = want; i < Math.min(v.shown, want + LEAVERS); i++) leave(v.sx[i], v.sz[i], v.size)
      v.shown = want
    }
    const n = v.shown, sizeGoal = menu ? 1.15 : n > 70 ? 0.72 : n > 24 ? 0.86 : 1.05
    v.size += (sizeGoal - v.size) * (v.snap ? 1 : Math.min(1, dt * 2))
    const gapX = 0.98 * v.size, gapZ = 1.02 * v.size, columns = n > 110 ? 9 : n > 46 ? 7 : n > 16 ? 5 : n > 4 ? 3 : Math.max(1, n - 1)
    const half = ((columns - 1) / 2) * gapX, cx = clamp(run.x, -(4.6 - half), 4.6 - half), depth = ceil((n - 1) / columns) * gapZ
    if (running) v.stride += dt * v.stage.cfg.speed * run.speedK * 0.92
    v.lean += ((running ? (run.braking ? 0.2 : -0.1) : 0) - v.lean) * Math.min(1, dt * 8)
    const cheer = won ? 1 : 0
    let building = 0
    jobList.fill(null)
    for (let i = 0; i < n; i++) {
      let tx = run.x, tz = lz
      if (menu && i) { tx = [-1.7, 1.75, -3, 3.1][i - 1]; tz = lz + (i > 2 ? 2.6 : 1.1) } else if (i) {
        const j = i - 1, row = floor(j / columns), inRow = Math.min(columns, n - 1 - row * columns)
        tx = cx + ((j % columns) - (inRow - 1) / 2) * gapX; tz = lz + 1.35 * v.size + row * gapZ
      }
      const settled = v.snap || (menu && time - v.born[i] < 0.05), follow = settled ? 1 : Math.min(1, dt * (i ? 9 : 30))
      if (time - v.born[i] < 0.1 && !settled) { v.sx[i] = tx; v.sz[i] = tz }
      v.sx[i] += (tx - v.sx[i]) * follow; v.sz[i] += running ? tz - v.sz[i] : (tz - v.sz[i]) * follow
      const build = clamp((time - v.born[i]) / (menu ? 1.5 : BUILD), 0, 1), moving = running || won
      v.crew.pose(i, v.sx[i], cheer * Math.max(0, sin(time * 7 + i * 1.7)) * 0.4, v.sz[i], {
        step: moving ? (won ? time * 6 + i : v.stride + (i % 2) * PI) : 0, lean: v.lean, build, cheer, size: i ? v.size : v.size * 1.16,
        look: menu ? sin(time * 0.9 + i * 2.1) * 0.35 : 0,
      })
      v.shades.set(i, v.sx[i], 0.03, v.sz[i], 1.5 * v.size * Math.min(1, build * 4 + 0.01))
      if (build < 1) {
        building += 1
        const held = v.crew.held(build), arm = (v.sx[i] < 0 ? 0 : 1) + (i % ARM_COUNT > 1 ? 2 : 0)
        if (held !== null && !jobList[arm]) { jobList[arm] = jobs[arm].set(v.sx[i], held * v.size + 0.2, v.sz[i]) }
        if (build > 0.34 && build < 0.4 && random() < 0.8) particles.burst(v.sx[i], 0.8 * v.size, v.sz[i], SPARK, 5, 4.5, 0.13, 0.35)
        if (build > 0.78 && build < 0.86 && random() < 0.8) particles.burst(v.sx[i], 1.25 * v.size, v.sz[i], SPARK, 6, 4.5, 0.13, 0.35)
      }
    }
    let total = n
    for (const one of v.leavers) {
      if (one.t > 1) continue
      one.t += dt * 1.25
      const t = one.t, x = one.x + one.side * t * 8.4, y = sin(Math.min(1, t * 1.4) * PI) * 1.2 - Math.max(0, t - 0.62) * 9
      v.crew.pose(total, x, y, one.z + t * 2, { turn: -one.side * PI / 2, step: time * 16, size: one.size, cheer: 0.7 })
      v.shades.set(total, x, abs(x) < 5 ? 0.03 : -2.36, one.z + t * 2, 1.2 * one.size)
      total += 1
    }
    v.crew.count = total; v.crew.flush()
    v.sign.set(String(run.phase === 'run' ? run.count : Math.max(0, run.count - run.fired)), run.fever)
    v.sign.sprite.visible = mode === 'play' && !run.result
    v.sign.sprite.position.set(run.x, 3.15, lz + 0.1)
    v.depth = depth; v.cx = cx
    // 조립할 것이 있거나 시작 화면일 때만 팔이 내려온다.
    const armsOn = menu || building > 0 || run.phase === 'run'
    for (const mesh of v.arms.meshes) mesh.visible = armsOn && !won
    if (armsOn) v.arms.update(dt, run.x, lz, lz - v.lastZ, jobList, menu ? 4.3 : 5.9, menu ? 4.1 : 6.15)
    return { running, won, menu, total }
  }

  function machinesUpdate(run, dt, lz) {
    const v = view, time = run.time
    for (const one of v.lifting) {
      one.t += dt
      const y = Math.min(1, one.t / 0.42) ** 2 * 15
      for (const { mesh, i, x, z } of v.lifts[one.index]) { dummy.position.set(x, y, -z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); mesh.instanceMatrix.needsUpdate = true }
      if (v.boardMeshes[one.index]) v.boardMeshes[one.index].position.y = y
      for (const mark of v.marks) if (mark.row === one.index) mark.mark.position.y = mark.y + y
      v.up[one.index] = y
    }
    if (v.lifting.length && v.lifting[0].t > 0.5) v.lifting.shift()
    for (const { kind, list, mesh } of v.toolMeshes) {
      let moved = false
      list.forEach(([x, z, index], i) => {
        const away = z - run.z
        if (away > 70 || away < -14) return
        moved = true
        dummy.scale.setScalar(1)
        if (kind === 'ram') { dummy.position.set(x, 3.35 - Math.max(0, sin(time * 5.5 + index + (x > 0 ? 1.6 : 0))) ** 6 * 0.5, -z + 0.1); dummy.rotation.set(0, 0, 0) } else if (kind === 'roller') { dummy.position.set(x, 2.95, -z + 0.1); dummy.rotation.set(time * 5, 0, 0) } else { dummy.position.set(x, 3.1, -z + 0.25); dummy.rotation.set(0, 0, -time * 9) }
        dummy.position.y += v.up[index]
        dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix)
      })
      if (moved) mesh.instanceMatrix.needsUpdate = true
    }
    let shade = v.shown + LEAVERS
    if (v.presses) {
      v.hazards.forEach((row, i) => {
        const x = hazardX(row, time), beat = (time * 1.3 + row.phase) % 1, lift = beat < 0.16 ? (1 - beat / 0.16) ** 2 * 1.5 : beat < 0.5 ? 0 : ((beat - 0.5) / 0.5) * 1.5
        dummy.position.set(x, lift + v.up[v.stage.rows.indexOf(row)], -row.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); v.presses.setMatrixAt(i, dummy.matrix)
        v.shades.set(shade++, x, 0.04, -row.z, 5.4, 3.6)
        const away = row.z - run.z
        if (away > 0 && beat >= 0.16 && beat < 0.16 + dt * 1.6 && away > -2 && away < 34 && !calm) { v.shake = Math.max(v.shake, 0.2 * (1 - away / 36)); particles.burst(x, 0.2, -row.z + 1, ['#b9b4ac', '#fff6d8'], 7, 5, 0.22, 0.35) }
      })
      v.presses.instanceMatrix.needsUpdate = true
    }
    v.swarm.forEach((one, i) => {
      const gone = v.scrapGone.has(one.index), hop = abs(sin(time * 5 + i * 1.3))
      dummy.position.set(one.x + sin(time * 1.4 + i) * 0.18, gone ? -50 : hop * 0.16, one.z); dummy.rotation.set(sin(time * 5 + i) * 0.12, one.a + sin(time * 0.8 + i) * 0.4, cos(time * 4 + i) * 0.1); dummy.scale.setScalar(gone ? 0.0001 : 1.75); dummy.updateMatrix(); v.scrap.setMatrixAt(i, dummy.matrix)
      if (!gone && shade < cap + LEAVERS + 40) v.shades.set(shade++, one.x, 0.035, one.z, 2.6)
    })
    if (v.scrap) v.scrap.instanceMatrix.needsUpdate = true
    // 로봇 그림자는 앞에서 채웠다. 비어 있는 칸은 숨긴다.
    for (let i = v.total; i < v.shown + LEAVERS; i++) v.shades.set(i, 0, -60, 0, 0.001)
    v.shades.flush(shade)
    const { coins } = v.stage
    for (let i = 0; i < coins.length; i++) {
      const nut = coins[i], hidden = run.taken[i] || nut.z < run.z - 8 || nut.z > run.z + 130
      dummy.position.set(nut.x, hidden ? -60 : 0.95 + sin(time * 3 + i) * 0.1, -nut.z); dummy.rotation.set(0.15, time * 2.4 + i * 0.5, 0); dummy.scale.setScalar(hidden ? 0.0001 : 1); dummy.updateMatrix(); v.nuts.setMatrixAt(i, dummy.matrix)
    }
    v.nuts.instanceMatrix.needsUpdate = true
    for (const one of v.marks) if (one.life > 0) { one.life -= dt * 1.5; one.mark.material.opacity = Math.max(0, one.life) * 0.6; one.mark.visible = one.life > 0 }
    const start = ceil((lz + 20) / BAY)
    for (let i = 0; i < 12; i++) { const z = (start - i) * BAY - 5; v.pools.set(i * 2, -6.4, -2.34, z, 11, 13); v.pools.set(i * 2 + 1, 6.4, -2.34, z, 11, 13) }
    v.pools.flush(24)
    v.beltMap.offset.y += dt * 0.12
  }

  function bossUpdate(run, dt, lz) {
    const v = view, time = run.time, { plan, boss } = v
    v.punch *= Math.exp(-dt * 9)
    const near = run.z > v.stage.length - 90
    boss.visible = near; v.flare.visible = near
    if (!near) return
    const fixed = v.bossState === 'fixed', share = run.phase === 'run' ? 0 : fixed ? 1 : run.fired / v.stage.bossHp
    v.broken += ((fixed ? 0 : 1 - share * 0.5) - v.broken) * Math.min(1, dt * 3)
    v.bossTime += dt
    for (const { mesh, move } of v.limbs) move(mesh, time, v.broken)
    boss.rotation.z = calm ? 0 : sin(time * 31) * 0.004 * v.broken + (v.bossState === 'dead' ? 0.05 * Math.min(1, v.bossTime * 2) : 0)
    boss.position.y = -2.3 + (fixed ? abs(sin(v.bossTime * 5)) * Math.max(0, 0.8 - v.bossTime * 0.3) : 0) - v.punch * 0.08
    const count = plan.lamps.length, lit = fixed ? count : floor(share * count), blink = sin(time * 9) > -0.2
    for (let i = 0; i < count; i++) v.lamps.setColorAt(i, i < lit ? GREEN : blink && v.bossState !== 'dead' ? RED : OFF)
    v.lamps.instanceColor.needsUpdate = true
    v.flare.material.opacity = v.punch * 0.35 + (fixed ? Math.max(0, 0.5 - v.bossTime * 0.4) : 0)
    if (fixed) {
      if (plan.rocket !== undefined) {
        // 고쳐진 발사기는 로켓을 쏘아 올린다.
        const t = Math.max(0, v.bossTime - 0.45), rocket = v.limbs[0].mesh
        rocket.position.y = 1.9 + t * t * 7
        for (let i = 0; i < 5; i++) particles.emit((random() - 0.5) * 1.4, rocket.position.y - 3, v.bossZ + (random() - 0.5) * 1.4, (random() - 0.5) * 6, -9, (random() - 0.5) * 6, BOSS_SPRAY[3][i % 3], 1.3, 0.8, 0)
      }
      const colors = BOSS_SPRAY[v.stage.cfg.world]
      if (v.bossTime < 4) for (let i = 0; i < 3; i++) particles.emit((random() - 0.5) * 13, 11, lz - random() * 13, (random() - 0.5) * 2, -1.5, 0, colors[floor(random() * colors.length)], 0.3, 2.6, 3)
    } else if (random() < dt * 16) {
      particles.emit((random() - 0.5) * 6, plan.height * 0.7, v.bossZ - 1, (random() - 0.5) * 1.5, 2.6, 0, SMOKE[floor(random() * 3)], 2.6, 2, -0.4, 0.22)
      if (random() < 0.3) particles.burst((random() - 0.5) * 6, 2 + random() * 5, v.bossZ + 3.6, SPARK, 9, 6, 0.2, 0.5)
    }
  }
  const onLand = (x, y, z) => { view.punch = 1; particles.burst(x, y, z, SPARK, 6, 6, 0.2, 0.4) }

  function cameraUpdate(run, dt, state, lz) {
    const v = view, tall = camera.aspect < 1, { running, won, menu } = state, deep = Math.min(9, v.depth ?? 0)
    if (menu) { goal.set(sin(run.time * 0.22) * 1.2 + 1.3, 1.75, lz - 8.6); look.set(0, 1.62, lz + 1) } else if (running) { goal.set(run.x * 0.42, (tall ? 6.7 : 6.9) + deep * 0.42, lz + 9.6 + deep * 0.78); look.set(run.x * 0.5, tall ? 1.7 : 2, lz - (tall ? 9.5 : 7.5)) } else if (won && close) { goal.set(v.cx + 2.2, 2.7, lz - 10.5); look.set(v.cx, 1.4, lz + 2) } else { goal.set(tall ? 0 : run.phase === 'lost' ? 1.5 : 4.5, 5.6 + deep * 0.34, lz + (tall ? 6.5 : 10) + deep * 0.6); look.set(0, tall ? 4.4 : 3.2, lz - 11) }
    const cut = v.snap || (won && v.mode !== 'won')
    v.mode = won && close ? 'won' : running ? 'run' : 'other'
    // 이긴 뒤 기계가 살아나는 모습을 먼저 보여 준다. 결과 화면으로 넘어가면 앞에서 비춘다.
    const ease = cut && !won ? 1 : Math.min(1, dt * (running ? 7 : 2.4))
    camPos.lerp(goal, ease); camLook.lerp(look, ease)
    if (running) { camPos.z = goal.z; camLook.z = look.z }
    v.shake *= Math.exp(-dt * 6)
    const shake = calm ? 0 : v.shake * 0.7
    camera.position.set(camPos.x + (random() - 0.5) * shake, camPos.y + (random() - 0.5) * shake, camPos.z)
    camera.lookAt(camLook)
  }

  function update(run, dt, mode = 'play') {
    if (!view) return
    const v = view, lz = -run.z, near = mode === 'menu' || (run.phase === 'won' && Boolean(run.result) && inset !== null)
    if (near !== close) { close = near; frame() }
    for (const event of run.events) handle(event, run, lz)
    const state = crewUpdate(run, dt, mode, lz)
    v.total = state.total
    machinesUpdate(run, dt, lz)
    bossUpdate(run, dt, lz)
    v.jumpers.update(dt, onLand)
    v.hall.follow(lz + (close ? 60 : 0)); v.lights.follow(lz, close)
    v.ambient += dt
    while (v.ambient > 0.09) { v.ambient -= 0.09; particles.emit((random() - 0.5) * 26, random() * 8 - 1, lz - 4 - random() * 40, (random() - 0.5) * 0.6, v.hallLook.rise, 0, v.hallLook.dust[floor(random() * 3)], 0.11, 3, 0) }
    if (run.fever && state.running) particles.burst(run.x, 0.2, lz + 0.4, NUTS, 1, 3, 0.2, 0.4)
    particles.update(dt)
    cameraUpdate(run, dt, state, lz)
    v.lastX = run.x; v.lastZ = lz; v.snap = false; v.drawn = true

    // CPU 렌더링에서는 다 그려질 때까지 재고 그 세 배만큼 쉬어, 게임 진행과 입력이 그리기에 밀리지 않게 한다.
    const started = performance.now()
    if (!software || started >= restUntil) {
      renderer.render(scene, camera)
      if (software) { const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); const now = performance.now(); restUntil = now + Math.max(33, (now - started) * 3) }
    }
    // 느린 기기에서는 그림자 → 해상도 순으로 품질을 내려 프레임을 지킨다. 다시 올리지는 않아 깜빡임이 없다.
    if (dt > 0) {
      frameAverage = frameAverage * 0.95 + dt * 0.05
      if (++framesSinceChange > (frameAverage > 0.045 ? 6 : 90) && frameAverage > 1 / 40) {
        framesSinceChange = 0
        if (v.lights.key.castShadow) v.lights.key.castShadow = false
        // 30fps로 고정된 절전 모드 기기는 해상도를 낮춰도 빨라지지 않으므로 1.0 아래로는 정말 느릴 때만 내린다.
        else if (pixelRatio > (frameAverage > 0.04 ? 0.5 : 1)) { pixelRatio = Math.max(0.5, pixelRatio - 0.25); renderer.setPixelRatio(pixelRatio); resize() }
      }
    }
  }

  return {
    load, update, resize, unload,
    /** 조작판이 가리는 자리. 남은 곳 한가운데에 장면을 맞춘다. */
    setInset(value) { inset = value; frame() },
    get stats() { return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, software, pixelRatio } },
    dispose() { unload(); particles.dispose(); renderer.dispose(); renderer.forceContextLoss() },
  }
}
