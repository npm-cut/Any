import { useEffect, useRef, useState } from 'react'
import { fileUrl } from '../../lib/api'

// Solo una nota suena a la vez
let playing: HTMLAudioElement | null = null

export function formatClock(total: number): string {
  const s = Math.max(0, Math.round(total))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

type Props = { mediaKey: string; durationS: number | null }

export default function VoicePlayer({ mediaKey, durationS }: Props) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const [failed, setFailed] = useState(false)
  const total = durationS ?? 0

  useEffect(
    () => () => {
      if (playing === audioRef.current) playing = null
    },
    [],
  )

  async function toggle() {
    const audio = audioRef.current
    if (!audio) return
    if (isPlaying) return audio.pause()
    if (playing && playing !== audio) playing.pause()
    playing = audio
    try {
      await audio.play()
    } catch {
      setFailed(true)
    }
  }

  function seek(e: React.MouseEvent<HTMLDivElement>) {
    const audio = audioRef.current
    if (!audio || total <= 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    audio.currentTime = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)) * total
    setCurrent(audio.currentTime)
  }

  const pct = total > 0 ? Math.min(100, (current / total) * 100) : 0

  return (
    <div className="flex w-[240px] items-center gap-3">
      <audio
        ref={audioRef}
        src={fileUrl(mediaKey)}
        preload="none"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false)
          setCurrent(0)
        }}
        onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
        onError={() => setFailed(true)}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
        className="flex h-9 w-9 flex-none cursor-pointer items-center justify-center rounded-full border-0 bg-crema text-sm text-acero-950"
      >
        {isPlaying ? '❚❚' : '▶'}
      </button>
      <div className="min-w-0 flex-1">
        <div onClick={seek} className="h-2 cursor-pointer rounded-full bg-crema/25">
          <div className="h-full rounded-full bg-crema" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-1 text-xs text-crema-2">
          {failed
            ? 'No se pudo reproducir'
            : `${formatClock(isPlaying || current > 0 ? current : total)} / ${formatClock(total)}`}
        </div>
      </div>
    </div>
  )
}
