import test from 'node:test'
import assert from 'node:assert/strict'
import { gameClock } from '../src/lib/gameClock.js'
import { createSynth } from '../src/lib/synth.js'

test('pausing the game silences sounds already scheduled, leaving detaches', () => {
  const calls = [], node = () => new Proxy(function () {}, { get: (_, key) => (key === 'connect' ? () => node() : key === 'value' ? 0 : node()), set: () => true, apply: () => node() })
  class FakeContext {
    state = 'suspended'; sampleRate = 100; currentTime = 0; destination = {}
    createDynamicsCompressor() { return node() } createGain() { return node() }
    createBuffer() { return { getChannelData: () => new Float32Array(4) } }
    resume() { calls.push('resume'); this.state = 'running'; return Promise.resolve() }
    suspend() { calls.push('suspend'); this.state = 'suspended'; return Promise.resolve() }
    close() { calls.push('close'); return Promise.resolve() }
  }
  globalThis.window = { AudioContext: FakeContext }
  let played = 0
  const synth = createSynth(() => ({ ping: () => { played++ } }))
  synth.unlock(); synth.play('ping'); assert.equal(played, 1)
  gameClock.pause(); synth.play('ping'); synth.unlock(); synth.play('ping')
  assert.equal(played, 1)
  gameClock.resume(); synth.play('ping'); assert.equal(played, 2)
  synth.dispose(); gameClock.pause(); gameClock.resume()
  assert.deepEqual(calls, ['resume', 'suspend', 'resume', 'close'])
  delete globalThis.window
})
