import { useCallback, useRef, useState } from 'react'
import { api } from '../../lib/api'
import type { ChatMessage, Room } from '../../lib/types'
import { useChatSocket, type CallStarted, type RoomEvent } from './useChatSocket'

// Guarda los mensajes de todas las salas, vive mientras haya sesion
// (asi no se pierde nada al cambiar de pantalla)
export function useChatStore(
  rooms: Room[],
  onCallStarted?: (c: CallStarted) => void,
  onRoomEvent?: (e: RoomEvent) => void,
  onNewMessage?: (m: ChatMessage) => void,
) {
  const [messages, setMessages] = useState<Record<string, ChatMessage[]>>({})
  const loaded = useRef(new Set<string>())
  // Mensajes ya vistos: asi el aviso de 'nuevo mensaje' solo salta una vez por mensaje
  const seen = useRef(new Set<string>())
  const onNewRef = useRef(onNewMessage)
  onNewRef.current = onNewMessage

  const addMessage = useCallback((m: ChatMessage) => {
    setMessages((prev) => {
      const list = prev[m.roomId] ?? []
      if (list.some((x) => x.id === m.id)) return prev
      return { ...prev, [m.roomId]: [...list, m] }
    })
  }, [])

  const { connected, send, online } = useChatSocket(
    rooms.map((r) => r.id),
    useCallback(
      (m: ChatMessage) => {
        const fresh = !seen.current.has(m.id)
        seen.current.add(m.id)
        addMessage(m)
        if (fresh) onNewRef.current?.(m)
      },
      [addMessage],
    ),
    onCallStarted,
    (e) => {
      if (e.type === 'message-deleted' && e.messageId) {
        const gone = e.messageId
        setMessages((prev) => {
          const list = prev[e.roomId]
          if (!list) return prev
          return { ...prev, [e.roomId]: list.filter((m) => m.id !== gone) }
        })
        return
      }
      if (e.type === 'reactions' && e.messageId) {
        const id = e.messageId
        setMessages((prev) => {
          const list = prev[e.roomId]
          if (!list) return prev
          return {
            ...prev,
            [e.roomId]: list.map((m) => (m.id === id ? { ...m, reactions: e.reactions ?? {} } : m)),
          }
        })
        return
      }
      onRoomEvent?.(e)
    },
  )

  // Historial: se pide una sola vez por sala y se mezcla con lo que llego en vivo
  const loadHistory = useCallback(async (roomId: string) => {
    if (loaded.current.has(roomId)) return
    loaded.current.add(roomId)
    try {
      const history = await api<ChatMessage[]>(`/rooms/${roomId}/messages`)
      for (const h of history) seen.current.add(h.id)
      setMessages((prev) => {
        const live = prev[roomId] ?? []
        const ids = new Set(history.map((h) => h.id))
        return { ...prev, [roomId]: [...history, ...live.filter((m) => !ids.has(m.id))] }
      })
    } catch (e) {
      loaded.current.delete(roomId)
      throw e
    }
  }, [])

  return { messages, connected, send, loadHistory, online }
}
