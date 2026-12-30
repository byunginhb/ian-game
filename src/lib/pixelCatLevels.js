/** 픽셀 고양이의 서른 판. 지도: @ 고양이, # 벽, o 보석, * 별. best는 보석을 모두 모으는 가장 짧은 명령 수(시험이 확인한다). */
import { localize } from './locale.js'

export const WORLDS = [
  localize('풀밭 마을', 'Meadow Town'), localize('노란 사막', 'Yellow Desert'), localize('깊은 숲', 'Deep Forest'),
  localize('얼음 동굴', 'Ice Cave'), localize('돌의 성', 'Stone Castle'), localize('우주 정거장', 'Space Station'),
]
export const LEVELS_PER_WORLD = 5
/** 반복 명령(×2, ×3)은 마지막 월드에서 배운다. */
const REPEAT_FROM = 25

const MAPS = [
  // 풀밭 마을
  { name: localize('한 칸 이동', 'One step'), hint: localize('오른쪽 버튼을 한 번 눌러보세요!', 'Tap right once!'), best: 1, limit: 2, map: '.../@*./...' },
  { name: localize('두 칸 이동', 'Two steps'), hint: localize('오른쪽으로 두 번!', 'Go right twice!'), best: 2, limit: 3, map: '.../@.*/...' },
  { name: localize('위로 가자', 'Head up'), hint: localize('위쪽 버튼을 눌러보세요!', 'Tap up!'), best: 2, limit: 3, map: '.*./.../.@.' },
  { name: localize('꺾어 가기', 'Turn'), hint: localize('오른쪽으로 간 다음 위로!', 'Go right, then up!'), best: 4, limit: 4, map: '..*/.../@..' },
  { name: localize('ㄱ자 길', 'Corner path'), hint: localize('위로 간 다음 오른쪽으로!', 'Go up, then right!'), best: 6, limit: 7, map: '...*/..../..../@...' },
  // 사막
  { name: localize('처음 만난 벽', 'First wall'), hint: localize('벽을 피해서 가세요!', 'Avoid the wall!'), best: 5, limit: 6, map: '..../@.#*/..../....' },
  { name: localize('벽 돌아가기', 'Detour'), hint: localize('벽 아래로 돌아가세요!', 'Go under the wall!'), best: 6, limit: 8, map: '@.../.##./..../...*' },
  { name: localize('좁은 통로', 'Narrow path'), hint: localize('벽 사이로 지나가세요!', 'Go between the walls!'), best: 7, limit: 8, map: '@.../##.#/..../*...' },
  { name: localize('지그재그', 'Zigzag'), hint: localize('벽 사이를 지그재그로!', 'Weave through the walls!'), best: 6, limit: 8, map: '@.../###./..../.##*' },
  { name: localize('ㄴ자 미로', 'L-shaped maze'), hint: localize('벽을 따라 길을 찾으세요!', 'Follow the wall!'), best: 6, limit: 8, map: '@#../.#.#/...#/...*' },
  // 깊은 숲
  { name: localize('첫 보석', 'First gem'), hint: localize('보석을 모으고 별로 가세요!', 'Get the gem, then reach the star!'), best: 3, limit: 5, map: '..../@.o*/..../....' },
  { name: localize('보석 두 개', 'Two gems'), hint: localize('보석을 다 모아보세요!', 'Collect both gems!'), best: 8, limit: 10, map: '...*/..../.o../@..o' },
  { name: localize('보석과 벽', 'Gems and walls'), hint: localize('벽을 피하면서 보석을 모으세요!', 'Avoid walls and collect gems!'), best: 6, limit: 10, map: '...../..#../@.#.*/.o.../.....' },
  { name: localize('보석 사냥꾼', 'Gem hunter'), hint: localize('보석을 모으고 별까지!', 'Grab the gems, then the star!'), best: 8, limit: 10, map: '....*/.#.#./..o../.#.#./@....' },
  { name: localize('보석 삼총사', 'Three gems'), hint: localize('보석 세 개를 다 모으세요!', 'Collect all three gems!'), best: 8, limit: 12, map: '..*../.o.o./...../..o../..@..' },
  // 얼음 동굴
  { name: localize('방향 전환', 'Change direction'), hint: localize('여러 방향을 써보세요!', 'Try different directions!'), best: 5, limit: 6, map: '...../..*../...../...../@....' },
  { name: localize('벽 미로', 'Wall maze'), hint: localize('벽을 피해서 별까지!', 'Avoid walls and reach the star!'), best: 8, limit: 10, map: '@.#../#.#../....#/.##../....*' },
  { name: localize('S자 길', 'S path'), hint: localize('구불구불 길을 따라가세요!', 'Follow the winding path!'), best: 16, limit: 18, map: '@..../####./...../.####/....*' },
  { name: localize('미로 탈출', 'Escape'), hint: localize('출구를 찾으세요!', 'Find the exit!'), best: 8, limit: 10, map: '@#.../...#./##.#./...../.##.*' },
  { name: localize('보석 미로', 'Gem maze'), hint: localize('보석도 모으면서 가세요!', 'Get gems along the way!'), best: 10, limit: 12, map: '@.#../..#o./o..../.##.#/....*' },
  // 성
  { name: localize('ㄹ자 길', 'Winding path'), hint: localize('구불구불 길을 따라가세요!', 'Follow the winding path!'), best: 20, limit: 22, map: '@...../#####./....../.#####/....../#####*' },
  { name: localize('보석 대탐험', 'Gem quest'), hint: localize('보석도 모으면서 가세요!', 'Get gems along the way!'), best: 12, limit: 14, map: '@.#.../..#.#./.o..#./##.#../...#o./.#...*' },
  { name: localize('이중 미로', 'Double maze'), hint: localize('길이 두 갈래! 잘 골라가세요!', 'Two paths! Choose wisely!'), best: 10, limit: 14, map: '@..#../##.#.#/....../.#.##./.#..../...#.*' },
  { name: localize('보석 회전', 'Gem spiral'), hint: localize('가운데 보석을 모아가세요!', 'Get the center gem!'), best: 12, limit: 16, map: '.....*/.###../.#o..#/...o#./#.#.../@...#.' },
  { name: localize('보석 고수', 'Gem expert'), hint: localize('보석을 전부 모아보세요!', 'Collect every gem!'), best: 20, limit: 22, map: '@..#o./.#..../.#o##./....../##.#.#/o....*' },
  // 우주 정거장
  { name: localize('대미로', 'Grand maze'), hint: localize('십자키 가운데를 누르면 ×2, ×3! 한 명령으로 여러 칸을 가요.', 'Press the middle of the pad for x2 and x3. One command, many steps!'), best: 6, limit: 8, map: '@.#..../#.#.##./.....#./.###.../...#.#./##...#./...#..*' },
  { name: localize('보석 대미로', 'Grand gem maze'), hint: localize('보석도 챙기면서 탈출!', 'Escape with the gems!'), best: 6, limit: 8, map: '@.#..../#.#.##./.....#./.###.../...#.#o/##...#./...#..*' },
  { name: localize('미로의 왕', 'Maze master'), hint: localize('같은 방향은 ×2, ×3으로 묶어 보세요!', 'Bundle repeats with x2 and x3!'), best: 7, limit: 9, map: '......*/.####.#/......./#.####./......./.####.#/@......' },
  { name: localize('보석 왕', 'Gem king'), hint: localize('보석을 다 모으고 별로!', 'Get every gem, then the star!'), best: 16, limit: 18, map: '...#.../.o.#.o./......./##.@.##/......./.o.#.o./...#..*' },
  { name: localize('코딩 마스터', 'Coding master'), hint: localize('최종 레벨! 모든 보석과 별!', 'Final level! Get every gem and the star!'), best: 18, limit: 20, map: 'o.#..o*/..#.#../.#..#.#/.#.#.../...#.#./#.#..../@...#o.' },
]

export const LEVELS = MAPS.map(({ map, ...level }, index) => {
  const rows = map.split('/')
  const find = (mark) => rows.flatMap((row, y) => [...row].flatMap((cell, x) => (cell === mark ? [{ x, y }] : [])))
  return { ...level, index, world: Math.floor(index / LEVELS_PER_WORLD), repeat: index >= REPEAT_FROM, cols: rows[0].length, rows: rows.length, start: find('@')[0], star: find('*')[0], gems: find('o'), walls: find('#') }
})
