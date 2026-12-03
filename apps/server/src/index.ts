import Fastify from 'fastify'
import cors from '@fastify/cors'
import websocket from '@fastify/websocket'

const app = Fastify({ logger: true })

await app.register(cors, { origin: true })
await app.register(websocket)

// Meta de la etapa 0: esta ruta responde "ok"
app.get('/health', async () => 'ok')

// Tiempo real (etapa 1): por ahora solo devuelve lo que recibe
app.get('/ws', { websocket: true }, (socket) => {
  socket.on('message', (data: unknown) => socket.send(String(data)))
})

const port = Number(process.env.PORT ?? 3000)
await app.listen({ port, host: '0.0.0.0' })
