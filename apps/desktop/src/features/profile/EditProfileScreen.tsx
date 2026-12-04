import { useState } from 'react'
import Avatar from '../../components/Avatar'
import { ApiError, api, fileUrl, upload } from '../../lib/api'
import type { User, View } from '../../lib/types'

type Props = {
  user: User
  onSaved: (u: User) => void
  go: (v: View) => void
}

const BANNER_COLORS = ['#3A6D99', '#4682B4', '#2D5273', '#8FB4D6', '#E8D9B5']
const BIO_MAX = 160

const inputClass =
  'h-12 w-full rounded-full border-0 bg-acero-700 px-5 text-[15px] text-crema outline-none focus:ring-2 focus:ring-acero-500'

export default function EditProfileScreen({ user, onSaved, go }: Props) {
  const [displayName, setDisplayName] = useState(user.displayName)
  const [username, setUsername] = useState(user.username)
  const [bio, setBio] = useState(user.bio)
  const [location, setLocation] = useState(user.location ?? '')
  const [link, setLink] = useState(user.link ?? '')
  const [bannerColor, setBannerColor] = useState(user.bannerColor)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [photoBusy, setPhotoBusy] = useState<'' | 'avatar' | 'banner'>('')
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl)
  const [bannerUrl, setBannerUrl] = useState(user.bannerUrl)

  // Las fotos se suben al elegirlas (no esperan a "Guardar cambios")
  async function pickPhoto(kind: 'avatar' | 'banner', file: File | undefined) {
    if (!file) return
    setError('')
    setPhotoBusy(kind)
    try {
      const res = await upload<{ avatarUrl?: string; bannerUrl?: string }>(
        `/me/${kind}`,
        file,
        file.name,
      )
      if (kind === 'avatar') {
        setAvatarUrl(res.avatarUrl ?? null)
        onSaved({ ...user, avatarUrl: res.avatarUrl ?? null })
      } else {
        setBannerUrl(res.bannerUrl ?? null)
        onSaved({ ...user, bannerUrl: res.bannerUrl ?? null })
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo subir la imagen')
    } finally {
      setPhotoBusy('')
    }
  }

  async function removePhoto(kind: 'avatar' | 'banner') {
    setError('')
    setPhotoBusy(kind)
    try {
      await api(`/me/${kind}`, { method: 'DELETE' })
      if (kind === 'avatar') {
        setAvatarUrl(null)
        onSaved({ ...user, avatarUrl: null })
      } else {
        setBannerUrl(null)
        onSaved({ ...user, bannerUrl: null })
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo quitar la imagen')
    } finally {
      setPhotoBusy('')
    }
  }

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
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-[1000px] flex-wrap items-start gap-6 pb-6">
        <form
          onSubmit={save}
          className="flex min-w-[320px] flex-[1_1_560px] flex-col gap-5 rounded-[30px] bg-acero-800 p-8"
        >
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
          </div>

          <div>
            <div className="mb-2 text-[13px] font-semibold text-[#E6DBC3]">Fotos</div>
            <div className="flex flex-wrap gap-3">
              {(['avatar', 'banner'] as const).map((kind) => {
                const has = kind === 'avatar' ? avatarUrl : bannerUrl
                return (
                  <div key={kind} className="flex items-center gap-2">
                    <label
                      className={`flex h-10 cursor-pointer items-center rounded-full bg-acero-700 px-5 text-sm font-semibold text-crema hover:brightness-110 ${
                        photoBusy ? 'pointer-events-none opacity-60' : ''
                      }`}
                    >
                      {photoBusy === kind
                        ? 'Subiendo...'
                        : kind === 'avatar'
                          ? 'Foto de perfil'
                          : 'Foto de portada'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="hidden"
                        onChange={(e) => {
                          void pickPhoto(kind, e.target.files?.[0])
                          e.target.value = ''
                        }}
                      />
                    </label>
                    {has && (
                      <button
                        type="button"
                        onClick={() => removePhoto(kind)}
                        disabled={!!photoBusy}
                        className="h-10 cursor-pointer rounded-full border border-acero-500 bg-transparent px-4 text-sm text-crema disabled:opacity-60"
                      >
                        Quitar
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
            <div className="mt-2 text-xs text-crema-2">PNG, JPG, WebP o GIF, hasta 5 MB.</div>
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
              pattern="[A-Za-z0-9_]+"
              title="Solo letras, números y guion bajo"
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
            <div
              className="h-[110px]"
              style={{
                background: bannerUrl
                  ? `${bannerColor} center / cover url("${fileUrl(bannerUrl)}")`
                  : bannerColor,
              }}
            />
            <div className="px-5 pb-5">
              <span className="relative -mt-10 inline-block rounded-full ring-4 ring-acero-800">
                <Avatar
                  id={user.id}
                  name={displayName || user.displayName}
                  src={avatarUrl}
                  size={76}
                />
              </span>
              <div className="mt-2 font-display text-xl font-bold">{displayName || '—'}</div>
              <div className="text-sm text-crema-2">@{username || '—'}</div>
              {bio && <p className="mb-0 mt-2 whitespace-pre-wrap text-sm">{bio}</p>}
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
