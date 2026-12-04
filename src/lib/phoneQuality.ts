/**
 * Normaliza un celular mexicano: quita todo lo que no sea número y el prefijo 52 / 521.
 */
export function normalizeMxPhone(phone: string | null | undefined): string {
  let digits = (phone ?? '').replace(/\D/g, '')
  if (digits.startsWith('521') && digits.length === 13) digits = digits.slice(3)
  else if (digits.startsWith('52') && digits.length === 12) digits = digits.slice(2)
  return digits
}

const SEQUENTIAL_FAKES = new Set(['1234567890', '0123456789'])

/**
 * true si el celular falta o es claramente falso:
 * vacío, < 10 dígitos, todos los dígitos iguales (5555555555, 0000000000)
 * o secuencias 1234567890 / 0123456789.
 */
export function isFakeOrMissingPhone(phone: string | null | undefined): boolean {
  const digits = normalizeMxPhone(phone)
  if (!digits || digits.length < 10) return true
  if (/^(\d)\1+$/.test(digits)) return true
  if (SEQUENTIAL_FAKES.has(digits)) return true
  return false
}