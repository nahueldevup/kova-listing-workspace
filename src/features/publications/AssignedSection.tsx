import { Button, Card, Chip } from '@heroui/react'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import {
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconDownload,
  IconEye,
  IconLayers,
  IconMapPin,
  IconMessageCircle,
  IconPlus,
  IconRefresh,
  IconTrash,
  IconTriangleAlert,
  IconUserPlus,
} from '../../components/icons'
import { getErrorMessage } from '../../lib/api/errors'
import type {
  PublicationAssignmentRead,
  PublicationAssignmentUpdate,
  PublicationImageRead,
  PublicationRead,
} from '../../lib/api/types'
import { copyText, downloadFromUrl } from '../../lib/clipboard'
import { useDebouncedCallback } from '../../lib/useDebouncedCallback'
import { imageFileUrl } from '../images/api'
import {
  assignmentPhotosZipUrl,
  createPublicationAssignment,
  deleteAssignment,
  updateAssignment,
} from './api'
import {
  buildKitText,
  calcSellerPrice,
  chooseDistinctPhotos,
  digitsOnly,
  formatDigits,
  makeUniqueVariantCopy,
  normalizeWhatsappPhoneAr,
  type SheetDraft,
} from './copyGeneration'
import { CopyIconButton, type Notify, SellerAvatar } from './editorUi'
import { assignmentStatusChipColor, assignmentStatusLabel } from './labels'
import type { AssignmentAlertsMap } from './similarity'
import type { UploadItem } from './usePhotoUploads'

type AssignmentFilter = 'todas' | PublicationAssignmentRead['status']

const COMPACT_STORAGE_KEY = 'kova.assigned.compact.v1'

function readCompactPreference(): boolean {
  try {
    return window.localStorage.getItem(COMPACT_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function writeCompactPreference(compact: boolean): void {
  try {
    window.localStorage.setItem(COMPACT_STORAGE_KEY, compact ? '1' : '0')
  } catch {
    // Sin almacenamiento disponible: la preferencia vive solo durante la sesión.
  }
}

function normalizeTags(text: string): string[] {
  return Array.from(
    new Set(
      text
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  ).slice(0, 12)
}

/** Valor local editable que se resincroniza solo cuando el servidor cambia por otra vía. */
function useServerSynced(server: string) {
  const [value, setValue] = useState(server)
  const lastServer = useRef(server)
  const [prevServer, setPrevServer] = useState(server)
  if (server !== prevServer) {
    setPrevServer(server)
    if (server !== lastServer.current) {
      lastServer.current = server
      setValue(server)
    }
  }
  return {
    value,
    setValue,
    markSent: (sent: string) => {
      lastServer.current = sent
    },
  }
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'kova'
  )
}

function AssignedSellerCard({
  assignment,
  publication,
  poolImages,
  otherTitles,
  sheet,
  alerts,
  globalCompact,
  isUploadingExclusive,
  onUploadExclusive,
  onPreview,
  onChanged,
  notify,
}: {
  assignment: PublicationAssignmentRead
  publication: PublicationRead
  poolImages: PublicationImageRead[]
  otherTitles: string[]
  sheet: SheetDraft
  alerts: AssignmentAlertsMap
  globalCompact: boolean
  isUploadingExclusive: boolean
  onUploadExclusive: (files: File[]) => void
  onPreview: () => void
  onChanged: () => Promise<void>
  notify: Notify
}) {
  const exclusiveInputRef = useRef<HTMLInputElement>(null)
  const [expandedOverride, setExpandedOverride] = useState<boolean | null>(null)
  const isCompact = expandedOverride !== null ? !expandedOverride : globalCompact

  // biome-ignore lint/correctness/useExhaustiveDependencies: reinicia el override individual al cambiar la densidad global.
  useEffect(() => {
    setExpandedOverride(null)
  }, [globalCompact])

  const serverPrice =
    Number(assignment.price) > 0 ? String(Math.round(Number(assignment.price))) : ''
  const title = useServerSynced(assignment.title)
  const description = useServerSynced(assignment.description ?? '')
  const tags = useServerSynced(assignment.tags.join(', '))
  const price = useServerSynced(serverPrice)

  const patch = useMutation({
    mutationFn: (payload: PublicationAssignmentUpdate) => updateAssignment(assignment.id, payload),
    onSuccess: async () => {
      await onChanged()
    },
  })
  const remove = useMutation({
    mutationFn: () => deleteAssignment(assignment.id),
    onSuccess: async () => {
      const snapshot = { ...assignment }
      const poolIdSet = new Set(poolImages.map((image) => image.image_id))
      await onChanged()
      notify(`Asignación de ${snapshot.seller_name} quitada`, 'warn', {
        label: 'Deshacer',
        onAction: async () => {
          try {
            const restored = await createPublicationAssignment(publication.id, {
              seller_id: snapshot.seller_id,
              price: snapshot.price !== null ? Number(snapshot.price) : null,
              title: snapshot.title,
              description: snapshot.description,
              tags: snapshot.tags,
              photo_ids: snapshot.photo_ids.filter((id) => poolIdSet.has(id)),
              status: snapshot.copy_origin === 'agente' ? 'para_revisar' : snapshot.status,
              copy_origin: snapshot.copy_origin,
              agent_metadata: snapshot.agent_metadata,
            })
            if (
              snapshot.copy_origin === 'agente' &&
              (snapshot.status === 'lista' || snapshot.status === 'publicada')
            ) {
              await updateAssignment(restored.id, { status: snapshot.status })
            }
            await onChanged()
            notify(`Asignación de ${snapshot.seller_name} restaurada`)
          } catch (error) {
            notify(getErrorMessage(error, 'No se pudo restaurar la asignación'), 'bad')
          }
        },
      })
    },
  })

  const saveCopy = useDebouncedCallback(
    (nextTitle: string, nextDescription: string, nextTags: string) => {
      const cleanTags = normalizeTags(nextTags)
      title.markSent(nextTitle.trim())
      description.markSent(nextDescription.trim())
      tags.markSent(cleanTags.join(', '))
      patch.mutate({
        title: nextTitle.trim(),
        description: nextDescription.trim() || null,
        tags: cleanTags,
        ...(assignment.copy_origin === 'plantilla' ? { copy_origin: 'manual' as const } : {}),
      })
    },
    700,
  )

  const savePrice = useDebouncedCallback((digits: string) => {
    price.markSent(digits)
    patch.mutate({ price: digits ? Number(digits) : null })
  }, 600)

  const exclusiveImages = publication.images.filter(
    (image) => image.assignment_id === assignment.id,
  )
  const available = [...poolImages, ...exclusiveImages]
  const availableIds = new Set(available.map((image) => image.image_id))
  const selectedIds = assignment.photo_ids.filter((id) => availableIds.has(id))
  const coverId = selectedIds[0] ?? null

  const similar = alerts.similar[assignment.id]
  const duplicateCover = alerts.duplicateCover[assignment.id]
  const hasWarning = Boolean(similar || duplicateCover)

  const togglePhoto = (imageId: number) => {
    const next = selectedIds.includes(imageId)
      ? selectedIds.filter((id) => id !== imageId)
      : [...selectedIds, imageId]
    patch.mutate({ photo_ids: next })
  }
  const makeCover = (imageId: number) => {
    patch.mutate({ photo_ids: [imageId, ...selectedIds.filter((id) => id !== imageId)] })
  }

  const kitText = (mode: 'all' | 'wa') =>
    buildKitText(
      sheet,
      {
        title: title.value,
        price: price.value ? Number(price.value) : null,
        description: description.value,
        tags: normalizeTags(tags.value),
        photoCount: selectedIds.length,
      },
      assignment.seller_neighborhood,
      mode,
    )

  const copyKit = (mode: 'all' | 'wa') => {
    void copyText(kitText(mode)).then((ok) => {
      if (!ok) {
        notify('No se pudo copiar desde este navegador', 'bad')
        return
      }
      notify(
        mode === 'wa'
          ? `Texto de WhatsApp para ${assignment.seller_name} copiado`
          : `Kit completo de ${assignment.seller_name} copiado`,
      )
    })
    if (mode === 'wa') {
      const normalized = normalizeWhatsappPhoneAr(assignment.seller_phone)
      if (normalized) {
        window.open(
          `https://wa.me/${normalized}?text=${encodeURIComponent(kitText('wa'))}`,
          '_blank',
          'noopener',
        )
      } else {
        notify('Cargá el teléfono en Configuración para abrir su chat directo', 'warn')
      }
    }
  }

  const downloadZip = () => {
    if (selectedIds.length === 0) {
      notify('Este vendedor no tiene fotos asignadas', 'warn')
      return
    }
    const slug = slugify(`${sheet.name || 'kova'}-${assignment.seller_name}`)
    downloadFromUrl(assignmentPhotosZipUrl(assignment.id), `${slug}.zip`)
    notify(`Descargando ZIP con ${selectedIds.length} foto${selectedIds.length === 1 ? '' : 's'}…`)
  }

  const regenerate = () => {
    const previous = {
      title: assignment.title,
      description: assignment.description,
      tags: [...assignment.tags],
      copy_origin: assignment.copy_origin,
    }
    const copy = makeUniqueVariantCopy(
      sheet,
      {
        id: assignment.seller_id,
        name: assignment.seller_name,
        neighborhood: assignment.seller_neighborhood,
        price_factor_pct: assignment.seller_price_factor_pct,
        suggested_tone: assignment.seller_suggested_tone,
      },
      [...otherTitles, assignment.title],
      Math.floor(Math.random() * 20) + 1,
    )
    patch.mutate(
      {
        title: copy.title,
        description: copy.description,
        tags: copy.tags,
        copy_origin: 'plantilla',
      },
      {
        onSuccess: () => {
          notify(`Texto de ${assignment.seller_name} regenerado`, 'ok', {
            label: 'Deshacer',
            onAction: async () => {
              try {
                await updateAssignment(assignment.id, previous)
                await onChanged()
                notify('Texto anterior restaurado')
              } catch (error) {
                notify(getErrorMessage(error, 'No se pudo deshacer el cambio'), 'bad')
              }
            },
          })
        },
      },
    )
  }

  const nextStatus =
    assignment.status === 'lista'
      ? 'publicada'
      : assignment.status === 'publicada'
        ? 'lista'
        : 'lista'
  const stateLabel =
    assignment.status === 'lista'
      ? 'Marcar publicada'
      : assignment.status === 'publicada'
        ? 'Reabrir'
        : 'Aprobar lista'

  const error = patch.error ?? remove.error

  return (
    <Card
      className={`gap-0 overflow-hidden border bg-surface p-0 shadow-xs ${
        hasWarning ? 'border-warning' : 'border-border'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-secondary px-3.5 py-2.5">
        {isCompact && coverId !== null ? (
          <img
            src={imageFileUrl(coverId, 'thumbnail')}
            alt=""
            className="size-9 shrink-0 rounded-lg border border-border object-cover"
          />
        ) : (
          <SellerAvatar name={assignment.seller_name} />
        )}
        <div className="min-w-28 flex-1">
          <p className="text-[13.5px] leading-tight font-bold">{assignment.seller_name}</p>
          <p className="flex items-center gap-1 text-[11.5px] text-muted">
            <IconMapPin className="size-3" />
            {assignment.seller_neighborhood ?? 'Sin barrio'} · {assignment.seller_price_factor_pct}%
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1">
          <span className="text-xs font-bold text-muted">$</span>
          <input
            aria-label={`Precio para ${assignment.seller_name}`}
            inputMode="numeric"
            className="w-20 bg-transparent text-right text-[13px] font-bold outline-none"
            value={formatDigits(price.value)}
            onChange={(event) => {
              const digits = digitsOnly(event.target.value)
              price.setValue(digits)
              savePrice.run(digits)
            }}
          />
        </div>
        <Chip size="sm" variant="soft" color={assignmentStatusChipColor(assignment.status)}>
          {assignmentStatusLabel(assignment.status)}
        </Chip>
        <Chip
          size="sm"
          variant="soft"
          color={assignment.copy_origin === 'plantilla' ? 'accent' : 'default'}
          className={
            assignment.copy_origin === 'agente'
              ? 'bg-[var(--agent-soft)] text-[var(--agent-soft-foreground)]'
              : ''
          }
        >
          {assignment.copy_origin}
        </Chip>
        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          aria-label={
            isCompact
              ? `Expandir tarjeta de ${assignment.seller_name}`
              : `Compactar tarjeta de ${assignment.seller_name}`
          }
          onPress={() => setExpandedOverride(isCompact)}
        >
          <IconChevronDown
            className={`size-4 transition-transform ${isCompact ? '' : 'rotate-180'}`}
          />
        </Button>
        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          aria-label={`Quitar asignación de ${assignment.seller_name}`}
          isDisabled={remove.isPending}
          onPress={() => void remove.mutateAsync().catch(() => undefined)}
        >
          <IconTrash className="size-4 text-danger" />
        </Button>
      </div>

      {isCompact ? (
        <div className="flex flex-col gap-2 px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="min-w-0 flex-1 truncate text-[13px] font-medium">
              {title.value || 'Sin título'}
            </p>
            {similar ? (
              <Chip size="sm" variant="soft" color="warning">
                <IconTriangleAlert className="size-3" />
                <Chip.Label>
                  Similar {similar.otherSellerName} · {similar.pct}%
                </Chip.Label>
              </Chip>
            ) : null}
            {duplicateCover ? (
              <Chip size="sm" variant="soft" color="warning">
                <IconTriangleAlert className="size-3" />
                <Chip.Label>Misma portada</Chip.Label>
              </Chip>
            ) : null}
            {selectedIds.length === 0 ? (
              <Chip size="sm" variant="soft" color="danger">
                Sin fotos
              </Chip>
            ) : null}
          </div>
          {error ? (
            <p className="text-xs text-danger" role="alert">
              {getErrorMessage(error)}
            </p>
          ) : null}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-1.5 px-3.5 pt-2.5">
            {similar ? (
              <Chip size="sm" variant="soft" color="warning">
                <IconTriangleAlert className="size-3" />
                <Chip.Label>
                  Título similar a {similar.otherSellerName} · {similar.pct}%
                </Chip.Label>
              </Chip>
            ) : (
              <Chip size="sm" variant="soft" color="success">
                <IconCheck className="size-3" />
                <Chip.Label>Texto único</Chip.Label>
              </Chip>
            )}
            {duplicateCover ? (
              <Chip size="sm" variant="soft" color="warning">
                <IconTriangleAlert className="size-3" />
                <Chip.Label>Misma portada que {duplicateCover.otherSellerName}</Chip.Label>
              </Chip>
            ) : selectedIds.length > 0 ? (
              <Chip size="sm" variant="soft" color="success">
                <IconCheck className="size-3" />
                <Chip.Label>Portada propia</Chip.Label>
              </Chip>
            ) : (
              <Chip size="sm" variant="soft" color="danger">
                Sin fotos
              </Chip>
            )}
            <Button size="sm" variant="ghost" className="ml-auto" onPress={onPreview}>
              <IconEye className="size-3.5" />
              Ver preview
            </Button>
          </div>

          <div className="flex flex-col gap-1.5 px-3.5 pt-2.5">
            <div className="flex items-center gap-2 text-[11.5px] font-semibold text-muted">
              <span>{selectedIds.length} fotos</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {available.map((image) => {
                const order = selectedIds.indexOf(image.image_id)
                const isSelected = order >= 0
                const isCover = order === 0
                return (
                  <div key={image.id} className="group relative size-14">
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`${isSelected ? 'Quitar' : 'Sumar'} foto ${image.image_filename} para ${assignment.seller_name}`}
                      onClick={() => togglePhoto(image.image_id)}
                      className={`relative size-full cursor-pointer overflow-hidden rounded-lg border-2 transition-opacity ${
                        isCover
                          ? 'border-success'
                          : isSelected
                            ? 'border-accent'
                            : 'border-transparent opacity-40 hover:opacity-70'
                      }`}
                    >
                      <img
                        src={imageFileUrl(image.image_id, 'thumbnail')}
                        alt=""
                        className="size-full object-cover"
                      />
                      {isSelected ? (
                        <span className="absolute top-0.5 left-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded bg-zinc-900/75 px-0.5 text-[9px] font-bold text-white">
                          {order + 1}
                        </span>
                      ) : null}
                      {isCover ? (
                        <span className="absolute bottom-0.5 left-0.5 rounded bg-success px-1 text-[9px] leading-tight font-bold text-white">
                          Portada
                        </span>
                      ) : null}
                      {image.assignment_id !== null ? (
                        <span
                          className="absolute top-0.5 right-0.5 size-2 rounded-full border border-surface bg-violet-600"
                          title="Foto exclusiva de este vendedor"
                        />
                      ) : null}
                    </button>
                    {isSelected && !isCover ? (
                      <button
                        type="button"
                        aria-label={`Marcar como portada ${image.image_filename} para ${assignment.seller_name}`}
                        onClick={() => makeCover(image.image_id)}
                        className="absolute inset-x-0 bottom-0 cursor-pointer rounded-b-lg bg-black/70 py-0.5 text-center text-[9px] font-semibold text-white opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
                      >
                        Portada
                      </button>
                    ) : null}
                  </div>
                )
              })}
              <button
                type="button"
                disabled={isUploadingExclusive}
                aria-label={`Subir foto exclusiva para ${assignment.seller_name}`}
                onClick={() => exclusiveInputRef.current?.click()}
                className="flex size-14 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border-[1.5px] border-dashed border-border bg-surface-secondary text-[9px] font-semibold text-muted transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent disabled:opacity-60"
              >
                <IconPlus className="size-3.5" />
                {isUploadingExclusive ? 'Subiendo…' : 'Exclusiva'}
              </button>
              <input
                ref={exclusiveInputRef}
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                aria-label={`Archivos exclusivos de ${assignment.seller_name}`}
                onChange={(event) => {
                  onUploadExclusive(Array.from(event.target.files ?? []))
                  event.target.value = ''
                }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2 px-3.5 py-3">
            <div className="flex items-start gap-1.5">
              <div className="min-w-0 flex-1">
                <label
                  htmlFor={`as-title-${assignment.id}`}
                  className="mb-0.5 flex justify-between text-[10.5px] font-bold tracking-wide text-muted uppercase"
                >
                  Título
                  <span>{title.value.length}/100</span>
                </label>
                <input
                  id={`as-title-${assignment.id}`}
                  maxLength={100}
                  className="w-full rounded-lg border border-border bg-surface-secondary px-2.5 py-1.5 text-[12.5px] outline-none focus:border-accent focus:bg-surface"
                  value={title.value}
                  onChange={(event) => {
                    title.setValue(event.target.value)
                    saveCopy.run(event.target.value, description.value, tags.value)
                  }}
                />
              </div>
              <div className="mt-4">
                <CopyIconButton
                  value={title.value}
                  label={`Copiar título de ${assignment.seller_name}`}
                  onCopied="Título copiado"
                  notify={notify}
                />
              </div>
            </div>
            <div className="flex items-start gap-1.5">
              <div className="min-w-0 flex-1">
                <label
                  htmlFor={`as-description-${assignment.id}`}
                  className="mb-0.5 block text-[10.5px] font-bold tracking-wide text-muted uppercase"
                >
                  Descripción
                </label>
                <textarea
                  id={`as-description-${assignment.id}`}
                  rows={3}
                  className="w-full resize-y rounded-lg border border-border bg-surface-secondary px-2.5 py-1.5 text-[12.5px] outline-none focus:border-accent focus:bg-surface"
                  value={description.value}
                  onChange={(event) => {
                    description.setValue(event.target.value)
                    saveCopy.run(title.value, event.target.value, tags.value)
                  }}
                />
              </div>
              <div className="mt-4">
                <CopyIconButton
                  value={description.value}
                  label={`Copiar descripción de ${assignment.seller_name}`}
                  onCopied="Descripción copiada"
                  notify={notify}
                />
              </div>
            </div>
            <div className="flex items-start gap-1.5">
              <div className="min-w-0 flex-1">
                <label
                  htmlFor={`as-tags-${assignment.id}`}
                  className="mb-0.5 block text-[10.5px] font-bold tracking-wide text-muted uppercase"
                >
                  Etiquetas (coma)
                </label>
                <input
                  id={`as-tags-${assignment.id}`}
                  className="w-full rounded-lg border border-border bg-surface-secondary px-2.5 py-1.5 text-[12.5px] outline-none focus:border-accent focus:bg-surface"
                  value={tags.value}
                  onChange={(event) => {
                    tags.setValue(event.target.value)
                    saveCopy.run(title.value, description.value, event.target.value)
                  }}
                />
              </div>
              <div className="mt-4">
                <CopyIconButton
                  value={normalizeTags(tags.value).join(', ')}
                  label={`Copiar etiquetas de ${assignment.seller_name}`}
                  onCopied="Etiquetas copiadas"
                  notify={notify}
                />
              </div>
            </div>
            {error ? (
              <p className="text-xs text-danger" role="alert">
                {getErrorMessage(error)}
              </p>
            ) : null}
          </div>
        </>
      )}

      <div className="flex flex-wrap items-center gap-1.5 border-t border-border bg-surface-secondary px-3.5 py-2.5">
        <Button size="sm" variant="secondary" onPress={() => copyKit('all')}>
          <IconCopy className="size-3.5" />
          Copiar todo
        </Button>
        <Button
          size="sm"
          variant="secondary"
          className="bg-[var(--success-soft)] text-[var(--success-soft-foreground)]"
          onPress={() => copyKit('wa')}
        >
          <IconMessageCircle className="size-3.5" />
          WhatsApp
        </Button>
        <Button size="sm" variant="ghost" onPress={downloadZip}>
          <IconDownload className="size-3.5" />
          {isCompact ? 'ZIP' : 'Bajar ZIP'}
        </Button>
        {!isCompact ? (
          <Button size="sm" variant="ghost" isDisabled={patch.isPending} onPress={regenerate}>
            <IconRefresh className="size-3.5" />
            Regenerar texto
          </Button>
        ) : null}
        <Button
          size="sm"
          className="ml-auto"
          variant={assignment.status === 'publicada' ? 'outline' : 'primary'}
          isDisabled={patch.isPending}
          onPress={() => patch.mutate({ status: nextStatus })}
        >
          {stateLabel}
        </Button>
      </div>
    </Card>
  )
}

export function AssignedSection({
  publication,
  poolImages,
  sheet,
  alerts,
  uploads,
  basePriceChanged,
  onRecalculatedPrices,
  onUploadExclusive,
  onPreview,
  onAssign,
  onChanged,
  notify,
}: {
  publication: PublicationRead
  poolImages: PublicationImageRead[]
  sheet: SheetDraft
  alerts: AssignmentAlertsMap
  uploads: UploadItem[]
  basePriceChanged: boolean
  onRecalculatedPrices: () => void
  onUploadExclusive: (assignmentId: number, files: File[]) => void
  onPreview: (assignmentId: number) => void
  onAssign: () => void
  onChanged: () => Promise<void>
  notify: Notify
}) {
  const [filter, setFilter] = useState<AssignmentFilter>('todas')
  const [compact, setCompact] = useState<boolean>(readCompactPreference)
  const [isRotating, setIsRotating] = useState(false)
  const [isRecalculating, setIsRecalculating] = useState(false)

  const toggleCompact = (next: boolean) => {
    setCompact(next)
    writeCompactPreference(next)
  }

  const assignments = publication.assignments
  const counts: Record<AssignmentFilter, number> = {
    todas: assignments.length,
    para_revisar: assignments.filter((item) => item.status === 'para_revisar').length,
    lista: assignments.filter((item) => item.status === 'lista').length,
    publicada: assignments.filter((item) => item.status === 'publicada').length,
    borrador: assignments.filter((item) => item.status === 'borrador').length,
  }
  const filtered =
    filter === 'todas' ? assignments : assignments.filter((item) => item.status === filter)

  const filterChips: Array<{ key: AssignmentFilter; label: string }> = [
    { key: 'todas', label: 'Todas' },
    { key: 'para_revisar', label: 'Para revisar' },
    { key: 'lista', label: 'Listas' },
    { key: 'publicada', label: 'Publicadas' },
    { key: 'borrador', label: 'Borrador' },
  ]

  const rotateCovers = async () => {
    const poolIds = poolImages.map((image) => image.image_id)
    if (poolIds.length === 0) {
      notify('Subí fotos al pool para poder rotar portadas', 'warn')
      return
    }
    setIsRotating(true)
    try {
      const used: Record<number, number> = {}
      for (const assignment of assignments) {
        const exclusiveIds = new Set(
          publication.images
            .filter((image) => image.assignment_id === assignment.id)
            .map((image) => image.image_id),
        )
        const exclusive = assignment.photo_ids.filter((id) => exclusiveIds.has(id))
        const pick = chooseDistinctPhotos(
          poolIds,
          assignment.seller_id,
          used,
          Math.min(3, Math.max(1, assignment.photo_ids.length)),
        )
        const next = [...exclusive, ...pick]
        if (next[0] !== undefined) used[next[0]] = (used[next[0]] ?? 0) + 1
        await updateAssignment(assignment.id, { photo_ids: next })
      }
      await onChanged()
      notify('Portadas y orden rotados para reducir repeticiones')
    } catch (error) {
      notify(getErrorMessage(error, 'No se pudieron rotar las portadas'), 'bad')
    } finally {
      setIsRotating(false)
    }
  }

  const recalculatePrices = async () => {
    setIsRecalculating(true)
    try {
      for (const assignment of assignments) {
        const price = calcSellerPrice(sheet.basePrice, assignment.seller_price_factor_pct)
        await updateAssignment(assignment.id, { price: price > 0 ? price : null })
      }
      await onChanged()
      onRecalculatedPrices()
      notify('Precios recalculados según el factor de cada vendedor')
    } catch (error) {
      notify(getErrorMessage(error, 'No se pudieron recalcular los precios'), 'bad')
    } finally {
      setIsRecalculating(false)
    }
  }

  return (
    <section className="flex flex-col gap-3" aria-labelledby="assigned-title">
      <div className="flex flex-wrap items-center gap-2.5">
        <h3 id="assigned-title" className="flex items-center gap-2 text-[15px] font-bold">
          <IconLayers className="size-4 text-muted" />
          Publicaciones asignadas por vendedor
          <Chip size="sm" variant="soft" color="default">
            {assignments.length}
          </Chip>
        </h3>
        <fieldset className="flex flex-wrap gap-1.5 border-0 p-0" aria-label="Filtrar asignaciones">
          {filterChips.map((chip) => {
            const active = filter === chip.key
            return (
              <button
                key={chip.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(chip.key)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-foreground bg-foreground text-background'
                    : 'border-border bg-surface text-muted hover:border-foreground/30 hover:text-foreground'
                }`}
              >
                {chip.label}
                <span className="tabular-nums opacity-70">{counts[chip.key]}</span>
              </button>
            )
          })}
        </fieldset>

        {assignments.length > 0 ? (
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            {basePriceChanged ? (
              <Button
                size="sm"
                variant="secondary"
                isDisabled={isRecalculating}
                onPress={() => void recalculatePrices()}
              >
                <IconRefresh className="size-3.5" />
                {isRecalculating ? 'Recalculando…' : 'Recalcular precios según factor'}
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="outline"
              isDisabled={isRotating}
              onPress={() => void rotateCovers()}
            >
              <IconRefresh className="size-3.5" />
              {isRotating ? 'Rotando…' : 'Rotar portadas distintas'}
            </Button>
            <fieldset
              className="inline-flex rounded-lg border border-border bg-surface p-0.5"
              aria-label="Densidad de tarjetas"
            >
              <button
                type="button"
                aria-pressed={!compact}
                onClick={() => toggleCompact(false)}
                className={`cursor-pointer rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                  !compact ? 'bg-surface-secondary text-foreground' : 'text-muted'
                }`}
              >
                Expandida
              </button>
              <button
                type="button"
                aria-pressed={compact}
                onClick={() => toggleCompact(true)}
                className={`cursor-pointer rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                  compact ? 'bg-surface-secondary text-foreground' : 'text-muted'
                }`}
              >
                Compacta
              </button>
            </fieldset>
          </div>
        ) : null}
      </div>

      {assignments.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-surface px-6 py-10 text-center">
          <span className="flex size-10 items-center justify-center rounded-xl bg-surface-secondary text-muted">
            <IconUserPlus className="size-5" />
          </span>
          <h4 className="text-sm font-bold">Todavía no asignaste vendedores</h4>
          <p className="max-w-md text-xs text-muted">
            Cuando quieras repartir {sheet.name.trim() || 'este producto'}, elegí uno o varios
            vendedores y se crearán sus versiones independientes.
          </p>
          <Button size="sm" variant="primary" onPress={onAssign}>
            <IconUserPlus className="size-4" />
            Asignar vendedores ahora
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border bg-surface px-6 py-8 text-center text-sm text-muted">
          No hay asignaciones con este estado.
        </p>
      ) : (
        <div className="grid gap-3.5 lg:grid-cols-2">
          {filtered.map((assignment) => (
            <AssignedSellerCard
              key={assignment.id}
              assignment={assignment}
              publication={publication}
              poolImages={poolImages}
              otherTitles={assignments
                .filter((item) => item.id !== assignment.id)
                .map((item) => item.title)}
              sheet={sheet}
              alerts={alerts}
              globalCompact={compact}
              isUploadingExclusive={uploads.some(
                (item) => item.assignmentId === assignment.id && item.status !== 'error',
              )}
              onUploadExclusive={(files) => onUploadExclusive(assignment.id, files)}
              onPreview={() => onPreview(assignment.id)}
              onChanged={onChanged}
              notify={notify}
            />
          ))}
        </div>
      )}
    </section>
  )
}
