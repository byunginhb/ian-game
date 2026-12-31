import { useCallback, useEffect, useState } from 'react'
import { createConquestAudio, playBattleSounds, readSoundPreference, SOUND_KEY } from '../lib/conquestAudio'
import { gameClock } from '../lib/gameClock'

/** scene: 'menu' | 'battle' | 'result' */
export default function useConquestAudio(scene, help) {
  const [audio] = useState(createConquestAudio)
  const [sound, setSound] = useState(() => {
    try { return readSoundPreference(window.localStorage) } catch { return true }
  })

  useEffect(() => () => audio.dispose(), [audio])
  useEffect(() => {
    audio.setEnabled(sound)
    try { localStorage.setItem(SOUND_KEY, sound ? 'on' : 'off') } catch { /* Sound preferences are optional. */ }
  }, [audio, sound])
  useEffect(() => {
    const sync = () => audio.setScene(scene, help || gameClock.isPaused())
    sync()
    return gameClock.subscribe(sync)
  }, [audio, scene, help])
  // 전장은 React를 거치지 않고 규칙의 앞뒤 상태를 바로 알려 준다.
  const observe = useCallback((previous, world) => playBattleSounds(audio, previous, world, gameClock.isPaused()), [audio])

  return {
    sound, observe,
    toggleSound() {
      audio.setEnabled(!sound)
      if (!sound) { audio.unlock(); audio.play('select') }
      setSound(!sound)
    },
    play(event, faction) { audio.unlock(); audio.play(event, faction) },
    start() {
      // Start in the gesture itself for mobile autoplay rules and clear the old round's music.
      audio.setScene('menu')
      audio.unlock()
      audio.setScene('battle')
      audio.play('start')
    },
    unlock: audio.unlock,
  }
}
