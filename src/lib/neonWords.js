/** 네온 거리의 가게 서른 곳과 단어 맞히기 규칙. 화면을 모르는 순수 함수만 둔다. */
import { localize } from './locale.js'

const shop = (word, fuses, color, meaning, hint, name) => ({ word, fuses, color, meaning, hint: localize(...hint), name: localize(...name) })

export const SHOPS = [
  shop('cat', 5, 'pink', '고양이', ['야옹하고 울어요', 'I say meow'], ['고양이 카페', 'Cat Café']),
  shop('dog', 5, 'orange', '개', ['멍멍 짖어요', 'I bark'], ['강아지 미용실', 'Dog Groomer']),
  shop('sun', 5, 'yellow', '해', ['하늘에서 빛나요', 'I shine in the sky'], ['해돋이 여관', 'Sunrise Inn']),
  shop('cup', 5, 'cyan', '컵', ['물을 마셔요', 'Drink from me'], ['주스 가게', 'Juice Bar']),
  shop('hat', 5, 'violet', '모자', ['머리에 써요', 'Wear me on your head'], ['모자 가게', 'Hat Shop']),
  shop('fish', 5, 'cyan', '물고기', ['물속에 살아요', 'I live underwater'], ['생선 가게', 'Fish Market']),
  shop('bird', 5, 'blue', '새', ['하늘을 날아요', 'I fly in the sky'], ['새 모이 가게', 'Birdseed Shop']),
  shop('cake', 5, 'pink', '케이크', ['생일에 먹어요', 'A birthday treat'], ['케이크 가게', 'Cake Shop']),
  shop('frog', 5, 'green', '개구리', ['개굴개굴 울어요', 'I croak'], ['우산과 장화 가게', 'Umbrellas and Boots']),
  shop('moon', 5, 'yellow', '달', ['밤에 빛나요', 'I shine at night'], ['달빛 야식집', 'Moonlight Diner']),
  shop('apple', 4, 'red', '사과', ['빨간 과일이에요', 'A crunchy red fruit'], ['과일 가게', 'Fruit Stand']),
  shop('happy', 4, 'yellow', '행복한', ['기분이 좋아요', 'Feeling good'], ['즉석 사진관', 'Photo Booth']),
  shop('mouse', 4, 'white', '쥐', ['찍찍 울어요', 'I squeak'], ['치즈 가게', 'Cheese Shop']),
  shop('lemon', 4, 'yellow', '레몬', ['노란 과일, 시어요', 'A sour yellow fruit'], ['레모네이드 가게', 'Lemonade Stand']),
  shop('tiger', 4, 'orange', '호랑이', ['줄무늬 동물이에요', 'A striped big cat'], ['태권도장', 'Taekwondo Gym']),
  shop('banana', 4, 'yellow', '바나나', ['노란 과일, 길어요', 'A long yellow fruit'], ['바나나 우유집', 'Banana Milk Bar']),
  shop('rabbit', 4, 'white', '토끼', ['깡충깡충 뛰어요', 'I hop and have long ears'], ['달토끼 떡집', 'Rice Cake Shop']),
  shop('orange', 4, 'orange', '오렌지', ['주황색 과일이에요', 'A citrus fruit named for its color'], ['새벽 시장', 'Dawn Market']),
  shop('flower', 4, 'pink', '꽃', ['봄에 피어요', 'I bloom in spring'], ['꽃집', 'Flower Shop']),
  shop('turtle', 4, 'green', '거북이', ['느리지만 열심히 가요', 'I move slowly and carry a shell'], ['느린 우체국', 'Slow Post Office']),
  shop('pencil', 3, 'yellow', '연필', ['글씨를 써요', 'Write with me'], ['문구점', 'Stationery Shop']),
  shop('school', 3, 'red', '학교', ['공부하는 곳이에요', 'A place to learn'], ['야간 학교', 'Night School']),
  shop('rocket', 3, 'cyan', '로켓', ['우주로 날아가요', 'I fly into space'], ['장난감 가게', 'Toy Shop']),
  shop('dragon', 3, 'green', '용', ['불을 뿜어요', 'I breathe fire'], ['불맛 라면집', 'Fiery Ramen']),
  shop('window', 3, 'blue', '창문', ['밖을 볼 수 있어요', 'Look outside through me'], ['유리 가게', 'Glass Shop']),
  shop('rainbow', 3, 'violet', '무지개', ['비 온 뒤 나타나요', 'I appear after rain'], ['페인트 가게', 'Paint Shop']),
  shop('dolphin', 3, 'cyan', '돌고래', ['바다에서 뛰어올라요', 'I leap out of the sea'], ['수영장', 'Swimming Pool']),
  shop('popcorn', 3, 'red', '팝콘', ['영화관에서 먹어요', 'A crunchy movie snack'], ['심야 영화관', 'Late Night Cinema']),
  shop('penguin', 3, 'blue', '펭귄', ['얼음 위에 살아요', 'I live on ice'], ['빙수 가게', 'Shaved Ice Shop']),
  shop('diamond', 3, 'cyan', '다이아몬드', ['반짝이는 보석이에요', 'A sparkling gem'], ['보석 가게', 'Jewelry Shop']),
]
export const STAR_TOTAL = SHOPS.length * 3

export const createRound = (index) => ({ index, word: SHOPS[index].word, max: SHOPS[index].fuses, fuses: SHOPS[index].fuses, found: [], wrong: [], status: 'playing' })

export function guess(round, key) {
  const letter = String(key).toLowerCase()
  if (round.status !== 'playing' || !/^[a-z]$/.test(letter) || round.found.includes(letter) || round.wrong.includes(letter)) return { round, event: null }
  if (round.word.includes(letter)) {
    const found = [...round.found, letter], won = [...round.word].every((ch) => found.includes(ch))
    const slots = [...round.word].flatMap((ch, i) => (ch === letter ? [i] : []))
    return { round: { ...round, found, status: won ? 'won' : 'playing' }, event: { type: won ? 'won' : 'lit', slots } }
  }
  const fuses = round.fuses - 1
  return { round: { ...round, wrong: [...round.wrong, letter], fuses, status: fuses ? 'playing' : 'lost' }, event: { type: fuses ? 'blown' : 'lost' } }
}

export const starsFor = (left, max) => (left === max ? 3 : left >= Math.ceil(max / 2) ? 2 : 1)
export const signText = (round) => [...round.word].map((ch) => (round.found.includes(ch) ? ch.toUpperCase() : '_')).join(' ')
export const firstDark = (stars) => stars.findIndex((value) => !value)

const parseJson = (text) => { try { return JSON.parse(text) } catch { return null } }
const starValue = (value) => (Number.isInteger(value) && value > 0 ? Math.min(3, value) : 0)

/** 새 저장값과 예전 두 기록(깬 레벨, 별)을 합친다. 어느 쪽이 깨져도 나머지는 살린다. */
export function readStars(raw, oldCleared, oldStars) {
  const cleared = parseJson(oldCleared), medals = parseJson(oldStars)
  return SHOPS.map((_, i) => Math.max(
    Array.isArray(raw?.stars) ? starValue(raw.stars[i]) : 0,
    Array.isArray(cleared) && cleared.includes(i) ? Math.max(1, starValue(medals?.[i])) : 0,
  ))
}
