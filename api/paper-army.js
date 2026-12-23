/* global process, Buffer */
import { createHash, createHmac } from 'node:crypto'
import { neon } from '@neondatabase/serverless'
import sharp from 'sharp'

const ELEMENTS = new Set(['불','물','풀','전기','땅','바람','곤충','동물','독','강철','악','요정','마법','용암'])
const STATS = ['energy','power','defense','speed','skill','luck']
const TEXTS = ['name','intro','ultimate','elementReason', ...STATS.map((s) => s + 'Reason')]
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_HEROES = 1000
const MAX_INPUT = 500000

export function sanitizeHero(raw) {
  if (!raw || !ELEMENTS.has(raw.element)) throw new Error('element')
  const hero = { element: raw.element }
  for (const key of STATS) {
    if (!Number.isInteger(raw[key]) || raw[key] < 40 || raw[key] > 100) throw new Error('stat')
    hero[key] = raw[key]
  }
  for (const key of TEXTS) {
    const value = typeof raw[key] === 'string' ? Array.from(raw[key].slice(0, 256)).filter((ch) => ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) !== 127).join('').trim().slice(0, key === 'name' ? 16 : 64) : ''
    hero[key] = value || (key === 'name' ? 'Paper Hero' : '')
  }
  return hero
}

export async function encodeCutout(value) {
  if (typeof value !== 'string' || value.length > MAX_INPUT || !/^data:image\/(png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) throw new Error('image')
  const image = sharp(Buffer.from(value.split(',')[1], 'base64'), { limitInputPixels: 512 * 512, failOn: 'error' })
  const metadata = await image.metadata()
  if (!['png','webp'].includes(metadata.format) || !metadata.hasAlpha || metadata.pages > 1 || metadata.width > 512 || metadata.height > 512) throw new Error('cutout')
  const stats = await image.stats()
  if (stats.isOpaque) throw new Error('cutout')
  const output = await image.resize(280, 280, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()
  if (output.length > 130000) throw new Error('size')
  return output.toString('base64')
}

let schemaReady
function ensureSchema(sql) {
  if (!schemaReady) {
    schemaReady = sql.transaction([
      sql`SELECT pg_advisory_xact_lock(71221404)`,
      sql`CREATE TABLE IF NOT EXISTS paper_army_heroes (
        id uuid PRIMARY KEY, owner_hash text NOT NULL, payload jsonb NOT NULL, image bytea NOT NULL, version bigint NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
      )`,
      sql`ALTER TABLE paper_army_heroes ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 0`,
      sql`CREATE TABLE IF NOT EXISTS paper_army_deleted (id uuid PRIMARY KEY, owner_hash text NOT NULL, deleted_at timestamptz NOT NULL DEFAULT now())`,
      sql`CREATE INDEX IF NOT EXISTS paper_army_heroes_created ON paper_army_heroes (created_at DESC, id DESC)`,
      sql`CREATE TABLE IF NOT EXISTS paper_army_limits (
        day date NOT NULL, fingerprint text NOT NULL, count integer NOT NULL, PRIMARY KEY (day, fingerprint)
      )`,
    ]).catch((error) => { schemaReady = undefined; throw error })
  }
  return schemaReady
}
const ownerHash = (key) => createHash('sha256').update(key).digest('hex')
function sameOrigin(req) {
  try { return new URL(req.headers.origin).host === req.headers.host } catch { return false }
}
async function allowWrite(sql, req, secret) {
  const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim()
  const day = new Date().toISOString().slice(0, 10)
  const fingerprint = createHmac('sha256', secret).update(day + ':' + ip).digest('hex')
  await sql`DELETE FROM paper_army_limits WHERE day < CURRENT_DATE - 1`
  const rows = await sql`INSERT INTO paper_army_limits (day, fingerprint, count) VALUES (CURRENT_DATE, ${fingerprint}, 1)
      ON CONFLICT (day, fingerprint) DO UPDATE SET count=paper_army_limits.count+1
      WHERE paper_army_limits.count < 80 RETURNING count`
  return rows.length > 0
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Robots-Tag', 'noindex, nofollow')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  if (!['GET','POST'].includes(req.method)) return res.status(405).json({ error: 'method' })
  if (req.method === 'POST' && !sameOrigin(req)) return res.status(403).json({ error: 'origin' })
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL
  if (!url) return res.status(503).json({ error: 'not-configured' })
  try {
    const sql = neon(url)
    await ensureSchema(sql)
    if (req.method === 'GET') {
      const imageId = req.query?.image
      if (imageId) {
        if (!UUID.test(imageId)) return res.status(400).json({ error: 'id' })
        const rows = await sql`SELECT encode(image, 'base64') AS picture FROM paper_army_heroes WHERE id=${imageId}::uuid`
        if (!rows.length) return res.status(404).json({ error: 'missing' })
        res.setHeader('Content-Type', 'image/webp')
        res.setHeader('Cache-Control', 'private, max-age=60')
        return res.status(200).send(Buffer.from(rows[0].picture, 'base64'))
      }
      const limit = Math.min(MAX_HEROES, Math.max(1, Number.parseInt(req.query?.limit, 10) || 40))
      const rows = await sql`SELECT id::text, payload, updated_at FROM paper_army_heroes ORDER BY created_at DESC,id DESC LIMIT ${limit + 1}`
      return res.status(200).json({ heroes: rows.slice(0, limit).map((r) => ({
        ...r.payload, id: r.id,
        img: '/api/paper-army?image=' + r.id + '&v=' + encodeURIComponent(String(r.updated_at)),
      })), hasMore: rows.length > limit })
    }
    const { id, key, action, hero, image, version } = req.body || {}
    if (typeof id !== 'string' || !UUID.test(id) || typeof key !== 'string' || !UUID.test(key)) return res.status(400).json({ error: 'id' })
    const owner = ownerHash(key)
    if (!['save','remove'].includes(action)) return res.status(400).json({ error: 'action' })
    if (!await allowWrite(sql, req, url)) return res.status(429).json({ error: 'limit' })
    if (action === 'remove') {
      await sql.transaction([
        sql`SELECT pg_advisory_xact_lock(71221405)`,
        sql`INSERT INTO paper_army_deleted (id, owner_hash) SELECT ${id}::uuid, ${owner}
          WHERE NOT EXISTS (SELECT 1 FROM paper_army_heroes WHERE id=${id}::uuid AND owner_hash<>${owner})
          ON CONFLICT (id) DO NOTHING`,
        sql`DELETE FROM paper_army_heroes WHERE id=${id}::uuid AND owner_hash=${owner}`,
      ])
      return res.status(200).json({ ok: true })
    }
    if (!Number.isSafeInteger(version) || version < 1 || version > Date.now() + 86400000) return res.status(400).json({ error: 'version' })
    let payload, picture
    try { payload = sanitizeHero(hero); picture = await encodeCutout(image) } catch { return res.status(400).json({ error: 'cutout-or-stats' }) }
    const [, rows] = await sql.transaction([
      sql`SELECT pg_advisory_xact_lock(71221405)`,
      sql`INSERT INTO paper_army_heroes (id, owner_hash, payload, image, version)
        SELECT ${id}::uuid, ${owner}, ${JSON.stringify(payload)}::jsonb, decode(${picture}, 'base64'), ${version}
        WHERE NOT EXISTS (SELECT 1 FROM paper_army_deleted WHERE id=${id}::uuid)
          AND ((SELECT count(*) FROM paper_army_heroes) < ${MAX_HEROES}
           OR EXISTS (SELECT 1 FROM paper_army_heroes WHERE id=${id}::uuid))
        ON CONFLICT (id) DO UPDATE SET payload=EXCLUDED.payload,image=EXCLUDED.image,version=EXCLUDED.version,updated_at=now()
        WHERE paper_army_heroes.owner_hash=EXCLUDED.owner_hash AND paper_army_heroes.version<=EXCLUDED.version RETURNING id`,
    ])
    if (!rows.length) {
      const current = await sql`SELECT id FROM paper_army_heroes WHERE id=${id}::uuid AND owner_hash=${owner} AND version>${version}`
      if (!current.length) return res.status(409).json({ error: 'full-or-owner' })
    }
    return res.status(200).json({ ok: true })
  } catch {
    return res.status(503).json({ error: 'cloud-unavailable' })
  }
}
