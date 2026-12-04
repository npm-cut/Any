import Fastify, { type FastifyError } from 'fastify'
import cors from '@fastify/cors'
import jwt from '@fastify/jwt'
import websocket from '@fastify/websocket'
import multipart from '@fastify/multipart'
import authRoutes from './routes/auth.js'
import roomRoutes from './routes/rooms.js'
import userRoutes from './routes/users.js'
import postRoutes from './routes/posts.js'
import fileRoutes from './routes/files.js'
import callRoutes from './routes/calls.js'
import { ensureStorage } from './storage.js'
import wsRoutes from './ws.js'

const secret = process.env.JWT_SECRET
if (!secret) throw new Error('Falta JWT_SECRET en el archivo .env')

const app = Fastify({ logger: true })

await app.register(cors, { origin: true })
await app.register(jwt, { secret })
await app.register(websocket)

app.get('/health', async () => 'ok')

// Respuestas de error siempre en JSON y sin detalles internos
app.setNotFoundHandler((_req, reply) => reply.code(404).send({ error: 'Ruta no encontrada' }))
app.setErrorHandler((err: FastifyError, req, reply) => {
  const status = err.statusCode ?? 500
  if (status >= 500) {
    req.log.error(err)
    return reply.code(500).send({ error: 'Error interno del servidor' })
  }
  return reply.code(status).send({ error: err.message })
})

await app.register(multipart, { limits: { files: 1 } })
await app.register(authRoutes)
await app.register(roomRoutes)
await app.register(userRoutes)
await app.register(postRoutes)
await app.register(fileRoutes)
await app.register(callRoutes)
await app.register(wsRoutes)

await ensureStorage()

const port = Number(process.env.PORT ?? 3000)
await app.listen({ port, host: '0.0.0.0' })
