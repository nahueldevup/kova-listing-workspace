import type { PublicationRead } from '../../lib/api/types'
import { formatSizesSummary } from './similarity'

/** Datos de la ficha base tal como se editan en pantalla (autoguardado). */
export type SheetDraft = {
  name: string
  color: string
  basePrice: string
  condition: string
  useSizes: boolean
  sizes: string[]
  description: string
  tags: string[]
}

export function draftFromPublication(publication: PublicationRead): SheetDraft {
  const price = Number(publication.base_price)
  return {
    name: publication.name,
    color: publication.color ?? '',
    basePrice: price > 0 ? String(Math.round(price)) : '',
    condition: publication.condition ?? '',
    useSizes: publication.use_sizes,
    sizes: [...publication.sizes],
    description: publication.description ?? '',
    tags: [...publication.tags],
  }
}

export type SellerForCopy = {
  id: number
  name: string
  neighborhood: string | null
  price_factor_pct: number
  suggested_tone: string | null
}

export const CONDITION_OPTIONS = [
  'Nuevo con caja',
  'Nuevo sin caja',
  'Usado · excelente',
  'Usado · bueno',
] as const

export const SIZE_OPTIONS = ['35', '36', '37', '38', '39', '40', '41', '42', '43', '44'] as const

export function digitsOnly(value: string): string {
  return value.replace(/[^\d]/g, '').slice(0, 9)
}

export function formatDigits(value: string | number | null | undefined): string {
  const digits = digitsOnly(String(value ?? ''))
  return digits ? Number(digits).toLocaleString('es-AR') : ''
}

/** Precio del vendedor: base × factor %, redondeado a múltiplos de $500. */
export function calcSellerPrice(basePrice: string | number | null, factorPct: number): number {
  const base = Number(basePrice) || 0
  return Math.max(0, Math.round((base * factorPct) / 100 / 500) * 500)
}

function tokensOf(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 2)
}

export type VariantCopy = { title: string; description: string; tags: string[] }

/** Variante determinista de título, descripción y etiquetas para un vendedor. */
export function makeVariantCopy(
  sheet: SheetDraft,
  seller: SellerForCopy,
  seed: number,
  extraNote = '',
): VariantCopy {
  const tone = seller.suggested_tone || 'Directo'
  const barrio = seller.neighborhood?.trim() || 'tu zona'
  const index = seller.id
  const name = sheet.name.trim() || 'Producto'
  const color = sheet.color.trim()
  const full = color ? `${name} ${color}` : name
  const condition = sheet.condition.trim() || 'Nuevo'
  const nouns = sheet.useSizes
    ? ['Zapatillas', 'Par de', 'Calzado', 'Zapas']
    : ['Disponible', 'En venta', 'Excelente', 'Promo']
  const noun = nouns[(index + seed) % nouns.length]
  const hooks: Record<string, string[]> = {
    Directo: [
      `${full} — ${condition}`,
      `${noun} ${full} | ${barrio}`,
      `${full} · Entrega en ${barrio}`,
      `${full} (${condition}) lista para retirar`,
    ],
    'Cercano barrio': [
      `${full} por zona ${barrio} — coordinamos hoy`,
      `${noun} ${full}, retiro cómodo en ${barrio}`,
      `${full} · lo probás en ${barrio}`,
      `En ${barrio}: ${full} · ${condition}`,
    ],
    'Oportunidad hoy': [
      `Hoy ${full} — ${condition} en ${barrio}`,
      `Oportunidad: ${full} · entrega rápida`,
      `${full} — precio efectivo zona ${barrio}`,
      `${full} disponible hoy (${barrio})`,
    ],
    Minimalista: [
      `${full} · ${condition}`,
      `${full} / ${barrio}`,
      `${noun} ${full}`,
      `${full} — ${color || condition}`,
    ],
  }
  const options = hooks[tone] ?? hooks.Directo
  const title = (options[(index * 3 + seed) % options.length] ?? full).replace(/\s+/g, ' ').trim()

  const note = extraNote.trim()
  const sizes =
    sheet.useSizes && sheet.sizes.length > 0 ? ` Talles: ${formatSizesSummary(sheet.sizes)}.` : ''
  const closings: Record<string, string> = {
    Directo: `Retiro por ${barrio} o punto a coordinar. Efectivo o transferencia. Consultá por mensaje.`,
    'Cercano barrio': `Estoy por ${barrio}, nos encontramos en el día y revisás tranquilo antes de pagar. Escribime sin compromiso.`,
    'Oportunidad hoy': `Entrego hoy mismo en ${barrio} o envíos a coordinar. Respondo rápido. Acepto efectivo y transferencia.`,
    Minimalista: `Estado: ${condition}. Zona: ${barrio}. Consultas por mensaje privado.`,
  }
  const description = [
    `${full} (${condition}).${sizes}`,
    sheet.description.trim(),
    `${closings[tone] ?? closings.Directo}${note ? ` ${note}` : ''}`,
  ]
    .filter(Boolean)
    .join('\n')

  const tagSet = new Set<string>(sheet.tags.map((tag) => tag.toLowerCase()))
  for (const token of tokensOf(name).slice(0, 2)) tagSet.add(token)
  if (color) tagSet.add(color.toLowerCase())
  tagSet.add(barrio.toLowerCase())
  if (tone === 'Oportunidad hoy') tagSet.add('entrega hoy')
  if (tone === 'Cercano barrio') tagSet.add('retiro en mano')
  tagSet.add('efectivo o transferencia')
  return { title, description, tags: Array.from(tagSet).slice(0, 9) }
}

/**
 * Genera una variante evitando repetir títulos ya usados por otros vendedores.
 */
export function makeUniqueVariantCopy(
  sheet: SheetDraft,
  seller: SellerForCopy,
  existingTitles: string[],
  startSeed = 1,
): VariantCopy {
  const normalizedExisting = new Set(existingTitles.map((item) => item.trim().toLowerCase()))
  let fallback: VariantCopy | null = null
  for (let offset = 0; offset < 24; offset += 1) {
    const candidate = makeVariantCopy(sheet, seller, startSeed + offset)
    if (!fallback) fallback = candidate
    if (!normalizedExisting.has(candidate.title.trim().toLowerCase())) {
      return candidate
    }
  }
  return fallback ?? makeVariantCopy(sheet, seller, startSeed)
}

/**
 * Normaliza un teléfono argentino para enlaces `wa.me`:
 * quita símbolos, `0` inicial, `15` tras el código de área y antepone `549` si falta.
 */
export function normalizeWhatsappPhoneAr(raw: string | null | undefined): string | null {
  let digits = String(raw ?? '').replace(/\D/g, '')
  if (digits.length < 8) return null
  if (digits.startsWith('549') && digits.length >= 12) {
    return digits
  }
  if (digits.startsWith('54') && digits.length >= 11) {
    const rest = digits.slice(2).replace(/^0/, '')
    return `549${rest}`
  }
  if (digits.startsWith('0')) {
    digits = digits.slice(1)
  }
  if (digits.length === 12) {
    if (digits.slice(2, 4) === '15') {
      digits = `${digits.slice(0, 2)}${digits.slice(4)}`
    } else if (digits.slice(3, 5) === '15') {
      digits = `${digits.slice(0, 3)}${digits.slice(5)}`
    } else if (digits.slice(4, 6) === '15') {
      digits = `${digits.slice(0, 4)}${digits.slice(6)}`
    }
  }
  if (digits.length === 10) {
    return `549${digits}`
  }
  return digits
}

/**
 * Elige fotos del pool priorizando portadas menos usadas y rotando el resto
 * según el índice del vendedor. El primero es la portada.
 */
export function chooseDistinctPhotos(
  poolIds: number[],
  sellerIndex: number,
  usedCovers: Record<number, number>,
  count = 3,
): number[] {
  if (poolIds.length === 0) return []
  const take = Math.min(count, poolIds.length)
  const size = poolIds.length
  const ranked = poolIds
    .map((id, position) => ({ id, position, used: usedCovers[id] ?? 0 }))
    .sort(
      (a, b) =>
        a.used - b.used ||
        ((a.position - sellerIndex + size * 10) % size) -
          ((b.position - sellerIndex + size * 10) % size),
    )
  const cover = ranked[0]?.id as number
  const rest = poolIds.filter((id) => id !== cover)
  const rotated = rest.map((_, offset) => rest[(offset + sellerIndex) % rest.length] as number)
  return [cover, ...rotated].slice(0, take)
}

export function formatPriceAr(value: number | string | null | undefined): string {
  const numeric = Number(value)
  if (!numeric) return '$0'
  return `$${Math.round(numeric).toLocaleString('es-AR')}`
}

export function buildKitText(
  sheet: SheetDraft,
  assignment: {
    title: string
    price: number | string | null
    description: string | null
    tags: string[]
    photoCount: number
  },
  neighborhood: string | null,
  mode: 'all' | 'wa',
): string {
  const price = formatPriceAr(assignment.price)
  const sizes =
    sheet.useSizes && sheet.sizes.length > 0 ? `Talles: ${formatSizesSummary(sheet.sizes)}` : ''
  if (mode === 'wa') {
    return [
      `*${assignment.title}*`,
      `Precio: *${price}*`,
      neighborhood ? `Zona: ${neighborhood}` : '',
      `Condición: ${sheet.condition || '—'}`,
      sizes,
      '',
      assignment.description ?? '',
      '',
      `Etiquetas: ${assignment.tags.join(', ')}`,
      `_(${assignment.photoCount} foto${assignment.photoCount === 1 ? '' : 's'} limpia${assignment.photoCount === 1 ? '' : 's'} para adjuntar en orden)_`,
    ]
      .filter((line, index, all) => line !== '' || (index > 0 && all[index - 1] !== ''))
      .join('\n')
  }
  return [
    `TÍTULO:\n${assignment.title}`,
    `PRECIO: ${price}`,
    `CONDICIÓN: ${sheet.condition || '—'}`,
    neighborhood ? `UBICACIÓN: ${neighborhood}` : '',
    sizes ? sizes.toUpperCase() : '',
    `DESCRIPCIÓN:\n${assignment.description ?? ''}`,
    `ETIQUETAS: ${assignment.tags.join(', ')}`,
  ]
    .filter(Boolean)
    .join('\n\n')
}
