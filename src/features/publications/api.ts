import { api } from '../../lib/api/client'
import { unwrap } from '../../lib/api/errors'
import type {
  PublicationAssignmentCreate,
  PublicationAssignmentRead,
  PublicationAssignmentUpdate,
  PublicationAssignmentUpsert,
  PublicationCreate,
  PublicationImageAssignment,
  PublicationRead,
  PublicationStatusRequest,
  PublicationUpdate,
} from '../../lib/api/types'

function apiBase(): string {
  const configured = import.meta.env.VITE_API_URL
  return configured ? configured.replace(/\/$/, '') : ''
}

export function assignmentPhotosZipUrl(assignmentId: number): string {
  return `${apiBase()}/api/v1/assignments/${assignmentId}/photos.zip`
}

export function listPublications(status?: string): Promise<PublicationRead[]> {
  const query: { status?: string } = {}
  if (status) {
    query.status = status
  }
  return unwrap(
    api.GET('/api/v1/publications', { params: { query } }),
    'No se pudieron cargar las publicaciones',
  )
}

export function getPublication(publicationId: number): Promise<PublicationRead> {
  return unwrap(
    api.GET('/api/v1/publications/{publication_id}', {
      params: { path: { publication_id: publicationId } },
    }),
    'No se pudo cargar la publicación',
  )
}

export function createPublication(payload: PublicationCreate): Promise<PublicationRead> {
  return unwrap(
    api.POST('/api/v1/publications', { body: payload }),
    'No se pudo crear la publicación',
  )
}

export function updatePublication(
  publicationId: number,
  payload: PublicationUpdate,
): Promise<PublicationRead> {
  return unwrap(
    api.PATCH('/api/v1/publications/{publication_id}', {
      params: { path: { publication_id: publicationId } },
      body: payload,
    }),
    'No se pudo guardar la publicación',
  )
}

export async function deletePublication(publicationId: number, reason?: string): Promise<void> {
  const query = reason ? { reason } : {}
  const response = await api.DELETE('/api/v1/publications/{publication_id}', {
    params: { path: { publication_id: publicationId }, query },
  })
  if (response.error || !response.response.ok) {
    await unwrap(Promise.resolve(response), 'No se pudo eliminar la publicación')
  }
}

export function setPublicationStatus(
  publicationId: number,
  payload: PublicationStatusRequest,
): Promise<PublicationRead> {
  return unwrap(
    api.POST('/api/v1/publications/{publication_id}/status', {
      params: { path: { publication_id: publicationId } },
      body: payload,
    }),
    'No se pudo cambiar el estado de la publicación',
  )
}

export function assignPublicationImages(
  publicationId: number,
  payload: PublicationImageAssignment,
): Promise<PublicationRead> {
  return unwrap(
    api.POST('/api/v1/publications/{publication_id}/images', {
      params: { path: { publication_id: publicationId } },
      body: payload,
    }),
    'No se pudieron asignar las imágenes',
  )
}

export function detachPublicationImage(
  publicationId: number,
  imageId: number,
  reason?: string,
): Promise<PublicationRead> {
  const query = reason ? { reason } : {}
  return unwrap(
    api.DELETE('/api/v1/publications/{publication_id}/images/{image_id}', {
      params: { path: { publication_id: publicationId, image_id: imageId }, query },
    }),
    'No se pudo quitar la imagen de la publicación',
  )
}

export function getPublicationIssues(publicationId: number): Promise<string[]> {
  return unwrap(
    api.GET('/api/v1/publications/{publication_id}/issues', {
      params: { path: { publication_id: publicationId } },
    }),
    'No se pudo validar la publicación',
  )
}

export function listPublicationAssignments(
  publicationId: number,
): Promise<PublicationAssignmentRead[]> {
  return unwrap(
    api.GET('/api/v1/publications/{publication_id}/assignments', {
      params: { path: { publication_id: publicationId } },
    }),
    'No se pudieron cargar las asignaciones',
  )
}

export function createPublicationAssignment(
  publicationId: number,
  payload: PublicationAssignmentCreate,
): Promise<PublicationAssignmentRead> {
  return unwrap(
    api.POST('/api/v1/publications/{publication_id}/assignments', {
      params: { path: { publication_id: publicationId } },
      body: payload,
    }),
    'No se pudo crear la asignación',
  )
}

export function updateAssignment(
  assignmentId: number,
  payload: PublicationAssignmentUpdate,
): Promise<PublicationAssignmentRead> {
  return unwrap(
    api.PATCH('/api/v1/assignments/{assignment_id}', {
      params: { path: { assignment_id: assignmentId } },
      body: payload,
    }),
    'No se pudo actualizar la asignación',
  )
}

export function upsertAssignment(
  publicationId: number,
  sellerId: number,
  payload: PublicationAssignmentUpsert,
): Promise<PublicationAssignmentRead> {
  return unwrap(
    api.PUT('/api/v1/publications/{publication_id}/assignments/{seller_id}', {
      params: { path: { publication_id: publicationId, seller_id: sellerId } },
      body: payload,
    }),
    'No se pudo guardar la asignación',
  )
}

export async function deleteAssignment(assignmentId: number, reason?: string): Promise<void> {
  const query = reason ? { reason } : {}
  const response = await api.DELETE('/api/v1/assignments/{assignment_id}', {
    params: { path: { assignment_id: assignmentId }, query },
  })
  if (response.error || !response.response.ok) {
    await unwrap(Promise.resolve(response), 'No se pudo quitar la asignación')
  }
}
