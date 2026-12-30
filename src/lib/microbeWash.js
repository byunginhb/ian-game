/** 도와줘: 비누 거품으로 미생물을 감싸 떼어내는 규칙. 좌표는 시야 한가운데가 (0, 0), 반지름이 FIELD다. */
import { localize } from './locale.js'

export const FIELD = 200
export const SECONDS = 30
export const FOAM_LIMIT = 80

/** 30초 손 씻기의 여섯 동작. */
export const PARTS = [
  { id: 'palm', name: localize('손바닥', 'Palms'), tip: localize('손바닥과 손바닥을 마주 대고 문질러요', 'Rub palm against palm') },
  { id: 'back', name: localize('손등', 'Backs'), tip: localize('손등과 손바닥을 마주 대고 문질러요', 'Rub each palm over the back of the other hand') },
  { id: 'between', name: localize('손가락 사이', 'Between fingers'), tip: localize('손깍지를 끼고 손가락 사이를 문질러요', 'Lace your fingers and rub between them') },
  { id: 'together', name: localize('두 손 모아', 'Finger backs'), tip: localize('두 손을 마주 잡고 손가락을 문질러요', 'Hook your fingers together and rub') },
  { id: 'thumb', name: localize('엄지', 'Thumbs'), tip: localize('엄지를 다른 손으로 감싸 돌리며 문질러요', 'Wrap each thumb and twist') },
  { id: 'nail', name: localize('손톱 밑', 'Under nails'), tip: localize('손끝을 손바닥에 대고 손톱 밑을 문질러요', 'Rub your fingertips on your palm') },
]

/** bar: 축척자가 나타내는 길이와 화면에서의 길이. 미생물 크기는 이 축척에 맞춰 그린다. */
export const LENSES = [
  { id: 'x400', name: '×400', bar: { label: '20 µm', length: 80 } },
  { id: 'x1000', name: '×1000', bar: { label: '5 µm', length: 100 } },
  { id: 'electron', name: localize('전자현미경', 'Electron'), bar: { label: '100 nm', length: 45 } },
]

/** len: 몸통 축의 절반 길이, rad: 굵기의 절반, need: 떼어내는 데 필요한 거품 수. */
export const MICROBES = {
  yeast: { name: localize('효모', 'Yeast'), len: 0, rad: 14, need: 4, speed: 7, move: 'drift', fact: localize('몸에 작은 혹이 자라나 새 효모가 돼요. 빵을 부풀리는 효모도 있어요.', 'A small bud grows into a new yeast. Some yeasts make bread rise.') },
  spore: { name: localize('곰팡이 포자', 'Mold spore'), len: 0, rad: 9, need: 4, speed: 12, move: 'drift', fact: localize('아주 가벼워서 공기를 타고 날아다녀요. 알맞은 곳에 내려앉으면 싹이 터요.', 'Light enough to float on air. It sprouts where it lands if the spot is right.') },
  hypha: { name: localize('곰팡이 실', 'Mold threads'), len: 52, rad: 9, need: 8, speed: 2, move: 'still', fact: localize('곰팡이는 실처럼 길게 뻗으며 자라요. 이 실을 균사라고 불러요.', 'Mold grows by stretching out threads. The threads are called hyphae.') },
  pollen: { name: localize('꽃가루', 'Pollen'), len: 0, rad: 40, need: 12, speed: 5, move: 'drift', fact: localize('세균이 아니라 꽃에서 온 가루예요. 뾰족한 돌기로 벌의 털에 잘 달라붙어요.', 'Not a germ but dust from a flower. Its spikes help it cling to furry bees.') },
  staph: { name: localize('포도\u200b상구균', 'Staphylococcus'), len: 0, rad: 25, need: 7, speed: 9, move: 'drift', divides: true, fact: localize('동그란 세균이 포도송이처럼 모여 있어요. 사람의 피부와 콧속에 흔히 살아요.', 'Round bacteria bunched like grapes. They commonly live on skin and in noses.') },
  strep: { name: localize('연쇄\u200b상구균', 'Streptococcus'), len: 36, rad: 9, need: 6, speed: 12, move: 'drift', fact: localize('동그란 세균이 구슬 목걸이처럼 한 줄로 이어져 있어요.', 'Round bacteria joined in a row like a bead necklace.') },
  ecoli: { name: localize('대장균', 'E. coli'), len: 15, rad: 9, need: 4, speed: 34, move: 'tumble', divides: true, fact: localize('사람과 동물의 창자에 살아요. 그래서 화장실에 다녀오면 꼭 손을 씻어요.', 'It lives in the guts of people and animals. That is why we wash after the toilet.') },
  bacillus: { name: localize('고초균', 'Bacillus'), len: 46, rad: 9, need: 7, speed: 14, move: 'glide', fact: localize('흙에 많이 사는 막대 모양 세균이에요. 살기 힘들면 단단한 포자가 되어 버텨요.', 'A rod found in soil. In hard times it survives as a tough spore.') },
  campylo: { name: localize('캄필로\u200b박터', 'Campylobacter'), len: 26, rad: 7, need: 4, speed: 52, move: 'dart', fact: localize('꼬인 몸을 빙글빙글 돌리며 헤엄쳐요. 덜 익은 닭고기에서 옮을 수 있어요.', 'It swims by spinning its twisted body. Undercooked chicken can pass it on.') },
  pseudo: { name: localize('녹농균', 'Pseudomonas'), len: 14, rad: 8, need: 4, speed: 58, move: 'dart', fact: localize('꼬리처럼 긴 편모를 돌려 헤엄쳐요. 물기가 많은 곳에 잘 살아요.', 'It swims by whirling a tail called a flagellum. It does well in damp places.') },
  biofilm: { name: localize('생물막', 'Biofilm'), fact: localize('세균들이 끈적한 물질을 내어 다닥다닥 붙어사는 집이에요. 문질러야 떨어져요.', 'A sticky home that bacteria build together. It takes rubbing to get it off.') },
  flu: { name: localize('독감 바이러스', 'Flu virus'), len: 0, rad: 24, need: 6, speed: 16, move: 'drift', fact: localize('겉이 기름막으로 싸여 있어요. 비누는 이 막을 무너뜨려요.', 'It is wrapped in a fatty skin. Soap breaks that skin apart.') },
  corona: { name: localize('코로나\u200b바이러스', 'Coronavirus'), len: 0, rad: 27, need: 7, speed: 18, move: 'drift', fact: localize('겉의 돌기가 왕관처럼 보여요. 코로나는 라틴어로 왕관이라는 뜻이에요.', 'Its spikes look like a crown. Corona is Latin for crown.') },
  adeno: { name: localize('아데노\u200b바이러스', 'Adenovirus'), len: 0, rad: 21, need: 6, speed: 20, move: 'drift', fact: localize('세모난 면 스무 개로 된 정이십면체예요. 감기를 일으키기도 해요.', 'An icosahedron with twenty triangle faces. It can cause colds.') },
  noro: { name: localize('노로\u200b바이러스', 'Norovirus'), len: 0, rad: 9, need: 4, speed: 28, move: 'drift', fact: localize('손 소독제로는 잘 없어지지 않아요. 비누로 문지르고 물로 씻어 내야 해요.', 'Hand sanitizer does not work well on it. Rub with soap and rinse with water.') },
  phage: { name: localize('박테리오\u200b파지', 'Bacteriophage'), len: 24, rad: 15, need: 6, speed: 12, move: 'drift', fact: localize('세균만 골라 감염시키는 바이러스예요. 사람은 감염시키지 않아요.', 'A virus that infects only bacteria. It does not infect people.') },
}

/** 끈질긴 무리. 거품을 한꺼번에 need개 붙이면 한 겹이 떨어지고, 세 겹이면 끝난다. */
const MATS = [{ look: 'mold', of: 'hypha' }, { look: 'biofilm', of: 'biofilm' }, { look: 'virus', of: 'noro' }]

const plan = (mix, options = {}) => ({ mix, pace: 1, ...options })
const PLANS = [
  plan({ yeast: 5, spore: 3 }),
  plan({ yeast: 5, spore: 4, pollen: 1 }),
  plan({ yeast: 5, hypha: 1 }, { mat: 11 }),
  plan({ spore: 7, hypha: 2, pollen: 1 }),
  plan({ yeast: 7, spore: 4, hypha: 2 }, { pace: 1.2 }),
  plan({ yeast: 4, spore: 4, hypha: 1 }, { mat: 13, pace: 1.2 }),
  plan({ staph: 5, ecoli: 6 }),
  plan({ staph: 5, strep: 6 }),
  plan({ strep: 3, ecoli: 6 }, { mat: 14 }),
  plan({ bacillus: 5, pseudo: 7 }),
  plan({ ecoli: 5, campylo: 5, staph: 3 }, { pace: 1.1, divideEvery: 8 }),
  plan({ bacillus: 2, ecoli: 3, campylo: 3, pseudo: 2 }, { mat: 15, divideEvery: 9 }),
  plan({ flu: 6, corona: 6 }),
  plan({ corona: 5, adeno: 8 }, { pace: 1.2 }),
  plan({ noro: 7, flu: 4 }, { mat: 15, pace: 1.2 }),
  plan({ adeno: 5, phage: 4, noro: 6 }, { pace: 1.4 }),
  plan({ flu: 4, corona: 4, noro: 6, phage: 2 }, { pace: 1.6 }),
  plan({ flu: 3, corona: 3, adeno: 2, noro: 4, phage: 1 }, { mat: 16, pace: 1.6 }),
]
export const STAGES = PLANS.map((entry, index) => ({ ...entry, index, part: index % 6, lens: Math.floor(index / 6), kinds: [...Object.keys(entry.mix), ...(entry.mat ? [MATS[Math.floor(index / 6)].of] : [])].filter((id, i, all) => all.indexOf(id) === i) }))

/** 저장값에서 믿을 수 있는 것만 남긴다. */
export function parseWash(raw) {
  const reached = Number.isInteger(raw.reached) ? Math.min(STAGES.length - 1, Math.max(0, raw.reached)) : 0
  return {
    reached, finished: raw.finished === true,
    seen: Array.isArray(raw.seen) ? Object.keys(MICROBES).filter((id) => raw.seen.includes(id)) : [],
    spare: STAGES.map((_, i) => (Array.isArray(raw.spare) && Number.isFinite(raw.spare[i]) ? Math.min(SECONDS, Math.max(0, raw.spare[i])) : 0)),
  }
}

const clamp = (value, low, high) => Math.max(low, Math.min(high, value))

/** 점에서 미생물 몸통 축까지의 거리와, 축 위의 가장 가까운 점. */
export function reach(germ, x, y) {
  const cos = Math.cos(germ.angle), sin = Math.sin(germ.angle)
  const along = clamp((x - germ.x) * cos + (y - germ.y) * sin, -germ.len, germ.len)
  const ax = germ.x + cos * along, ay = germ.y + sin * along
  return { ax, ay, distance: Math.hypot(x - ax, y - ay) }
}

export function createWash(index, random = Math.random) {
  const stage = STAGES[index]
  const germs = [], foam = [], events = []
  let serial = 0, left = SECONDS, phase = 'play', washed = 0, soap = 8, beat = 0, divideIn = stage.divideEvery ?? Infinity
  let last = null, travel = 0

  const spread = (low, high) => low + random() * (high - low)
  function makeGerm(kind, extra = {}) {
    const base = MICROBES[kind] ?? {}, angle = spread(0, Math.PI * 2)
    const germ = { id: serial++, kind, x: 0, y: 0, vx: 0, vy: 0, angle, heading: angle, turn: spread(0.3, 1.6), seed: random(), len: base.len, rad: base.rad, need: base.need, speed: (base.speed ?? 0) * stage.pace, move: base.move, wrap: 0, hold: 0, lift: 0, age: 0, ...extra }
    const room = FIELD - 16 - germ.rad - germ.len
    // 가장 덜 붐비는 자리를 고른다.
    let best = -Infinity
    for (let i = 0; i < 26 && extra.x === undefined; i++) {
      const far = Math.sqrt(random()) * room, way = random() * Math.PI * 2, x = Math.cos(way) * far, y = Math.sin(way) * far
      const gap = germs.reduce((least, other) => Math.min(least, Math.hypot(other.x - x, other.y - y) - other.rad - other.len * 0.7 - germ.rad - germ.len * 0.7), 400)
      if (gap > best) { best = gap; germ.x = x; germ.y = y }
    }
    germs.push(germ)
    return germ
  }
  if (stage.mat) makeGerm('mat', { x: 0, y: 0, vx: 0, vy: 0, len: 0, rad: 62, need: stage.mat, speed: 0, move: 'still', look: MATS[stage.lens].look, layers: 3 })
  for (const [kind, amount] of Object.entries(stage.mix).sort((a, b) => (MICROBES[b[0]].rad + MICROBES[b[0]].len) - (MICROBES[a[0]].rad + MICROBES[a[0]].len))) for (let i = 0; i < amount; i++) makeGerm(kind)
  const most = germs.length + 3

  const popAt = (i) => { const [bubble] = foam.splice(i, 1); events.push({ type: 'pop', x: bubble.x, y: bubble.y, r: bubble.r }) }
  function blow(x, y, scatter = 9) {
    if (Math.hypot(x, y) > FIELD + 6) return
    if (foam.length >= FOAM_LIMIT) { const oldest = foam.findIndex((bubble) => bubble.host === null); popAt(Math.max(0, oldest)) }
    const way = random() * Math.PI * 2, far = random() * scatter
    foam.push({ id: serial++, x: x + Math.cos(way) * far, y: y + Math.sin(way) * far, vx: Math.cos(way) * 30, vy: Math.sin(way) * 30, r: spread(9, 20), grow: 0, age: 0, life: spread(1.8, 3), host: null, tone: random() })
  }

  /** 누른 자리에서 거품이 톡 일어난다. */
  function press(x, y) {
    last = { x, y }; travel = 0
    if (phase !== 'play') return
    for (let i = 0; i < 3; i++) blow(x, y, 7)
    events.push({ type: 'rub' })
  }
  /** 문지른 거리만큼 거품이 생긴다. 아주 빨리 흔들어도 비누가 이는 속도에는 한계가 있다. */
  function drag(x, y) {
    if (!last) return press(x, y)
    const dx = x - last.x, dy = y - last.y, distance = Math.hypot(dx, dy)
    travel += distance
    if (phase === 'play') {
      let made = 0
      while (travel >= 15 && soap >= 1) {
        travel -= 15; soap -= 1; made += 1
        const part = distance ? 1 - Math.min(1, travel / distance) : 1
        blow(last.x + dx * part, last.y + dy * part)
      }
      if (made) events.push({ type: 'rub' })
    }
    travel = Math.min(travel, 30)
    last = { x, y }
  }
  const release = () => { last = null }

  function moveGerm(germ, dt) {
    germ.age += dt
    const slow = 1 / (1 + germ.wrap * 0.8)
    germ.turn -= dt
    if (germ.move === 'tumble' && germ.turn <= 0) { germ.heading += spread(-2.4, 2.4); germ.turn = spread(0.9, 2.2) }
    if (germ.move === 'dart' && germ.turn <= 0) { germ.heading += (random() < 0.4 ? Math.PI : 0) + spread(-0.7, 0.7); germ.turn = spread(0.8, 1.9) }
    if (germ.move === 'glide') germ.heading += Math.sin(germ.age * 0.9 + germ.seed * 9) * 0.5 * dt
    if (germ.move === 'drift' && germ.turn <= 0) { germ.heading += spread(-1.6, 1.6); germ.turn = spread(0.5, 1.8) }
    const speed = germ.speed * slow
    germ.vx += (Math.cos(germ.heading) * speed - germ.vx) * Math.min(1, dt * 3)
    germ.vy += (Math.sin(germ.heading) * speed - germ.vy) * Math.min(1, dt * 3)
    germ.x += germ.vx * dt; germ.y += germ.vy * dt
    if (['tumble', 'dart', 'glide'].includes(germ.move)) {
      const turn = Math.atan2(Math.sin(germ.heading - germ.angle), Math.cos(germ.heading - germ.angle))
      germ.angle += turn * Math.min(1, dt * 5)
    } else if (germ.move === 'drift') germ.angle += (germ.seed - 0.5) * 0.5 * dt * slow
    const far = Math.hypot(germ.x, germ.y), edge = FIELD - 14 - germ.rad - germ.len * 0.8
    if (far > edge) {
      germ.x *= edge / far; germ.y *= edge / far
      germ.heading = Math.atan2(-germ.y, -germ.x) + spread(-0.8, 0.8)
    }
  }

  function divide() {
    const mother = germs.find((germ) => MICROBES[germ.kind]?.divides && germ.wrap === 0 && !germ.lift)
    divideIn = stage.divideEvery
    if (!mother || germs.length >= most) return
    makeGerm(mother.kind, { x: mother.x + Math.cos(mother.angle) * 22, y: mother.y + Math.sin(mother.angle) * 22, angle: mother.angle, heading: mother.heading + 0.9 })
    mother.heading += Math.PI
    events.push({ type: 'divided', x: mother.x, y: mother.y })
  }

  function moveFoam(dt) {
    for (const bubble of foam) {
      bubble.age += dt; bubble.grow = Math.min(1, bubble.grow + dt * 7)
      const host = bubble.host
      if (host) {
        bubble.x += host.vx * dt; bubble.y += host.vy * dt
        const { ax, ay, distance } = reach(host, bubble.x, bubble.y)
        // 몸 둘레에 반쯤 걸쳐 앉는다. 큰 무리는 위에도 올라탄다.
        const low = host.layers ? 0 : host.rad * 0.45, high = host.rad + bubble.r * 0.35, want = clamp(distance, low, high)
        if (distance > 0.01) { const pull = (want / distance - 1) * Math.min(1, dt * 9); bubble.x += (bubble.x - ax) * pull; bubble.y += (bubble.y - ay) * pull }
      } else {
        let near = null, gap = 13
        for (const germ of germs) {
          if (germ.lift || germ.wrap >= germ.need + 3) continue
          const found = reach(germ, bubble.x, bubble.y), space = found.distance - germ.rad - bubble.r * 0.6
          if (space < gap) { gap = space; near = { germ, ...found } }
        }
        if (near && gap <= 0 && bubble.grow > 0.4) {
          bubble.host = near.germ; bubble.age = 0; bubble.life = near.germ.layers ? 5.5 : 3.4
          events.push({ type: 'stick' })
        } else if (near) {
          const d = near.distance || 1
          bubble.vx += (near.ax - bubble.x) / d * 260 * dt; bubble.vy += (near.ay - bubble.y) / d * 260 * dt
        }
        const drag = Math.exp(-dt * 3.2)
        bubble.vx *= drag; bubble.vy *= drag
        bubble.x += bubble.vx * dt; bubble.y += bubble.vy * dt
      }
    }
    // 겹친 거품은 밀어내되 살짝 붙어 있게 두어, 맞댄 면이 생긴다.
    for (let i = 0; i < foam.length; i++) for (let j = i + 1; j < foam.length; j++) {
      const a = foam[i], b = foam[j], dx = b.x - a.x, dy = b.y - a.y, span = a.r + b.r
      if (Math.abs(dx) > span || Math.abs(dy) > span) continue
      const d = Math.hypot(dx, dy) || 0.01, rest = span * 0.76
      if (d >= span) continue
      const push = (d < rest ? (rest - d) * 0.22 : (rest - d) * 0.03)
      a.x -= dx / d * push; a.y -= dy / d * push; b.x += dx / d * push; b.y += dy / d * push
    }
    for (let i = foam.length - 1; i >= 0; i--) {
      const bubble = foam[i]
      if (bubble.age > bubble.life || Math.hypot(bubble.x, bubble.y) > FIELD + bubble.r) popAt(i)
    }
  }

  function shed(germ) {
    for (let i = foam.length - 1; i >= 0; i--) if (foam[i].host === germ) popAt(i)
    if (germ.layers > 1) {
      germ.layers -= 1; germ.rad -= 15; germ.hold = 0
      events.push({ type: 'layer', x: germ.x, y: germ.y, r: germ.rad + 15, look: germ.look, left: germ.layers })
      return
    }
    germs.splice(germs.indexOf(germ), 1)
    washed += 1
    events.push({ type: 'lifted', kind: germ.kind, x: germ.x, y: germ.y, r: germ.rad + germ.len * 0.5 })
  }

  function step(dt) {
    soap = Math.min(8, soap + dt * 22)
    for (const germ of germs) { moveGerm(germ, dt); germ.wrap = 0 }
    moveFoam(dt)
    if (phase === 'play') {
      for (const bubble of foam) if (bubble.host) bubble.host.wrap += 1
      for (const germ of [...germs]) {
        if (germ.lift) { germ.lift += dt; if (germ.lift > 0.42) { germ.lift = 0; shed(germ) } continue }
        germ.hold = germ.wrap >= germ.need ? germ.hold + dt : 0
        if (germ.hold > 0.14) germ.lift = dt
      }
      if ((divideIn -= dt) <= 0) divide()
      left = Math.max(0, left - dt)
      const second = Math.ceil(left)
      if (second !== beat) { beat = second; events.push({ type: 'second', left: second }) }
      if (!germs.length) { phase = 'clear'; events.push({ type: 'cleared', washed, spare: Math.floor(left) }) }
      else if (left <= 0) { phase = 'late'; events.push({ type: 'late', washed, remaining: germs.length }) }
    }
    return events.splice(0)
  }

  return {
    stage, germs, foam, press, drag, release, step,
    view: () => ({ left, phase, washed, remaining: germs.length }),
    counts: () => germs.reduce((all, germ) => ({ ...all, [germ.kind]: (all[germ.kind] ?? 0) + 1 }), {}),
  }
}
