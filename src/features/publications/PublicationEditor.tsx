import { Alert, Button, Chip } from '@heroui/react'
import { useMutation } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  IconCheck,
  IconChevronLeft,
  IconClock,
  IconTrash,
  IconUserPlus,
} from '../../components/icons'
import { getErrorMessage } from '../../lib/api/errors'
import type { PublicationRead, SellerRead } from '../../lib/api/types'
import { useDebouncedCallback } from '../../lib/useDebouncedCallback'
import { AssignDrawer } from './AssignDrawer'
import { AssignedSection } from './AssignedSection'
import { updatePublication } from './api'
import { BaseSheetCard } from './BaseSheetCard'
import { draftFromPublication, type SheetDraft } from './copyGeneration'
import { NoticeStack, useNotices } from './editorUi'
import { MarketplacePreview, type PreviewTarget, SellersSummaryCard } from './MarketplacePreview'
import { PhotoPoolCard } from './PhotoPoolCard'
import { computeAssignmentAlerts, isEmptyDraft } from './similarity'
import { usePhotoUploads } from './usePhotoUploads'

export function PublicationEditor({
  publication,
  sellers,
  onChanged,
  onDelete,
  isDeleting,
  deleteError,
}: {
  publication: PublicationRead
  sellers: SellerRead[]
  onChanged: () => Promise<void>
  onDelete: () => void
  isDeleting: boolean
  deleteError?: unknown
}) {
  const { notices, notify, dismiss } = useNotices()
  const [draft, setDraft] = useState<SheetDraft>(() => draftFromPublication(publication))
  const [referenceBasePrice, setReferenceBasePrice] = useState<string>(
    () => draftFromPublication(publication).basePrice,
  )
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget>('base')
  const [assignOpen, setAssignOpen] = useState(false)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const lastPubIdRef = useRef(publication.id)
  const previewRef = useRef<HTMLDivElement>(null)

  // Resincroniza el borrador solo al cambiar de publicación.
  useEffect(() => {
    if (lastPubIdRef.current !== publication.id) {
      lastPubIdRef.current = publication.id
      const nextDraft = draftFromPublication(publication)
      setDraft(nextDraft)
      setReferenceBasePrice(nextDraft.basePrice)
      setPreviewTarget('base')
      setSaveState('idle')
    }
  }, [publication])

  // Si la asignación que se estaba previsualizando fue eliminada, vuelve a ficha base.
  useEffect(() => {
    if (
      previewTarget !== 'base' &&
      !publication.assignments.some((item) => item.id === previewTarget)
    ) {
      setPreviewTarget('base')
    }
  }, [previewTarget, publication.assignments])

  const saveMutation = useMutation({
    mutationFn: (next: SheetDraft) =>
      updatePublication(publication.id, {
        name: next.name.trim(),
        color: next.color.trim() || null,
        base_price: next.basePrice ? Number(next.basePrice) : null,
        condition: next.condition.trim() || null,
        use_sizes: next.useSizes,
        sizes: next.sizes,
        description: next.description.trim() || null,
        tags: next.tags,
      }),
    onMutate: () => setSaveState('saving'),
    onSuccess: async () => {
      setSaveState('saved')
      await onChanged()
    },
    onError: () => setSaveState('error'),
  })

  const debouncedSave = useDebouncedCallback((next: SheetDraft) => {
    void saveMutation.mutateAsync(next).catch(() => undefined)
  }, 550)

  const handleDraftChange = useCallback(
    (patch: Partial<SheetDraft>) => {
      setDraft((current) => {
        const next = { ...current, ...patch }
        debouncedSave.run(next)
        return next
      })
    },
    [debouncedSave],
  )

  const uploads = usePhotoUploads({
    publicationId: publication.id,
    onUploaded: onChanged,
    notify,
  })

  // Pegado directo Ctrl+V / Cmd+V de imágenes al pool desde cualquier lugar del editor.
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items
      if (!items) return
      const files: File[] = []
      for (const item of items) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) files.push(file)
        }
      }
      if (files.length > 0) {
        event.preventDefault()
        uploads.upload(files, null)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [uploads.upload])

  const poolImages = useMemo(
    () => publication.images.filter((image) => image.assignment_id === null),
    [publication.images],
  )

  const alerts = useMemo(() => computeAssignmentAlerts(publication), [publication])

  const assignedSellerIds = useMemo(
    () => new Set(publication.assignments.map((item) => item.seller_id)),
    [publication.assignments],
  )
  const availableCount = sellers.filter((seller) => !assignedSellerIds.has(seller.id)).length
  const empty = isEmptyDraft(publication) && draft.name.trim() === ''

  const handleOpenAssign = () => {
    debouncedSave.flush()
    setAssignOpen(true)
  }

  return (
    <div className="publication-studio flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2.5">
        <Link
          to="/"
          className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-surface hover:text-foreground"
        >
          <IconChevronLeft className="size-4" />
          Publicaciones
        </Link>

        <h2 className="min-w-0 truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          {draft.name.trim() || 'Nueva publicación'}
          {draft.color.trim() ? (
            <span className="font-normal text-muted"> · {draft.color.trim()}</span>
          ) : null}
        </h2>

        <Chip
          size="sm"
          variant="soft"
          color={saveState === 'error' ? 'danger' : saveState === 'saved' ? 'success' : 'default'}
        >
          {saveState === 'saved' ? (
            <IconCheck className="size-3" />
          ) : (
            <IconClock className="size-3" />
          )}
          <Chip.Label>
            {saveState === 'saving'
              ? 'Guardando…'
              : saveState === 'saved'
                ? 'Guardado'
                : saveState === 'error'
                  ? 'Error al guardar'
                  : 'Autoguardado'}
          </Chip.Label>
        </Chip>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            className="text-danger hover:bg-danger-soft"
            isDisabled={isDeleting}
            onPress={onDelete}
          >
            <IconTrash className="size-4" />
            {isDeleting ? 'Eliminando…' : empty ? 'Descartar borrador' : 'Eliminar'}
          </Button>
          <Button size="sm" variant="primary" onPress={handleOpenAssign}>
            <IconUserPlus className="size-4" />
            Asignar a vendedores
          </Button>
        </div>
      </div>

      {saveMutation.error ? (
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>No se pudieron guardar los cambios</Alert.Title>
            <Alert.Description>{getErrorMessage(saveMutation.error)}</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}

      {deleteError ? (
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>No se pudo eliminar la publicación</Alert.Title>
            <Alert.Description>{getErrorMessage(deleteError)}</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}

      <div className="studio-columns grid items-start gap-5 lg:grid-cols-[minmax(0,1.28fr)_minmax(320px,0.72fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <BaseSheetCard draft={draft} onChange={handleDraftChange} />
          <PhotoPoolCard
            publication={publication}
            poolImages={poolImages}
            uploads={uploads.items}
            onFiles={(files) => uploads.upload(files, null)}
            onDismissUpload={uploads.dismiss}
            onChanged={onChanged}
            notify={notify}
          />
        </div>

        <div ref={previewRef} className="flex flex-col gap-4 lg:sticky lg:top-6">
          <MarketplacePreview
            sheet={draft}
            images={publication.images}
            assignments={publication.assignments}
            target={previewTarget}
            onTargetChange={setPreviewTarget}
          />
          <SellersSummaryCard
            assignments={publication.assignments}
            availableCount={availableCount}
            onAssign={handleOpenAssign}
          />
        </div>
      </div>

      <AssignedSection
        publication={publication}
        poolImages={poolImages}
        sheet={draft}
        alerts={alerts}
        uploads={uploads.items}
        basePriceChanged={
          publication.assignments.length > 0 && draft.basePrice !== referenceBasePrice
        }
        onRecalculatedPrices={() => setReferenceBasePrice(draft.basePrice)}
        onUploadExclusive={(assignmentId, files) => uploads.upload(files, assignmentId)}
        onPreview={(assignmentId) => {
          setPreviewTarget(assignmentId)
          previewRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' })
        }}
        onAssign={handleOpenAssign}
        onChanged={onChanged}
        notify={notify}
      />

      <AssignDrawer
        publication={publication}
        sheet={draft}
        isOpen={assignOpen}
        onOpenChange={setAssignOpen}
        onAssigned={(count) => {
          if (count > 0) {
            notify(`${count} vendedor${count === 1 ? '' : 'es'} asignado${count === 1 ? '' : 's'}`)
          }
        }}
      />

      <NoticeStack notices={notices} onDismiss={dismiss} />
    </div>
  )
}
