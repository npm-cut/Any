import { useEffect, useRef, useState } from 'react'
import { ConnectionState, Room, RoomEvent, Track, type Participant } from 'livekit-client'
import Avatar from '../../components/Avatar'
import { ApiError, api } from '../../lib/api'
import type { User } from '../../lib/types'

type Props = {
  roomId: string
  roomName: string
  user: User
  announce: boolean
  hidden: boolean
  onLeave: () => void
}

type Status = 'connecting' | 'connected' | 'error'

function avatarOf(p: Participant): string | null {
  try {
    return (JSON.parse(p.metadata || '{}') as { avatarUrl?: string | null }).avatarUrl ?? null
  } catch {
    return null
  }
}

// Una persona en la llamada: su video si tiene la camara encendida, o su avatar
function Tile({ p, local }: { p: Participant; local: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const pub = p.getTrackPublication(Track.Source.Camera)
  const videoTrack = pub && !pub.isMuted ? pub.videoTrack : undefined

  useEffect(() => {
    const el = videoRef.current
    if (!el || !videoTrack) return
    videoTrack.attach(el)
    return () => {
      videoTrack.detach(el)
    }
  }, [videoTrack])

  return (
    <div
      className={`relative flex aspect-video items-center justify-center overflow-hidden rounded-3xl bg-acero-700 ${
        p.isSpeaking ? 'ring-4 ring-[#7FC8A0]' : ''
      }`}
    >
      {videoTrack ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`h-full w-full object-cover ${local ? '-scale-x-100' : ''}`}
        />
      ) : (
        <Avatar id={p.identity} name={p.name || '?'} src={avatarOf(p)} size={96} />
      )}
      <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-[#0B141D]/70 px-3 py-1 text-sm">
        {!p.isMicrophoneEnabled && <span title="Micrófono apagado">🔇</span>}
        {local ? 'Tú' : p.name || 'Invitado'}
      </div>
    </div>
  )
}

function friendlyError(e: unknown): string {
  if (e instanceof ApiError) return e.message
  const name = e instanceof DOMException ? e.name : ''
  if (name === 'NotAllowedError') return 'No hay permiso para usar el micrófono o la cámara.'
  if (name === 'NotFoundError') return 'No se encontró un micrófono o una cámara.'
  return 'No se pudo conectar a la llamada. Revisa tu conexión y la configuración de LiveKit.'
}

export default function CallView({ roomId, roomName, user, announce, hidden, onLeave }: Props) {
  const roomRef = useRef<Room | null>(null)
  const audioBox = useRef<HTMLDivElement>(null)
  const [, setTick] = useState(0)
  const [status, setStatus] = useState<Status>('connecting')
  const [error, setError] = useState('')
  const [warning, setWarning] = useState('')
  const [micOn, setMicOn] = useState(true)
  const [camOn, setCamOn] = useState(false)

  useEffect(() => {
    let cancelled = false
    const room = new Room({ adaptiveStream: true, dynacast: true })
    roomRef.current = room
    const refresh = () => setTick((t) => t + 1)

    const events = [
      RoomEvent.ParticipantConnected,
      RoomEvent.ParticipantDisconnected,
      RoomEvent.TrackMuted,
      RoomEvent.TrackUnmuted,
      RoomEvent.LocalTrackPublished,
      RoomEvent.LocalTrackUnpublished,
      RoomEvent.ActiveSpeakersChanged,
      RoomEvent.ConnectionStateChanged,
    ]
    for (const ev of events) room.on(ev, refresh)

    // El audio de los demas se reproduce en etiquetas <audio> ocultas (el propio no, para evitar eco)
    room.on(RoomEvent.TrackSubscribed, (track) => {
      if (track.kind === Track.Kind.Audio) audioBox.current?.appendChild(track.attach())
      refresh()
    })
    room.on(RoomEvent.TrackUnsubscribed, (track) => {
      track.detach().forEach((el) => el.remove())
      refresh()
    })
    room.on(RoomEvent.Disconnected, () => {
      if (!cancelled) onLeave()
    })

    ;(async () => {
      try {
        const { token, url } = await api<{ token: string; url: string }>(
          `/rooms/${roomId}/call-token`,
          {
            body: { announce },
          },
        )
        if (cancelled) return
        await room.connect(url, token)
        if (cancelled) return
        setStatus('connected')
        try {
          await room.localParticipant.setMicrophoneEnabled(true)
        } catch (e) {
          // Se puede escuchar aunque no haya microfono
          setMicOn(false)
          setWarning(friendlyError(e))
        }
        await room.startAudio().catch(() => undefined)
        refresh()
      } catch (e) {
        if (cancelled) return
        setError(friendlyError(e))
        setStatus('error')
      }
    })()

    return () => {
      cancelled = true
      void room.disconnect()
      roomRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId])

  async function toggleMic() {
    const room = roomRef.current
    if (!room) return
    const next = !micOn
    try {
      await room.localParticipant.setMicrophoneEnabled(next)
      setMicOn(next)
      setWarning('')
    } catch (e) {
      setWarning(friendlyError(e))
    }
  }

  async function toggleCam() {
    const room = roomRef.current
    if (!room) return
    const next = !camOn
    try {
      await room.localParticipant.setCameraEnabled(next)
      setCamOn(next)
      setWarning('')
    } catch (e) {
      setWarning(friendlyError(e))
    }
  }

  const room = roomRef.current
  const people: { p: Participant; local: boolean }[] = room
    ? [
        ...(room.state === ConnectionState.Connected
          ? [{ p: room.localParticipant as Participant, local: true }]
          : []),
        ...Array.from(room.remoteParticipants.values()).map((p) => ({
          p: p as Participant,
          local: false,
        })),
      ]
    : []

  const btn = (active: boolean) =>
    `flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border-0 text-xl hover:brightness-110 ${
      active ? 'bg-acero-600 text-crema' : 'bg-peligro text-crema'
    }`

  return (
    <section
      className={`${hidden ? 'hidden' : 'flex'} min-h-0 flex-1 flex-col rounded-[26px] bg-acero-800`}
    >
      <div ref={audioBox} className="hidden" />

      <div className="px-7 pb-3 pt-[22px]">
        <h1 className="m-0 truncate font-display text-[26px] font-bold tracking-tight">
          Llamada · {roomName}
        </h1>
        <div className="text-sm text-crema-2">
          {status === 'connecting' && 'Conectando...'}
          {status === 'connected' &&
            `${people.length} ${people.length === 1 ? 'persona' : 'personas'} en la llamada`}
          {status === 'error' && 'No se pudo conectar'}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-7 py-3">
        {status === 'error' ? (
          <div className="m-auto mt-10 max-w-md rounded-3xl bg-peligro/25 p-6 text-center">
            {error}
            <div className="mt-4">
              <button
                onClick={onLeave}
                className="h-11 cursor-pointer rounded-full border-0 bg-acero-700 px-6 font-semibold text-crema hover:brightness-110"
              >
                Volver
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-4">
            {people.map(({ p, local }) => (
              <Tile key={p.identity} p={p} local={local} />
            ))}
          </div>
        )}
        {status === 'connected' && people.length === 1 && (
          <p className="mt-6 text-center text-crema-2">Esperando a que alguien más se una...</p>
        )}
      </div>

      {warning && (
        <div className="mx-7 mb-2 rounded-2xl bg-peligro/25 px-4 py-2 text-sm">{warning}</div>
      )}
      <div className="flex items-center justify-center gap-4 pb-6 pt-2">
        <button
          onClick={toggleMic}
          aria-label={micOn ? 'Silenciar' : 'Activar micrófono'}
          className={btn(micOn)}
          disabled={status !== 'connected'}
        >
          {micOn ? '🎤' : '🔇'}
        </button>
        <button
          onClick={toggleCam}
          aria-label={camOn ? 'Apagar cámara' : 'Encender cámara'}
          className={btn(camOn)}
          disabled={status !== 'connected'}
        >
          🎥
        </button>
        <button
          onClick={onLeave}
          aria-label="Colgar"
          className="h-14 cursor-pointer rounded-full border-0 bg-peligro px-8 text-[15px] font-bold text-crema hover:brightness-110"
        >
          Colgar
        </button>
      </div>
      <span className="hidden">{user.id}</span>
    </section>
  )
}
