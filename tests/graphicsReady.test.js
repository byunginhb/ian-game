import test from 'node:test'
import assert from 'node:assert/strict'
import { graphicsReady } from '../src/lib/graphicsReady.js'

const notYet = () => { throw Object.assign(new Error('The object is in an invalid state.'), { name: 'InvalidStateError' }) }

test('waits until the canvas answers', async () => {
  let calls = 0
  assert.equal(await graphicsReady({ gap: 1, probe: () => { if (++calls < 4) notYet() } }), true)
  assert.equal(calls, 4)
})

test('a ready canvas is asked once, other errors do not block the game', async () => {
  let calls = 0
  assert.equal(await graphicsReady({ probe: () => { calls++ } }), true)
  assert.equal(calls, 1)
  assert.equal(await graphicsReady({ probe: () => { throw new TypeError('no canvas') } }), true)
})

test('gives up instead of loading forever', async () => {
  assert.equal(await graphicsReady({ gap: 1, tries: 3, probe: notYet }), false)
})
