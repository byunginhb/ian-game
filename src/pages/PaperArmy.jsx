import { language, localize } from '../lib/locale.js'
import { useState, useEffect, useRef } from 'react'
import { gameClock } from '../lib/gameClock'
import { removeBackground, keepMainParts } from './paperCutout'
import { EL, MOVES, ULT_KIND } from './paperElements'
import Race from './PaperRace'
import { prepareCloud, mergeHeroes, saveCloud, removeCloud, listCloud } from './paperCloud'
import './PaperArmy.css'

const STORE_KEY = 'paper-army-v1'
const HIDE_KEY = 'paper-army-hidden' // 내보낸 연습 병사 id 목록

const PAPER_COLORS = ['#ff5a5f', '#ffb400', '#00c2a8', '#3d8bff', '#a86bff', '#ff7ac6', '#7ed957']

const STARTERS = [
  {
    id: 's-frog', emoji: '🐸', name: localize('폴짝 개구리 병장', 'Sgt. Hopper'), intro: localize('연습 상대! 통통 튀는 초록 용사예요.', 'A bouncy green training partner.'), element: '풀',
    energy: 72, power: 60, defense: 64, speed: 78, skill: 66, luck: 70, ultimate: localize('폴짝폴짝 잎사귀 폭풍', 'Leaf Storm'),
    defenseReason: localize('말랑한 몸이 충격을 받아넘겨요.', 'A soft body absorbs hits.'), speedReason: localize('폴짝폴짝 뛰어서 빨라요.', 'Long jumps make this frog quick.'), luckReason: localize('웃는 얼굴이 복을 불러요.', 'That smile brings good luck.'),
    energyReason: localize('몸통이 통통해서 잘 버텨요.', 'A round body can take a hit.'), powerReason: localize('뒷다리 점프가 힘차요.', 'Strong back legs power every jump.'), skillReason: localize('다리 접기가 꽤 까다로워요.', 'The legs take skill to fold.'), elementReason: localize('온몸이 풀잎 같은 초록이에요.', 'Bright green from head to toe.'),
  },
  {
    id: 's-plane', emoji: '✈️', name: localize('쌩쌩 비행기 대위', 'Captain Jet'), intro: localize('연습 상대! 하늘을 가르는 날쌘 용사예요.', 'A speedy training partner from the skies.'), element: '바람',
    energy: 58, power: 70, defense: 48, speed: 92, skill: 76, luck: 62, ultimate: localize('회오리 급강하', 'Spiral Dive'),
    defenseReason: localize('날개가 얇아서 잘 구겨져요.', 'Thin wings crumple easily.'), speedReason: localize('하늘을 쌩쌩 날아다녀요.', 'This plane zips through the air.'), luckReason: localize('바람이 도와줄 때가 있어요.', 'A breeze can lend a hand.'),
    energyReason: localize('몸이 얇아서 조금 약해요.', 'A thin body is a little fragile.'), powerReason: localize('뾰족한 코로 쌩 하고 찔러요.', 'A pointy nose leads the charge.'), skillReason: localize('날개 균형이 아주 정교해요.', 'The wings balance perfectly.'), elementReason: localize('바람을 타고 나는 모양이에요.', 'Made to ride the wind.'),
  },
  {
    id: 's-boat', emoji: '⛵', name: localize('둥실 종이배 선장', 'Captain Bob'), intro: localize('연습 상대! 물 위에서는 누구보다 든든해요.', 'A trusty training partner on the water.'), element: '물',
    energy: 80, power: 62, defense: 78, speed: 55, skill: 58, luck: 66, ultimate: localize('출렁출렁 큰 파도', 'Tidal Wave'),
    defenseReason: localize('두 겹 바닥이 든든해요.', 'A double hull adds strength.'), speedReason: localize('물결 따라 천천히 가요.', 'Drifts slowly with the current.'), luckReason: localize('순풍을 자주 만나요.', 'Often catches a fair wind.'),
    energyReason: localize('바닥이 넓어서 잘 안 넘어져요.', 'A wide base keeps this boat steady.'), powerReason: localize('돛으로 힘껏 밀어붙여요.', 'The sail gives an extra push.'), skillReason: localize('접는 방법은 쉬운 편이에요.', 'A simple design to fold.'), elementReason: localize('물 위를 떠다니는 배니까요.', 'Built to float on water.'),
  },
  {
    id: 's-star', emoji: '✴️', name: localize('번쩍 표창 닌자', 'Spark Ninja'), intro: localize('연습 상대! 빙글빙글 돌며 번쩍이는 용사예요.', 'A spinning, sparkling training partner.'), element: '전기',
    energy: 60, power: 74, defense: 52, speed: 84, skill: 70, luck: 74, ultimate: localize('빙글빙글 번개 표창', 'Lightning Star'),
    defenseReason: localize('얇아서 막는 건 서툴러요.', 'Thin blades offer little cover.'), speedReason: localize('빙글빙글 돌며 날아가요.', 'Spins through the air.'), luckReason: localize('별 모양이라 운이 좋아요.', 'Stars bring good luck.'),
    energyReason: localize('납작해서 맞으면 조금 아파요.', 'Flat shapes bend easily.'), powerReason: localize('뾰족한 끝이 네 개나 있어요.', 'Four sharp points give extra power.'), skillReason: localize('두 장을 끼워 맞춰야 해요.', 'Two sheets fit together perfectly.'), elementReason: localize('번개처럼 뾰족뾰족한 모양이에요.', 'Sharp angles look like lightning.'),
  },
  {
    id: 's-fox', emoji: '🦊', name: localize('활활 여우 중사', 'Sgt. Ember'), intro: localize('연습 상대! 꼬리에 불꽃을 단 재빠른 용사예요.', 'A quick training partner with a fiery tail.'), element: '불',
    energy: 66, power: 76, defense: 56, speed: 80, skill: 72, luck: 64, ultimate: localize('활활 불꽃 꼬리치기', 'Flame Tail'),
    energyReason: localize('몸집은 작아도 야무져요.', 'Small but tough.'), powerReason: localize('뾰족한 귀와 주둥이로 찔러요.', 'Sharp ears and a pointy snout.'), defenseReason: localize('몸이 가늘어서 막기는 어려워요.', 'A slim body offers little cover.'), speedReason: localize('살금살금 재빨라요.', 'Quick and quiet.'), skillReason: localize('얼굴 접기가 섬세해요.', 'Folding the face takes care.'), luckReason: localize('꾀가 많아 위기를 잘 넘겨요.', 'Clever tricks save the day.'), elementReason: localize('불꽃 같은 주황색이에요.', 'Orange as a flame.'),
  },
  {
    id: 's-turtle', emoji: '🐢', name: localize('든든 거북 상사', 'Major Shell'), intro: localize('연습 상대! 느리지만 절대 물러서지 않아요.', 'A slow but fearless training partner.'), element: '땅',
    energy: 88, power: 58, defense: 92, speed: 42, skill: 62, luck: 68, ultimate: localize('쿵쿵 바위 등껍질', 'Boulder Shell'),
    energyReason: localize('몸이 묵직해서 오래 버텨요.', 'A heavy build gives stamina.'), powerReason: localize('천천히 꾹 밀어붙여요.', 'Pushes ahead with steady force.'), defenseReason: localize('단단한 등껍질이 방패예요.', 'A hard shell makes a great shield.'), speedReason: localize('엉금엉금 느려요.', 'Moves at a crawl.'), skillReason: localize('등껍질 무늬가 꼼꼼해요.', 'An intricate shell pattern.'), luckReason: localize('오래 살아서 복이 많아요.', 'A long life brings good luck.'), elementReason: localize('바위처럼 단단한 모습이에요.', 'Solid as a rock.'),
  },
]

const rnd = (a, b) => a + Math.random() * (b - a)
const pick = (arr) => arr[(Math.random() * arr.length) | 0]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const maxHp = (s) => 150 + s.energy * 3
// 능력치: [키, 이름, 그림, 색, 전투에서 하는 일]
const STATS = [
  ['energy', localize('에너지', 'Energy'), '❤️', '#ff5a7a', localize('체력이 많아져요', 'More health')],
  ['power', localize('파워', 'Power'), '💪', '#ff9f1c', localize('공격이 세져요', 'Stronger attacks')],
  ['defense', localize('방어', 'Defense'), '🛡️', '#3d8bff', localize('맞아도 덜 아파요', 'Take less damage')],
  ['speed', localize('스피드', 'Speed'), '💨', '#00c2a8', localize('먼저 공격하고 잘 피해요', 'Strike first and dodge')],
  ['skill', localize('기술', 'Skill'), '✨', '#7c5cff', localize('필살기가 빨리 차고 세져요', 'Stronger specials charge faster')],
  ['luck', localize('행운', 'Luck'), '🍀', '#5bbf3a', localize('급소를 잘 맞혀요', 'More critical hits')],
]
const stars = (s) => {
  const t = STATS.reduce((n, [k]) => n + s[k], 0)
  return t >= 480 ? 5 : t >= 435 ? 4 : t >= 390 ? 3 : 2
}
// 예전에 만든 병사에는 없는 능력치를 기존 값에서 정해 채운다(매번 같은 값)
const fillStats = (s) => ({
  defense: 40 + ((s.energy * 7 + s.power * 3) % 51), speed: 40 + ((s.skill * 7 + s.power * 5) % 51), luck: 40 + ((s.energy * 3 + s.skill * 11) % 51),
  defenseReason: localize('몸이 단단해 보여요.', 'Looks sturdy.'), speedReason: localize('가볍고 날쌔 보여요.', 'Looks quick and light.'), luckReason: localize('보고 있으면 기분이 좋아져요.', 'A cheerful sight.'),
  ...s,
})

// ── 소리 ──────────────────────────────────────────────
const sfx = (() => {
  let ctx = null
  const api = { muted: false }
  const ac = () => {
    if (api.muted) return null
    try {
      ctx ||= new (window.AudioContext || window.webkitAudioContext)()
      if (ctx.state === 'suspended') ctx.resume()
      return ctx
    } catch { return null }
  }
  const tone = (f0, f1, dur, type = 'square', vol = 0.1, delay = 0) => {
    const c = ac()
    if (!c) return
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + delay
    o.type = type
    o.frequency.setValueAtTime(f0, t)
    o.frequency.exponentialRampToValueAtTime(f1, t + dur)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    o.connect(g).connect(c.destination)
    o.start(t)
    o.stop(t + dur)
  }
  const noise = (dur, vol = 0.25) => {
    const c = ac()
    if (!c) return
    const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = buf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2
    const src = c.createBufferSource(), g = c.createGain()
    src.buffer = buf
    g.gain.value = vol
    src.connect(g).connect(c.destination)
    src.start()
  }
  api.blip = () => tone(700, 1100, 0.06, 'square', 0.05)
  api.whoosh = () => tone(260, 900, 0.16, 'sawtooth', 0.05)
  api.hit = () => { noise(0.16, 0.22); tone(190, 55, 0.18, 'square', 0.12) }
  api.crit = () => { noise(0.25, 0.3); tone(900, 120, 0.25, 'sawtooth', 0.12) }
  api.charge = () => { tone(110, 1300, 1.3, 'sawtooth', 0.07); tone(220, 2600, 1.3, 'sine', 0.05) }
  api.boom = () => { noise(0.8, 0.45); tone(140, 28, 0.8, 'sine', 0.35) }
  api.ko = () => { noise(1, 0.4); tone(600, 40, 1, 'sawtooth', 0.15) }
  api.fanfare = () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.24, 'square', 0.09, i * 0.13))
  api.summon = () => [392, 523, 659, 1047].forEach((f, i) => tone(f, f * 1.02, 0.3, 'triangle', 0.12, i * 0.1))
  return api
})()

// ── 저장 ──────────────────────────────────────────────
const cleanList = (list) => (Array.isArray(list) ? list.filter((s) => s && s.id && EL[s.element]).map(fillStats) : [])
// 예전 저장 자리(localStorage). 용량이 약 5MB라 20명쯤이 한계여서 지금은 아래 IndexedDB로 옮겨 쓴다.
function loadMine() {
  try { return cleanList(JSON.parse(localStorage.getItem(STORE_KEY) || '[]')) } catch { return [] }
}
// 병사 목록을 통째로 한 칸('mine')에 넣는다. 인원 제한 없음(기기 저장 공간이 허락하는 만큼).
const idb = (mode, run) => new Promise((resolve, reject) => {
  const open = indexedDB.open('paper-army', 1)
  open.onupgradeneeded = () => open.result.createObjectStore('kv')
  open.onerror = () => reject(open.error)
  open.onsuccess = () => {
    const tx = open.result.transaction('kv', mode), req = run(tx.objectStore('kv'))
    tx.oncomplete = () => { open.result.close(); resolve(req.result) }
    tx.onerror = tx.onabort = () => { open.result.close(); reject(tx.error) }
  }
})

// ── 사진 처리 ─────────────────────────────────────────
async function fileToCanvas(file, max) {
  let bmp
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }) } catch { bmp = await createImageBitmap(file) }
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const cv = document.createElement('canvas')
  cv.width = Math.round(bmp.width * k)
  cv.height = Math.round(bmp.height * k)
  cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height)
  return cv
}

// AI가 알려 준 영역만 잘라 배경을 지우고, 투명 여백을 다듬어 PNG로 만든다.
function makeCutout(src, box) {
  const [t, l, b, r] = box.map((v) => v / 1000)
  // AI 영역은 사진의 6%쯤 어긋나곤 해서 넉넉히 넓힌다. 실제 오려내기는 배경색으로 하므로 넓어도 괜찮다.
  const padX = Math.max((r - l) * 0.3, 0.1), padY = Math.max((b - t) * 0.3, 0.1)
  const sx = Math.max(0, (l - padX) * src.width), sy = Math.max(0, (t - padY) * src.height)
  const sw = Math.min(src.width, (r + padX) * src.width) - sx, sh = Math.min(src.height, (b + padY) * src.height) - sy
  const k = Math.min(1, 560 / Math.max(sw, sh)) // 넉넉한 해상도에서 오린 뒤 아래에서 저장 크기로 줄인다
  const w = Math.max(8, Math.round(sw * k)), h = Math.max(8, Math.round(sh * k))
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(src, sx, sy, sw, sh, 0, 0, w, h)
  const data = ctx.getImageData(0, 0, w, h)

  if (!removeBackground(data.data, w, h)) {
    // 배경을 못 가려냈으면 사진을 둥근 딱지 모양으로 쓴다
    const out = document.createElement('canvas'), fit = Math.min(1, 280 / Math.max(w, h))
    out.width = Math.round(w * fit)
    out.height = Math.round(h * fit)
    const o = out.getContext('2d')
    o.scale(fit, fit)
    o.beginPath()
    if (o.roundRect) o.roundRect(0, 0, w, h, Math.min(w, h) * 0.18); else o.rect(0, 0, w, h) // 구형 iOS
    o.clip()
    o.drawImage(cv, 0, 0)
    return { img: out.toDataURL('image/png'), isolated: false }
  }
  ctx.putImageData(data, 0, 0)
  return { img: trimToPng(cv, data), isolated: true }
}

// 투명 여백을 잘라 내고 저장 크기(긴 쪽 280px)로 줄인 PNG를 만든다.
function trimToPng(cv, data) {
  const w = cv.width, h = cv.height
  let x0 = w, y0 = h, x1 = 0, y1 = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!data.data[(y * w + x) * 4 + 3]) continue
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
  }
  const out = document.createElement('canvas')
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, fit = Math.min(1, 280 / Math.max(cw, ch))
  out.width = Math.max(1, Math.round(cw * fit))
  out.height = Math.max(1, Math.round(ch * fit))
  out.getContext('2d').drawImage(cv, x0, y0, cw, ch, 0, 0, out.width, out.height)
  return out.toDataURL('image/png')
}

// 분할 모델로 앞쪽 주인공만 오려 낸다. 배경이 복잡해도 된다. 사진은 기기 밖으로 나가지 않는다.
// 계산은 paperCutWorker.js(별도 작업 스레드)에서 돌아 화면이 멈추지 않는다.
let cutWorker = null, cutSeq = 0
const cutJobs = new Map()
function getCutWorker() {
  if (cutWorker) return cutWorker
  cutWorker = new Worker(new URL('./paperCutWorker.js', import.meta.url), { type: 'module' })
  cutWorker.onmessage = ({ data }) => {
    const job = cutJobs.get(data.id)
    cutJobs.delete(data.id)
    if (job) data.out ? job.resolve(data.out) : job.reject(new Error(data.error))
  }
  cutWorker.onerror = () => {
    cutJobs.forEach((job) => job.reject(new Error('worker')))
    cutJobs.clear()
    cutWorker = null
  }
  return cutWorker
}
const segment = (photo) => new Promise((resolve, reject) => {
  const id = ++cutSeq
  cutJobs.set(id, { resolve, reject })
  getCutWorker().postMessage({ id, photo })
})

async function smartCutout(src) {
  const photo = await new Promise((r) => src.toBlob(r, 'image/jpeg', 0.92))
  const bmp = await createImageBitmap(await segment(photo))
  const cv = document.createElement('canvas')
  cv.width = bmp.width
  cv.height = bmp.height
  const ctx = cv.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(bmp, 0, 0)
  const data = ctx.getImageData(0, 0, cv.width, cv.height)
  if (!keepMainParts(data.data, cv.width, cv.height)) throw new Error('empty')
  ctx.putImageData(data, 0, 0)
  return trimToPng(cv, data)
}
const CUT_WAIT = 800
// 감정 API에는 원본 대신 이미 배경을 제거한 작은 용사만 보낸다.
async function cutoutForAppraisal(png) {
  const image = new Image()
  image.src = png
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, 0, 0)
  return canvas.toDataURL('image/jpeg', 0.9)
}

// AI 연결이 안 될 때 쓰는 대체 감정: 사진 가운데 색으로 속성을 정한다.
function localGuess(src) {
  const w = src.width, h = src.height
  const d = src.getContext('2d').getImageData(w * 0.35, h * 0.35, Math.max(1, w * 0.3), Math.max(1, h * 0.3)).data
  let r = 0, g = 0, b = 0
  for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2] }
  const n = d.length / 4
  r /= n; g /= n; b /= n
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0
  let hue = 0
  if (mx !== mn) {
    hue = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4
    hue = (hue * 60 + 360) % 360
  }
  const element = sat < 0.22 ? (mx < 110 ? '땅' : '바람')
    : hue < 35 || hue >= 330 ? '불' : hue < 70 ? '전기' : hue < 170 ? '풀' : hue < 260 ? '물' : '바람'
  const seed = Math.round(r * 3 + g * 5 + b * 7)
  const st = (k) => 55 + ((seed * k) % 36)
  const adj = pick([localize('용감한', 'Brave'), localize('씩씩한', 'Bold'), localize('날쌘', 'Quick'), localize('든든한', 'Stout'), localize('반짝이는', 'Bright'), localize('늠름한', 'Noble')])
  return {
    name: localize(`${adj} ${element} 용사`, `${adj} ${EL[element].label} Hero`), intro: localize('사진에서 태어난 새 용사예요.', 'A new hero from your photo.'), element,
    energy: st(7), power: st(11), defense: st(17), speed: st(19), skill: st(13), luck: st(23),
    defenseReason: localize('몸이 단단해 보여요.', 'Looks sturdy.'), speedReason: localize('가볍고 날쌔 보여요.', 'Looks quick and light.'), luckReason: localize('보고 있으면 기분이 좋아져요.', 'A cheerful sight.'),
    energyReason: localize('단단하고 튼튼해 보여요.', 'Looks tough and strong.'), powerReason: localize('색이 또렷해서 힘이 느껴져요.', 'Bold colors show power.'),
    skillReason: localize('모양이 또렷하고 멋져요.', 'A striking shape.'), elementReason: localize(`색이 ${element} 속성과 닮았어요.`, `Its colors match ${EL[element].label}.`),
    ultimate: localize(`${element}의 대폭풍`, `${EL[element].label} Storm`), box: [0, 0, 1000, 1000],
  }
}

// ── 전투 특수효과(캔버스) ────────────────────────────
function part(fx, x, y, vx, vy, el, o = {}) {
  const c = EL[el]
  fx.parts.push({
    x, y, vx, vy, g: c.g, drag: 0.955, life: 0, max: rnd(26, 58), size: rnd(3, 9),
    color: pick(c.colors), shape: c.shape, rot: rnd(0, 6.3), vr: rnd(-0.3, 0.3), ...o,
  })
}
function burst(fx, x, y, el, n, power = 1) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, Math.PI * 2), sp = rnd(1, 9) * power
    part(fx, x, y, Math.cos(a) * sp, Math.sin(a) * sp, el, { size: rnd(3, 9) * (0.7 + power * 0.3) })
  }
  // 어떤 속성이든 흰 불꽃을 섞어 타격감을 준다
  for (let i = 0; i < n / 3; i++) {
    const a = rnd(0, Math.PI * 2), sp = rnd(4, 14) * power
    fx.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0, drag: 0.9, life: 0, max: rnd(10, 22), size: 2, color: '#ffffff', shape: 'spark', rot: 0, vr: 0 })
  }
  fx.rings.push({ x, y, r: 8, vr: 9 * power, life: 0, max: 26, color: EL[el].color, w: 7 * power })
}
function popText(fx, x, y, str, size, color) {
  fx.parts.push({ x, y, vx: rnd(-0.6, 0.6), vy: -2.2, g: 0.03, drag: 0.97, life: 0, max: 62, size, color, shape: 'text', str, rot: 0, vr: 0 })
}
function confetti(fx, W, n) {
  for (let i = 0; i < n; i++) {
    fx.parts.push({ x: rnd(0, W), y: -10, vx: rnd(-1.5, 1.5), vy: rnd(1, 4), g: 0.03, drag: 0.99, life: 0, max: rnd(120, 200), size: rnd(5, 10), color: pick(PAPER_COLORS), shape: 'paper', rot: rnd(0, 6), vr: rnd(-0.2, 0.2) })
  }
}

function stepFx(fx, W, tick) {
  fx.emitters = fx.emitters.filter((e) => {
    e.t++
    const k = Math.min(1, e.t / e.dur)
    if (e.orbit) {
      // 목표 둘레를 돌며 좁혀 든다(회오리)
      const a = e.t * 0.5 + e.phase, r = e.orbit * (1 - k * 0.7)
      e.x = e.to.x + Math.cos(a) * r
      e.y = e.to.y + Math.sin(a) * r * 0.6
    } else {
      e.x = e.from.x + (e.to.x - e.from.x) * k
      e.y = e.from.y + (e.to.y - e.from.y) * k - Math.sin(Math.PI * k) * e.arc
    }
    // rise: 바닥을 훑으며 위로 솟구치는 조각(파도·돌기둥)
    for (let i = 0; i < 4; i++) part(fx, e.x + rnd(-6, 6), e.y + rnd(-6, 6), rnd(-1.5, 1.5), e.rise ? rnd(-8, -2) : rnd(-1.5, 1.5), e.el, { max: rnd(12, 26) })
    if (k >= 1) { e.done(); return false }
    return true
  })
  fx.bolts = fx.bolts.filter((b) => ++b.life < b.max)
  fx.pillars = fx.pillars.filter((p) => ++p.life < p.max)
  fx.rings = fx.rings.filter((r) => { r.r += r.vr; r.vr *= 0.94; return ++r.life < r.max })
  fx.parts = fx.parts.filter((p) => {
    p.vx *= p.drag
    p.vy = p.vy * p.drag + p.g
    p.x += p.vx
    p.y += p.vy
    p.rot += p.vr
    return ++p.life < p.max
  })
  if (fx.parts.length > 900) fx.parts.splice(0, fx.parts.length - 900)
  if (fx.party && tick % 2 === 0) confetti(fx, W, 3)
  fx.flash *= 0.88
}

function drawFx(ctx, fx, W, H) {
  ctx.clearRect(0, 0, W, H)
  ctx.globalCompositeOperation = 'lighter'
  for (const p of fx.pillars) {
    const a = 1 - p.life / p.max, half = 70 * a + 10
    const grad = ctx.createLinearGradient(p.x - half, 0, p.x + half, 0)
    grad.addColorStop(0, 'transparent')
    grad.addColorStop(0.5, p.color)
    grad.addColorStop(1, 'transparent')
    ctx.globalAlpha = a
    ctx.fillStyle = grad
    ctx.fillRect(p.x - half, 0, half * 2, H)
    ctx.fillStyle = '#fff'
    ctx.fillRect(p.x - half * 0.18, 0, half * 0.36, H)
  }
  for (const r of fx.rings) {
    const a = 1 - r.life / r.max
    ctx.globalAlpha = a
    ctx.strokeStyle = r.color
    ctx.lineWidth = Math.max(1, r.w * a)
    ctx.beginPath()
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2)
    ctx.stroke()
  }
  for (const e of fx.emitters) {
    ctx.globalAlpha = 0.55
    ctx.fillStyle = EL[e.el].color
    ctx.beginPath()
    ctx.arc(e.x, e.y, 20, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.arc(e.x, e.y, 8, 0, Math.PI * 2)
    ctx.fill()
  }
  for (const b of fx.bolts) {
    // 매 프레임 새로 꺾어서 지직거리는 번개
    const dx = b.b.x - b.a.x, dy = b.b.y - b.a.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len
    ctx.beginPath()
    ctx.moveTo(b.a.x, b.a.y)
    for (let i = 1; i < 9; i++) {
      const j = rnd(-1, 1) * (b.j || 22)
      ctx.lineTo(b.a.x + (dx * i) / 9 + nx * j, b.a.y + (dy * i) / 9 + ny * j)
    }
    ctx.lineTo(b.b.x, b.b.y)
    ctx.globalAlpha = 0.6 * (1 - b.life / b.max)
    ctx.strokeStyle = b.color
    ctx.lineWidth = 12
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 3
    ctx.stroke()
  }
  for (const p of fx.parts) {
    const a = 1 - p.life / p.max
    const solid = p.shape === 'leaf' || p.shape === 'rock' || p.shape === 'paper' || p.shape === 'text'
    ctx.globalCompositeOperation = solid ? 'source-over' : 'lighter'
    ctx.globalAlpha = p.shape === 'text' ? Math.min(1, a * 3) : a
    ctx.fillStyle = ctx.strokeStyle = p.color
    if (p.shape === 'glow') {
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size * a + 1, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = a * 0.12
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size * 2, 0, Math.PI * 2)
      ctx.fill()
    } else if (p.shape === 'spark') {
      ctx.lineWidth = Math.max(1.5, p.size * 0.4)
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(p.x - p.vx * 2.5, p.y - p.vy * 2.5)
      ctx.stroke()
    } else if (p.shape === 'arc') {
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size * 2.2, p.rot, p.rot + 1.9)
      ctx.stroke()
    } else if (p.shape === 'text') {
      const s = p.size * (1 + Math.max(0, 8 - p.life) / 8)
      ctx.font = `900 ${s}px system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.lineJoin = 'round'
      ctx.lineWidth = s / 5
      ctx.strokeStyle = '#1a0b2e'
      const half = ctx.measureText(p.str).width / 2 + 8
      const tx = Math.max(half, Math.min(W - half, p.x)) // 화면 밖으로 잘리지 않게
      ctx.strokeText(p.str, tx, p.y)
      ctx.fillText(p.str, tx, p.y)
    } else {
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot)
      if (p.shape === 'leaf') {
        ctx.beginPath()
        ctx.ellipse(0, 0, p.size * 1.5, p.size * 0.6, 0, 0, Math.PI * 2)
        ctx.fill()
      } else if (p.shape === 'paper') {
        ctx.scale(1, Math.cos(p.rot * 2.5))
        ctx.fillRect(-p.size, -p.size * 0.6, p.size * 2, p.size * 1.2)
      } else {
        ctx.fillRect(-p.size, -p.size, p.size * 2, p.size * 2)
      }
      ctx.restore()
    }
  }
  ctx.globalCompositeOperation = 'source-over'
  if (fx.flash > 0.02) {
    ctx.globalAlpha = Math.min(1, fx.flash)
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, W, H)
  }
  ctx.globalAlpha = 1
}

// ── 공용 조각 ─────────────────────────────────────────
function Figure({ s, className = '', lazy = false }) {
  return s.img
    ? <img className={`pa-fig ${className}`} src={s.img} alt={s.name} draggable={false} loading={lazy ? 'lazy' : 'eager'} />
    : <span className={`pa-fig pa-fig-emoji ${className}`} role="img" aria-label={s.name}>{s.emoji}</span>
}

// 병사 주변에서 깜빡이는 별 반짝이: [왼쪽%, 위%, 크기px, 지연초]
const SPARKS = [[8, 18, 22, 0], [88, 12, 18, 0.5], [78, 72, 24, 0.9], [14, 76, 16, 1.3], [50, 4, 14, 0.3], [94, 44, 14, 1.1], [3, 48, 18, 0.7], [34, 90, 12, 1.5], [66, 88, 16, 0.2], [26, 8, 12, 1.0]]
function Sparkles({ count = SPARKS.length }) {
  return (
    <span className="pa-sparkles" aria-hidden="true">
      {SPARKS.slice(0, count).map(([x, y, size, delay], i) => (
        <i key={i} style={{ left: `${x}%`, top: `${y}%`, fontSize: size, animationDelay: `${delay}s` }}>✦</i>
      ))}
    </span>
  )
}

function ElementBadge({ el }) {
  return <span className="pa-el" style={{ '--el': EL[el].color }}>{EL[el].emoji} {EL[el].label}</span>
}

function Sheet({ s, onRename }) {
  return (
    <div className="pa-sheet" style={{ '--el': EL[s.element].color }}>
      <div className="pa-sheet-fig">
        <span className="pa-shinewrap">
          <Figure s={s} />
          {/* 작품 모양대로만 지나가는 광택 */}
          {s.img && <i className="pa-shine" style={{ maskImage: `url(${s.img})`, WebkitMaskImage: `url(${s.img})` }} />}
        </span>
        <Sparkles />
      </div>
      <div className="pa-stars" aria-label={localize(`별 ${stars(s)}개`, `Stars ${stars(s)}`)}>{'★'.repeat(stars(s))}<span>{'★'.repeat(5 - stars(s))}</span></div>
      {onRename
        ? <input className="pa-name-input" value={s.name} maxLength={16} aria-label={localize("병사 이름", "Hero name")} onChange={(e) => onRename(e.target.value)} />
        : <h2 className="pa-sheet-name">{s.name}</h2>}
      <p className="pa-intro">{s.intro}</p>
      <div className="pa-el-row">
        <ElementBadge el={s.element} />
        <span className="pa-reason">{s.elementReason}</span>
      </div>
      {STATS.map(([key, label, icon, color, effect]) => (
        <div className="pa-stat" key={key}>
          <div className="pa-stat-top"><span>{icon} {label} <small>{effect}</small></span><b>{s[key]}</b></div>
          <div className="pa-bar"><i style={{ width: `${s[key]}%`, background: color }} /></div>
          <p className="pa-reason">{s[`${key}Reason`]}</p>
        </div>
      ))}
      <div className="pa-ult">{localize('💥 필살기', '💥 Special')} <b>{s.ultimate}</b></div>
      <p className="pa-reason">{localize('상성:', 'Matchup:')} {EL[s.element].why}</p>
    </div>
  )
}

// ── 전투 ──────────────────────────────────────────────
const STOP = Symbol('stop')

// teams: [[왼쪽 팀 병사들], [오른쪽 팀 병사들]] — 1:1이면 한 명씩, 2:2면 두 명씩
function Battle({ teams, onExit, onWin, onRematch }) {
  const S = teams.flat(), half = S.length / 2, duo = half > 1
  const teamOf = (i) => (i < half ? 0 : 1)
  const stageRef = useRef(null)
  const canvasRef = useRef(null)
  const figRefs = useRef([])
  const [hp, setHp] = useState(() => S.map(maxHp))
  const [gauge, setGauge] = useState([0, 0])
  const [phase, setPhase] = useState('intro')
  const [cut, setCut] = useState(null)
  const [winner, setWinner] = useState(null)
  const [note, setNote] = useState('')

  useEffect(() => {
    const stage = stageRef.current, cv = canvasRef.current, ctx = cv.getContext('2d')
    const fx = { parts: [], emitters: [], bolts: [], rings: [], pillars: [], flash: 0, party: false }
    const hpv = S.map(maxHp)
    const living = (t) => S.map((_, i) => i).filter((i) => teamOf(i) === t && hpv[i] > 0)
    const fallen = new Set()
    const gv = [0, 0]
    let alive = true, raf = 0, last = gameClock.now(), acc = 0, tick = 0, W = 0, H = 0

    // 그리기 루프
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      W = stage.clientWidth
      H = stage.clientHeight
      cv.width = W * dpr
      cv.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)
    const loop = (now) => {
      acc += Math.min(now - last, 100)
      last = now
      while (acc >= 16.6) { stepFx(fx, W, tick++); acc -= 16.6 }
      drawFx(ctx, fx, W, H)
      raf = gameClock.requestAnimationFrame(loop)
    }
    // 공통 시계를 써서 '잠깐 쉬기' 동안 전투와 효과가 함께 멈춘다
    raf = gameClock.requestAnimationFrame(loop)

    const wait = async (ms) => { await new Promise((r) => gameClock.setTimeout(r, ms)); if (!alive) throw STOP }
    const center = (i) => {
      const r = figRefs.current[i].getBoundingClientRect(), s = stage.getBoundingClientRect()
      return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2 }
    }
    const shake = (m, ms = 320) => stage.animate(
      Array.from({ length: 7 }, (_, i) => ({ transform: i === 6 ? 'none' : `translate(${rnd(-m, m)}px, ${rnd(-m, m)}px)` })),
      { duration: ms },
    )
    const addGauge = (i, v) => {
      gv[i] = Math.max(0, Math.min(100, gv[i] + v))
      setGauge([...gv])
    }

    const later = (ms, fn) => gameClock.setTimeout(() => alive && fn(), ms)
    // 날아가는 덩어리 하나. 도착하면 done(도착점)
    const emit = (from, to, el, o, done) => fx.emitters.push({
      from, to, t: 0, dur: o.dur, arc: o.arc || 0, rise: o.rise, orbit: o.orbit, phase: o.phase || 0, el, x: from.x, y: from.y,
      done: () => done && done(to),
    })
    // 기술 연출 한 번: i가 j에게 kind 방식으로 공격하고, 맞는 순간 done(맞은 자리)를 딱 한 번 부른다
    const cast = (kind, i, j, o, done) => {
      const el = S[i].element, color = EL[el].color, from = center(i), to = center(j)
      if (kind === 'bolt') {
        fx.bolts.push({ a: from, b: to, life: 0, max: 16, color })
        later(90, () => done(to))
      } else if (kind === 'whip') {
        fx.bolts.push({ a: from, b: to, life: 0, max: 22, color, j: 9 })
        later(140, () => done(to))
      } else if (kind === 'sky') {
        for (let k = 0; k < 3; k++) later(k * 70, () => fx.bolts.push({ a: { x: to.x + rnd(-90, 90), y: 0 }, b: to, life: 0, max: 18, color }))
        later(200, () => done(to))
      } else if (kind === 'rain') {
        for (let k = 0; k < 5; k++) later(k * 60, () => emit({ x: to.x + rnd(-110, 110), y: -20 }, { x: to.x + rnd(-24, 24), y: to.y + rnd(-20, 20) }, el, { dur: 14 }, k === 4 ? () => done(to) : (p) => burst(fx, p.x, p.y, el, 8, 0.6)))
      } else if (kind === 'sweep') {
        const y = Math.max(from.y, to.y) + 40
        emit({ x: from.x, y }, { x: to.x, y }, el, { dur: 22, rise: true }, () => done(to))
      } else if (kind === 'erupt') {
        fx.pillars.push({ x: to.x, life: 0, max: 26, color })
        for (let k = 0; k < 5; k++) later(k * 50, () => { for (let n = 0; n < 10; n++) part(fx, to.x + rnd(-30, 30), to.y + 60, rnd(-1.5, 1.5), rnd(-11, -5), el) })
        if (o.quake) shake(9, 420)
        later(260, () => done(to))
      } else if (kind === 'swirl') {
        emit(to, to, el, { dur: 26, orbit: 70 }, () => done(to))
        for (const phase of [2.1, 4.2]) emit(to, to, el, { dur: 26, orbit: 70, phase })
        for (let n = 0; n < 16; n++) part(fx, to.x + rnd(-60, 60), to.y + rnd(-40, 40), rnd(-5, 5), rnd(-3, 3), el)
      } else if (kind === 'dash') {
        figRefs.current[i].animate([
          { transform: 'none' },
          { transform: `translate(${(to.x - from.x) * 0.8}px, ${(to.y - from.y) * 0.8}px) scale(1.15)`, offset: 0.45 },
          { transform: 'none' },
        ], { duration: 520, easing: 'ease-in-out' })
        emit(from, to, el, { dur: 12 })
        later(230, () => done(to))
      } else {
        // shot: n발을 나란히 쏜다
        const n = o.n || 1
        for (let k = 0; k < n; k++) later(k * 70, () => emit({ x: from.x, y: from.y + (k - (n - 1) / 2) * 26 }, to, el, o, k < n - 1 ? (p) => burst(fx, p.x, p.y, el, 8, 0.6) : () => {
          if (o.zap) for (let b = 0; b < 3; b++) fx.bolts.push({ a: { x: to.x + rnd(-70, 70), y: to.y + rnd(-70, 70) }, b: to, life: 0, max: 14, color })
          done(to)
        }))
      }
    }
    const damage = (j, amount, label, size, color) => {
      const dir = teamOf(j) ? 1 : -1, c = center(j)
      hpv[j] = Math.max(0, hpv[j] - amount)
      setHp([...hpv])
      popText(fx, c.x, c.y - 50, `-${amount}`, size, color)
      if (label) popText(fx, c.x, c.y - 50 - size, label, size * 0.55, '#fff')
      figRefs.current[j].animate([
        { transform: 'none', filter: 'brightness(4)' },
        { transform: `translateX(${dir * 26}px) rotate(${dir * 12}deg)`, filter: 'brightness(1.6)' },
        { transform: 'none', filter: 'none' },
      ], { duration: 380, easing: 'ease-out' })
    }

    const flyAway = (j) => {
      fallen.add(j)
      const d = teamOf(j) ? 1 : -1
      figRefs.current[j].animate(
        [{ transform: 'none', opacity: 1 }, { transform: `translate(${d * 260}px, -300px) rotate(${d * 900}deg) scale(.2)`, opacity: 0 }],
        { duration: 1100, fill: 'forwards', easing: 'cubic-bezier(.2,.7,.4,1)' },
      )
    }

    const act = async (i) => {
      const t = teamOf(i), foes = living(1 - t), me = S[i], el = me.element, dir = t ? -1 : 1
      const mulVs = (k) => (EL[el].beats.includes(S[k].element) ? 1.3 : EL[S[k].element].beats.includes(el) ? 0.8 : 1)
      // 방어 40~100 → 피해 10~25% 감소. 여럿이 싸울 때는 전투가 늘어지지 않게 피해를 키운다(2:2 1.3배, 3:3 1.6배)
      const guard = (k) => (1 - S[k].defense / 400) * (0.7 + half * 0.3)
      const edgeVs = (k) => (mulVs(k) > 1 ? localize('상성 우위!', 'Advantage!') : mulVs(k) < 1 ? localize('상성 불리…', 'Disadvantage…') : '')
      // 상성이 유리한 상대를 먼저 노린다
      const j = foes.reduce((best, k) => (mulVs(k) > mulVs(best) ? k : best), pick(foes))
      const mul = mulVs(j), edge = edgeVs(j)

      if (gv[t] >= 100) {
        // ── 필살기: 살아 있는 상대 모두를 때린다 ──
        addGauge(t, -100)
        setNote(localize(`${me.name}의 필살기!`, `${me.name} uses a special!`))
        setCut(i)
        sfx.charge()
        const c = center(i)
        for (let k = 0; k < 90; k++) {
          const ang = rnd(0, Math.PI * 2), rad = rnd(90, 170)
          part(fx, c.x + Math.cos(ang) * rad, c.y + Math.sin(ang) * rad, -Math.cos(ang) * rad / 30, -Math.sin(ang) * rad / 30, el, { g: 0, drag: 1, max: 30 + k / 3 })
        }
        await wait(1500)
        setCut(null)
        for (let k = 0; k < 7; k++) {
          sfx.whoosh()
          cast(ULT_KIND[el], i, pick(foes), {}, (to) => {
            burst(fx, to.x + rnd(-30, 30), to.y + rnd(-30, 30), el, 14, 0.8)
            shake(5, 140)
            sfx.hit()
          })
          await wait(95)
        }
        await wait(420)
        sfx.boom()
        fx.flash = 1
        shake(20, 650)
        const spread = [1, 1, 0.7, 0.55][foes.length] // 여럿을 한꺼번에 때릴 때는 조금 약하게
        for (const k of foes) {
          const dmg = Math.round((me.power * 0.6 + me.skill * 0.7 + rnd(0, 15)) * mulVs(k) * spread * guard(k))
          const to = center(k)
          fx.pillars.push({ x: to.x, life: 0, max: 40, color: EL[el].color })
          burst(fx, to.x, to.y, el, 150 * spread, 2)
          if (el === '전기') for (let b = 0; b < 4; b++) fx.bolts.push({ a: { x: to.x + rnd(-120, 120), y: 0 }, b: to, life: 0, max: 26, color: EL[el].color })
          gameClock.setTimeout(() => alive && burst(fx, to.x, to.y, el, 60, 1.4), 140)
          gameClock.setTimeout(() => alive && burst(fx, to.x, to.y, el, 40, 1), 300)
          damage(k, dmg, edgeVs(k) || me.ultimate, 54, '#ffe14d')
        }
        addGauge(1 - t, 20)
        await wait(1000)
      } else {
        // ── 일반 공격 ──
        const [moveName, kind, opts] = pick(MOVES[el])
        setNote(localize(`${me.name}의 ${moveName}!`, `${me.name} uses ${moveName}!`))
        sfx.whoosh()
        if (kind !== 'dash') figRefs.current[i].animate([
          { transform: 'none' },
          { transform: `translateX(${dir * (duo ? 44 : 70)}px) scale(1.18) rotate(${dir * 9}deg)`, offset: 0.4 },
          { transform: 'none' },
        ], { duration: 430, easing: 'ease-out' })
        await wait(170)
        // 맞을 때까지 기다린다: 탭이 가려져 그리기가 멈추면 전투도 같이 멈춘다
        await new Promise((hit) => cast(kind, i, j, opts, (to) => {
          // 스피드가 더 빠른 상대는 가끔 피한다
          if (Math.random() < Math.min(0.25, Math.max(0.03, 0.03 + (S[j].speed - me.speed) / 300))) {
            const d = teamOf(j) ? 1 : -1
            sfx.whoosh()
            popText(fx, to.x, to.y - 50, localize('휙! 피했다', 'Dodged'), 28, '#b8fff3')
            figRefs.current[j].animate([{ transform: 'none' }, { transform: `translate(${d * 34}px, -18px) rotate(${d * 14}deg)` }, { transform: 'none' }], { duration: 360, easing: 'ease-out' })
            addGauge(t, 10)
            hit()
            return
          }
          const crit = Math.random() < me.luck / 400
          const dmg = Math.round((me.power * 0.45 + rnd(4, 14)) * mul * (crit ? 1.6 : 1) * guard(j))
          burst(fx, to.x, to.y, el, crit ? 60 : 34, crit ? 1.5 : 1)
          fx.flash = crit ? 0.55 : 0.22
          shake(crit ? 12 : 6)
          if (crit) sfx.crit(); else sfx.hit()
          damage(j, dmg, crit ? localize('급소 명중!', 'Critical hit!') : edge, crit ? 44 : 32, crit ? '#ff5a7a' : '#fff')
          addGauge(t, 12 + me.skill * 0.18) // 기술이 높을수록 필살기가 빨리 찬다
          addGauge(1 - t, 15)
          hit()
        }))
        await wait(480)
      }
    }

    ;(async () => {
      try {
        setHp([...hpv])
        setGauge([0, 0])
        figRefs.current.forEach((el, i) => el.animate(
          [{ transform: `translateX(${teamOf(i) ? 300 : -300}px) rotate(${teamOf(i) ? 40 : -40}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
          { duration: 600, easing: 'cubic-bezier(.2,1.4,.4,1)' },
        ))
        sfx.whoosh()
        await wait(700)
        sfx.boom()
        fx.flash = 0.7
        shake(10)
        await wait(1300)
        setPhase('fight')
        const over = () => !living(0).length || !living(1).length
        while (!over()) {
          // 한 바퀴마다 스피드가 빠른 병사부터 한 번씩 공격한다(약간의 운 포함)
          const order = [...living(0), ...living(1)].map((i) => [i, S[i].speed + rnd(0, 12)]).sort((x, y) => y[1] - x[1])
          for (const [i] of order) {
            if (hpv[i] <= 0 || over()) continue
            await act(i)
            // 팀원이 남아 있는데 쓰러진 병사는 먼저 퇴장한다
            for (const j of S.keys()) {
              if (hpv[j] > 0 || fallen.has(j) || !living(teamOf(j)).length) continue
              sfx.ko()
              setNote(localize(`${S[j].name} 탈락!`, `${S[j].name} is out!`))
              flyAway(j)
              await wait(800)
            }
          }
        }
        // ── K.O. ──
        const w = living(0).length ? 0 : 1
        sfx.ko()
        fx.flash = 1
        shake(16, 500)
        setNote('')
        setPhase('ko')
        for (const j of S.keys()) if (hpv[j] <= 0 && !fallen.has(j)) flyAway(j)
        await wait(1300)
        fx.party = true
        confetti(fx, W, 80)
        sfx.fanfare()
        living(w).forEach((i, k) => figRefs.current[i].animate(
          [{ transform: 'none' }, { transform: 'translateY(-34px) rotate(-6deg) scale(1.1)' }, { transform: 'none' }, { transform: 'translateY(-20px) rotate(6deg) scale(1.06)' }, { transform: 'none' }],
          { duration: 900, iterations: Infinity, delay: k * 200 },
        ))
        setWinner(w)
        onWin(teams[w].map((s) => s.id), teams[1 - w].map((s) => s.id))
      } catch (e) {
        if (e !== STOP) throw e
      }
    })()

    return () => {
      alive = false
      gameClock.cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
    // 전투는 화면이 뜰 때 한 번만 진행한다(다시 싸울 때는 key로 새로 만든다)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const cutS = cut === null ? null : S[cut]
  const teamNames = (t) => teams[t].map((s) => s.name).join(' & ')
  return (
    <div className={`pa-battle ${duo ? 'pa-duo' : ''} ${half === 3 ? 'pa-trio' : ''}`}>
      <div className="pa-hud">
        {teams.map((members, t) => (
          <div className={`pa-hp ${t ? 'pa-hp-r' : ''}`} key={t}>
            {members.map((s, k) => {
              const i = t * half + k
              return (
                <div className={hp[i] > 0 ? '' : 'pa-hp-out'} key={k} style={{ '--el': EL[s.element].color }}>
                  <div className="pa-hp-name">{EL[s.element].emoji} {s.name}</div>
                  <div className="pa-hp-bar"><i style={{ width: `${(hp[i] / maxHp(s)) * 100}%` }} /></div>
                </div>
              )
            })}
            <div className={`pa-gauge ${gauge[t] >= 100 ? 'pa-gauge-full' : ''}`}><i style={{ width: `${gauge[t]}%` }} /></div>
          </div>
        ))}
      </div>

      <div className={`pa-stage ${cut !== null ? 'pa-stage-dark' : ''}`} ref={stageRef} style={{ '--ca': EL[teams[0][0].element].color, '--cb': EL[teams[1][0].element].color }}>
        <div className="pa-rays" />
        <div className="pa-glow pa-glow-a" />
        <div className="pa-glow pa-glow-b" />
        <div className="pa-floor" />
        {S.map((s, i) => (
          <div className={`pa-fighter ${teamOf(i) ? 'pa-right' : 'pa-left'} pa-s${i % half}`} key={i} ref={(el) => { figRefs.current[i] = el }} style={{ '--el': EL[s.element].color }}>
            <div className="pa-aura" />
            <Figure s={s} className="pa-bob" />
          </div>
        ))}
        <canvas ref={canvasRef} className="pa-fx" />
        {note && <div className="pa-note" key={note}>{note}</div>}
        {phase === 'intro' && <div className="pa-vs">VS</div>}
        {phase === 'ko' && winner === null && <div className="pa-ko">K.O.!</div>}
        {cutS && (
          <div className={`pa-cut ${teamOf(cut) ? 'pa-cut-r' : ''}`} style={{ '--el': EL[cutS.element].color }}>
            <div className="pa-cut-lines" />
            <div className="pa-cut-band">
              <div className="pa-cut-fig"><Figure s={cutS} /></div>
              <div className="pa-cut-text">
                <small>{EL[cutS.element].emoji} {cutS.name}</small>
                <strong>{cutS.ultimate}</strong>
              </div>
            </div>
          </div>
        )}
        {winner !== null && (
          <div className="pa-result">
            <div className="pa-result-title">🏆 {teamNames(winner)} {localize('승리!', 'wins!')}</div>
            <div className="pa-result-btns">
              <button className="pa-btn pa-btn-main" onClick={onRematch}>{localize('한 번 더!', 'Again!')}</button>
              <button className="pa-btn" onClick={onExit}>{localize('병영으로', 'Camp')}</button>
            </div>
          </div>
        )}
      </div>

    </div>
  )
}

// ── 메인 ──────────────────────────────────────────────
const MAKING_LINES = [localize('요리조리 살펴보는 중…', 'Taking a closer look…'), localize('모양과 색을 재는 중…', 'Checking shape and color…'), localize('숨은 힘을 재는 중…', 'Measuring hidden powers…'), localize('어울리는 속성을 찾는 중…', 'Choosing an element…'), localize('멋진 이름을 짓는 중…', 'Picking a name…')]

function PaperArmy() {
  const [mine, setMine] = useState(loadMine)
  const [ready, setReady] = useState(false)
  const [remote, setRemote] = useState([])
  const [cloudStatus, setCloudStatus] = useState('loading')
  const [cloudLimit, setCloudLimit] = useState(40)
  const [hasMore, setHasMore] = useState(false)
  const [cloudRefresh, setCloudRefresh] = useState(0)
  const [syncFailed, setSyncFailed] = useState(false)
  const [syncRetry, setSyncRetry] = useState(0)
  const [hidden, setHidden] = useState(() => {
    try { const list = JSON.parse(localStorage.getItem(HIDE_KEY) || '[]'); return Array.isArray(list) ? list : [] } catch { return [] }
  })
  const [screen, setScreen] = useState('camp')
  const [picked, setPicked] = useState([])
  const [size, setSize] = useState(1) // 한 팀 인원: 1:1, 2:2, 3:3. 0이면 여섯 명이 달리는 레이스
  const race = size === 0, need = race ? 6 : size * 2
  const [detailId, setDetailId] = useState(null)
  const [preview, setPreview] = useState('')
  const [makingLine, setMakingLine] = useState(0)
  const [newbieId, setNewbieId] = useState(null)
  const [error, setError] = useState('')
  const [round, setRound] = useState(0)
  const [muted, setMuted] = useState(() => {
    try { return localStorage.getItem('paper-army-muted') === '1' } catch { return false }
  })

  useEffect(() => { sfx.muted = muted }, [muted])
  useEffect(() => {
    // 오리기 도구를 미리 받아 둔다(데이터 절약 모드에서는 사진을 고른 뒤에 받는다)
    if (!navigator.connection?.saveData) getCutWorker().postMessage({})
  }, [])
  const inBattle = screen === 'battle' || screen === 'race'
  useEffect(() => {
    // 카메라 앱이나 앨범에 다녀오면 공용 '잠깐 쉬기'가 걸린다. 전투 중이 아니면 멈출 게 없으니 돌아올 때 바로 푼다.
    if (inBattle) return
    const wake = () => { if (!document.hidden) gameClock.resume() }
    window.addEventListener('focus', wake)
    document.addEventListener('visibilitychange', wake)
    return () => { window.removeEventListener('focus', wake); document.removeEventListener('visibilitychange', wake) }
  }, [inBattle])
  useEffect(() => {
    // 저장된 병사를 불러온다. 없으면 예전 자리(localStorage)에서 읽은 목록을 그대로 쓰고 아래에서 옮겨 저장한다.
    let on = true
    idb('readonly', (st) => st.get('mine'))
      .then((list) => { if (on && list) setMine((cur) => [...cur.filter((s) => !list.some((x) => x.id === s.id)), ...cleanList(list)]) })
      .catch(() => {})
      .finally(() => on && setReady(true))
    navigator.storage?.persist?.().catch(() => {}) // 브라우저가 공간 부족 때 병사를 지우지 않도록 부탁해 둔다
    return () => { on = false }
  }, [])
  useEffect(() => {
    if (!ready) return // 불러오기 전에 저장하면 빈 목록으로 덮어쓴다
    idb('readwrite', (st) => st.put(mine, 'mine'))
      .then(() => localStorage.removeItem(STORE_KEY))
      .catch(() => {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(mine)) } catch { setError(localize('저장 공간이 꽉 찼어요. 병사를 몇 명 내보내 주세요.', 'Storage is full. Remove a few heroes to make room.')) }
      })
  }, [mine, ready])
  useEffect(() => {
    try { localStorage.setItem(HIDE_KEY, JSON.stringify(hidden)) } catch { /* ignore */ }
  }, [hidden])
  useEffect(() => {
    if (screen !== 'making') return
    const id = setInterval(() => setMakingLine((n) => (n + 1) % MAKING_LINES.length), 900)
    return () => clearInterval(id)
  }, [screen])

  // 공용 병영을 화면 복귀/재접속 시 즉시 갱신한다. 전투 중에는 상대가 바뀌지 않는다.
  useEffect(() => {
    if (inBattle) return
    const controller = new AbortController()
    let busy = false
    async function refresh() {
      if (busy || document.hidden) return
      busy = true
      try {
        const data = await listCloud(cloudLimit, controller.signal)
        if (!controller.signal.aborted) {
          setRemote(cleanList(data.heroes))
          setHasMore(Boolean(data.hasMore))
          setCloudStatus('online')
        }
      } catch {
        if (!controller.signal.aborted) setCloudStatus('offline')
      } finally { busy = false }
    }
    refresh()
    const timer = setInterval(refresh, 12000)
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      controller.abort()
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [inBattle, cloudLimit, cloudRefresh])

  // 기기에 먼저 저장하므로 오프라인/일시적인 서버 오류에도 작품을 잃지 않는다.
  useEffect(() => {
    if (!ready || !mine.some((s) => s.cloudDirty)) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      let failed = false
      for (const hero of mine.filter((s) => s.cloudDirty)) {
        if (controller.signal.aborted) break
        try {
          await saveCloud(hero, controller.signal)
          if (controller.signal.aborted) break
          setMine((list) => list.map((s) => s.id === hero.id && s.cloudRevision === hero.cloudRevision ? { ...s, cloudDirty: false } : s))
          setCloudRefresh((n) => n + 1)
        } catch {
          if (controller.signal.aborted) break
          failed = true
        }
      }
      if (!controller.signal.aborted) {
        setSyncFailed(failed)
        if (!failed) setCloudRefresh((n) => n + 1)
      }
    }, 450)
    return () => { clearTimeout(timer); controller.abort() }
  }, [mine, ready, syncRetry])

  useEffect(() => {
    const retry = () => setSyncRetry((n) => n + 1)
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [])

  const all = mergeHeroes(mine, remote, STARTERS, hidden)
  const byId = (id) => all.find((s) => s.id === id)
  const detail = byId(detailId)
  const newbie = byId(newbieId)
  const fighters = picked.map(byId).filter(Boolean)

  const toggleMute = () => {
    setMuted((m) => {
      try { localStorage.setItem('paper-army-muted', m ? '0' : '1') } catch { /* ignore */ }
      return !m
    })
  }
  const togglePick = (id) => {
    sfx.blip()
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-need)))
  }
  const changeSize = (n) => {
    sfx.blip()
    setSize(n)
    setPicked((p) => p.slice(0, n ? n * 2 : 6))
  }
  const patch = (id, change, share = false) => setMine((list) => list.map((s) => {
    if (s.id !== id) return s
    const next = { ...s, ...change }
    return (s.cloudId || share) ? prepareCloud(next) : next
  }))
  const shareExisting = (id) => {
    if (!window.confirm(localize('이 작품 그림과 이름, 능력치를 모두가 보는 공용 병영에 올려요. 사람 얼굴이나 개인정보가 없는 작품만 올려 주세요.', 'Share this cutout, name and stats in the public camp? Only share toys or crafts without faces or personal information.'))) return
    patch(id, {}, true)
    setDetailId(null)
  }
  // 공용 병영이 생기기 전에 만든 용사는 자동으로 올라가지 않는다. 한 번 확인받고 한꺼번에 올린다.
  const unshared = mine.filter((s) => !s.cloudId && s.img).length
  const shareAll = () => {
    if (!window.confirm(localize(`아직 올리지 않은 내 용사 ${unshared}명의 그림과 이름, 능력치를 모두가 보는 공용 병영에 올려요. 사람 얼굴이나 개인정보가 없는 작품만 올려 주세요.`, `Share your ${unshared} unshared heroes (cutout, name and stats) in the public camp? Only share toys or crafts without faces or personal information.`))) return
    setMine((list) => list.map((s) => (!s.cloudId && s.img ? prepareCloud(s) : s)))
  }
  const remove = async (id) => {
    const own = mine.find((s) => s.id === id)
    if (!window.confirm(own?.cloudId
      ? localize('이 용사를 내 기기와 공용 병영 모두에서 삭제할까요?', 'Remove this hero from your device and the public camp?')
      : localize('이 병사를 병영에서 내보낼까요?', 'Remove this hero from camp?'))) return
    if (own?.cloudId) {
      try {
        await removeCloud(own)
        setRemote((list) => list.filter((s) => s.id !== own.cloudId))
        setCloudRefresh((n) => n + 1)
      } catch {
        setError(localize('공용 병영에서 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.', 'Could not remove the shared hero. Please try again.'))
        setDetailId(null)
        return
      }
    }
    if (!own) setHidden((h) => [...h, id])
    else setMine((list) => list.filter((s) => s.id !== id))
    setPicked((p) => p.filter((x) => x !== id))
    setDetailId(null)
  }

  async function onFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    gameClock.resume()
    if (!file) return
    setError('')
    setPreview('')
    setMakingLine(0)
    setScreen('making')
    try {
      const src = await fileToCanvas(file, 768)
      setPreview(src.toDataURL('image/jpeg', 0.8)) // 기기 안에서만 잠깐 미리보기
      const cut = smartCutout(src).catch(() => null)
      const fast = makeCutout(src, [0, 0, 1000, 1000])
      let smart = await Promise.race([cut, sleep(CUT_WAIT)])
      if (smart === undefined && !fast.isolated) smart = await Promise.race([cut, sleep(5500)])
      const safeImage = smart || (fast.isolated ? fast.img : null)
      // 오리기에 성공한 경우에만 감정 API를 사용한다. 원본/배경 제거 실패 사진은 기기를 떠나지 않는다.
      const ask = safeImage ? cutoutForAppraisal(safeImage)
        .then((image) => fetch('/api/origami', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image, locale: language }) }))
        .then((r) => r.ok ? r.json() : Promise.reject(new Error('api')))
        .catch(() => localGuess(src)) : Promise.resolve(localGuess(src))
      const [info] = await Promise.all([ask, sleep(900)])
      const stats = { ...info }
      delete stats.box
      const created = { ...stats, id: 'm-' + crypto.randomUUID(), img: safeImage || fast.img, wins: 0 }
      const soldier = safeImage ? prepareCloud(created) : created
      if (smart === undefined) cut.then((img) => img && patch(soldier.id, { img }, true))
      setMine((list) => [soldier, ...list])
      setPreview('')
      setNewbieId(soldier.id)
      setScreen('reveal')
      sfx.summon()
    } catch {
      setPreview('')
      setError(localize('사진을 읽지 못했어요. 다른 사진으로 해 볼까요?', 'Could not read the photo. Try another one.'))
      setScreen('camp')
    }
  }

  return (
    <div className="pa-page">
      <header className="pa-top">
        {screen === 'camp'
          ? <span />
          : <button className="pa-nav" disabled={screen === 'making'} onClick={() => setScreen('camp')}>{localize('← 병영으로', '← Camp')}</button>}
        <button className="pa-mute" onClick={toggleMute} aria-label={muted ? localize('소리 켜기', 'Turn sound on') : localize('소리 끄기', 'Mute')}>{muted ? '🔇' : '🔊'}</button>
      </header>

      {screen === 'camp' && (
        <main className="pa-camp">
          <section className="pa-hero">
            <p>{localize('색종이 작품, 인형, 말랑이, 장난감을 사진으로 찍으면', 'Turn a photo of your craft or toy into a')}<br /><b>{localize('전투 병사', 'battle hero')}</b>{localize('로 변신해요!', '!')}</p>
            {(
              <div className="pa-hero-btns">
                <label className="pa-btn pa-btn-main">{localize('📸 사진 찍기', '📸 Take photo')}
                  <input type="file" accept="image/*" capture="environment" onChange={onFile} hidden />
                </label>
                <label className="pa-btn">{localize('🖼️ 앨범에서 고르기', '🖼️ Choose photo')}
                  <input type="file" accept="image/*" onChange={onFile} hidden />
                </label>
              </div>
            )}
            <p className="pa-fine">{localize('장난감이나 작품만 찍어요. 사람 얼굴이나 개인정보는 찍지 마세요. 원본은 기기에서만 처리해요. 오려낸 용사 그림만 AI 감정에 보내고, 용사 그림·이름·능력치는 누구나 보는 공용 병영에 올라가요.', 'Photograph toys and crafts only, without faces or personal information. The original stays on your device. Only the cutout goes to AI appraisal; the cutout, hero name and stats are shared in a public camp.')}</p>
            {error && <p className="pa-warn" role="alert">{error}</p>}
          </section>

          <section className="pa-cloud" aria-label={localize('공용 병영 연결', 'Public camp connection')}>
            <div><strong>🌍 {localize('모두의 병영', 'Everyone’s camp')}</strong>
              <small role="status">{cloudStatus === 'online' ? localize('다른 휴대폰의 용사와 함께 싸울 수 있어요!', 'Battle heroes from other phones!') : cloudStatus === 'loading' ? localize('용사들을 불러오는 중…', 'Loading heroes…') : localize('연결이 끊겼어요. 내 용사는 계속 사용할 수 있어요.', 'Offline. Your own heroes are still available.')}</small>
              {mine.some((s) => s.cloudDirty) && <small>{syncFailed ? localize('아직 올리지 못한 용사가 있어요. 다시 시도해 주세요.', 'Some heroes are not uploaded yet. Try again.') : localize('새 용사를 공용 병영에 올리는 중…', 'Sending your heroes to camp…')}</small>}
            </div>
            <button className="pa-cloud-refresh" onClick={() => { setCloudStatus('loading'); setCloudRefresh((n) => n + 1); setSyncRetry((n) => n + 1) }} aria-label={localize('공용 병영 새로고침', 'Refresh public camp')}><span key={cloudRefresh}>↻</span></button>
          </section>
          {unshared > 0 && <button className="pa-btn pa-recall" onClick={shareAll}>{localize(`🌍 이 기기에만 있는 내 용사 ${unshared}명 모두 올리기`, `🌍 Share my ${unshared} device-only heroes`)}</button>}
          <h2 className="pa-h2">{localize('병영', 'Camp')}
            <span className="pa-modes" role="group" aria-label={localize("놀이 방식", "Game mode")}>
              {[1, 2, 3].map((n) => (
                <button key={n} className={size === n ? 'pa-mode-on' : ''} aria-pressed={size === n} onClick={() => changeSize(n)}>{n}:{n}</button>
              ))}
              <button className={race ? 'pa-mode-on' : ''} aria-pressed={race} onClick={() => changeSize(0)}>{localize('🏁 레이스', '🏁 Race')}</button>
            </span>
            <small>{[localize('여섯 명을 골라요. 코스 한 바퀴를 먼저 도는 병사가 우승!', 'Pick six. First to finish one lap wins!'), localize('두 명을 골라 전투를 시작하세요', 'Pick two heroes to battle'), localize('네 명을 골라요. 먼저 고른 둘이 한 팀!', 'Pick four. The first two form a team!'), localize('여섯 명을 골라요. 먼저 고른 셋이 한 팀!', 'Pick six. The first three form a team!')][size]}</small>
          </h2>
          <div className="pa-grid">
            {all.map((s) => {
              const order = picked.indexOf(s.id)
              return (
                <div className={`pa-card ${order >= 0 ? 'pa-card-on' : ''}`} key={s.id} style={{ '--el': EL[s.element].color }}>
                  <button className="pa-card-main" onClick={() => togglePick(s.id)} aria-pressed={order >= 0}>
                    {order >= 0 && <span className={`pa-order ${!race && order >= size ? 'pa-order-b' : ''}`}>{order + 1}</span>}
                    <div className="pa-card-fig"><Figure s={s} lazy /><Sparkles count={4} /></div>
                    <ElementBadge el={s.element} />
                    <strong>{s.name}</strong>
                    <span className={'pa-cloud-badge' + (s.cloudDirty ? ' pa-cloud-pending' : '')}>{mine.some((m) => m.id === s.id)
                      ? (s.cloudDirty ? localize('☁ 올리는 중', '☁ Uploading') : s.cloudId ? localize('✓ 내 용사 · 공유', '✓ Mine · Shared') : localize('내 기기 용사', 'My device'))
                      : STARTERS.some((m) => m.id === s.id) ? localize('연습 용사', 'Training') : localize('🌍 공용 용사', '🌍 Shared hero')}</span>
                    <span className="pa-mini">{STATS.map(([key, , icon]) => <span key={key}>{icon}{s[key]}</span>)}</span>
                    {(s.wins > 0 || s.losses > 0) && <span className="pa-wins">🏆 {s.wins || 0}{localize('승', 'W')} {s.losses || 0}{localize('패', 'L')}</span>}
                  </button>
                  <button className="pa-info" onClick={() => setDetailId(s.id)} aria-label={localize(`${s.name} 자세히 보기`, `${s.name} details`)}>i</button>
                </div>
              )
            })}
          </div>

          {hasMore && <button className="pa-btn pa-recall" onClick={() => setCloudLimit((n) => n + 40)}>{localize('공용 용사 더 보기', 'More shared heroes')}</button>}
          {hidden.length > 0 && <button className="pa-btn pa-recall" onClick={() => setHidden([])}>{localize('숨긴 병사 다시 부르기', 'Bring back hidden heroes')}</button>}

          <div className="pa-dock">
            <div className={`pa-dock-slots ${need > 2 ? 'pa-dock-duo' : ''} ${need === 6 ? 'pa-dock-trio' : ''}`}>
              {Array.from({ length: need }, (_, i) => (
                <div className={`pa-slot ${!race && i >= size ? 'pa-slot-b' : ''}`} key={i}>{fighters[i] ? <Figure s={fighters[i]} /> : '?'}</div>
              ))}
            </div>
            <button className="pa-btn pa-btn-fight" disabled={fighters.length < need}
              onClick={() => { setRound((r) => r + 1); setScreen(race ? 'race' : 'battle') }}>
              {race ? localize('🏁 레이스 출발!', '🏁 Start race!') : localize('⚔️ 전투 시작!', '⚔️ Battle!')}
            </button>
          </div>
        </main>
      )}

      {screen === 'making' && (
        <main className="pa-making">
          <div className="pa-scan">
            {preview && <img src={preview} alt={localize("찍은 사진", "Your photo")} />}
            <i />
          </div>
          <p className="pa-making-line" key={makingLine}>{MAKING_LINES[makingLine]}</p>
        </main>
      )}

      {screen === 'reveal' && newbie && (
        <main className="pa-reveal">
          <p className="pa-reveal-title">{localize('✨ 새 병사 탄생! ✨', '✨ New hero! ✨')}</p>
          <Sheet s={newbie} onRename={(name) => patch(newbie.id, { name })} />
          <p className="pa-share-note">{newbie.cloudId
            ? (newbie.cloudDirty ? localize('☁ 공용 병영에 올리는 중이에요!', '☁ Sending to the public camp!') : localize('🌍 다른 휴대폰에서도 이 용사를 볼 수 있어요!', '🌍 Your hero is visible on other phones!'))
            : localize('배경이 남은 그림은 내 기기에만 저장돼요. 작품만 남도록 다시 찍어 보세요.', 'This image may contain background, so it stays on your device. Try photographing the toy again.')}</p>
          <button className="pa-btn pa-btn-main" onClick={() => setScreen('camp')}>{localize('병영으로 보내기', 'Send to camp')}</button>
        </main>
      )}

      {screen === 'race' && fighters.length === 6 && (
        <Race key={round} racers={fighters} sfx={sfx}
          onExit={() => setScreen('camp')}
          onRematch={() => setRound((r) => r + 1)}
          onWin={(id) => setMine((list) => list.map((s) => (s.id === id ? { ...s, wins: (s.wins || 0) + 1 } : s)))} />
      )}

      {screen === 'battle' && !race && fighters.length === size * 2 && (
        <Battle key={round} teams={[fighters.slice(0, size), fighters.slice(size)]}
          onExit={() => setScreen('camp')}
          onRematch={() => setRound((r) => r + 1)}
          onWin={(won, lost) => setMine((list) => list.map((s) => (won.includes(s.id) ? { ...s, wins: (s.wins || 0) + 1 } : lost.includes(s.id) ? { ...s, losses: (s.losses || 0) + 1 } : s)))} />
      )}

      {detail && screen === 'camp' && (
        <div className="pa-modal" onClick={() => setDetailId(null)}>
          <div className="pa-modal-box" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={detail.name}>
            <Sheet s={detail} onRename={mine.some((s) => s.id === detail.id) ? (name) => patch(detail.id, { name }) : null} />
            {mine.some((s) => s.id === detail.id) && !detail.cloudId && detail.img &&
              <button className="pa-btn pa-btn-main pa-share-existing" onClick={() => shareExisting(detail.id)}>{localize('🌍 공용 병영에 올리기', '🌍 Share in public camp')}</button>}
            <div className="pa-result-btns">
              <button className="pa-btn pa-btn-main" onClick={() => setDetailId(null)}>{localize('닫기', 'Close')}</button>
              <button className="pa-btn pa-btn-danger" onClick={() => remove(detail.id)}>{mine.some((s) => s.id === detail.id) ? localize('내보내기', 'Remove') : localize('내 화면에서 숨기기', 'Hide on this device')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default PaperArmy
