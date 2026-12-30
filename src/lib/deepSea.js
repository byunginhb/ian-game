/** 매쓰 스펠의 규칙: 문제 만들기, 한 번의 잠수(다섯 문제), 수심과 만나는 생물. */
import { localize } from './locale.js'

export const QUESTIONS = 5
export const LIVES = 3

export const NUMBER_WORDS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty',
]

export const DEPTHS = [
  200, 350, 500, 700, 900,
  1100, 1300, 1500, 1700, 2000,
  2200, 2300, 2500, 2600, 2800,
  3300, 3600, 3900, 4200, 4500,
  4900, 5200, 5500, 5800, 6000,
  7000, 8000, 9000, 10000, 10900,
]

export const ZONES = [
  { id: 'twilight', name: localize('어스름한 바다', 'Twilight zone'), skill: localize('작은 수 덧셈', 'Small sums'), seconds: 15, speed: 0.4 },
  { id: 'midnight', name: localize('빛이 닿지 않는 바다', 'Midnight zone'), skill: localize('뺄셈', 'Subtraction'), seconds: 13, speed: 0.5 },
  { id: 'vents', name: localize('뜨거운 물이 솟는 곳', 'Hot vents'), skill: localize('큰 수 덧셈', 'Bigger sums'), seconds: 12, speed: 0.6 },
  { id: 'slope', name: localize('차가운 바닥', 'Cold sea floor'), skill: localize('곱셈', 'Multiplication'), seconds: 10, speed: 0.7 },
  { id: 'plain', name: localize('끝없는 진흙 벌판', 'Endless mud plain'), skill: localize('여러 가지 계산', 'Mixed math'), seconds: 9, speed: 0.85 },
  { id: 'trench', name: localize('가장 깊은 골짜기', 'The deepest trench'), skill: localize('어려운 계산', 'Harder math'), seconds: 8, speed: 1 },
]

/** 만나는 생물. levels는 그 생물이 창밖을 지나가는 판(0부터). 수심이 실제 사는 깊이와 맞아야 한다. */
export const CREATURES = [
  { id: 'whale', levels: [0, 1], name: localize('향유고래', 'Sperm whale'), fact: localize('이빨이 있는 고래 가운데 가장 커요. 한 시간 넘게 숨을 참고 잠수할 수 있어요.', 'The largest toothed whale. It can hold its breath for more than an hour.') },
  { id: 'squid', levels: [2, 3, 4], name: localize('대왕오징어', 'Giant squid'), fact: localize('눈이 축구공만큼 커서 어두운 바다에서도 희미한 빛을 잘 봐요.', 'Its eyes are as big as soccer balls, so it can see faint light in the dark.') },
  { id: 'angler', levels: [5, 6], name: localize('혹등아귀', 'Humpback anglerfish'), fact: localize('머리에 달린 낚싯대 끝에 빛나는 세균이 살아요. 그 빛으로 먹이를 꾀어요.', 'Glowing bacteria live at the tip of the rod on its head. The light lures prey.') },
  { id: 'gulper', levels: [7, 8, 9], name: localize('펠리컨장어', 'Pelican eel'), fact: localize('커다란 입을 풍선처럼 부풀려 먹이를 물과 함께 삼켜요.', 'It balloons its huge mouth to swallow prey together with water.') },
  { id: 'yeti', levels: [10, 11], name: localize('예티게', 'Yeti crab'), fact: localize('2005년에 처음 발견됐어요. 집게에 난 털에 세균이 살아요.', 'First found in 2005. Bacteria live in the hair on its claws.') },
  { id: 'tubeworm', levels: [12, 13, 14], name: localize('관벌레', 'Giant tube worm'), fact: localize('입이 없어요. 몸속에 사는 세균이 만들어 준 양분으로 자라요.', 'It has no mouth. Bacteria inside its body make its food.') },
  { id: 'dumbo', levels: [15, 16], name: localize('덤보문어', 'Dumbo octopus'), fact: localize('귀처럼 생긴 지느러미를 펄럭이며 헤엄쳐요.', 'It swims by flapping two fins that look like ears.') },
  { id: 'tripod', levels: [17, 18, 19], name: localize('세다리물고기', 'Tripod fish'), fact: localize('긴 지느러미 세 개로 바닥에 서서 먹이가 떠내려오기를 기다려요.', 'It stands on three long fins and waits for food to drift by.') },
  { id: 'seapig', levels: [20, 21], name: localize('바다돼지', 'Sea pig'), fact: localize('돼지가 아니라 해삼이에요. 물이 찬 관 모양 발로 진흙 위를 걸어요.', 'Not a pig but a sea cucumber. It walks over the mud on water-filled tube feet.') },
  { id: 'sponge', levels: [22, 23, 24], name: localize('유리해면', 'Glass sponge'), fact: localize('뼈대가 유리와 같은 성분으로 되어 있어요.', 'Its skeleton is made of the same stuff as glass.') },
  { id: 'snailfish', levels: [25, 26], name: localize('심해 꼼치', 'Snailfish'), fact: localize('8,300미터가 넘는 깊이에서 헤엄치는 모습이 찍혔어요. 물고기 가운데 가장 깊은 기록이에요.', 'One was filmed swimming deeper than 8,300 metres, the deepest of any fish.') },
  { id: 'amphipod', levels: [27, 28, 29], name: localize('심해 단각류', 'Deep-sea amphipod'), fact: localize('새우를 닮은 작은 동물이에요. 바다에서 가장 깊은 곳에도 살아요.', 'A small shrimp-like animal. It lives even in the deepest place in the sea.') },
]
const CREATURE_IDS = CREATURES.map((creature) => creature.id)

export const zoneOf = (level) => Math.floor(level / 5)
export const creatureOf = (level) => CREATURES.find((creature) => creature.levels.includes(level))
export const starsFor = (correct) => Math.max(0, Math.min(3, correct - 2))

const int = (random, min, max) => Math.floor(random() * (max - min + 1)) + min
const PRODUCTS = []
for (let a = 2; a <= 10; a++) for (let b = 2; b <= 10; b++) if (a * b <= 20) PRODUCTS.push([a, b])

function addition(random, min, max) {
  const answer = int(random, min, max), a = int(random, 0, answer)
  return { a, b: answer - a, op: '+', answer }
}
function subtraction(random, min, max) {
  const a = int(random, min, max), answer = int(random, 0, a)
  return { a, b: a - answer, op: '−', answer }
}
function multiplication(random) {
  const [a, b] = PRODUCTS[int(random, 0, PRODUCTS.length - 1)]
  return { a, b, op: '×', answer: a * b }
}
function mixed(random, min, max) {
  return [() => addition(random, min, max), () => subtraction(random, min, max), () => multiplication(random)][int(random, 0, 2)]()
}

export function makeProblem(level, random = Math.random) {
  switch (zoneOf(level)) {
    case 0: return addition(random, 1, 10)
    case 1: return subtraction(random, 2, 10)
    case 2: return addition(random, 11, 20)
    case 3: return multiplication(random)
    case 4: return mixed(random, 5, 20)
    default: return mixed(random, 10, 20)
  }
}

export function makeChoices(answer, random = Math.random) {
  const near = []
  for (let value = Math.max(0, answer - 5); value <= Math.min(20, answer + 5); value++) if (value !== answer) near.push(value)
  const picked = [answer]
  while (picked.length < 4) picked.push(...near.splice(int(random, 0, near.length - 1), 1))
  for (let i = 3; i > 0; i--) { const j = int(random, 0, i); [picked[i], picked[j]] = [picked[j], picked[i]] }
  return picked
}

const ask = (dive, random) => {
  const problem = makeProblem(dive.level, random)
  return { ...dive, problem, choices: makeChoices(problem.answer, random), timeLeft: ZONES[zoneOf(dive.level)].seconds, status: 'asking' }
}

/** status: asking → (caught | missed) → next()로 asking 또는 passed | failed */
export const startDive = (level, random = Math.random) => ask({ level, question: 0, correct: 0, lives: LIVES, log: [] }, random)

function miss(dive) {
  return { ...dive, lives: dive.lives - 1, log: [...dive.log, false], status: 'missed' }
}
export function choose(dive, value) {
  if (dive.status !== 'asking') return dive
  if (value !== dive.problem.answer) return miss(dive)
  return { ...dive, correct: dive.correct + 1, log: [...dive.log, true], status: 'caught' }
}
export function breathe(dive, dt) {
  if (dive.status !== 'asking') return dive
  const timeLeft = Math.max(0, dive.timeLeft - dt)
  return timeLeft > 0 ? { ...dive, timeLeft } : miss({ ...dive, timeLeft })
}
export function next(dive, random = Math.random) {
  if (dive.status !== 'caught' && dive.status !== 'missed') return dive
  if (dive.lives <= 0) return { ...dive, status: 'failed' }
  if (dive.question + 1 >= QUESTIONS) return { ...dive, status: starsFor(dive.correct) > 0 ? 'passed' : 'failed' }
  return ask({ ...dive, question: dive.question + 1 }, random)
}

/** 지금 저장값과 옛 게임의 저장값(ms2-cleared, ms2-stars)을 합친다. 무엇이 깨져 있어도 놀 수 있어야 한다. */
export function mergeSave(raw, oldCleared, oldStars) {
  const star = (value) => (Number.isInteger(value) && value > 0 ? Math.min(3, value) : 0)
  const cleared = Array.isArray(oldCleared) ? oldCleared : []
  const stars = DEPTHS.map((_, level) => Math.max(
    star(Array.isArray(raw?.stars) ? raw.stars[level] : 0),
    star(oldStars && typeof oldStars === 'object' ? oldStars[level] : 0),
    cleared.includes(level) ? 1 : 0,
  ))
  const saved = Array.isArray(raw?.seen) ? raw.seen : []
  const seen = CREATURE_IDS.filter((id, i) => saved.includes(id) || CREATURES[i].levels.some((level) => stars[level] > 0))
  return { stars, seen }
}
export const nextLevel = (stars) => { const first = stars.findIndex((value) => !value); return first < 0 ? 0 : first }
