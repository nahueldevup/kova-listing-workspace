import { Button, Card, Chip } from '@heroui/react'
import { useEffect, useState } from 'react'
import { nativeSelectClassName } from '../../components/FormControls'
import { IconCamera, IconEye, IconMapPin, IconUserPlus, IconUsers } from '../../components/icons'
import type { PublicationAssignmentRead, PublicationImageRead } from '../../lib/api/types'
import { imageFileUrl } from '../images/api'
import { formatPriceAr, type SheetDraft } from './copyGeneration'
import { formatSizesSummary } from './similarity'

export type PreviewTarget = 'base' | number

export function MarketplacePreview({
  sheet,
  images,
  assignments,
  target,
  onTargetChange,
}: {
  sheet: SheetDraft
  images: PublicationImageRead[]
  assignments: PublicationAssignmentRead[]
  target: PreviewTarget
  onTargetChange: (target: PreviewTarget) => void
}) {
  const [photoIndex, setPhotoIndex] = useState(0)

  // biome-ignore lint/correctness/useExhaustiveDependencies: reinicia la galería al cambiar de vista previa.
  useEffect(() => {
    setPhotoIndex(0)
  }, [target])

  const assignment = target === 'base' ? undefined : assignments.find((item) => item.id === target)
  const byImageId = new Map(images.map((image) => [image.image_id, image]))
  const photos: PublicationImageRead[] = assignment
    ? assignment.photo_ids
        .map((id) => byImageId.get(id))
        .filter((image): image is PublicationImageRead => Boolean(image))
    : images.filter((image) => image.assignment_id === null)

  const safeIndex = photos.length > 0 ? photoIndex % photos.length : 0
  const current = photos[safeIndex]
  const baseTitle = `${sheet.name.trim() || 'Nombre del producto'}${
    sheet.color.trim() ? ` · ${sheet.color.trim()}` : ''
  }`
  const title = assignment ? assignment.title || baseTitle : baseTitle
  const price = assignment ? Number(assignment.price) || 0 : Number(sheet.basePrice) || 0
  const description = assignment
    ? (assignment.description ?? '')
    : sheet.description || 'Acá se verá la descripción lista para Facebook Marketplace.'
  const tags = assignment ? assignment.tags : sheet.tags
  const location = assignment ? (assignment.seller_neighborhood ?? 'Sin barrio') : 'Ficha base'
  const sellerName = assignment ? assignment.seller_name : 'Vista previa base'

  return (
    <Card className="marketplace-preview gap-0 overflow-hidden border border-border bg-surface p-0 shadow-xs">
      <div className="flex items-center gap-2 border-b border-border bg-surface-secondary px-3.5 py-2.5">
        <span className="flex items-center gap-1.5 text-xs font-bold">
          <IconEye className="size-4" />
          Vista Marketplace
        </span>
        <select
          aria-label="Cambiar vista previa"
          className={`${nativeSelectClassName} ml-auto !h-8 !w-44 !text-xs`}
          value={String(target)}
          onChange={(event) =>
            onTargetChange(event.target.value === 'base' ? 'base' : Number(event.target.value))
          }
        >
          <option value="base">Ficha base</option>
          {assignments.map((item) => (
            <option key={item.id} value={item.id}>
              {item.seller_name}
              {item.seller_neighborhood ? ` (${item.seller_neighborhood})` : ''}
            </option>
          ))}
        </select>
      </div>

      <div className="marketplace-cover relative aspect-square bg-surface-secondary">
        {current ? (
          <button
            type="button"
            aria-label="Siguiente foto"
            className={`block h-full w-full ${photos.length > 1 ? 'cursor-pointer' : 'cursor-default'}`}
            onClick={() => photos.length > 1 && setPhotoIndex(safeIndex + 1)}
          >
            <img
              src={imageFileUrl(current.image_id, 'processed')}
              alt="Vista previa de la publicación"
              className="h-full w-full object-cover"
            />
          </button>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-muted">
            <IconCamera className="size-7 opacity-60" />
            <span className="text-xs">Subí fotos para ver la portada</span>
          </div>
        )}
        <span className="absolute top-2.5 left-2.5 rounded-full bg-surface/95 px-2.5 py-0.5 text-[11px] font-semibold shadow-xs">
          {sheet.condition || 'Condición sin definir'}
        </span>
        {photos.length > 1 ? (
          <div className="marketplace-photo-dots absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-full px-2 py-1">
            {photos.map((photo, index) => (
              <button
                key={photo.id}
                type="button"
                aria-label={`Ver foto ${index + 1}`}
                onClick={() => setPhotoIndex(index)}
                className={`size-1.5 cursor-pointer rounded-full ${
                  index === safeIndex ? 'marketplace-dot-active' : 'marketplace-dot'
                }`}
              />
            ))}
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-2 p-3.5">
        <p className="text-[22px] leading-none font-bold tracking-tight tabular-nums">
          {formatPriceAr(price)}
        </p>
        <p className="text-[15px] leading-tight font-semibold">{title}</p>
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <IconMapPin className="size-3.5" />
          {location}
        </p>
        <div className="flex gap-1.5">
          <span className="marketplace-message flex-[1.4] rounded-lg py-1.5 text-center text-xs font-semibold">
            Enviar mensaje
          </span>
          <span className="flex-1 rounded-lg border border-border bg-surface-secondary py-1.5 text-center text-xs font-semibold text-foreground">
            Guardar
          </span>
        </div>
        {sheet.useSizes && sheet.sizes.length > 0 ? (
          <p className="text-xs text-muted">
            <b>Talles:</b> {formatSizesSummary(sheet.sizes)}
          </p>
        ) : null}
        <details className="marketplace-description border-t border-border pt-2">
          <summary className="cursor-pointer text-xs font-semibold text-muted">
            Descripción completa
          </summary>
          <p className="mt-2 text-[12.5px] leading-snug whitespace-pre-line">{description}</p>
        </details>
        {tags.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {tags.slice(0, 8).map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-surface-secondary px-2 py-0.5 text-[11px] text-muted"
              >
                #{tag}
              </span>
            ))}
          </div>
        ) : null}
        <div className="flex items-center gap-2 border-t border-border pt-2 text-xs">
          <span className="font-semibold">{sellerName}</span>
          <span className="ml-auto text-muted">
            {photos.length} foto{photos.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>
    </Card>
  )
}

export function SellersSummaryCard({
  assignments,
  availableCount,
  onAssign,
}: {
  assignments: PublicationAssignmentRead[]
  availableCount: number
  onAssign: () => void
}) {
  const count = (status: PublicationAssignmentRead['status']) =>
    assignments.filter((item) => item.status === status).length
  const total = assignments.length

  return (
    <Card className="studio-sellers-summary gap-3 border border-border bg-surface p-4 shadow-xs">
      <div className="flex items-center gap-2">
        <IconUsers className="size-4 text-muted" />
        <h3 className="text-sm font-bold">Vendedores</h3>
        <Chip size="sm" variant="soft" color="accent" className="ml-auto">
          {total} asignado{total === 1 ? '' : 's'} · {availableCount} disponible
          {availableCount === 1 ? '' : 's'}
        </Chip>
      </div>
      <p className="text-xs text-muted">
        Asigná este producto a uno o varios vendedores ahora, o volvé otro día y sumá nuevos con
        fotos y textos distintos.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {total === 0 ? (
          <Chip size="sm" variant="soft" color="default">
            Sin asignar
          </Chip>
        ) : null}
        {count('publicada') > 0 ? (
          <Chip size="sm" variant="soft" color="accent">
            {count('publicada')} publicada{count('publicada') === 1 ? '' : 's'}
          </Chip>
        ) : null}
        {count('lista') > 0 ? (
          <Chip size="sm" variant="soft" color="success">
            {count('lista')} lista{count('lista') === 1 ? '' : 's'}
          </Chip>
        ) : null}
        {count('para_revisar') > 0 ? (
          <Chip size="sm" variant="soft" color="warning">
            {count('para_revisar')} para revisar
          </Chip>
        ) : null}
        {count('borrador') > 0 ? (
          <Chip size="sm" variant="soft" color="default">
            {count('borrador')} borrador
          </Chip>
        ) : null}
      </div>
      <Button size="sm" variant="primary" onPress={onAssign}>
        <IconUserPlus className="size-4" />
        Asignar más
      </Button>
    </Card>
  )
}
