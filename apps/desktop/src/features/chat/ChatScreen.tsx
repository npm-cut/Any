import { useEffect, useRef, useState } from 'react'
import Avatar from '../../components/Avatar'
import { fileUrl, upload } from '../../lib/api'
import type { ChatMessage, Room, User } from '../../lib/types'
import VoicePlayer, { formatClock } from './VoicePlayer'
import { MAX_VOICE_SECONDS, useVoiceRecorder } from './useVoiceRecorder'

type Props = {
  user: User
  room: Room
  messages: ChatMessage[]
  loadHistory: (roomId: string) => Promise<void>
  send: (roomId: string, body: string, replyToId?: string) => boolean
  inCall: boolean
  onCall: () => void
  onOptions: () => void
  onDelete: (messageId: string) => Promise<void>
  onReact: (messageId: string, emoji: string) => Promise<void>
}

const EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🔥', '🎉']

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
  onReact,
}: Props) {
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const scrolled = useRef(false)
  const voice = useVoiceRecorder()
  const [sending, setSending] = useState(false)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [pickerId, setPickerId] = useState<string | null>(null)
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)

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
    if (send(room.id, body, replyingTo?.id)) {
      setDraft('')
      setReplyingTo(null)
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

  // Texto corto para citar un mensaje
  const snippet = (m: { type: string; body: string }) =>
    m.type === 'VOICE' ? '🎤 Nota de voz' : m.type === 'FILE' ? `📎 ${m.body}` : m.body

  const replyButton = (m: ChatMessage) => (
    <button
      type="button"
      title="Responder"
      onClick={() => {
        setReplyingTo(m)
        setTimeout(() => inputRef.current?.focus(), 0)
      }}
      className="cursor-pointer rounded-full border-0 bg-transparent px-2 py-0.5 text-xs text-crema-2 opacity-0 hover:text-crema group-hover:opacity-100 focus:opacity-100"
    >
      ↩
    </button>
  )

  // Cita del mensaje al que se responde, dentro de la burbuja
  const quote = (m: ChatMessage) =>
    m.replyTo ? (
      <div className="mb-2 border-0 border-l-2 border-solid border-crema/40 pl-2 text-left text-xs text-crema-2">
        <div className="font-semibold">{m.replyTo.sender.displayName}</div>
        <div className="line-clamp-2 break-words">{snippet(m.replyTo)}</div>
      </div>
    ) : null

  function react(m: ChatMessage, emoji: string) {
    setPickerId(null)
    onReact(m.id, emoji).catch((e: Error) => setError(e.message))
  }

  // Boton para abrir el selector de emojis (aparece al pasar el raton por el mensaje)
  const reactButton = (m: ChatMessage) => (
    <button
      type="button"
      title="Reaccionar"
      onClick={() => setPickerId((p) => (p === m.id ? null : m.id))}
      className="cursor-pointer rounded-full border-0 bg-transparent px-2 py-0.5 text-xs text-crema-2 opacity-0 hover:text-crema group-hover:opacity-100 focus:opacity-100"
    >
      ☺ +
    </button>
  )

  // Selector de emojis y las reacciones que ya tiene el mensaje (con su conteo)
  const reactionBar = (m: ChatMessage, align: 'start' | 'end') => {
    const entries = Object.entries(m.reactions ?? {}).filter(([, ids]) => ids.length > 0)
    if (entries.length === 0 && pickerId !== m.id) return null
    return (
      <div
        className={`mt-1.5 flex flex-wrap items-center gap-1.5 ${align === 'end' ? 'justify-end' : ''}`}
      >
        {entries.map(([emoji, ids]) => {
          const mine = ids.includes(user.id)
          return (
            <button
              key={emoji}
              type="button"
              onClick={() => react(m, emoji)}
              title={mine ? 'Quitar mi reacción' : 'Reaccionar'}
              className={`flex h-7 cursor-pointer items-center gap-1 rounded-full border-0 px-2.5 text-sm text-crema ${
                mine ? 'bg-acero-500/60 ring-1 ring-acero-500' : 'bg-acero-700 hover:brightness-110'
              }`}
            >
              <span>{emoji}</span>
              <span className="text-xs font-semibold">{ids.length}</span>
            </button>
          )
        })}
        {pickerId === m.id && (
          <span className="flex items-center gap-0.5 rounded-full bg-acero-900 px-2 py-1">
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => react(m, emoji)}
                className="h-7 w-7 cursor-pointer rounded-full border-0 bg-transparent text-base hover:bg-acero-700"
              >
                {emoji}
              </button>
            ))}
          </span>
        )}
      </div>
    )
  }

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

  // Elegir una imagen o archivo y enviarlo a la sala
  async function sendFile(file: File | undefined) {
    if (!file) return
    if (file.size > 8 * 1024 * 1024) {
      setError('El archivo es muy grande (máximo 8 MB)')
      return
    }
    setError('')
    setSending(true)
    try {
      await upload(`/rooms/${room.id}/attachment`, file, file.name)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo enviar el archivo')
    } finally {
      setSending(false)
    }
  }

  const isImage = (key: string) => /\.(png|jpe?g|webp|gif)$/.test(key)

  const body = (m: ChatMessage) => {
    if (m.type === 'VOICE' && m.mediaUrl) {
      return <VoicePlayer mediaKey={m.mediaUrl} durationS={m.durationS} />
    }
    if (m.type === 'FILE' && m.mediaUrl) {
      const url = fileUrl(m.mediaUrl)
      if (isImage(m.mediaUrl)) {
        return (
          <button
            type="button"
            onClick={() => setPreview(url ?? null)}
            title={m.body}
            className="block cursor-zoom-in border-0 bg-transparent p-0"
          >
            <img src={url} alt={m.body} className="block max-h-72 max-w-full rounded-xl" />
          </button>
        )
      }
      return (
        <a
          href={`${url}&name=${encodeURIComponent(m.body)}`}
          download={m.body}
          className="flex items-center gap-3 text-crema no-underline hover:underline"
        >
          <span className="text-2xl">📄</span>
          <span className="min-w-0 break-all">
            <span className="block font-semibold">{m.body}</span>
            <span className="text-xs text-crema-2">Descargar</span>
          </span>
        </a>
      )
    }
    return m.body
  }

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
                  {replyButton(m)}
                  {reactButton(m)}
                  {deleteButton(m)}
                  <span>Tú · {time(m.createdAt)}</span>
                </div>
                <div className="whitespace-pre-wrap break-words rounded-[20px_20px_6px_20px] bg-acero-600 px-4 py-3 text-left">
                  {quote(m)}
                  {body(m)}
                </div>
                {reactionBar(m, 'end')}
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
                  {replyButton(m)}
                  {reactButton(m)}
                  {deleteButton(m)}
                </div>
                <div className="whitespace-pre-wrap break-words rounded-[6px_20px_20px_20px] bg-acero-700 px-4 py-3">
                  {quote(m)}
                  {body(m)}
                </div>
                {reactionBar(m, 'start')}
              </div>
            </div>
          ),
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div className="mx-7 mb-1 rounded-2xl bg-peligro/25 px-4 py-2 text-sm">{error}</div>
      )}
      {replyingTo && !voice.recording && (
        <div className="mx-7 mb-1 flex items-center gap-3 rounded-2xl bg-acero-700 px-4 py-2 text-sm">
          <span className="min-w-0 flex-1 truncate">
            <span className="font-semibold">Respondiendo a {replyingTo.sender.displayName}: </span>
            <span className="text-crema-2">{snippet(replyingTo)}</span>
          </span>
          <button
            type="button"
            onClick={() => setReplyingTo(null)}
            aria-label="Cancelar respuesta"
            className="cursor-pointer border-0 bg-transparent text-crema"
          >
            ✕
          </button>
        </div>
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
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={sending ? 'Enviando...' : `Escribe en ${room.name}...`}
            maxLength={2000}
            autoFocus
            className="h-[52px] flex-1 rounded-full border-0 bg-acero-700 px-6 text-[15px] text-crema outline-none focus:ring-2 focus:ring-acero-500"
          />
          <input
            ref={fileInput}
            type="file"
            hidden
            onChange={(e) => {
              void sendFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={sending}
            aria-label="Enviar imagen o archivo"
            title="Enviar imagen o archivo"
            className="h-[52px] w-[52px] cursor-pointer rounded-full border-0 bg-acero-700 text-xl hover:brightness-110 disabled:opacity-50"
          >
            📎
          </button>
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

      {preview && (
        <div
          onClick={() => setPreview(null)}
          className="fixed inset-0 z-20 flex cursor-zoom-out items-center justify-center bg-[#0B141D]/85 p-6"
        >
          <img src={preview} alt="Imagen" className="max-h-full max-w-full rounded-2xl" />
        </div>
      )}
    </section>
  )
}
