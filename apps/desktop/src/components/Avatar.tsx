import { fileUrl } from '../lib/api'
import { avatarColor, initial } from '../lib/avatar'

type Props = { id: string; name: string; size?: number; src?: string | null }

// Foto si la persona subio una; si no, su inicial sobre un color propio
export default function Avatar({ id, name, size = 36, src }: Props) {
  const url = fileUrl(src)
  return (
    <span
      className="flex flex-none items-center justify-center overflow-hidden rounded-full font-bold text-[#0B141D]"
      style={{ width: size, height: size, background: avatarColor(id), fontSize: size * 0.4 }}
    >
      {url ? (
        <img src={url} alt="" className="h-full w-full object-cover" draggable={false} />
      ) : (
        initial(name)
      )}
    </span>
  )
}
