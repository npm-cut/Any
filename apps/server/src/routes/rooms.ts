import type { FastifyInstance } from 'fastify'
import { createRoomSchema } from '@tu-app/shared'
import { prisma } from '../db.js'
import { requireAuth } from '../auth.js'

export default async function roomRoutes(app: FastifyInstance) {
  // Salas en las que participo
  app.get('/rooms', { preHandler: requireAuth }, async (req) => {
    return prisma.room.findMany({
      where: { members: { some: { userId: req.user.sub } } },
      orderBy: { createdAt: 'asc' },
    })
  })

  // Todas las salas existentes (para unirse a una)
  app.get('/rooms/all', { preHandler: requireAuth }, async () => {
    return prisma.room.findMany({ orderBy: { createdAt: 'asc' } })
  })

  app.post('/rooms', { preHandler: requireAuth }, async (req, reply) => {
    const parsed = createRoomSchema.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send({ error: 'Datos invalidos' })

    const room = await prisma.room.create({
      data: {
        name: parsed.data.name,
        topic: parsed.data.topic ?? '',
        ownerId: req.user.sub,
        members: { create: { userId: req.user.sub, role: 'OWNER' } },
      },
    })
    return reply.code(201).send(room)
  })

  app.post<{ Params: { id: string } }>('/rooms/:id/join', { preHandler: requireAuth }, async (req, reply) => {
    const room = await prisma.room.findUnique({ where: { id: req.params.id } })
    if (!room) return reply.code(404).send({ error: 'Sala no encontrada' })

    await prisma.roomMember.upsert({
      where: { roomId_userId: { roomId: room.id, userId: req.user.sub } },
      update: {},
      create: { roomId: room.id, userId: req.user.sub },
    })
    return room
  })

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
        include: { sender: { select: { id: true, username: true, displayName: true, avatarUrl: true } } },
      })
      return messages.reverse()
    },
  )
}
