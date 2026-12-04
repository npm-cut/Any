export type User = {
  id: string
  email: string
  username: string
  displayName: string
  bio: string
  avatarUrl: string | null
  bannerUrl: string | null
  bannerColor: string
  location: string | null
  link: string | null
  createdAt: string
}

export type PublicProfile = Omit<User, 'email'>

export type ProfileResponse = {
  user: PublicProfile
  postCount: number
  followerCount: number
  followingCount: number
  isFollowing: boolean
  isMe: boolean
}

export type Person = {
  id: string
  username?: string
  displayName: string
  avatarUrl: string | null
}

export type Room = {
  id: string
  name: string
  topic: string
  ownerId: string
  isPrivate: boolean
  createdAt: string
  memberCount: number
  members: Person[]
}

export type RoomMember = Person & { username: string; role: 'OWNER' | 'MEMBER' }

export type ChatMessage = {
  id: string
  roomId: string
  senderId: string
  type: 'TEXT' | 'VOICE' | 'FILE'
  body: string
  mediaUrl: string | null
  durationS: number | null
  createdAt: string
  sender: { id: string; username: string; displayName: string; avatarUrl: string | null }
  // Emoji -> ids de quienes reaccionaron (no viene en mensajes recien enviados)
  reactions?: Record<string, string[]>
  // El mensaje al que responde (si lo hay y todavia existe)
  replyTo?: {
    id: string
    body: string
    type: 'TEXT' | 'VOICE' | 'FILE'
    sender: { id: string; displayName: string }
  } | null
}

export type Post = {
  id: string
  body: string
  createdAt: string
  author: { id: string; username: string; displayName: string; avatarUrl: string | null }
  likeCount: number
  replyCount: number
  likedByMe: boolean
}

// Pantallas de la app
export type View =
  | { name: 'home' }
  | { name: 'chat'; roomId: string }
  | { name: 'feed' }
  | { name: 'profile'; username: string }
  | { name: 'edit' }
  | { name: 'call' }
