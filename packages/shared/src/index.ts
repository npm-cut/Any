import { z } from 'zod'

// Contrato compartido entre cliente y servidor: se escribe una vez y los dos lo usan.

const usernameSchema = z
  .string()
  .min(3, 'El usuario debe tener al menos 3 caracteres')
  .max(24, 'El usuario puede tener hasta 24 caracteres')
  .regex(/^[A-Za-z0-9_]+$/, 'El usuario solo puede tener letras, números y guion bajo')

const httpUrl = z
  .string()
  .refine((v) => /^https?:\/\/\S+$/i.test(v), 'El enlace debe empezar por http:// o https://')

export const registerSchema = z.object({
  email: z.string().trim().email('Escribe un correo válido'),
  // bcrypt solo usa los primeros 72 caracteres
  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres')
    .max(72, 'La contraseña puede tener hasta 72 caracteres'),
  username: usernameSchema,
  displayName: z.string().trim().min(1, 'Escribe tu nombre').max(40, 'El nombre es muy largo'),
})

export const loginSchema = z.object({
  email: z.string().trim().email('Escribe un correo válido'),
  password: z.string().min(1, 'Escribe tu contraseña'),
})

export const profileUpdateSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'Escribe tu nombre')
    .max(40, 'El nombre es muy largo')
    .optional(),
  username: usernameSchema.optional(),
  bio: z.string().max(160, 'La biografía puede tener hasta 160 caracteres').optional(),
  location: z.string().max(60, 'La ubicación es muy larga').optional(),
  link: z.union([z.literal(''), httpUrl]).optional(),
  bannerColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color no válido')
    .optional(),
})

export const createPostSchema = z.object({
  body: z.string().trim().min(1, 'Escribe algo para publicar').max(280, 'Máximo 280 caracteres'),
  replyToId: z.string().uuid().optional(),
})

const roomPassword = z
  .string()
  .min(4, 'La contraseña de la sala debe tener al menos 4 caracteres')
  .max(72, 'La contraseña de la sala puede tener hasta 72 caracteres')

export const createRoomSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Escribe un nombre para la sala')
    .max(40, 'El nombre es muy largo'),
  topic: z.string().trim().max(120, 'La descripción es muy larga').optional(),
  // Con contraseña la sala es privada (no aparece en la lista general)
  password: roomPassword.optional(),
})

// Cambios que puede hacer quien creó la sala
export const updateRoomSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Escribe un nombre para la sala')
    .max(40, 'El nombre es muy largo')
    .optional(),
  topic: z.string().trim().max(120, 'La descripción es muy larga').optional(),
  password: roomPassword.optional(),
  removePassword: z.boolean().optional(),
})

// Entrar a una sala por su id (la contraseña solo hace falta si es privada)
export const joinRoomSchema = z.object({ password: z.string().max(72).optional() })

// Entrar a una sala privada con su nombre exacto y su contraseña
export const joinPrivateSchema = z.object({
  name: z.string().trim().min(1, 'Escribe el nombre de la sala').max(40, 'El nombre es muy largo'),
  password: z.string().min(1, 'Escribe la contraseña de la sala').max(72),
})

// Pedir entrada a una llamada. announce=true avisa a la sala de que empezaste la llamada
export const callTokenSchema = z.object({ announce: z.boolean().optional() })

// Mensajes que el cliente envia por WebSocket
export const wsClientMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('join'), roomId: z.string().uuid() }),
  z.object({
    type: z.literal('message'),
    roomId: z.string().uuid(),
    body: z.string().min(1).max(2000),
    replyToId: z.string().uuid().optional(),
  }),
])

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>
export type CreatePostInput = z.infer<typeof createPostSchema>
export type CreateRoomInput = z.infer<typeof createRoomSchema>
export type UpdateRoomInput = z.infer<typeof updateRoomSchema>
export type JoinPrivateInput = z.infer<typeof joinPrivateSchema>
export type CallTokenInput = z.infer<typeof callTokenSchema>
export type WsClientMessage = z.infer<typeof wsClientMessageSchema>
