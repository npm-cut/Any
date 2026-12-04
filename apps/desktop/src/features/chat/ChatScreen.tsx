import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../../lib/api'
import { avatarColor, initial } from '../../lib/avatar'
import type { ChatMessage, Room, User, View } from '../../lib/types'
import { useChatSocket } from './useChatSocket'

type Props = { user: User; onLogout: () => void; go: (v: View) => void }

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })

function Avatar({ id, name, size = 36 }: { id: string; name: string; size?: number }) {
  return (
    <span
      className="flex flex-none items-center justify-center rounded-full font-bold text-[#0B141D]"
      style={{ width: size, height: size, background: avatarColor(id), fontSize: size * 0.4 }}
    >
      {initial(name)}
    </span>
  )
}

export default function ChatScreen({ user, onLogout, go }: Props) {
  const [rooms, setRooms] = useState<Room[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Record<string, ChatMessage[]>>({})
  const [draft, setDraft] = useState('')
  const [panel, setPanel] = useState<'none' | 'create' | 'join'>('none')
  const [allRooms, setAllRooms] = useState<Room[]>([])
  const [newName, setNewName] = useState('')
  const [newTopic, setNewTopic] = useState('')
  const [error, setError] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const loadedRef = useRef(new Set<string>())

  // Agrega un mensaje a su sala sin duplicarlo
  const addMessage = useCallback((m: ChatMessage) => {
    setMessages((prev) => {
      const list = prev[m.roomId] ?? []
      if (list.some((x) => x.id === m.id)) return prev
      return { ...prev, [m.roomId]: [...list, m] }
    })
  }, [])

  const { connected, send } = useChatSocket(
    rooms.map((r) => r.id),
    addMessage,
  )

  // Cargar mis salas al entrar
  useEffect(() => {
    api<Room[]>('/rooms')
      .then((list) => {
        setRooms(list)
        if (list.length > 0) setActiveId(list[0].id)
      })
      .catch((e: Error) => setError(e.message))
  }, [])

  // Cargar el historial la primera vez que se abre una sala
  useEffect(() => {
    if (!activeId || loadedRef.current.has(activeId)) return
    loadedRef.current.add(activeId)
    api<ChatMessage[]>(`/rooms/${activeId}/messages`)
      .then((history) => {
        setMessages((prev) => {
          const live = prev[activeId] ?? []
          const ids = new Set(history.map((h) => h.id))
          return { ...prev, [activeId]: [...history, ...live.filter((m) => !ids.has(m.id))] }
        })
      })
      .catch((e: Error) => setError(e.message))
  }, [activeId])

  const current = messages[activeId ?? ''] ?? []
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [current.length, activeId])

  const active = rooms.find((r) => r.id === activeId) ?? null

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const body = draft.trim()
    if (!body || !activeId) return
    if (send(activeId, body)) setDraft('')
    else setError('Sin conexion con el servidor. Reintentando...')
  }

  async function createRoom(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const room = await api<Room>('/rooms', {
        body: { name: newName.trim(), topic: newTopic.trim() || undefined },
      })
      setRooms((prev) => [...prev, room])
      setActiveId(room.id)
      setNewName('')
      setNewTopic('')
      setPanel('none')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la sala')
    }
  }

  async function openJoin() {
    setPanel('join')
    try {
      setAllRooms(await api<Room[]>('/rooms/all'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar las salas')
    }
  }

  async function joinRoom(room: Room) {
    try {
      await api<Room>(`/rooms/${room.id}/join`, { body: {} })
      setRooms((prev) => (prev.some((r) => r.id === room.id) ? prev : [...prev, room]))
      setActiveId(room.id)
      setPanel('none')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo entrar a la sala')
    }
  }

  const joinable = allRooms.filter((r) => !rooms.some((m) => m.id === r.id))

  return (
    <div className="flex h-screen flex-col gap-4 bg-acero-900 p-4 text-[15px] leading-snug">
      {/* Barra superior con las salas */}
      <header className="flex h-16 flex-none items-center gap-4 rounded-[22px] bg-acero-800 pl-4 pr-3">
        <div className="flex items-center gap-2.5 font-display text-lg font-bold">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-acero-500 text-[#0B141D]">
            T
          </span>
        </div>
        <nav className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
          {rooms.map((r) => (
            <button
              key={r.id}
              onClick={() => setActiveId(r.id)}
              className={`flex h-10 flex-none cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border-0 px-4 text-sm font-semibold text-crema ${
                r.id === activeId ? 'bg-acero-600' : 'bg-acero-700 hover:brightness-110'
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-crema" />
              {r.name}
            </button>
          ))}
          <button
            onClick={() => setPanel('create')}
            aria-label="Crear sala"
            className="flex h-10 w-10 flex-none cursor-pointer items-center justify-center rounded-full border border-dashed border-crema/45 bg-transparent text-xl text-crema"
          >
            +
          </button>
          <button
            onClick={openJoin}
            className="h-10 flex-none cursor-pointer rounded-full border border-acero-500 bg-transparent px-4 text-sm font-semibold text-crema"
          >
            Unirme a una sala
          </button>
        </nav>
        <span
          title={connected ? 'Conectado' : 'Reconectando...'}
          className={`h-2.5 w-2.5 flex-none rounded-full ${connected ? 'bg-[#7FC8A0]' : 'bg-peligro'}`}
        />
        <button
          onClick={() => go({ name: 'feed' })}
          className="h-10 cursor-pointer rounded-full border-0 bg-acero-700 px-4 text-sm font-semibold text-crema hover:brightness-110"
        >
          Publicaciones
        </button>
        <button
          onClick={onLogout}
          className="h-10 cursor-pointer rounded-full border-0 bg-acero-700 px-4 text-sm font-semibold text-crema hover:brightness-110"
        >
          Salir
        </button>
        <button
          onClick={() => go({ name: 'profile', username: user.username })}
          aria-label="Mi perfil"
          className="cursor-pointer rounded-full border-0 bg-transparent p-0"
        >
          <Avatar id={user.id} name={user.displayName} size={44} />
        </button>
      </header>

      {error && (
        <div className="flex items-center justify-between rounded-2xl bg-peligro/25 px-4 py-2.5 text-sm">
          {error}
          <button
            onClick={() => setError('')}
            className="cursor-pointer border-0 bg-transparent text-crema"
          >
            ✕
          </button>
        </div>
      )}

      {/* Conversacion */}
      <section className="flex min-h-0 flex-1 flex-col rounded-[26px] bg-acero-800">
        {active ? (
          <>
            <div className="px-7 pb-3.5 pt-[22px]">
              <h1 className="m-0 font-display text-[26px] font-bold tracking-tight">{active.name}</h1>
              <div className="text-sm text-crema-2">{active.topic || 'Sin descripción'}</div>
            </div>

            <div className="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-7 py-4">
              {current.length === 0 && (
                <div className="m-auto text-center text-crema-2">
                  Todavía no hay mensajes. ¡Escribe el primero!
                </div>
              )}
              {current.map((m) => {
                const mine = m.senderId === user.id
                return mine ? (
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
                )
              })}
              <div ref={bottomRef} />
            </div>

            <form onSubmit={submit} className="flex items-center gap-3 px-7 pb-6 pt-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={`Escribe en ${active.name}...`}
                maxLength={2000}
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
          </>
        ) : (
          <div className="m-auto max-w-sm text-center">
            <h1 className="font-display text-3xl font-bold">Hola, {user.displayName}</h1>
            <p className="mt-2 text-crema-2">
              Aún no estás en ninguna sala. Crea una con el botón + o únete a una existente.
            </p>
          </div>
        )}
      </section>

      {/* Ventanas: crear sala / unirse */}
      {panel !== 'none' && (
        <div
          className="fixed inset-0 z-10 flex items-center justify-center bg-[#0B141D]/70 p-5"
          onClick={() => setPanel('none')}
        >
          <div
            className="w-full max-w-[420px] rounded-[26px] bg-acero-950 p-7"
            onClick={(e) => e.stopPropagation()}
          >
            {panel === 'create' ? (
              <form onSubmit={createRoom} className="flex flex-col gap-4">
                <h2 className="m-0 font-display text-2xl font-bold">Nueva sala</h2>
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nombre de la sala"
                  required
                  maxLength={40}
                  autoFocus
                  className="h-12 rounded-full border-0 bg-acero-800 px-5 text-crema outline-none focus:ring-2 focus:ring-acero-500"
                />
                <input
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  placeholder="De qué trata (opcional)"
                  maxLength={120}
                  className="h-12 rounded-full border-0 bg-acero-800 px-5 text-crema outline-none focus:ring-2 focus:ring-acero-500"
                />
                <button
                  type="submit"
                  className="h-12 cursor-pointer rounded-full border-0 bg-acero-600 font-bold text-crema hover:brightness-110"
                >
                  Crear sala
                </button>
              </form>
            ) : (
              <div className="flex flex-col gap-3">
                <h2 className="m-0 font-display text-2xl font-bold">Unirme a una sala</h2>
                {joinable.length === 0 && (
                  <p className="text-crema-2">No hay otras salas disponibles por ahora.</p>
                )}
                {joinable.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => joinRoom(r)}
                    className="flex cursor-pointer flex-col items-start rounded-2xl border-0 bg-acero-800 px-5 py-3 text-left text-crema hover:brightness-110"
                  >
                    <span className="font-semibold">{r.name}</span>
                    <span className="text-sm text-crema-2">{r.topic || 'Sin descripción'}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
