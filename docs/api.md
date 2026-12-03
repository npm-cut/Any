# Contrato de API (borrador)

Defínanlo juntos antes de programar cada etapa. Los tipos y validaciones viven en `packages/shared`.

## Etapa 1: cuenta y chat
- `POST /auth/register`, `POST /auth/login`
- `GET /rooms`, `POST /rooms`
- `GET /rooms/:id/messages`
- WebSocket `/ws`: enviar y recibir mensajes de una sala

## Etapa 2: perfiles y publicaciones
- `GET /users/:username`, `PATCH /me` (nombre, bio, ubicación, enlace, color de portada)
- `GET /posts` (muro), `POST /posts`, `GET /users/:username/posts`
- `POST /posts/:id/like`, `POST /users/:username/follow`

## Etapa 3: llamadas
- `POST /rooms/:id/call-token` (devuelve el token de LiveKit para entrar a la llamada)

## Etapa 4: archivos
- `POST /me/avatar`, `POST /me/banner`, `POST /rooms/:id/voice-note`
