import { useCallback, useEffect, useRef, useState } from 'react'
import { WS_URL, getToken } from '../../lib/api'
import type { ChatMessage } from '../../lib/types'

// Mantiene la conexion WebSocket, se reconecta sola y entra a todas las salas del usuario
export type CallStarted = { roomId: string; by: { id: string; displayName: string } }

// Cambios en una sala: cambio de datos o de personas, expulsion/salida de alguien, o sala eliminada
export type RoomEvent = {
  type: 'room-changed' | 'room-deleted' | 'member-removed' | 'message-deleted' | 'reactions'
  roomId: string
  userId?: string
  messageId?: string
  reactions?: Record<string, string[]>
}

export function useChatSocket(
  roomIds: string[],
  onMessage: (m: ChatMessage) => void,
  onCallStarted?: (c: CallStarted) => void,
  onRoomEvent?: (e: RoomEvent) => void,
) {
  const wsRef = useRef<WebSocket | null>(null)
  const idsRef = useRef(roomIds)
  idsRef.current = roomIds
  const onMessageRef = useRef(onMessage)
  onMessageRef.current = onMessage
  const onCallRef = useRef(onCallStarted)
  onCallRef.current = onCallStarted
  const onRoomRef = useRef(onRoomEvent)
  onRoomRef.current = onRoomEvent
  const [connected, setConnected] = useState(false)
  const [online, setOnline] = useState<Set<string>>(new Set())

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
        const data = JSON.parse(String(ev.data)) as {
          type: string
          message?: ChatMessage
          roomId?: string
          by?: CallStarted['by']
          userId?: string
          userIds?: string[]
          messageId?: string
          reactions?: Record<string, string[]>
          online?: boolean
        }
        if (data.type === 'presence-list' && data.userIds) setOnline(new Set(data.userIds))
        if (data.type === 'presence' && data.userId) {
          const id = data.userId
          setOnline((prev) => {
            const next = new Set(prev)
            if (data.online) next.add(id)
            else next.delete(id)
            return next
          })
        }
        if (data.type === 'message' && data.message) onMessageRef.current(data.message)
        if (data.type === 'call-started' && data.roomId && data.by)
          onCallRef.current?.({ roomId: data.roomId, by: data.by })
        if (
          (data.type === 'room-changed' ||
            data.type === 'room-deleted' ||
            data.type === 'member-removed' ||
            data.type === 'message-deleted' ||
            data.type === 'reactions') &&
          data.roomId
        )
          onRoomRef.current?.({
            type: data.type,
            roomId: data.roomId,
            userId: data.userId,
            messageId: data.messageId,
            reactions: data.reactions,
          })
      }
      ws.onclose = () => {
        setConnected(false)
        setOnline(new Set())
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

  const send = useCallback((roomId: string, body: string, replyToId?: string): boolean => {
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN) return false
    ws.send(JSON.stringify({ type: 'message', roomId, body, replyToId }))
    return true
  }, [])

  return { connected, send, online }
}
