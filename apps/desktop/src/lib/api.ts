// Direccion del servidor. La app instalada usa el publicado; en desarrollo (pnpm dev) usa el de tu PC,
// salvo que exista VITE_API_URL (ver README, seccion "Usar el servidor publicado")
const PUBLIC_SERVER = 'https://tuapp-server.onrender.com'
export const API_URL: string =
  import.meta.env.VITE_API_URL || (import.meta.env.PROD ? PUBLIC_SERVER : 'http://localhost:3000')
export const WS_URL = API_URL.replace(/^http/, 'ws')

const TOKEN_KEY = 'tuapp.token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function api<T>(
  path: string,
  opts: { method?: string; body?: unknown } = {},
): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {}
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let res: Response
  try {
    res = await fetch(API_URL + path, {
      method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    })
  } catch {
    throw new ApiError('No se pudo conectar con el servidor', 0)
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string }
  if (!res.ok) throw new ApiError(data.error ?? 'Ocurrio un error', res.status)
  return data as T
}

// URL de un archivo guardado (foto, portada, nota de voz). Las etiquetas <img> y <audio>
// no pueden mandar cabeceras, por eso el token va en la direccion.
export function fileUrl(key: string | null | undefined): string | undefined {
  if (!key) return undefined
  return `${API_URL}/files/${key}?token=${encodeURIComponent(getToken() ?? '')}`
}

// Sube un archivo (campo "file") con multipart/form-data
export async function upload<T>(path: string, file: Blob, filename: string): Promise<T> {
  const form = new FormData()
  form.append('file', file, filename)
  let res: Response
  try {
    res = await fetch(API_URL + path, {
      method: 'POST',
      headers: { Authorization: `Bearer ${getToken() ?? ''}` },
      body: form,
    })
  } catch {
    throw new ApiError('No se pudo conectar con el servidor', 0)
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string }
  if (!res.ok) throw new ApiError(data.error ?? 'No se pudo subir el archivo', res.status)
  return data as T
}
