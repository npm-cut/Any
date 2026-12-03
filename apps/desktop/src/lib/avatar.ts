const COLORS = ['#8FB4D6', '#E8D9B5', '#6FA3CC', '#4682B4', '#D9C8A0', '#A9C7E3']

// Mismo usuario = mismo color siempre
export function avatarColor(id: string): string {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 997
  return COLORS[h % COLORS.length]
}

export function initial(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase()
}
