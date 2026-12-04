import { useState } from 'react'
import Avatar from '../../components/Avatar'
import { timeAgo } from '../../lib/time'
import type { Post } from '../../lib/types'

type Props = {
  post: Post
  onLike: (post: Post) => void
  onOpenProfile: (username: string) => void
  // Solo en mis publicaciones: pide borrarla
  onDelete?: (post: Post) => void
}

export default function PostCard({ post, onLike, onOpenProfile, onDelete }: Props) {
  const [confirming, setConfirming] = useState(false)

  return (
    <article className="flex gap-3.5 rounded-3xl bg-acero-800 p-5">
      <button
        onClick={() => onOpenProfile(post.author.username)}
        aria-label={`Perfil de ${post.author.displayName}`}
        className="h-fit cursor-pointer border-0 bg-transparent p-0"
      >
        <Avatar id={post.author.id} name={post.author.displayName} size={48} />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <button
            onClick={() => onOpenProfile(post.author.username)}
            className="cursor-pointer border-0 bg-transparent p-0 text-[15px] font-bold text-crema"
          >
            {post.author.displayName}
          </button>
          <span className="text-crema-2">
            @{post.author.username} · {timeAgo(post.createdAt)}
          </span>
        </div>
        <p className="mb-3 mt-1 whitespace-pre-wrap break-words">{post.body}</p>
        <div className="flex items-center gap-6 text-sm text-crema-2">
          <span>💬 {post.replyCount}</span>
          <button
            onClick={() => onLike(post)}
            aria-pressed={post.likedByMe}
            className={`cursor-pointer border-0 bg-transparent p-0 text-sm ${
              post.likedByMe ? 'font-bold text-[#E8A0A0]' : 'text-crema-2'
            }`}
          >
            {post.likedByMe ? '♥' : '♡'} {post.likeCount}
          </button>
          {onDelete && (
            <button
              onClick={() => (confirming ? onDelete(post) : setConfirming(true))}
              onBlur={() => setConfirming(false)}
              className={`ml-auto cursor-pointer rounded-full border-0 px-3 py-1 text-sm ${
                confirming ? 'bg-peligro font-bold text-crema' : 'bg-transparent text-crema-2'
              }`}
            >
              {confirming ? '¿Borrar publicación?' : '🗑 Borrar'}
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
