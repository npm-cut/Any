// Prueba de humo: registra un usuario, crea una sala, envia un mensaje por WebSocket y lee el historial.
// Uso (con el servidor corriendo):  pnpm --filter server smoke
const API = process.env.API_URL ?? 'http://localhost:3000'
const WS = API.replace('http', 'ws')

async function api(path, body, token) {
  const res = await fetch(API + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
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
  const timer = setTimeout(() => reject(new Error('El WebSocket no devolvio el mensaje a tiempo')), 5000)
  ws.addEventListener('message', (ev) => {
    const data = JSON.parse(ev.data)
    if (data.type === 'joined') ws.send(JSON.stringify({ type: 'message', roomId: room.id, body: 'Hola desde la prueba' }))
    if (data.type === 'message') { clearTimeout(timer); resolve(data.message) }
    if (data.type === 'error') { clearTimeout(timer); reject(new Error(data.error)) }
  })
  ws.addEventListener('open', () => ws.send(JSON.stringify({ type: 'join', roomId: room.id })))
  ws.addEventListener('error', () => reject(new Error('No se pudo abrir el WebSocket')))
})
const msg = await received
console.log('4. Mensaje en tiempo real OK:', msg.body)
ws.close()

const history = await api(`/rooms/${room.id}/messages`, undefined, token)
if (history.length !== 1) throw new Error('El historial deberia tener 1 mensaje y tiene ' + history.length)
console.log('5. Historial OK:', history.length, 'mensaje')
console.log('\nTodo funciona.')
