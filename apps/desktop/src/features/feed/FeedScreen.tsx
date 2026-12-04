import { useEffect, useState } from 'react'
import Avatar from '../../components/Avatar'
import { api } from '../../lib/api'
import type { Post, ProfileResponse, User, View } from '../../lib/types'
import PostCard from './PostCard'

type Props = { user: User; go: (v: View) => void }
type Tab = 'all' | 'following'

const MAX = 280

export default function FeedScreen({ user, go }: Props) {
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState<Tab>('all')
  const [me, setMe] = useState<ProfileResponse | null>(null)

  // Resumen de mi perfil para la columna de la derecha
  useEffect(() => {
    api<ProfileResponse>(`/users/${encodeURIComponent(user.username)}`)
      .then(setMe)
      .catch(() => setMe(null))
  }, [user.username])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    api<Post[]>(tab === 'following' ? '/posts?scope=following' : '/posts')
      .then((list) => !cancelled && setPosts(list))
      .catch((e: Error) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [tab])

  async function publish(e: React.FormEvent) {
    e.preventDefault()
    const body = draft.trim()
    if (!body) return
    setBusy(true)
    setError('')
    try {
      const post = await api<Post>('/posts', { body: { body } })
      if (tab === 'all') setPosts((prev) => [post, ...prev])
      setMe((m) => (m ? { ...m, postCount: m.postCount + 1 } : m))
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
        prev.map((p) =>
          p.id === post.id ? { ...p, likedByMe: res.liked, likeCount: res.likeCount } : p,
        ),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar')
    }
  }

  async function remove(post: Post) {
    try {
      await api(`/posts/${post.id}`, { method: 'DELETE' })
      setPosts((prev) => prev.filter((p) => p.id !== post.id))
      setMe((m) => (m ? { ...m, postCount: Math.max(0, m.postCount - 1) } : m))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo borrar')
    }
  }

  const left = MAX - draft.length

  const tabClass = (t: Tab) =>
    `h-10 cursor-pointer rounded-full border-0 px-5 text-sm font-semibold text-crema ${
      tab === t ? 'bg-acero-600' : 'bg-acero-800 hover:brightness-110'
    }`

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-[1000px] items-start gap-6 pb-6">
        <div className="flex min-w-0 max-w-[680px] flex-1 flex-col gap-4">
          <div className="flex items-center gap-2">
            <h1 className="m-0 mr-3 font-display text-[28px] font-bold tracking-tight">
              Publicaciones
            </h1>
            <button className={tabClass('all')} onClick={() => setTab('all')}>
              Para ti
            </button>
            <button className={tabClass('following')} onClick={() => setTab('following')}>
              Siguiendo
            </button>
          </div>

          <form onSubmit={publish} className="flex gap-3.5 rounded-3xl bg-acero-800 p-5">
            <Avatar id={user.id} name={user.displayName} src={user.avatarUrl} size={48} />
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
              {tab === 'following'
                ? 'Aún no hay publicaciones de las personas que sigues.'
                : 'Todavía no hay publicaciones. ¡Escribe la primera!'}
            </div>
          )}
          {posts.map((p) => (
            <PostCard
              key={p.id}
              post={p}
              onLike={like}
              onDelete={p.author.id === user.id ? remove : undefined}
              onOpenProfile={(username) => go({ name: 'profile', username })}
            />
          ))}
        </div>

        <aside className="sticky top-0 hidden w-[280px] flex-none flex-col gap-3 rounded-3xl bg-acero-800 p-5 lg:flex">
          <button
            onClick={() => go({ name: 'profile', username: user.username })}
            className="flex cursor-pointer items-center gap-3 border-0 bg-transparent p-0 text-left text-crema"
          >
            <Avatar id={user.id} name={user.displayName} src={user.avatarUrl} size={52} />
            <span className="min-w-0">
              <span className="block truncate font-display text-lg font-bold">
                {user.displayName}
              </span>
              <span className="block truncate text-sm text-crema-2">@{user.username}</span>
            </span>
          </button>
          {me && (
            <div className="flex justify-between text-center text-sm text-crema-2">
              <span>
                <b className="block text-lg text-crema">{me.postCount}</b>publicaciones
              </span>
              <span>
                <b className="block text-lg text-crema">{me.followerCount}</b>seguidores
              </span>
              <span>
                <b className="block text-lg text-crema">{me.followingCount}</b>siguiendo
              </span>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
