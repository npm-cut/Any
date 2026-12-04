// Primer mensaje de error de una validacion de zod, listo para mostrar a la persona
export function firstIssue(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? 'Datos inválidos'
}

// Error P2002 de Prisma = se violo una restriccion de unicidad
export function isUniqueViolation(e: unknown): boolean {
  return (
    typeof e === 'object' && e !== null && 'code' in e && (e as { code: unknown }).code === 'P2002'
  )
}
