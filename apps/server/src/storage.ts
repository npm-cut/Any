import { prisma } from './db.js'

// Almacen de archivos (fotos y notas de voz) dentro de PostgreSQL.
// El resto del servidor solo usa estas funciones: para pasar a S3, R2, etc. basta reescribir este archivo.

export async function ensureStorage(): Promise<void> {
  // Nada que preparar: la tabla la crea la migracion
}

export async function putFile(key: string, data: Buffer, contentType: string): Promise<void> {
  try {
    await prisma.storedFile.create({ data: { key, contentType, data: new Uint8Array(data) } })
  } catch {
    throw Object.assign(new Error('No se pudo guardar el archivo'), { statusCode: 500 })
  }
}

export async function getFile(key: string): Promise<{ data: Buffer; contentType: string } | null> {
  const row = await prisma.storedFile.findUnique({ where: { key } })
  return row ? { data: Buffer.from(row.data), contentType: row.contentType } : null
}

export async function removeFile(key: string): Promise<void> {
  await prisma.storedFile.deleteMany({ where: { key } })
}
