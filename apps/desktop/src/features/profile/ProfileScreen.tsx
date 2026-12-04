import { useEffect, useState } from 'react'
import Avatar from '../../components/Avatar'
import { api, fileUrl } from '../../lib/api'
import { monthYear } from '../../lib/time'
import type { Post, ProfileResponse, View } from '../../lib/types'
import PostCard from '../feed/PostCard'

type Props = { username: string; go: (v: View) => void }

export default function ProfileScreen({ username, go }: Props) {
  const [data, setData] = useState<ProfileResponse | null>(null)
  const [posts, setPosts] = useState<Post[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    setData(null)
    setError('')
    Promise.all([
      api<ProfileResponse>(`/users/${encodeURIComponent(username)}`),
      api<Post[]>(`/users/${encodeURIComponent(username)}/posts`),
    ])
      .then(([profile, list]) => {
        setData(profile)
        setPosts(list)
      })
      .catch((e: Error) => setError(e.message))
  }, [username])

  async function toggleFollow() {
    if (!data) return
    try {
      const res = await api<{ following: boolean; followerCount: number }>(
        `/users/${encodeURIComponent(username)}/follow`,
        { body: {} },
      )
      setData({ ...data, isFollowing: res.following, followerCount: res.followerCount })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar')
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
      setData((d) => (d ? { ...d, postCount: Math.max(0, d.postCount - 1) } : d))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo borrar')
    }
  }

  const u = data?.user

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-[780px] flex-col gap-4 pb-6">
        {error && <div className="rounded-2xl bg-peligro/25 px-4 py-2.5 text-sm">{error}</div>}
        {!u && !error && <div className="text-crema-2">Cargando...</div>}

        {u && data && (
          <>
            <section className="overflow-hidden rounded-[26px] bg-acero-800">
              <div
                className="relative h-[200px] overflow-hidden"
                style={
                  u.bannerUrl
                    ? {
                        background: `${u.bannerColor} center / cover url("${fileUrl(u.bannerUrl)}")`,
                      }
                    : { background: u.bannerColor }
                }
                role="img"
                aria-label="Portada del perfil"
              >
                {!u.bannerUrl && (
                  <>
                    <span className="absolute -left-12 -top-14 h-60 w-60 rounded-full bg-white/10" />
                    <span className="absolute -top-8 right-20 h-48 w-48 rounded-full bg-black/10" />
                  </>
                )}
              </div>
              <div className="px-8 pb-7">
                <div className="flex flex-wrap items-end gap-3">
                  <span className="relative -mt-16 rounded-full ring-[6px] ring-acero-800">
                    <Avatar id={u.id} name={u.displayName} src={u.avatarUrl} size={128} />
                  </span>
                  <span className="flex-1" />
                  {data.isMe ? (
                    <>
                      <button
                        onClick={() => go({ name: 'edit' })}
                        className="h-11 cursor-pointer rounded-full border-0 bg-crema px-5 font-semibold text-acero-950 hover:brightness-95"
                      >
                        Editar perfil
                      </button>
                      <button
                        onClick={() => go({ name: 'feed' })}
                        className="h-11 cursor-pointer rounded-full border-0 bg-acero-600 px-5 font-semibold text-crema hover:brightness-110"
                      >
                        Nueva publicación
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={toggleFollow}
                      className={`h-11 cursor-pointer rounded-full px-6 font-semibold ${
                        data.isFollowing
                          ? 'border border-acero-500 bg-transparent text-crema'
                          : 'border-0 bg-acero-500 text-[#0B141D] hover:brightness-110'
                      }`}
                    >
                      {data.isFollowing ? 'Siguiendo' : 'Seguir'}
                    </button>
                  )}
                </div>

                <h1 className="m-0 mt-3 font-display text-[32px] font-bold tracking-tight">
                  {u.displayName}
                </h1>
                <div className="text-crema-2">@{u.username}</div>
                {u.bio && <p className="mb-0 mt-3 max-w-[560px] whitespace-pre-wrap">{u.bio}</p>}

                <div className="mt-3.5 flex flex-wrap gap-x-5 gap-y-1 text-sm text-crema-2">
                  {u.location && <span>📍 {u.location}</span>}
                  {u.link &&
                    (/^https?:\/\//i.test(u.link) ? (
                      <a
                        href={u.link}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="text-crema underline decoration-crema/40 hover:decoration-crema"
                      >
                        🔗 {u.link.replace(/^https?:\/\//i, '')}
                      </a>
                    ) : (
                      <span>🔗 {u.link}</span>
                    ))}
                  <span>📅 Se unió en {monthYear(u.createdAt)}</span>
                </div>
                <div className="mt-3.5 flex gap-6 text-sm text-crema-2">
                  <span>
                    <b className="text-crema">{data.postCount}</b> publicaciones
                  </span>
                  <span>
                    <b className="text-crema">{data.followerCount}</b> seguidores
                  </span>
                  <span>
                    <b className="text-crema">{data.followingCount}</b> siguiendo
                  </span>
                </div>
              </div>
            </section>

            {posts.length === 0 && (
              <div className="rounded-3xl bg-acero-800 p-8 text-center text-crema-2">
                {data.isMe ? 'Aún no has publicado nada.' : 'Todavía no hay publicaciones.'}
              </div>
            )}
            {posts.map((p) => (
              <PostCard
                key={p.id}
                post={p}
                onLike={like}
                onDelete={data?.isMe ? remove : undefined}
                onOpenProfile={(name) => go({ name: 'profile', username: name })}
              />
            ))}
          </>
        )}
      </div>
    </div>
  )
}
