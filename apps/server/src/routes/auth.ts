import type { FastifyInstance } from 'fastify'
import type { User } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { loginSchema, registerSchema } from '@tu-app/shared'
import { prisma } from '../db.js'
import { requireAuth } from '../auth.js'

// Nunca se devuelve passwordHash al cliente
function publicUser(u: User) {
  const { passwordHash: _omit, ...rest } = u
  return rest
}

export default async function authRoutes(app: FastifyInstance) {
  app.post('/auth/register', async (req, reply) => {
    const parsed = registerSchema.safeParse(req.body)
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Datos invalidos', details: parsed.error.flatten() })
    }
    const { email, password, username, displayName } = parsed.data

    const exists = await prisma.user.findFirst({ where: { OR: [{ email }, { username }] } })
    if (exists) return reply.code(409).send({ error: 'Correo o usuario ya en uso' })

    const passwordHash = await bcrypt.hash(password, 10)
    const user = await prisma.user.create({
      data: { email, passwordHash, username, displayName },
    })
    const token = app.jwt.sign({ sub: user.id }, { expiresIn: '7d' })
    return reply.code(201).send({ token, user: publicUser(user) })
  })

  app.post('/auth/login', async (req, reply) => {
    const parsed = loginSchema.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send({ error: 'Datos invalidos' })

    const user = await prisma.user.findUnique({ where: { email: parsed.data.email } })
    const ok = user ? await bcrypt.compare(parsed.data.password, user.passwordHash) : false
    if (!user || !ok) return reply.code(401).send({ error: 'Correo o contrasena incorrectos' })

    const token = app.jwt.sign({ sub: user.id }, { expiresIn: '7d' })
    return { token, user: publicUser(user) }
  })

  app.get('/me', { preHandler: requireAuth }, async (req, reply) => {
    const user = await prisma.user.findUnique({ where: { id: req.user.sub } })
    if (!user) return reply.code(404).send({ error: 'Usuario no encontrado' })
    return publicUser(user)
  })
}
