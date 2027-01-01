import { Alert, Button, Checkbox, Chip, Drawer, Input } from '@heroui/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { IconSearch, IconUserPlus } from '../../components/icons'
import { getErrorMessage } from '../../lib/api/errors'
import type { PublicationRead, SellerRead } from '../../lib/api/types'
import { listSellers } from '../commercial/api'
import { createPublicationAssignment } from './api'
import {
  calcSellerPrice,
  chooseDistinctPhotos,
  formatPriceAr,
  makeVariantCopy,
  type SheetDraft,
} from './copyGeneration'
import { SellerAvatar } from './editorUi'

export function AssignDrawer({
  publication,
  sheet,
  isOpen,
  onOpenChange,
  onAssigned,
}: {
  publication: PublicationRead
  sheet: SheetDraft
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onAssigned?: (createdCount: number) => void
}) {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<number[]>([])
  const [autoGenerate, setAutoGenerate] = useState(true)
  const [autoRotate, setAutoRotate] = useState(true)

  const sellersQuery = useQuery({
    queryKey: ['sellers', { includeInactive: true }],
    queryFn: () => listSellers(true),
    enabled: isOpen,
  })
  const sellers = sellersQuery.data ?? []
  const assignedIds = new Set(publication.assignments.map((item) => item.seller_id))
  const free = sellers.filter((seller) => !assignedIds.has(seller.id))
  const query = search.trim().toLowerCase()
  const visible = sellers.filter(
    (seller) =>
      !query || `${seller.name} ${seller.neighborhood ?? ''}`.toLowerCase().includes(query),
  )
  const poolIds = publication.images
    .filter((image) => image.assignment_id === null)
    .map((image) => image.image_id)

  const assignMutation = useMutation({
    mutationFn: async () => {
      const used: Record<number, number> = {}
      for (const assignment of publication.assignments) {
        const cover = assignment.photo_ids[0]
        if (cover !== undefined) used[cover] = (used[cover] ?? 0) + 1
      }
      let created = 0
      for (const [index, sellerId] of selected.entries()) {
        const seller = sellers.find((item) => item.id === sellerId)
        if (!seller || assignedIds.has(seller.id)) continue
        const copy = autoGenerate
          ? makeVariantCopy(sheet, seller, index + 1)
          : {
              title: `${sheet.name.trim()} ${sheet.color.trim()}`.trim(),
              description: sheet.description.trim(),
              tags: sheet.tags,
            }
        const photos = autoRotate
          ? chooseDistinctPhotos(poolIds, seller.id, used, 3)
          : poolIds.slice(0, 3)
        if (photos[0] !== undefined) used[photos[0]] = (used[photos[0]] ?? 0) + 1
        const price = calcSellerPrice(sheet.basePrice, seller.price_factor_pct)
        await createPublicationAssignment(publication.id, {
          seller_id: seller.id,
          price: price > 0 ? price : null,
          title: copy.title,
          description: copy.description || null,
          tags: copy.tags,
          photo_ids: photos,
          status: 'borrador',
          copy_origin: autoGenerate ? 'plantilla' : 'manual',
        })
        created += 1
      }
      return created
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ['publications'] })
    },
    onSuccess: (created) => {
      setSelected([])
      setSearch('')
      onOpenChange(false)
      onAssigned?.(created)
    },
  })

  const toggle = (seller: SellerRead, isSelected: boolean) => {
    setSelected((current) =>
      isSelected
        ? [...current.filter((id) => id !== seller.id), seller.id]
        : current.filter((id) => id !== seller.id),
    )
  }

  return (
    <Drawer.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Drawer.Content placement="right">
        <Drawer.Dialog className="sm:max-w-md">
          <Drawer.CloseTrigger />
          <Drawer.Header>
            <Drawer.Heading>
              Asignar a vendedores · {sheet.name.trim() || 'Publicación'}
            </Drawer.Heading>
          </Drawer.Header>
          <Drawer.Body className="flex flex-col gap-3">
            <p className="text-xs text-muted">
              Los vendedores que ya tienen versión se mantienen intactos. Elegí los nuevos para
              sumar ahora.
            </p>
            <div className="relative">
              <IconSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
              <Input
                aria-label="Buscar vendedor o barrio"
                placeholder="Buscar vendedor o barrio…"
                className="w-full pl-9"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                onPress={() =>
                  setSelected(free.filter((seller) => seller.is_active).map((seller) => seller.id))
                }
              >
                Activos libres
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onPress={() =>
                  setSelected(
                    free
                      .filter((seller) => seller.is_active)
                      .slice(0, 3)
                      .map((seller) => seller.id),
                  )
                }
              >
                Sumar 3 libres
              </Button>
              <Button size="sm" variant="ghost" onPress={() => setSelected([])}>
                Limpiar
              </Button>
              <Chip size="sm" variant="soft" color="accent" className="ml-auto">
                {selected.length} nuevo{selected.length === 1 ? '' : 's'}
              </Chip>
            </div>

            {sellersQuery.isPending ? (
              <p className="text-xs text-muted">Cargando vendedores…</p>
            ) : null}
            {sellersQuery.isError ? (
              <p className="text-xs text-danger" role="alert">
                {getErrorMessage(sellersQuery.error)}
              </p>
            ) : null}
            {sellersQuery.isSuccess && sellers.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted">
                No hay vendedores cargados. Agregalos desde Configuración.
              </p>
            ) : null}

            <div className="flex flex-col gap-1.5">
              {visible.map((seller) => {
                const already = assignedIds.has(seller.id)
                const price = calcSellerPrice(sheet.basePrice, seller.price_factor_pct)
                return (
                  <div
                    key={seller.id}
                    className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 ${
                      already
                        ? 'border-border bg-surface-secondary'
                        : selected.includes(seller.id)
                          ? 'border-accent/50 bg-accent-soft'
                          : 'border-border bg-surface'
                    }`}
                  >
                    <Checkbox
                      aria-label={`Asignar a ${seller.name}`}
                      isSelected={already || selected.includes(seller.id)}
                      isDisabled={already}
                      onChange={(isSelected) => toggle(seller, isSelected)}
                    >
                      <Checkbox.Content>
                        <Checkbox.Control>
                          <Checkbox.Indicator />
                        </Checkbox.Control>
                      </Checkbox.Content>
                    </Checkbox>
                    <SellerAvatar name={seller.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold">{seller.name}</p>
                      <p className="truncate text-[11.5px] text-muted">
                        {seller.neighborhood ?? 'Sin barrio'}
                        {seller.suggested_tone ? ` · ${seller.suggested_tone}` : ''}
                      </p>
                    </div>
                    {already ? (
                      <Chip size="sm" variant="soft" color="accent">
                        Ya asignado
                      </Chip>
                    ) : !seller.is_active ? (
                      <Chip size="sm" variant="soft" color="default">
                        Pausado
                      </Chip>
                    ) : null}
                    <div className="text-right text-[13px] font-bold tabular-nums">
                      {price > 0 ? formatPriceAr(price) : '—'}
                      <span className="block text-[10.5px] font-medium text-muted">
                        factor {seller.price_factor_pct}%
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="flex flex-col gap-2 border-t border-border pt-3">
              <Checkbox isSelected={autoGenerate} onChange={setAutoGenerate}>
                <Checkbox.Content>
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                  <span className="text-sm">
                    Generar títulos, descripciones y etiquetas distintos automáticamente
                  </span>
                </Checkbox.Content>
              </Checkbox>
              <Checkbox isSelected={autoRotate} onChange={setAutoRotate}>
                <Checkbox.Content>
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                  <span className="text-sm">
                    Rotar portada y orden de fotos limpias entre vendedores
                  </span>
                </Checkbox.Content>
              </Checkbox>
            </div>

            {assignMutation.error ? (
              <Alert status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>No se pudieron crear todas las asignaciones</Alert.Title>
                  <Alert.Description>{getErrorMessage(assignMutation.error)}</Alert.Description>
                </Alert.Content>
              </Alert>
            ) : null}
          </Drawer.Body>
          <Drawer.Footer>
            <Button slot="close" variant="secondary">
              Cancelar
            </Button>
            <Button
              variant="primary"
              isDisabled={selected.length === 0 || assignMutation.isPending}
              onPress={() => void assignMutation.mutateAsync().catch(() => undefined)}
            >
              <IconUserPlus className="size-4" />
              {assignMutation.isPending
                ? 'Asignando…'
                : `Asignar${selected.length > 0 ? ` ${selected.length}` : ''}`}
            </Button>
          </Drawer.Footer>
        </Drawer.Dialog>
      </Drawer.Content>
    </Drawer.Backdrop>
  )
}
