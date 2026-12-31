/** 저장값을 읽는다. 깨진 값은 처음 상태로 돌린다. */
import { RIVALS } from './tinRival.js'

const whole = (value) => (Number.isInteger(value) && value > 0 ? value : 0)

export const parseTin = (raw) => ({
  rival: RIVALS.includes(raw?.rival) ? raw.rival : RIVALS[0],
  wins: Object.fromEntries(RIVALS.map((id) => [id, whole(raw?.wins?.[id])])),
  quick: Object.fromEntries(RIVALS.map((id) => [id, whole(raw?.quick?.[id])])), // 가장 적은 발사 수
})

export function recordWin(save, rival, shots) {
  const old = save.quick[rival]
  return { wins: { ...save.wins, [rival]: save.wins[rival] + 1 }, quick: { ...save.quick, [rival]: old ? Math.min(old, shots) : shots } }
}
