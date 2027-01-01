import { Alert, Button, Card, Chip, Input, Skeleton } from '@heroui/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { nativeSelectClassName } from '../components/FormControls'
import {
  IconCamera,
  IconCopy,
  IconDashboard,
  IconPencil,
  IconPlus,
  IconSearch,
  IconTag,
  IconTrash,
  IconTriangleAlert,
  IconUserPlus,
  IconUsers,
  IconX,
} from '../components/icons'
import { PageHeader } from '../components/PageHeader'
import { EmptyState, QueryErrorAlert } from '../components/QueryFeedback'
import { listSellers } from '../features/commercial/api'
import { imageFileUrl } from '../features/images/api'
import { AssignDrawer } from '../features/publications/AssignDrawer'
import {
  createPublication,
  deletePublication,
  listPublications,
} from '../features/publications/api'
import { draftFromPublication } from '../features/publications/copyGeneration'
import { NoticeStack, useNotices } from '../features/publications/editorUi'
import { assignmentStatusChipColor, assignmentStatusLabel } from '../features/publications/labels'
import {
  countAlertedAssignments,
  formatMoneyAr,
  formatSizesSummary,
  getPublicationStats,
  isEmptyDraft,
} from '../features/publications/similarity'
import { useCreateDraftPublication } from '../features/publications/useCreateDraftPublication'
import { getErrorMessage } from '../lib/api/errors'
import type { PublicationRead } from '../lib/api/types'

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      { title: 'Publicaciones · Kova Manager' },
      {
        name: 'description',
        content: 'Publicaciones. Preparación y control comercial en Kova Manager.',
      },
      { property: 'og:title', content: 'Publicaciones · Kova Manager' },
      {
        property: 'og:description',
        content: 'Publicaciones. Preparación y control comercial en Kova Manager.',
      },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: PublicationsHomePage,
})

type FilterKey = 'todas' | 'sin' | 'revisar' | 'lista' | 'publicada'

function PublicationsSkeletonGrid() {
  return (
    <output
      className="grid grid-cols-[repeat(auto-fill,minmax(275px,1fr))] gap-4"
      aria-label="Cargando publicaciones"
    >
      {['sk-1', 'sk-2', 'sk-3', 'sk-4'].map((key) => (
        <Card key={key} className="overflow-hidden border border-border bg-surface p-0 shadow-xs">
          <Skeleton className="aspect-[4/3] w-full rounded-none" />
          <div className="flex flex-col gap-2.5 p-4">
            <Skeleton className="h-4 w-3/4 rounded-md" />
            <Skeleton className="h-6 w-1/2 rounded-md" />
            <Skeleton className="h-3.5 w-2/3 rounded-md" />
          </div>
        </Card>
      ))}
    </output>
  )
}

function PublicationCard({
  publication,
  selectedSellerId,
  onDelete,
  onDuplicate,
  onAssign,
  isDeleting,
  isDuplicating,
}: {
  publication: PublicationRead
  selectedSellerId: number | null
  onDelete: (id: number) => void
  onDuplicate: (publication: PublicationRead) => void
  onAssign: (publication: PublicationRead) => void
  isDeleting: boolean
  isDuplicating: boolean
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const stats = getPublicationStats(publication)
  const empty = isEmptyDraft(publication)
  const sellerAssignment =
    selectedSellerId !== null
      ? (publication.assignments.find((item) => item.seller_id === selectedSellerId) ?? null)
      : null
  const poolImages = publication.images.filter((image) => image.assignment_id === null)
  const coverImageId = sellerAssignment?.cover_photo_id ?? poolImages[0]?.image_id ?? null
  const alertCount = countAlertedAssignments(publication)
  const displayTitle =
    sellerAssignment?.title?.trim() || publication.name.trim() || 'Borrador sin título'
  const priceLabel = formatMoneyAr(
    sellerAssignment ? sellerAssignment.price : publication.base_price,
  )

  const handleTrashClick = () => {
    if (empty) {
      onDelete(publication.id)
      return
    }
    setConfirmingDelete(true)
  }

  return (
    <Card className="group flex h-full flex-col overflow-hidden border border-border bg-surface p-0 shadow-xs transition-all hover:border-border/80 hover:shadow-md">
      <Link
        to="/publicaciones/$id"
        params={{ id: String(publication.id) }}
        className="relative block aspect-[4/3] w-full overflow-hidden bg-surface-secondary"
        aria-label={`Abrir ${displayTitle}`}
      >
        {coverImageId !== null ? (
          <img
            src={imageFileUrl(coverImageId, 'thumbnail')}
            alt={`Portada de ${displayTitle}`}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-muted">
            <IconCamera className="size-7 opacity-60" />
            <span className="text-xs font-medium opacity-75">Sin fotos</span>
          </div>
        )}

        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
          {empty ? (
            <Chip size="sm" variant="soft" color="default" className="bg-surface/90 backdrop-blur">
              Borrador vacío
            </Chip>
          ) : null}
          {!empty && !publication.use_sizes ? (
            <Chip size="sm" variant="soft" color="default" className="bg-surface/90 backdrop-blur">
              Flexible
            </Chip>
          ) : null}
          {alertCount > 0 ? (
            <Chip size="sm" variant="soft" color="warning" className="backdrop-blur">
              <IconTriangleAlert className="size-3" />
              <Chip.Label>
                {alertCount} aviso{alertCount === 1 ? '' : 's'}
              </Chip.Label>
            </Chip>
          ) : null}
        </div>

        <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-zinc-900/70 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-xs tabular-nums">
          <IconCamera className="size-3" />
          {stats.poolCount}
        </span>
      </Link>

      <div className="flex flex-1 flex-col gap-2 px-4 pt-3.5 pb-3">
        <Link
          to="/publicaciones/$id"
          params={{ id: String(publication.id) }}
          className="line-clamp-1 text-[15px] font-semibold tracking-tight text-foreground transition-colors hover:text-accent"
        >
          {displayTitle}
          {publication.color ? (
            <span className="font-normal text-muted"> · {publication.color}</span>
          ) : null}
        </Link>

        <div className="flex items-baseline gap-1.5">
          <span className="text-lg font-bold tracking-tight text-foreground tabular-nums">
            {priceLabel}
          </span>
          <span className="truncate text-xs text-muted">
            {sellerAssignment
              ? sellerAssignment.seller_name
              : publication.condition
                ? `base · ${publication.condition}`
                : 'base'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <IconUsers className="size-3.5" />
            {stats.total} vendedor{stats.total === 1 ? '' : 'es'}
          </span>
          {publication.use_sizes && publication.sizes.length > 0 ? (
            <span className="inline-flex items-center gap-1">
              <IconTag className="size-3.5" />
              {formatSizesSummary(publication.sizes)}
            </span>
          ) : null}
        </div>

        <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
          {sellerAssignment ? (
            <Chip
              size="sm"
              variant="soft"
              color={assignmentStatusChipColor(sellerAssignment.status)}
            >
              {sellerAssignment.seller_name} · {assignmentStatusLabel(sellerAssignment.status)}
            </Chip>
          ) : null}
          {!sellerAssignment && stats.total === 0 ? (
            <Chip size="sm" variant="soft" color="default">
              Sin asignar
            </Chip>
          ) : null}
          {!sellerAssignment && stats.publicada > 0 ? (
            <Chip size="sm" variant="soft" color="accent">
              {stats.publicada} publicada{stats.publicada === 1 ? '' : 's'}
            </Chip>
          ) : null}
          {!sellerAssignment && stats.lista > 0 ? (
            <Chip size="sm" variant="soft" color="success">
              {stats.lista} lista{stats.lista === 1 ? '' : 's'}
            </Chip>
          ) : null}
          {!sellerAssignment && stats.para_revisar > 0 ? (
            <Chip size="sm" variant="soft" color="warning">
              {stats.para_revisar} para revisar
            </Chip>
          ) : null}
          {!sellerAssignment && stats.borrador > 0 ? (
            <Chip size="sm" variant="soft" color="default">
              {stats.borrador} borrador
            </Chip>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-t border-border/80 px-3.5 py-2.5">
        {confirmingDelete ? (
          <>
            <span className="text-xs font-medium text-danger">¿Eliminar?</span>
            <div className="ml-auto flex items-center gap-1.5">
              <Button
                size="sm"
                variant="danger"
                isDisabled={isDeleting}
                onPress={() => {
                  onDelete(publication.id)
                  setConfirmingDelete(false)
                }}
              >
                {isDeleting ? 'Eliminando…' : 'Confirmar'}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                isDisabled={isDeleting}
                onPress={() => setConfirmingDelete(false)}
              >
                Cancelar
              </Button>
            </div>
          </>
        ) : (
          <>
            <Link
              to="/publicaciones/$id"
              params={{ id: String(publication.id) }}
              className="inline-flex h-8 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl bg-surface-secondary px-3 text-xs font-semibold whitespace-nowrap text-foreground transition-colors hover:bg-border/60"
            >
              <IconPencil className="size-3.5 shrink-0" />
              Abrir editor
            </Link>
            <Button
              size="sm"
              variant="outline"
              isIconOnly
              className="h-8 w-8 min-w-8 shrink-0"
              aria-label={`Duplicar ficha base de ${displayTitle}`}
              isDisabled={isDuplicating}
              onPress={() => onDuplicate(publication)}
            >
              <IconCopy className="size-3.5" />
            </Button>
            <Button
              size="sm"
              variant="outline"
              isIconOnly
              className="h-8 w-8 min-w-8 shrink-0"
              aria-label={`Asignar vendedores a ${displayTitle}`}
              onPress={() => onAssign(publication)}
            >
              <IconUserPlus className="size-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              isIconOnly
              className="h-8 w-8 min-w-8 shrink-0 text-muted hover:bg-danger-soft hover:text-danger"
              aria-label={empty ? `Descartar ${displayTitle}` : `Eliminar ${displayTitle}`}
              isDisabled={isDeleting}
              onPress={handleTrashClick}
            >
              <IconTrash className="size-3.5" />
            </Button>
          </>
        )}
      </div>
    </Card>
  )
}

function PublicationsHomePage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const createDraft = useCreateDraftPublication()
  const { notices, notify, dismiss } = useNotices()
  const [filter, setFilter] = useState<FilterKey>('todas')
  const [sellerFilter, setSellerFilter] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [assigningPubId, setAssigningPubId] = useState<number | null>(null)

  const publicationsQuery = useQuery({
    queryKey: ['publications'],
    queryFn: () => listPublications(),
  })
  const sellersQuery = useQuery({
    queryKey: ['sellers', { includeInactive: true }],
    queryFn: () => listSellers(true),
  })

  const deleteMutation = useMutation({
    mutationFn: (publicationId: number) => deletePublication(publicationId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['publications'] })
    },
  })

  const duplicateMutation = useMutation({
    mutationFn: (source: PublicationRead) =>
      createPublication({
        name: source.name,
        color: null,
        base_price: source.base_price !== null ? Number(source.base_price) : null,
        condition: source.condition,
        use_sizes: source.use_sizes,
        sizes: source.sizes,
        description: source.description,
        tags: source.tags,
      }),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ['publications'] })
      await navigate({ to: '/publicaciones/$id', params: { id: String(created.id) } })
    },
  })

  const publications = publicationsQuery.data ?? []
  const sellers = sellersQuery.data ?? []
  const assigningPub =
    assigningPubId !== null
      ? (publications.find((item) => item.id === assigningPubId) ?? null)
      : null

  const countsBySeller = new Map<number, number>()
  for (const pub of publications) {
    for (const assignment of pub.assignments) {
      countsBySeller.set(assignment.seller_id, (countsBySeller.get(assignment.seller_id) ?? 0) + 1)
    }
  }
  const sellerOptions = [...sellers].sort((a, b) => {
    const diff = (countsBySeller.get(b.id) ?? 0) - (countsBySeller.get(a.id) ?? 0)
    return diff !== 0 ? diff : a.name.localeCompare(b.name)
  })

  const scopedPublications =
    sellerFilter !== null
      ? publications.filter((pub) =>
          pub.assignments.some((assignment) => assignment.seller_id === sellerFilter),
        )
      : publications

  const matchesFilter = (pub: PublicationRead, key: FilterKey): boolean => {
    if (key === 'todas') return true
    if (sellerFilter !== null) {
      const assignment = pub.assignments.find((item) => item.seller_id === sellerFilter)
      if (!assignment) return false
      if (key === 'sin') return false
      if (key === 'revisar') return assignment.status === 'para_revisar'
      if (key === 'lista') return assignment.status === 'lista'
      if (key === 'publicada') return assignment.status === 'publicada'
      return true
    }
    const stats = getPublicationStats(pub)
    if (key === 'sin') return stats.total === 0
    if (key === 'revisar') return stats.para_revisar > 0
    if (key === 'lista') return stats.lista > 0
    if (key === 'publicada') return stats.publicada > 0
    return true
  }

  const counts = {
    todas: scopedPublications.length,
    sin: scopedPublications.filter((pub) => matchesFilter(pub, 'sin')).length,
    revisar: scopedPublications.filter((pub) => matchesFilter(pub, 'revisar')).length,
    lista: scopedPublications.filter((pub) => matchesFilter(pub, 'lista')).length,
    publicada: scopedPublications.filter((pub) => matchesFilter(pub, 'publicada')).length,
  }

  const normalizedQuery = search.trim().toLowerCase()
  const filtered = scopedPublications.filter((pub) => {
    if (!matchesFilter(pub, filter)) return false
    if (!normalizedQuery) return true
    const sellersText = pub.assignments
      .map((item) => `${item.seller_name} ${item.seller_neighborhood ?? ''} ${item.title}`)
      .join(' ')
    const haystack =
      `${pub.name} ${pub.color ?? ''} ${pub.tags.join(' ')} ${sellersText}`.toLowerCase()
    return haystack.includes(normalizedQuery)
  })

  const filterChips: Array<{ key: FilterKey; label: string; count: number }> = [
    { key: 'todas', label: 'Todas', count: counts.todas },
    { key: 'sin', label: 'Sin asignar', count: counts.sin },
    { key: 'revisar', label: 'Para revisar', count: counts.revisar },
    { key: 'lista', label: 'Listas', count: counts.lista },
    { key: 'publicada', label: 'Publicadas', count: counts.publicada },
  ]

  return (
    <div className="publications-home flex flex-col gap-5">
      <PageHeader
        title="Publicaciones"
        description="De una idea a una publicación lista. Prepará tus fichas, diferenciá cada versión y mantené todo bajo control."
        actions={
          <Button
            variant="primary"
            isDisabled={createDraft.isPending}
            onPress={() => void createDraft.mutateAsync().catch(() => undefined)}
          >
            <IconPlus className="size-4" />
            {createDraft.isPending ? 'Creando…' : 'Nueva publicación'}
          </Button>
        }
      />

      {createDraft.error ? (
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>No se pudo crear la publicación</Alert.Title>
            <Alert.Description>{getErrorMessage(createDraft.error)}</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}

      {deleteMutation.error ? (
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>No se pudo eliminar la publicación</Alert.Title>
            <Alert.Description>{getErrorMessage(deleteMutation.error)}</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}

      <div className="publications-toolbar flex flex-wrap items-center gap-2.5">
        <fieldset
          className="flex flex-wrap gap-1.5 border-0 p-0"
          aria-label="Filtrar publicaciones"
        >
          {filterChips.map((chip) => {
            const active = filter === chip.key
            return (
              <button
                key={chip.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(chip.key)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-foreground bg-foreground text-background'
                    : 'border-border bg-surface text-muted hover:border-foreground/30 hover:text-foreground'
                }`}
              >
                {chip.label}
                <span
                  className={`rounded-full px-1.5 text-[11px] tabular-nums ${
                    active ? 'bg-background/20 text-background' : 'bg-surface-secondary text-muted'
                  }`}
                >
                  {publicationsQuery.isSuccess ? chip.count : '—'}
                </span>
              </button>
            )
          })}
        </fieldset>

        <div className="flex w-full flex-wrap items-center gap-2 lg:ml-auto lg:w-auto lg:flex-nowrap">
          {sellerOptions.length > 0 ? (
            <select
              aria-label="Filtrar por vendedor"
              className={`${nativeSelectClassName} !h-9 w-full sm:!w-52`}
              value={sellerFilter !== null ? String(sellerFilter) : ''}
              onChange={(event) => {
                const value = event.target.value
                setSellerFilter(value ? Number(value) : null)
                if (value && filter === 'sin') setFilter('todas')
              }}
            >
              <option value="">Todos los vendedores</option>
              {sellerOptions.map((seller) => {
                const count = countsBySeller.get(seller.id) ?? 0
                return (
                  <option key={seller.id} value={String(seller.id)}>
                    {seller.name}
                    {count > 0 ? ` (${count})` : ''}
                  </option>
                )
              })}
            </select>
          ) : null}

          <div className="relative w-full sm:w-64">
            <IconSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <Input
              aria-label="Buscar publicación"
              placeholder="Buscar producto, color o vendedor…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full pr-8 pl-9"
            />
            {search ? (
              <button
                type="button"
                aria-label="Limpiar búsqueda"
                onClick={() => setSearch('')}
                className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:bg-surface-secondary hover:text-foreground"
              >
                <IconX className="size-3.5" />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {publicationsQuery.isPending ? <PublicationsSkeletonGrid /> : null}
      {publicationsQuery.isError ? (
        <QueryErrorAlert
          title="No se pudieron cargar las publicaciones"
          error={publicationsQuery.error}
        />
      ) : null}

      {publicationsQuery.isSuccess && publications.length === 0 ? (
        <EmptyState icon={<IconDashboard className="size-5" />}>
          <div className="flex flex-col items-center gap-3">
            <p>Todavía no hay publicaciones. Creá la primera en un clic.</p>
          </div>
        </EmptyState>
      ) : null}

      {publicationsQuery.isSuccess && publications.length > 0 && filtered.length === 0 ? (
        <EmptyState icon={<IconSearch className="size-5" />}>
          No hay publicaciones que coincidan con este filtro.
        </EmptyState>
      ) : null}

      {filtered.length > 0 ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(275px,1fr))] gap-4">
          {filtered.map((publication) => (
            <PublicationCard
              key={publication.id}
              publication={publication}
              selectedSellerId={sellerFilter}
              isDeleting={deleteMutation.isPending && deleteMutation.variables === publication.id}
              isDuplicating={
                duplicateMutation.isPending && duplicateMutation.variables?.id === publication.id
              }
              onDuplicate={(item) =>
                void duplicateMutation.mutateAsync(item).catch(() => undefined)
              }
              onAssign={(item) => setAssigningPubId(item.id)}
              onDelete={(id) => void deleteMutation.mutateAsync(id).catch(() => undefined)}
            />
          ))}
        </div>
      ) : null}

      {assigningPub ? (
        <AssignDrawer
          publication={assigningPub}
          sheet={draftFromPublication(assigningPub)}
          isOpen
          onOpenChange={(open) => {
            if (!open) setAssigningPubId(null)
          }}
          onAssigned={(count) => {
            if (count > 0) {
              notify(
                `${count} vendedor${count === 1 ? '' : 'es'} asignado${count === 1 ? '' : 's'}`,
              )
            }
          }}
        />
      ) : null}

      <section className="workflow-guide" aria-label="Flujo de preparación">
        <div className="workflow-guide-heading">
          <span className="eyebrow">UN FLUJO, TODO CONECTADO</span>
          <h3>Tu próxima publicación empieza acá.</h3>
          <p>Una ficha base. Distintas versiones. Siempre con tu aprobación.</p>
        </div>
        <div className="workflow-steps">
          <div>
            <span className="workflow-number">01</span>
            <IconCamera className="size-5" />
            <h4>Prepará tu ficha</h4>
            <p>Sumá fotos, precio y descripción. Conservamos tus originales.</p>
          </div>
          <div>
            <span className="workflow-number">02</span>
            <IconUsers className="size-5" />
            <h4>Diferenciá por vendedor</h4>
            <p>Elegí vendedores y personalizá el texto, el precio y la portada.</p>
          </div>
          <div>
            <span className="workflow-number">03</span>
            <IconCopy className="size-5" />
            <h4>Revisá y compartí</h4>
            <p>Aprobá cada versión y copiá tu kit para publicar manualmente.</p>
          </div>
        </div>
      </section>
      <NoticeStack notices={notices} onDismiss={dismiss} />
    </div>
  )
}
