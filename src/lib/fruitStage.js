/** 촬영장: 과일을 던지고, 자르고, 초고속 카메라로 당겨 찍는다. 규칙은 fruitRules가, 그림은 model·juice가 맡는다. */
import { BufferGeometry, Float32BufferAttribute, GLSL3, FramebufferTexture, Mesh, OrthographicCamera, PlaneGeometry, Quaternion, RawShaderMaterial, Scene, Vector3, WebGLRenderer } from 'three'
import { STEP, prefersCalm } from './arcadeStage.js'
import { gameClock } from './gameClock.js'
import { createBakery, KINDS } from './fruitBake.js'
import { createJuice } from './fruitJuice.js'
import { createModels } from './fruitModel.js'
import { createRound } from './fruitRules.js'

const SPREAD = 135, FALL = 860, BLADE_LIFE = 0.16, BLADE_POINTS = 28, KEY_SPEED = 640
const HEROES = ['watermelon', 'orange', 'kiwi', 'pomegranate', 'strawberry', 'lemon', 'blueberry']
const Z = new Vector3(0, 0, 1)

export function createFruitStage({ canvas, emit, onFrame }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info')
  const software = /swiftshader|llvmpipe|software/i.test(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '')
  renderer.autoClear = false
  renderer.resetState() // 같은 캔버스를 이어 쓰면 앞 렌더러가 남긴 GPU 설정이 첫 과일을 망친다.
  const scene = new Scene(), camera = new OrthographicCamera(0, 1, 1, 0, -4000, 4000), calm = prefersCalm()
  const bakery = createBakery(renderer, software ? { skinSize: 40, fleshSize: 112, lite: true } : { skinSize: 320, fleshSize: 512 }), models = createModels(bakery), front = new Scene(), juice = createJuice(renderer, front)

  // 거의 검은 배경. 뒤쪽 조명이 안개에 아주 옅게 번진다.
  const haze = { heat: { value: 0 }, ratio: { value: 1 } }
  const wall = new Mesh(new PlaneGeometry(2, 2), new RawShaderMaterial({ glslVersion: GLSL3, uniforms: haze, depthTest: false, depthWrite: false,
    vertexShader: 'precision highp float; in vec3 position; out vec2 at; void main(){ at=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: 'precision highp float; in vec2 at; out vec4 result; uniform float heat, ratio; float n(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } void main(){ vec2 p=at*vec2(max(1.,ratio),max(1.,1./ratio)); float left=exp(-dot(p-vec2(-1.1,.5),p-vec2(-1.1,.5))*1.1), right=exp(-dot(p-vec2(1.15,.35),p-vec2(1.15,.35))*1.3), mid=exp(-dot(p,p)*1.6); float g=(left*.055+right*.045+mid*.03)*heat; result=vec4(vec3(g)*vec3(1.,.99,.97)+(n(gl_FragCoord.xy)-.5)*.006,1.); }' }))
  wall.frustumCulled = false; wall.renderOrder = -10; scene.add(wall)

  // 결과 사진을 화면에 잠깐 되비추는 종이
  const sheet = new Mesh(new PlaneGeometry(2, 2), new RawShaderMaterial({ glslVersion: GLSL3, uniforms: { map: { value: null } }, depthTest: false, depthWrite: false, vertexShader: 'precision highp float; in vec3 position; out vec2 uv; void main(){ uv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'precision highp float; in vec2 uv; uniform sampler2D map; out vec4 result; void main(){ result=vec4(texture(map,uv).rgb,1.); }' }))
  sheet.frustumCulled = false

  const bladeShape = new BufferGeometry(), bladeSpots = new Float32BufferAttribute(new Float32Array(6 * BLADE_POINTS * 2 * 3), 3), bladeSides = new Float32BufferAttribute(new Float32Array(6 * BLADE_POINTS * 2 * 2), 2), weave = []
  for (let p = 0; p < 6; p++) for (let i = 0; i < BLADE_POINTS - 1; i++) { const a = (p * BLADE_POINTS + i) * 2; weave.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  bladeShape.setAttribute('position', bladeSpots).setAttribute('side', bladeSides).setIndex(weave)
  const blade = new Mesh(bladeShape, new RawShaderMaterial({ glslVersion: GLSL3, transparent: true, depthTest: false, depthWrite: false, side: 2,
    vertexShader: 'precision highp float; in vec3 position; in vec2 side; uniform mat4 modelViewMatrix, projectionMatrix; out vec2 s; void main(){ s=side; gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy,0.,1.); }',
    fragmentShader: 'precision highp float; in vec2 s; out vec4 result; void main(){ float d=abs(s.x), core=smoothstep(.34,.12,d), glow=pow(1.-d,2.)*.30; result=vec4(vec3(1.),(core+glow)*s.y); }' }))
  blade.frustumCulled = false; blade.renderOrder = 30; front.add(blade)

  let width = 0, height = 0, ratio = 1, unit = 1, world = { width: 375, height: 695 }, room = [100, 500], round = null, frame = null, last = null, debt = 0, real = 0, disposed = false
  let halves = [], close = 0, focus = { x: 0, y: 0 }, dark = 0, hero = null, shot = null, rehearsal = null, chores = null, taken = null, album = null
  const ready = []
  const flying = new Map(), blades = new Map(), keys = new Set(), cursor = { x: 0, y: 0, on: false }, spare = new Quaternion(), turn = new Vector3()
  const film = Object.assign(document.createElement('canvas'), { width: 480, height: 600 })
  let filmed = 0, covered = 0

  /** 한 프레임에 한 토막씩만 일하는 준비 작업. 굽기가 끝난 과일은 한 번 그려 본 뒤에야 던진다. */
  function* prepare() {
    // 그래픽 카드가 없으면 셰이더 하나에 몇 초씩 걸리므로 세 가지만 준비한다.
    for (const kind of software ? ['watermelon', 'orange', 'kiwi', 'bulb'] : [...KINDS, 'bulb']) {
      if (kind !== 'bulb') yield* bakery.cook(kind)
      for (const cut of kind === 'bulb' ? [false] : [false, true]) {
        const part = models.take(kind, cut)
        renderer.compile(part, camera, scene); yield
        while (!renderer.info.programs.every((program) => program.isReady())) yield
        // 첫 그리기의 준비를 미리 치른다. 곧 지워지는 화면에 그려서 보이지 않는다.
        part.position.set(world.width / 2, world.height / 2, 0); part.scale.setScalar(20); rehearsal = part; yield
        rehearsal = null; models.give(part)
      }
      ready.push(kind); yield
    }
    rehearsal = sheet; yield
    rehearsal = null
  }

  const heroRadius = () => (world.width > world.height * 1.15 ? Math.min(world.width * 0.24, world.height * 0.33) : Math.min(world.width * 0.31, (room[1] - room[0]) * 0.35))
  function setHero(index) {
    if (hero?.group) { scene.remove(hero.group); models.give(hero.group) }
    const able = HEROES.filter((one) => ready.includes(one)), kind = able[index % able.length] ?? HEROES[0], group = models.take(kind), radius = heroRadius()
    group.quaternion.setFromAxisAngle(new Vector3(0.4, 0.2, 1).normalize(), 0.5 + index)
    group.scale.setScalar(radius); scene.add(group)
    hero = { index, kind, group, radius, age: 0, cut: false }
  }
  /** 첫 화면: 과일이 떠올라 갈라지고, 그 순간이 길게 멈춘다. */
  function playHero(dt) {
    hero.age += dt
    const at = heroSpot(), rise = 0.55, t = hero.age
    if (!hero.cut) {
      const k = Math.min(1, t / rise), y = at.y - (1 - k) ** 2 * (at.y + hero.radius * 1.4)
      hero.group.position.set(at.x, y, 0); hero.group.rotateOnWorldAxis(turn.set(0.3, 1, 0.1).normalize(), dt * 1.4)
      if (k < 1) return dt
      hero.cut = true; hero.age = rise
      const angle = [-0.5, 0.42, -0.3, 0.62][hero.index % 4]
      split({ kind: hero.kind, x: at.x, y: world.height - at.y, radius: hero.radius, vx: 0, vy: -120 }, hero.group, angle, 0, 1.9)
      hero.group = null
      return dt
    }
    const since = t - rise
    if (since > 4.9) setHero(hero.index + 1)
    return dt * (since < 0.13 ? 1 : since < 3.7 ? 0.018 : 1)
  }
  // y는 아래에서부터 잰 높이
  const heroSpot = () => (world.width > world.height * 1.15 ? { x: world.width * 0.64, y: world.height * 0.5 } : { x: world.width / 2, y: world.height - (room[0] + room[1]) / 2 })

  function split(item, whole, angle, offset, rich = 1) {
    const x = item.x, y = world.height - item.y, along = [Math.cos(angle), -Math.sin(angle)], across = [Math.sin(angle), Math.cos(angle)], bx = item.vx * 0.55, by = -item.vy * 0.55, normal = new Vector3(across[0], across[1], 0), k = item.radius / 42
    const base = whole.quaternion.clone(), local = normal.clone().applyQuaternion(base.clone().invert()), depth = whole.position.z
    for (const side of [1, -1]) {
      const group = models.take(item.kind, true), { plane } = group.userData
      plane.set(local.x * side, local.y * side, local.z * side, -offset * side)
      const facing = normal.clone().multiplyScalar(side)
      group.scale.setScalar(item.radius); group.quaternion.copy(base); scene.add(group)
      halves.push({ group, x, y, z: depth + side, vx: bx - facing.x * SPREAD * k, vy: by - facing.y * SPREAD * k, base, axis: new Vector3().crossVectors(facing, Z).normalize(), open: side > 0 ? 1.18 : 0.86, roll: (Math.random() - 0.5) * 1.6, drift: 0.5 + Math.random() * 0.7, age: 0, radius: item.radius })
    }
    scene.remove(whole); models.give(whole)
    const deep = Math.sqrt(1 - offset * offset)
    juice.splash({ x: x - across[0] * offset * item.radius, y: y - across[1] * offset * item.radius, r: item.radius * deep, along, across, vx: bx, vy: by, kind: item.kind, spread: SPREAD * k, rich })
  }

  function handle(events) {
    for (const event of events) {
      if (event.type === 'launch') {
        const { item } = event, group = models.take(item.kind)
        group.scale.setScalar(item.radius); group.quaternion.setFromAxisAngle(turn.set(Math.cos(item.tilt), Math.sin(item.tilt), 0.6).normalize(), item.tilt * 1.7)
        if (item.kind === 'bulb') { group.quaternion.setFromAxisAngle(Z, item.tilt); group.userData.burn.value = 1 }
        group.userData.axis = new Vector3(Math.cos(item.tilt * 3), Math.sin(item.tilt * 3), 0.5).normalize()
        scene.add(group); flying.set(item.id, { group, item, depth: -((item.id % 24) * 130 - 1500) })
      }
      if (event.type === 'cut') {
        const kept = flying.get(event.item.id)
        if (kept) { flying.delete(event.item.id); kept.group.position.z = kept.depth; split(event.item, kept.group, event.angle, event.offset) }
        if (!filmed && !shot) shot = { wait: 0.13, worth: 0.5, x: event.item.x, y: world.height - event.item.y }
      }
      if (event.type === 'gone' || event.type === 'bulb') {
        const kept = flying.get(event.item.id)
        if (kept) { flying.delete(event.item.id); scene.remove(kept.group); models.give(kept.group) }
      }
      if (event.type === 'bulb') {
        juice.shards(event.item.x, world.height - event.item.y, event.item.vx * 0.5, -event.item.vy * 0.5); dark = 1
      }
      if (event.type === 'slow') { focus = { x: event.x, y: world.height - event.y }; const worth = Math.min(event.combo, 9) * (round.view().rush ? 0.3 : 1); if (worth >= filmed) shot = { wait: 0.24, worth, ...focus } }
      if (event.type === 'over') { print(); blades.clear(); keys.clear(); cursor.on = false }
      emit(event)
    }
  }

  function aim() {
    const zoom = 1 + (calm ? 0 : close * 0.1), w = world.width / zoom, h = world.height / zoom
    const x = Math.min(world.width - w, Math.max(0, focus.x - focus.x / zoom)), y = Math.min(world.height - h, Math.max(0, focus.y - focus.y / zoom))
    camera.left = x; camera.right = x + w; camera.bottom = y; camera.top = y + h; camera.updateProjectionMatrix()
  }
  /** 화면 좌표(CSS px) → 규칙 좌표(아래로 +y) */
  const toWorld = (px, py) => [camera.left + px / width * (camera.right - camera.left), world.height - (camera.top - py / height * (camera.top - camera.bottom))]

  function drawBlades() {
    const spots = bladeSpots.array, sides = bladeSides.array; let lane = 0
    sides.fill(0)
    for (const [id, trail] of blades) {
      trail.points = trail.points.filter((point) => real - point.t < BLADE_LIFE)
      if (!trail.points.length && !trail.down) { blades.delete(id); continue }
      if (lane >= 6) continue
      const list = trail.points.slice(-BLADE_POINTS), n = list.length
      for (let i = 0; i < BLADE_POINTS; i++) {
        const at = list[Math.min(i, n - 1)], a = list[Math.max(0, Math.min(i, n - 1) - 1)], b = list[Math.min(n - 1, i + 1)], o = (lane * BLADE_POINTS + i) * 2
        if (!at || n < 2) continue
        const dx = b.x - a.x, dy = b.y - a.y, long = Math.hypot(dx, dy) || 1, k = i / Math.max(1, n - 1), fresh = 1 - (real - at.t) / BLADE_LIFE, half = 12 * Math.min(k * 1.25, 1) * fresh
        for (const s of [0, 1]) { const m = s ? 1 : -1; spots[(o + s) * 3] = at.x - dy / long * half * m; spots[(o + s) * 3 + 1] = world.height - (at.y + dx / long * half * m); sides[(o + s) * 2] = m; sides[(o + s) * 2 + 1] = i < n ? fresh : 0 }
      }
      lane++
    }
    blade.visible = lane > 0; bladeSpots.needsUpdate = bladeSides.needsUpdate = true
  }

  function render() {
    if (disposed || !width || gl.isContextLost()) return
    const lit = 1 - dark * 0.86
    models.power.value = lit; haze.heat.value = lit * (1 + close * 0.8); haze.ratio.value = width / height
    aim(); drawBlades(); juice.prepare(camera, lit)
    if (rehearsal) { renderer.setClearColor(0, 1); renderer.clear(); renderer.render(rehearsal, camera) }
    renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, camera)
    juice.refract(); renderer.render(front, camera)
  }

  function movePieces(dt) {
    for (const { group, item, depth } of flying.values()) {
      group.position.set(item.x, world.height - item.y, depth)
      group.rotateOnWorldAxis(item.kind === 'bulb' ? Z : group.userData.axis, item.spin * dt * (item.kind === 'bulb' ? 1.2 : 2.2) + dt * 0.8)
      if (item.kind === 'bulb') group.rotation.set(0, 0, group.rotation.z)
      if (item.off) group.userData.burn.value = Math.max(0, group.userData.burn.value - dt * 4)
    }
    halves = halves.filter((half) => {
      half.age += dt; half.vy -= FALL * dt; half.x += half.vx * dt; half.y += half.vy * dt
      if (half.y < -half.radius * 1.5) { scene.remove(half.group); models.give(half.group); return false }
      const angle = half.open * (1 - Math.exp(-half.age * 12)) + half.drift * half.age
      half.group.quaternion.setFromAxisAngle(half.axis, angle).multiply(spare.setFromAxisAngle(Z, half.roll * half.age)).multiply(half.base)
      half.group.position.set(half.x, half.y, half.z)
      return true
    })
  }

  function develop() {
    // 이번 판 가장 멋진 순간을 GPU 안에 떠 둔다. 느린 캔버스 복사는 판이 끝난 뒤 print에서 한다.
    const kx = canvas.width / (camera.right - camera.left), ky = canvas.height / (camera.top - camera.bottom), box = { l: Infinity, r: -Infinity, t: Infinity, b: -Infinity }
    for (const { x, y, radius } of halves) {
      const px = (x - camera.left) * kx, py = (camera.top - y) * ky, r = radius * kx
      if (px < 0 || px > canvas.width || py < 0 || py > canvas.height) continue
      box.l = Math.min(box.l, px - r); box.r = Math.max(box.r, px + r); box.t = Math.min(box.t, py - r); box.b = Math.max(box.b, py + r)
    }
    if (box.l > box.r) return void (shot = null)
    // 갈라진 과일이 가득 차게 자른다. 가로 화면에서는 가로 사진이 된다.
    const shape = canvas.width > canvas.height ? 1.25 : 0.8, need = Math.max(box.b - box.t, (box.r - box.l) / shape, 150 * ky), tall = Math.min(need * 1.16, canvas.height, canvas.width / shape), wide = tall * shape
    const sx = Math.min(canvas.width - wide, Math.max(0, (box.l + box.r - wide) / 2)), sy = Math.min(canvas.height - tall, Math.max(0, (box.t + box.b - tall) / 2))
    if (album?.image.width !== canvas.width || album.image.height !== canvas.height) { album?.dispose(); album = new FramebufferTexture(canvas.width, canvas.height) }
    renderer.copyFramebufferToTexture(album)
    // 인화하기 전에 화면을 돌려도 맞게 잘리도록 비율로 적어 둔다.
    taken = { x: sx / canvas.width, y: sy / canvas.height, wide: wide / canvas.width, tall: tall / canvas.height, shape }
    filmed = Math.max(filmed, shot.worth); shot = null
  }

  function print() {
    if (!taken) return
    const { x, y, wide, tall, shape } = taken, { width: w, height: h } = canvas
    sheet.material.uniforms.map.value = album
    renderer.render(sheet, camera)
    film.width = shape > 1 ? 720 : 480; film.height = Math.round(film.width / shape)
    film.getContext('2d').drawImage(canvas, x * w, y * h, wide * w, tall * h, 0, 0, film.width, film.height)
    taken = null
  }

  function steer(dt) {
    const dx = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0), dy = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0)
    if (!dx && !dy) return
    const long = Math.hypot(dx, dy), x = Math.min(world.width, Math.max(0, cursor.x + dx / long * KEY_SPEED * dt)), y = Math.min(world.height, Math.max(0, cursor.y + dy / long * KEY_SPEED * dt))
    if (keys.has('cut')) drag('keys', cursor.x, cursor.y, x, y)
    cursor.x = x; cursor.y = y; cursor.on = true
  }

  function drag(id, ax, ay, bx, by) {
    const trail = blades.get(id) ?? { points: [{ x: ax, y: ay, t: real }], down: false }
    blades.set(id, trail)
    trail.points.push({ x: bx, y: by, t: real })
    // 칼의 방향은 방금 그은 획 전체에서 읽는다. 손끝의 떨림에 흔들리지 않는다.
    const from = trail.points.find((point) => real - point.t < 0.05 && Math.hypot(point.x - bx, point.y - by) > 12) ?? { x: ax, y: ay }
    handle(round.slash(id, ax, ay, bx, by, Math.atan2(by - from.y, bx - from.x)))
  }

  function loop(now) {
    frame = gameClock.requestAnimationFrame(loop)
    if (!width || gl.isContextLost()) return
    if (chores?.next().done) chores = null
    const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000)
    last = now; real += dt
    // 결과 화면이 다 덮은 뒤에는 보이지 않는 과일을 그리지 않는다.
    if (round?.view().over && (covered += dt) > 0.8) return
    let moved = 0
    if (round) {
      steer(dt); debt += dt
      while (debt >= STEP) { debt -= STEP; if (!round.view().over) { const pace = round.pace(); moved += STEP * pace; handle(round.step(STEP)) } else moved += STEP }
    } else if (hero) moved = playHero(dt)
    else if (ready.length) setHero(0)
    const slow = round ? (round.view().over ? 1 : round.pace()) : dt ? moved / dt : 1
    close += ((round && slow < 0.5 ? 1 : 0) - close) * Math.min(1, dt * (slow < 0.5 ? 16 : 7)); dark = Math.max(0, dark - moved * 1.5)
    juice.step(moved); movePieces(moved); render()
    if (shot && (shot.wait -= dt) <= 0) develop()
    onFrame?.({ view: round?.view(), slow, cursor: cursor.on ? [(cursor.x - camera.left) / (camera.right - camera.left) * width, (camera.top - world.height + cursor.y) / (camera.top - camera.bottom) * height] : null })
  }

  function clearFruit() {
    for (const { group } of flying.values()) { scene.remove(group); models.give(group) }
    for (const { group } of halves) { scene.remove(group); models.give(group) }
    if (hero?.group) { scene.remove(hero.group); models.give(hero.group) }
    flying.clear(); halves = []; hero = null; juice.clear(); blades.clear(); keys.clear(); dark = 0; shot = null; debt = 0
  }

  chores = prepare()
  frame = gameClock.requestAnimationFrame(loop)

  return {
    film,
    get filmed() { return filmed > 0 },
    /** clear: 첫 화면에서 글이 없는 세로 구간(CSS px). 주인공 과일은 그 안에 놓는다. */
    layout(w, h, dpr, clear) {
      if (!w || !h || (w === width && h === height)) return
      width = w; height = h; ratio = software ? 0.45 : Math.min(2, dpr || 1); unit = Math.min(2.1, Math.max(0.78, Math.sqrt(w * h) / 510))
      const next = { width: w / unit, height: h / unit }
      round?.resize(next)
      for (const half of halves) { half.x *= next.width / world.width; half.y *= next.height / world.height }
      world = next; room = (clear ?? [h * 0.2, h * 0.75]).map((y) => y / unit); focus = { x: next.width / 2, y: next.height / 2 }; cursor.x = next.width / 2; cursor.y = next.height * 0.55
      for (const trail of blades.values()) trail.points = []
      renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); juice.resize(w, h, ratio, unit)
      if (hero && !hero.cut) { hero.radius = heroRadius(); hero.group.scale.setScalar(hero.radius) }
      movePieces(0); render()
    },
    start(random) {
      clearFruit(); filmed = covered = 0; taken = null; round = createRound({ ...world, random, ready: () => ready })
      cursor.x = world.width / 2; cursor.y = world.height * 0.55; cursor.on = false
    },
    round: () => round,
    press(id, px, py) { const [x, y] = toWorld(px, py); blades.set(id, { points: [{ x, y, t: real }], down: true, x, y }) },
    move(id, px, py) {
      const trail = blades.get(id)
      if (!trail?.down || !round || round.view().over) return
      const [x, y] = toWorld(px, py), { x: ax, y: ay } = trail
      trail.x = x; trail.y = y; cursor.on = false
      drag(id, ax, ay, x, y)
    },
    lift(id) { const trail = blades.get(id); if (trail) trail.down = false; round?.lift(id) },
    key(name, down) { if (down) keys.add(name); else keys.delete(name); if (name === 'cut' && !down) this.lift('keys') },
    letGo() { keys.clear(); for (const id of [...blades.keys()]) this.lift(id) },
    /** 시험용: 원하는 과일을 원하는 자리에 띄운다. */
    toss(list) { for (const one of list) handle([{ type: 'launch', item: round.put({ ...one, tossed: true }) }]) },
    /** 시험용: 던져진 과일 자리(CSS px) */
    spots: () => (round?.view().items ?? []).map(({ id, kind, x, y, radius, tossed }) => ({ id, kind, tossed, x: (x - camera.left) / (camera.right - camera.left) * width, y: (camera.top - world.height + y) / (camera.top - camera.bottom) * height, r: radius * unit })),
    size: () => ({ ...world }),
    ready: () => [...ready],
    /** 시험용: 규칙의 과일과 무대에 걸린 모형을 견준다. */
    count: () => ({ items: (round?.view().items ?? []).map(({ id }) => id).sort().join(), flying: [...flying.keys()].sort().join(), models: scene.children.length - 1 - halves.length, fruit: round?.view().items.length ?? 0 }),
    /** 시험용: 그리지 않고 seconds초를 보낸다. */
    skip(seconds) { for (let i = 0; i < seconds / STEP && !round.view().over; i++) handle(round.step(STEP)) },
    dispose() {
      disposed = true; gameClock.cancelAnimationFrame(frame)
      if (rehearsal && rehearsal !== sheet) models.give(rehearsal)
      clearFruit(); models.dispose(); bakery.dispose(); juice.dispose(); album?.dispose()
      for (const mesh of [wall, blade, sheet]) { mesh.geometry.dispose(); mesh.material.dispose() }
      renderer.dispose()
      // 정말 떠났을 때만 GPU를 바로 돌려준다. 개발 모드의 재실행은 같은 캔버스를 다시 쓰므로 살려 둔다.
      window.setTimeout(() => { if (!canvas.isConnected && !gl.isContextLost()) renderer.forceContextLoss() })
    },
  }
}
