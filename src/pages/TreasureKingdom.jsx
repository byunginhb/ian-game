import { mapUrl } from '../lib/treasureTerrain.js'
import { localize } from '../lib/locale.js'
import { useCallback, useEffect, useRef, useState } from 'react'
import TreasureRunHistory, { RunSummary } from '../components/TreasureRunHistory'
import { createPlayTimer, formatRunTime } from '../lib/treasureRuns'
import KingdomIllustration from '../components/KingdomIllustration'
import KingdomReturn from '../components/KingdomReturn'
import TreasureExpedition from '../components/TreasureExpedition'
import TreasurePuzzle from '../components/TreasurePuzzle'
import { MissionSite, MissionBriefing } from '../components/TreasureMission'
import { ALL_TREASURES, MAP, PROLOGUE, RESTORATIONS, TYPE_LABELS, WORLDS, loadProgress, progressAction, restorationFor, saveProgress, treasuresFor, worldCount, worldUnlocked } from '../lib/treasureKingdom'
import { createTreasureAudio } from '../lib/treasureAudio'
import { createTreasureBridge } from '../lib/treasureBridge'
import { gameClock } from '../lib/gameClock'
import './TreasureKingdom.css'

function Relic({ small = false }) {
  return <svg className={`tk-star${small ? ' tk-star-small' : ''}`} viewBox="0 0 32 44" aria-hidden="true"><path d="m16 2 13 15-5 20-8 5-8-5-5-20Z" fill="#b58c4f" stroke="#e7d5a2" strokeWidth="1" /><path d="m16 2 0 32-13-17Z" fill="#f2dda0" /><path d="m16 2 13 15-13 17Z" fill="#ddbd76" /><path d="m3 17 13 17-8 3Z" fill="#806642" /><path d="m29 17-13 17 8 3Z" fill="#a17b42" /><path d="m16 34 0 8-8-5Z" fill="#d8b77a" /></svg>
}
function GameDialog({ title, children, onClose, className = '' }) {
  const ref = useRef(null)
  useEffect(() => {
    const previous = document.activeElement
    ref.current?.focus()
    return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }) }
  }, [title])
  return <div className="tk-modal-scrim" onKeyDown={(event) => {
    event.stopPropagation()
    if (event.key === 'Enter' && !event.target.closest('button, a, input, textarea, select')) {
      const primary = ref.current.querySelector('[data-dialog-primary]:not(:disabled), button.tk-primary:not(:disabled)')
      if (primary) { event.preventDefault(); primary.click() }
    }
    if (event.key === 'Escape') onClose()
    if (event.key === 'Tab') {
      const buttons = ref.current.querySelectorAll('button:not(:disabled), [href]')
      const first = buttons[0], last = buttons[buttons.length - 1]
      if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { event.preventDefault(); last?.focus() }
      if (!event.shiftKey && (document.activeElement === last || document.activeElement === ref.current)) { event.preventDefault(); first?.focus() }
    }
  }}><section ref={ref} tabIndex={-1} className={`tk-dialog ${className}`} role="dialog" aria-modal="true" aria-labelledby="tk-dialog-title">
    <button className="tk-dialog-close" onClick={onClose} aria-label={localize("닫기", "Close")}>×</button><h2 id="tk-dialog-title">{title}</h2>{children}
  </section></div>
}
function Controls({ bridge, actionLabel, actionable, boss, jumpHint }) {
  const pressed = useRef(null)
  const pulse = (action) => { bridge.setInput(action, true); gameClock.setTimeout(() => bridge.setInput(action, false), 150) }
  const begin = (event) => {
    if (pressed.current !== null) return
    event.preventDefault(); pressed.current = event.pointerId; event.currentTarget.setPointerCapture(event.pointerId)
    bridge.setInput('cancelShot', false); bridge.setInput('jump', true)
  }
  const end = (event, cancel = false) => {
    if (pressed.current !== event.pointerId) return
    pressed.current = null; bridge.setInput('jump', false)
    if (!cancel) bridge.setInput('primaryTap', true)
    if (cancel) bridge.setInput('cancelShot', true)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }
  return <div className="tk-touch-controls">
    <div className="tk-actions"><button className="tk-dash" aria-label={localize("회피", "Dodge")} onClick={() => pulse('dash')}><span>{localize('회피', 'Dodge')}</span><kbd>Shift</kbd></button>
      <div className={`tk-primary-control${jumpHint ? ' is-jump-needed' : ''}`}>
        {jumpHint && <div className="tk-jump-cue" role="status"><svg viewBox="0 0 40 44" aria-hidden="true"><path d="M20 33V9m-9 10 9-10 9 10M10 39h20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg><strong>{localize('점프!', 'Jump!')}</strong><small>{localize('위쪽 보물을 회수하세요', 'Grab the treasure above')}</small></div>}
      <button data-game-hold-action className={`tk-jump${boss ? ' tk-missile-button' : ''}`} aria-label={boss ? localize('미사일', 'Missile') : localize('점프', 'Jump')} disabled={boss?.phase === 'defeated'} onPointerDown={begin} onPointerUp={(event) => end(event)} onPointerCancel={(event) => end(event, true)} onLostPointerCapture={(event) => end(event, true)} onKeyDown={(event) => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); bridge.setInput('jump', true) } }} onKeyUp={(event) => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); bridge.setInput('jump', false); bridge.setInput('primaryTap', true) } }} onClick={(event) => { if (event.detail === 0) pulse('jump') }}><span>{boss ? localize('미사일', 'Missile') : localize('점프', 'Jump')}</span><kbd>Space</kbd></button></div>
      {!boss && <button className="tk-interact" aria-label={actionLabel} disabled={!actionable} onClick={() => pulse('interact')}><span>{actionLabel}</span><kbd>E</kbd></button>}
    </div>
  </div>
}
function TreasureJournal({ worldId, progress, onClose, onHint, initialTab = 'relics' }) {
  const [tab, setTab] = useState(initialTab)
  const items = treasuresFor(worldId)
  return <GameDialog title={localize("탐사 기록", "Journal")} onClose={onClose} className="tk-journal">
    <div className="tk-journal-tabs"><button aria-pressed={tab === 'relics'} onClick={() => setTab('relics')}>{localize('보물 수첩', 'Treasures')}</button><button aria-pressed={tab === 'missions'} onClick={() => setTab('missions')}>{localize('현장 임무', 'Missions')}</button><button aria-pressed={tab === 'archive'} onClick={() => setTab('archive')}>{localize('왕국의 기록', 'Archives')}</button></div>
    {tab === 'relics' ? <><p>{WORLDS[worldId].chapter}{localize(' · 확보한 보물 ', ' · Found ')}{worldCount(progress, worldId)} / 25</p><div className="tk-journal-grid">{items.map((item) => <div key={item.id} className={progress.collected.includes(item.id) ? 'is-found' : ''}><Relic small /><span>{String(item.index + 1).padStart(2, '0')}</span><strong>{item.name}</strong><small>{progress.collected.includes(item.id) ? localize('회수 완료', 'Found') : TYPE_LABELS[item.type]}</small>{!progress.collected.includes(item.id) && <button className="tk-hint-button" aria-label={localize(`${item.name} 힌트`, `${item.name} hint`)} onClick={() => onHint(item)}>{localize('힌트 · 지도', 'Map hint')}</button>}</div>)}</div><p className="tk-dialog-note">{localize('매몰된 보물은 탐지 펄스(E)로 위치를 확인한다. 봉인은 보물 10개·20개·22개에서 열린다. 마지막 3개는 최종 수호자가 지니고 있다.', 'Scan with E for buried treasure. Seals open at 10, 20 and 22 treasures. The last guardian holds three.')}</p></> : tab === 'missions' ? <div className="tk-mission-log">{items.filter((item) => item.type === 'friend').map((item) => { const accepted = progress.quests.includes(item.id), complete = progress.collected.includes(item.id), next = accepted && item.targets.find((target) => !progress.questItems.includes(target.id)); return <section key={item.id}><h3>{item.missionMode === 'survey' ? localize('관측 기록 해독', 'Decode signals') : item.missionMode === 'relay' ? localize('중계망 재가동', 'Repair relays') : localize('원정대 구출·호위', 'Rescue mission')}</h3><p>{item.briefing}</p><ol>{item.targets.map((target) => <li key={target.id}>{target.name} · {progress.questItems.includes(target.id) ? localize(`기록 ${target.code}`, `Code ${target.code}`) : localize('미조사', 'Unexplored')}</li>)}</ol><button onClick={() => onHint({ ...item, ...(next || {}), name: next?.name || item.contact, clue: next ? localize('이 현장으로 이동해 E 또는 현장 조사 버튼을 누른다.', 'Go to the site and tap Inspect or press E.') : localize('담당자에게 돌아가 임무를 수락하거나 조사 결과를 보고하라.', 'Visit your contact to start or report back.') })} disabled={complete}>{complete ? localize('임무 완료', 'Complete') : next ? localize('다음 현장 추적', 'Track next site') : accepted ? localize('담당자에게 복귀', 'Return to contact') : localize('담당자 위치', 'Find contact')}</button></section> })}</div> : <div className="tk-archive">{WORLDS.map((world) => <section key={world.id}><h3>{world.id + 1}. {world.chapter}</h3>{world.records.map((record, index) => <p key={index} className={worldCount(progress, world.id) >= [5, 12, 25][index] ? 'is-decoded' : ''}><span>{[5, 12, 25][index]}{localize('개', '')}</span>{worldCount(progress, world.id) >= [5, 12, 25][index] ? record : localize('기록 미해독', 'Locked record')}</p>)}</section>)}</div>}
  </GameDialog>
}
function readInitial() {
  try { return loadProgress(window.localStorage) } catch { return { progress: loadProgress({ getItem: () => null }).progress, unavailable: true } }
}
function requestGameFullscreen() {
  const element = document.querySelector('.game-session')
  if (element?.requestFullscreen && !document.fullscreenElement) {
    try { const request = element.requestFullscreen({ navigationUI: 'hide' }); request?.catch(() => {}) } catch { /* The game still fills its browser viewport. */ }
  }
}

export default function TreasureKingdom() {
  const [initial] = useState(readInitial)
  const [progress, setProgress] = useState(initial.progress)
  const [stopwatch] = useState(createPlayTimer)
  const [liveElapsed, setLiveElapsed] = useState(0)
  const [bridge] = useState(() => createTreasureBridge(initial.progress))
  const [sound] = useState(createTreasureAudio)
  const [activeWorld, setActiveWorld] = useState(null)
  const [modal, setModal] = useState(null)
  const [context, setContext] = useState({ nearest: null, boss: null, position: MAP.spawn, hp: 4, stamina: 100, scan: 0 })
  const [toast, setToast] = useState(null)
  const [saveOK, setSaveOK] = useState(!initial.unavailable)
  const [muted, setMuted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [mapOpen, setMapOpen] = useState(false)
  const [reward, setReward] = useState(null)
  const [hint, setHint] = useState(null)
  const rewardTimer = useRef(null)
  const clearTimer = useRef(null)
  const pending = progress.collected.length - progress.banked.length
  const restoration = restorationFor(progress.banked.length)
  const nextRestoration = RESTORATIONS.find((step) => step.at > progress.banked.length)
  const commit = useCallback((action) => {
    const elapsed = stopwatch.take()
    const timed = progressAction(bridge.progress, { type: 'elapsed', deltaMs: elapsed })
    const next = progressAction(timed, { ...action, now: Date.now() }); bridge.setProgress(next)
    if (!next.run || next.run.complete) stopwatch.setActive(false)
    setLiveElapsed(0)
    let saved = false
    try { saved = saveProgress(window.localStorage, next) } catch { /* Session progress remains available. */ }
    setSaveOK(saved); setProgress(next); return next
  }, [bridge, stopwatch])
  useEffect(() => {
    const update = () => {
      stopwatch.setActive(Boolean(bridge.progress.run && !bridge.progress.run.complete && !loading && !document.hidden && document.hasFocus() && !gameClock.isPaused()))
      const elapsed = stopwatch.read(); setLiveElapsed(elapsed)
      if (elapsed >= 2000) commit({ type: 'checkpointRun' })
    }
    const checkpoint = () => { update(); commit({ type: 'checkpointRun' }) }
    update()
    const interval = window.setInterval(update, 250), unsubscribe = gameClock.subscribe(checkpoint)
    window.addEventListener('blur', checkpoint); window.addEventListener('focus', update); window.addEventListener('pagehide', checkpoint); document.addEventListener('visibilitychange', checkpoint)
    return () => {
      window.clearInterval(interval); unsubscribe(); stopwatch.setActive(false); commit({ type: 'checkpointRun' })
      window.removeEventListener('blur', checkpoint); window.removeEventListener('focus', update); window.removeEventListener('pagehide', checkpoint); document.removeEventListener('visibilitychange', checkpoint)
    }
  }, [bridge, commit, loading, stopwatch])
  const notify = useCallback((message) => setToast({ message, at: gameClock.now() }), [])
  const celebrate = useCallback((id, next, decoded = false, amount = 1) => {
    const item = ALL_TREASURES.find((entry) => entry.id === id)
    if (!item) return
    const tier = next.collected.length === 100 ? 'kingdom' : item.type === 'boss' ? 'guardian' : worldCount(next, item.worldId) === 25 ? 'chapter' : 'relic'
    const acquired = { id, amount, name: amount === 3 ? localize(`${WORLDS[item.worldId].bosses[2]}의 보물 3개`, `${WORLDS[item.worldId].bosses[2]} · Three treasures`) : item.name, count: next.collected.length, worldCount: worldCount(next, item.worldId), tier, decoded, sequence: next.revision }
    gameClock.clearTimeout(rewardTimer.current)
    const present = () => {
      setHint((current) => current?.id === id ? null : current); setToast(null); setReward(acquired); bridge.celebrate?.(acquired); sound.play('collect', tier)
      if (acquired.worldCount === 25) {
        gameClock.clearTimeout(clearTimer.current)
        clearTimer.current = gameClock.setTimeout(() => { setReward(null); bridge.setBlocked(true); setModal({ type: 'cleared', worldId: item.worldId }) }, 1400)
      }
    }
    if (item.type === 'boss') rewardTimer.current = gameClock.setTimeout(present, amount === 3 ? 2300 : 1100)
    else present()
  }, [bridge, sound])
  const closeModal = useCallback(() => { setModal(null); bridge.setBlocked(false) }, [bridge])
  const openModal = useCallback((value) => { bridge.setBlocked(true); setModal(value) }, [bridge])
  useEffect(() => {
    bridge.setHandlers({ onReady: () => setLoading(false), onContext: setContext, onEvent: (event) => {
      if (['collect', 'questItem', 'reveal'].includes(event.type)) {
        const before = worldCount(bridge.progress, bridge.worldId)
        const next = commit(event)
        if (event.type === 'collect') { const count = worldCount(next, bridge.worldId); celebrate(event.id, next, [5, 12, 25].includes(count) && before !== count, event.amount || 1) }
        if (event.type === 'questItem') { sound.play('hit'); notify(event.message) }
      }
      if (event.type === 'position') commit({ type: 'position', worldId: bridge.worldId, position: event.position })
      if (event.type === 'puzzle' || event.type === 'friend' || event.type === 'missionSite') openModal(event)
      if (['notice', 'scan', 'hurt', 'heal'].includes(event.type)) notify(event.message)
      if (['missileLaunch', 'missileImpact', 'bossAttack', 'bossFall'].includes(event.type)) sound.play(event.type, event.boss?.element || (event.charged ? 'charged' : 'normal'))
      if (event.type === 'footstep') sound.play('footstep', event.surface)
      if (event.type === 'heal') sound.play('heal')
      if (event.type === 'hit' || event.type === 'scan' || event.type === 'hurt') sound.play('hit')
    } })
    return () => bridge.setHandlers({ onContext: () => {}, onReady: () => {} })
  }, [bridge, celebrate, commit, notify, openModal, sound])
  useEffect(() => () => { gameClock.clearTimeout(rewardTimer.current); gameClock.clearTimeout(clearTimer.current) }, [activeWorld])
  useEffect(() => {
    if (!reward) return
    const timer = gameClock.setTimeout(() => setReward(null), reward.tier === 'relic' ? 2400 : 3100)
    return () => gameClock.clearTimeout(timer)
  }, [reward])
  useEffect(() => {
    if (!toast) return
    const id = gameClock.setTimeout(() => setToast(null), 4200)
    return () => gameClock.clearTimeout(id)
  }, [toast])
  useEffect(() => {
    const update = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  useEffect(() => () => sound.destroy(), [sound])
  useEffect(() => { sound.setPaused(gameClock.isPaused()); return gameClock.subscribe(() => sound.setPaused(gameClock.isPaused())) }, [sound])
  const startWorld = (worldId) => {
    if (!worldUnlocked(bridge.progress, worldId)) return
    if (window.innerWidth >= 900 && !window.matchMedia('(pointer: coarse)').matches) requestGameFullscreen()
    stopwatch.setActive(false); commit({ type: 'startRun' })
    sound.setWorld(worldId); sound.unlock(); bridge.setWorld(worldId)
    setContext({ nearest: null, boss: null, position: bridge.progress.positions[worldId] || MAP.spawn, hp: 4, stamina: 100, scan: 0 })
    setLoading(true); setActiveWorld(worldId); setToast(null); setMapOpen(false); setHint(null); setReward(null)
    if (worldCount(bridge.progress, worldId) === 25 && worldCount(bridge.progress, worldId, true) < 25) openModal({ type: 'cleared', worldId })
  }
  const returnToKingdom = () => {
    const before = bridge.progress.banked.length, next = commit({ type: 'deposit' })
    setActiveWorld(null); setModal(null); setHint(null); setReward(null); bridge.setBlocked(false)
    if (next.banked.length > before) { sound.play('homecoming'); openModal({ type: 'restored', before, after: next.banked.length, stageName: activeWorld !== null && worldCount(next, activeWorld) === 25 ? WORLDS[activeWorld].chapter : '', steps: RESTORATIONS.filter((step) => step.at > before && step.at <= next.banked.length), count: next.banked.length - before }) }
  }
  const restart = () => {
    gameClock.clearTimeout(rewardTimer.current); gameClock.clearTimeout(clearTimer.current)
    stopwatch.setActive(false); commit({ type: 'restart' })
    setModal(null); setActiveWorld(null); setReward(null); setHint(null); setToast(null); setMapOpen(false); bridge.setBlocked(false)
    startWorld(0)
  }
  const toggleSound = () => { sound.setEnabled(muted); if (muted) sound.unlock(); setMuted(!muted) }
  const toggleFullscreen = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else requestGameFullscreen() }
  const nearest = context.nearest
  const world = activeWorld !== null ? WORLDS[activeWorld] : null
  const actionLabel = nearest?.type === 'missionSite' ? localize('현장 조사', 'Inspect') : nearest?.type === 'friend' ? localize('말 걸기', 'Talk') : nearest?.type === 'boss' ? localize('봉인 해제', 'Unseal') : nearest?.type === 'puzzle' ? localize('장치 조사', 'Inspect') : localize('탐지 펄스', 'Scan')
  const actionable = true
  const activeMission = world && treasuresFor(world.id).find((item) => item.type === 'friend' && progress.quests.includes(item.id) && !progress.collected.includes(item.id))
  const missionStep = activeMission?.targets.findIndex((target) => !progress.questItems.includes(target.id))
  const contextual = nearest && ['puzzle', 'friend', 'boss', 'missionSite'].includes(nearest.type)
  const toolButtons = <><button onClick={() => openModal({ type: 'help' })} aria-label={localize("조작 방법 보기", "View controls")}>{localize('도움말', 'Help')}</button><button onClick={toggleSound} aria-label={muted ? localize('소리 켜기', 'Enable sound') : localize('소리 끄기', 'Mute sound')}>{muted ? localize('소리 꺼짐', 'Muted') : localize('소리 켜짐', 'Sound on')}</button><button onClick={toggleFullscreen} aria-label={fullscreen ? localize('전체화면 종료', 'Exit fullscreen') : localize('전체화면 켜기', 'Enter fullscreen')}>{fullscreen ? localize('화면 복귀', 'Exit full') : localize('전체화면', 'Fullscreen')}</button></>
  const complete = progress.banked.length === 100
  const currentTime = progress.run ? formatRunTime(complete && !progress.run.eligible ? null : progress.run.elapsedMs + liveElapsed) : null
  let modalContent = null
  if (modal?.type === 'history') modalContent = <GameDialog title={localize("완주 기록", "Records")} onClose={closeModal} className="tk-history-dialog"><TreasureRunHistory history={progress.history} canRestart={complete} onRestart={() => openModal({ type: 'restart' })} /></GameDialog>
  if (modal?.type === 'restart') modalContent = <GameDialog title={localize("새로운 탐험을 시작할까요?", "Start a new quest?")} onClose={closeModal} className="tk-restart-dialog"><RunSummary record={progress.history.at(-1)} history={progress.history} /><p className="tk-dialog-note">{localize('완주 기록과 최고 기록은 보관됩니다. 보물·임무·왕국 복구는 처음부터 시작하며, 첫 번째 세계로 바로 출발합니다.', 'You’ll keep your records and best time. Treasure, missions and repairs will reset, and you’ll start in the first world.')}</p><button className="tk-primary" onClick={restart}>{localize('새 탐험 시작', 'Start over')}</button><button className="tk-text-button" onClick={closeModal}>{localize('왕국에 머무르기', 'Stay here')}</button></GameDialog>
  if (modal?.type === 'journal') modalContent = <TreasureJournal worldId={activeWorld ?? progress.lastWorld} progress={progress} onClose={closeModal} onHint={(item) => { closeModal(); if (activeWorld !== item.worldId) startWorld(item.worldId); setHint(item); setMapOpen(true) }} initialTab={modal.tab} />
  if (modal?.type === 'settings') modalContent = <GameDialog title={localize("탐사 설정", "Settings")} onClose={closeModal}><div className="tk-settings-options">{toolButtons}</div><p className="tk-dialog-note">{localize('조작 안내와 화면·소리 설정을 여기서 변경한다. 지도의 위치 표시는 지도 버튼으로 열 수 있다.', 'View controls or adjust sound and display. Tap Map to see markers.')}</p></GameDialog>
  if (modal?.type === 'help') modalContent = <GameDialog title={localize("탐사 매뉴얼", "Field guide")} onClose={closeModal}><div className="tk-help-list"><p><b>{localize('이동 / 점프 / 회피', 'Move / Jump / Dodge')}</b>{localize('화면에서 가고 싶은 곳을 터치하면 이동한다. 길게 누르거나 드래그하면 손가락·마우스 방향으로 계속 걸어간다. 길게 누른 뒤 손을 떼면 멈춘다. PC 방향키·WASD도 지원한다. 물·나무·유적을 포함해 맵 안 어디든 자유롭게 이동할 수 있다. 늪·불·전기 등 위험 지역은 피해 가거나 점프·회피로 통과하라. Space로 점프, Shift로 회피. 회피에는 행동력이 소모되고 잠시 공격을 피할 수 있다.', 'Tap to walk. Hold or drag to keep moving and release to stop. You can also use the arrow keys or WASD. Cross any terrain, even water and ruins. Jump with Space or dodge with Shift to avoid hazards. Dodging uses stamina and briefly shields you.')}</p><p><b>{localize('탐지와 현장 조사', 'Scan and inspect')}</b>{localize('E로 탐지 펄스를 발사해 매몰된 보물을 찾는다. 보물 수첩의 힌트로 지도에 위치를 표시할 수 있다. 길가의 하트는 체력 1칸을 회복하고 30초 뒤 다시 나타난다. 유적·탐사대원에 가까이 가면 E로 조사·대화한다. 순차 조사·중계기 동기화·구출과 호위를 해결한 뒤 담당자에게 보고하라. 현장 기록은 Enter로 확인할 수 있다.', 'Press E to scan for buried treasure, inspect ruins or talk to explorers. Use journal hints to mark treasures. Hearts restore 1 HP and return after 30 seconds. Visit mission sites in order and report back. Press Enter to confirm a site report.')}</p><p><b>{localize('수호자', 'Guardians')}</b>{localize('보물 10·20·22개에서 세 봉인이 열린다. 최종 수호자는 마지막 보물 3개를 지닌다. 붉은 경고의 형태를 읽고 회피하라. 전투 중 점프 버튼과 Space는 자동 조준 미사일로 바뀐다. 짧게 눌렀다 떼면 일반탄, 1.35초 동안 누르면 필살기가 자동 발사된다. 다음 발사는 손을 뗀 뒤 다시 누른다. 코어가 파랗게 노출될 때 더 큰 피해를 준다. 수호자의 남은 체력이 줄면 공격이 빨라진다. 체력이 소진되어도 보물은 잃지 않는다.', 'Seals open at 10, 20 and 22 treasures. The last guardian holds three. Dodge red warning zones. In battle, tap Jump or Space to fire a guided missile. Hold for 1.35 seconds for a super shot, then release to charge again. Hit the blue core for extra damage. Guardians attack faster as they weaken. You keep your treasure even if you fall.')}</p><p><b>{localize('왕국과 기록', 'Kingdom and records')}</b>{localize('확보한 보물을 왕국으로 가져가면 복구가 진행된다. 한 세계의 25개를 가져오면 다음 장이 열린다. 각 장에서 5·12·25개를 찾으면 이야기의 기록이 해독된다.', 'Bring treasure home to repair the kingdom. Deliver all 25 from one world to open the next. Find 5, 12 and 25 to reveal records.')}</p><p><b>{localize('저장 / 전체화면', 'Saving / Fullscreen')}</b>{localize('획득과 임무 진행은 즉시, 위치는 2초마다 저장된다. 같은 브라우저에서 이어 할 수 있다. PC는 탐험 시작 시 전체화면으로 진입하며 Esc로 돌아올 수 있다. 누적 플레이 시간은 일시정지·로딩·다른 화면을 제외하며 100개를 왕국에 전달하면 완주 기록에 저장된다. 완주 후 기록을 보관하고 처음부터 다시 도전할 수 있다.', 'Treasure and missions save instantly. Position saves every two seconds in this browser. Press Esc to leave fullscreen on desktop. The timer excludes pauses, loading and time away. Deliver all 100 treasures to record your time. You can play again and keep your records.')}</p></div><button className="tk-primary" onClick={closeModal}>{localize('탐사 계속', 'Continue')}</button></GameDialog>
  if (modal?.type === 'story') modalContent = <GameDialog title={localize("멈춘 왕국의 마지막 기록", "The Last Record")} onClose={closeModal}><div className="tk-prologue">{PROLOGUE.map((line, index) => <p key={index}>{line}</p>)}</div><button className="tk-primary" onClick={() => { closeModal(); startWorld(0) }}>{localize('첫 번째 균열로', 'Enter the rift')}</button></GameDialog>
  if (modal?.type === 'puzzle') modalContent = <GameDialog title={modal.item.name} onClose={closeModal} className="tk-puzzle-dialog"><TreasurePuzzle item={modal.item} onSolved={() => { const next = commit({ type: 'collect', id: modal.item.id }); celebrate(modal.item.id, next, [5, 12, 25].includes(worldCount(next, modal.item.worldId))); closeModal() }} /></GameDialog>
  if (modal?.type === 'missionSite') modalContent = <GameDialog title={modal.item.targets[modal.step].name} onClose={closeModal}><MissionSite item={modal.item} step={modal.step} onSolved={() => { const next = commit({ type: 'questItem', id: modal.item.targets[modal.step].id }); const target = modal.item.targets.find((target) => !next.questItems.includes(target.id)) || modal.item; setHint({ ...modal.item, x: target.x, y: target.y, name: target.name || modal.item.contact, clue: target === modal.item ? localize('담당자에게 돌아가 임무를 보고하라.', 'Report back to your contact.') : localize('다음 지점에 접근해 E 또는 현장 조사 버튼을 누른다.', 'At the next site, tap Inspect or press E.') }); setMapOpen(true); closeModal(); notify(modal.step === 2 ? localize('현장 조사 완료. 담당자에게 돌아가라.', 'All sites complete. Return to your contact.') : localize('다음 현장으로 이동하라. 지도에 목표가 표시됐다.', 'The next site is marked on your map.')) }} /></GameDialog>
  if (modal?.type === 'friend') modalContent = <GameDialog title={modal.item.contact} onClose={closeModal}><MissionBriefing item={modal.item} progress={progress} escortReady={modal.escortReady} onAccept={() => { commit({ type: 'quest', id: modal.item.id }); const target = modal.item.targets.find((target) => !progress.questItems.includes(target.id)) || modal.item; setHint({ ...modal.item, ...target, clue: localize('이 현장으로 이동해 E 또는 현장 조사 버튼을 누른다.', 'Go to the site and tap Inspect or press E.') }); setMapOpen(true); closeModal(); notify(localize('첫 현장으로 이동하라. E 또는 현장 조사 버튼으로 조사한다.', 'Go to the first site and tap Inspect or press E.')) }} onClose={closeModal} onComplete={() => { const next = commit({ type: 'collect', id: modal.item.id }); celebrate(modal.item.id, next); closeModal() }} /></GameDialog>
  if (modal?.type === 'cleared') modalContent = <GameDialog title={localize(`${WORLDS[modal.worldId].chapter} 탐사 완료`, `${WORLDS[modal.worldId].chapter} complete`)} onClose={closeModal} className="tk-clear-dialog"><div className="tk-clear-rays" /><span className="tk-clear-medal"><Relic /></span><p className="tk-clear-eyebrow">STAGE CLEAR</p><strong className="tk-clear-total">25 <span>/ 25</span></strong><p>{localize('이 구역에 흩어진 보물을 모두 찾았다.', 'You found every treasure in this world!')}<br />{localize('왕국으로 돌아가 복구를 시작하자.', 'Return home to rebuild the kingdom.')}</p><button className="tk-primary tk-clear-return" onClick={returnToKingdom}>{localize('왕국으로 돌아가기 ', 'Return home ')}<span>›</span></button><button className="tk-clear-explore" onClick={closeModal}>{localize('계속 둘러보기', 'Keep exploring')}</button></GameDialog>
  if (modal?.type === 'restored') modalContent = <GameDialog title={progress.banked.length === 100 ? localize('왕국의 새로운 아침', 'A New Dawn') : localize('왕국 복구 보고', 'Kingdom report')} onClose={closeModal} className="tk-return-dialog"><>{complete && <RunSummary record={progress.history.at(-1)} history={progress.history} />}<KingdomReturn before={modal.before} after={modal.after} steps={modal.steps} stageName={modal.stageName} /><button className="tk-primary tk-return-confirm" onClick={closeModal}>{localize('왕국 확인', 'View kingdom')}</button>{complete && <button className="tk-text-button tk-finish-history" onClick={() => openModal({ type: 'history' })}>{localize('완주 기록 · 다시 도전', 'Records and replay')}</button>}</></GameDialog>

  return <main className={`tk-container${world ? ' tk-is-playing' : ''}`} style={world ? { '--tk-world': world.color, '--tk-world-light': world.light } : undefined}>
    {!world ? <>
      <KingdomIllustration count={progress.banked.length} /><div className="tk-cover-shade" />
      <header className="tk-hub-header"><span className="tk-title-mark">{localize('멈춘 왕국의 기록', 'The Sleeping Kingdom')}</span><div className="tk-small-tools">{toolButtons}</div></header>
      <section className="tk-title-copy"><span className="tk-edition">{localize('네 세계에 흩어진 백 개의 기억', '100 memories across four worlds')}</span><h1>{localize('이안이의', 'Ian’s')}<br />{localize('보물찾기 잘하자', 'Treasure Quest')}</h1><div className="tk-title-rule" /><p>{localize('왕국의 심장이 멈춘 날,', 'The day the kingdom’s Heart stopped,')}<br />{localize('누군가는 우리를 지키려 했다.', 'someone tried to save us.')}</p><p className="tk-cover-description">{localize('잊힌 유적을 탐사하고, 수호자의 봉인을 해제하라.', 'Explore lost ruins and break the guardians’ seals.')}<br />{localize('흩어진 보물을 모을수록 붕괴의 진실이 드러난다.', 'Every treasure reveals a piece of the mystery.')}</p><div className="tk-cover-actions"><button className="tk-primary" onClick={() => complete ? openModal({ type: 'restart' }) : progress.collected.length ? startWorld(progress.lastWorld) : openModal({ type: 'story' })}>{complete ? localize('처음부터 다시 도전', 'Play again') : progress.collected.length ? localize('탐험 이어 하기', 'Continue') : localize('탐사 시작', 'Explore')}<span>›</span></button><button className="tk-text-button" onClick={() => openModal({ type: 'journal', tab: 'archive' })}>{localize('해독한 기록 보기', 'Story clues')}</button><button className="tk-text-button" onClick={() => openModal({ type: 'history' })}>{localize('완주 기록', 'Best runs')}{progress.history.length > 0 ? localize(` · ${progress.history.length}회`, ` · ${progress.history.length}`) : ''}</button></div>{currentTime && <p className="tk-hub-time">{complete ? localize('완주 시간', 'Finish time') : progress.run.eligible ? localize('누적 플레이', 'Play time') : localize('업데이트 이후 플레이', 'Time since update')} <time>{currentTime}</time></p>}</section>
      <aside className="tk-restoration-strip" aria-label={localize("왕국 복구 상황", "Kingdom progress")}><div className="tk-overall-count"><Relic /><strong>{progress.collected.length}<span> / 100</span></strong><small>{localize('확보한 보물', 'Treasures')}</small></div><div className="tk-restoration-copy"><span>{localize('왕국 복원 ', 'Restoration ')}{progress.banked.length}%</span><strong>{restoration.name}</strong><div className="tk-progress-track" role="progressbar" aria-label={localize("왕국 복구", "Kingdom restoration")} aria-valuenow={progress.banked.length} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress.banked.length}%` }} /></div><small>{nextRestoration ? localize(`다음: ${nextRestoration.name} · ${nextRestoration.at}개`, `Next · ${nextRestoration.name} · ${nextRestoration.at}`) : localize('네 세계의 기록이 모두 연결됐다.', 'All four worlds are linked.')}</small></div>{pending > 0 && <button className="tk-primary" onClick={returnToKingdom}>{localize(`보물 ${pending}개 전달`, `Deliver ${pending}`)}</button>}</aside>
      <section className="tk-adventure-chooser" aria-labelledby="tk-adventure-title"><h2 id="tk-adventure-title">{localize('탐사 구역', 'Choose a world')}</h2><div className="tk-worlds">{WORLDS.map((item) => {
        const unlocked = worldUnlocked(progress, item.id), count = worldCount(progress, item.id)
        return <button key={item.id} className={`tk-world-card${!unlocked ? ' is-locked' : ''}${count === 25 ? ' is-complete' : ''}`} disabled={!unlocked} onClick={() => startWorld(item.id)} aria-label={`${item.short} ${unlocked ? count ? localize('이어서 탐험', 'Continue') : localize('탐험 시작', 'Explore') : localize('잠김', 'Locked')}`}><span className="tk-chapter">{localize('제', 'Chapter ')}{item.id + 1}{localize('장', '')}</span><h3>{item.chapter}</h3><span className="tk-world-region">{item.short}</span><span className="tk-world-count">{unlocked ? `${count} / 25` : localize('이전 구역 완료 후 개방', 'Finish the previous world')}</span><span className="tk-world-cta">{unlocked ? count ? localize('기록 추적 계속', 'Continue') : localize('탐사 시작', 'Explore') : localize('봉인됨', 'Locked')}{unlocked && <span>›</span>}</span></button>
      })}</div></section>
      <footer className="tk-hub-footer"><span className={saveOK ? '' : 'tk-save-warning'} role="status">{saveOK ? localize('자동 저장 · 이 브라우저에서 이어 하기', 'Autosaved on this browser') : localize('저장 실패. 저장 공간과 브라우저 설정을 확인하라.', 'Save failed. Check your browser storage and settings.')}{!saveOK && <button onClick={() => commit({ type: 'deposit' })}>{localize('저장 재시도', 'Retry save')}</button>}</span><span>{localize('탐사 · 해독 · 회피 · 복원', 'Explore · Decode · Dodge · Restore')}</span></footer>
    </> : <>
      <div className="tk-playfield"><TreasureExpedition key={world.id} worldId={world.id} bridge={bridge} /><div className="tk-play-vignette" />
        <header className="tk-expedition-header"><button className="tk-return" onClick={returnToKingdom}>〈 <span>{localize('왕국으로', 'Home')}{pending > 0 ? localize(` · 보물 ${pending}개 전달`, ` · Deliver ${pending}`) : ''}</span></button><div className="tk-current-world"><span>{localize('제', 'Chapter ')}{world.id + 1}{localize('장 · ', ' · ')}{world.short}</span><h1>{world.chapter}</h1></div><div className="tk-field-count"><Relic small /><b>{worldCount(progress, world.id)}</b><span>/25</span><small>{localize('전체 ', 'Total ')}{progress.collected.length}/100{currentTime && <time className="tk-run-clock" aria-label={localize("누적 플레이 시간", "Total play time")}>{currentTime}</time>}</small></div></header>
        <div className="tk-field-tools"><button aria-label={localize("보물 수첩", "Treasures")} onClick={() => openModal({ type: 'journal' })}>{localize('탐사 기록', 'Journal')}</button><button aria-label={localize("지도", "Map")} aria-expanded={mapOpen} aria-controls="tk-field-map" onClick={() => setMapOpen(!mapOpen)}>{localize('지도', 'Map')}</button><button aria-label={localize("탐사 설정", "Settings")} onClick={() => openModal({ type: 'settings' })}>{localize('설정', 'Settings')}</button></div>
        <div id="tk-field-map" className={`tk-minimap${hint ? ' tk-minimap-tracking' : ''}`} aria-label={localize("작은 지도", "Mini map")} hidden={!mapOpen}>
          {hint && <div className="tk-map-target"><span>{localize('추적 중 · ', 'Tracking · ')}{hint.name}</span><button aria-label={localize("보물 위치 추적 해제", "Stop tracking")} onClick={() => setHint(null)}>×</button></div>}
          <svg viewBox={`0 0 ${MAP.width} ${MAP.height}`} role="img" aria-label={localize("현재 위치와 현장 임무", "Your position and mission sites")}>
            <rect width={MAP.width} height={MAP.height} rx="30" fill="#164d5b" />
            <image href={mapUrl(world.theme)} width={MAP.width} height={MAP.height} opacity=".65" />
            {treasuresFor(world.id).filter((item) => ['puzzle', 'friend', 'boss'].includes(item.type)).map((item) => <circle key={item.id} cx={item.x} cy={item.y} r={item.type === 'boss' ? 36 : 24} stroke="#192a35" strokeWidth="10" fill={progress.collected.includes(item.id) ? '#59605b' : item.type === 'boss' ? '#b56953' : '#e7dbaf'} />)}
            {treasuresFor(world.id).filter((item) => progress.quests.includes(item.id) && !progress.collected.includes(item.id)).flatMap((item) => item.targets.filter((target) => !progress.questItems.includes(target.id)).map((target) => <circle key={target.id} cx={target.x} cy={target.y} r="25" fill="#87c6c4" />))}
            {hint && <g className="tk-map-beacon" aria-label={localize(`${hint.name} 위치`, `${hint.name} location`)} data-treasure-id={hint.id}><circle className="tk-map-pulse" cx={hint.x} cy={hint.y} r="70" fill="none" stroke="#ffdc80" strokeWidth="13" /><circle cx={hint.x} cy={hint.y} r="36" fill="#ffdf8a" stroke="#2d342b" strokeWidth="9" /><path d={`M${hint.x - 20} ${hint.y}h40m-20 -20v40`} stroke="#302d22" strokeWidth="8" /></g>}
            <circle className="tk-player-dot" cx={context.position.x} cy={context.position.y} r="30" fill="#b5f3ea" stroke="#172b2c" strokeWidth="12" />
          </svg>
          {hint && <p>{hint.clue || (hint.type === 'jump' ? localize('표시한 위치에 가까이 가서 점프하라.', 'Jump near the marker.') : hint.type === 'hidden' ? localize('위치에 접근한 뒤 탐지 펄스를 사용하라.', 'Scan near the marker.') : hint.type === 'bossReward' ? localize('보물 22개를 모아 최종 수호자를 격파하면 세 개를 함께 얻는다.', 'Collect 22 treasures and beat the final guardian to earn all three.') : hint.type === 'boss' ? localize(`보물 ${hint.required}개를 모은 뒤 봉인을 해제하라.`, `Collect ${hint.required} treasures to break the seal.`) : hint.type === 'puzzle' ? localize('표시한 유적의 장치를 조사하라.', 'Inspect the device at the marked ruins.') : hint.type === 'friend' ? localize('현장 담당자의 임무를 완료하라.', 'Complete the mission from your contact.') : localize('표시한 위치 주변의 빛나는 보석을 찾아라.', 'Find a glowing gem near the marker.'))}</p>}
          <span className="tk-map-legend">{localize('● 내 위치', '● You')}{hint ? localize('　✦ 추적 보물', '　✦ Target') : localize('　● 유적 / 수호자', '　● Ruins / Guardians')}</span>
        </div>
        {activeMission && !context.boss && <div className="tk-mission-tracker"><b>{activeMission.missionMode === 'survey' ? localize('관측 기록 해독', 'Decode signals') : activeMission.missionMode === 'relay' ? localize('중계망 재가동', 'Repair relays') : localize('원정대 구출·호위', 'Rescue mission')}</b><span>{missionStep < 0 ? activeMission.missionMode === 'rescue' ? localize('대원을 호위해 담당자에게 복귀', 'Escort the explorer back') : localize('기록을 해독해 담당자에게 보고', 'Decode and report back') : localize(`${activeMission.targets[missionStep].name} · E로 조사`, `${activeMission.targets[missionStep].name} · E to inspect`)}</span><small>{Math.max(0, activeMission.targets.filter((target) => progress.questItems.includes(target.id)).length)}{localize(' / 3 현장 완료', ' / 3 sites complete')}</small></div>}
        <div className="tk-survival-hud"><div className="tk-health" aria-label={localize(`탐사 체력 ${context.hp}/4`, `Health ${context.hp}/4`)}>{[0, 1, 2, 3].map((hp) => <i key={hp} className={context.hp > hp ? 'is-filled' : ''} aria-hidden="true">♥</i>)}<span>{localize('체력', 'HP')}</span></div><div className="tk-stamina" role="progressbar" aria-label={localize("행동력", "Stamina")} aria-valuenow={Math.round(context.stamina)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${context.stamina}%` }} /></div><small>{localize('행동력 · 회피 후 회복', 'Stamina refills after dodging')}</small></div>
        {context.boss && <div className="tk-boss-hud"><span className={`tk-element-${context.boss.element}`}>{localize('봉인 수호자 · ', 'Guardian · ')}{{ fire: localize('화염', 'Fire'), water: localize('물결', 'Water'), electric: localize('번개', 'Lightning') }[context.boss.element]}</span><h2>{world.bosses[context.boss.rank || 0]}</h2><div role="progressbar" aria-label={localize("수호자 체력", "Guardian health")} aria-valuenow={context.boss.hp} aria-valuemin={0} aria-valuemax={context.boss.maxHp}><span style={{ width: `${context.boss.hp / context.boss.maxHp * 100}%` }} /></div></div>}
        {!loading && (context.boss || contextual) && <div className={`tk-context-prompt${context.boss ? ' tk-boss-prompt' : ''}`} role="status">{context.boss ? context.boss.phase === 'defeated' ? localize('수호자 격파 · 봉인 붕괴', 'Guardian defeated · Seal broken') : context.boss.phase === 'warning' ? localize('경고 영역 이탈 · 회피 / 미사일 충전', 'Dodge the warning zone / Charge missile') : context.boss.phase === 'vulnerable' ? localize('코어 노출 · 미사일 피해 증가', 'Core exposed · Fire now!') : localize('공격 진행 중 · 회피', 'Incoming attack · Dodge!') : nearest.type === 'jump' ? localize('상층 기록 · 점프로 회수', 'Jump to grab the treasure') : `${TYPE_LABELS[nearest.type]} · ${nearest.name}${nearest.type === 'boss' ? localize(` · 보물 ${nearest.required}개`, ` · Treasure ${nearest.required} `) : ''}`}</div>}
        {loading && <div className="tk-scene-loading" role="status"><div className="tk-loader-ring" /><p>{localize('균열 너머로 진입 중', 'Entering the rift')}</p><span>{world.name}</span></div>}
        {toast && <div className="tk-toast" role="status"><Relic small />{toast.message}</div>}
        {reward && <div key={reward.sequence} className={`tk-acquisition tk-acquisition-${reward.tier}`} role="status" aria-live="polite"><div className="tk-acquisition-rays" /><div className="tk-acquisition-emblem"><Relic /></div><span className="tk-acquisition-label">{reward.tier === 'kingdom' ? localize('백 개의 기억, 완전 회수', 'All 100 memories found') : reward.tier === 'guardian' ? localize('수호자의 봉인 해제', 'Seal broken') : reward.tier === 'chapter' ? localize('구역 탐사 완료', 'World complete') : localize('기록핵 확보', 'Treasure found')}</span><strong>{reward.name}</strong><div className="tk-acquisition-total"><b>+{reward.amount || 1}</b><span>{localize('보물 ', 'Treasure ')}<em>{reward.count}</em> / 100</span></div><small>{reward.decoded ? localize('새로운 왕국 기록이 해독됐다', 'New record decoded') : localize(`이 구역의 기록 ${reward.worldCount} / 25`, `World treasures ${reward.worldCount} / 25`)}</small></div>}
        {context.boss && context.boss.phase !== 'defeated' && <div className={`tk-weapon-hud${context.weapon?.latched ? ' is-fired' : ''}`}><span>{context.weapon?.latched ? localize('필살기 발사 · 손을 떼고 다시 충전', 'Super shot! Release to recharge') : localize('자동 조준 · 길게 눌러 필살기', 'Auto-aim · Hold for super shot')}</span><div role="progressbar" aria-label={localize("미사일 충전", "Charge missile")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((context.weapon?.charge || 0) / 1.35 * 100)}><i style={{ width: `${(context.weapon?.charge || 0) / 1.35 * 100}%` }} /></div></div>}
        <Controls bridge={bridge} actionLabel={actionLabel} actionable={actionable} boss={context.boss} jumpHint={!context.boss && nearest?.type === 'jump'} />
        <div className="tk-keyboard-note"><span>{localize('이동 ', 'Move ')}<kbd>WASD</kbd>{localize(' / 방향키', ' / Arrow keys')}</span><span>{localize('터치로 목적지 지정 · 길게 누르거나 드래그해 연속 이동', 'Tap to move · Hold or drag to keep walking')}</span></div>
        <div className={`tk-save-line${!saveOK ? ' tk-save-warning' : ''}`} role="status">{saveOK ? localize('자동 저장', 'Autosaved') : localize('저장 실패', 'Save failed')}{!saveOK && <button onClick={() => commit({ type: 'position', worldId: world.id, position: context.position })}>{localize('다시 저장', 'Retry')}</button>}{worldCount(progress, world.id) === 25 && <button onClick={returnToKingdom}>{localize('구역 기록 회수 완료 · 왕국으로 복귀', 'World complete · Return home')}</button>}</div>
      </div>
    </>}{modalContent}<span className="tk-sr-only">{localize('이안이의 보물찾기 잘하자. 네 세계의 보물 ', 'Ian’s Treasure Quest. Recover ')}{ALL_TREASURES.length}{localize('개를 회수해 왕국을 복원한다.', ' treasures across four worlds to restore the kingdom.')}</span>
  </main>
}
