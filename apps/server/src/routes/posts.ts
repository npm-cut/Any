import type { FastifyInstance } from 'fastify'
import { createPostSchema } from '@tu-app/shared'
import { prisma } from '../db.js'
import { requireAuth } from '../auth.js'
import { firstIssue } from '../http.js'

const postInclude = (userId: string) => ({
  author: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
  _count: { select: { likes: true, replies: true } },
  likes: { where: { userId }, select: { userId: true } },
})

type PostRow = {
  id: string
  body: string
  createdAt: Date
  author: { id: string; username: string; displayName: string; avatarUrl: string | null }
  _count: { likes: number; replies: number }
  likes: { userId: string }[]
}

// Forma que ve el cliente: conteos y si yo le di like
function serialize(p: PostRow) {
  return {
    id: p.id,
    body: p.body,
    createdAt: p.createdAt,
    author: p.author,
    likeCount: p._count.likes,
    replyCount: p._count.replies,
    likedByMe: p.likes.length > 0,
  }
}

type PageQuery = { before?: string; limit?: string; scope?: string }

function pageArgs(q: PageQuery) {
  const limit = Math.min(Number(q.limit ?? 30) || 30, 100)
  const before = q.before ? new Date(q.before) : undefined
  const createdAt = before && !Number.isNaN(before.getTime()) ? { lt: before } : undefined
  return { limit, createdAt }
}

export default async function postRoutes(app: FastifyInstance) {
  // Muro: todas las publicaciones, las mas nuevas primero
  app.get<{ Querystring: PageQuery }>('/posts', { preHandler: requireAuth }, async (req) => {
    const { limit, createdAt } = pageArgs(req.query)
    const posts = await prisma.post.findMany({
      where: {
        replyToId: null,
        ...(createdAt ? { createdAt } : {}),
        // scope=following: solo lo de las personas que sigo
        ...(req.query.scope === 'following'
          ? { author: { followers: { some: { followerId: req.user.sub } } } }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: postInclude(req.user.sub),
    })
    return posts.map(serialize)
  })

  // Publicaciones de una persona (lo que se ve en su perfil)
  app.get<{ Params: { username: string }; Querystring: PageQuery }>(
    '/users/:username/posts',
    { preHandler: requireAuth },
    async (req, reply) => {
      const user = await prisma.user.findUnique({
        where: { username: req.params.username },
        select: { id: true },
      })
      if (!user) return reply.code(404).send({ error: 'Usuario no encontrado' })

      const { limit, createdAt } = pageArgs(req.query)
      const posts = await prisma.post.findMany({
        where: { authorId: user.id, replyToId: null, ...(createdAt ? { createdAt } : {}) },
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: postInclude(req.user.sub),
      })
      return posts.map(serialize)
    },
  )

  app.post('/posts', { preHandler: requireAuth }, async (req, reply) => {
    const parsed = createPostSchema.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send({ error: firstIssue(parsed.error) })

    const post = await prisma.post.create({
      data: {
        authorId: req.user.sub,
        body: parsed.data.body,
        replyToId: parsed.data.replyToId,
      },
      include: postInclude(req.user.sub),
    })
    return reply.code(201).send(serialize(post))
  })

  // Dar / quitar "me gusta" (alterna)
  app.post<{ Params: { id: string } }>(
    '/posts/:id/like',
    { preHandler: requireAuth },
    async (req, reply) => {
      const post = await prisma.post.findUnique({
        where: { id: req.params.id },
        select: { id: true },
      })
      if (!post) return reply.code(404).send({ error: 'Publicacion no encontrada' })

      const key = { postId: post.id, userId: req.user.sub }
      const existing = await prisma.postLike.findUnique({ where: { postId_userId: key } })
      if (existing) await prisma.postLike.delete({ where: { postId_userId: key } })
      else await prisma.postLike.create({ data: key })

      const likeCount = await prisma.postLike.count({ where: { postId: post.id } })
      return { liked: !existing, likeCount }
    },
  )

  // Borrar una publicacion propia (sus "me gusta" se borran con ella y las respuestas quedan sueltas)
  app.delete<{ Params: { id: string } }>(
    '/posts/:id',
    { preHandler: requireAuth },
    async (req, reply) => {
      const post = await prisma.post.findUnique({
        where: { id: req.params.id },
        select: { id: true, authorId: true },
      })
      if (!post) return reply.code(404).send({ error: 'Publicacion no encontrada' })
      if (post.authorId !== req.user.sub)
        return reply.code(403).send({ error: 'Solo puedes borrar tus publicaciones' })
      await prisma.post.delete({ where: { id: post.id } })
      return { ok: true }
    },
  )
}
