// 공용 병영의 공개 데이터와 내 기기 전용 관리 키는 서로 분리한다.
const STATS = ['energy','power','defense','speed','skill','luck']
const TEXTS = ['name','intro','ultimate','elementReason', ...STATS.map((s) => s + 'Reason')]
export const prepareCloud = (hero) => ({
  ...hero, cloudId: hero.cloudId || crypto.randomUUID(), cloudKey: hero.cloudKey || crypto.randomUUID(),
  cloudRevision: crypto.randomUUID(), cloudVersion: Math.max(Date.now(), (hero.cloudVersion || 0) + 1), cloudDirty: true,
})
export function publicHero(hero) {
  return Object.fromEntries(['element', ...STATS, ...TEXTS].map((k) => [k, hero[k]]))
}
export function mergeHeroes(mine, remote, starters, hidden) {
  const owned = new Set(mine.map((s) => s.cloudId).filter(Boolean))
  return [...mine, ...remote.filter((s) => !owned.has(s.id) && !hidden.includes(s.id)), ...starters.filter((s) => !hidden.includes(s.id))]
}
export async function saveCloud(hero, signal) {
  const res = await fetch('/api/paper-army', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
    body: JSON.stringify({ action: 'save', id: hero.cloudId, key: hero.cloudKey, version: hero.cloudVersion, hero: publicHero(hero), image: hero.img }),
  })
  if (!res.ok) throw new Error('cloud')
  return res.json()
}
export async function removeCloud(hero) {
  const res = await fetch('/api/paper-army', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'remove', id: hero.cloudId, key: hero.cloudKey }),
  })
  if (!res.ok) throw new Error('cloud')
}
export async function listCloud(limit, signal) {
  const res = await fetch('/api/paper-army?limit=' + limit, { cache: 'no-store', signal })
  if (!res.ok) throw new Error('cloud')
  const body = await res.json()
  if (!Array.isArray(body.heroes)) throw new Error('cloud')
  return body
}
