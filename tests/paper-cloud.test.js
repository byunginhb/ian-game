import assert from 'node:assert/strict'
import { test } from 'node:test'
import sharp from 'sharp'
import { sanitizeHero, encodeCutout } from '../api/paper-army.js'
import { prepareCloud, mergeHeroes, publicHero } from '../src/pages/paperCloud.js'

const stats = { element: '불', name: '종이 테스트 용사', intro: '테스트', ultimate: '불꽃', energy: 72, power: 65, defense: 63, speed: 85, skill: 77, luck: 71 }

test('공용 데이터에는 로컬 관리 키나 원본 사진과 승패가 포함되지 않는다', () => {
  const local = prepareCloud({ id: 'm-1', ...stats, img: 'cutout', original: 'private', wins: 9 })
  const shared = sanitizeHero(publicHero(local))
  for (const key of ['id','cloudId','cloudKey','cloudVersion','img','original','wins']) assert.equal(shared[key], undefined)
  assert.equal(shared.name, stats.name)
  assert.equal(prepareCloud(local).cloudId, local.cloudId)
  assert.equal(prepareCloud(local).cloudKey, local.cloudKey)
  assert.ok(prepareCloud(local).cloudVersion > local.cloudVersion)
  assert.throws(() => sanitizeHero({ ...stats, power: 999 }))
  assert.throws(() => sanitizeHero({ ...stats, element: '__proto__' }))
})

test('원본·비트맵 폭탄·가짜 이미지 거부 및 투명 용사 WebP 재인코딩', async () => {
  const valid = await sharp({ create: { width: 40, height: 40, channels: 4, background: '#00000000' } }).composite([
    { input: { create: { width: 20, height: 20, channels: 4, background: '#fc5200ff' } }, top: 10, left: 10 },
  ]).png().toBuffer()
  const encoded = await encodeCutout('data:image/png;base64,' + valid.toString('base64'))
  const metadata = await sharp(Buffer.from(encoded, 'base64')).metadata()
  assert.equal(metadata.format, 'webp')
  assert.equal(metadata.hasAlpha, true)
  const opaque = await sharp({ create: { width: 40, height: 40, channels: 3, background: '#fc5200' } }).png().toBuffer()
  await assert.rejects(() => encodeCutout('data:image/png;base64,' + opaque.toString('base64')))
  await assert.rejects(() => encodeCutout('data:image/svg+xml;base64,PHN2Zz4='))
  await assert.rejects(() => encodeCutout('data:image/png;base64,YWJj'))
})

test('기기와 공용 용사 중복 제거, 숨김 및 상대 추가', () => {
  const mine = [{ id: 'm1', cloudId: 'c1' }]
  const remote = [{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }]
  const starters = [{ id: 's1' }, { id: 's2' }]
  assert.deepEqual(mergeHeroes(mine, remote, starters, ['c3','s2']).map((s) => s.id), ['m1','c2','s1'])
})
