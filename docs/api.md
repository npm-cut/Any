# Contrato de API

Los tipos y validaciones viven en `packages/shared` (zod). Todas las rutas, salvo registro y login, piden `Authorization: Bearer <token>`. Los errores llegan como `{ "error": "mensaje en español" }`.

## Cuenta

| Método | Ruta             | Descripción                                                                                                          |
| ------ | ---------------- | -------------------------------------------------------------------------------------------------------------------- |
| POST   | `/auth/register` | Crea la cuenta. `{ email, password, username, displayName }` → `{ token, user }`. El correo no distingue mayúsculas. |
| POST   | `/auth/login`    | `{ email, password }` → `{ token, user }`                                                                            |
| GET    | `/me`            | Mi usuario                                                                                                           |
| PATCH  | `/me`            | Edita `displayName`, `username`, `bio`, `location`, `link` (http/https), `bannerColor`                               |

## Personas y perfiles

| Método | Ruta                      | Descripción                                                             |
| ------ | ------------------------- | ----------------------------------------------------------------------- |
| GET    | `/users`                  | Las 10 personas más nuevas (sin mí)                                     |
| GET    | `/users/:username`        | `{ user, postCount, followerCount, followingCount, isFollowing, isMe }` |
| POST   | `/users/:username/follow` | Seguir / dejar de seguir (alterna)                                      |

## Salas y chat

| Método | Ruta                  | Descripción                                                     |
| ------ | --------------------- | --------------------------------------------------------------- |
| GET    | `/rooms`              | Mis salas, con `memberCount` y los primeros 4 `members`         |
| GET    | `/rooms/all`          | Todas las salas (para unirse)                                   |
| POST   | `/rooms`              | `{ name, topic? }` → la sala creada                             |
| POST   | `/rooms/:id/join`     | Unirse a una sala                                               |
| GET    | `/rooms/:id/messages` | Historial (`before`, `limit` ≤ 100), del más viejo al más nuevo |

### WebSocket `/ws?token=<jwt>`

- Cliente → servidor: `{ "type": "join", "roomId" }` y `{ "type": "message", "roomId", "body" }`
- Servidor → cliente: `{ "type": "message", "message" }` (a todos los miembros conectados de la sala)

## Publicaciones

| Método | Ruta                     | Descripción                                                                             |
| ------ | ------------------------ | --------------------------------------------------------------------------------------- |
| GET    | `/posts`                 | Muro. `?scope=following` solo muestra a quienes sigo. Paginación con `before` y `limit` |
| GET    | `/users/:username/posts` | Publicaciones de una persona                                                            |
| POST   | `/posts`                 | `{ body, replyToId? }` (máx. 280 caracteres)                                            |
| POST   | `/posts/:id/like`        | Me gusta / quitar (alterna)                                                             |

## Pendiente

- Etapa 3 (llamadas): `POST /rooms/:id/call-token`
- Etapa 4 (archivos): `POST /me/avatar`, `POST /me/banner`, `POST /rooms/:id/voice-note`
