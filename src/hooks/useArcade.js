import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { mountStage } from '../lib/arcadeStage'

function load(key, parse) {
  let raw = {}
  try { raw = JSON.parse(localStorage.getItem(key)) ?? {} } catch { /* 저장을 못 읽으면 처음부터 논다. */ }
  return { ...parse(raw), muted: raw.muted === true }
}

export const readOldBest = (key) => {
  try { const value = Number(localStorage.getItem(key)); return Number.isInteger(value) && value > 0 ? value : 0 } catch { return 0 }
}
export const count = (value) => (Number.isInteger(value) && value > 0 ? value : 0)

/** 캔버스 무대, 소리, 저장을 한 번에 묶는다. createStage·createAudio·parse는 모듈 상수여야 한다. */
export function useArcade({ saveKey, parse, createStage, createAudio, onEvent }) {
  const hostRef = useRef(null), canvasRef = useRef(null), stageRef = useRef(null), audioRef = useRef(null)
  const [save, setSave] = useState(() => load(saveKey, parse))
  const saveRef = useRef(save)
  const handle = useEffectEvent(onEvent)

  useEffect(() => {
    const audio = createAudio(), stage = createStage()
    audio.setEnabled(!saveRef.current.muted)
    audioRef.current = audio; stageRef.current = stage
    const unmount = mountStage({ host: hostRef.current, canvas: canvasRef.current, stage, emit: (event) => handle(event) })
    return () => { unmount(); audio.dispose() }
  }, [createAudio, createStage])

  const keep = useCallback((patch) => {
    saveRef.current = { ...saveRef.current, ...patch }
    try { localStorage.setItem(saveKey, JSON.stringify(saveRef.current)) } catch { /* 저장 없이도 놀 수 있다. */ }
    setSave(saveRef.current)
  }, [saveKey])

  const play = useCallback((name, detail) => audioRef.current?.play(name, detail), [])
  const unlock = useCallback(() => audioRef.current?.unlock(), [])
  const toggleSound = useCallback(() => {
    const muted = !saveRef.current.muted
    audioRef.current.unlock(); audioRef.current.setEnabled(!muted)
    keep({ muted })
  }, [keep])

  return { hostRef, canvasRef, stageRef, save, saveRef, keep, play, unlock, toggleSound }
}
