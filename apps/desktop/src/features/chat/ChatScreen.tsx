import { useEffect, useRef, useState } from 'react'
import Avatar from '../../components/Avatar'
import type { ChatMessage, Room, User } from '../../lib/types'

type Props = {
  user: User
  room: Room
  messages: ChatMessage[]
  loadHistory: (roomId: string) => Promise<void>
  send: (roomId: string, body: string) => boolean
}

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })

// Una sala: encabezado, mensajes y caja de texto
export default function ChatScreen({ user, room, messages, loadHistory, send }: Props) {
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const scrolled = useRef(false)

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

  return (
    <section className="flex min-h-0 flex-1 flex-col rounded-[26px] bg-acero-800">
      <div className="flex items-center gap-4 px-7 pb-3.5 pt-[22px]">
        <div className="min-w-0 flex-1">
          <h1 className="m-0 truncate font-display text-[26px] font-bold tracking-tight">
            {room.name}
          </h1>
          <div className="truncate text-sm text-crema-2">
            {room.topic || 'Sin descripción'} · {room.memberCount}{' '}
            {room.memberCount === 1 ? 'persona' : 'personas'}
          </div>
        </div>
        <div className="flex -space-x-2">
          {room.members.map((m) => (
            <span key={m.id} className="rounded-full ring-2 ring-acero-800" title={m.displayName}>
              <Avatar id={m.id} name={m.displayName} size={32} />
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
            <div key={m.id} className="flex justify-end">
              <div className="max-w-[78%] text-right">
                <div className="mb-1 mr-1 text-[13px] font-semibold text-crema-2">
                  Tú · {time(m.createdAt)}
                </div>
                <div className="whitespace-pre-wrap break-words rounded-[20px_20px_6px_20px] bg-acero-600 px-4 py-3 text-left">
                  {m.body}
                </div>
              </div>
            </div>
          ) : (
            <div key={m.id} className="flex max-w-[78%] items-end gap-3">
              <Avatar id={m.sender.id} name={m.sender.displayName} />
              <div>
                <div className="mb-1 ml-1 text-[13px] font-semibold text-crema-2">
                  {m.sender.displayName} · {time(m.createdAt)}
                </div>
                <div className="whitespace-pre-wrap break-words rounded-[6px_20px_20px_20px] bg-acero-700 px-4 py-3">
                  {m.body}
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
      <form onSubmit={submit} className="flex items-center gap-3 px-7 pb-6 pt-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Escribe en ${room.name}...`}
          maxLength={2000}
          autoFocus
          className="h-[52px] flex-1 rounded-full border-0 bg-acero-700 px-6 text-[15px] text-crema outline-none focus:ring-2 focus:ring-acero-500"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="h-[52px] cursor-pointer rounded-full border-0 bg-acero-500 px-7 text-[15px] font-bold text-[#0B141D] hover:brightness-110 disabled:opacity-50"
        >
          Enviar
        </button>
      </form>
    </section>
  )
}
