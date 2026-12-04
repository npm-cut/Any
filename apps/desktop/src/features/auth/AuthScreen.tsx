import { useEffect, useState } from 'react'
import { api, setToken } from '../../lib/api'
import type { User } from '../../lib/types'

type Props = { onAuth: (user: User) => void }

const inputClass =
  'h-[50px] w-full rounded-full border-0 bg-acero-800 px-5 text-[15px] text-crema outline-none focus:ring-2 focus:ring-acero-500'

export default function AuthScreen({ onAuth }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [slow, setSlow] = useState(false)

  // Si tarda, probablemente el servidor estaba dormido
  useEffect(() => {
    if (!busy) {
      setSlow(false)
      return
    }
    const t = setTimeout(() => setSlow(true), 4000)
    return () => clearTimeout(t)
  }, [busy])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const body =
        mode === 'login' ? { email, password } : { email, password, username, displayName }
      const res = await api<{ token: string; user: User }>(
        mode === 'login' ? '/auth/login' : '/auth/register',
        { body },
      )
      setToken(res.token)
      onAuth(res.user)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocurrio un error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-acero-900 p-5">
      {/* Circulos decorativos del diseno */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[1100px] w-[1100px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-crema/10" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[800px] w-[800px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-crema/10" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-acero-800 opacity-55" />
      <span className="pointer-events-none absolute left-[16%] top-[22%] h-16 w-16 rounded-full bg-[#8FB4D6]" />
      <span className="pointer-events-none absolute right-[15%] top-[30%] h-12 w-12 rounded-full bg-[#E8D9B5]" />
      <span className="pointer-events-none absolute bottom-[18%] left-[22%] h-11 w-11 rounded-full bg-[#6FA3CC]" />
      <span className="pointer-events-none absolute bottom-[20%] right-[20%] h-[72px] w-[72px] rounded-full bg-acero-500" />

      <form
        onSubmit={submit}
        className="relative flex w-full max-w-[420px] flex-col gap-5 rounded-[30px] bg-acero-950 p-9"
      >
        <div className="flex flex-col items-center gap-3.5 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-acero-500 text-2xl font-bold text-[#0B141D]">
            T
          </span>
          <div>
            <h1 className="m-0 font-display text-[30px] font-bold tracking-tight">
              {mode === 'login' ? 'Entra a tus salas' : 'Crea tu cuenta'}
            </h1>
            <p className="mt-1.5 text-[#E6DBC3]">Chat, voz y video en un solo lugar.</p>
          </div>
        </div>

        {mode === 'register' && (
          <>
            <label className="flex flex-col gap-2 text-[13px] font-semibold text-[#E6DBC3]">
              Nombre para mostrar
              <input
                className={inputClass}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Camila"
                required
                maxLength={40}
              />
            </label>
            <label className="flex flex-col gap-2 text-[13px] font-semibold text-[#E6DBC3]">
              Usuario
              <input
                className={inputClass}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="camila_dev"
                required
                minLength={3}
                maxLength={24}
              />
            </label>
          </>
        )}

        <label className="flex flex-col gap-2 text-[13px] font-semibold text-[#E6DBC3]">
          Correo electrónico
          <input
            className={inputClass}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nombre@correo.com"
            required
          />
        </label>
        <label className="flex flex-col gap-2 text-[13px] font-semibold text-[#E6DBC3]">
          Contraseña
          <input
            className={inputClass}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
            minLength={mode === 'register' ? 8 : 1}
          />
        </label>

        {error && (
          <div className="rounded-2xl bg-peligro/25 px-4 py-2.5 text-sm text-crema">{error}</div>
        )}

        {slow && (
          <div className="rounded-2xl bg-acero-800 px-4 py-2.5 text-sm text-crema-2">
            El servidor estaba dormido y está despertando. Puede tardar hasta un minuto.
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="h-[50px] cursor-pointer rounded-full border-0 bg-acero-600 text-base font-bold text-crema hover:brightness-110 disabled:opacity-60"
        >
          {busy ? 'Un momento...' : mode === 'login' ? 'Entrar' : 'Crear cuenta'}
        </button>

        <div className="text-center text-sm text-crema-2">
          {mode === 'login' ? '¿No tienes cuenta? ' : '¿Ya tienes cuenta? '}
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login')
              setError('')
            }}
            className="cursor-pointer border-0 bg-transparent font-semibold text-[#8FB4D6]"
          >
            {mode === 'login' ? 'Crear cuenta' : 'Entrar'}
          </button>
        </div>
      </form>
    </div>
  )
}
