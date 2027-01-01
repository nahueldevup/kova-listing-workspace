import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PublicationRead, SellerRead } from '../../lib/api/types'
import { jsonResponse, readJsonBody, stubApi } from '../../test/apiMock'
import { changeFixture, eventFixture, publicationFixture, sellerFixture } from '../../test/fixtures'
import { renderAppAt } from '../../test/render'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Inicio — Publicaciones', () => {
  it('muestra tarjetas foto-primero, chips de estado, aviso de portada repetida y filtros', async () => {
    const user = userEvent.setup()
    const pubWithAlerts: PublicationRead = {
      ...publicationFixture,
      id: 21,
      name: 'Adidas Samba OG',
      color: 'Blanco / Negro',
      base_price: '145000.00',
      condition: 'Nuevo con caja',
      use_sizes: true,
      sizes: ['38', '39', '40'],
      assignments: [
        {
          id: 1,
          publication_id: 21,
          seller_id: 2,
          seller_name: 'Matías R.',
          seller_neighborhood: 'Centro',
          seller_price_factor_pct: 100,
          seller_suggested_tone: 'Directo',
          seller_phone: null,
          seller_is_active: true,
          price: '145000.00',
          title: 'Adidas Samba OG Centro',
          description: null,
          tags: [],
          photo_ids: [14],
          cover_photo_id: 14,
          status: 'publicada',
          copy_origin: 'manual',
          published_at: null,
          agent_metadata: null,
          created_at: publicationFixture.created_at,
          updated_at: publicationFixture.updated_at,
        },
        {
          id: 2,
          publication_id: 21,
          seller_id: 3,
          seller_name: 'Sofía L.',
          seller_neighborhood: 'San Martín',
          seller_price_factor_pct: 103,
          seller_suggested_tone: 'Cercano barrio',
          seller_phone: null,
          seller_is_active: true,
          price: '149500.00',
          title: 'Adidas Samba OG San Martín',
          description: null,
          tags: [],
          photo_ids: [14],
          cover_photo_id: 14,
          status: 'para_revisar',
          copy_origin: 'agente',
          published_at: null,
          agent_metadata: null,
          created_at: publicationFixture.created_at,
          updated_at: publicationFixture.updated_at,
        },
      ],
    }
    const emptyDraft: PublicationRead = {
      ...publicationFixture,
      id: 22,
      name: '',
      images: [],
      assignments: [],
    }
    let deletedId: number | null = null
    stubApi({
      'GET /api/v1/publications': () =>
        jsonResponse([pubWithAlerts, emptyDraft].filter((item) => item.id !== deletedId)),
      'GET /api/v1/sellers': () => jsonResponse([sellerFixture]),
      'DELETE /api/v1/publications/22': () => {
        deletedId = 22
        return new Response(null, { status: 204 })
      },
    })

    renderAppAt('/')

    expect(
      await screen.findByRole('heading', { name: 'Publicaciones', level: 2 }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Adidas Samba OG')).toBeInTheDocument()
    expect(screen.getByAltText('Portada de Adidas Samba OG')).toHaveAttribute(
      'src',
      '/api/v1/images/14/file/thumbnail',
    )
    expect(screen.getByText('2 vendedores')).toBeInTheDocument()
    expect(screen.getByText('1 publicada')).toBeInTheDocument()
    expect(screen.getAllByText('1 para revisar').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('2 avisos')).toBeInTheDocument()
    expect(screen.getByText('Borrador vacío')).toBeInTheDocument()
    expect(screen.getAllByText('Sin asignar').length).toBeGreaterThanOrEqual(2)

    // Filtrar por vendedor muestra solo sus publicaciones con su estado/precio.
    await user.selectOptions(screen.getByLabelText('Filtrar por vendedor'), '2')
    expect(await screen.findByText('Adidas Samba OG Centro')).toBeInTheDocument()
    expect(screen.getByText('Matías R. · Publicada')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Filtrar por vendedor'), '')

    // Descartar borrador vacío en 1 clic sin modal.
    await user.click(screen.getByRole('button', { name: 'Descartar Borrador sin título' }))
    await waitFor(() => expect(deletedId).toBe(22))
    await waitFor(() => expect(screen.queryByText('Borrador vacío')).not.toBeInTheDocument())
    expect(screen.getByText('Adidas Samba OG')).toBeInTheDocument()

    // Filtro Sin asignar deja la lista vacía.
    await user.click(screen.getByRole('button', { name: /Sin asignar/ }))
    expect(
      await screen.findByText('No hay publicaciones que coincidan con este filtro.'),
    ).toBeInTheDocument()
  })

  it('crea un borrador en 1 clic y navega a /publicaciones/$id', async () => {
    const user = userEvent.setup()
    const created: PublicationRead = {
      ...publicationFixture,
      id: 99,
      name: '',
      images: [],
      assignments: [],
    }
    let postedBody: unknown = null
    stubApi({
      'GET /api/v1/publications': () => jsonResponse([created]),
      'GET /api/v1/publications/99': () => jsonResponse(created),
      'GET /api/v1/publications/99/issues': () => jsonResponse([]),
      'POST /api/v1/publications': async (request) => {
        postedBody = await readJsonBody(request)
        return jsonResponse(created, 201)
      },
      'GET /api/v1/categories': () => jsonResponse([]),
      'GET /api/v1/products': () => jsonResponse([]),
      'GET /api/v1/sellers': () => jsonResponse([]),
      'GET /api/v1/seller-groups': () => jsonResponse([]),
      'GET /api/v1/images': () => jsonResponse([]),
    })

    renderAppAt('/')
    await screen.findByRole('heading', { name: 'Publicaciones', level: 2 })

    await user.click(
      within(screen.getByRole('main')).getByRole('button', { name: 'Nueva publicación' }),
    )
    await waitFor(() =>
      expect(postedBody).toMatchObject({
        name: '',
        condition: 'Nuevo con caja',
        use_sizes: false,
      }),
    )
    expect(
      await screen.findByRole('heading', { name: 'Nueva publicación', level: 2 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Descartar borrador' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Asignar a vendedores' })).toBeInTheDocument()
  })

  it('redirige /publicaciones hacia /', async () => {
    stubApi({
      'GET /api/v1/publications': () => jsonResponse([]),
    })

    const { router } = renderAppAt('/publicaciones')
    expect(
      await screen.findByRole('heading', { name: 'Publicaciones', level: 2 }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
  })

  it('duplica solo la ficha base (sin color, fotos ni asignaciones)', async () => {
    const user = userEvent.setup()
    const source: PublicationRead = {
      ...publicationFixture,
      id: 21,
      name: 'Adidas Samba OG',
      color: 'Blanco / Negro',
      base_price: '145000.00',
      condition: 'Nuevo con caja',
      use_sizes: true,
      sizes: ['39', '40'],
      description: 'Cuero y gamuza',
      tags: ['adidas', 'samba'],
      assignments: [],
    }
    const duplicated: PublicationRead = {
      ...source,
      id: 30,
      color: null,
      images: [],
      assignments: [],
    }
    let postedBody: unknown = null
    stubApi({
      'GET /api/v1/publications': () => jsonResponse([source]),
      'GET /api/v1/publications/30': () => jsonResponse(duplicated),
      'GET /api/v1/sellers': () => jsonResponse([]),
      'POST /api/v1/publications': async (request) => {
        postedBody = await readJsonBody(request)
        return jsonResponse(duplicated, 201)
      },
    })

    renderAppAt('/')
    await user.click(
      await screen.findByRole('button', { name: 'Duplicar ficha base de Adidas Samba OG' }),
    )
    await waitFor(() =>
      expect(postedBody).toMatchObject({
        name: 'Adidas Samba OG',
        color: null,
        base_price: 145000,
        condition: 'Nuevo con caja',
        use_sizes: true,
        sizes: ['39', '40'],
        description: 'Cuero y gamuza',
        tags: ['adidas', 'samba'],
      }),
    )
    expect(await screen.findByText('Ficha base del producto')).toBeInTheDocument()
  })
})

describe('Estructura de la aplicación', () => {
  function configHandlers() {
    return {
      'GET /api/v1/sellers': () => jsonResponse([sellerFixture]),
      'GET /api/v1/audit/changes': () => jsonResponse({ items: [], total: 0 }),
      'GET /api/v1/audit/events': () => jsonResponse({ items: [], total: 0 }),
    }
  }

  it('muestra navegación minimalista (3 acciones), marca activa y colapsa a riel', async () => {
    window.localStorage.clear()
    const user = userEvent.setup()
    stubApi(configHandlers())

    renderAppAt('/configuracion')

    expect(
      await screen.findByRole('heading', { name: 'Configuración', level: 2 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Configuración' })).toHaveAttribute(
      'data-status',
      'active',
    )
    expect(screen.getByRole('link', { name: 'Publicaciones' })).not.toHaveAttribute(
      'data-status',
      'active',
    )
    expect(screen.queryByRole('link', { name: 'Stock' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Catálogo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Vendedores' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Imágenes' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Contraer navegación/ }))

    expect(screen.getByRole('button', { name: /Expandir navegación/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(window.localStorage.getItem('kova.sidebar.rail.v1')).toBe('1')
  })

  it('abre y cierra la navegación como drawer en pantallas compactas', async () => {
    const originalMatchMedia = window.matchMedia
    window.matchMedia = ((query: string) => ({
      matches: query === '(max-width: 1023px)',
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia
    try {
      const user = userEvent.setup()
      stubApi(configHandlers())

      renderAppAt('/configuracion')
      await screen.findByRole('heading', { name: 'Configuración', level: 2 })

      const aside = document.getElementById('app-sidebar')
      const trigger = screen.getByRole('button', { name: 'Abrir navegación' })
      expect(aside).toHaveAttribute('aria-hidden', 'true')
      expect(trigger).toHaveAttribute('aria-expanded', 'false')

      await user.click(trigger)
      expect(trigger).toHaveAttribute('aria-expanded', 'true')
      expect(aside).not.toHaveAttribute('aria-hidden')

      await user.click(screen.getByRole('button', { name: 'Cerrar navegación' }))
      expect(aside).toHaveAttribute('aria-hidden', 'true')
    } finally {
      window.matchMedia = originalMatchMedia
    }
  })
})

describe('Configuración', () => {
  it('permite alta rápida inline, edición de factor/tono, pausa y lectura de bitácora plegada', async () => {
    const user = userEvent.setup()
    let sellers: SellerRead[] = [sellerFixture]
    let createdPayload: unknown = null
    let patchedPayload: unknown = null
    let archivedCalled = false
    stubApi({
      'GET /api/v1/sellers': () => jsonResponse(sellers),
      'POST /api/v1/sellers': async (request) => {
        createdPayload = await readJsonBody(request)
        const body = createdPayload as Record<string, unknown>
        const created: SellerRead = {
          ...sellerFixture,
          id: 50,
          name: String(body.name),
          neighborhood: (body.neighborhood as string | null) ?? null,
          price_factor_pct: Number(body.price_factor_pct ?? 100),
          suggested_tone: (body.suggested_tone as string | null) ?? null,
          phone: (body.phone as string | null) ?? null,
        }
        sellers = [...sellers, created]
        return jsonResponse(created, 201)
      },
      'PATCH /api/v1/sellers/2': async (request) => {
        patchedPayload = await readJsonBody(request)
        const body = patchedPayload as Record<string, unknown>
        sellers = sellers.map((item) => (item.id === 2 ? { ...item, ...body } : item))
        return jsonResponse(sellers.find((item) => item.id === 2))
      },
      'POST /api/v1/sellers/2/archive': () => {
        archivedCalled = true
        sellers = sellers.map((item) => (item.id === 2 ? { ...item, is_active: false } : item))
        return jsonResponse(sellers.find((item) => item.id === 2))
      },
      'GET /api/v1/audit/events': () => jsonResponse({ items: [eventFixture], total: 1 }),
      'GET /api/v1/audit/changes': () => jsonResponse({ items: [changeFixture], total: 1 }),
    })

    renderAppAt('/configuracion')
    expect(await screen.findByLabelText('Nombre de Ana Pérez')).toBeInTheDocument()

    // Alta rápida inline sin campo motivo.
    await user.type(screen.getByLabelText('Nombre'), 'Lucas M.')
    await user.type(screen.getByLabelText('Barrio / zona'), 'Don Bosco')
    await user.type(screen.getByLabelText('WhatsApp (opcional)'), '5493704123456')
    await user.click(screen.getByRole('button', { name: 'Agregar' }))

    await waitFor(() =>
      expect(createdPayload).toMatchObject({
        name: 'Lucas M.',
        neighborhood: 'Don Bosco',
        price_factor_pct: 100,
        suggested_tone: 'Directo',
        phone: '5493704123456',
      }),
    )
    expect(await screen.findByLabelText('Nombre de Lucas M.')).toBeInTheDocument()

    // Editar factor % de Ana Pérez inline.
    await user.click(screen.getByRole('button', { name: 'Aumentar factor de Ana Pérez' }))
    await waitFor(() => expect(patchedPayload).toMatchObject({ price_factor_pct: 101 }))

    // Pausar vendedor mediante switch.
    await user.click(screen.getByRole('switch', { name: 'Activar o pausar a Ana Pérez' }))
    await waitFor(() => expect(archivedCalled).toBe(true))

    // Abrir bitácora técnica plegada en solo lectura.
    await user.click(screen.getByText(/Registro automático \(solo lectura/))
    expect(await screen.findByText('Producto creado')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Cambios de campos' }))
    expect(await screen.findByText('Alta de producto')).toBeInTheDocument()
  })
})

describe('Bitácora legacy oculta', () => {
  it('mantiene funcionando /bitacora fuera del menú principal', async () => {
    const user = userEvent.setup()
    stubApi({
      'GET /api/v1/audit/changes': () => jsonResponse({ items: [changeFixture], total: 1 }),
      'GET /api/v1/audit/events': () => jsonResponse({ items: [eventFixture], total: 1 }),
    })

    renderAppAt('/bitacora')

    expect(await screen.findByRole('heading', { name: 'Bitácora', level: 2 })).toBeInTheDocument()
    expect(await screen.findByText('Alta de producto')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Eventos' }))
    expect(await screen.findByText('Producto creado')).toBeInTheDocument()
  })
})
