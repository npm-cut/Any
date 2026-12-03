export type User = {
  id: string
  email: string
  username: string
  displayName: string
  bio: string
  avatarUrl: string | null
  bannerColor: string
}

export type Room = {
  id: string
  name: string
  topic: string
  ownerId: string
  createdAt: string
}

export type ChatMessage = {
  id: string
  roomId: string
  senderId: string
  type: 'TEXT' | 'VOICE' | 'FILE'
  body: string
  createdAt: string
  sender: { id: string; username: string; displayName: string; avatarUrl: string | null }
}
