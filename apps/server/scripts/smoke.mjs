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

// --- Etapa 4: archivos ---
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
  'base64',
)
async function subir(path, blob, nombre, tk) {
  const form = new FormData()
  form.append('file', blob, nombre)
  const res = await fetch(API + path, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + tk },
    body: form,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`${path} -> ${res.status} ${JSON.stringify(json)}`)
  return json
}

const foto = await subir('/me/avatar', new Blob([PNG], { type: 'image/png' }), 'foto.png', token)
const descarga = await fetch(`${API}/files/${foto.avatarUrl}?token=${token}`)
if (descarga.status !== 200 || descarga.headers.get('content-type') !== 'image/png')
  throw new Error('No se pudo descargar la foto de perfil')
console.log('16. Foto de perfil subida y descargada OK')

const sinToken = await fetch(`${API}/files/${foto.avatarUrl}`)
if (sinToken.status !== 401)
  throw new Error('Un archivo sin token deberia dar 401 y dio ' + sinToken.status)
console.log('17. Archivos protegidos con token OK')

const malFormato = await fetch(API + '/me/avatar', {
  method: 'POST',
  headers: { Authorization: 'Bearer ' + token },
  body: (() => {
    const f = new FormData()
    f.append('file', new Blob(['hola'], { type: 'text/plain' }), 'a.txt')
    return f
  })(),
})
if (malFormato.status !== 415)
  throw new Error('Deberia rechazar un .txt como foto y dio ' + malFormato.status)
console.log('18. Formato de imagen validado OK')

const nota = await subir(
  `/rooms/${room.id}/voice-note?durationS=3`,
  new Blob([Buffer.alloc(2048, 1)], { type: 'audio/webm;codecs=opus' }),
  'nota.webm',
  token,
)
if (nota.type !== 'VOICE' || nota.durationS !== 3 || !nota.mediaUrl)
  throw new Error('La nota de voz no se guardo bien')
const rango = await fetch(`${API}/files/${nota.mediaUrl}?token=${token}`, {
  headers: { Range: 'bytes=0-9' },
})
if (rango.status !== 206)
  throw new Error('El audio deberia aceptar rangos (206) y dio ' + rango.status)
const hist2 = await api(`/rooms/${room.id}/messages`, undefined, token)
if (!hist2.some((m) => m.id === nota.id && m.type === 'VOICE'))
  throw new Error('La nota no aparece en el historial')
console.log('19. Nota de voz guardada, con rangos y en el historial OK')

const quitarRes = await fetch(API + '/me/avatar', {
  method: 'DELETE',
  headers: { Authorization: 'Bearer ' + token },
})
const quitar = await quitarRes.json()
if (quitar.avatarUrl !== null) throw new Error('No se pudo quitar la foto')
console.log('20. Quitar foto OK')

// --- Etapa 3: llamadas ---
const llamada = await api(`/rooms/${room.id}/call-token`, { announce: false }, token)
if (!llamada.token || !llamada.url) throw new Error('El token de llamada no llego completo')
console.log('21. Token de llamada OK')

const ajena = await fetch(`${API}/rooms/${room.id}/call-token`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + otro.token },
  body: '{}',
})
if (ajena.status !== 403)
  throw new Error('Una persona ajena a la sala deberia recibir 403 y recibio ' + ajena.status)
console.log('22. Llamada solo para miembros OK')

// --- Salas privadas y gestion de salas ---
async function raw(path, { method = 'GET', body, token: t } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(t ? { Authorization: 'Bearer ' + t } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  return { status: res.status, json: await res.json().catch(() => ({})) }
}

const privada = await api('/rooms', { name: 'Secreta ' + id, password: 'clave1234' }, token)
if (!privada.isPrivate || 'passwordHash' in privada)
  throw new Error('La sala privada no se creo bien o filtra el hash')
const publicas = await api('/rooms/all', undefined, otro.token)
if (publicas.some((r) => r.id === privada.id))
  throw new Error('Una sala privada no deberia salir en la lista publica')
console.log('23. Sala privada creada y oculta de la lista OK')

const sinClave = await raw(`/rooms/${privada.id}/join`, {
  method: 'POST',
  body: {},
  token: otro.token,
})
if (sinClave.status !== 403)
  throw new Error('Entrar sin contrasena deberia dar 403 y dio ' + sinClave.status)
const malNombre = await raw('/rooms/join-private', {
  method: 'POST',
  body: { name: privada.name, password: 'incorrecta' },
  token: otro.token,
})
if (malNombre.status !== 403) throw new Error('Contrasena incorrecta deberia dar 403')
const dentro = await api(
  '/rooms/join-private',
  { name: privada.name.toUpperCase(), password: 'clave1234' },
  otro.token,
)
if (dentro.id !== privada.id)
  throw new Error('No se pudo entrar a la sala privada con nombre y contrasena')
console.log('24. Entrar a la sala privada con nombre y contrasena OK')

const personasSala = await api(`/rooms/${privada.id}/members`, undefined, otro.token)
if (personasSala.length !== 2) throw new Error('Deberia haber 2 personas en la sala privada')
const renombrar = await raw(`/rooms/${privada.id}`, {
  method: 'PATCH',
  body: { name: 'Otro nombre' },
  token: otro.token,
})
if (renombrar.status !== 403) throw new Error('Solo quien creo la sala puede editarla')
const editada = await api(
  `/rooms/${privada.id}`,
  { topic: 'Nueva descripcion', removePassword: true },
  token,
  'PATCH',
)
if (editada.isPrivate || editada.topic !== 'Nueva descripcion')
  throw new Error('No se pudo editar la sala ni quitarle la contrasena')
const ahoraPublica = await api('/rooms/all', undefined, otro.token)
if (!ahoraPublica.some((r) => r.id === privada.id))
  throw new Error('Sin contrasena deberia ser publica')
console.log('25. Editar sala y quitar contrasena OK')

const expulsarse = await raw(`/rooms/${privada.id}/members/${user.id}`, { method: 'DELETE', token })
if (expulsarse.status !== 400) throw new Error('Nadie puede expulsarse a si mismo')
const expulsion = await raw(`/rooms/${privada.id}/members/${otro.user.id}`, {
  method: 'DELETE',
  token,
})
if (expulsion.status !== 200) throw new Error('No se pudo expulsar: ' + expulsion.status)
const tras = await raw(`/rooms/${privada.id}/messages`, { token: otro.token })
if (tras.status !== 403) throw new Error('Una persona expulsada no deberia ver la sala')
console.log('26. Expulsar personas OK')

await api(`/rooms/${privada.id}/join`, {}, otro.token)
const salir = await api(`/rooms/${privada.id}/leave`, {}, otro.token)
if (salir.deleted) throw new Error('Salir no deberia eliminar una sala con mas personas')
const eliminarAjena = await raw(`/rooms/${privada.id}`, { method: 'DELETE', token: otro.token })
if (eliminarAjena.status !== 403) throw new Error('Solo quien creo la sala puede eliminarla')
const eliminar = await raw(`/rooms/${privada.id}`, { method: 'DELETE', token })
if (eliminar.status !== 200) throw new Error('No se pudo eliminar la sala: ' + eliminar.status)
const gone = await raw(`/rooms/${privada.id}/messages`, { token })
if (gone.status !== 403) throw new Error('La sala eliminada no deberia existir')
console.log('27. Salir y eliminar sala OK')

console.log('\nTodo funciona.')
