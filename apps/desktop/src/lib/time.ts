// "ahora", "5 min", "3 h", "2 d" o la fecha si es mas antigua
export function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'ahora'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} h`
  const d = Math.floor(h / 24)
  if (d < 7) return `${d} d`
  return new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short' })
}

export function monthYear(iso: string): string {
  return new Date(iso).toLocaleDateString('es', { month: 'long', year: 'numeric' })
}
