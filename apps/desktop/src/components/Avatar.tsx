import { avatarColor, initial } from '../lib/avatar'

export default function Avatar({
  id,
  name,
  size = 36,
}: {
  id: string
  name: string
  size?: number
}) {
  return (
    <span
      className="flex flex-none items-center justify-center rounded-full font-bold text-[#0B141D]"
      style={{ width: size, height: size, background: avatarColor(id), fontSize: size * 0.4 }}
    >
      {initial(name)}
    </span>
  )
}
