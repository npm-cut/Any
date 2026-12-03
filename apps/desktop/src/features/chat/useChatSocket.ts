import { useCallback, useEffect, useRef, useState } from 'react'
import { WS_URL, getToken } from '../../lib/api'
import type { ChatMessage } from '../../lib/types'

// Mantiene la conexion WebSocket, se reconecta sola y entra a todas las salas del usuario
export function useChatSocket(roomIds: string[], onMessage: (m: ChatMessage) => void) {
  const wsRef = useRef<WebSocket | null>(null)
  const idsRef = useRef(roomIds)
  idsRef.current = roomIds
  const onMessageRef = useRef(onMessage)
  onMessageRef.current = onMessage
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    let closed = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const connect = () => {
      const ws = new WebSocket(`${WS_URL}/ws?token=${getToken() ?? ''}`)
      wsRef.current = ws
      ws.onopen = () => {
        setConnected(true)
        for (const id of idsRef.current) ws.send(JSON.stringify({ type: 'join', roomId: id }))
      }
      ws.onmessage = (ev) => {
        const data = JSON.parse(String(ev.data)) as { type: string; message?: ChatMessage }
        if (data.type === 'message' && data.message) onMessageRef.current(data.message)
      }
      ws.onclose = () => {
        setConnected(false)
        if (!closed) timer = setTimeout(connect, 2000)
      }
    }
    connect()

    return () => {
      closed = true
      if (timer) clearTimeout(timer)
      wsRef.current?.close()
    }
  }, [])

  // Si el usuario crea o se une a una sala nueva, se entra a ella sin reconectar
  const idsKey = roomIds.join(',')
  useEffect(() => {
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) {
      for (const id of idsRef.current) ws.send(JSON.stringify({ type: 'join', roomId: id }))
    }
  }, [idsKey])

  const send = useCallback((roomId: string, body: string): boolean => {
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN) return false
    ws.send(JSON.stringify({ type: 'message', roomId, body }))
    return true
  }, [])

  return { connected, send }
}
