import type { PublicationRead } from '../../lib/api/types'

export const TITLE_SIMILARITY_THRESHOLD = 0.78

export function normalizeTokens(text: string | null | undefined): string[] {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 2 || /^\d+$/.test(token))
}

export function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  let intersection = 0
  for (const token of a) {
    if (b.has(token)) {
      intersection += 1
    }
  }
  const union = a.size + b.size - intersection
  return union > 0 ? intersection / union : 1
}

export type TitleSimilarityAlert = {
  pct: number
  otherSellerId: number
  otherSellerName: string
}

export type DuplicateCoverAlert = {
  otherSellerId: number
  otherSellerName: string
}

export type AssignmentAlertsMap = {
  similar: Record<number, TitleSimilarityAlert>
  duplicateCover: Record<number, DuplicateCoverAlert>
}

export function computeAssignmentAlerts(publication: PublicationRead): AssignmentAlertsMap {
  const productTokens = new Set(
    normalizeTokens(`${publication.name ?? ''} ${publication.color ?? ''}`),
  )
  const list = publication.assignments ?? []
  const tokenMap = new Map<number, Set<string>>()

  for (const assignment of list) {
    const tokens = new Set(normalizeTokens(assignment.title))
    for (const baseToken of productTokens) {
      tokens.delete(baseToken)
    }
    tokenMap.set(assignment.id, tokens)
  }

  const similar: Record<number, TitleSimilarityAlert> = {}
  const duplicateCover: Record<number, DuplicateCoverAlert> = {}

  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = list[i]
      const b = list[j]
      if (!a || !b) continue

      const tokensA = tokenMap.get(a.id) ?? new Set<string>()
      const tokensB = tokenMap.get(b.id) ?? new Set<string>()
      // Solo alerta si ambos títulos tienen contenido significativo.
      if (a.title.trim() && b.title.trim()) {
        const score = jaccardSimilarity(tokensA, tokensB)
        if (score >= TITLE_SIMILARITY_THRESHOLD) {
          const pct = Math.round(score * 100)
          if (!similar[a.id] || pct > similar[a.id].pct) {
            similar[a.id] = { pct, otherSellerId: b.seller_id, otherSellerName: b.seller_name }
          }
          if (!similar[b.id] || pct > similar[b.id].pct) {
            similar[b.id] = { pct, otherSellerId: a.seller_id, otherSellerName: a.seller_name }
          }
        }
      }

      const coverA = a.cover_photo_id ?? a.photo_ids[0] ?? null
      const coverB = b.cover_photo_id ?? b.photo_ids[0] ?? null
      if (coverA !== null && coverB !== null && coverA === coverB) {
        duplicateCover[a.id] = { otherSellerId: b.seller_id, otherSellerName: b.seller_name }
        duplicateCover[b.id] = { otherSellerId: a.seller_id, otherSellerName: a.seller_name }
      }
    }
  }

  return { similar, duplicateCover }
}

export function countAlertedAssignments(publication: PublicationRead): number {
  const alerts = computeAssignmentAlerts(publication)
  return new Set([...Object.keys(alerts.similar), ...Object.keys(alerts.duplicateCover)]).size
}

export type PublicationStats = {
  total: number
  borrador: number
  para_revisar: number
  lista: number
  publicada: number
  poolCount: number
}

export function getPublicationStats(publication: PublicationRead): PublicationStats {
  const assignments = publication.assignments ?? []
  const poolCount = publication.images.filter((image) => image.assignment_id === null).length
  return {
    total: assignments.length,
    borrador: assignments.filter((item) => item.status === 'borrador').length,
    para_revisar: assignments.filter((item) => item.status === 'para_revisar').length,
    lista: assignments.filter((item) => item.status === 'lista').length,
    publicada: assignments.filter((item) => item.status === 'publicada').length,
    poolCount,
  }
}

export function isEmptyDraft(publication: PublicationRead): boolean {
  const stats = getPublicationStats(publication)
  return publication.name.trim() === '' && stats.poolCount === 0 && stats.total === 0
}

const wholeCurrencyFormatter = new Intl.NumberFormat('es-AR', {
  maximumFractionDigits: 0,
})

export function formatMoneyAr(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return 'Sin precio'
  }
  const numeric = typeof value === 'number' ? value : Number(value)
  if (Number.isNaN(numeric) || numeric <= 0) {
    return numeric === 0 ? '$0' : String(value)
  }
  return `$${wholeCurrencyFormatter.format(Math.round(numeric))}`
}

export function formatSizesSummary(sizes: string[]): string {
  if (sizes.length === 0) return ''
  const nums = sizes.map((size) => Number(size))
  if (nums.every((num) => Number.isInteger(num) && num > 0)) {
    const sorted = [...nums].sort((a, b) => a - b)
    const runs: string[] = []
    let start = sorted[0] as number
    let prev = sorted[0] as number
    for (let i = 1; i <= sorted.length; i += 1) {
      const current = sorted[i]
      if (current === prev + 1) {
        prev = current
        continue
      }
      runs.push(
        start === prev
          ? String(start)
          : prev - start >= 2
            ? `${start}–${prev}`
            : `${start}, ${prev}`,
      )
      if (current !== undefined) {
        start = current
        prev = current
      }
    }
    return runs.join(', ')
  }
  return sizes.join(', ')
}
