import { useEffect, useState } from 'react'

const API_URL = 'http://localhost:3000'

export default function App() {
  const [estado, setEstado] = useState('comprobando...')

  useEffect(() => {
    fetch(`${API_URL}/health`)
      .then((r) => r.text())
      .then((t) => setEstado(t))
      .catch(() => setEstado('sin conexion con el servidor'))
  }, [])

  return (
    <main className="min-h-screen bg-acero-900 p-8 text-crema">
      <h1 className="text-3xl font-bold">Tu App</h1>
      <p className="mt-2 text-crema-2">Etapa 0: proyecto base funcionando.</p>
      <div className="mt-6 inline-block rounded-full bg-acero-600 px-5 py-2">
        Servidor: {estado}
      </div>
    </main>
  )
}
