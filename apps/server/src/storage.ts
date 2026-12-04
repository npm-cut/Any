import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'

// Almacen de archivos en disco (carpeta apps/server/uploads, o la de UPLOAD_DIR).
// Todo el resto del servidor solo usa estas funciones: para pasar a un servicio en la nube
// (S3, R2, etc.) basta con reescribir este archivo.
const ROOT = path.resolve(process.env.UPLOAD_DIR ?? 'uploads')

const TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  webm: 'audio/webm',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
}

// Convierte la clave en una ruta dentro de ROOT; null si intenta salirse de la carpeta
function resolveKey(key: string): string | null {
  const full = path.resolve(ROOT, key)
  return full.startsWith(ROOT + path.sep) ? full : null
}

export async function ensureStorage(): Promise<void> {
  await mkdir(ROOT, { recursive: true })
}

export async function putFile(key: string, data: Buffer, _contentType: string): Promise<void> {
  const full = resolveKey(key)
  try {
    if (!full) throw new Error('clave invalida')
    await mkdir(path.dirname(full), { recursive: true })
    await writeFile(full, data)
  } catch {
    throw Object.assign(new Error('No se pudo guardar el archivo'), { statusCode: 500 })
  }
}

export async function getFile(key: string): Promise<{ data: Buffer; contentType: string } | null> {
  const full = resolveKey(key)
  if (!full) return null
  try {
    const ext = path.extname(full).slice(1).toLowerCase()
    return { data: await readFile(full), contentType: TYPES[ext] ?? 'application/octet-stream' }
  } catch {
    return null
  }
}

export async function removeFile(key: string): Promise<void> {
  const full = resolveKey(key)
  if (!full) return
  try {
    await unlink(full)
  } catch {
    // si ya no existe, no importa
  }
}
