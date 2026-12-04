import { useCallback, useEffect, useState } from 'react'
import { api } from '../lib/api'
import type { Room, RoomMember, User } from '../lib/types'
import PresenceAvatar from './PresenceAvatar'

type Props = {
  room: Room
  user: User
  onClose: () => void
  onUpdated: (room: Room) => void
  onGone: (roomId: string, notice: string) => void
  online: Set<string>
}

const inputClass =
  'h-11 w-full rounded-full border-0 bg-acero-700 px-5 text-crema outline-none focus:ring-2 focus:ring-acero-500'
const smallButton =
  'h-10 flex-none cursor-pointer rounded-full border-0 bg-acero-600 px-5 text-sm font-bold text-crema hover:brightness-110 disabled:opacity-50'
const dangerButton =
  'h-10 cursor-pointer rounded-full border-0 bg-peligro px-5 text-sm font-bold text-crema hover:brightness-110 disabled:opacity-50'

// Opciones de una sala: datos, contrasena, personas, salir y eliminar
export default function RoomSettings({ room, user, onClose, onUpdated, onGone, online }: Props) {
  const isOwner = room.ownerId === user.id
  const [members, setMembers] = useState<RoomMember[]>([])
  const [name, setName] = useState(room.name)
  const [topic, setTopic] = useState(room.topic)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState<'delete' | 'leave' | null>(null)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  const loadMembers = useCallback(() => {
    api<RoomMember[]>(`/rooms/${room.id}/members`)
      .then(setMembers)
      .catch((e: Error) => setError(e.message))
  }, [room.id])

  useEffect(loadMembers, [loadMembers, room.memberCount])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function run(action: () => Promise<void>, done?: string) {
    setBusy(true)
    setError('')
    setInfo('')
    try {
      await action()
      if (done) setInfo(done)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo completar la acción')
    } finally {
      setBusy(false)
    }
  }

  const patch = (body: object, done: string) =>
    run(async () => {
      onUpdated(await api<Room>(`/rooms/${room.id}`, { method: 'PATCH', body }))
    }, done)

  const detailsChanged = name.trim() !== room.name || topic.trim() !== room.topic

  return (
    <div
      className="fixed inset-0 z-10 flex items-center justify-center bg-[#0B141D]/70 p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-full w-full max-w-[480px] flex-col gap-5 overflow-y-auto rounded-[26px] bg-acero-950 p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <h2 className="m-0 flex-1 truncate font-display text-xl font-bold">
            {room.isPrivate && '🔒 '}
            {room.name}
          </h2>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="h-9 w-9 cursor-pointer rounded-full border-0 bg-acero-800 text-crema hover:brightness-110"
          >
            ✕
          </button>
        </div>

        {isOwner && (
          <section className="flex flex-col gap-3">
            <h3 className="m-0 text-sm font-semibold text-crema-2">Datos de la sala</h3>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              placeholder="Nombre de la sala"
              className={inputClass}
            />
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              maxLength={120}
              placeholder="De qué trata"
              className={inputClass}
            />
            <button
              disabled={busy || !name.trim() || !detailsChanged}
              onClick={() => patch({ name: name.trim(), topic: topic.trim() }, 'Cambios guardados')}
              className={`${smallButton} self-start`}
            >
              Guardar cambios
            </button>
          </section>
        )}

        {isOwner && (
          <section className="flex flex-col gap-3">
            <h3 className="m-0 text-sm font-semibold text-crema-2">
              {room.isPrivate ? '🔒 Sala privada' : 'Contraseña'}
            </h3>
            <p className="m-0 text-sm text-crema-2">
              {room.isPrivate
                ? 'No aparece en la lista. Se entra con su nombre exacto y la contraseña.'
                : 'Ponle contraseña para que sea privada y deje de aparecer en la lista.'}
            </p>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={4}
              maxLength={72}
              autoComplete="new-password"
              placeholder={room.isPrivate ? 'Nueva contraseña' : 'Contraseña (mínimo 4)'}
              className={inputClass}
            />
            <div className="flex flex-wrap gap-2">
              <button
                disabled={busy || password.length < 4}
                onClick={() =>
                  patch(
                    { password },
                    room.isPrivate ? 'Contraseña cambiada' : 'La sala ahora es privada',
                  ).then(() => setPassword(''))
                }
                className={smallButton}
              >
                {room.isPrivate ? 'Cambiar contraseña' : 'Poner contraseña'}
              </button>
              {room.isPrivate && (
                <button
                  disabled={busy}
                  onClick={() => patch({ removePassword: true }, 'La sala ahora es pública')}
                  className="h-10 cursor-pointer rounded-full border-0 bg-acero-700 px-5 text-sm font-semibold text-crema hover:brightness-110 disabled:opacity-50"
                >
                  Quitar contraseña
                </button>
              )}
            </div>
          </section>
        )}

        <section className="flex flex-col gap-2">
          <h3 className="m-0 text-sm font-semibold text-crema-2">Personas ({members.length})</h3>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {members.map((m) => (
              <li key={m.id} className="flex items-center gap-3 rounded-2xl bg-acero-800 p-2 pr-3">
                <PresenceAvatar
                  id={m.id}
                  name={m.displayName}
                  src={m.avatarUrl}
                  size={34}
                  online={online.has(m.id)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">
                    {m.displayName}
                    {m.id === user.id && ' (tú)'}
                  </span>
                  <span className="block truncate text-xs text-crema-2">
                    @{m.username}
                    {m.role === 'OWNER' && ' · creó la sala'}
                  </span>
                </span>
                {isOwner && m.id !== user.id && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await api(`/rooms/${room.id}/members/${m.id}`, { method: 'DELETE' })
                        loadMembers()
                      }, `${m.displayName} salió de la sala`)
                    }
                    className="h-8 cursor-pointer rounded-full border-0 bg-peligro/80 px-4 text-xs font-bold text-crema hover:brightness-110 disabled:opacity-50"
                  >
                    Expulsar
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-3 border-0 border-t border-solid border-acero-700 pt-4">
          {confirm === 'leave' ? (
            <>
              <p className="m-0 text-sm">
                {members.length <= 1
                  ? 'Eres la única persona: al salir, la sala se elimina con todos sus mensajes.'
                  : isOwner
                    ? 'La sala pasará a la persona que lleva más tiempo en ella.'
                    : 'Dejarás de ver esta sala y sus mensajes.'}
              </p>
              <div className="flex gap-2">
                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      const r = await api<{ deleted: boolean }>(`/rooms/${room.id}/leave`, {
                        body: {},
                      })
                      onGone(
                        room.id,
                        r.deleted ? 'La sala se eliminó al salir' : 'Saliste de la sala',
                      )
                    })
                  }
                  className={dangerButton}
                >
                  Sí, salir
                </button>
                <button onClick={() => setConfirm(null)} className={smallButton}>
                  Cancelar
                </button>
              </div>
            </>
          ) : confirm === 'delete' ? (
            <>
              <p className="m-0 text-sm">
                Se borrarán la sala, todos sus mensajes y las notas de voz para todas las personas.
                No se puede deshacer.
              </p>
              <div className="flex gap-2">
                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await api(`/rooms/${room.id}`, { method: 'DELETE' })
                      onGone(room.id, 'Sala eliminada')
                    })
                  }
                  className={dangerButton}
                >
                  Sí, eliminar la sala
                </button>
                <button onClick={() => setConfirm(null)} className={smallButton}>
                  Cancelar
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setConfirm('leave')}
                className="h-10 cursor-pointer rounded-full border-0 bg-acero-700 px-5 text-sm font-semibold text-crema hover:brightness-110"
              >
                Salir de la sala
              </button>
              {isOwner && (
                <button onClick={() => setConfirm('delete')} className={dangerButton}>
                  Eliminar sala
                </button>
              )}
            </div>
          )}
        </section>

        {info && <div className="rounded-2xl bg-acero-600 px-4 py-2.5 text-sm">{info}</div>}
        {error && <div className="rounded-2xl bg-peligro/25 px-4 py-2.5 text-sm">{error}</div>}
      </div>
    </div>
  )
}
