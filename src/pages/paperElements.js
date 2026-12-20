// ── 속성 14종. beats = 이 속성이 이기는 두 속성(피해 1.3배, 반대로 맞으면 0.8배) ──
// 모든 속성이 정확히 둘을 이기고 둘에게 진다(tests/paper-army.test.js가 확인).
// shape는 PaperArmy.jsx drawFx가 아는 조각 모양(glow·spark·leaf·rock·arc), g는 조각의 중력.
export const EL = {
  불: { emoji: '🔥', color: '#ff5a1f', colors: ['#ff3d00', '#ff9100', '#ffea00', '#fff3c4'], shape: 'glow', g: -0.14, beats: ['풀', '곤충'], why: '불은 풀을 태우고 벌레를 쫓아요' },
  물: { emoji: '💧', color: '#2f9bff', colors: ['#0d6efd', '#39c0ff', '#a5e8ff', '#ffffff'], shape: 'glow', g: 0.32, beats: ['불', '용암'], why: '물은 불을 끄고 용암을 식혀요' },
  풀: { emoji: '🌿', color: '#3fbf5a', colors: ['#1f9d3f', '#5fd068', '#b6f09c', '#f4ffd6'], shape: 'leaf', g: 0.06, beats: ['땅', '독'], why: '뿌리는 땅을 파고들고 약초는 독을 낫게 해요' },
  전기: { emoji: '⚡', color: '#ffd400', colors: ['#fff176', '#ffd400', '#ffffff', '#9be7ff'], shape: 'spark', g: 0, beats: ['바람', '물'], why: '번개는 바람을 가르고 물에 찌릿 통해요' },
  땅: { emoji: '🪨', color: '#b5793a', colors: ['#8d5a2b', '#b5793a', '#d9a066', '#f1d3a8'], shape: 'rock', g: 0.45, beats: ['전기', '용암'], why: '땅은 전기를 삼키고 용암을 굳혀요' },
  바람: { emoji: '🌪️', color: '#5ee6d0', colors: ['#5ee6d0', '#b8fff3', '#ffffff', '#c9b8ff'], shape: 'arc', g: -0.03, beats: ['물', '요정'], why: '바람은 물과 요정을 날려 보내요' },
  곤충: { emoji: '🐞', color: '#a4d430', colors: ['#7cb518', '#a4d430', '#e9ff70', '#ff5d5d'], shape: 'leaf', g: -0.05, beats: ['풀', '마법'], why: '벌레는 풀잎과 마법 책을 갉아먹어요' },
  동물: { emoji: '🐾', color: '#f0a35e', colors: ['#c9773a', '#f0a35e', '#ffd9a8', '#fff4e0'], shape: 'rock', g: 0.2, beats: ['곤충', '악'], why: '동물은 벌레를 잡고 악당을 쫓아내요' },
  독: { emoji: '🧪', color: '#c23fd6', colors: ['#8e24aa', '#c23fd6', '#e89cff', '#b6ff5c'], shape: 'glow', g: -0.08, beats: ['동물', '강철'], why: '독은 동물을 따끔하게 하고 쇠를 녹슬게 해요' },
  강철: { emoji: '⚙️', color: '#a9b8c8', colors: ['#7d8fa3', '#a9b8c8', '#e3ebf3', '#ffffff'], shape: 'rock', g: 0.4, beats: ['바람', '요정'], why: '강철은 바람에 꿈쩍 않고 요정 가루도 튕겨 내요' },
  악: { emoji: '😈', color: '#d1345b', colors: ['#3a1f5c', '#7a2a6b', '#d1345b', '#ff8fa8'], shape: 'arc', g: 0, beats: ['마법', '땅'], why: '악당은 마법을 훔치고 땅굴을 파요' },
  요정: { emoji: '🧚', color: '#ff9ad5', colors: ['#ff6fc4', '#ff9ad5', '#ffe3f5', '#fff7a8'], shape: 'spark', g: -0.04, beats: ['악', '독'], why: '요정의 빛은 악과 독을 깨끗이 씻어요' },
  마법: { emoji: '🔮', color: '#6a7dff', colors: ['#4353ff', '#6a7dff', '#b8c1ff', '#ffe66d'], shape: 'spark', g: -0.02, beats: ['전기', '동물'], why: '마법사는 번개를 부리고 동물을 길들여요' },
  용암: { emoji: '🌋', color: '#e8420f', colors: ['#3b1d14', '#b3200a', '#e8420f', '#ffb300'], shape: 'rock', g: 0.3, beats: ['불', '강철'], why: '용암은 불보다 뜨겁고 쇠도 녹여요' },
}
// 속성별 일반 기술 3종: [이름, 연출 종류, 옵션]. 공격할 때마다 하나를 무작위로 쓴다.
export const MOVES = {
  불: [['불꽃탄', 'shot', { dur: 20, arc: 20 }], ['화염 기둥', 'erupt', {}], ['불꽃 돌진', 'dash', {}]],
  물: [['물대포', 'shot', { dur: 13, n: 3 }], ['물방울 소나기', 'rain', {}], ['밀려오는 파도', 'sweep', {}]],
  풀: [['잎사귀 칼날', 'shot', { dur: 16, arc: 30, n: 3 }], ['덩굴 채찍', 'whip', {}], ['씨앗 폭탄', 'shot', { dur: 30, arc: 170 }]],
  전기: [['번개 쏘기', 'bolt', {}], ['하늘 벼락', 'sky', {}], ['전기 구슬', 'shot', { dur: 34, zap: true }]],
  땅: [['바위 던지기', 'shot', { dur: 26, arc: 130 }], ['지진', 'erupt', { quake: true }], ['솟는 돌기둥', 'sweep', {}]],
  바람: [['바람 칼날', 'shot', { dur: 11, n: 2 }], ['회오리', 'swirl', {}], ['돌풍 돌진', 'dash', {}]],
  곤충: [['따끔 침', 'shot', { dur: 11, n: 3 }], ['벌레 떼', 'swirl', {}], ['폴짝 박치기', 'dash', {}]],
  동물: [['발톱 할퀴기', 'whip', {}], ['우다다 박치기', 'dash', {}], ['으르렁 포효', 'shot', { dur: 14, n: 2 }]],
  독: [['독 방울', 'shot', { dur: 24, arc: 110 }], ['보글보글 독 웅덩이', 'erupt', {}], ['독 안개', 'swirl', {}]],
  강철: [['톱니 던지기', 'shot', { dur: 18, arc: 20 }], ['쇠공 낙하', 'rain', {}], ['강철 박치기', 'dash', {}]],
  악: [['그림자 손', 'whip', {}], ['어둠 구슬', 'shot', { dur: 30 }], ['몰래 기습', 'dash', {}]],
  요정: [['반짝 가루', 'rain', {}], ['별빛 화살', 'shot', { dur: 12, n: 3 }], ['요정의 춤', 'swirl', {}]],
  마법: [['마법 구슬', 'shot', { dur: 26, zap: true }], ['지팡이 번쩍', 'bolt', {}], ['별똥별 소환', 'rain', {}]],
  용암: [['용암 덩이', 'shot', { dur: 28, arc: 150 }], ['화산 폭발', 'erupt', { quake: true }], ['흐르는 용암', 'sweep', {}]],
}
// 필살기 때 쏟아붓는 연타의 연출 종류
export const ULT_KIND = {
  불: 'rain', 물: 'sweep', 풀: 'swirl', 전기: 'sky', 땅: 'erupt', 바람: 'swirl',
  곤충: 'swirl', 동물: 'sweep', 독: 'erupt', 강철: 'rain', 악: 'swirl', 요정: 'rain', 마법: 'sky', 용암: 'erupt',
}
