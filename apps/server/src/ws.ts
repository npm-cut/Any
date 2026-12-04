import type { FastifyInstance } from 'fastify'
import type { WebSocket } from 'ws'
import { wsClientMessageSchema } from '@tu-app/shared'
import { prisma } from './db.js'

// Lo que se muestra del mensaje al que se responde
export const replySelect = {
  id: true,
  body: true,
  type: true,
  sender: { select: { id: true, displayName: true } },
} as const

// Para cada sala, los sockets conectados que estan escuchando
const rooms = new Map<string, Set<WebSocket>>()

// A que persona pertenece cada socket (para poder sacar a alguien de una sala)
const owners = new WeakMap<WebSocket, string>()

// Quien esta conectado ahora (una persona puede tener varias ventanas abiertas)
const sockets = new Set<WebSocket>()
const online = new Map<string, number>()

function announce(userId: string, isOnline: boolean) {
  const text = JSON.stringify({ type: 'presence', userId, online: isOnline })
  for (const s of sockets) if (s.readyState === 1) s.send(text)
}

// Deja de enviar a esa persona lo que pase en la sala (la expulsaron o salio)
export function dropUser(roomId: string, userId: string) {
  const set = rooms.get(roomId)
  if (!set) return
  for (const s of set) if (owners.get(s) === userId) set.delete(s)
}

// La sala se elimino: nadie mas escucha en ella
export function closeRoom(roomId: string) {
  rooms.delete(roomId)
}

export function broadcast(roomId: string, payload: unknown) {
  const text = JSON.stringify(payload)
  for (const s of rooms.get(roomId) ?? []) {
    if (s.readyState === 1) s.send(text)
  }
}

function sendJson(socket: WebSocket, payload: unknown) {
  socket.send(JSON.stringify(payload))
}

export default async function wsRoutes(app: FastifyInstance) {
  // El cliente se conecta a /ws?token=<jwt> y luego manda {type:'join'} y {type:'message'}
  app.get<{ Querystring: { token?: string } }>('/ws', { websocket: true }, (socket, req) => {
    let userId: string
    try {
      userId = app.jwt.verify<{ sub: string }>(req.query.token ?? '').sub
    } catch {
      socket.close(4401, 'No autorizado')
      return
    }

    owners.set(socket, userId)
    const joined = new Set<string>()

    sockets.add(socket)
    const count = (online.get(userId) ?? 0) + 1
    online.set(userId, count)
    sendJson(socket, { type: 'presence-list', userIds: [...online.keys()] })
    if (count === 1) announce(userId, true)

    socket.on('message', async (raw: unknown) => {
      try {
        const parsed = wsClientMessageSchema.safeParse(JSON.parse(String(raw)))
        if (!parsed.success) return sendJson(socket, { type: 'error', error: 'Mensaje invalido' })
        const msg = parsed.data

        const member = await prisma.roomMember.findUnique({
          where: { roomId_userId: { roomId: msg.roomId, userId } },
        })
        if (!member)
          return sendJson(socket, { type: 'error', error: 'No eres miembro de esta sala' })

        if (msg.type === 'join') {
          if (!rooms.has(msg.roomId)) rooms.set(msg.roomId, new Set())
          rooms.get(msg.roomId)!.add(socket)
          joined.add(msg.roomId)
          return sendJson(socket, { type: 'joined', roomId: msg.roomId })
        }

        // type === 'message': se guarda y se reenvia a todos en la sala
        // Solo se puede responder a un mensaje de la misma sala
        let replyToId: string | undefined
        if (msg.replyToId) {
          const target = await prisma.message.findUnique({
            where: { id: msg.replyToId },
            select: { roomId: true },
          })
          if (target?.roomId === msg.roomId) replyToId = msg.replyToId
        }

        const saved = await prisma.message.create({
          data: { roomId: msg.roomId, senderId: userId, body: msg.body, replyToId },
          include: {
            sender: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
            replyTo: { select: replySelect },
          },
        })
        broadcast(msg.roomId, { type: 'message', message: saved })
      } catch {
        sendJson(socket, { type: 'error', error: 'Error al procesar el mensaje' })
      }
    })

    socket.on('close', () => {
      sockets.delete(socket)
      const left = (online.get(userId) ?? 1) - 1
      if (left <= 0) {
        online.delete(userId)
        announce(userId, false)
      } else online.set(userId, left)
      for (const roomId of joined) rooms.get(roomId)?.delete(socket)
    })
  })
}
