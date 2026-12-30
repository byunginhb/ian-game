/** 2048 무대: 스튜디오에 놓인 받침대와 블록. 움직임이 있을 때만 그린다. */
import {
  DirectionalLight, Group, Mesh, MeshBasicMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, Vector3, WebGLRenderer,
} from 'three'
import { prefersCalm } from './arcadeStage.js'
import { createKit, createTray, gemLight, softSquare, studioLight, TRAY_HALF } from './blocks2048Kit.js'
import { materialOf } from './blocks2048Materials.js'
import { NUMBER_FONT } from './blocks2048Textures.js'
import { gameClock } from './gameClock.js'

const SLIDE = 0.15, HOP = 0.24, DROP = 0.2
const spot = (index) => index - 1.5
const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
const VARIANTS = { pine: 3, walnut: 2, granite: 2 }

export function createBlockScene(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  const info = renderer.getContext().getExtension('WEBGL_debug_renderer_info')
  const software = /swiftshader|llvmpipe|software/i.test(info ? renderer.getContext().getParameter(info.UNMASKED_RENDERER_WEBGL) : '')
  renderer.toneMapping = NeutralToneMapping
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.shadowMap.autoUpdate = false

  const scene = new Scene(), camera = new PerspectiveCamera(24, 1, 1, 60), studio = studioLight(renderer), sparkle = software ? studio : gemLight(renderer)
  scene.environment = studio.texture; scene.environmentIntensity = 0.92
  const key = new DirectionalLight('#fff8ee', 2.1)
  key.position.set(-3.2, 7.5, -4.2); key.castShadow = true
  key.shadow.mapSize.setScalar(software ? 512 : 1024); key.shadow.radius = software ? 2 : 4.5; key.shadow.normalBias = 0.03; key.shadow.intensity = 0.8
  Object.assign(key.shadow.camera, { left: -3.6, right: 3.6, top: 3.6, bottom: -3.6, near: 2, far: 16 })
  scene.add(key)

  const tray = createTray(), blobMap = softSquare(0.5, 0.48), blobShape = new PlaneGeometry(1.42, 1.42).rotateX(-Math.PI / 2)
  const ground = new Mesh(new PlaneGeometry(30, 30).rotateX(-Math.PI / 2).translate(0, -0.13, 0), new ShadowMaterial({ opacity: 0.13 }))
  ground.receiveShadow = true
  const pool = new Mesh(new PlaneGeometry(6.6, 6.6).rotateX(-Math.PI / 2).translate(0, -0.125, 0.1), new MeshBasicMaterial({ map: blobMap, color: '#26241f', transparent: true, opacity: 0.3, depthWrite: false }))
  const board = new Group(), debris = new Group()
  scene.add(ground, pool, tray, board, debris)

  let blockPixels = 100, frame = null, last = null, disposed = false, ready = false, jolt = 0, chore = null
  let actions = [], resting = []
  const kit = createKit(() => (software ? 192 : blockPixels > 260 ? 512 : blockPixels > 170 ? 384 : 256), sparkle.texture, software)
  const tiles = new Map(), blobs = new Map()

  /** 운석보다 큰 수도 운석 블록에 제 숫자를 새긴다. */
  const itemOf = (value) => ({ ...materialOf(value), value })
  const variantsOf = (value) => VARIANTS[materialOf(value).key] ?? 1

  function build(value, variant, size) {
    const look = kit.look(itemOf(value), variant, size), group = new Group()
    group.add(...look.build())
    return { group, look }
  }

  function put({ id, value, r, c }) {
    const { group, look } = build(value, id % variantsOf(value))
    if (!blobs.has(look.shadow)) blobs.set(look.shadow, new MeshBasicMaterial({ map: blobMap, color: look.shadow, transparent: true, opacity: 0.55, depthWrite: false }))
    const blob = new Mesh(blobShape, blobs.get(look.shadow)), body = group
    const holder = new Group()
    holder.add(blob, body); holder.position.set(spot(c), 0.004, spot(r))
    board.add(holder)
    const tile = { id, value, holder, body, blob, look }
    tiles.set(id, tile)
    return tile
  }
  const remove = (id) => { const tile = tiles.get(id); if (tile) { board.remove(tile.holder); tiles.delete(id) } }

  function render() {
    if (disposed || !ready) return
    renderer.shadowMap.needsUpdate = true
    camera.position.y += jolt
    renderer.render(scene, camera)
    camera.position.y -= jolt
  }

  function tick(now) {
    frame = null
    const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000)
    last = now
    const running = actions
    actions = []
    for (const action of running) {
      action.at += dt
      const t = (action.at - action.wait) / action.length
      if (t >= 0) action.run(Math.min(1, t))
      if (t < 1) actions.push(action)
    }
    render()
    if (actions.length) frame = gameClock.requestAnimationFrame(tick)
    else { last = null; warm() }
  }
  const act = (wait, length, run) => actions.push({ at: 0, wait, length, run })
  function wake() { if (frame === null && actions.length) { last = null; frame = gameClock.requestAnimationFrame(tick) } else if (!actions.length) render() }

  /** 화면이 멈춘 틈에 다음에 나올 블록을 하나씩 구워, 합치는 순간 끊기지 않게 한다. */
  function warm() {
    window.clearTimeout(chore)
    if (disposed || !resting.length) return
    const wanted = [...new Set([2, 4, ...resting.map(({ value }) => value), ...resting.map(({ value }) => value * 2)])]
    const next = wanted.flatMap((value) => Array.from({ length: variantsOf(value) }, (_, variant) => [value, variant])).find(([value, variant]) => !kit.has(itemOf(value), variant))
    if (!next) return
    chore = window.setTimeout(() => {
      if (disposed || actions.length) return // 움직이는 중이면 멈춘 뒤에 다시 부른다.
      const { group, look } = build(...next)
      for (const material of look.materials) for (const map of [material.map, material.normalMap, material.roughnessMap]) if (map) renderer.initTexture(map)
      renderer.compile(group, camera, scene)
      warm()
    }, 90)
  }

  /** 진행 중인 연출을 건너뛰고 마지막 모습으로 놓는다. */
  function settle() {
    actions = []; jolt = 0
    debris.clear()
    const wanted = new Set(resting.map(({ id }) => id))
    for (const id of [...tiles.keys()]) if (!wanted.has(id)) remove(id)
    for (const tile of resting) {
      const { holder, body, blob } = tiles.get(tile.id) ?? put(tile)
      holder.position.set(spot(tile.c), 0.004, spot(tile.r)); holder.visible = true
      body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); body.scale.setScalar(1); blob.scale.setScalar(1)
    }
  }

  /** 크기나 글꼴이 바뀌면 블록을 다시 굽는다. */
  function refresh() {
    for (const id of [...tiles.keys()]) remove(id)
    kit.forget(); settle(); render(); warm()
  }

  function shatter(look, x, z, push) {
    for (let i = 0; i < 9; i++) {
      const mesh = new Mesh(kit.chip, look.chip), angle = (i / 9) * Math.PI * 2 + Math.random() * 0.6, speed = 0.9 + Math.random() * 1.3
      const vx = Math.cos(angle) * speed + push.x * 0.9, vz = Math.sin(angle) * speed + push.z * 0.9, vy = 2.2 + Math.random() * 1.8, size = 0.5 + Math.random() * 0.9
      mesh.castShadow = true; mesh.visible = false
      debris.add(mesh)
      act(SLIDE, 0.46, (t) => {
        const s = t * 0.46
        mesh.visible = t < 1
        mesh.position.set(x + Math.cos(angle) * 0.36 + vx * s, Math.max(0.05, 0.36 + vy * s - 9 * s * s), z + Math.sin(angle) * 0.36 + vz * s)
        mesh.rotation.set(s * 13 + i, s * 9, i); mesh.scale.setScalar(size * (1 - t ** 3))
      })
    }
  }

  return {
    /** 연출 없이 판을 그대로 놓는다. */
    show(list) { resting = list; settle(); render(); warm() },

    /** 첫 판. 숫자 글꼴을 잠깐 기다렸다가, 화면이 멈추지 않게 블록을 하나씩 내려놓는다. */
    async open(list) {
      resting = list
      render()
      const late = { font: false }, font = document.fonts?.load(NUMBER_FONT, '0123456789').then(() => { late.font = true }, () => {})
      await Promise.race([font, new Promise((done) => { window.setTimeout(done, 900) })])
      if (!late.font) font?.then(() => { if (!disposed && late.font) refresh() })
      for (const tile of list) {
        if (disposed || resting !== list) return // 벌써 놀기 시작했으면 나머지는 settle이 한꺼번에 놓았다.
        if (!tiles.has(tile.id)) { put(tile); render() }
        await new Promise((done) => { const channel = new MessageChannel(); channel.port1.onmessage = done; channel.port2.postMessage(0) })
      }
      warm()
    },

    play({ steps, merges, spawned, tiles: next }, direction) {
      settle()
      resting = next
      const calm = prefersCalm(), push = { left: { x: -1, z: 0 }, right: { x: 1, z: 0 }, up: { x: 0, z: -1 }, down: { x: 0, z: 1 } }[direction]
      for (const { id, from, to } of steps) {
        if (from.r === to.r && from.c === to.c) continue
        const { holder } = tiles.get(id)
        act(0, SLIDE, (t) => { const k = easeInOut(t); holder.position.x = spot(from.c + (to.c - from.c) * k); holder.position.z = spot(from.r + (to.r - from.r) * k) })
      }
      for (const merged of merges) {
        const old = tiles.get(merged.parents[0]).look, tile = put(merged), { holder, body, blob } = tile, tier = Math.log2(merged.value)
        const lift = calm ? 0 : 0.2 + tier * 0.012, lean = calm ? 0 : 0.2
        holder.visible = false
        act(SLIDE, HOP, (t) => {
          if (!holder.visible) { holder.visible = true; for (const id of merged.parents) remove(id) }
          const air = 4 * t * (1 - t)
          body.position.y = lift * air
          body.rotation.set(push.z * lean * air, 0, -push.x * lean * air)
          body.scale.setScalar(1 + 0.05 * air); blob.scale.setScalar(1 + air * 0.16)
        })
        if (!calm) shatter(old, spot(merged.c), spot(merged.r), push)
      }
      if (merges.length && !calm) {
        const weight = Math.min(0.03, 0.004 * Math.log2(Math.max(...merges.map(({ value }) => value))))
        act(SLIDE + HOP * 0.9, 0.16, (t) => { jolt = t < 1 ? Math.sin(t * Math.PI * 3) * weight * (1 - t) : 0 })
      }
      const born = put(spawned)
      born.holder.visible = false
      act(SLIDE + 0.03, DROP, (t) => {
        born.holder.visible = true
        born.body.position.y = calm ? 0 : 0.85 * (1 - t * t); born.body.scale.setScalar(calm ? 1 : 0.72 + 0.28 * Math.min(1, t * 1.6)); born.blob.scale.setScalar(0.5 + t * 0.5)
      })
      wake()
    },

    /** slot: 캔버스 안에서 받침대가 들어갈 네모(CSS 픽셀). */
    layout({ width, height, dpr, slot }) {
      renderer.setPixelRatio(software ? Math.min(1, dpr) : Math.min(2, dpr)); renderer.setSize(width, height, false)
      camera.aspect = width / height
      const lift = (slot.height > slot.width * 0.94 ? 62 : 56) * Math.PI / 180, look = new Vector3(0, 0.1, 0), away = new Vector3(0, Math.sin(lift), Math.cos(lift)), point = new Vector3()
      camera.clearViewOffset()
      const corners = [-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [-0.13, 0.5].map((y) => [x * TRAY_HALF, y, z * TRAY_HALF])))
      const measure = (distance) => {
        camera.position.copy(look).addScaledVector(away, distance); camera.lookAt(look); camera.updateMatrixWorld(); camera.updateProjectionMatrix()
        const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity }
        for (const [x, y, z] of corners) { point.set(x, y, z).project(camera); const px = (point.x + 1) / 2 * width, py = (1 - point.y) / 2 * height; box.left = Math.min(box.left, px); box.right = Math.max(box.right, px); box.top = Math.min(box.top, py); box.bottom = Math.max(box.bottom, py) }
        return box
      }
      let near = 4, far = 80, box
      for (let i = 0; i < 24; i++) { const mid = (near + far) / 2; box = measure(mid); if (box.right - box.left > slot.width || box.bottom - box.top > slot.height) near = mid; else far = mid }
      box = measure(far)
      camera.far = far + 20
      camera.setViewOffset(width, height, (box.left + box.right) / 2 - (slot.left + slot.width / 2), (box.top + box.bottom) / 2 - (slot.top + slot.height / 2), width, height)
      blockPixels = (box.right - box.left) / 4.6 * dpr
      ready = true
      if (tiles.size && !kit.has(itemOf(resting[0].value), resting[0].id % variantsOf(resting[0].value))) refresh()
      else render()
    },

    /** 표본 진열용 작은 사진. 본 화면을 잠깐 빌려 찍고 되돌린다. */
    portrait(value, target) {
      const size = target.width, stand = new Scene(), lens = new PerspectiveCamera(21.5, 1, 0.5, 20), { group } = build(value, 0, 128)
      const blob = new Mesh(blobShape, new MeshBasicMaterial({ map: blobMap, color: '#26241f', transparent: true, opacity: 0.4, depthWrite: false })), light = key.clone()
      light.castShadow = false
      stand.environment = studio.texture; stand.environmentIntensity = 0.92
      blob.scale.setScalar(0.9)
      stand.add(group, blob, light)
      lens.position.set(0, 3.35, 1.95); lens.lookAt(0, 0.2, 0)
      const ratio = renderer.getPixelRatio(), side = Math.min(size / ratio, canvas.width / ratio, canvas.height / ratio)
      renderer.setViewport(0, 0, side, side); renderer.setScissor(0, 0, side, side); renderer.setScissorTest(true)
      renderer.render(stand, lens)
      const pixels = Math.floor(side * ratio), ctx = target.getContext('2d')
      ctx.clearRect(0, 0, size, size); ctx.drawImage(canvas, 0, canvas.height - pixels, pixels, pixels, 0, 0, size, size)
      renderer.setScissorTest(false); renderer.setViewport(0, 0, canvas.width / ratio, canvas.height / ratio)
      blob.material.dispose()
      render()
    },

    dispose() {
      disposed = true; window.clearTimeout(chore)
      gameClock.cancelAnimationFrame(frame)
      kit.dispose(); studio.dispose(); if (sparkle !== studio) sparkle.dispose(); blobMap.dispose(); blobShape.dispose()
      for (const material of blobs.values()) material.dispose()
      scene.traverse((node) => { if (node.isMesh && node.geometry) node.geometry.dispose() })
      for (const mesh of [ground, pool, ...tray.children]) { mesh.material.map?.dispose(); mesh.material.dispose() }
      key.shadow.map?.dispose(); renderer.dispose()
    },
  }
}
