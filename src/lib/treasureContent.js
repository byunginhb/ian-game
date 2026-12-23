import { localize } from './locale.js'
import { nonogramFor, sudokuFor } from './treasureMissionPuzzles.js'
export const WORLDS = [
  { id: 0, name: localize('잊힌 수로의 정글', 'Lost Canal Jungle'), short: localize('공룡 정글', 'Dino Jungle'), chapter: localize('잊힌 수로', 'Lost Canals'), subtitle: localize('멈춰 버린 물길 아래, 첫 번째 기록이 남아 있다.', 'The first record lies beneath the dry canals.'), color: '#96b393', light: '#152e29', ground: '#344b38', edge: '#132a25', sky: '#101f21', friend: localize('유적 조사관 레온', 'Leon the Scout'), item: localize('수로 설계도', 'Canal plans'), bosses: [localize('수로의 파수꾼', 'Canal Watcher'), localize('화염의 수문장', 'Flame Keeper'), localize('백악의 수호자', 'Chalk Guardian')], theme: 'jungle', relic: localize('수로의 기록핵', 'Canal Core'), hazard: localize('수로 분출', 'Geyser'), objective: localize('유적의 전력 회로를 연결하고 수로의 기록을 회수하라.', 'Reconnect the circuit and recover the canal records.'), report: localize('수로는 무너진 것이 아니었다. 중앙에서 누군가 물길을 끊었다.', 'Someone shut off the water at the heart of the city.'), records: [localize('침수된 석판에는 같은 날짜가 반복된다. 왕국이 멈춘 날이다.', 'Every flooded tablet bears the same date. The day the kingdom stopped.'), localize('수로의 설계도에는 물이 아니라 빛을 운반하는 통로가 그려져 있다.', 'The plans show channels built to carry light instead of water.'), localize('첫 수호자의 명령 기록: “중앙의 심장을 분리하라. 시민을 먼저 보호하라.”', 'The first guardian’s orders read “Disconnect the Heart. Protect the people first.”')] },
  { id: 1, name: localize('해적의 조류 군도', 'Pirate Isles'), short: localize('바다와 섬', 'Pirate Isles'), chapter: localize('침몰한 나침반', 'Sunken Compass'), subtitle: localize('지워진 항로를 따라, 바다가 감춘 신호를 추적한다.', 'Follow a lost sea route to a hidden signal.'), color: '#8dbac2', light: '#142e39', ground: '#927f5c', edge: '#3d5152', sky: '#152b38', friend: localize('항해사 세라', 'Sara the Navigator'), item: localize('항로 기록판', 'Sea chart'), bosses: [localize('철갑 선장', 'Iron Captain'), localize('폭풍의 항해자', 'Storm Rider'), localize('심해의 감시자', 'Deep Watcher')], theme: 'ocean', relic: localize('조류의 기록핵', 'Tide Core'), hazard: localize('밀려오는 조류', 'Riptide'), objective: localize('조류를 피해 항로 장치를 복구하고 침몰선의 신호를 찾아라.', 'Dodge the tides, repair the compass and find the shipwreck.'), report: localize('나침반은 북쪽이 아니라 하늘의 균열을 가리켰다.', 'The compass pointed to a crack in the sky.'), records: [localize('모든 배가 같은 날 방향을 잃었다. 나침반의 바늘은 하늘을 향했다.', 'Every ship lost its way on the same day. All the needles pointed up.'), localize('마지막 항해 일지: 심장의 파편은 우연히 흩어진 것이 아니다.', 'The final log says someone scattered the Heart on purpose.'), localize('수호자는 침몰선을 공격하지 않았다. 기록핵을 싣고 안전한 곳으로 옮기고 있었다.', 'The guardian was carrying the ship and its cores to safety.')] },
  { id: 2, name: localize('고요한 궤도 관측소', 'Silent Observatory'), short: localize('우주 행성', 'Outer Space'), chapter: localize('궤도 밖의 신호', 'Beyond Orbit'), subtitle: localize('응답 없는 관측소, 끊긴 신호의 발신지는 왕국이다.', 'A lost signal came from the kingdom.'), color: '#afa9d7', light: '#20223d', ground: '#4c4663', edge: '#24253f', sky: '#10182b', friend: localize('관측기 AL-7', 'Probe AL-7'), item: localize('별자리 데이터', 'Star chart'), bosses: [localize('궤도 집행기', 'Orbit Sentinel'), localize('전류의 감시자', 'Spark Watcher'), localize('자오선 수호자', 'Meridian Guard')], theme: 'space', relic: localize('궤도의 기록핵', 'Orbit Core'), hazard: localize('중력 파동', 'Gravity wave'), objective: localize('낮은 중력을 이용해 관측소에 도달하고 신호의 좌표를 해독하라.', 'Use low gravity to reach the observatory and decode the signal.'), report: localize('심장을 한곳에 다시 모으면, 같은 붕괴가 반복된다.', 'Bring the pieces back together and the Heart will fail again.'), records: [localize('왕국의 심장은 무한한 동력이 아니었다. 과부하가 임계점에 도달해 있었다.', 'The Heart of the kingdom was about to overload.'), localize('누군가 심장을 네 세계로 분산시켜 폭주를 멈췄다. 왕국의 멈춤은 구조 작전이었다.', 'Someone split the Heart across four worlds to save us.'), localize('복구 조건을 찾았다. 한 개의 심장이 아니라 서로 연결된 네 개의 동력원이 필요하다.', 'We need four power sources working together.')] },
  { id: 3, name: localize('거인의 유리 정원', 'Giant’s Glass Garden'), short: localize('거대한 정원', 'Giant Garden'), chapter: localize('다시, 왕국으로', 'Homeward'), subtitle: localize('풀잎 아래 숨겨진 마지막 선택. 되살릴 것은 무엇인가.', 'One final choice hides beneath the leaves.'), color: '#c2b88c', light: '#27302b', ground: '#49533b', edge: '#293628', sky: '#162522', friend: localize('기록 관리인 이리스', 'Iris the Archivist'), item: localize('생장 연구 노트', 'Garden notes'), bosses: [localize('가시의 기사', 'Thorn Knight'), localize('생명의 문지기', 'Life Keeper'), localize('정원의 마지막 수호자', 'Garden Guardian')], theme: 'garden', relic: localize('생명의 기록핵', 'Life Core'), hazard: localize('가시 덩굴', 'Thorn vines'), objective: localize('정원의 생장 장치를 재가동하고 마지막 수호자의 봉인을 해제하라.', 'Restart the garden and break the final seal.'), report: localize('이제 왕국을 되살릴 수 있다. 네 세계가 서로를 지탱하는 방식으로.', 'Four worlds can keep each other alive. We can rebuild!'), records: [localize('정원의 나무들은 네 세계에서 모인 빛으로 자라고 있었다. 해결책은 이미 여기에 있었다.', 'The trees already draw light from all four worlds. The answer was here all along.'), localize('마지막 수호자는 적이 아니다. 다시는 심장이 폭주하지 않도록 봉인을 지키고 있었다.', 'The last guardian kept the seal safe to prevent another overload.'), localize('네 개의 기록이 연결됐다. 왕국은 돌아올 것이다. 이번에는 혼자 버티지 않아도 된다.', 'The four records are linked. This time the kingdom has help.')] },
]

export const PROLOGUE = [localize('왕국의 심장이 멈춘 날, 하늘에 네 개의 균열이 생겼다.', 'Four cracks split the sky the day the Heart stopped.'), localize('폐허에서 발견한 마지막 기록은 단 한 문장. “파괴가 아니었다. 누군가는 우리를 지키려 했다.”', 'One message survived in the ruins. “Someone was trying to protect us.”'), localize('네 세계에 흩어진 보물 100개를 회수하라. 왕국이 무너진 진짜 이유가 그 안에 있다.', 'Recover 100 treasures across four worlds to uncover the truth.')]
export const MAP = { width: 1900, height: 1320, spawn: { x: 240, y: 1110 } }
const TYPES = ['explore', 'explore', 'hidden', 'puzzle', 'friend', 'jump', 'hidden', 'explore', 'friend', 'jump', 'explore', 'puzzle', 'boss', 'hidden', 'jump', 'friend', 'jump', 'puzzle', 'explore', 'hidden', 'puzzle', 'boss', 'bossReward', 'bossReward', 'boss']
const NAMES = [localize('붕괴 직전의 지도', 'Last Map'), localize('사라진 탐사대', 'Lost Crew'), localize('봉인된 정찰 기록', 'Sealed Log'), localize('끊어진 회로', 'Broken Circuit'), localize('흩어진 설계도', 'Scattered Plans'), localize('무너진 교각', 'Fallen Bridge'), localize('뒤집힌 석판', 'Flipped Tablet'), localize('경계의 표식', 'Border Mark'), localize('연결 장치의 행방', 'Missing Link'), localize('절벽 위 관측점', 'Cliff Lookout'), localize('퇴색한 왕국의 문장', 'Faded Crest'), localize('침묵의 수문', 'Silent Gate'), localize('첫 번째 봉인', 'First Seal'), localize('그늘에 숨긴 신호', 'Hidden Signal'), localize('부서진 계단', 'Broken Steps'), localize('탐사대의 흔적', 'Crew Tracks'), localize('상층 유적의 기록', 'Upper Ruins'), localize('균형의 방', 'Balance Room'), localize('외곽의 경보', 'Outer Alarm'), localize('세 번째 감지 신호', 'Third Signal'), localize('돌아오지 않은 전령', 'Lost Courier'), localize('최종 설계의 조각', 'Final Plans'), localize('바람을 건너서', 'Across the Wind'), localize('마지막 항로', 'Last Voyage'), localize('중앙 봉인의 해제', 'Central Seal')]
const CONTACTS = [localize('유적 조사관 레온', 'Leon the Scout'), localize('항해사 세라', 'Sara the Navigator'), localize('관측기 AL-7', 'Probe AL-7'), localize('기록 관리인 이리스', 'Iris the Archivist')]
const BRIEFINGS = [localize('원본 설계도가 세 조각으로 흩어졌다. 주변의 기록을 회수해 줘. 설계도를 연결해야 장치의 목적을 알 수 있다.', 'Find the three missing pieces of the plans so we can identify the machine.'), localize('지도와 실제 항로가 일치하지 않아. 인근 중계기에 남은 좌표 세 개를 찾아오면 정확한 위치를 복원할 수 있어.', 'The sea routes have changed. Find three coordinates at nearby relays.'), localize('탐사 데이터 손상 감지. 누락된 복원 모듈 세 개가 인근에 있다. 접근하면 위치 신호를 전송하겠다.', 'Data lost. Three repair modules are nearby. I will send a signal.'), localize('서로 다른 필체가 같은 기록에 남아 있다. 흩어진 세 장을 연결하면 마지막 명령을 내린 사람이 누구인지 알 수 있을 거야.', 'Three pages hold the clue to who gave the final order.')]
export const TYPE_LABELS = { explore: localize('탐사', 'Explore'), hidden: localize('감지 신호', 'Scan'), jump: localize('상층 유적', 'Jump'), puzzle: localize('장치 복구', 'Repair'), friend: localize('현장 임무', 'Missions'), boss: localize('봉인 수호자', 'Guardian'), bossReward: localize('최종 보스 보상', 'Final reward'), missionSite: localize('현장 조사', 'Inspect') }
export const clampPosition = ({ x, y }) => ({ x: Math.max(160, Math.min(MAP.width - 160, x)), y: Math.max(175, Math.min(MAP.height - 160, y)) })

export function treasuresFor(worldId) {
  const items = TYPES.map((type, i) => {
    const column = i % 5, row = Math.floor(i / 5)
    const x = [330, 620, 940, 1260, 1560][column] + (row % 2 ? 45 : 0) + (worldId && i > 1 ? Math.sin(i * 3 + worldId) * 52 : 0)
    const y = [1100, 880, 650, 420, 210][row] + (column % 2 ? -25 : 0) + (worldId && row > 0 ? Math.cos(i + worldId) * 25 : 0)
    const position = clampPosition({ x, y })
    const contactIndex = [4, 8, 15].indexOf(i)
    const targets = type === 'friend' ? [[-145, -90], [90, -115], [-100, 65]].map(([dx, dy], index) => ({ ...clampPosition({ x: x + dx, y: y + dy }), id: `${worldId}-${i}:${index}` })) : []
    return { id: `${worldId}-${i}`, index: i, worldId, type, name: NAMES[i], ...position, targets, target: targets[0], contactIndex, contact: CONTACTS[contactIndex], briefing: BRIEFINGS[contactIndex], clue: type === 'hidden' ? [localize('석판 뒤에서 미세한 공명이 감지된다.', 'A faint hum comes from behind a tablet.'), localize('반쯤 묻힌 구조물에서 신호가 나온다.', 'Scan near the half-buried structure.'), localize('수로의 끝, 그림자가 겹치는 곳을 조사하라.', 'Look where the shadows meet at the end of the canal.'), localize('가장자리의 오래된 흔적을 탐지하라.', 'Scan the old tracks near the edge.')][Math.floor(i / 6)] : undefined }
  })
  for (const item of items) {
    if (item.type === 'boss') Object.assign(item, { bossRank: [12, 21, 24].indexOf(item.index), required: { 12: 10, 21: 20, 24: 22 }[item.index], name: WORLDS[worldId].bosses[[12, 21, 24].indexOf(item.index)] })
    if (item.type === 'bossReward') Object.assign(item, { x: items[24].x, y: items[24].y, name: `${WORLDS[worldId].relic} · ${item.index === 22 ? localize('용기', 'Courage') : localize('지혜', 'Wisdom')}` })
    if (item.type === 'friend') {
      const mode = ['survey', 'relay', 'rescue'][item.contactIndex]
      const sites = [[2, 10, 17], [7, 13, 18], [11, 6, 3]][item.contactIndex]
      const rotated = sites.map((index) => (index + worldId * 5) % 20)
      item.targets = rotated.map((index, step) => ({ x: items[index].x + (step % 2 ? 32 : -30), y: items[index].y + 20, id: `${item.id}:${step}`, name: `${[localize('관측소', 'Station'), localize('중계기', 'Relay'), localize('구조 지점', 'Rescue site')][item.contactIndex]} ${step + 1}`, code: 3 + (worldId * 11 + item.index * 7 + step * 13) % 29 }))
      item.target = item.targets[0]; item.missionMode = mode
      item.briefing = mode === 'survey' ? localize(`${WORLDS[worldId].item}의 단서를 찾으러 세 관측소를 차례대로 찾아주세요. 불빛을 세고 그림 암호를 푼 뒤, 기록값을 가지고 돌아와 주세요.`, `${WORLDS[worldId].item} · Visit the three stations in order. Count the lights, solve the picture puzzle and bring back the numbers.`) : mode === 'relay' ? localize('끊긴 중계망 세 곳을 차례대로 동기화해야 한다. 빛을 푸른 구간에 맞추고, 두 번째 현장의 작은 퍼즐을 풀어주세요. 마지막에는 찾은 수를 함께 확인해요.', 'Sync three relays in order. Stop the light in the blue zone and solve a puzzle at the second site. Bring back the numbers.') : localize('실종 대원이 남긴 세 신호를 추적하라. 쉬운 계산과 3×3 숫자 퍼즐을 풀어 대원을 찾아주세요. 구출한 대원과 함께 이곳으로 돌아오면 돼요.', 'Follow three signals. Solve the math clues and a 3×3 puzzle, then escort the lost explorer back here.')
    }
  }
  return items
}

export function sceneryFor(worldId) {
  const items = treasuresFor(worldId), trails = trailsFor(worldId)
  let seed = 13 + worldId * 41
  const random = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }
  const objects = []
  const groves = [[190, 350], [450, 720], [800, 1010], [1090, 950], [1400, 910], [1650, 730], [1450, 330], [1100, 300], [800, 460], [440, 260], [190, 850], [1700, 1050]]
  for (let i = 0; i < 48; i++) {
    const grove = groves[Math.floor(i / 4)]
    const x = grove[0] + (random() - .5) * 135, y = grove[1] + (random() - .5) * 100, scale = .72 + random() * .45
    if (items.some((item) => Math.hypot(item.x - x, item.y - y) < (item.type === 'boss' ? item.bossRank === 2 ? 220 : 185 : 104) || item.targets.some((point) => Math.hypot(point.x - x, point.y - y) < 70))) continue
    if (Math.hypot(x - MAP.spawn.x, y - MAP.spawn.y) < 120) continue
    if (!trails.some((trail) => distanceToTrail({ x, y }, trail) < trail.width - 18)) continue
    objects.push({ x, y, scale, variant: i % 4 === 0 ? 2 : i % 2, radius: (i % 4 === 0 ? 32 : 38) * scale })
  }
  return objects
}

// Shared visual layout for the painted trails, shoreline and map; all terrain is passable.
export function trailsFor(worldId) {
  const items = treasuresFor(worldId), trails = [{ a: MAP.spawn, b: items[0], width: 78 }]
  const lanes = [[0, 5, 10, 15, 20, 21, 24], [0, 6, 12, 18, 24], [0, 1, 2, 3, 4, 9, 14, 19, 24], [5, 6, 7, 8, 9], [10, 11, 12, 13, 14], [15, 16, 17, 18, 19]]
  lanes.forEach((lane, laneIndex) => lane.slice(1).forEach((index, step) => trails.push({ a: items[lane[step]], b: items[index], width: laneIndex < 3 ? 72 : 58 })))
  for (const item of items) {
    if (item.type === 'boss') trails.push({ a: item, b: item, width: item.bossRank === 2 ? 165 : 135 })
    for (const target of item.targets) {
      const nearest = items.filter((entry) => entry.type !== 'bossReward').reduce((a, b) => Math.hypot(a.x - target.x, a.y - target.y) < Math.hypot(b.x - target.x, b.y - target.y) ? a : b)
      trails.push({ a: nearest, b: target, width: 58 })
    }
  }
  return trails
}
export function distanceToTrail(point, { a, b }) {
  const dx = b.x - a.x, dy = b.y - a.y
  const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(point.x - a.x - dx * t, point.y - a.y - dy * t)
}
export function heartsFor(worldId) {
  const items = treasuresFor(worldId)
  return [[0, 1], [6, 7], [12, 13], [15, 16], [20, 21]].map(([a, b], index) => ({ id: `heart-${index}`, x: (items[a].x + items[b].x) / 2, y: (items[a].y + items[b].y) / 2 }))
}

export function hazardsFor(worldId, time) {
  const phase = time % 8
  const active = phase > 5.4
  const warning = phase > 3.8 && !active
  const origins = [[790, 1075], [620, 625], [1410, 640]]
  return origins.map(([x, y], index) => ({ x: x + (worldId === 2 ? Math.sin(time * .65 + index) * 65 : 0), y, rx: worldId === 1 ? 125 : 76, ry: worldId === 1 ? 45 : 42, active, warning, kind: worldId === 0 ? localize('독성 늪', 'Toxic swamp') : WORLDS[worldId].hazard }))
}

export const RESTORATIONS = [
  { at: 0, name: localize('멈춘 왕국', 'Sleeping Kingdom'), text: localize('중앙 심장에 전력이 없다. 첫 기록핵을 확보해야 한다.', 'Find the first core to power the Heart.') },
  { at: 1, name: localize('중앙 관문 재가동', 'Gate Reopened'), text: localize('중앙 관문이 응답했다. 왕국 내부로 진입할 수 있다.', 'The main gate opens. We can enter the kingdom!') },
  { at: 10, name: localize('서쪽 교량 복구', 'West Bridge'), text: localize('끊긴 교량이 연결됐다. 왕국 밖으로 대피했던 주민들이 돌아온다.', 'The bridge is back and families are coming home.') },
  { at: 20, name: localize('거주 구역 전력 복원', 'Lights On'), text: localize('거주 구역의 전력이 돌아왔다. 첫 번째 밤을 밝힐 수 있다.', 'Lights shine in the houses again.') },
  { at: 30, name: localize('교역 지구 연결', 'Trade Routes'), text: localize('식량과 부품의 운송로를 확보했다. 왕국은 스스로 움직이기 시작했다.', 'Food and supplies can reach the market.') },
  { at: 40, name: localize('중앙 수로 복구', 'Canals Repaired'), text: localize('지하 수로가 순환한다. 꺼져 있던 광장의 장치가 깨어났다.', 'Water flows below the square. The machines stir.') },
  { at: 50, name: localize('생태 정원 회복', 'Garden in Bloom'), text: localize('정원의 뿌리가 네 세계의 빛을 받아들이기 시작했다.', 'Roots draw light from all four worlds.') },
  { at: 60, name: localize('관측탑 재연결', 'Watchtower'), text: localize('하늘의 신호가 잡혔다. 기록핵이 흩어진 이유가 밝혀지고 있다.', 'A signal from the sky reveals why the cores scattered.') },
  { at: 75, name: localize('내성 방호 복원', 'Walls Rebuilt'), text: localize('왕국의 성벽이 제 모습을 찾았다. 마지막 탐사의 준비가 끝났다.', 'The walls stand tall. The final expedition awaits.') },
  { at: 90, name: localize('네 세계의 연결', 'Worlds Linked'), text: localize('분산된 동력원이 연결됐다. 이번에는 한곳에 모든 부담이 쏠리지 않는다.', 'Four sources now share the work.') },
  { at: 100, name: localize('왕국의 새로운 아침', 'A New Dawn'), text: localize('백 개의 보물과 네 개의 기록. 왕국은 다시 움직인다. 그 시작을 만든 이름은 이안이다.', 'One hundred treasures. Four records. Ian brought the kingdom back to life.') },
]

function seeded(seed) { let value = seed + 19; return () => { value = value * 16807 % 2147483647; return value / 2147483647 } }
export function puzzleFor(item) {
  const mode = ['circuit', 'sequence', 'balance', 'route'][[3, 11, 17, 20].indexOf(item.index)], seed = item.worldId, random = seeded(seed * 97 + item.index)
  if (mode === 'circuit') {
    const size = seed ? 4 : 3
    const routes = [[0, 1, 4, 3, 6, 7, 8], [0, 4, 8, 9, 5, 6, 10, 14, 15], [0, 1, 5, 4, 8, 12, 13, 9, 10, 6, 7, 11, 15], [0, 4, 5, 1, 2, 6, 10, 9, 13, 14, 15]]
    const route = routes[seed], solution = Array.from({ length: size * size }, () => [3, 5, 6, 9, 10, 12][Math.floor(random() * 6)])
    route.forEach((cell, index) => {
      let mask = index === 0 ? 8 : 0
      for (const next of [route[index - 1], route[index + 1]]) if (next !== undefined) mask |= next === cell - size ? 1 : next === cell + 1 ? 2 : next === cell + size ? 4 : 8
      if (index === route.length - 1) mask |= 2
      solution[cell] = mask
    })
    return { mode, size, source: 0, exit: size * size - 1, relays: [route[Math.floor(route.length / 3)], route[Math.floor(route.length * 2 / 3)]], solution, question: localize('두 중계기를 모두 통과해 전원과 수신부를 연결하라.', 'Connect power to the receiver through both relays.'), hint: localize('금빛 중계기 두 곳이 같은 전력망에 포함되어야 한다. 빈 곳으로 이어진 선은 전력이 끊긴다.', 'Both gold relays must share one circuit. Wires need to meet.'), tiles: solution.map((mask) => ({ mask, turns: 1 + Math.floor(random() * 3) })) }
  }
  if (mode === 'sequence') {
    const playback = Array.from({ length: 6 + seed }, (_, i) => (Math.floor(random() * 4) + i + seed) % 4)
    return { mode, question: seed === 2 ? localize('수신한 신호를 거꾸로 재현하라.', 'Repeat the signal backwards.') : localize('기록된 신호의 순서를 재현하라.', 'Repeat the signal in order.'), hint: seed === 2 ? localize('마지막 문양부터 첫 문양까지 역순으로 입력한다.', 'Start with the last symbol and work backwards.') : localize('관측 신호를 재생한 뒤 같은 순서로 입력한다.', 'Play the signal and tap the symbols in the same order.'), playback, sequence: seed === 2 ? [...playback].reverse() : playback, symbols: ['◇', '△', '○', '▣'] }
  }
  if (mode === 'balance') {
    const weights = Array.from({ length: 8 }, (_, i) => 4 + i * 5 + Math.floor(random() * 4)), requiredCount = seed === 3 ? 4 : 3
    const groups = new Map()
    for (let mask = 1; mask < 256; mask++) {
      const indices = weights.map((_, i) => i).filter((i) => mask & (1 << i))
      if (indices.length !== requiredCount) continue
      const sum = indices.reduce((n, i) => n + weights[i], 0)
      groups.set(sum, [...(groups.get(sum) || []), indices])
    }
    const unique = [...groups].filter(([, values]) => values.length === 1), [target, values] = unique[(seed * 3 + 2) % unique.length]
    return { mode, weights, requiredCount, target, solutionIndices: values[0], question: localize(`부품을 정확히 ${requiredCount}개 사용해 목표 출력에 맞춰라.`, `Use exactly ${requiredCount} parts to match the target.`), hint: localize('부품 수와 출력의 합을 모두 맞춰야 한다. 큰 부품부터 넣는 방법만으로는 해결되지 않는다.', 'Match the total and the number of parts. Try smaller parts too.') }
  }
  const size = seed < 2 ? 4 : 5
  const routes = [[0, 4, 5, 9, 8, 12, 13, 14, 10, 11, 15], [0, 1, 2, 6, 5, 9, 13, 14, 15], [0, 5, 6, 1, 2, 3, 8, 13, 12, 17, 16, 21, 22, 23, 24], [0, 1, 6, 5, 10, 15, 16, 11, 12, 13, 18, 19, 24]]
  const solution = routes[seed], relays = [solution[3], solution[solution.length - 4]]
  return { mode, size, start: 0, exit: size * size - 1, relays, maxSteps: solution.length, solution, blocked: Array.from({ length: size * size }, (_, i) => i).filter((i) => !solution.includes(i) && i % 3 === seed % 3), question: localize(`중계기 1 → 2 순서로 연결하라. 이동 에너지는 ${solution.length - 1}칸이다.`, `Connect relay 1 then 2. You have ${solution.length - 1} moves.`), hint: localize('중계기의 순서와 에너지 제한이 모두 중요하다. 현재 칸을 누르면 한 칸 되돌린다.', 'Watch the order and the move limit. Tap your current square to undo.') }
}

export function missionChallenge(item, step, final = false) {
  const seed = item.worldId * 17 + item.index + step * 7, codes = item.targets.map((target) => target.code)
  const choose = (question, answer, notes, hint) => {
    const values = [answer, answer + 2, Math.max(0, answer - 2)], correct = seed % 3
    ;[values[0], values[correct]] = [values[correct], values[0]]
    return { mode: 'choice', question, notes, hint, choices: values.map(String), correct }
  }
  if (final) {
    const answer = [Math.min(...codes), Math.max(...codes), codes[0] + codes[1], Math.max(...codes) - Math.min(...codes)][item.worldId]
    return choose([localize('찾은 기록값 중 가장 작은 수는 무엇인가요?', 'Which number is smallest?'), localize('찾은 기록값 중 가장 큰 수는 무엇인가요?', 'Which number is largest?'), localize('첫째 수와 둘째 수를 더하면 얼마인가요?', 'What is the sum of the first two numbers?'), localize('찾은 기록값 중 가장 큰 수와 가장 작은 수의 차이는 얼마인가요?', 'What is the difference between the largest and smallest numbers?')][item.worldId], answer, localize(`찾은 기록값: ${codes.join(' · ')}`, `Numbers found · ${codes.join(' · ')}`), [localize('수를 하나씩 비교해 가장 작은 수를 골라요.', 'Compare the numbers and choose the smallest.'), localize('수를 하나씩 비교해 가장 큰 수를 골라요.', 'Compare the numbers and choose the largest.'), localize('첫째 값에 둘째 값만큼 더해요. 셋째 값은 쓰지 않아요.', 'Add only the first two numbers.'), localize('가장 큰 수에서 가장 작은 수를 빼요.', 'Subtract the smallest from the largest.')][item.worldId])
  }
  if (step === 1) {
    if (item.missionMode === 'survey') return nonogramFor(item.worldId)
    if (item.missionMode === 'relay' && item.worldId % 2 === 0) return nonogramFor(item.worldId === 0 ? 4 : 5)
    return sudokuFor(seed, item.worldId === 0)
  }
  if (item.missionMode === 'relay') return { mode: 'timing', question: localize('움직이는 빛이 푸른 구간에 들어오면 눌러주세요.', 'Tap when the light enters the blue zone.'), center: 32 + seed % 35, width: 36, speed: .18 + step * .015, hint: localize('빛은 계속 돌아와요. 푸른 구간의 가운데를 천천히 기다려보세요.', 'The light comes back. Wait for the middle of the blue zone.') }
  const a = 6 + seed % 10, b = 2 + seed % 5, groups = 2 + item.worldId % 3
  const rescue = item.missionMode === 'rescue'
  if (rescue && step === 0) return choose(localize(`대원 ${a + b}명 중 ${b}명이 먼저 돌아갔어요. 남은 대원은 몇 명인가요?`, `There were ${a + b} explorers. ${b} went home. How many are left?`), a, `${a + b} − ${b} = ?`, localize(`${a + b}에서 ${b}만큼 빼면 돼요.`, `${a + b} minus ${b} gives the answer.`))
  if (rescue) return choose(localize(`대원들이 한 줄에 ${groups}명씩 ${b}줄 서 있어요. 모두 몇 명인가요?`, `There are ${groups} explorers in each of ${b} rows. How many in all?`), groups * b, Array.from({ length: b }, () => '●'.repeat(groups)).join('  '), localize(`${groups}을 ${b}번 더해 보세요.`, `${groups} added ${b} times gives the answer.`))
  if (step === 0) return choose(localize(`석판에 불빛 ${a}개가 켜져 있어요. ${b}개가 더 켜지면 모두 몇 개인가요?`, `There are ${a} lights on. ${b} more turn on. How many are lit?`), a + b, `${a} + ${b} = ?`, localize(`${a}에서 시작해 ${b}만큼 더 세어 보세요.`, `${a} plus ${b} gives the answer.`))
  const increment = 2 + item.worldId, start = 1 + seed % 5, sequence = [start, start + increment, start + increment * 2]
  return choose(localize(`암호가 ${sequence.join(', ')}, ? 순서예요. 다음 수는 무엇인가요?`, `The code is ${sequence.join(', ')}, ? What comes next?`), start + increment * 3, `${sequence.join(' → ')} → ?`, localize(`앞의 수보다 ${increment}씩 커지고 있어요.`, `Each number grows by ${increment}.`))
}

export const rotateMask = (mask, turns = 1) => { let value = mask; for (let i = 0; i < turns; i++) value = ((value << 1) & 15) | (value >> 3); return value }
export function circuitConnected(tiles, puzzle = {}) {
  const size = puzzle.size || Math.sqrt(tiles.length), exit = puzzle.exit ?? tiles.length - 1, source = puzzle.source || 0
  if (!(tiles[source] & 8) || !(tiles[exit] & 2)) return false
  const seen = new Set([source]), queue = [source]
  const directions = [[1, -size, 4], [2, 1, 8], [4, size, 1], [8, -1, 2]]
  while (queue.length) {
    const index = queue.shift()
    for (const [bit, offset, opposite] of directions) {
      const next = index + offset
      if (!(tiles[index] & bit) || next < 0 || next >= tiles.length || (offset === 1 && index % size === size - 1) || (offset === -1 && index % size === 0) || !(tiles[next] & opposite) || seen.has(next)) continue
      seen.add(next); queue.push(next)
    }
  }
  return seen.has(exit) && (puzzle.relays || []).every((cell) => seen.has(cell))
}

export function routeValid(puzzle, path) {
  const size = puzzle.size || 4, relayOrder = puzzle.relays.map((cell) => path.indexOf(cell))
  return path[0] === puzzle.start && path.at(-1) === puzzle.exit && path.length <= (puzzle.maxSteps || size * size) && new Set(path).size === path.length && path.every((cell, i) => cell >= 0 && cell < size * size && !puzzle.blocked.includes(cell) && (i === 0 || Math.abs(cell % size - path[i - 1] % size) + Math.abs(Math.floor(cell / size) - Math.floor(path[i - 1] / size)) === 1)) && relayOrder.every((index, i) => index >= 0 && (i === 0 || index > relayOrder[i - 1]))
}
