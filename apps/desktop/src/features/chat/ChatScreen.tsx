import { useEffect, useRef, useState } from 'react'
import Avatar from '../../components/Avatar'
import { upload } from '../../lib/api'
import type { ChatMessage, Room, User } from '../../lib/types'
import VoicePlayer, { formatClock } from './VoicePlayer'
import { MAX_VOICE_SECONDS, useVoiceRecorder } from './useVoiceRecorder'

type Props = {
  user: User
  room: Room
  messages: ChatMessage[]
  loadHistory: (roomId: string) => Promise<void>
  send: (roomId: string, body: string) => boolean
  inCall: boolean
  onCall: () => void
  onOptions: () => void
  onDelete: (messageId: string) => Promise<void>
}

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })

// Una sala: encabezado, mensajes y caja de texto
export default function ChatScreen({
  user,
  room,
  messages,
  loadHistory,
  send,
  inCall,
  onCall,
  onOptions,
  onDelete,
}: Props) {
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const scrolled = useRef(false)
  const voice = useVoiceRecorder()
  const [sending, setSending] = useState(false)
  const [confirmId, setConfirmId] = useState<string | null>(null)

  useEffect(() => {
    loadHistory(room.id).catch((e: Error) => setError(e.message))
  }, [room.id, loadHistory])

  // La primera vez baja de golpe al ultimo mensaje; despues, suave
  useEffect(() => {
    if (messages.length === 0) return
    bottomRef.current?.scrollIntoView({ behavior: scrolled.current ? 'smooth' : 'auto' })
    scrolled.current = true
  }, [messages.length])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const body = draft.trim()
    if (!body) return
    if (send(room.id, body)) {
      setDraft('')
      setError('')
    } else {
      setError('Sin conexión con el servidor. Reintentando...')
    }
  }

  async function startRecording() {
    setError('')
    try {
      await voice.start()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo iniciar la grabación.')
    }
  }

  async function sendRecording() {
    const clip = await voice.stop()
    if (!clip) return
    setSending(true)
    try {
      // El servidor guarda el audio y lo reenvia a la sala (llega por el WebSocket)
      await upload(`/rooms/${room.id}/voice-note?durationS=${clip.seconds}`, clip.blob, 'nota.webm')
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo enviar la nota de voz')
    } finally {
      setSending(false)
    }
  }

  // Al llegar al maximo se envia sola
  useEffect(() => {
    if (voice.recording && voice.seconds >= MAX_VOICE_SECONDS) void sendRecording()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice.seconds, voice.recording])

  // Quien escribio el mensaje o creo la sala puede borrarlo (pide confirmar con un segundo clic)
  const deleteButton = (m: ChatMessage) => {
    if (m.senderId !== user.id && room.ownerId !== user.id) return null
    const sure = confirmId === m.id
    return (
      <button
        type="button"
        title={sure ? 'Confirmar' : 'Borrar mensaje'}
        onClick={() => {
          if (!sure) {
            setConfirmId(m.id)
            return
          }
          setConfirmId(null)
          onDelete(m.id).catch((e: Error) => setError(e.message))
        }}
        onBlur={() => setConfirmId((c) => (c === m.id ? null : c))}
        className={`cursor-pointer rounded-full border-0 px-2 py-0.5 text-xs ${
          sure
            ? 'bg-peligro font-bold text-crema'
            : 'bg-transparent text-crema-2 opacity-0 hover:text-crema group-hover:opacity-100 focus:opacity-100'
        }`}
      >
        {sure ? '¿Borrar?' : '🗑'}
      </button>
    )
  }

  const body = (m: ChatMessage) =>
    m.type === 'VOICE' && m.mediaUrl ? (
      <VoicePlayer mediaKey={m.mediaUrl} durationS={m.durationS} />
    ) : (
      m.body
    )

  return (
    <section className="flex min-h-0 flex-1 flex-col rounded-[26px] bg-acero-800">
      <div className="flex items-center gap-4 px-7 pb-3.5 pt-[22px]">
        <div className="min-w-0 flex-1">
          <h1 className="m-0 truncate font-display text-[26px] font-bold tracking-tight">
            {room.isPrivate && <span title="Sala privada">🔒 </span>}
            {room.name}
          </h1>
          <div className="truncate text-sm text-crema-2">
            {room.topic || 'Sin descripción'} · {room.memberCount}{' '}
            {room.memberCount === 1 ? 'persona' : 'personas'}
          </div>
        </div>
        <button
          onClick={onOptions}
          title="Opciones de la sala"
          className="h-10 flex-none cursor-pointer rounded-full border-0 bg-acero-700 px-5 text-sm font-semibold text-crema hover:brightness-110"
        >
          ⚙ Opciones
        </button>
        <button
          onClick={onCall}
          className={`h-10 flex-none cursor-pointer rounded-full border-0 px-5 text-sm font-bold hover:brightness-110 ${
            inCall ? 'bg-[#7FC8A0] text-[#0B141D]' : 'bg-acero-600 text-crema'
          }`}
        >
          {inCall ? '📞 Volver a la llamada' : '📞 Llamar'}
        </button>
        <div className="flex -space-x-2">
          {room.members.map((m) => (
            <span key={m.id} className="rounded-full ring-2 ring-acero-800" title={m.displayName}>
              <Avatar id={m.id} name={m.displayName} src={m.avatarUrl} size={32} />
            </span>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-7 py-4">
        {messages.length === 0 && (
          <div className="m-auto text-center text-crema-2">
            Todavía no hay mensajes. ¡Escribe el primero!
          </div>
        )}
        {messages.map((m) =>
          m.senderId === user.id ? (
            <div key={m.id} className="group flex justify-end">
              <div className="max-w-[78%] text-right">
                <div className="mb-1 mr-1 flex items-center justify-end gap-2 text-[13px] font-semibold text-crema-2">
                  {deleteButton(m)}
                  <span>Tú · {time(m.createdAt)}</span>
                </div>
                <div className="whitespace-pre-wrap break-words rounded-[20px_20px_6px_20px] bg-acero-600 px-4 py-3 text-left">
                  {body(m)}
                </div>
              </div>
            </div>
          ) : (
            <div key={m.id} className="group flex max-w-[78%] items-end gap-3">
              <Avatar id={m.sender.id} name={m.sender.displayName} src={m.sender.avatarUrl} />
              <div>
                <div className="mb-1 ml-1 flex items-center gap-2 text-[13px] font-semibold text-crema-2">
                  <span>
                    {m.sender.displayName} · {time(m.createdAt)}
                  </span>
                  {deleteButton(m)}
                </div>
                <div className="whitespace-pre-wrap break-words rounded-[6px_20px_20px_20px] bg-acero-700 px-4 py-3">
                  {body(m)}
                </div>
              </div>
            </div>
          ),
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div className="mx-7 mb-1 rounded-2xl bg-peligro/25 px-4 py-2 text-sm">{error}</div>
      )}
      {voice.recording ? (
        <div className="flex items-center gap-3 px-7 pb-6 pt-2">
          <div className="flex h-[52px] flex-1 items-center gap-3 rounded-full bg-acero-700 px-6">
            <span className="h-3 w-3 animate-pulse rounded-full bg-peligro" />
            <span className="font-semibold">Grabando {formatClock(voice.seconds)}</span>
            <span className="text-sm text-crema-2">máx. {formatClock(MAX_VOICE_SECONDS)}</span>
          </div>
          <button
            type="button"
            onClick={voice.cancel}
            className="h-[52px] cursor-pointer rounded-full border-0 bg-acero-700 px-6 text-[15px] font-semibold text-crema hover:brightness-110"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={sendRecording}
            className="h-[52px] cursor-pointer rounded-full border-0 bg-acero-500 px-7 text-[15px] font-bold text-[#0B141D] hover:brightness-110"
          >
            Enviar
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex items-center gap-3 px-7 pb-6 pt-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={sending ? 'Enviando nota de voz...' : `Escribe en ${room.name}...`}
            maxLength={2000}
            autoFocus
            className="h-[52px] flex-1 rounded-full border-0 bg-acero-700 px-6 text-[15px] text-crema outline-none focus:ring-2 focus:ring-acero-500"
          />
          <button
            type="button"
            onClick={startRecording}
            disabled={sending}
            aria-label="Grabar nota de voz"
            title="Grabar nota de voz"
            className="h-[52px] w-[52px] cursor-pointer rounded-full border-0 bg-acero-700 text-xl hover:brightness-110 disabled:opacity-50"
          >
            🎤
          </button>
          <button
            type="submit"
            disabled={!draft.trim()}
            className="h-[52px] cursor-pointer rounded-full border-0 bg-acero-500 px-7 text-[15px] font-bold text-[#0B141D] hover:brightness-110 disabled:opacity-50"
          >
            Enviar
          </button>
        </form>
      )}
    </section>
  )
}
