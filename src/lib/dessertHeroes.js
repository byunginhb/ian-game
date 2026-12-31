import ninja from '../assets/conquest/ninja-v2.webp'
import sonic from '../assets/conquest/sonic-v2.webp'
import mario from '../assets/conquest/mario-v2.webp'
import demon from '../assets/conquest/demon-v2.webp'
import monkey from '../assets/conquest/monkey-v2.webp'
import iron from '../assets/conquest/iron-v2.webp'
import { FACTIONS } from './conquest.js'

export const portraits = { ninja, sonic, mario, demon, monkey, iron }

/** 전장 캔버스에 쓸 여섯 영웅의 그림. 도착할 때마다 onLoad를 부른다. */
export function heroImages(onLoad) {
  return FACTIONS.map((team) => { const image = new Image(); image.onload = onLoad; image.src = portraits[team.id]; return image })
}
