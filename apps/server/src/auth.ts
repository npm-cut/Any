import type { FastifyReply, FastifyRequest } from 'fastify'

// El token guarda el id del usuario en "sub"
declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: string }
    user: { sub: string }
  }
}

// Se usa como preHandler en las rutas que exigen sesion iniciada
export async function requireAuth(req: FastifyRequest, reply: FastifyReply) {
  try {
    await req.jwtVerify()
  } catch {
    return reply.code(401).send({ error: 'No autorizado' })
  }
}
