import type { FastifyInstance } from 'fastify'
import type { User } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { loginSchema, registerSchema } from '@tu-app/shared'
import { prisma } from '../db.js'
import { requireAuth } from '../auth.js'
import { firstIssue, isUniqueViolation } from '../http.js'

// Nunca se devuelve passwordHash al cliente
function publicUser(u: User) {
  const { passwordHash: _omit, ...rest } = u
  return rest
}

export default async function authRoutes(app: FastifyInstance) {
  app.post('/auth/register', async (req, reply) => {
    const parsed = registerSchema.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send({ error: firstIssue(parsed.error) })
    const { password, username, displayName } = parsed.data
    // El correo se guarda en minusculas para que "Ana@x.com" y "ana@x.com" sean la misma cuenta
    const email = parsed.data.email.toLowerCase()

    const exists = await prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: email, mode: 'insensitive' } },
          { username: { equals: username, mode: 'insensitive' } },
        ],
      },
    })
    if (exists) return reply.code(409).send({ error: 'Ese correo o usuario ya está en uso' })

    try {
      const passwordHash = await bcrypt.hash(password, 10)
      const user = await prisma.user.create({
        data: { email, passwordHash, username, displayName },
      })
      const token = app.jwt.sign({ sub: user.id }, { expiresIn: '7d' })
      return reply.code(201).send({ token, user: publicUser(user) })
    } catch (e) {
      // Dos registros al mismo tiempo con los mismos datos
      if (isUniqueViolation(e))
        return reply.code(409).send({ error: 'Ese correo o usuario ya está en uso' })
      throw e
    }
  })

  app.post('/auth/login', async (req, reply) => {
    const parsed = loginSchema.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send({ error: firstIssue(parsed.error) })

    const user = await prisma.user.findFirst({
      where: { email: { equals: parsed.data.email, mode: 'insensitive' } },
    })
    const ok = user ? await bcrypt.compare(parsed.data.password, user.passwordHash) : false
    if (!user || !ok) return reply.code(401).send({ error: 'Correo o contraseña incorrectos' })

    const token = app.jwt.sign({ sub: user.id }, { expiresIn: '7d' })
    return { token, user: publicUser(user) }
  })

  app.get('/me', { preHandler: requireAuth }, async (req, reply) => {
    const user = await prisma.user.findUnique({ where: { id: req.user.sub } })
    if (!user) return reply.code(404).send({ error: 'Usuario no encontrado' })
    return publicUser(user)
  })
}
