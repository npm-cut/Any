import type { FastifyInstance } from 'fastify'
import { profileUpdateSchema } from '@tu-app/shared'
import { prisma } from '../db.js'
import { requireAuth } from '../auth.js'
import { firstIssue } from '../http.js'

// Campos que cualquier persona puede ver de un perfil (nunca email ni passwordHash)
export const profileSelect = {
  id: true,
  username: true,
  displayName: true,
  bio: true,
  avatarUrl: true,
  bannerUrl: true,
  bannerColor: true,
  location: true,
  link: true,
  createdAt: true,
} as const

export default async function userRoutes(app: FastifyInstance) {
  // Otras personas de la app (las mas nuevas primero), para el panel "Personas"
  app.get('/users', { preHandler: requireAuth }, async (req) => {
    return prisma.user.findMany({
      where: { NOT: { id: req.user.sub } },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { id: true, username: true, displayName: true, avatarUrl: true },
    })
  })

  app.get<{ Params: { username: string } }>(
    '/users/:username',
    { preHandler: requireAuth },
    async (req, reply) => {
      const user = await prisma.user.findUnique({
        where: { username: req.params.username },
        select: profileSelect,
      })
      if (!user) return reply.code(404).send({ error: 'Usuario no encontrado' })

      const [postCount, followerCount, followingCount, follow] = await Promise.all([
        prisma.post.count({ where: { authorId: user.id, replyToId: null } }),
        prisma.follow.count({ where: { followedId: user.id } }),
        prisma.follow.count({ where: { followerId: user.id } }),
        prisma.follow.findUnique({
          where: { followerId_followedId: { followerId: req.user.sub, followedId: user.id } },
        }),
      ])
      return {
        user,
        postCount,
        followerCount,
        followingCount,
        isFollowing: follow !== null,
        isMe: user.id === req.user.sub,
      }
    },
  )

  // Editar mi perfil
  app.patch('/me', { preHandler: requireAuth }, async (req, reply) => {
    const parsed = profileUpdateSchema.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send({ error: firstIssue(parsed.error) })
    const d = parsed.data

    if (d.username) {
      const taken = await prisma.user.findFirst({
        where: { username: { equals: d.username, mode: 'insensitive' }, NOT: { id: req.user.sub } },
      })
      if (taken) return reply.code(409).send({ error: 'Ese nombre de usuario ya está en uso' })
    }

    return prisma.user.update({
      where: { id: req.user.sub },
      data: {
        displayName: d.displayName,
        username: d.username,
        bio: d.bio,
        bannerColor: d.bannerColor,
        // texto vacio = borrar el dato
        location: d.location === undefined ? undefined : d.location || null,
        link: d.link === undefined ? undefined : d.link || null,
      },
      select: { ...profileSelect, email: true },
    })
  })

  // Seguir / dejar de seguir (alterna)
  app.post<{ Params: { username: string } }>(
    '/users/:username/follow',
    { preHandler: requireAuth },
    async (req, reply) => {
      const target = await prisma.user.findUnique({
        where: { username: req.params.username },
        select: { id: true },
      })
      if (!target) return reply.code(404).send({ error: 'Usuario no encontrado' })
      if (target.id === req.user.sub) {
        return reply.code(400).send({ error: 'No puedes seguirte a ti mismo' })
      }

      const key = { followerId: req.user.sub, followedId: target.id }
      const existing = await prisma.follow.findUnique({ where: { followerId_followedId: key } })
      if (existing) await prisma.follow.delete({ where: { followerId_followedId: key } })
      else await prisma.follow.create({ data: key })

      const followerCount = await prisma.follow.count({ where: { followedId: target.id } })
      return { following: !existing, followerCount }
    },
  )
}
