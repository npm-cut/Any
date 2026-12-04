import Avatar from './Avatar'

type Props = {
  id: string
  name: string
  src: string | null
  size: number
  online: boolean
}

// Avatar con un punto verde cuando la persona esta conectada
export default function PresenceAvatar({ id, name, src, size, online }: Props) {
  return (
    <span className="relative inline-flex flex-none">
      <Avatar id={id} name={name} src={src} size={size} />
      {online && (
        <span
          title="En línea"
          className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-[#7FC8A0] ring-2 ring-acero-800"
        />
      )}
    </span>
  )
}
