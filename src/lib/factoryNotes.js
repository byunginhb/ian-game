/** 기계를 지날 때 뜨는 설명. 배우는 게임이므로 등호는 정말 같을 때만 쓴다. */
import { localize } from './locale.js'
import { applyOp, foresee, MAX_COUNT, opLabel } from './numberSquad.js'

/** 한 단계씩 실제로 계산해, 딱 맞으면 등식으로, 아니면 무슨 일이 일어났는지 말로 알려 준다. */
export function equation(op, before) {
  const text = `${before} ${opLabel(op)}`
  let value = before
  for (let step = op; step; step = step.then) {
    if (step.kind === 'div') {
      const left = value % step.value, share = Math.floor(value / step.value)
      if (!share) return localize(`${text} → 반장뿐이라 나누지 못해요`, `${text} → only the leader, nothing to split`)
      if (left) return localize(`${text} → ${share}대씩, 남은 ${left}대는 내려요`, `${text} → ${share} each, ${left} left over gets off`)
      value = share
    } else value = step.kind === 'add' ? value + step.value : step.kind === 'sub' ? value - step.value : value * step.value
    if (value < 1) return localize(`${text} → 반장만 남아요`, `${text} → only the leader stays`)
    if (value > MAX_COUNT) return localize(`${text} → 공장이 꽉 차서 ${applyOp(op, before)}대`, `${text} → the factory is full at ${applyOp(op, before)}`)
  }
  return `${text} = ${value}`
}

export function noteFor(event, row, next) {
  const change = Math.abs(event.after - event.before)
  if (event.type === 'gate') {
    if (event.good || next?.type !== 'pack') return { text: equation(row.options[event.choice], event.before), tone: event.good ? 'good' : 'bad' }
    // 포장기 앞에서 아쉬운 선택: 딱 맞는 문이 있었을 때만 그렇다고 말하고, 아니면 두 결과를 견줘 준다.
    const { size } = next, results = row.options.map((op) => foresee(op, event.before, next)), best = row.options[results.indexOf(Math.max(...results))]
    const exact = applyOp(best, event.before)
    if (exact % size === 0) return { text: localize(`다음은 ${size}대씩 포장! ${exact}대면 딱 떨어져요`, `Packs of ${size} next! ${exact} would fit exactly`), tone: 'bad' }
    return { text: localize(`다음은 ${size}대씩 포장! 묶고 나면 저쪽이 ${Math.max(...results)}대로 더 많아요`, `Packs of ${size} next! The other gate leaves ${Math.max(...results)}`), tone: 'bad' }
  }
  if (event.type === 'quiz') return event.good ? { text: localize(`합격! 로봇 +${change}`, `Passed! +${change} robots`), tone: 'good' } : { text: `${event.prompt} = ${event.answer}`, tone: 'bad' }
  if (event.type === 'pack') {
    if (event.perfect) return { text: localize(`${event.boxes}상자 딱 맞음! +${change}`, `${event.boxes} full boxes! +${change}`), tone: 'good' }
    return event.boxes ? { text: localize(`${event.boxes}상자, ${event.left}대가 남아 내려요`, `${event.boxes} boxes, ${event.left} left over`), tone: 'bad' } : { text: localize('한 상자가 안 돼서 그냥 통과', 'Not enough for a box'), tone: 'plain' }
  }
  if (event.type === 'enemy') return { text: localize(`고철 떼 −${change}`, `Scrap swarm −${change}`), tone: 'bad' }
  if (event.type === 'hazard' && event.hit) return { text: localize(`쾅! −${change}`, `Bang! −${change}`), tone: 'bad' }
  return null
}
