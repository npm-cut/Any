import { useEffect, useState } from 'react'
import Avatar from '../../components/Avatar'
import PresenceAvatar from '../../components/PresenceAvatar'
import { api } from '../../lib/api'
import type { Person, Room, User, View } from '../../lib/types'

type Props = {
  user: User
  rooms: Room[]
  go: (v: View) => void
  onCreate: () => void
  onJoin: () => void
  online: Set<string>
}

function greeting(): string {
  const h = new Date().getHours()
  if (h < 6) return 'Buenas noches'
  if (h < 13) return 'Buenos días'
  if (h < 20) return 'Buenas tardes'
  return 'Buenas noches'
}

export default function HomeScreen({ user, rooms, go, onCreate, onJoin, online }: Props) {
  const [people, setPeople] = useState<Person[]>([])

  useEffect(() => {
    api<Person[]>('/users')
      .then(setPeople)
      .catch(() => setPeople([]))
  }, [])

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-[1040px] flex-col gap-8 px-2 pb-6 pt-2">
        <div className="flex flex-col gap-5">
          <div>
            <h1 className="m-0 font-display text-[32px] font-bold tracking-tight">
              {greeting()}, {user.displayName}
            </h1>
            <p className="m-0 mt-1 text-crema-2">
              {rooms.length === 0 ? 'Empieza creando tu primera sala.' : 'Estas son tus salas.'}
            </p>
          </div>

          <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">
            {rooms.map((r) => (
              <article key={r.id} className="flex flex-col gap-3 rounded-3xl bg-acero-800 p-5">
                <div>
                  <h2 className="m-0 font-display text-xl font-bold">
                    {r.isPrivate && <span title="Sala privada">🔒 </span>}
                    {r.name}
                  </h2>
                  <p className="m-0 mt-1 line-clamp-2 text-sm text-crema-2">
                    {r.topic || 'Sin descripción'}
                  </p>
                </div>
                <div className="mt-auto flex items-center gap-3">
                  <div className="flex -space-x-2">
                    {r.members.map((m) => (
                      <span key={m.id} className="rounded-full ring-2 ring-acero-800">
                        <Avatar id={m.id} name={m.displayName} src={m.avatarUrl} size={28} />
                      </span>
                    ))}
                  </div>
                  <span className="flex-1 text-sm text-crema-2">
                    {r.memberCount} {r.memberCount === 1 ? 'persona' : 'personas'}
                  </span>
                  <button
                    onClick={() => go({ name: 'chat', roomId: r.id })}
                    className="h-9 cursor-pointer rounded-full border-0 bg-acero-500 px-5 text-sm font-bold text-[#0B141D] hover:brightness-110"
                  >
                    Entrar
                  </button>
                </div>
              </article>
            ))}

            <div className="flex min-h-[140px] flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-crema/40 p-5 text-center">
              <button
                onClick={onCreate}
                className="cursor-pointer border-0 bg-transparent font-display text-lg font-bold text-crema"
              >
                + Crear una sala
              </button>
              <button
                onClick={onJoin}
                className="cursor-pointer border-0 bg-transparent text-sm text-crema-2 underline"
              >
                o unirme a una existente
              </button>
            </div>
          </div>
        </div>

        <section className="flex flex-col gap-3">
          <h2 className="m-0 font-display text-xl font-bold">Personas</h2>
          {people.length === 0 && (
            <p className="m-0 text-sm text-crema-2">Aún no hay más personas en la app.</p>
          )}
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3 p-0">
            {[...people]
              .sort((a, b) => Number(online.has(b.id)) - Number(online.has(a.id)))
              .map((p) => (
                <li key={p.id}>
                  <button
                    onClick={() => p.username && go({ name: 'profile', username: p.username })}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border-0 bg-acero-800 p-3 text-left text-crema hover:bg-acero-700"
                  >
                    <PresenceAvatar
                      id={p.id}
                      name={p.displayName}
                      src={p.avatarUrl}
                      size={40}
                      online={online.has(p.id)}
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{p.displayName}</span>
                      <span className="block truncate text-xs text-crema-2">@{p.username}</span>
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
