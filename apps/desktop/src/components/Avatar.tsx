import { useState } from 'react'
import { fileUrl } from '../lib/api'
import { avatarColor, initial } from '../lib/avatar'

type Props = { id: string; name: string; size?: number; src?: string | null }

// Foto si la persona subio una; si no (o si no carga), su inicial sobre un color propio
export default function Avatar({ id, name, size = 36, src }: Props) {
  const [broken, setBroken] = useState<string | null>(null)
  const url = broken === src ? undefined : fileUrl(src)
  return (
    <span
      className="flex flex-none items-center justify-center overflow-hidden rounded-full font-bold text-[#0B141D]"
      style={{ width: size, height: size, background: avatarColor(id), fontSize: size * 0.4 }}
    >
      {url ? (
        <img
          src={url}
          alt=""
          className="h-full w-full object-cover"
          draggable={false}
          onError={() => setBroken(src ?? null)}
        />
      ) : (
        initial(name)
      )}
    </span>
  )
}
