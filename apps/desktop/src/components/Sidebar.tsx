import type { Room, User, View } from '../lib/types'
import Avatar from './Avatar'

type Props = {
  user: User
  view: View
  rooms: Room[]
  unread: Record<string, number>
  connected: boolean
  callRoomName?: string
  go: (v: View) => void
  onNewRoom: () => void
  onLogout: () => void
}

// Barra lateral de toda la app: navegacion, salas y cuenta
export default function Sidebar({
  user,
  view,
  rooms,
  unread,
  connected,
  callRoomName,
  go,
  onNewRoom,
  onLogout,
}: Props) {
  const item = (active: boolean) =>
    `flex h-10 w-full cursor-pointer items-center gap-3 rounded-2xl border-0 px-3 text-left text-sm font-semibold text-crema ${
      active ? 'bg-acero-600' : 'bg-transparent hover:bg-acero-700'
    }`

  return (
    <aside className="flex w-[250px] flex-none flex-col gap-4 rounded-[22px] bg-acero-800 p-3">
      <button
        onClick={() => go({ name: 'home' })}
        aria-label="Inicio"
        className="flex cursor-pointer items-center gap-3 border-0 bg-transparent px-2 pt-1 text-crema"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-acero-500 font-display text-lg font-bold text-[#0B141D]">
          A
        </span>
        <span className="font-display text-xl font-bold tracking-tight">Any</span>
      </button>

      <nav className="flex flex-col gap-1">
        <button onClick={() => go({ name: 'home' })} className={item(view.name === 'home')}>
          <span aria-hidden>🏠</span> Inicio
        </button>
        <button onClick={() => go({ name: 'feed' })} className={item(view.name === 'feed')}>
          <span aria-hidden>📰</span> Publicaciones
        </button>
        {callRoomName && (
          <button
            onClick={() => go({ name: 'call' })}
            className={`flex h-10 w-full cursor-pointer items-center gap-3 truncate rounded-2xl border-0 px-3 text-left text-sm font-semibold text-[#0B141D] ${
              view.name === 'call' ? 'bg-[#9BDDB8]' : 'bg-[#7FC8A0] hover:brightness-110'
            }`}
          >
            📞 <span className="truncate">En llamada · {callRoomName}</span>
          </button>
        )}
      </nav>

      <div className="flex min-h-0 flex-1 flex-col gap-1">
        <div className="flex items-center justify-between px-2 pb-1">
          <span className="text-xs font-bold uppercase tracking-wider text-crema-2">Salas</span>
          <button
            onClick={onNewRoom}
            aria-label="Crear o unirme a una sala"
            title="Crear o unirme a una sala"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-dashed border-crema/45 bg-transparent text-base text-crema hover:bg-acero-700"
          >
            +
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
          {rooms.length === 0 && (
            <p className="m-0 px-2 text-sm text-crema-2">Todavía no tienes salas.</p>
          )}
          {rooms.map((r) => (
            <button
              key={r.id}
              onClick={() => go({ name: 'chat', roomId: r.id })}
              className={item(view.name === 'chat' && view.roomId === r.id)}
            >
              <span aria-hidden className="w-4 flex-none text-center text-crema-2">
                {r.isPrivate ? '🔒' : '#'}
              </span>
              <span className={`truncate ${unread[r.id] ? 'font-bold' : ''}`}>{r.name}</span>
              {unread[r.id] > 0 && (
                <span className="ml-auto flex h-5 min-w-5 flex-none items-center justify-center rounded-full bg-acero-500 px-1.5 text-xs font-bold text-[#0B141D]">
                  {unread[r.id] > 99 ? '99+' : unread[r.id]}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-2xl bg-acero-900/60 p-2">
        <button
          onClick={() => go({ name: 'profile', username: user.username })}
          aria-label="Mi perfil"
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 border-0 bg-transparent p-0 text-left text-crema"
        >
          <Avatar id={user.id} name={user.displayName} src={user.avatarUrl} size={40} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{user.displayName}</span>
            <span className="flex items-center gap-1.5 text-xs text-crema-2">
              <span
                className={`h-2 w-2 rounded-full ${connected ? 'bg-[#7FC8A0]' : 'bg-peligro'}`}
              />
              {connected ? 'Conectado' : 'Reconectando...'}
            </span>
          </span>
        </button>
        <button
          onClick={onLogout}
          title="Cerrar sesión"
          className="h-9 flex-none cursor-pointer rounded-full border-0 bg-acero-700 px-3 text-xs font-semibold text-crema hover:brightness-110"
        >
          Salir
        </button>
      </div>
    </aside>
  )
}
