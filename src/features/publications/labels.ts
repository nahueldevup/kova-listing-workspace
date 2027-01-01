import type { AssignmentStatus, CopyOrigin } from '../../lib/api/types'

export type PublicationStatus =
  | 'borrador'
  | 'en_revision'
  | 'lista_para_publicar'
  | 'publicada'
  | 'pausada'
  | 'vendida'
  | 'vencida'
  | 'archivada'

export const DEFAULT_CONDITION = 'Nuevo con caja'

export const SUGGESTED_TONES = [
  'Directo',
  'Cercano barrio',
  'Oportunidad hoy',
  'Minimalista',
] as const

const STATUS_LABELS: Record<string, string> = {
  borrador: 'Borrador',
  en_revision: 'En revisión',
  lista_para_publicar: 'Lista para publicar',
  publicada: 'Publicada',
  pausada: 'Pausada',
  vendida: 'Vendida',
  vencida: 'Vencida',
  archivada: 'Archivada',
}

export function publicationStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status
}

export function publicationStatusTone(
  status: string,
): 'neutral' | 'accent' | 'success' | 'warning' {
  switch (status) {
    case 'lista_para_publicar':
      return 'success'
    case 'en_revision':
      return 'warning'
    case 'borrador':
      return 'accent'
    default:
      return 'neutral'
  }
}

const ASSIGNMENT_STATUS_LABELS: Record<AssignmentStatus, string> = {
  borrador: 'Borrador',
  para_revisar: 'Para revisar',
  lista: 'Lista',
  publicada: 'Publicada',
}

export function assignmentStatusLabel(status: AssignmentStatus): string {
  return ASSIGNMENT_STATUS_LABELS[status] ?? status
}

export function assignmentStatusChipColor(
  status: AssignmentStatus,
): 'default' | 'warning' | 'success' | 'accent' {
  switch (status) {
    case 'para_revisar':
      return 'warning'
    case 'lista':
      return 'success'
    case 'publicada':
      return 'accent'
    default:
      return 'default'
  }
}

const COPY_ORIGIN_LABELS: Record<CopyOrigin, string> = {
  manual: 'manual',
  plantilla: 'plantilla',
  agente: 'agente',
}

export function copyOriginLabel(origin: CopyOrigin): string {
  return COPY_ORIGIN_LABELS[origin] ?? origin
}
