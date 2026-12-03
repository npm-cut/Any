import { useEffect, useState } from 'react'
import { api, getToken, setToken } from './lib/api'
import type { User } from './lib/types'
import AuthScreen from './features/auth/AuthScreen'
import ChatScreen from './features/chat/ChatScreen'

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

  return user ? <ChatScreen user={user} onLogout={logout} /> : <AuthScreen onAuth={setUser} />
}
