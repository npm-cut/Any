import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import type { Room } from '../lib/types'

type Props = {
  initialMode: 'create' | 'join'
  myRooms: Room[]
  onClose: () => void
  onDone: (room: Room) => void
}

const inputClass =
  'h-12 rounded-full border-0 bg-acero-800 px-5 text-crema outline-none focus:ring-2 focus:ring-acero-500'

// Ventana para crear una sala nueva o unirse a una existente
export default function RoomDialog({ initialMode, myRooms, onClose, onDone }: Props) {
  const [mode, setMode] = useState(initialMode)
  const [name, setName] = useState('')
  const [topic, setTopic] = useState('')
  const [password, setPassword] = useState('')
  const [privName, setPrivName] = useState('')
  const [privPassword, setPrivPassword] = useState('')
  const [all, setAll] = useState<Room[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (mode !== 'join') return
    api<Room[]>('/rooms/all')
      .then(setAll)
      .catch((e: Error) => setError(e.message))
  }, [mode])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      onDone(
        await api<Room>('/rooms', {
          body: {
            name: name.trim(),
            topic: topic.trim() || undefined,
            password: password || undefined,
          },
        }),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la sala')
      setBusy(false)
    }
  }

  async function join(room: Room) {
    setError('')
    try {
      onDone(await api<Room>(`/rooms/${room.id}/join`, { body: {} }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo entrar a la sala')
    }
  }

  async function joinPrivate(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      onDone(
        await api<Room>('/rooms/join-private', {
          body: { name: privName.trim(), password: privPassword },
        }),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo entrar a la sala')
      setBusy(false)
    }
  }

  const joinable = all.filter((r) => !myRooms.some((m) => m.id === r.id))
  const tab = (m: 'create' | 'join') =>
    `h-10 flex-1 cursor-pointer rounded-full border-0 text-sm font-semibold text-crema ${
      mode === m ? 'bg-acero-600' : 'bg-acero-800 hover:brightness-110'
    }`

  return (
    <div
      className="fixed inset-0 z-10 flex items-center justify-center bg-[#0B141D]/70 p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-full w-full max-w-[440px] flex-col gap-4 overflow-y-auto rounded-[26px] bg-acero-950 p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex gap-2">
          <button className={tab('create')} onClick={() => setMode('create')}>
            Crear sala
          </button>
          <button className={tab('join')} onClick={() => setMode('join')}>
            Unirme a una sala
          </button>
        </div>

        {mode === 'create' ? (
          <form onSubmit={create} className="flex flex-col gap-4">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nombre de la sala"
              required
              maxLength={40}
              autoFocus
              className={inputClass}
            />
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="De qué trata (opcional)"
              maxLength={120}
              className={inputClass}
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Contraseña (opcional)"
              minLength={4}
              maxLength={72}
              autoComplete="new-password"
              className={inputClass}
            />
            <p className="m-0 -mt-2 px-2 text-sm text-crema-2">
              {password
                ? '🔒 Sala privada: no aparece en la lista. Se entra con su nombre exacto y la contraseña.'
                : 'Sin contraseña, cualquiera puede verla y unirse.'}
            </p>
            <button
              type="submit"
              disabled={busy || !name.trim()}
              className="h-12 cursor-pointer rounded-full border-0 bg-acero-600 font-bold text-crema hover:brightness-110 disabled:opacity-60"
            >
              {busy ? 'Creando...' : 'Crear sala'}
            </button>
          </form>
        ) : (
          <div className="flex flex-col gap-3">
            <form
              onSubmit={joinPrivate}
              className="flex flex-col gap-3 rounded-2xl bg-acero-800 p-4"
            >
              <div className="font-semibold">🔒 Sala privada</div>
              <input
                value={privName}
                onChange={(e) => setPrivName(e.target.value)}
                placeholder="Nombre exacto de la sala"
                maxLength={40}
                className={inputClass.replace('bg-acero-800', 'bg-acero-700')}
              />
              <input
                type="password"
                value={privPassword}
                onChange={(e) => setPrivPassword(e.target.value)}
                placeholder="Contraseña"
                maxLength={72}
                autoComplete="off"
                className={inputClass.replace('bg-acero-800', 'bg-acero-700')}
              />
              <button
                type="submit"
                disabled={busy || !privName.trim() || !privPassword}
                className="h-11 cursor-pointer rounded-full border-0 bg-acero-600 font-bold text-crema hover:brightness-110 disabled:opacity-60"
              >
                {busy ? 'Entrando...' : 'Entrar a la sala privada'}
              </button>
            </form>
            <div className="px-1 text-sm font-semibold text-crema-2">Salas públicas</div>
            {joinable.length === 0 && !error && (
              <p className="m-0 text-crema-2">No hay otras salas públicas por ahora.</p>
            )}
            {joinable.map((r) => (
              <button
                key={r.id}
                onClick={() => join(r)}
                className="flex cursor-pointer flex-col items-start rounded-2xl border-0 bg-acero-800 px-5 py-3 text-left text-crema hover:brightness-110"
              >
                <span className="font-semibold">{r.name}</span>
                <span className="text-sm text-crema-2">
                  {r.memberCount} {r.memberCount === 1 ? 'persona' : 'personas'} ·{' '}
                  {r.topic || 'Sin descripción'}
                </span>
              </button>
            ))}
          </div>
        )}

        {error && <div className="rounded-2xl bg-peligro/25 px-4 py-2.5 text-sm">{error}</div>}
      </div>
    </div>
  )
}
