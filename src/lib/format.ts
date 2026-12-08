export function isoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function todayIso(): string {
  return isoDate(new Date())
}

export function dateFromIso(iso: string): Date {
  return new Date(`${iso}T12:00:00`)
}

export function formatDate(iso: string, locale: string, options?: Intl.DateTimeFormatOptions): string {
  const date = dateFromIso(iso)
  return new Intl.DateTimeFormat(locale, options ?? { weekday: 'short', day: 'numeric', month: 'short' }).format(date)
}

export function formatLongDate(iso: string, locale: string): string {
  return formatDate(iso, locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

export function fmtPct(value: number | null | undefined, digits = 0): string {
  if (value == null || Number.isNaN(value)) return '—'
  return `${(value * 100).toFixed(digits)}%`
}

export function fmtPercentInt(value: number | null | undefined): string {
  return value == null ? '—' : `${Math.round(value)}%`
}

export function fmtOdds(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value) || value <= 1) return '—'
  return value.toFixed(2)
}

export function fmtMoney(value: number, currency = 'EUR', locale = 'en-GB'): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(value)
  } catch {
    return value.toFixed(2)
  }
}

export function fmtSignedMoney(value: number, currency = 'EUR', locale = 'en-GB'): string {
  const formatted = fmtMoney(Math.abs(value), currency, locale)
  if (value > 0) return `+${formatted}`
  if (value < 0) return `−${formatted}`
  return formatted
}

export function localeFor(lang: string): string {
  switch (lang) {
    case 'pt':
      return 'pt-PT'
    case 'es':
      return 'es-ES'
    case 'fr':
      return 'fr-FR'
    case 'de':
      return 'de-DE'
    case 'nl':
      return 'nl-NL'
    default:
      return 'en-GB'
  }
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
