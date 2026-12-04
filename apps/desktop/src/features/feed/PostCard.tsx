import Avatar from '../../components/Avatar'
import { timeAgo } from '../../lib/time'
import type { Post } from '../../lib/types'

type Props = {
  post: Post
  onLike: (post: Post) => void
  onOpenProfile: (username: string) => void
}

export default function PostCard({ post, onLike, onOpenProfile }: Props) {
  return (
    <article className="flex gap-3.5 rounded-3xl bg-acero-800 p-5">
      <button
        onClick={() => onOpenProfile(post.author.username)}
        aria-label={`Perfil de ${post.author.displayName}`}
        className="h-fit cursor-pointer border-0 bg-transparent p-0"
      >
        <Avatar
          id={post.author.id}
          name={post.author.displayName}
          src={post.author.avatarUrl}
          size={48}
        />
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
        </div>
      </div>
    </article>
  )
}
