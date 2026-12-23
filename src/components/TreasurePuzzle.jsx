import { localize } from '../lib/locale.js'
import { useEffect, useRef, useState } from 'react'
import { circuitConnected, puzzleFor, rotateMask, routeValid } from '../lib/treasureKingdom'
import { gameClock } from '../lib/gameClock'

function CircuitTile({ mask }) {
  return <svg viewBox="0 0 70 70" aria-hidden="true"><rect x="3" y="3" width="64" height="64" rx="3" fill="#17272b" stroke="#526060" />{[[1, 35, 0], [2, 70, 35], [4, 35, 70], [8, 0, 35]].map(([bit, x, y]) => Boolean(mask & bit) && <path key={bit} d={`M35 35L${x} ${y}`} stroke="#d8b575" strokeWidth="7" fill="none" />)}<circle cx="35" cy="35" r="7" fill="#ead3a2" /><circle cx="35" cy="35" r="3" fill="#7b5e3b" /></svg>
}

export default function TreasurePuzzle({ item, onSolved }) {
  const [puzzle] = useState(() => puzzleFor(item))
  const [tiles, setTiles] = useState(() => puzzle.tiles?.map((tile) => rotateMask(tile.mask, tile.turns)) || [])
  const [selected, setSelected] = useState([])
  const [path, setPath] = useState([puzzle.start || 0])
  const [signal, setSignal] = useState([])
  const [playback, setPlayback] = useState(-1)
  const [feedback, setFeedback] = useState('')
  const [hint, setHint] = useState(false)
  const timers = useRef([])
  useEffect(() => () => timers.current.forEach(gameClock.clearTimeout), [])
  const playSignal = () => {
    timers.current.forEach(gameClock.clearTimeout); timers.current = []
    setSignal([]); setFeedback(''); setPlayback((puzzle.playback || puzzle.sequence)[0])
    ;(puzzle.playback || puzzle.sequence).forEach((symbol, index) => {
      timers.current.push(gameClock.setTimeout(() => setPlayback(symbol), index * 800))
      timers.current.push(gameClock.setTimeout(() => setPlayback(-2), index * 800 + 550))
    })
    timers.current.push(gameClock.setTimeout(() => setPlayback(-1), (puzzle.playback || puzzle.sequence).length * 800))
  }
  const enterSignal = (symbol) => {
    if (playback !== -1) return
    const next = [...signal, symbol]
    if (puzzle.sequence[next.length - 1] !== symbol) { setSignal([]); setFeedback(localize('신호가 일치하지 않는다. 관측 기록을 다시 재생할 수 있다.', 'Signal mismatch. Replay it and try again.')); return }
    setSignal(next)
    if (next.length === puzzle.sequence.length) onSolved()
  }
  const check = () => {
    const success = puzzle.mode === 'circuit' ? circuitConnected(tiles, puzzle) : puzzle.mode === 'balance' ? selected.length === puzzle.requiredCount && selected.reduce((sum, index) => sum + puzzle.weights[index], 0) === puzzle.target : routeValid(puzzle, path)
    if (success) onSolved()
    else setFeedback(puzzle.mode === 'circuit' ? localize('전력이 수신부에 도달하지 못했다. 회로의 방향을 확인하라.', 'No power at the receiver. Check the wires.') : puzzle.mode === 'balance' ? localize('목표 출력과 일치하지 않는다. 부품 조합을 바꿔야 한다.', 'Try a different combination to match the target.') : localize('두 중계기를 모두 연결한 뒤 출구에 도달해야 한다.', 'Connect both relays before reaching the exit.'))
  }
  return <div className={`tk-puzzle tk-puzzle-${puzzle.mode}`}>
    <p className="tk-puzzle-objective">{puzzle.question}</p>
    {puzzle.mode === 'circuit' && <><div className="tk-circuit-labels"><span>{localize('전원: 왼쪽 위', 'Power · top left')}</span><span>{localize('수신부: 오른쪽 아래', 'Receiver · bottom right')}</span></div><div className="tk-circuit-grid" style={{ gridTemplateColumns: `repeat(${puzzle.size}, 1fr)` }}>{tiles.map((mask, index) => <button key={index} className={index === puzzle.source ? 'is-source' : index === puzzle.exit ? 'is-exit' : puzzle.relays.includes(index) ? 'is-relay' : ''} aria-label={localize(`회로 ${index + 1} 회전`, `Rotate tile ${index + 1} `)} onClick={() => { setTiles((current) => current.map((value, cell) => cell === index ? rotateMask(value) : value)); setFeedback('') }}><CircuitTile mask={mask} />{[puzzle.source, puzzle.exit, ...puzzle.relays].includes(index) && <span className="tk-circuit-port">{index === puzzle.source ? localize('전원', 'In') : index === puzzle.exit ? localize('수신부', 'Out') : localize('중계', 'Relay')}</span>}</button>)}</div><p className="tk-puzzle-subtext">{localize('회로 조각을 눌러 90° 회전', 'Tap a tile to turn it 90°')}</p></>}
    {puzzle.mode === 'sequence' && <><button data-dialog-primary className="tk-signal-play" disabled={playback !== -1} onClick={playSignal}>{playback !== -1 ? localize('신호 수신 중…', 'Receiving…') : localize('관측 신호 재생', 'Play signal')}</button><div className="tk-signal-buttons">{puzzle.symbols.map((symbol, index) => <button key={symbol} className={playback === index ? 'is-lit' : ''} disabled={playback !== -1} onClick={() => enterSignal(index)} aria-label={localize(`문양 ${index + 1}`, `Symbol ${index + 1}`)}>{symbol}</button>)}</div><div className="tk-signal-progress" aria-label={localize(`신호 ${signal.length}/${puzzle.sequence.length} 입력`, `Signal ${signal.length}/${puzzle.sequence.length} `)}>{puzzle.sequence.map((_, index) => <i key={index} className={signal.length > index ? 'is-lit' : ''} />)}</div></>}
    {puzzle.mode === 'balance' && <><div className="tk-power-display"><span>{localize('목표 출력', 'Target')}<strong>{puzzle.target}</strong></span><span>{localize('선택 ', 'Selected ')}{selected.length}/{puzzle.requiredCount}<strong>{selected.reduce((sum, index) => sum + puzzle.weights[index], 0)}</strong></span></div><div className="tk-weight-buttons">{puzzle.weights.map((weight, index) => <button key={index} aria-pressed={selected.includes(index)} onClick={() => { setSelected((current) => current.includes(index) ? current.filter((value) => value !== index) : [...current, index]); setFeedback('') }}><span>{localize('동력 부품', 'Power')}</span><strong>{weight}</strong></button>)}</div></>}
    {puzzle.mode === 'route' && <><div className="tk-route-grid" style={{ gridTemplateColumns: `repeat(${puzzle.size}, 1fr)` }}>{Array.from({ length: puzzle.size * puzzle.size }, (_, cell) => <button key={cell} disabled={puzzle.blocked.includes(cell)} aria-label={localize(`경로 ${cell + 1}${puzzle.relays.includes(cell) ? ' 중계기' : ''}`, `Cell ${cell + 1}${puzzle.relays.includes(cell) ? ' Relay' : ''}`)} aria-pressed={path.includes(cell)} onClick={() => {
      if (cell === path.at(-1)) { if (path.length > 1) setPath(path.slice(0, -1)); return }
      if (path.includes(cell)) { setPath(path.slice(0, path.indexOf(cell) + 1)); return }
      const previous = path.at(-1)
      if (Math.abs(cell % puzzle.size - previous % puzzle.size) + Math.abs(Math.floor(cell / puzzle.size) - Math.floor(previous / puzzle.size)) === 1) { setPath([...path, cell]); setFeedback('') }
      else setFeedback(localize('연결된 칸을 선택해야 한다.', 'Pick a neighboring square.'))
    }}>{cell === puzzle.start ? localize('시작', 'Start') : cell === puzzle.exit ? localize('출구', 'Exit') : puzzle.blocked.includes(cell) ? '×' : puzzle.relays.includes(cell) ? localize(`중계 ${puzzle.relays.indexOf(cell) + 1}`, `Relay ${puzzle.relays.indexOf(cell) + 1}`) : path.includes(cell) ? path.indexOf(cell) : '·'}</button>)}</div><button className="tk-text-button" onClick={() => { setPath([puzzle.start]); setFeedback('') }}>{localize('경로 초기화', 'Reset path')}</button></>}
    <p className="tk-puzzle-feedback" role="status">{feedback || (hint ? puzzle.hint : localize('장치에 남은 단서를 읽고 연결 방법을 찾아라.', 'Check the clues to solve the puzzle.'))}</p>
    <div className="tk-puzzle-footer"><button className="tk-text-button" onClick={() => setHint(!hint)}>{hint ? localize('단서 접기', 'Hide hint') : localize('단서 확인', 'Hint')}</button>{puzzle.mode !== 'sequence' && <button className="tk-primary" onClick={check}>{localize('장치 가동', 'Activate')}</button>}</div>
  </div>
}
