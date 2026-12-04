import { z } from 'zod'

// Contrato compartido entre cliente y servidor: se escribe una vez y los dos lo usan.

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  username: z.string().min(3).max(24),
  displayName: z.string().min(1).max(40),
})

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

export const profileUpdateSchema = z.object({
  displayName: z.string().min(1).max(40).optional(),
  username: z.string().min(3).max(24).optional(),
  bio: z.string().max(160).optional(),
  location: z.string().max(60).optional(),
  link: z.union([z.literal(''), z.string().url()]).optional(),
  bannerColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
})

export const createPostSchema = z.object({
  body: z.string().min(1).max(280),
  replyToId: z.string().uuid().optional(),
})

export const createRoomSchema = z.object({
  name: z.string().min(1).max(40),
  topic: z.string().max(120).optional(),
})

// Mensajes que el cliente envia por WebSocket
export const wsClientMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('join'), roomId: z.string().uuid() }),
  z.object({
    type: z.literal('message'),
    roomId: z.string().uuid(),
    body: z.string().min(1).max(2000),
  }),
])

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>
export type CreatePostInput = z.infer<typeof createPostSchema>
export type CreateRoomInput = z.infer<typeof createRoomSchema>
export type WsClientMessage = z.infer<typeof wsClientMessageSchema>
