import test from 'node:test'
import assert from 'node:assert/strict'
import { keyOf } from '../src/lib/keys.js'

test('letter shortcuts work while the Korean input mode is on', () => {
  assert.equal(keyOf({ key: 'ㅂ', code: 'KeyQ' }), 'q')
  assert.equal(keyOf({ key: 'Process', code: 'KeyW' }), 'w')
  assert.equal(keyOf({ key: 'A', code: 'KeyQ' }), 'a') // 자판 배열이 다르면 글자를 따른다.
  assert.equal(keyOf({ key: 'ArrowLeft', code: 'ArrowLeft' }), 'ArrowLeft')
  assert.equal(keyOf({ key: ' ', code: 'Space' }), ' ')
})
