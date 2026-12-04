// Prueba de humo: registra un usuario, crea una sala, envia un mensaje por WebSocket y lee el historial.
// Uso (con el servidor corriendo):  pnpm --filter server smoke
const API = process.env.API_URL ?? 'http://localhost:3000'
const WS = API.replace('http', 'ws')

async function api(path, body, token, method) {
  const res = await fetch(API + path, {
    method: method ?? (body ? 'POST' : 'GET'),
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`${path} -> ${res.status} ${JSON.stringify(json)}`)
  return json
}

const id = Math.random().toString(36).slice(2, 8)
const { token, user } = await api('/auth/register', {
  email: `prueba-${id}@example.com`,
  password: 'contrasena123',
  username: `prueba_${id}`,
  displayName: 'Prueba ' + id,
})
console.log('1. Registro OK:', user.username)

await api('/auth/login', { email: user.email, password: 'contrasena123' })
console.log('2. Login OK')

const room = await api('/rooms', { name: 'Sala ' + id, topic: 'prueba' }, token)
console.log('3. Sala creada:', room.name)

const ws = new WebSocket(`${WS}/ws?token=${token}`)
const received = new Promise((resolve, reject) => {
  const timer = setTimeout(
    () => reject(new Error('El WebSocket no devolvio el mensaje a tiempo')),
    5000,
  )
  ws.addEventListener('message', (ev) => {
    const data = JSON.parse(ev.data)
    if (data.type === 'joined')
      ws.send(JSON.stringify({ type: 'message', roomId: room.id, body: 'Hola desde la prueba' }))
    if (data.type === 'message') {
      clearTimeout(timer)
      resolve(data.message)
    }
    if (data.type === 'error') {
      clearTimeout(timer)
      reject(new Error(data.error))
    }
  })
  ws.addEventListener('open', () => ws.send(JSON.stringify({ type: 'join', roomId: room.id })))
  ws.addEventListener('error', () => reject(new Error('No se pudo abrir el WebSocket')))
})
const msg = await received
console.log('4. Mensaje en tiempo real OK:', msg.body)
ws.close()

const history = await api(`/rooms/${room.id}/messages`, undefined, token)
if (history.length !== 1)
  throw new Error('El historial deberia tener 1 mensaje y tiene ' + history.length)
console.log('5. Historial OK:', history.length, 'mensaje')

// --- Etapa 2: perfiles, publicaciones, likes y seguidores ---
const perfil = await api(`/users/${user.username}`, undefined, token)
if (!perfil.isMe || perfil.postCount !== 0)
  throw new Error('Perfil propio inesperado: ' + JSON.stringify(perfil))
console.log('6. Perfil OK:', perfil.user.displayName)

const editado = await api(
  '/me',
  { bio: 'Mi biografia', location: 'Chile', bannerColor: '#4682B4' },
  token,
  'PATCH',
)
if (editado.bio !== 'Mi biografia') throw new Error('PATCH /me no guardo la biografia')
console.log('7. Editar perfil OK')

const post = await api('/posts', { body: 'Mi primera publicacion' }, token)
const feed = await api('/posts', undefined, token)
if (!feed.some((p) => p.id === post.id)) throw new Error('La publicacion no aparece en el muro')
const propios = await api(`/users/${user.username}/posts`, undefined, token)
if (propios.length !== 1) throw new Error('La publicacion no aparece en el perfil')
console.log('8. Publicacion en el muro y en el perfil OK')

const like1 = await api(`/posts/${post.id}/like`, {}, token)
const like2 = await api(`/posts/${post.id}/like`, {}, token)
if (!like1.liked || like1.likeCount !== 1 || like2.liked || like2.likeCount !== 0)
  throw new Error('El like no alterna bien')
console.log('9. Like y quitar like OK')

const otro = await api('/auth/register', {
  email: `otro-${id}@example.com`,
  password: 'contrasena123',
  username: `otro_${id}`,
  displayName: 'Otro ' + id,
})
const seguir = await api(`/users/${user.username}/follow`, {}, otro.token)
if (!seguir.following || seguir.followerCount !== 1) throw new Error('Seguir no funciono')
console.log('10. Seguir OK')

// --- Pulido: correo sin distinguir mayusculas, validaciones, personas y muro "Siguiendo" ---
const mayus = await api('/auth/login', {
  email: user.email.toUpperCase(),
  password: 'contrasena123',
})
if (!mayus.token) throw new Error('El login no acepto el correo en mayusculas')
console.log('11. Login con correo en mayusculas OK')

const malo = await fetch(API + '/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: `x-${id}@example.com`,
    password: 'contrasena123',
    username: 'con espacios',
    displayName: 'X',
  }),
})
if (malo.status !== 400)
  throw new Error('Deberia rechazar un usuario con espacios y respondio ' + malo.status)
console.log('12. Validacion de usuario OK:', (await malo.json()).error)

const personas = await api('/users', undefined, token)
if (!personas.some((p) => p.username === otro.user.username))
  throw new Error('/users no lista a la otra persona')
console.log('13. Lista de personas OK')

const siguiendo = await api('/posts?scope=following', undefined, otro.token)
if (!siguiendo.some((p) => p.id === post.id))
  throw new Error('El muro "Siguiendo" no muestra la publicacion')
console.log('14. Muro "Siguiendo" OK')

const salas = await api('/rooms', undefined, token)
if (salas[0].memberCount !== 1 || salas[0].members.length !== 1)
  throw new Error('La sala no trae sus miembros')
console.log('15. Salas con miembros OK')

console.log('\nTodo funciona.')
