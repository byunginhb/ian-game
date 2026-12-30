import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import SoundButton from '../components/SoundButton'
import { useArcade } from '../hooks/useArcade'
import { useTouchLock } from '../hooks/useTouchLock'
import { gameClock } from '../lib/gameClock'
import { keyOf } from '../lib/keys'
import { localize } from '../lib/locale.js'
import { microbePortrait } from '../lib/microbeArt'
import { createMicrobeAudio } from '../lib/microbeAudio'
import { createMicrobeStage } from '../lib/microbeStage'
import { FIELD, LENSES, MICROBES, PARTS, parseWash, SECONDS, STAGES } from '../lib/microbeWash'
import './HelpMe.css'

const KEYS = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] }
const MAT_NAMES = [localize('곰팡이 덩어리', 'Mold clump'), localize('생물막', 'Biofilm'), localize('바이러스 덩어리', 'Virus clump')]
const MAT_KINDS = ['hypha', 'biofilm', 'noro']
const TICKS = Array.from({ length: SECONDS }, (_, i) => i)

/** 접안렌즈 둘레의 눈금 서른 개가 곧 30초다. */
function Eyepiece({ left }) {
  return (
    <svg className="hm-ring" viewBox="-116 -116 232 232" aria-hidden="true">
      <circle r="115" fill="#fbfdfd" stroke="#b9cfd3" strokeWidth="1" />
      <circle r="107.5" fill="none" stroke="#e4eef0" strokeWidth="9" />
      {TICKS.map((i) => <line key={i} x1="0" x2="0" y1="-112" y2="-104" transform={`rotate(${(i + 0.5) * 12})`} className={i < left ? 'is-left' : ''} />)}
      <circle r="101" fill="#0b3a47" />
    </svg>
  )
}

const BARRELS = [{ angle: -46, band: '#f4c400', name: '×100', long: 34 }, { angle: 0, band: '#17a8e6', name: '×400', long: 44 }, { angle: 46, band: '#ffffff', name: '×1000', long: 50 }]
/** 대물렌즈 회전판. 색 띠는 실제 렌즈의 배율 표시 색을 따랐다. */
function Turret({ lens }) {
  if (lens === 2) return (
    <svg className="hm-turret" viewBox="0 0 200 96" aria-hidden="true">
      <path d="M62 0h76v20H62zM54 24h92v16H54z" fill="#f7fbfb" stroke="#9fb8bd" strokeWidth="1.5" /><path d="M66 44h68v14H66zM74 62h52v12H74z" fill="#cfdee1" stroke="#8fabb1" strokeWidth="1.5" />
      <path d="M86 78h28l-9 12H95z" fill="#0d5563" /><path className="hm-beam" d="M100 0v96" stroke="#ff2f7d" strokeWidth="3" /><path d="M54 30h92M66 50h68" stroke="#0d5563" strokeWidth="2" />
    </svg>
  )
  return (
    <svg className="hm-turret" viewBox="0 0 200 96" aria-hidden="true">
      <path d="M40 0h120l-10 16H50z" fill="#f7fbfb" stroke="#9fb8bd" strokeWidth="1.5" />
      <g className="hm-barrels" style={{ transform: `rotate(${-BARRELS[lens + 1].angle}deg)` }}>
        {BARRELS.map(({ angle, band, name, long }) => (
          <g key={name} className={Math.abs(angle - BARRELS[lens + 1].angle) > 60 ? 'is-far' : ''} transform={`rotate(${angle} 100 8)`}>
            <path d={`M85 20h30v${long - 12}l-6 12H91l-6-12z`} fill="#dfe9eb" stroke="#7f9ca3" strokeWidth="1.5" /><path d={`M88 21v${long - 13}`} stroke="#fff" strokeWidth="4" />
            <path d="M85 30h30v7H85z" fill={band} stroke="#7f9ca3" strokeWidth="0.8" /><path d={`M93 ${long + 20}h14l-2 5H95z`} fill="#0d5563" />
          </g>
        ))}
      </g>
      <ellipse cx="100" cy="12" rx="46" ry="13" fill="#fdfefe" stroke="#9fb8bd" strokeWidth="1.5" /><ellipse cx="100" cy="10" rx="30" ry="7" fill="#e6eff1" />
    </svg>
  )
}

function Species({ stage, counts }) {
  const rows = [...(stage.mat ? [['mat', MAT_KINDS[stage.lens], MAT_NAMES[stage.lens]]] : []), ...Object.keys(stage.mix).map((kind) => [kind, kind, MICROBES[kind].name])]
  return (
    <ul className={`hm-species${rows.length > 4 ? ' is-many' : ''}`} aria-label={localize('남은 미생물', 'Microbes left')}>
      {rows.map(([key, kind, name]) => {
        const left = counts[key] ?? 0
        return <li key={key} className={left ? '' : 'is-gone'}><img src={microbePortrait(key === 'mat' ? 'biofilm' : kind)} alt="" /><span>{name}</span><b>{left}</b></li>
      })}
    </ul>
  )
}

function Book({ title, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.focus({ preventScroll: true }) }, [])
  return (
    <section ref={ref} tabIndex={-1} className="hm-book" role="dialog" aria-modal="true" aria-label={title} onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}>
      <header><h2>{title}</h2><button className="hm-button" onClick={onClose}>{localize('닫기', 'Close')}</button></header>
      <div className="hm-book-body">{children}</div>
    </section>
  )
}

export default function HelpMe() {
  const [phase, setPhase] = useState('menu')
  const [index, setIndex] = useState(0)
  const [hud, setHud] = useState({ left: SECONDS, counts: {} })
  const [result, setResult] = useState(null)
  const [book, setBook] = useState(null)
  const phaseRef = useRef('menu'), indexRef = useRef(0), containerRef = useRef(null), pointer = useRef(null), held = useRef(new Set())
  useTouchLock(containerRef)
  const go = (next) => { phaseRef.current = next; setPhase(next) }

  const { hostRef, canvasRef, stageRef, save, saveRef, keep, play, unlock, toggleSound } = useArcade({
    saveKey: 'ian-microbe-v1', parse: parseWash, createStage: createMicrobeStage, createAudio: createMicrobeAudio,
    onEvent(event) {
      if (['rub', 'pop', 'stick', 'lifted', 'layer'].includes(event.type)) play(event.type, event)
      if (event.type === 'ready') go('playing')
      if (event.type === 'second') { setHud({ left: event.left, counts: stageRef.current.wash().counts() }); if (event.left <= 5 && event.left > 0) play('second') }
      if (event.type === 'lifted' || event.type === 'divided') setHud((old) => ({ ...old, counts: stageRef.current.wash().counts() }))
      if (event.type === 'cleared') {
        // 헹구는 도중에 나가도 남도록 바로 저장한다.
        const at = indexRef.current, old = saveRef.current, stage = STAGES[at], fresh = stage.kinds.filter((kind) => !old.seen.includes(kind)), last = at === STAGES.length - 1
        keep({ reached: Math.max(old.reached, Math.min(at + 1, STAGES.length - 1)), finished: old.finished || last, seen: [...old.seen, ...fresh], spare: old.spare.map((value, i) => (i === at ? Math.max(value, event.spare, 1) : value)) })
        setResult({ won: true, washed: event.washed, used: SECONDS - event.spare, show: fresh[0] ?? stage.kinds[at % stage.kinds.length], isNew: fresh.length > 0, last })
        play('rinse'); play('cleared'); go('rinsing'); navigator.vibrate?.(30)
      }
      if (event.type === 'rinsed') { if (result?.isNew) play('found'); go('clean') }
      if (event.type === 'late') { setResult({ won: false, washed: event.washed, remaining: event.remaining }); play('late'); go('late') }
    },
  })

  const start = (at) => {
    unlock()
    held.current.clear(); pointer.current = null
    stageRef.current.start(at)
    indexRef.current = at; setIndex(at); setResult(null); setBook(null)
    setHud({ left: SECONDS, counts: stageRef.current.wash().counts() })
    play(STAGES[at].lens === 2 ? 'beam' : 'lens')
    go('intro')
  }
  const toMenu = () => { stageRef.current.demo(); setResult(null); go('menu') }

  const spot = (event) => {
    const box = hostRef.current.getBoundingClientRect()
    return [((event.clientX - box.left) / box.width * 2 - 1) * FIELD, ((event.clientY - box.top) / box.height * 2 - 1) * FIELD]
  }
  const onDown = (event) => {
    // 렌즈가 돌아가는 동안 먼저 댄 손가락도 기억해 두면, 시작하자마자 이어서 문지른다.
    if (!['intro', 'playing'].includes(phaseRef.current) || pointer.current !== null || event.button !== 0 || gameClock.isPaused()) return
    pointer.current = event.pointerId
    event.currentTarget.setPointerCapture(event.pointerId)
    unlock(); stageRef.current.press(...spot(event))
  }
  const onMove = (event) => {
    if (event.pointerId !== pointer.current || phaseRef.current !== 'playing' || gameClock.isPaused()) return
    for (const one of event.nativeEvent.getCoalescedEvents?.() ?? []) stageRef.current.drag(...spot(one))
    stageRef.current.drag(...spot(event))
  }
  const onUp = (event) => { if (event.pointerId === pointer.current) { pointer.current = null; stageRef.current?.release() } }

  useEffect(() => {
    const keys = held.current
    let frame = null, last = null
    // 방향키로 조준선을 옮기고, 스페이스를 누른 채 움직이면 문지른다.
    const loop = (now) => {
      frame = gameClock.requestAnimationFrame(loop)
      const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000), stage = stageRef.current
      last = now
      if (phaseRef.current !== 'playing' || !stage) return
      let dx = 0, dy = 0
      for (const key of keys) if (KEYS[key]) { dx += KEYS[key][0]; dy += KEYS[key][1] }
      if (!dx && !dy) return
      const far = Math.hypot(dx, dy), speed = 290 * dt, { cursor } = stage
      let x = cursor.x + dx / far * speed, y = cursor.y + dy / far * speed
      const out = Math.hypot(x, y) / (FIELD - 8)
      if (out > 1) { x /= out; y /= out }
      if (keys.has(' ')) stage.drag(x, y, true); else stage.aim(x, y)
    }
    const onKeyDown = (event) => {
      const key = keyOf(event).toLowerCase()
      if (phaseRef.current !== 'playing' || (!KEYS[key] && key !== ' ')) return
      event.preventDefault()
      keys.add(key)
      if (key === ' ' && !event.repeat) { const { x, y } = stageRef.current.cursor; stageRef.current.press(x, y, true) }
    }
    const onKeyUp = (event) => { const key = keyOf(event).toLowerCase(); keys.delete(key); if (key === ' ') stageRef.current?.release() }
    const drop = () => { keys.clear(); pointer.current = null; stageRef.current?.release() }
    frame = gameClock.requestAnimationFrame(loop)
    window.addEventListener('keydown', onKeyDown); window.addEventListener('keyup', onKeyUp); window.addEventListener('blur', drop)
    return () => { gameClock.cancelAnimationFrame(frame); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur', drop) }
  }, [stageRef])

  const stage = STAGES[index], part = PARTS[stage.part], menu = phase === 'menu'
  const lens = menu ? 1 : stage.lens, reached = save.reached, shown = result?.show && MICROBES[result.show]
  const ended = phase === 'clean' || phase === 'late'

  return (
    <div ref={containerRef} className="hm-container" data-phase={phase}>
      <div className="hm-scope" inert={book !== null}>
        {!menu && (
          <header className="hm-hud">
            <p className="hm-time" data-hurry={hud.left <= 5 || undefined}><strong>{hud.left}</strong>{localize('초', 's')}</p>
            <p className="hm-tip">{part.tip}</p>
            <SoundButton className="hm-button hm-icon" muted={save.muted} onToggle={toggleSound} />
          </header>
        )}
        <div className="hm-lens">
          <Eyepiece left={menu ? SECONDS : hud.left} />
          <div ref={hostRef} className="hm-field" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
            <canvas ref={canvasRef} aria-hidden="true" />
          </div>
          <p className="hm-bar" style={{ '--bar': LENSES[lens].bar.length / (FIELD * 2) }}><i />{LENSES[lens].bar.label}</p>
          {phase === 'playing' && index === 0 && hud.left > 25 && <p className="hm-guide">{localize('손가락으로 문질러 거품을 내요', 'Rub with your finger to make foam')}</p>}
          {phase === 'late' && <p className="hm-guide">{localize('30초가 지났어요', 'Time is up')}</p>}
        </div>

        <div className="hm-desk">
          {menu && (
            <section className="hm-menu" aria-labelledby="hm-title">
              <h1 id="hm-title">{localize('도와줘', 'Scrub Squad')}</h1>
              <p>{localize('손을 현미경으로 들여다봤더니 미생물이 우글우글! 문질러서 거품을 내면 달라붙어 떼어내요.', 'Under the microscope your hand is crawling with microbes. Rub up a foam to lift them off.')}</p>
              <div className="hm-actions">
                <button className="hm-button is-primary" onClick={() => start(reached)}>{localize('시작하기', 'Start')}</button>
                <button className="hm-button" onClick={() => setBook('stages')}>{localize('단계 고르기', 'Stages')}</button>
                <button className="hm-button" onClick={() => setBook('notes')}>{localize('관찰 기록', 'Field notes')}</button>
                <SoundButton className="hm-button hm-icon" muted={save.muted} onToggle={toggleSound} />
              </div>
              <p className="hm-note">{localize(`${reached + 1}단계 ${PARTS[STAGES[reached].part].name}부터 시작해요`, `Starts at stage ${reached + 1}: ${PARTS[STAGES[reached].part].name}`)}</p>
            </section>
          )}
          {!menu && !ended && (
            <>
              <Turret lens={lens} />
              <section className="hm-slide">
                <p className="hm-label"><b>{part.name}</b><span>{localize(`${index + 1}단계`, `Stage ${index + 1}`)}</span><span>{LENSES[lens].name}</span></p>
                <Species stage={stage} counts={hud.counts} />
              </section>
            </>
          )}
          {phase === 'clean' && result && shown && (
            <section className="hm-result" role="status">
              <h2>{result.last ? localize('손이 반짝반짝 깨끗해요!', 'Your hands are sparkling clean!') : localize(`${part.name} 깨끗!`, `${part.name}: clean!`)}</h2>
              <p>{localize(`미생물 ${result.washed}무리를 ${result.used}초 만에 씻어 냈어요`, `Washed off ${result.washed} in ${result.used} seconds`)}</p>
              <div className="hm-find"><img src={microbePortrait(result.show)} alt="" /><p><b>{shown.name}</b>{result.isNew && <em>{localize('새 기록', 'New')}</em>}<br />{shown.fact}</p></div>
              <div className="hm-actions">
                {result.last ? <button className="hm-button is-primary" onClick={() => setBook('notes')}>{localize('관찰 기록 보기', 'See field notes')}</button> : <button className="hm-button is-primary" onClick={() => start(index + 1)}>{localize('다음 단계', 'Next stage')}</button>}
                <button className="hm-button" onClick={toMenu}>{localize('처음으로', 'Menu')}</button>
              </div>
            </section>
          )}
          {phase === 'late' && result && (
            <section className="hm-result" role="status">
              <h2>{localize(`${result.remaining}무리가 남았어요`, `${result.remaining} still there`)}</h2>
              <p>{localize('미생물 바로 위에서 빙글빙글 문지르면 거품이 더 잘 달라붙어요. 이 단계부터 다시 할 수 있어요.', 'Rub in circles right on top of a microbe so the foam sticks. You can retry from this stage.')}</p>
              <div className="hm-actions">
                <button className="hm-button is-primary" onClick={() => start(index)}>{localize('다시 문지르기', 'Rub again')}</button>
                <button className="hm-button" onClick={toMenu}>{localize('처음으로', 'Menu')}</button>
                <Link className="hm-button" to="/">{localize('그만하기', 'Quit')}</Link>
              </div>
            </section>
          )}
        </div>
      </div>

      {book === 'stages' && (
        <Book title={localize('단계 고르기', 'Stages')} onClose={() => setBook(null)}>
          {LENSES.map((one, row) => (
            <section key={one.id} className="hm-rack">
              <h3>{one.name}</h3>
              <ol>
                {STAGES.slice(row * 6, row * 6 + 6).map((item) => (
                  <li key={item.index}><button disabled={item.index > reached} onClick={() => start(item.index)}><b>{item.index + 1}</b>{PARTS[item.part].name}<small>{save.spare[item.index] > 0 ? localize(`${SECONDS - save.spare[item.index]}초`, `${SECONDS - save.spare[item.index]}s`) : item.index > reached ? localize('잠김', 'Locked') : localize('도전', 'Try')}</small></button></li>
                ))}
              </ol>
            </section>
          ))}
        </Book>
      )}
      {book === 'notes' && (
        <Book title={localize(`관찰 기록 ${save.seen.length}/${Object.keys(MICROBES).length}`, `Field notes ${save.seen.length}/${Object.keys(MICROBES).length}`)} onClose={() => setBook(null)}>
          <ul className="hm-notes">
            {Object.entries(MICROBES).map(([kind, one]) => save.seen.includes(kind)
              ? <li key={kind}><img src={microbePortrait(kind)} alt="" /><div><b>{one.name}</b><p>{one.fact}</p></div></li>
              : <li key={kind} className="is-unknown"><i aria-hidden="true">?</i><p>{localize('아직 못 만났어요', 'Not met yet')}</p></li>)}
          </ul>
          <p className="hm-note">{localize('색은 잘 보이도록 물들인 거예요. 실제 미생물은 대부분 투명해요.', 'The colors are dyes that make them easy to see. Most real microbes are clear.')}</p>
        </Book>
      )}
    </div>
  )
}
