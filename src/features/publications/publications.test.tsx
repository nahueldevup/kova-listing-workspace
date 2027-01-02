import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PublicationAssignmentRead, PublicationRead, SellerRead } from '../../lib/api/types'
import { jsonResponse, readJsonBody, stubApi } from '../../test/apiMock'
import { publicationFixture, sellerFixture } from '../../test/fixtures'
import { renderAppAt } from '../../test/render'

import { normalizeWhatsappPhoneAr } from './copyGeneration'

afterEach(() => {
  vi.unstubAllGlobals()
})

const secondSeller: SellerRead = {
  ...sellerFixture,
  id: 3,
  name: 'Sofía L.',
  neighborhood: 'San Martín',
  price_factor_pct: 103,
  suggested_tone: 'Cercano barrio',
  phone: '5493704111222',
}

function makeAssignment(
  overrides: Partial<PublicationAssignmentRead> = {},
): PublicationAssignmentRead {
  return {
    id: 101,
    publication_id: 21,
    seller_id: sellerFixture.id,
    seller_name: sellerFixture.name,
    seller_neighborhood: sellerFixture.neighborhood,
    seller_price_factor_pct: sellerFixture.price_factor_pct,
    seller_suggested_tone: sellerFixture.suggested_tone,
    seller_phone: sellerFixture.phone,
    seller_is_active: true,
    price: '145000.00',
    title: 'Adidas Samba OG — Nuevo con caja',
    description: 'Retiro por Centro.',
    tags: ['adidas', 'samba'],
    photo_ids: [14],
    cover_photo_id: 14,
    status: 'para_revisar',
    copy_origin: 'agente',
    published_at: null,
    agent_metadata: null,
    created_at: publicationFixture.created_at,
    updated_at: publicationFixture.updated_at,
    ...overrides,
  }
}

describe('Editor estilo Marketplace (/publicaciones/$id)', () => {
  it('renderiza el editor limpio de 2 columnas, autoguarda la ficha base y activa talles', async () => {
    const user = userEvent.setup()
    let publication: PublicationRead = {
      ...publicationFixture,
      name: 'Adidas Samba OG',
      color: 'Blanco / Negro',
      base_price: '145000.00',
      condition: 'Nuevo con caja',
      use_sizes: false,
      sizes: [],
      tags: ['adidas'],
      assignments: [],
    }
    let lastPatched: Record<string, unknown> | null = null

    stubApi({
      'GET /api/v1/publications/21': () => jsonResponse(publication),
      'GET /api/v1/sellers': () => jsonResponse([sellerFixture, secondSeller]),
      'PATCH /api/v1/publications/21': async (request) => {
        lastPatched = (await readJsonBody(request)) as Record<string, unknown>
        publication = {
          ...publication,
          name: String(lastPatched.name ?? publication.name),
          color: (lastPatched.color as string | null) ?? null,
          base_price: lastPatched.base_price != null ? String(lastPatched.base_price) : null,
          condition: (lastPatched.condition as string | null) ?? null,
          use_sizes: Boolean(lastPatched.use_sizes),
          sizes: (lastPatched.sizes as string[]) ?? [],
          tags: (lastPatched.tags as string[]) ?? [],
        }
        return jsonResponse(publication)
      },
    })

    renderAppAt('/publicaciones/21')

    expect(await screen.findByText('Ficha base del producto')).toBeInTheDocument()
    expect(screen.getByText('Pool de fotos limpias')).toBeInTheDocument()
    expect(screen.getByText('Vista Marketplace')).toBeInTheDocument()
    const productSection = screen.getByRole('button', { name: 'Producto Adidas Samba OG' })
    expect(productSection).toHaveAttribute('aria-expanded', 'true')
    await user.click(productSection)
    expect(productSection).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('button', { name: /Fotos 1 foto/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    await user.click(productSection)
    expect(screen.getByLabelText('Nombre / modelo')).toHaveValue('Adidas Samba OG')
    const sellersSection = screen.getByRole('button', {
      name: 'Vendedores y versiones 0 asignados · 2 disponibles',
    })
    expect(sellersSection).toHaveAttribute('aria-expanded', 'false')
    await user.click(sellersSection)
    expect(screen.getByRole('button', { name: 'Asignar más' })).toBeVisible()
    await user.click(sellersSection)
    // Verifica que no haya rastros del editor legacy.
    expect(screen.queryByText('Producto del catálogo')).not.toBeInTheDocument()
    expect(screen.queryByText('Comparativa de variantes')).not.toBeInTheDocument()
    expect(screen.queryByText(/Medios de pago/)).not.toBeInTheDocument()
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: 'Publicaciones' }),
    ).toHaveAttribute('href', '/')

    // Reporte compacto: chip "Limpia" que abre el popover técnico al hacer clic.
    await user.click(screen.getByRole('button', { name: 'Ver reporte de campera-frente.jpg' }))
    expect(await screen.findByText('aaaaaaaaaa…')).toBeInTheDocument()
    expect(screen.getByText(/Original SHA-256/)).toBeInTheDocument()
    expect(screen.getByText(/ExifTool 13\.25/)).toBeInTheDocument()
    await user.keyboard('{Escape}')

    // Activar talles, marcar 40 y 41 y agregar talle personalizado 45.
    await user.click(screen.getByRole('switch', { name: 'Usar talles' }))
    await user.click(screen.getByRole('button', { name: 'Talle 40' }))
    await user.click(screen.getByRole('button', { name: 'Talle 41' }))
    await user.click(screen.getByRole('button', { name: 'Agregar talle personalizado' }))
    await user.type(screen.getByLabelText('Nuevo talle personalizado'), '45{Enter}')

    // Cambiar condición y agregar etiqueta con Enter.
    await user.click(screen.getByRole('button', { name: 'Nuevo sin caja' }))
    await user.type(screen.getByLabelText('Agregar etiqueta de búsqueda'), 'urbana{Enter}')

    await waitFor(
      () =>
        expect(lastPatched).toMatchObject({
          condition: 'Nuevo sin caja',
          use_sizes: true,
          sizes: ['40', '41', '45'],
          tags: ['adidas', 'urbana'],
        }),
      { timeout: 2000 },
    )
  })

  it('abre el drawer Asignar a vendedores, crea asignaciones y permite aprobar manteniendo origen agente', async () => {
    const user = userEvent.setup()
    const existingAssignment = makeAssignment({
      id: 101,
      seller_id: sellerFixture.id,
      seller_name: sellerFixture.name,
      status: 'para_revisar',
      copy_origin: 'agente',
    })
    let publication: PublicationRead = {
      ...publicationFixture,
      name: 'Adidas Samba OG',
      color: 'Blanco / Negro',
      base_price: '145000.00',
      condition: 'Nuevo con caja',
      assignments: [existingAssignment],
    }
    let createdPayload: Record<string, unknown> | null = null
    let patchedStatus: Record<string, unknown> | null = null

    stubApi({
      'GET /api/v1/publications/21': () => jsonResponse(publication),
      'GET /api/v1/sellers': () => jsonResponse([sellerFixture, secondSeller]),
      'POST /api/v1/publications/21/assignments': async (request) => {
        createdPayload = (await readJsonBody(request)) as Record<string, unknown>
        const created = makeAssignment({
          id: 102,
          seller_id: secondSeller.id,
          seller_name: secondSeller.name,
          seller_neighborhood: secondSeller.neighborhood,
          seller_price_factor_pct: secondSeller.price_factor_pct,
          price: String(createdPayload.price ?? '149500'),
          title: String(createdPayload.title ?? ''),
          description: (createdPayload.description as string | null) ?? null,
          tags: (createdPayload.tags as string[]) ?? [],
          photo_ids: (createdPayload.photo_ids as number[]) ?? [14],
          cover_photo_id: ((createdPayload.photo_ids as number[]) ?? [14])[0] ?? null,
          status: 'borrador',
          copy_origin: 'plantilla',
        })
        publication = { ...publication, assignments: [...publication.assignments, created] }
        return jsonResponse(created, 201)
      },
      'PATCH /api/v1/assignments/101': async (request) => {
        patchedStatus = (await readJsonBody(request)) as Record<string, unknown>
        const updated = {
          ...existingAssignment,
          status: String(patchedStatus.status) as PublicationAssignmentRead['status'],
        }
        publication = {
          ...publication,
          assignments: publication.assignments.map((item) => (item.id === 101 ? updated : item)),
        }
        return jsonResponse(updated)
      },
    })

    renderAppAt('/publicaciones/21')

    expect(await screen.findByText('Publicaciones asignadas por vendedor')).toBeInTheDocument()
    expect(screen.getByText('agente')).toBeInTheDocument()

    // Abrir drawer desde el botón primario superior y sumar activos libres (Sofía L.).
    await user.click(screen.getByRole('button', { name: 'Asignar a vendedores' }))
    expect(await screen.findByText('Ya asignado')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Activos libres' }))
    await user.click(screen.getByRole('button', { name: 'Asignar 1' }))

    await waitFor(() =>
      expect(createdPayload).toMatchObject({
        seller_id: secondSeller.id,
        copy_origin: 'plantilla',
        status: 'borrador',
        photo_ids: [14],
      }),
    )

    // Al compartir la misma única foto como portada, aparece la alerta de portada repetida.
    expect(await screen.findByText(/Misma portada que Sofía L\./)).toBeInTheDocument()

    // Aprobar manualmente la tarjeta del agente -> pasa a "lista" sin perder origen "agente".
    const approveButtons = screen.getAllByRole('button', { name: 'Aprobar lista' })
    await user.click(approveButtons[0] as HTMLElement)
    await waitFor(() => expect(patchedStatus).toEqual({ status: 'lista' }))
    expect(await screen.findByRole('button', { name: 'Marcar publicada' })).toBeInTheDocument()
    expect(screen.getByText('agente')).toBeInTheDocument()
  })

  it('permite previsualizar un vendedor y quitar una foto del pool', async () => {
    const user = userEvent.setup()
    const assignment = makeAssignment({
      id: 101,
      title: 'Título exclusivo Ana',
      price: '152000.00',
    })
    let publication: PublicationRead = {
      ...publicationFixture,
      name: 'Adidas Samba OG',
      assignments: [assignment],
    }
    let detached = false

    stubApi({
      'GET /api/v1/publications/21': () => jsonResponse(publication),
      'GET /api/v1/sellers': () => jsonResponse([sellerFixture]),
      'DELETE /api/v1/publications/21/images/14': () => {
        detached = true
        publication = {
          ...publication,
          images: [],
          assignments: [{ ...assignment, photo_ids: [], cover_photo_id: null }],
        }
        return jsonResponse(publication)
      },
    })

    renderAppAt('/publicaciones/21')

    await user.click(await screen.findByRole('button', { name: 'Ver preview' }))
    expect(await screen.findByText('Título exclusivo Ana')).toBeInTheDocument()
    expect(screen.getByText('$152.000')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Quitar del pool campera-frente.jpg' }))
    await waitFor(() => expect(detached).toBe(true))
    expect(await screen.findByText('Sin fotos')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Deshacer' })).toBeInTheDocument()
  })

  it('normaliza teléfonos argentinos para WhatsApp y permite modo Compacta', async () => {
    expect(normalizeWhatsappPhoneAr('03704 15 456789')).toBe('5493704456789')
    expect(normalizeWhatsappPhoneAr('3704-123456')).toBe('5493704123456')
    expect(normalizeWhatsappPhoneAr('+54 9 11 5555-0001')).toBe('5491155550001')
    expect(normalizeWhatsappPhoneAr('54 11 5555-0001')).toBe('5491155550001')
    expect(normalizeWhatsappPhoneAr('')).toBeNull()

    window.localStorage.clear()
    const user = userEvent.setup()
    stubApi({
      'GET /api/v1/publications/21': () =>
        jsonResponse({
          ...publicationFixture,
          name: 'Adidas Samba OG',
          assignments: [makeAssignment()],
        }),
      'GET /api/v1/sellers': () => jsonResponse([sellerFixture]),
    })

    renderAppAt('/publicaciones/21')
    expect(await screen.findByLabelText(/Descripción/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Compacta' }))
    expect(window.localStorage.getItem('kova.assigned.compact.v1')).toBe('1')
    expect(screen.queryByLabelText(/Descripción/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'ZIP' })).toBeInTheDocument()
  })
})
