import { useEffect, useState } from 'react'
import { api, getToken, setToken } from './lib/api'
import type { User, View } from './lib/types'
import AuthScreen from './features/auth/AuthScreen'
import ChatScreen from './features/chat/ChatScreen'
import FeedScreen from './features/feed/FeedScreen'
import ProfileScreen from './features/profile/ProfileScreen'
import EditProfileScreen from './features/profile/EditProfileScreen'

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [booting, setBooting] = useState(() => getToken() !== null)
  const [view, setView] = useState<View>({ name: 'chat' })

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
    setView({ name: 'chat' })
  }

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-acero-900 text-crema-2">
        Cargando...
      </div>
    )
  }

  if (!user) {
    return (
      <AuthScreen
        onAuth={(u) => {
          setUser(u)
          setView({ name: 'chat' })
        }}
      />
    )
  }

  switch (view.name) {
    case 'feed':
      return <FeedScreen user={user} go={setView} onLogout={logout} />
    case 'profile':
      return <ProfileScreen username={view.username} me={user} go={setView} onLogout={logout} />
    case 'edit':
      return <EditProfileScreen user={user} onSaved={setUser} go={setView} onLogout={logout} />
    default:
      return <ChatScreen user={user} go={setView} onLogout={logout} />
  }
}
