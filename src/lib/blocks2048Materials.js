/** 값마다 어떤 재질인지. flat은 WebGL을 못 쓰는 기기에서 쓰는 [바탕색, 글자색]. */
import { localize } from './locale.js'

const list = [
  ['pine', localize('소나무', 'Pine'), localize('봄에 자란 나무는 연하고 여름에 자란 나무는 진해요. 그래서 줄무늬가 생겨요.', 'Spring wood is pale and summer wood is dark. That makes the stripes.'), ['#e2bd86', '#3a1f0e']],
  ['walnut', localize('호두나무', 'Walnut'), localize('단단하고 잘 뒤틀리지 않아 좋은 가구와 악기에 써요.', 'Hard and steady, so it is used for fine furniture and instruments.'), ['#5f3f2b', '#efdcb8']],
  ['granite', localize('화강암', 'Granite'), localize('땅속 깊은 곳에서 마그마가 아주 천천히 식어 굳은 돌이에요.', 'Magma that cooled very slowly, deep under the ground.'), ['#a09d99', '#ffffff']],
  ['marble', localize('대리석', 'Marble'), localize('석회암이 뜨거운 열과 큰 힘에 눌려 다시 태어난 돌이에요.', 'Limestone reborn under great heat and pressure.'), ['#ecebe7', '#8a6414']],
  ['copper', localize('구리', 'Copper'), localize('전기가 잘 통해 전선에 써요. 오래되면 초록빛으로 변해요.', 'Carries electricity well, so wires use it. It turns green with age.'), ['#c9805a', '#2c120a']],
  ['steel', localize('강철', 'Steel'), localize('쇠에 탄소를 아주 조금 섞으면 훨씬 단단한 강철이 돼요.', 'Add a pinch of carbon to iron and it becomes much stronger.'), ['#a9aeb3', '#16191c']],
  ['gold', localize('금', 'Gold'), localize('녹슬지 않고 아주 얇게 펴져요. 1그램으로 1제곱미터쯤 덮어요.', 'Never rusts. One gram can be beaten out to cover about a square meter.'), ['#e8bd55', '#4b2e05']],
  ['jade', localize('비취', 'Jade'), localize('작은 결정이 촘촘히 얽혀 있어 두드려도 잘 깨지지 않아요.', 'Tiny crystals knit together make it very hard to break.'), ['#5b9a77', '#fff3c9']],
  ['ruby', localize('루비', 'Ruby'), localize('사파이어와 같은 돌이에요. 크로뮴이 조금 들어가 빨개졌어요.', 'The same mineral as sapphire. A little chromium turns it red.'), ['#b4142f', '#ffffff']],
  ['sapphire', localize('사파이어', 'Sapphire'), localize('잘 알려진 보석 가운데 다이아몬드 다음으로 단단해요. 시계 유리에도 써요.', 'Second only to diamond in hardness among well-known gems. Watch glass uses it too.'), ['#1c46b0', '#ffffff']],
  ['diamond', localize('다이아몬드', 'Diamond'), localize('연필심에 든 흑연과 똑같이 탄소로 되어 있는데, 자연에서 손꼽히게 단단해요.', 'Made of carbon, like the graphite in a pencil, yet among the hardest things in nature.'), ['#dfeaf0', '#1a2733']],
  ['opal', localize('오팔', 'Opal'), localize('아주 작은 유리질 알갱이가 빛을 나눠 무지갯빛을 내요.', 'Tiny silica beads split light into rainbow flashes.'), ['#cfd9dc', '#26323f']],
  ['meteorite', localize('운석', 'Meteorite'), localize('우주에서 온 쇳덩이예요. 백만 년에 몇 도씩 식어 이런 무늬가 생겨요.', 'Iron from space. It cooled a few degrees per million years to grow this pattern.'), ['#77797c', '#ffe3a0']],
]

export const MATERIALS = list.map(([key, name, fact, flat], i) => ({ key, name, fact, flat, value: 2 ** (i + 1) }))
/** 운석보다 큰 수는 모두 운석이다. */
export const materialOf = (value) => MATERIALS[Math.min(MATERIALS.length, Math.log2(value)) - 1]
export const OPEN_SHELF = 11 // 다이아몬드까지는 이름이 보이고, 그 위는 만들어야 나타난다.
