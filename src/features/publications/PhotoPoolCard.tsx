import { Button, Card, Chip, Popover, ProgressBar } from '@heroui/react'
import { useMutation } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import {
  IconCheck,
  IconClipboardList,
  IconCopy,
  IconDownload,
  IconImage,
  IconShieldCheck,
  IconTrash,
  IconTriangleAlert,
  IconUpload,
} from '../../components/icons'
import { getErrorMessage } from '../../lib/api/errors'
import type { PublicationImageRead, PublicationRead } from '../../lib/api/types'
import { copyImageFromUrl, downloadFromUrl } from '../../lib/clipboard'
import { formatBytes } from '../../lib/format'
import { imageFileUrl } from '../images/api'
import { assignPublicationImages, detachPublicationImage } from './api'
import type { Notify } from './editorUi'
import type { UploadItem } from './usePhotoUploads'

const WARNING_CATEGORY: Record<string, string> = {
  duplicate: 'Duplicado',
  quality: 'Calidad',
}

function PoolPhoto({
  image,
  index,
  usedBy,
  isRemoving,
  onRemove,
  notify,
}: {
  image: PublicationImageRead
  index: number
  usedBy: number
  isRemoving: boolean
  onRemove: () => void
  notify: Notify
}) {
  const hadFbmd = image.removed_fields.some((field) => /fbmd/i.test(field))
  const hadExif = image.removed_fields.some((field) => /exif|ifd0|gps|xmp|iptc/i.test(field))
  const url = imageFileUrl(image.image_id, 'processed')

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-surface">
      <div className="relative aspect-square bg-surface-secondary">
        <img
          src={imageFileUrl(image.image_id, 'thumbnail')}
          alt={`Foto ${index + 1} del pool`}
          className="h-full w-full object-cover"
          loading="lazy"
        />
        <span className="absolute top-1.5 left-1.5 rounded-full bg-surface/90 px-2 py-0.5 text-[10.5px] font-bold">
          #{index + 1}
          {usedBy > 0 ? ` · ${usedBy}v` : ''}
        </span>
        <div className="absolute top-1.5 right-1.5 flex gap-1">
          <Button
            isIconOnly
            size="sm"
            variant="secondary"
            className="size-7 min-w-7 bg-surface/90"
            aria-label={`Copiar imagen ${image.image_filename}`}
            onPress={() => {
              void copyImageFromUrl(url).then((ok) => {
                if (ok) {
                  notify('Foto limpia copiada · ya podés pegarla con Ctrl+V')
                } else {
                  notify('Este navegador no permite copiar imagen; se descarga en su lugar', 'warn')
                  downloadFromUrl(url, image.image_filename)
                }
              })
            }}
          >
            <IconCopy className="size-3.5" />
          </Button>
          <Button
            isIconOnly
            size="sm"
            variant="secondary"
            className="size-7 min-w-7 bg-surface/90"
            aria-label={`Descargar limpia ${image.image_filename}`}
            onPress={() => downloadFromUrl(url, image.image_filename)}
          >
            <IconDownload className="size-3.5" />
          </Button>
          <Button
            isIconOnly
            size="sm"
            variant="secondary"
            className="size-7 min-w-7 bg-surface/90 text-danger"
            aria-label={`Quitar del pool ${image.image_filename}`}
            isDisabled={isRemoving}
            onPress={onRemove}
          >
            <IconTrash className="size-3.5" />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 p-2">
        <Popover>
          <Popover.Trigger
            aria-label={`Ver reporte de ${image.image_filename}`}
            className="cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Chip
              size="sm"
              variant="soft"
              color={image.metadata_verified_clean ? 'success' : 'warning'}
            >
              {image.metadata_verified_clean ? (
                <IconCheck className="size-3" />
              ) : (
                <IconTriangleAlert className="size-3" />
              )}
              <Chip.Label>{image.metadata_verified_clean ? 'Limpia' : 'Revisar'}</Chip.Label>
            </Chip>
          </Popover.Trigger>
          <Popover.Content className="max-w-72" offset={6}>
            <Popover.Dialog>
              <Popover.Heading className="truncate text-xs font-bold">
                {image.image_filename}
              </Popover.Heading>
              <div className="mt-2 flex flex-col gap-1.5 text-[11.5px] leading-snug">
                <p className="text-muted">
                  {image.image_width}×{image.image_height} ·{' '}
                  {formatBytes(image.processed_size_bytes)}
                </p>
                <div className="flex items-start gap-1.5 text-success-soft-foreground">
                  <IconCheck className="mt-0.5 size-3 shrink-0" />
                  <span>
                    Original SHA-256{' '}
                    <code className="font-mono">{image.original_sha256.slice(0, 10)}…</code> intacto
                  </span>
                </div>
                {image.metadata_verified_clean ? (
                  <>
                    <div className="flex items-start gap-1.5 text-success-soft-foreground">
                      <IconCheck className="mt-0.5 size-3 shrink-0" />
                      <span>
                        <b>{hadFbmd ? 'FBMD quitado' : 'FBMD ausente'}</b> · verificado
                      </span>
                    </div>
                    <div className="flex items-start gap-1.5 text-success-soft-foreground">
                      <IconCheck className="mt-0.5 size-3 shrink-0" />
                      <span>
                        <b>{hadExif ? 'EXIF/GPS quitado' : 'EXIF ausente'}</b> · ExifTool{' '}
                        {image.exiftool_version ?? '—'}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex items-start gap-1.5 text-warning-soft-foreground">
                    <IconTriangleAlert className="mt-0.5 size-3 shrink-0" />
                    <span>No se verificó la limpieza</span>
                  </div>
                )}
                {image.removed_fields.length > 0 ? (
                  <p className="text-[11px] text-muted">
                    Campos quitados ({image.removed_fields.length}):{' '}
                    {image.removed_fields.slice(0, 6).join(', ')}
                    {image.removed_fields.length > 6 ? '…' : ''}
                  </p>
                ) : null}
                {image.warnings.map((warning) => (
                  <div
                    key={`${warning.code}-${warning.related_image_id ?? ''}`}
                    className="flex items-start gap-1.5 text-warning-soft-foreground"
                  >
                    <IconTriangleAlert className="mt-0.5 size-3 shrink-0" />
                    <span>
                      {WARNING_CATEGORY[warning.category] ?? warning.category}: {warning.message}
                    </span>
                  </div>
                ))}
              </div>
            </Popover.Dialog>
          </Popover.Content>
        </Popover>

        {image.warnings.length > 0 ? (
          <Chip size="sm" variant="soft" color="warning">
            <IconTriangleAlert className="size-3" />
            <Chip.Label>{image.warnings.length}</Chip.Label>
          </Chip>
        ) : null}

        <span className="ml-auto truncate text-[10.5px] font-medium text-muted">
          {formatBytes(image.processed_size_bytes)}
        </span>
      </div>
    </div>
  )
}

export function PhotoPoolCard({
  publication,
  poolImages,
  uploads,
  onFiles,
  onDismissUpload,
  onChanged,
  notify,
}: {
  publication: PublicationRead
  poolImages: PublicationImageRead[]
  uploads: UploadItem[]
  onFiles: (files: File[]) => void
  onDismissUpload: (id: string) => void
  onChanged: () => Promise<void>
  notify: Notify
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const poolUploads = uploads.filter((item) => item.assignmentId === null)

  const removeMutation = useMutation({
    mutationFn: (imageId: number) => detachPublicationImage(publication.id, imageId),
    onSuccess: async (_result, imageId) => {
      const removed = poolImages.find((image) => image.image_id === imageId)
      await onChanged()
      notify(
        removed ? `Foto ${removed.image_filename} quitada del pool` : 'Foto quitada del pool',
        'warn',
        {
          label: 'Deshacer',
          onAction: async () => {
            try {
              await assignPublicationImages(publication.id, {
                image_ids: [imageId],
                replace_order: false,
              })
              await onChanged()
              notify('Foto restaurada al pool')
            } catch (error) {
              notify(getErrorMessage(error, 'No se pudo restaurar la foto'), 'bad')
            }
          },
        },
      )
    },
  })

  const usage = new Map<number, number>()
  for (const assignment of publication.assignments) {
    for (const photoId of assignment.photo_ids) {
      usage.set(photoId, (usage.get(photoId) ?? 0) + 1)
    }
  }

  return (
    <Card className="gap-4 border border-border bg-surface p-5 shadow-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-lg bg-surface-secondary text-muted">
          <IconShieldCheck className="size-4" />
        </span>
        <h3 className="text-[15px] font-bold tracking-tight">Pool de fotos limpias</h3>
        <Chip size="sm" variant="soft" color="default">
          {poolImages.length} foto{poolImages.length === 1 ? '' : 's'}
        </Chip>
        <Chip size="sm" variant="soft" color="success" className="ml-auto">
          <IconCheck className="size-3" />
          <Chip.Label>Limpieza automática</Chip.Label>
        </Chip>
      </div>

      <fieldset
        aria-label="Zona de carga de fotos"
        className={`flex flex-wrap items-center gap-3 rounded-xl border-[1.5px] border-dashed p-4 transition-colors ${
          isDragging ? 'border-accent bg-accent-soft' : 'border-accent/40 bg-accent-soft/40'
        }`}
        onDragOver={(event) => {
          event.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setIsDragging(false)
          onFiles(Array.from(event.dataTransfer.files))
        }}
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <IconUpload className="size-5" />
        </span>
        <div className="min-w-44 flex-1">
          <p className="text-sm font-semibold">Arrastrá fotos o pegá con Ctrl+V</p>
          <p className="text-xs text-muted">
            Tocá el chip «Limpia» en cada foto para ver el reporte ExifTool y SHA-256.
          </p>
        </div>
        <Button size="sm" variant="secondary" onPress={() => inputRef.current?.click()}>
          <IconImage className="size-4" />
          Archivos
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          aria-label="Archivos de imagen"
          className="sr-only"
          onChange={(event) => {
            onFiles(Array.from(event.target.files ?? []))
            event.target.value = ''
          }}
        />
      </fieldset>

      {removeMutation.error ? (
        <p className="text-xs text-danger" role="alert">
          {getErrorMessage(removeMutation.error)}
        </p>
      ) : null}

      {poolImages.length === 0 && poolUploads.length === 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-dashed border-border px-4 py-5 text-sm text-muted">
          <IconClipboardList className="size-4" />
          Todavía no hay fotos en el pool. Subí, arrastrá o pegá con Ctrl+V.
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2.5">
          {poolImages.map((image, index) => (
            <PoolPhoto
              key={image.id}
              image={image}
              index={index}
              usedBy={usage.get(image.image_id) ?? 0}
              isRemoving={removeMutation.isPending && removeMutation.variables === image.image_id}
              onRemove={() =>
                void removeMutation.mutateAsync(image.image_id).catch(() => undefined)
              }
              notify={notify}
            />
          ))}
          {poolUploads.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-center gap-2 rounded-xl border border-border bg-surface-secondary p-3 text-xs"
            >
              <span className="truncate font-semibold" title={item.filename}>
                {item.filename}
              </span>
              {item.status === 'error' ? (
                <>
                  <p className="text-danger" role="alert">
                    {item.error}
                  </p>
                  <Button size="sm" variant="ghost" onPress={() => onDismissUpload(item.id)}>
                    Descartar
                  </Button>
                </>
              ) : (
                <ProgressBar
                  aria-label={`Procesando ${item.filename}`}
                  size="sm"
                  value={item.status === 'queued' ? 0 : item.progress}
                >
                  <ProgressBar.Track>
                    <ProgressBar.Fill />
                  </ProgressBar.Track>
                </ProgressBar>
              )}
              {item.status !== 'error' ? (
                <span className="text-muted">
                  {item.status === 'queued' ? 'En cola…' : 'Limpiando y verificando…'}
                </span>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}
