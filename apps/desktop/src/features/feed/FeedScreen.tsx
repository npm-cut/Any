import { useEffect, useState } from 'react'
import Avatar from '../../components/Avatar'
import TopBar from '../../components/TopBar'
import { api } from '../../lib/api'
import type { Post, User, View } from '../../lib/types'
import PostCard from './PostCard'

type Props = { user: User; go: (v: View) => void; onLogout: () => void }

const MAX = 280

export default function FeedScreen({ user, go, onLogout }: Props) {
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api<Post[]>('/posts')
      .then(setPosts)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  async function publish(e: React.FormEvent) {
    e.preventDefault()
    const body = draft.trim()
    if (!body) return
    setBusy(true)
    setError('')
    try {
      const post = await api<Post>('/posts', { body: { body } })
      setPosts((prev) => [post, ...prev])
      setDraft('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo publicar')
    } finally {
      setBusy(false)
    }
  }

  async function like(post: Post) {
    try {
      const res = await api<{ liked: boolean; likeCount: number }>(`/posts/${post.id}/like`, {
        body: {},
      })
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, likedByMe: res.liked, likeCount: res.likeCount } : p)),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar')
    }
  }

  const left = MAX - draft.length

  return (
    <div className="flex h-screen flex-col gap-4 bg-acero-900 p-4 text-[15px] leading-snug">
      <TopBar user={user} view={{ name: 'feed' }} go={go} onLogout={onLogout} />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-[680px] flex-col gap-4 pb-6">
          <h1 className="m-0 font-display text-[28px] font-bold tracking-tight">Publicaciones</h1>

          <form onSubmit={publish} className="flex gap-3.5 rounded-3xl bg-acero-800 p-5">
            <Avatar id={user.id} name={user.displayName} size={48} />
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value.slice(0, MAX))}
                placeholder="¿Qué quieres contar?"
                rows={3}
                className="resize-none rounded-2xl border-0 bg-acero-700 p-4 text-[15px] text-crema outline-none focus:ring-2 focus:ring-acero-500"
              />
              <div className="flex items-center justify-end gap-4">
                <span className={`text-sm ${left < 20 ? 'text-[#E8A0A0]' : 'text-crema-2'}`}>
                  {left}
                </span>
                <button
                  type="submit"
                  disabled={busy || !draft.trim()}
                  className="h-11 cursor-pointer rounded-full border-0 bg-acero-500 px-6 text-[15px] font-bold text-[#0B141D] hover:brightness-110 disabled:opacity-50"
                >
                  Publicar
                </button>
              </div>
            </div>
          </form>

          {error && <div className="rounded-2xl bg-peligro/25 px-4 py-2.5 text-sm">{error}</div>}
          {loading && <div className="text-crema-2">Cargando...</div>}
          {!loading && posts.length === 0 && (
            <div className="rounded-3xl bg-acero-800 p-8 text-center text-crema-2">
              Todavía no hay publicaciones. ¡Escribe la primera!
            </div>
          )}
          {posts.map((p) => (
            <PostCard
              key={p.id}
              post={p}
              onLike={like}
              onOpenProfile={(username) => go({ name: 'profile', username })}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
