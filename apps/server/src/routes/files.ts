import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { randomUUID } from 'node:crypto'
import { prisma } from '../db.js'
import { requireAuth } from '../auth.js'
import { broadcast } from '../ws.js'
import { getFile, putFile, removeFile } from '../storage.js'

const IMAGE_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
}
const AUDIO_TYPES: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
}
const MAX_IMAGE = 5 * 1024 * 1024
const MAX_AUDIO = 10 * 1024 * 1024
const MAX_VOICE_SECONDS = 300
const KEY_RE = /^(avatars|banners|voice)\/[A-Za-z0-9-]+\.[a-z0-9]+$/

// Lee el archivo subido (campo "file") y lo valida. Responde el error y devuelve null si algo falla.
async function readUpload(
  req: FastifyRequest,
  reply: FastifyReply,
  allowed: Record<string, string>,
  maxBytes: number,
  what: string,
) {
  const part = await req.file({ limits: { fileSize: maxBytes } })
  if (!part) {
    reply.code(400).send({ error: 'Falta el archivo' })
    return null
  }
  const mime = part.mimetype.split(';')[0].trim().toLowerCase()
  const ext = allowed[mime]
  if (!ext) {
    reply.code(415).send({ error: `Formato no permitido para ${what}` })
    return null
  }
  const data = await part.toBuffer()
  if (part.file.truncated) {
    reply
      .code(413)
      .send({ error: `El archivo es muy grande (máximo ${maxBytes / 1024 / 1024} MB)` })
    return null
  }
  return { data, mime, ext }
}

export default async function fileRoutes(app: FastifyInstance) {
  // Foto de perfil y portada
  for (const kind of ['avatar', 'banner'] as const) {
    const folder = kind === 'avatar' ? 'avatars' : 'banners'
    const field = kind === 'avatar' ? 'avatarUrl' : 'bannerUrl'

    app.post(`/me/${kind}`, { preHandler: requireAuth }, async (req, reply) => {
      const up = await readUpload(req, reply, IMAGE_TYPES, MAX_IMAGE, 'la imagen')
      if (!up) return
      const key = `${folder}/${randomUUID()}.${up.ext}`
      await putFile(key, up.data, up.mime)

      const before = await prisma.user.findUnique({
        where: { id: req.user.sub },
        select: { [field]: true },
      })
      await prisma.user.update({ where: { id: req.user.sub }, data: { [field]: key } })
      const old = (before as Record<string, string | null> | null)?.[field]
      if (old) await removeFile(old)
      return { [field]: key }
    })

    app.delete(`/me/${kind}`, { preHandler: requireAuth }, async (req) => {
      const before = await prisma.user.findUnique({
        where: { id: req.user.sub },
        select: { [field]: true },
      })
      await prisma.user.update({ where: { id: req.user.sub }, data: { [field]: null } })
      const old = (before as Record<string, string | null> | null)?.[field]
      if (old) await removeFile(old)
      return { [field]: null }
    })
  }

  // Nota de voz: se guarda el audio y se envia como mensaje a la sala
  app.post<{ Params: { id: string }; Querystring: { durationS?: string } }>(
    '/rooms/:id/voice-note',
    { preHandler: requireAuth },
    async (req, reply) => {
      const member = await prisma.roomMember.findUnique({
        where: { roomId_userId: { roomId: req.params.id, userId: req.user.sub } },
      })
      if (!member) return reply.code(403).send({ error: 'No eres miembro de esta sala' })

      const up = await readUpload(req, reply, AUDIO_TYPES, MAX_AUDIO, 'la nota de voz')
      if (!up) return
      const durationS = Math.min(
        Math.max(Math.round(Number(req.query.durationS) || 0), 0),
        MAX_VOICE_SECONDS,
      )

      const key = `voice/${randomUUID()}.${up.ext}`
      await putFile(key, up.data, up.mime)
      const message = await prisma.message.create({
        data: {
          roomId: req.params.id,
          senderId: req.user.sub,
          type: 'VOICE',
          mediaUrl: key,
          durationS,
        },
        include: {
          sender: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
        },
      })
      broadcast(req.params.id, { type: 'message', message })
      return reply.code(201).send(message)
    },
  )

  // Descarga. Las etiquetas <img> y <audio> no pueden mandar cabeceras, asi que tambien se acepta ?token=
  app.get<{ Params: { '*': string }; Querystring: { token?: string } }>(
    '/files/*',
    async (req, reply) => {
      try {
        const header = req.headers.authorization?.replace(/^Bearer /, '')
        app.jwt.verify(header ?? req.query.token ?? '')
      } catch {
        return reply.code(401).send({ error: 'No autorizado' })
      }

      const key = req.params['*']
      if (!KEY_RE.test(key)) return reply.code(404).send({ error: 'Archivo no encontrado' })
      const file = await getFile(key)
      if (!file) return reply.code(404).send({ error: 'Archivo no encontrado' })

      reply
        .header('Content-Type', file.contentType)
        .header('X-Content-Type-Options', 'nosniff')
        .header('Accept-Ranges', 'bytes')
        .header('Cache-Control', 'private, max-age=31536000, immutable')

      // Rango de bytes: necesario para que el audio se pueda adelantar/atrasar
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '')
      if (range && (range[1] || range[2])) {
        const size = file.data.length
        let start = range[1] ? Number(range[1]) : size - Number(range[2])
        let end = range[1] && range[2] ? Number(range[2]) : size - 1
        start = Math.max(0, start)
        end = Math.min(size - 1, end)
        if (start > end) return reply.code(416).header('Content-Range', `bytes */${size}`).send()
        return reply
          .code(206)
          .header('Content-Range', `bytes ${start}-${end}/${size}`)
          .header('Content-Length', end - start + 1)
          .send(file.data.subarray(start, end + 1))
      }
      return reply.send(file.data)
    },
  )
}
