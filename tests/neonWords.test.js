import test from 'node:test'
import assert from 'node:assert/strict'
import { SHOPS, STAR_TOTAL, createRound, firstDark, guess, readStars, signText, starsFor } from '../src/lib/neonWords.js'
import { GLYPHS, NEON, PICTURES } from '../src/lib/neonTubes.js'

const solve = (round) => [...new Set(round.word)].reduce((state, letter) => guess(state, letter).round, round)

test('서른 가게의 단어마다 네온 그림, 글자 관, 뜻이 있다', () => {
  assert.equal(SHOPS.length, 30)
  assert.equal(new Set(SHOPS.map((shop) => shop.word)).size, 30)
  for (const shop of SHOPS) {
    assert.match(shop.word, /^[a-z]{3,7}$/)
    assert.ok(shop.meaning && shop.name && shop.hint && NEON[shop.color], shop.word)
    for (const letter of shop.word) assert.ok(GLYPHS[letter], letter)
    assert.ok(PICTURES[shop.word]?.length >= 2, shop.word)
    for (const [color, ...tubes] of PICTURES[shop.word]) {
      assert.ok(NEON[color], `${shop.word} ${color}`)
      for (const d of tubes) assert.match(d, /^M[^M]+$/, `${shop.word}: 관 하나는 한 줄이어야 한다`)
    }
  }
})

test('맞힌 글자는 같은 글자 자리에 모두 켜지고 다시 눌러도 그대로다', () => {
  const start = createRound(11) // happy
  const { round, event } = guess(start, 'P')
  assert.deepEqual(event, { type: 'lit', slots: [2, 3] })
  assert.equal(signText(round), '_ _ P P _')
  assert.deepEqual(start.found, [], '원래 상태는 바뀌지 않는다')
  assert.equal(guess(round, 'p').event, null)
  assert.equal(guess(round, '1').event, null)
})

test('틀리면 퓨즈가 하나씩 나가고 다 나가면 정전이다', () => {
  let round = createRound(25), events = [] // rainbow, 퓨즈 3
  for (const letter of 'xzqk') { const next = guess(round, letter); round = next.round; events.push(next.event?.type ?? null) }
  assert.deepEqual(events, ['blown', 'blown', 'lost', null])
  assert.equal(round.fuses, 0)
  assert.equal(round.status, 'lost')
})

test('별은 남은 퓨즈로 정해진다', () => {
  assert.deepEqual([5, 4, 3, 2, 1].map((left) => starsFor(left, 5)), [3, 2, 2, 1, 1])
  assert.deepEqual([3, 2, 1].map((left) => starsFor(left, 3)), [3, 2, 1])
  const done = solve(createRound(0))
  assert.equal(done.status, 'won')
  assert.equal(starsFor(done.fuses, done.max), 3)
})

test('모든 단어는 틀리지 않고 풀 수 있다', () => {
  SHOPS.forEach((shop, i) => assert.equal(solve(createRound(i)).status, 'won', shop.word))
})

test('예전 기록을 이어받고 깨진 값은 버린다', () => {
  assert.deepEqual(readStars({}, '[0,1,2,99,-1,"a"]', '{"0":3,"1":2,"5":9}').slice(0, 6), [3, 2, 1, 0, 0, 0])
  assert.deepEqual(readStars({ stars: [1, 3] }, '[0]', '{"0":2}').slice(0, 3), [2, 3, 0])
  for (const bad of [{ stars: 'x' }, { stars: { 0: 3 } }, 5, 'hi', {}]) assert.deepEqual(readStars(bad, '{broken', 'null'), Array(30).fill(0))
  assert.equal(firstDark([3, 1, 0, 2]), 2)
  assert.equal(firstDark(Array(30).fill(1)), -1)
  assert.equal(STAR_TOTAL, 90)
})
