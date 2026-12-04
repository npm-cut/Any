import { useEffect, useRef, useState } from 'react'
import { api, getToken, setToken } from './lib/api'
import type { Room, User, View } from './lib/types'
import AuthScreen from './features/auth/AuthScreen'
import ChatScreen from './features/chat/ChatScreen'
import { useChatStore } from './features/chat/useChatStore'
import FeedScreen from './features/feed/FeedScreen'
import HomeScreen from './features/home/HomeScreen'
import ProfileScreen from './features/profile/ProfileScreen'
import EditProfileScreen from './features/profile/EditProfileScreen'
import CallView from './features/call/CallView'
import RoomDialog from './components/RoomDialog'
import RoomSettings from './components/RoomSettings'
import Sidebar from './components/Sidebar'

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [booting, setBooting] = useState(() => getToken() !== null)

  // Si ya hay una sesion guardada, se recupera al abrir la app
  useEffect(() => {
    if (!getToken()) return
    api<User>('/me')
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setBooting(false))
  }, [])

  function logout() {
    setToken(null)
    setUser(null)
  }

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-acero-900 text-crema-2">
        Cargando...
      </div>
    )
  }

  if (!user) return <AuthScreen onAuth={setUser} />

  return <Shell user={user} onUserChange={setUser} onLogout={logout} />
}

type ShellProps = { user: User; onUserChange: (u: User) => void; onLogout: () => void }

// Todo lo que se ve con la sesion iniciada: barra unica + la pantalla actual
function Shell({ user, onUserChange, onLogout }: ShellProps) {
  const [view, setView] = useState<View>({ name: 'home' })
  const [rooms, setRooms] = useState<Room[]>([])
  const [dialog, setDialog] = useState<'none' | 'create' | 'join'>('none')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [call, setCall] = useState<{ roomId: string; announce: boolean } | null>(null)
  const [unread, setUnread] = useState<Record<string, number>>({})
  const [incoming, setIncoming] = useState<{ roomId: string; name: string } | null>(null)
  const callRef = useRef(call)
  callRef.current = call
  const viewRef = useRef(view)
  viewRef.current = view
  const roomsRef = useRef(rooms)
  roomsRef.current = rooms
  // La sala ya no es mia (la eliminaron, me expulsaron o sali): se quita y se vuelve al inicio
  function roomGone(roomId: string, message: string) {
    // Primero se cierra todo lo que usa la sala y se vuelve al inicio...
    setSettingsOpen(false)
    setIncoming((i) => (i?.roomId === roomId ? null : i))
    if (callRef.current?.roomId === roomId) setCall(null)
    setView((v) =>
      (v.name === 'chat' && v.roomId === roomId) ||
      (v.name === 'call' && callRef.current?.roomId === roomId)
        ? { name: 'home' }
        : v,
    )
    setNotice(message)
    // ...y la sala se quita de la lista en un segundo paso, ya sin pantalla que la muestre
    setTimeout(() => setRooms((prev) => prev.filter((r) => r.id !== roomId)), 0)
  }

  function refreshRooms() {
    api<Room[]>('/rooms')
      .then(setRooms)
      .catch(() => undefined)
  }

  const chat = useChatStore(
    rooms,
    (c) => {
      // Aviso de que alguien inicio una llamada (no si fui yo ni si ya estoy en ella)
      if (c.by.id === user.id || callRef.current?.roomId === c.roomId) return
      setIncoming({ roomId: c.roomId, name: c.by.displayName })
    },
    (e) => {
      if (e.type === 'room-deleted') roomGone(e.roomId, 'La sala fue eliminada')
      else if (e.type === 'member-removed' && e.userId === user.id)
        roomGone(e.roomId, 'Ya no estás en esa sala')
      else refreshRooms()
    },
    (m) => {
      if (m.senderId === user.id) return
      const v = viewRef.current
      const watching = v.name === 'chat' && v.roomId === m.roomId && document.hasFocus()
      if (watching) return
      setUnread((u) => ({ ...u, [m.roomId]: (u[m.roomId] ?? 0) + 1 }))
      if (!document.hasFocus() && typeof Notification !== 'undefined') {
        const roomName = roomsRef.current.find((r) => r.id === m.roomId)?.name ?? 'Any'
        const n = new Notification(`${m.sender.displayName} · ${roomName}`, {
          body:
            m.type === 'VOICE'
              ? '🎤 Nota de voz'
              : m.type === 'FILE'
                ? `📎 ${m.body}`
                : m.body.slice(0, 120),
          silent: false,
        })
        n.onclick = () => {
          window.focus()
          setView({ name: 'chat', roomId: m.roomId })
        }
      }
    },
  )

  // Al entrar a una sala (o volver a la ventana estando en ella) sus no leidos se limpian
  const currentRoomId = view.name === 'chat' ? view.roomId : null
  useEffect(() => {
    if (!currentRoomId) return
    const clear = () =>
      setUnread((u) => {
        if (!u[currentRoomId]) return u
        const rest = { ...u }
        delete rest[currentRoomId]
        return rest
      })
    clear()
    window.addEventListener('focus', clear)
    return () => window.removeEventListener('focus', clear)
  }, [currentRoomId])

  // El titulo de la ventana muestra cuantos mensajes sin leer hay
  const totalUnread = Object.values(unread).reduce((a, b) => a + b, 0)
  useEffect(() => {
    document.title = totalUnread > 0 ? `(${totalUnread}) Any` : 'Any'
  }, [totalUnread])

  // El aviso desaparece solo despues de un minuto
  useEffect(() => {
    if (!incoming) return
    const t = setTimeout(() => setIncoming(null), 60_000)
    return () => clearTimeout(t)
  }, [incoming])

  function startCall(roomId: string, announce: boolean) {
    setIncoming(null)
    setCall((prev) => (prev?.roomId === roomId ? prev : { roomId, announce }))
    setView({ name: 'call' })
  }

  const callRoom = call ? rooms.find((r) => r.id === call.roomId) : undefined

  useEffect(() => {
    api<Room[]>('/rooms')
      .then(setRooms)
      .catch((e: Error) => setError(e.message))
  }, [])

  function roomDone(room: Room) {
    setRooms((prev) => (prev.some((r) => r.id === room.id) ? prev : [...prev, room]))
    setDialog('none')
    setView({ name: 'chat', roomId: room.id })
  }

  const room = view.name === 'chat' ? rooms.find((r) => r.id === view.roomId) : undefined

  return (
    <div className="flex h-screen gap-4 bg-acero-900 p-4 text-[15px] leading-snug">
      <Sidebar
        user={user}
        view={view}
        rooms={rooms}
        unread={unread}
        connected={chat.connected}
        callRoomName={callRoom?.name}
        go={setView}
        onNewRoom={() => setDialog('create')}
        onLogout={onLogout}
      />

      <main className="flex min-w-0 flex-1 flex-col gap-4">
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

        {notice && (
          <div className="flex items-center justify-between rounded-2xl bg-acero-600 px-4 py-2.5 text-sm">
            {notice}
            <button
              onClick={() => setNotice('')}
              className="cursor-pointer border-0 bg-transparent text-crema"
            >
              ✕
            </button>
          </div>
        )}

        {incoming && (
          <div className="flex items-center gap-3 rounded-2xl bg-acero-600 px-4 py-2.5 text-sm">
            <span className="flex-1">
              📞 {incoming.name} inició una llamada en{' '}
              {rooms.find((r) => r.id === incoming.roomId)?.name ?? 'una sala'}
            </span>
            <button
              onClick={() => startCall(incoming.roomId, false)}
              className="h-9 cursor-pointer rounded-full border-0 bg-[#7FC8A0] px-5 font-bold text-[#0B141D] hover:brightness-110"
            >
              Unirme
            </button>
            <button
              onClick={() => setIncoming(null)}
              className="h-9 cursor-pointer rounded-full border-0 bg-acero-700 px-4 font-semibold text-crema hover:brightness-110"
            >
              Ignorar
            </button>
          </div>
        )}

        <div
          key={view.name === 'chat' ? `chat-${view.roomId}` : view.name}
          className="flex min-h-0 flex-1 flex-col gap-4"
        >
          {view.name === 'home' && (
            <HomeScreen
              user={user}
              rooms={rooms}
              go={setView}
              onCreate={() => setDialog('create')}
              onJoin={() => setDialog('join')}
              online={chat.online}
            />
          )}
          {view.name === 'chat' && room && (
            <ChatScreen
              key={room.id}
              user={user}
              room={room}
              messages={chat.messages[room.id] ?? []}
              loadHistory={chat.loadHistory}
              send={chat.send}
              inCall={call?.roomId === room.id}
              onCall={() => startCall(room.id, true)}
              onOptions={() => setSettingsOpen(true)}
              onReact={async (messageId, emoji) => {
                await api(`/rooms/${room.id}/messages/${messageId}/reactions`, { body: { emoji } })
              }}
              onDelete={async (messageId) => {
                await api(`/rooms/${room.id}/messages/${messageId}`, { method: 'DELETE' })
              }}
            />
          )}
          {view.name === 'chat' && !room && (
            <div className="m-auto text-crema-2">Esa sala ya no está disponible.</div>
          )}
          {view.name === 'feed' && <FeedScreen user={user} go={setView} />}
          {view.name === 'profile' && (
            <ProfileScreen key={view.username} username={view.username} go={setView} />
          )}
          {view.name === 'edit' && (
            <EditProfileScreen user={user} onSaved={onUserChange} go={setView} />
          )}
        </div>

        {call && callRoom && (
          <CallView
            key={call.roomId}
            roomId={call.roomId}
            roomName={callRoom.name}
            user={user}
            announce={call.announce}
            hidden={view.name !== 'call'}
            onLeave={() => {
              setCall(null)
              setView((v) => (v.name === 'call' ? { name: 'home' } : v))
            }}
          />
        )}
      </main>

      {settingsOpen && room && (
        <RoomSettings
          key={room.id}
          room={room}
          user={user}
          onClose={() => setSettingsOpen(false)}
          onUpdated={(updated) =>
            setRooms((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
          }
          online={chat.online}
          onGone={roomGone}
        />
      )}

      {dialog !== 'none' && (
        <RoomDialog
          initialMode={dialog}
          myRooms={rooms}
          onClose={() => setDialog('none')}
          onDone={roomDone}
        />
      )}
    </div>
  )
}
