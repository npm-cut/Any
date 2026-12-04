import type { Room, User, View } from '../lib/types'
import Avatar from './Avatar'

type Props = {
  user: User
  view: View
  rooms: Room[]
  connected: boolean
  callRoomName?: string
  go: (v: View) => void
  onNewRoom: () => void
  onLogout: () => void
}

// Barra unica de toda la app: navegacion, salas y cuenta
export default function TopBar({
  user,
  view,
  rooms,
  connected,
  callRoomName,
  go,
  onNewRoom,
  onLogout,
}: Props) {
  const pill = (active: boolean) =>
    `flex h-10 flex-none cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border-0 px-4 text-sm font-semibold text-crema ${
      active ? 'bg-acero-600' : 'bg-acero-700 hover:brightness-110'
    }`

  return (
    <header className="flex h-16 flex-none items-center gap-3 rounded-[22px] bg-acero-800 pl-4 pr-3">
      <button
        onClick={() => go({ name: 'home' })}
        aria-label="Inicio"
        className="flex h-9 w-9 flex-none cursor-pointer items-center justify-center rounded-xl border-0 bg-acero-500 font-display text-lg font-bold text-[#0B141D]"
      >
        T
      </button>
      <button onClick={() => go({ name: 'home' })} className={pill(view.name === 'home')}>
        Inicio
      </button>
      <button onClick={() => go({ name: 'feed' })} className={pill(view.name === 'feed')}>
        Publicaciones
      </button>

      {callRoomName && (
        <button
          onClick={() => go({ name: 'call' })}
          className={`flex h-10 flex-none cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border-0 px-4 text-sm font-semibold text-[#0B141D] ${
            view.name === 'call' ? 'bg-[#9BDDB8]' : 'bg-[#7FC8A0] hover:brightness-110'
          }`}
        >
          📞 En llamada · {callRoomName}
        </button>
      )}

      <span className="mx-1 h-6 w-px flex-none bg-crema/20" />

      <nav className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto [scrollbar-width:none]">
        {rooms.map((r) => (
          <button
            key={r.id}
            onClick={() => go({ name: 'chat', roomId: r.id })}
            className={pill(view.name === 'chat' && view.roomId === r.id)}
          >
            <span className="h-2 w-2 rounded-full bg-crema" />
            {r.name}
          </button>
        ))}
        <button
          onClick={onNewRoom}
          aria-label="Crear o unirme a una sala"
          title="Crear o unirme a una sala"
          className="flex h-10 w-10 flex-none cursor-pointer items-center justify-center rounded-full border border-dashed border-crema/45 bg-transparent text-xl text-crema"
        >
          +
        </button>
      </nav>

      <span
        title={connected ? 'Conectado' : 'Reconectando...'}
        className={`h-2.5 w-2.5 flex-none rounded-full ${connected ? 'bg-[#7FC8A0]' : 'bg-peligro'}`}
      />
      <button
        onClick={onLogout}
        className="h-10 flex-none cursor-pointer rounded-full border-0 bg-acero-700 px-4 text-sm font-semibold text-crema hover:brightness-110"
      >
        Salir
      </button>
      <button
        onClick={() => go({ name: 'profile', username: user.username })}
        aria-label="Mi perfil"
        className="flex-none cursor-pointer rounded-full border-0 bg-transparent p-0"
      >
        <Avatar id={user.id} name={user.displayName} src={user.avatarUrl} size={44} />
      </button>
    </header>
  )
}
