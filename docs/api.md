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

## Archivos (se guardan en `apps/server/uploads`)

| Método | Ruta                                | Descripción                                                                                                                                             |
| ------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/me/avatar`, `/me/banner`          | `multipart/form-data`, campo `file` (PNG, JPG, WebP o GIF, máx. 5 MB) → `{ avatarUrl }` / `{ bannerUrl }` (clave del archivo)                           |
| DELETE | `/me/avatar`, `/me/banner`          | Quita la foto                                                                                                                                           |
| POST   | `/rooms/:id/voice-note?durationS=N` | `multipart/form-data`, campo `file` (audio, máx. 10 MB, 5 min). Crea un mensaje `VOICE` con `mediaUrl` y `durationS` y lo envía a la sala por WebSocket |
| GET    | `/files/<clave>`                    | Descarga (acepta rangos). Pide el token en `Authorization` o en `?token=` (para `<img>` y `<audio>`)                                                    |

## Llamadas (LiveKit)

| Método | Ruta                    | Descripción                                                                                                                                                                                           |
| ------ | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/rooms/:id/call-token` | `{ announce?: boolean }` → `{ token, url }` para conectarse a LiveKit. Solo miembros. Con `announce: true` avisa a la sala por WebSocket: `{ type: "call-started", roomId, by: { id, displayName } }` |

## Pendiente

- Compartir pantalla, llamadas con más de una sala a la vez, publicar el servidor para usarlo entre varias PCs
