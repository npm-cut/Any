import type { FastifyInstance } from 'fastify'
import { AccessToken } from 'livekit-server-sdk'
import { callTokenSchema } from '@tu-app/shared'
import { prisma } from '../db.js'
import { requireAuth } from '../auth.js'
import { broadcast } from '../ws.js'

export default async function callRoutes(app: FastifyInstance) {
  // Entrada a la llamada de una sala: devuelve un token de LiveKit y la direccion del servidor de LiveKit
  app.post<{ Params: { id: string } }>(
    '/rooms/:id/call-token',
    { preHandler: requireAuth },
    async (req, reply) => {
      const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = process.env
      if (!LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) {
        return reply.code(503).send({ error: 'Las llamadas no están configuradas en el servidor' })
      }

      const member = await prisma.roomMember.findUnique({
        where: { roomId_userId: { roomId: req.params.id, userId: req.user.sub } },
      })
      if (!member) return reply.code(403).send({ error: 'No eres miembro de esta sala' })

      const parsed = callTokenSchema.safeParse(req.body ?? {})
      const announce = parsed.success && parsed.data.announce === true

      const user = await prisma.user.findUnique({
        where: { id: req.user.sub },
        select: { id: true, displayName: true, avatarUrl: true },
      })
      if (!user) return reply.code(404).send({ error: 'Usuario no encontrado' })

      const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
        identity: user.id,
        name: user.displayName,
        ttl: '2h',
        metadata: JSON.stringify({ avatarUrl: user.avatarUrl }),
      })
      at.addGrant({
        roomJoin: true,
        room: `sala-${req.params.id}`,
        canPublish: true,
        canSubscribe: true,
      })
      const token = await at.toJwt()

      // Aviso a los demas miembros conectados: "X inicio una llamada"
      if (announce) {
        broadcast(req.params.id, {
          type: 'call-started',
          roomId: req.params.id,
          by: { id: user.id, displayName: user.displayName },
        })
      }
      return { token, url: LIVEKIT_URL }
    },
  )
}
