import { useState } from 'react'
import Avatar from '../../components/Avatar'
import TopBar from '../../components/TopBar'
import { api } from '../../lib/api'
import type { User, View } from '../../lib/types'

type Props = {
  user: User
  onSaved: (u: User) => void
  go: (v: View) => void
  onLogout: () => void
}

const BANNER_COLORS = ['#3A6D99', '#4682B4', '#2D5273', '#8FB4D6', '#E8D9B5']
const BIO_MAX = 160

const inputClass =
  'h-12 w-full rounded-full border-0 bg-acero-700 px-5 text-[15px] text-crema outline-none focus:ring-2 focus:ring-acero-500'

export default function EditProfileScreen({ user, onSaved, go, onLogout }: Props) {
  const [displayName, setDisplayName] = useState(user.displayName)
  const [username, setUsername] = useState(user.username)
  const [bio, setBio] = useState(user.bio)
  const [location, setLocation] = useState(user.location ?? '')
  const [link, setLink] = useState(user.link ?? '')
  const [bannerColor, setBannerColor] = useState(user.bannerColor)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const updated = await api<User>('/me', {
        method: 'PATCH',
        body: {
          displayName: displayName.trim(),
          username: username.trim(),
          bio,
          location: location.trim(),
          link: link.trim(),
          bannerColor,
        },
      })
      onSaved(updated)
      go({ name: 'profile', username: updated.username })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex h-screen flex-col gap-4 bg-acero-900 p-4 text-[15px] leading-snug">
      <TopBar user={user} view={{ name: 'edit' }} go={go} onLogout={onLogout} />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-[1000px] flex-wrap items-start gap-6 pb-6">
          <form onSubmit={save} className="flex min-w-[320px] flex-[1_1_560px] flex-col gap-5 rounded-[30px] bg-acero-800 p-8">
            <h1 className="m-0 font-display text-[30px] font-bold tracking-tight">Editar perfil</h1>

            <div>
              <div className="mb-2 text-[13px] font-semibold text-[#E6DBC3]">Color de portada</div>
              <div className="flex gap-3">
                {BANNER_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Color ${c}`}
                    onClick={() => setBannerColor(c)}
                    className={`h-9 w-9 cursor-pointer rounded-full border-0 ${
                      bannerColor === c ? 'ring-2 ring-crema ring-offset-2 ring-offset-acero-800' : ''
                    }`}
                    style={{ background: c }}
                  />
                ))}
              </div>
              <div className="mt-2 text-xs text-crema-2">
                Subir foto de portada y de perfil llegará con la etapa de archivos.
              </div>
            </div>

            <label className="flex flex-col gap-2 text-[13px] font-semibold text-[#E6DBC3]">
              Nombre
              <input
                className={inputClass}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                maxLength={40}
              />
            </label>
            <label className="flex flex-col gap-2 text-[13px] font-semibold text-[#E6DBC3]">
              Nombre de usuario
              <input
                className={inputClass}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                minLength={3}
                maxLength={24}
              />
            </label>
            <label className="flex flex-col gap-2 text-[13px] font-semibold text-[#E6DBC3]">
              <span className="flex justify-between">
                Biografía
                <span className="font-normal text-crema-2">
                  {bio.length}/{BIO_MAX}
                </span>
              </span>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, BIO_MAX))}
                rows={4}
                className="resize-none rounded-3xl border-0 bg-acero-700 p-4 text-[15px] font-normal text-crema outline-none focus:ring-2 focus:ring-acero-500"
              />
            </label>
            <div className="flex flex-wrap gap-4">
              <label className="flex min-w-[200px] flex-1 flex-col gap-2 text-[13px] font-semibold text-[#E6DBC3]">
                Ubicación
                <input
                  className={inputClass}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  maxLength={60}
                />
              </label>
              <label className="flex min-w-[200px] flex-1 flex-col gap-2 text-[13px] font-semibold text-[#E6DBC3]">
                Enlace
                <input
                  className={inputClass}
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="https://tusitio.com"
                />
              </label>
            </div>

            {error && <div className="rounded-2xl bg-peligro/25 px-4 py-2.5 text-sm">{error}</div>}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => go({ name: 'profile', username: user.username })}
                className="h-12 cursor-pointer rounded-full border-0 bg-acero-700 px-6 font-semibold text-crema hover:brightness-110"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="h-12 cursor-pointer rounded-full border-0 bg-acero-600 px-6 font-bold text-crema hover:brightness-110 disabled:opacity-60"
              >
                {busy ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </div>
          </form>

          {/* Vista previa en vivo */}
          <aside className="w-full max-w-[360px] flex-none">
            <div className="mb-2 text-[13px] font-semibold text-crema-2">Así te verán los demás</div>
            <div className="overflow-hidden rounded-3xl bg-acero-800">
              <div className="h-[110px]" style={{ background: bannerColor }} />
              <div className="px-5 pb-5">
                <span className="relative -mt-10 inline-block rounded-full ring-4 ring-acero-800">
                  <Avatar id={user.id} name={displayName || user.displayName} size={76} />
                </span>
                <div className="mt-2 font-display text-xl font-bold">{displayName || '—'}</div>
                <div className="text-sm text-crema-2">@{username || '—'}</div>
                {bio && <p className="mb-0 mt-2 whitespace-pre-wrap text-sm">{bio}</p>}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
