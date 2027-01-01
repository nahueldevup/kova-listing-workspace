import { Alert, Button, Card, Chip, Input, Switch } from '@heroui/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { nativeSelectClassName } from '../components/FormControls'
import {
  IconChevronDown,
  IconClock,
  IconMinus,
  IconPlus,
  IconSliders,
  IconUsers,
} from '../components/icons'
import { PageHeader } from '../components/PageHeader'
import { EmptyState, LoadingCard, QueryErrorAlert } from '../components/QueryFeedback'
import { listChanges, listEvents } from '../features/audit/api'
import {
  archiveSeller,
  createSeller,
  listSellers,
  reactivateSeller,
  updateSeller,
} from '../features/commercial/api'
import { SUGGESTED_TONES } from '../features/publications/labels'
import { getErrorMessage } from '../lib/api/errors'
import type { SellerRead, SellerUpdate } from '../lib/api/types'
import {
  entityTypeLabel,
  eventTypeLabel,
  fieldLabel,
  formatChangeValue,
  formatDateTime,
  formatPayload,
} from '../lib/format'

export const Route = createFileRoute('/configuracion')({
  head: () => ({
    meta: [
      { title: 'Configuración · Kova Manager' },
      {
        name: 'description',
        content: 'Configuración. Preparación y control comercial en Kova Manager.',
      },
      { property: 'og:title', content: 'Configuración · Kova Manager' },
      {
        property: 'og:description',
        content: 'Configuración. Preparación y control comercial en Kova Manager.',
      },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: ConfigurationPage,
})

function NewSellerInlineForm({ onCreated }: { onCreated: () => Promise<void> }) {
  const [name, setName] = useState('')
  const [neighborhood, setNeighborhood] = useState('')
  const [factor, setFactor] = useState('100')
  const [tone, setTone] = useState<string>(SUGGESTED_TONES[0])
  const [phone, setPhone] = useState('')

  const createMutation = useMutation({
    mutationFn: () => {
      const parsedFactor = Math.max(1, Math.min(500, Math.round(Number(factor) || 100)))
      return createSeller({
        name: name.trim(),
        neighborhood: neighborhood.trim() || null,
        price_factor_pct: parsedFactor,
        suggested_tone: tone.trim() || null,
        phone: phone.trim() || null,
      })
    },
    onSuccess: async () => {
      setName('')
      setNeighborhood('')
      setFactor('100')
      setTone(SUGGESTED_TONES[0])
      setPhone('')
      await onCreated()
    },
  })

  const canSubmit = name.trim().length > 0 && !createMutation.isPending

  return (
    <form
      className="flex flex-col gap-3 rounded-2xl border border-dashed border-border bg-surface-secondary/70 p-3.5"
      onSubmit={(event) => {
        event.preventDefault()
        if (!canSubmit) return
        void createMutation.mutateAsync().catch(() => undefined)
      }}
    >
      <div className="flex flex-wrap items-end gap-2.5">
        <div className="flex min-w-[140px] flex-1 flex-col gap-1">
          <label htmlFor="new-seller-name" className="text-[11px] font-semibold text-muted">
            Nombre
          </label>
          <Input
            id="new-seller-name"
            placeholder="Ej.: Lucas M."
            value={name}
            maxLength={120}
            onChange={(event) => setName(event.target.value)}
          />
        </div>

        <div className="flex min-w-[140px] flex-1 flex-col gap-1">
          <label htmlFor="new-seller-neighborhood" className="text-[11px] font-semibold text-muted">
            Barrio / zona
          </label>
          <Input
            id="new-seller-neighborhood"
            placeholder="Ej.: Centro"
            value={neighborhood}
            maxLength={120}
            onChange={(event) => setNeighborhood(event.target.value)}
          />
        </div>

        <div className="flex w-24 flex-col gap-1">
          <label htmlFor="new-seller-factor" className="text-[11px] font-semibold text-muted">
            Factor %
          </label>
          <Input
            id="new-seller-factor"
            type="number"
            min={1}
            max={500}
            value={factor}
            onChange={(event) => setFactor(event.target.value)}
          />
        </div>

        <div className="flex min-w-[145px] flex-col gap-1">
          <label htmlFor="new-seller-tone" className="text-[11px] font-semibold text-muted">
            Tono sugerido
          </label>
          <select
            id="new-seller-tone"
            className={nativeSelectClassName}
            value={tone}
            onChange={(event) => setTone(event.target.value)}
          >
            {SUGGESTED_TONES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div className="flex min-w-[145px] flex-1 flex-col gap-1">
          <label htmlFor="new-seller-phone" className="text-[11px] font-semibold text-muted">
            WhatsApp (opcional)
          </label>
          <Input
            id="new-seller-phone"
            placeholder="5493704..."
            value={phone}
            maxLength={60}
            onChange={(event) => setPhone(event.target.value)}
          />
        </div>

        <Button type="submit" variant="primary" isDisabled={!canSubmit}>
          <IconPlus className="size-4" />
          {createMutation.isPending ? 'Agregando…' : 'Agregar'}
        </Button>
      </div>

      {createMutation.error ? (
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>No se pudo agregar el vendedor</Alert.Title>
            <Alert.Description>{getErrorMessage(createMutation.error)}</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}
    </form>
  )
}

function SellerInlineRow({
  seller,
  onChanged,
}: {
  seller: SellerRead
  onChanged: () => Promise<void>
}) {
  const [name, setName] = useState(seller.name)
  const [neighborhood, setNeighborhood] = useState(seller.neighborhood ?? '')
  const [phone, setPhone] = useState(seller.phone ?? '')
  const [savedAt, setSavedAt] = useState<number | null>(null)

  useEffect(() => {
    setName(seller.name)
    setNeighborhood(seller.neighborhood ?? '')
    setPhone(seller.phone ?? '')
  }, [seller.name, seller.neighborhood, seller.phone])

  const patchMutation = useMutation({
    mutationFn: (payload: SellerUpdate) => updateSeller(seller.id, payload),
    onSuccess: async () => {
      setSavedAt(Date.now())
      window.setTimeout(() => setSavedAt(null), 1600)
      await onChanged()
    },
  })

  const stateMutation = useMutation({
    mutationFn: (nextActive: boolean) =>
      nextActive ? reactivateSeller(seller.id) : archiveSeller(seller.id),
    onSuccess: async () => {
      await onChanged()
    },
  })

  const commitTextField = (
    field: 'name' | 'neighborhood' | 'phone',
    rawValue: string,
    currentValue: string | null,
  ) => {
    const trimmed = rawValue.trim()
    if (field === 'name') {
      if (!trimmed || trimmed === seller.name) {
        setName(seller.name)
        return
      }
      void patchMutation.mutateAsync({ name: trimmed }).catch(() => undefined)
      return
    }
    const next = trimmed || null
    if (next === (currentValue ?? null)) return
    void patchMutation.mutateAsync({ [field]: next }).catch(() => undefined)
  }

  const adjustFactor = (delta: number) => {
    const next = Math.max(1, Math.min(500, seller.price_factor_pct + delta))
    if (next === seller.price_factor_pct) return
    void patchMutation.mutateAsync({ price_factor_pct: next }).catch(() => undefined)
  }

  const toneOptions =
    seller.suggested_tone &&
    !SUGGESTED_TONES.includes(seller.suggested_tone as (typeof SUGGESTED_TONES)[number])
      ? [seller.suggested_tone, ...SUGGESTED_TONES]
      : [...SUGGESTED_TONES]

  const rowError = patchMutation.error ?? stateMutation.error

  return (
    <div
      className={`flex flex-col gap-2 rounded-2xl border p-3 transition-colors ${
        seller.is_active
          ? 'border-border bg-surface-secondary/50'
          : 'border-border/70 bg-surface-secondary/20 opacity-75'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Input
          aria-label={`Nombre de ${seller.name}`}
          className="w-36 font-semibold"
          value={name}
          maxLength={120}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => commitTextField('name', name, seller.name)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.currentTarget.blur()
            }
          }}
        />

        <Input
          aria-label={`Barrio de ${seller.name}`}
          className="w-40"
          placeholder="Barrio / zona"
          value={neighborhood}
          maxLength={120}
          onChange={(event) => setNeighborhood(event.target.value)}
          onBlur={() => commitTextField('neighborhood', neighborhood, seller.neighborhood)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.currentTarget.blur()
            }
          }}
        />

        <div
          className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-1 py-0.5"
          title="Factor sobre el precio base"
        >
          <button
            type="button"
            aria-label={`Reducir factor de ${seller.name}`}
            disabled={patchMutation.isPending}
            onClick={() => adjustFactor(-1)}
            className="flex size-6 cursor-pointer items-center justify-center rounded-full bg-accent-soft text-accent-soft-foreground transition-colors hover:bg-accent hover:text-white disabled:opacity-50"
          >
            <IconMinus className="size-3" />
          </button>
          <span className="min-w-10 text-center text-xs font-bold tabular-nums">
            {seller.price_factor_pct}%
          </span>
          <button
            type="button"
            aria-label={`Aumentar factor de ${seller.name}`}
            disabled={patchMutation.isPending}
            onClick={() => adjustFactor(1)}
            className="flex size-6 cursor-pointer items-center justify-center rounded-full bg-accent-soft text-accent-soft-foreground transition-colors hover:bg-accent hover:text-white disabled:opacity-50"
          >
            <IconPlus className="size-3" />
          </button>
        </div>

        <select
          aria-label={`Tono sugerido de ${seller.name}`}
          className={`${nativeSelectClassName} !w-40 !h-9`}
          value={seller.suggested_tone ?? ''}
          disabled={patchMutation.isPending}
          onChange={(event) => {
            const value = event.target.value || null
            void patchMutation.mutateAsync({ suggested_tone: value }).catch(() => undefined)
          }}
        >
          <option value="">Sin tono</option>
          {toneOptions.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>

        <Input
          aria-label={`Teléfono WhatsApp de ${seller.name}`}
          className="w-36"
          placeholder="Tel. WA (opcional)"
          value={phone}
          maxLength={60}
          onChange={(event) => setPhone(event.target.value)}
          onBlur={() => commitTextField('phone', phone, seller.phone)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.currentTarget.blur()
            }
          }}
        />

        <div className="ml-auto flex items-center gap-2.5">
          {savedAt ? (
            <Chip size="sm" variant="soft" color="success">
              Guardado
            </Chip>
          ) : null}
          <Switch
            size="sm"
            isSelected={seller.is_active}
            isDisabled={stateMutation.isPending}
            aria-label={`Activar o pausar a ${seller.name}`}
            onChange={(nextActive) => {
              void stateMutation.mutateAsync(nextActive).catch(() => undefined)
            }}
          >
            <Switch.Content>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <span className="text-xs font-medium text-muted">
                {seller.is_active ? 'Activo' : 'Pausado'}
              </span>
            </Switch.Content>
          </Switch>
        </div>
      </div>

      {rowError ? (
        <p className="text-xs text-danger" role="alert">
          {getErrorMessage(rowError)}
        </p>
      ) : null}
    </div>
  )
}

function ReadonlyAuditDisclosure() {
  const [isOpen, setIsOpen] = useState(false)
  const [tab, setTab] = useState<'events' | 'changes'>('events')

  const eventsQuery = useQuery({
    queryKey: ['audit', 'events', { scope: 'config' }],
    queryFn: () => listEvents({ limit: 40, offset: 0 }),
    enabled: isOpen,
  })
  const changesQuery = useQuery({
    queryKey: ['audit', 'changes', { scope: 'config' }],
    queryFn: () => listChanges({ limit: 40, offset: 0 }),
    enabled: isOpen && tab === 'changes',
  })

  const totalCount = eventsQuery.data?.total

  return (
    <details
      className="group overflow-hidden rounded-2xl border border-border bg-surface-secondary/50"
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2.5 px-4 py-3 text-sm font-semibold text-foreground select-none hover:bg-surface-secondary">
        <IconClock className="size-4 text-muted" />
        Registro automático (solo lectura, sin pedir motivo)
        {totalCount !== undefined ? (
          <Chip size="sm" variant="soft" color="default" className="ml-auto">
            {totalCount} evento{totalCount === 1 ? '' : 's'}
          </Chip>
        ) : null}
        <IconChevronDown className="ml-1 size-4 text-muted transition-transform group-open:rotate-180" />
      </summary>

      <div className="flex flex-col gap-3 border-t border-border bg-surface p-4">
        <div
          className="flex w-fit gap-1 rounded-xl border border-border bg-surface-secondary p-1"
          role="tablist"
          aria-label="Tipo de registro de auditoría"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'events'}
            onClick={() => setTab('events')}
            className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
              tab === 'events'
                ? 'bg-surface text-foreground shadow-xs'
                : 'text-muted hover:text-foreground'
            }`}
          >
            Eventos
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'changes'}
            onClick={() => setTab('changes')}
            className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
              tab === 'changes'
                ? 'bg-surface text-foreground shadow-xs'
                : 'text-muted hover:text-foreground'
            }`}
          >
            Cambios de campos
          </button>
        </div>

        {tab === 'events' ? (
          eventsQuery.isPending ? (
            <p className="text-xs text-muted">Cargando eventos…</p>
          ) : eventsQuery.isError ? (
            <QueryErrorAlert title="No se pudieron cargar los eventos" error={eventsQuery.error} />
          ) : eventsQuery.data.items.length === 0 ? (
            <p className="text-xs text-muted">Todavía no hay eventos registrados.</p>
          ) : (
            <ul className="max-h-72 divide-y divide-border/70 overflow-y-auto text-xs">
              {eventsQuery.data.items.map((event) => (
                <li key={event.id} className="flex flex-wrap items-baseline gap-2 py-2">
                  <time className="w-28 shrink-0 font-mono text-[11px] text-muted">
                    {formatDateTime(event.occurred_at)}
                  </time>
                  <span className="font-semibold text-foreground">
                    {eventTypeLabel(event.event_type)}
                  </span>
                  <span className="text-muted">
                    {entityTypeLabel(event.entity_type)} #{event.entity_id}
                  </span>
                  <span className="min-w-0 truncate font-mono text-[11px] text-muted">
                    {formatPayload(event.payload)}
                  </span>
                </li>
              ))}
            </ul>
          )
        ) : changesQuery.isPending ? (
          <p className="text-xs text-muted">Cargando cambios…</p>
        ) : changesQuery.isError ? (
          <QueryErrorAlert title="No se pudieron cargar los cambios" error={changesQuery.error} />
        ) : changesQuery.data.items.length === 0 ? (
          <p className="text-xs text-muted">Todavía no hay cambios registrados.</p>
        ) : (
          <ul className="max-h-72 divide-y divide-border/70 overflow-y-auto text-xs">
            {changesQuery.data.items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-baseline gap-2 py-2">
                <time className="w-28 shrink-0 font-mono text-[11px] text-muted">
                  {formatDateTime(item.changed_at)}
                </time>
                <span className="font-semibold text-foreground">
                  {entityTypeLabel(item.entity_type)} #{item.entity_id}
                </span>
                <span className="text-muted">{fieldLabel(item.field)}:</span>
                <span className="font-mono text-[11px] text-muted">
                  {formatChangeValue(item.old_value)} → {formatChangeValue(item.new_value)}
                </span>
                {item.reason ? (
                  <Chip size="sm" variant="soft" color="default" className="ml-auto">
                    {item.reason}
                  </Chip>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  )
}

function ConfigurationPage() {
  const queryClient = useQueryClient()
  const sellersQuery = useQuery({
    queryKey: ['sellers', { includeInactive: true }],
    queryFn: () => listSellers(true),
  })

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['sellers'] })
    await queryClient.invalidateQueries({ queryKey: ['audit'] })
  }

  const sellers = sellersQuery.data ?? []
  const activeCount = sellers.filter((seller) => seller.is_active).length

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title="Configuración"
        description="Alta y edición rápida de vendedores (barrio, factor de precio %, tono sugerido y WhatsApp opcional). La bitácora registra cada cambio automáticamente sin pedir motivo."
        icon={<IconSliders className="size-6" />}
      />

      <Card className="gap-4 border border-border bg-surface p-5 shadow-xs">
        <Card.Header className="flex flex-row items-center justify-between gap-3 p-0">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-soft-foreground">
              <IconUsers className="size-4" />
            </span>
            <div>
              <Card.Title className="text-base font-semibold tracking-tight">Vendedores</Card.Title>
              <Card.Description>
                {sellersQuery.isSuccess ? activeCount : '—'} activo{activeCount === 1 ? '' : 's'} de{' '}
                {sellersQuery.isSuccess ? sellers.length : '—'} cargado
                {sellers.length === 1 ? '' : 's'}. Los cambios se guardan al salir del campo o tocar
                un control.
              </Card.Description>
            </div>
          </div>
        </Card.Header>

        <Card.Content className="flex flex-col gap-3 p-0">
          <NewSellerInlineForm onCreated={invalidate} />

          {sellersQuery.isPending ? <LoadingCard label="Cargando vendedores…" /> : null}
          {sellersQuery.isError ? (
            <QueryErrorAlert
              title="No se pudieron cargar los vendedores"
              error={sellersQuery.error}
            />
          ) : null}

          {sellersQuery.isSuccess && sellers.length === 0 ? (
            <EmptyState icon={<IconUsers className="size-5" />}>
              Todavía no hay vendedores. Agregá el primero con el formulario de arriba.
            </EmptyState>
          ) : null}

          {sellers.length > 0 ? (
            <div className="flex flex-col gap-2">
              {sellers.map((seller) => (
                <SellerInlineRow key={seller.id} seller={seller} onChanged={invalidate} />
              ))}
            </div>
          ) : null}
        </Card.Content>
      </Card>

      <section className="tools-section">
        <span className="eyebrow">HERRAMIENTAS COMPLEMENTARIAS</span>
        <h3>Más control cuando lo necesitás</h3>
        <p>Catálogo, disponibilidad e imágenes, sin interrumpir el flujo de publicaciones.</p>
        <div className="tools-grid">
          <Link to="/catalogo">
            Catálogo <span>Productos y variantes →</span>
          </Link>
          <Link to="/vendedores">
            Red comercial <span>Vendedores, grupos y zonas →</span>
          </Link>
          <Link to="/stock">
            Stock <span>Disponibilidad confirmada →</span>
          </Link>
          <Link to="/imagenes">
            Biblioteca <span>Imágenes y procesamiento →</span>
          </Link>
          <Link to="/bitacora">
            Bitácora <span>Cambios y operaciones →</span>
          </Link>
        </div>
      </section>
      <Card className="gap-4 border border-border bg-surface p-5 shadow-xs">
        <Card.Header className="flex flex-row items-center gap-2.5 p-0">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface-secondary text-muted">
            <IconClock className="size-4" />
          </span>
          <div>
            <Card.Title className="text-base font-semibold tracking-tight">
              Bitácora técnica
            </Card.Title>
            <Card.Description>
              Historial de auditoría en modo solo lectura. Cada mutación guarda su motivo
              automático.
            </Card.Description>
          </div>
        </Card.Header>
        <Card.Content className="p-0">
          <ReadonlyAuditDisclosure />
        </Card.Content>
      </Card>
    </div>
  )
}
