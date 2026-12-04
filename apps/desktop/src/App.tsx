import { useEffect, useState } from 'react'
import { api, getToken, setToken } from './lib/api'
import type { Room, User, View } from './lib/types'
import AuthScreen from './features/auth/AuthScreen'
import ChatScreen from './features/chat/ChatScreen'
import { useChatStore } from './features/chat/useChatStore'
import FeedScreen from './features/feed/FeedScreen'
import HomeScreen from './features/home/HomeScreen'
import ProfileScreen from './features/profile/ProfileScreen'
import EditProfileScreen from './features/profile/EditProfileScreen'
import RoomDialog from './components/RoomDialog'
import TopBar from './components/TopBar'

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
  const chat = useChatStore(rooms)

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
    <div className="flex h-screen flex-col gap-4 bg-acero-900 p-4 text-[15px] leading-snug">
      <TopBar
        user={user}
        view={view}
        rooms={rooms}
        connected={chat.connected}
        go={setView}
        onNewRoom={() => setDialog('create')}
        onLogout={onLogout}
      />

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

      {view.name === 'home' && (
        <HomeScreen
          user={user}
          rooms={rooms}
          go={setView}
          onCreate={() => setDialog('create')}
          onJoin={() => setDialog('join')}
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
