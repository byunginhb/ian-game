import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld } from '../src/lib/conquest.js'

// 무엇이 어디에 그려졌는지만 적는 가짜 캔버스
class FakeCanvas {
  log = []; width = 0; height = 0
  getContext() {
    const self = this, gradient = () => ({ addColorStop() {} })
    this.context ??= new Proxy({
      getImageData(_x, _y, w, h) { const data = new Uint8ClampedArray(w * h * 4); for (let y = 8; y < h - 40; y++) for (let x = 8; x < w - 8; x++) data[(y * w + x) * 4 + 3] = 255; return { data } },
      putImageData() { self.baked = true }, drawImage(source) { self.log.push(source) }, createLinearGradient: gradient, createRadialGradient: gradient,
    }, { get: (target, key) => target[key] ?? (() => {}), set: () => true })
    return this.context
  }
}
globalThis.document = { createElement: () => new FakeCanvas() }
globalThis.Path2D = class { moveTo() {} lineTo() {} quadraticCurveTo() {} closePath() {} }
globalThis.ImageData = class { constructor(a, b, c) { if (typeof a === 'number') { this.width = a; this.height = b; this.data = new Uint8ClampedArray(a * b * 4) } else { this.data = a; this.width = b; this.height = c } } }
const { createDessertStage } = await import('../src/lib/dessertStage.js')

function setup(level, calm) {
  const canvas = new FakeCanvas(), world = createWorld(level, 0, true), stage = createDessertStage({ canvas, images: Array(6).fill(null), calm }), ui = { source: null, drag: null }
  const frame = (count = 1) => { for (let i = 0; i < count; i++) { canvas.log = []; stage.frame(1 / 60, world, 0, ui) } }
  /** 마지막으로 합친 장(바다 + 가만히 있는 케이크)에 들어간 케이크 수 */
  const cakes = () => { const { log, width, height } = canvas.log[0]; return new Set(log.slice(log.findLastIndex((one) => one.width === width && one.height === height) + 1).filter((one) => one.baked)).size }
  stage.setWorld(world)
  return { stage, world, frame, cakes }
}
const PHONE = { width: 390, height: 607, dpr: 2, k: 0.54, x: 16, y: 100 }

test('every cake stays on the board through resizes, from the very next frame', () => {
  for (const [level, calm] of [[1, false], [20, false], [1, true]]) {
    const { stage, world, frame, cakes } = setup(level, calm), total = world.territories.length
    stage.layout(PHONE); frame(200)
    assert.equal(cakes(), total, `stage ${level} opens with every cake`)
    for (const next of [{ ...PHONE, k: 0.53 }, { width: 844, height: 333, dpr: 2, k: 0.36, x: 300, y: 10 }, { ...PHONE, y: 90 }]) {
      stage.layout(next)
      for (let i = 0; i < 40; i++) { frame(); assert.equal(cakes(), total, `stage ${level}: a cake vanished ${i} frames after a resize`) }
      frame(200); assert.ok(stage.ready)
    }
  }
})

test('a cake captured while the screen turns still ends up covered and rebaked', () => {
  const { stage, world, frame, cakes } = setup(1, false), id = world.territories.find((land) => land.owner < 0).id
  stage.layout(PHONE); frame(200)
  stage.capture(id, 0, { x: 0, y: 0 }); frame(10)
  stage.layout({ ...PHONE, k: 0.5 }); frame(5)
  assert.equal(cakes(), world.territories.length)
  frame(300)
  assert.ok(stage.ready); assert.equal(cakes(), world.territories.length)
})
