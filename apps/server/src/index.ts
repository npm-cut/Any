import Fastify from 'fastify'
import cors from '@fastify/cors'
import jwt from '@fastify/jwt'
import websocket from '@fastify/websocket'
import authRoutes from './routes/auth.js'
import roomRoutes from './routes/rooms.js'
import userRoutes from './routes/users.js'
import postRoutes from './routes/posts.js'
import wsRoutes from './ws.js'

const secret = process.env.JWT_SECRET
if (!secret) throw new Error('Falta JWT_SECRET en el archivo .env')

const app = Fastify({ logger: true })

await app.register(cors, { origin: true })
await app.register(jwt, { secret })
await app.register(websocket)

app.get('/health', async () => 'ok')

await app.register(authRoutes)
await app.register(roomRoutes)
await app.register(userRoutes)
await app.register(postRoutes)
await app.register(wsRoutes)

const port = Number(process.env.PORT ?? 3000)
await app.listen({ port, host: '0.0.0.0' })
