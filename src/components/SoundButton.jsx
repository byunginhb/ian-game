import { localize } from '../lib/locale.js'

export function SpeakerIcon({ muted }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
      {muted ? <path d="m16 9.5 5 5m0-5-5 5" /> : <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />}
    </svg>
  )
}

export default function SoundButton({ muted, onToggle, className }) {
  return <button className={className} onClick={onToggle} aria-pressed={!muted} aria-label={localize('소리', 'Sound')}><SpeakerIcon muted={muted} /></button>
}
