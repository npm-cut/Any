import type { FastifyInstance } from 'fastify'
import bcrypt from 'bcryptjs'
import {
  createRoomSchema,
  joinPrivateSchema,
  joinRoomSchema,
  updateRoomSchema,
} from '@tu-app/shared'
import { prisma } from '../db.js'
import { requireAuth } from '../auth.js'
import { firstIssue } from '../http.js'
import { removeFile } from '../storage.js'
import { broadcast, closeRoom, dropUser, replySelect } from '../ws.js'

// Cada sala trae cuantas personas tiene y las primeras 4 (para mostrar sus fotos)
const roomInclude = {
  _count: { select: { members: true } },
  members: {
    take: 4,
    orderBy: { joinedAt: 'asc' },
    select: { user: { select: { id: true, displayName: true, avatarUrl: true } } },
  },
} as const

type RoomRow = {
  id: string
  name: string
  topic: string
  ownerId: string
  passwordHash: string | null
  createdAt: Date
  _count: { members: number }
  members: { user: { id: string; displayName: string; avatarUrl: string | null } }[]
}

// Nunca se envia el hash: solo si la sala es privada o no
function serializeRoom(r: RoomRow) {
  return {
    id: r.id,
    name: r.name,
    topic: r.topic,
    ownerId: r.ownerId,
    isPrivate: r.passwordHash !== null,
    createdAt: r.createdAt,
    memberCount: r._count.members,
    members: r.members.map((m) => m.user),
  }
}

// Freno a quien prueba contrasenas: 8 fallos por minuto y persona
const failures = new Map<string, { count: number; resetAt: number }>()
const MAX_FAILURES = 8

function isBlocked(userId: string): boolean {
  const f = failures.get(userId)
  return !!f && f.resetAt > Date.now() && f.count >= MAX_FAILURES
}

function registerFailure(userId: string) {
  const now = Date.now()
  const f = failures.get(userId)
  if (!f || f.resetAt <= now) failures.set(userId, { count: 1, resetAt: now + 60_000 })
  else f.count += 1
}

const TOO_MANY = 'Demasiados intentos. Espera un minuto e inténtalo de nuevo.'

async function fullRoom(id: string) {
  return prisma.room.findUniqueOrThrow({ where: { id }, include: roomInclude })
}

async function addMember(roomId: string, userId: string) {
  await prisma.roomMember.upsert({
    where: { roomId_userId: { roomId, userId } },
    update: {},
    create: { roomId, userId },
  })
  broadcast(roomId, { type: 'room-changed', roomId })
}

// Borra la sala, sus mensajes y las notas de voz guardadas
async function removeRoom(roomId: string) {
  const voices = await prisma.message.findMany({
    where: { roomId, mediaUrl: { not: null } },
    select: { mediaUrl: true },
  })
  broadcast(roomId, { type: 'room-deleted', roomId })
  closeRoom(roomId)
  await prisma.room.delete({ where: { id: roomId } })
  for (const v of voices) {
    if (v.mediaUrl) await removeFile(v.mediaUrl).catch(() => undefined)
  }
}

// Comprueba que la sala existe y que la persona es quien la creo
type OwnedResult =
  { error: readonly [404 | 403, string] } | { room: { id: string; ownerId: string } }

async function loadOwned(roomId: string, userId: string): Promise<OwnedResult> {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    select: { id: true, ownerId: true },
  })
  if (!room) return { error: [404, 'Sala no encontrada'] as const }
  if (room.ownerId !== userId)
    return { error: [403, 'Solo quien creó la sala puede hacer esto'] as const }
  return { room }
}

// Reacciones permitidas
const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🔥', '🎉']

// { '👍': [idDeQuienReacciono, ...] }
function groupReactions(rows: { emoji: string; userId: string }[]): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const r of rows) (out[r.emoji] ??= []).push(r.userId)
  return out
}

export default async function roomRoutes(app: FastifyInstance) {
  // Salas en las que participo
  app.get('/rooms', { preHandler: requireAuth }, async (req) => {
    const rooms = await prisma.room.findMany({
      where: { members: { some: { userId: req.user.sub } } },
      orderBy: { createdAt: 'asc' },
      include: roomInclude,
    })
    return rooms.map(serializeRoom)
  })

  // Salas publicas (para unirse a una). Las privadas no salen aqui
  app.get('/rooms/all', { preHandler: requireAuth }, async () => {
    const rooms = await prisma.room.findMany({
      where: { passwordHash: null },
      orderBy: { createdAt: 'asc' },
      include: roomInclude,
    })
    return rooms.map(serializeRoom)
  })

  app.post('/rooms', { preHandler: requireAuth }, async (req, reply) => {
    const parsed = createRoomSchema.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send({ error: firstIssue(parsed.error) })

    const room = await prisma.room.create({
      data: {
        name: parsed.data.name,
        topic: parsed.data.topic ?? '',
        passwordHash: parsed.data.password ? await bcrypt.hash(parsed.data.password, 10) : null,
        ownerId: req.user.sub,
        members: { create: { userId: req.user.sub, role: 'OWNER' } },
      },
      include: roomInclude,
    })
    return reply.code(201).send(serializeRoom(room))
  })

  // Entrar a una sala privada con su nombre exacto y su contrasena
  app.post('/rooms/join-private', { preHandler: requireAuth }, async (req, reply) => {
    const parsed = joinPrivateSchema.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send({ error: firstIssue(parsed.error) })
    if (isBlocked(req.user.sub)) return reply.code(429).send({ error: TOO_MANY })

    const candidates = await prisma.room.findMany({
      where: {
        name: { equals: parsed.data.name, mode: 'insensitive' },
        passwordHash: { not: null },
      },
      select: { id: true, passwordHash: true },
    })
    for (const c of candidates) {
      if (c.passwordHash && (await bcrypt.compare(parsed.data.password, c.passwordHash))) {
        await addMember(c.id, req.user.sub)
        return serializeRoom(await fullRoom(c.id))
      }
    }
    registerFailure(req.user.sub)
    return reply.code(403).send({ error: 'Nombre o contraseña incorrectos' })
  })

  app.post<{ Params: { id: string } }>(
    '/rooms/:id/join',
    { preHandler: requireAuth },
    async (req, reply) => {
      const parsed = joinRoomSchema.safeParse(req.body ?? {})
      if (!parsed.success) return reply.code(400).send({ error: firstIssue(parsed.error) })

      const room = await prisma.room.findUnique({
        where: { id: req.params.id },
        select: { id: true, passwordHash: true },
      })
      if (!room) return reply.code(404).send({ error: 'Sala no encontrada' })

      const already = await prisma.roomMember.findUnique({
        where: { roomId_userId: { roomId: room.id, userId: req.user.sub } },
      })
      if (!already && room.passwordHash) {
        if (isBlocked(req.user.sub)) return reply.code(429).send({ error: TOO_MANY })
        const ok =
          !!parsed.data.password && (await bcrypt.compare(parsed.data.password, room.passwordHash))
        if (!ok) {
          registerFailure(req.user.sub)
          return reply.code(403).send({ error: 'Contraseña incorrecta' })
        }
      }

      if (!already) await addMember(room.id, req.user.sub)
      return serializeRoom(await fullRoom(room.id))
    },
  )

  // Cambiar nombre, descripcion o contrasena (solo quien creo la sala)
  app.patch<{ Params: { id: string } }>(
    '/rooms/:id',
    { preHandler: requireAuth },
    async (req, reply) => {
      const parsed = updateRoomSchema.safeParse(req.body)
      if (!parsed.success) return reply.code(400).send({ error: firstIssue(parsed.error) })
      const owned = await loadOwned(req.params.id, req.user.sub)
      if ('error' in owned) return reply.code(owned.error[0]).send({ error: owned.error[1] })

      const { name, topic, password, removePassword } = parsed.data
      await prisma.room.update({
        where: { id: owned.room.id },
        data: {
          ...(name !== undefined ? { name } : {}),
          ...(topic !== undefined ? { topic } : {}),
          ...(removePassword
            ? { passwordHash: null }
            : password
              ? { passwordHash: await bcrypt.hash(password, 10) }
              : {}),
        },
      })
      broadcast(owned.room.id, { type: 'room-changed', roomId: owned.room.id })
      return serializeRoom(await fullRoom(owned.room.id))
    },
  )

  // Eliminar la sala con todo su contenido (solo quien la creo)
  app.delete<{ Params: { id: string } }>(
    '/rooms/:id',
    { preHandler: requireAuth },
    async (req, reply) => {
      const owned = await loadOwned(req.params.id, req.user.sub)
      if ('error' in owned) return reply.code(owned.error[0]).send({ error: owned.error[1] })
      await removeRoom(owned.room.id)
      return { ok: true }
    },
  )

  // Personas de la sala (solo para miembros)
  app.get<{ Params: { id: string } }>(
    '/rooms/:id/members',
    { preHandler: requireAuth },
    async (req, reply) => {
      const member = await prisma.roomMember.findUnique({
        where: { roomId_userId: { roomId: req.params.id, userId: req.user.sub } },
      })
      if (!member) return reply.code(403).send({ error: 'No eres miembro de esta sala' })

      const rows = await prisma.roomMember.findMany({
        where: { roomId: req.params.id },
        orderBy: { joinedAt: 'asc' },
        select: {
          role: true,
          user: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
        },
      })
      return rows.map((r) => ({ ...r.user, role: r.role }))
    },
  )

  // Salir de una sala. Si eras quien la creo, pasa a la persona mas antigua; si eras la unica, se elimina
  app.post<{ Params: { id: string } }>(
    '/rooms/:id/leave',
    { preHandler: requireAuth },
    async (req, reply) => {
      const roomId = req.params.id
      const me = req.user.sub
      const member = await prisma.roomMember.findUnique({
        where: { roomId_userId: { roomId, userId: me } },
      })
      if (!member) return reply.code(403).send({ error: 'No eres miembro de esta sala' })

      const others = await prisma.roomMember.findMany({
        where: { roomId, userId: { not: me } },
        orderBy: { joinedAt: 'asc' },
        select: { userId: true },
      })
      if (others.length === 0) {
        await removeRoom(roomId)
        return { ok: true, deleted: true }
      }

      await prisma.$transaction(async (tx) => {
        if (member.role === 'OWNER') {
          const next = others[0].userId
          await tx.room.update({ where: { id: roomId }, data: { ownerId: next } })
          await tx.roomMember.update({
            where: { roomId_userId: { roomId, userId: next } },
            data: { role: 'OWNER' },
          })
        }
        await tx.roomMember.delete({ where: { roomId_userId: { roomId, userId: me } } })
      })
      broadcast(roomId, { type: 'member-removed', roomId, userId: me })
      dropUser(roomId, me)
      return { ok: true, deleted: false }
    },
  )

  // Expulsar a alguien (solo quien creo la sala)
  app.delete<{ Params: { id: string; userId: string } }>(
    '/rooms/:id/members/:userId',
    { preHandler: requireAuth },
    async (req, reply) => {
      const owned = await loadOwned(req.params.id, req.user.sub)
      if ('error' in owned) return reply.code(owned.error[0]).send({ error: owned.error[1] })
      if (req.params.userId === req.user.sub)
        return reply.code(400).send({ error: 'No puedes expulsarte: usa «Salir de la sala»' })

      const { count } = await prisma.roomMember.deleteMany({
        where: { roomId: owned.room.id, userId: req.params.userId },
      })
      if (count === 0) return reply.code(404).send({ error: 'Esa persona no está en la sala' })

      broadcast(owned.room.id, {
        type: 'member-removed',
        roomId: owned.room.id,
        userId: req.params.userId,
      })
      dropUser(owned.room.id, req.params.userId)
      return { ok: true }
    },
  )

  // Historial: los ultimos mensajes, del mas viejo al mas nuevo
  app.get<{ Params: { id: string }; Querystring: { before?: string; limit?: string } }>(
    '/rooms/:id/messages',
    { preHandler: requireAuth },
    async (req, reply) => {
      const member = await prisma.roomMember.findUnique({
        where: { roomId_userId: { roomId: req.params.id, userId: req.user.sub } },
      })
      if (!member) return reply.code(403).send({ error: 'No eres miembro de esta sala' })

      const limit = Math.min(Number(req.query.limit ?? 50) || 50, 100)
      const before = req.query.before ? new Date(req.query.before) : undefined

      const messages = await prisma.message.findMany({
        where: {
          roomId: req.params.id,
          ...(before && !Number.isNaN(before.getTime()) ? { createdAt: { lt: before } } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: {
          sender: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
          reactions: { select: { emoji: true, userId: true } },
          replyTo: { select: replySelect },
        },
      })
      return messages.reverse().map(({ reactions, ...m }) => ({
        ...m,
        reactions: groupReactions(reactions),
      }))
    },
  )

  // Borrar un mensaje: lo puede borrar quien lo escribio o quien creo la sala
  app.delete<{ Params: { id: string; messageId: string } }>(
    '/rooms/:id/messages/:messageId',
    { preHandler: requireAuth },
    async (req, reply) => {
      const msg = await prisma.message.findUnique({
        where: { id: req.params.messageId },
        include: { room: { select: { ownerId: true } } },
      })
      if (!msg || msg.roomId !== req.params.id)
        return reply.code(404).send({ error: 'Mensaje no encontrado' })
      if (msg.senderId !== req.user.sub && msg.room.ownerId !== req.user.sub)
        return reply.code(403).send({ error: 'No puedes borrar este mensaje' })

      await prisma.message.delete({ where: { id: msg.id } })
      if (msg.mediaUrl) await removeFile(msg.mediaUrl).catch(() => undefined)
      broadcast(msg.roomId, { type: 'message-deleted', roomId: msg.roomId, messageId: msg.id })
      return { ok: true }
    },
  )

  // Reaccionar a un mensaje con un emoji (alterna: si ya reaccionaste, se quita)
  app.post<{ Params: { id: string; messageId: string }; Body: { emoji?: string } }>(
    '/rooms/:id/messages/:messageId/reactions',
    { preHandler: requireAuth },
    async (req, reply) => {
      const emoji = req.body?.emoji ?? ''
      if (!REACTIONS.includes(emoji)) return reply.code(400).send({ error: 'Emoji no permitido' })

      const member = await prisma.roomMember.findUnique({
        where: { roomId_userId: { roomId: req.params.id, userId: req.user.sub } },
      })
      if (!member) return reply.code(403).send({ error: 'No eres miembro de esta sala' })
      const msg = await prisma.message.findUnique({
        where: { id: req.params.messageId },
        select: { id: true, roomId: true },
      })
      if (!msg || msg.roomId !== req.params.id)
        return reply.code(404).send({ error: 'Mensaje no encontrado' })

      const key = { messageId: msg.id, userId: req.user.sub, emoji }
      const existing = await prisma.messageReaction.findUnique({
        where: { messageId_userId_emoji: key },
      })
      if (existing) await prisma.messageReaction.delete({ where: { messageId_userId_emoji: key } })
      else await prisma.messageReaction.create({ data: key })

      const rows = await prisma.messageReaction.findMany({
        where: { messageId: msg.id },
        select: { emoji: true, userId: true },
        orderBy: { createdAt: 'asc' },
      })
      const reactions = groupReactions(rows)
      broadcast(msg.roomId, { type: 'reactions', roomId: msg.roomId, messageId: msg.id, reactions })
      return { reactions }
    },
  )
}
