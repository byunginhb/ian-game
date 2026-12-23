import { localize } from '../lib/locale.js'
// ── 속성 14종. beats = 이 속성이 이기는 두 속성(피해 1.3배, 반대로 맞으면 0.8배) ──
// 모든 속성이 정확히 둘을 이기고 둘에게 진다(tests/paper-army.test.js가 확인).
// shape는 PaperArmy.jsx drawFx가 아는 조각 모양(glow·spark·leaf·rock·arc), g는 조각의 중력.
export const EL = {
  불: { label: localize('불', 'Fire'), emoji: '🔥', color: '#ff5a1f', colors: ['#ff3d00', '#ff9100', '#ffea00', '#fff3c4'], shape: 'glow', g: -0.14, beats: ['풀', '곤충'], why: localize('불은 풀을 태우고 벌레를 쫓아요', 'Fire burns leaves and scares bugs away') },
  물: { label: localize('물', 'Water'), emoji: '💧', color: '#2f9bff', colors: ['#0d6efd', '#39c0ff', '#a5e8ff', '#ffffff'], shape: 'glow', g: 0.32, beats: ['불', '용암'], why: localize('물은 불을 끄고 용암을 식혀요', 'Water puts out fire and cools lava') },
  풀: { label: localize('풀', 'Leaf'), emoji: '🌿', color: '#3fbf5a', colors: ['#1f9d3f', '#5fd068', '#b6f09c', '#f4ffd6'], shape: 'leaf', g: 0.06, beats: ['땅', '독'], why: localize('뿌리는 땅을 파고들고 약초는 독을 낫게 해요', 'Roots break ground and herbs fight poison') },
  전기: { label: localize('전기', 'Spark'), emoji: '⚡', color: '#ffd400', colors: ['#fff176', '#ffd400', '#ffffff', '#9be7ff'], shape: 'spark', g: 0, beats: ['바람', '물'], why: localize('번개는 바람을 가르고 물에 찌릿 통해요', 'Lightning cuts through wind and travels through water') },
  땅: { label: localize('땅', 'Earth'), emoji: '🪨', color: '#b5793a', colors: ['#8d5a2b', '#b5793a', '#d9a066', '#f1d3a8'], shape: 'rock', g: 0.45, beats: ['전기', '용암'], why: localize('땅은 전기를 삼키고 용암을 굳혀요', 'Earth absorbs lightning and hardens lava') },
  바람: { label: localize('바람', 'Wind'), emoji: '🌪️', color: '#5ee6d0', colors: ['#5ee6d0', '#b8fff3', '#ffffff', '#c9b8ff'], shape: 'arc', g: -0.03, beats: ['물', '요정'], why: localize('바람은 물과 요정을 날려 보내요', 'Wind blows water and fairies away') },
  곤충: { label: localize('곤충', 'Bug'), emoji: '🐞', color: '#a4d430', colors: ['#7cb518', '#a4d430', '#e9ff70', '#ff5d5d'], shape: 'leaf', g: -0.05, beats: ['풀', '마법'], why: localize('벌레는 풀잎과 마법 책을 갉아먹어요', 'Bugs nibble leaves and spellbooks') },
  동물: { label: localize('동물', 'Beast'), emoji: '🐾', color: '#f0a35e', colors: ['#c9773a', '#f0a35e', '#ffd9a8', '#fff4e0'], shape: 'rock', g: 0.2, beats: ['곤충', '악'], why: localize('동물은 벌레를 잡고 악당을 쫓아내요', 'Beasts catch bugs and chase off villains') },
  독: { label: localize('독', 'Poison'), emoji: '🧪', color: '#c23fd6', colors: ['#8e24aa', '#c23fd6', '#e89cff', '#b6ff5c'], shape: 'glow', g: -0.08, beats: ['동물', '강철'], why: localize('독은 동물을 따끔하게 하고 쇠를 녹슬게 해요', 'Poison stings beasts and rusts steel') },
  강철: { label: localize('강철', 'Steel'), emoji: '⚙️', color: '#a9b8c8', colors: ['#7d8fa3', '#a9b8c8', '#e3ebf3', '#ffffff'], shape: 'rock', g: 0.4, beats: ['바람', '요정'], why: localize('강철은 바람에 꿈쩍 않고 요정 가루도 튕겨 내요', 'Steel resists wind and deflects fairy dust') },
  악: { label: localize('악', 'Dark'), emoji: '😈', color: '#d1345b', colors: ['#3a1f5c', '#7a2a6b', '#d1345b', '#ff8fa8'], shape: 'arc', g: 0, beats: ['마법', '땅'], why: localize('악당은 마법을 훔치고 땅굴을 파요', 'Villains steal magic and dig tunnels') },
  요정: { label: localize('요정', 'Fairy'), emoji: '🧚', color: '#ff9ad5', colors: ['#ff6fc4', '#ff9ad5', '#ffe3f5', '#fff7a8'], shape: 'spark', g: -0.04, beats: ['악', '독'], why: localize('요정의 빛은 악과 독을 깨끗이 씻어요', 'Fairy light clears darkness and poison') },
  마법: { label: localize('마법', 'Magic'), emoji: '🔮', color: '#6a7dff', colors: ['#4353ff', '#6a7dff', '#b8c1ff', '#ffe66d'], shape: 'spark', g: -0.02, beats: ['전기', '동물'], why: localize('마법사는 번개를 부리고 동물을 길들여요', 'Wizards control lightning and tame beasts') },
  용암: { label: localize('용암', 'Lava'), emoji: '🌋', color: '#e8420f', colors: ['#3b1d14', '#b3200a', '#e8420f', '#ffb300'], shape: 'rock', g: 0.3, beats: ['불', '강철'], why: localize('용암은 불보다 뜨겁고 쇠도 녹여요', 'Lava outshines fire and melts steel') },
}
// 속성별 일반 기술 3종: [이름, 연출 종류, 옵션]. 공격할 때마다 하나를 무작위로 쓴다.
export const MOVES = {
  불: [[localize('불꽃탄', 'Fireball'), 'shot', { dur: 20, arc: 20 }], [localize('화염 기둥', 'Flame Pillar'), 'erupt', {}], [localize('불꽃 돌진', 'Flame Rush'), 'dash', {}]],
  물: [[localize('물대포', 'Water Cannon'), 'shot', { dur: 13, n: 3 }], [localize('물방울 소나기', 'Downpour'), 'rain', {}], [localize('밀려오는 파도', 'Tidal Wave'), 'sweep', {}]],
  풀: [[localize('잎사귀 칼날', 'Leaf Blade'), 'shot', { dur: 16, arc: 30, n: 3 }], [localize('덩굴 채찍', 'Vine Whip'), 'whip', {}], [localize('씨앗 폭탄', 'Seed Bomb'), 'shot', { dur: 30, arc: 170 }]],
  전기: [[localize('번개 쏘기', 'Spark Shot'), 'bolt', {}], [localize('하늘 벼락', 'Sky Bolt'), 'sky', {}], [localize('전기 구슬', 'Plasma Orb'), 'shot', { dur: 34, zap: true }]],
  땅: [[localize('바위 던지기', 'Rock Toss'), 'shot', { dur: 26, arc: 130 }], [localize('지진', 'Quake'), 'erupt', { quake: true }], [localize('솟는 돌기둥', 'Stone Pillar'), 'sweep', {}]],
  바람: [[localize('바람 칼날', 'Wind Blade'), 'shot', { dur: 11, n: 2 }], [localize('회오리', 'Twister'), 'swirl', {}], [localize('돌풍 돌진', 'Gust Rush'), 'dash', {}]],
  곤충: [[localize('따끔 침', 'Sting'), 'shot', { dur: 11, n: 3 }], [localize('벌레 떼', 'Swarm'), 'swirl', {}], [localize('폴짝 박치기', 'Jump Strike'), 'dash', {}]],
  동물: [[localize('발톱 할퀴기', 'Claw Swipe'), 'whip', {}], [localize('우다다 박치기', 'Stampede'), 'dash', {}], [localize('으르렁 포효', 'Roar'), 'shot', { dur: 14, n: 2 }]],
  독: [[localize('독 방울', 'Poison Drop'), 'shot', { dur: 24, arc: 110 }], [localize('보글보글 독 웅덩이', 'Toxic Pool'), 'erupt', {}], [localize('독 안개', 'Poison Mist'), 'swirl', {}]],
  강철: [[localize('톱니 던지기', 'Gear Toss'), 'shot', { dur: 18, arc: 20 }], [localize('쇠공 낙하', 'Iron Rain'), 'rain', {}], [localize('강철 박치기', 'Steel Charge'), 'dash', {}]],
  악: [[localize('그림자 손', 'Shadow Hand'), 'whip', {}], [localize('어둠 구슬', 'Dark Orb'), 'shot', { dur: 30 }], [localize('몰래 기습', 'Sneak Attack'), 'dash', {}]],
  요정: [[localize('반짝 가루', 'Fairy Dust'), 'rain', {}], [localize('별빛 화살', 'Star Arrow'), 'shot', { dur: 12, n: 3 }], [localize('요정의 춤', 'Fairy Dance'), 'swirl', {}]],
  마법: [[localize('마법 구슬', 'Magic Orb'), 'shot', { dur: 26, zap: true }], [localize('지팡이 번쩍', 'Wand Flash'), 'bolt', {}], [localize('별똥별 소환', 'Meteor Shower'), 'rain', {}]],
  용암: [[localize('용암 덩이', 'Lava Bomb'), 'shot', { dur: 28, arc: 150 }], [localize('화산 폭발', 'Eruption'), 'erupt', { quake: true }], [localize('흐르는 용암', 'Lava Flow'), 'sweep', {}]],
}
// 필살기 때 쏟아붓는 연타의 연출 종류
export const ULT_KIND = {
  불: 'rain', 물: 'sweep', 풀: 'swirl', 전기: 'sky', 땅: 'erupt', 바람: 'swirl',
  곤충: 'swirl', 동물: 'sweep', 독: 'erupt', 강철: 'rain', 악: 'swirl', 요정: 'rain', 마법: 'sky', 용암: 'erupt',
}
