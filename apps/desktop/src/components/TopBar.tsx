import type { User, View } from '../lib/types'
import Avatar from './Avatar'

type Props = { user: User; view: View; go: (v: View) => void; onLogout: () => void }

// Barra superior de las pantallas que no son el chat
export default function TopBar({ user, view, go, onLogout }: Props) {
  const pill = (active: boolean) =>
    `h-10 cursor-pointer rounded-full border-0 px-5 text-sm font-semibold text-crema ${
      active ? 'bg-acero-600' : 'bg-acero-700 hover:brightness-110'
    }`
  return (
    <header className="flex h-16 flex-none items-center gap-3 rounded-[22px] bg-acero-800 pl-4 pr-3">
      <button
        onClick={() => go({ name: 'chat' })}
        aria-label="Inicio"
        className="mr-2 flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-0 bg-acero-500 font-display text-lg font-bold text-[#0B141D]"
      >
        T
      </button>
      <button onClick={() => go({ name: 'chat' })} className={pill(false)}>
        Salas
      </button>
      <button onClick={() => go({ name: 'feed' })} className={pill(view.name === 'feed')}>
        Publicaciones
      </button>
      <span className="flex-1" />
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
  )
}
