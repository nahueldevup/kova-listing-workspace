import { useCallback, useRef, useState } from 'react'
import { getErrorMessage } from '../../lib/api/errors'
import { uploadImage } from '../images/api'
import { assignPublicationImages } from './api'
import type { Notify } from './editorUi'

export type UploadItem = {
  id: string
  filename: string
  progress: number
  status: 'queued' | 'uploading' | 'error'
  error?: string
  assignmentId: number | null
}

const IMAGE_EXTENSION = /\.(jpe?g|png|webp|heic|heif|gif|bmp|tiff?|avif)$/i

export function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || IMAGE_EXTENSION.test(file.name)
}

/**
 * Sube imágenes por el pipeline real del backend (original intacto + copia limpia)
 * y las vincula a la publicación: al pool (`assignmentId = null`) o como exclusivas.
 * Se procesan en serie para que la detección de duplicados vea cada imagen ya confirmada.
 */
export function usePhotoUploads({
  publicationId,
  onUploaded,
  notify,
}: {
  publicationId: number
  onUploaded: () => Promise<void> | void
  notify: Notify
}) {
  const [items, setItems] = useState<UploadItem[]>([])
  const chain = useRef<Promise<void>>(Promise.resolve())
  const nextId = useRef(0)

  const patch = useCallback((id: string, update: Partial<UploadItem>) => {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...update } : item)))
  }, [])

  const upload = useCallback(
    (files: File[], assignmentId: number | null = null) => {
      const images = files.filter(isImageFile)
      if (images.length === 0) {
        notify('Elegí imágenes JPG, PNG o WebP', 'warn')
        return
      }
      const batch = images.map((file) => ({
        file,
        item: {
          id: `upload-${nextId.current++}`,
          filename: file.name || 'captura.png',
          progress: 0,
          status: 'queued' as const,
          assignmentId,
        },
      }))
      setItems((current) => [...current, ...batch.map((entry) => entry.item)])
      for (const { file, item } of batch) {
        chain.current = chain.current.then(async () => {
          patch(item.id, { status: 'uploading' })
          try {
            const asset = await uploadImage(file, {
              onProgress: (percent) => patch(item.id, { progress: percent }),
            })
            await assignPublicationImages(publicationId, {
              image_ids: [asset.id],
              assignment_id: assignmentId,
              replace_order: false,
            })
            setItems((current) => current.filter((entry) => entry.id !== item.id))
            await onUploaded()
          } catch (error) {
            patch(item.id, {
              status: 'error',
              error: getErrorMessage(error, `No se pudo subir "${item.filename}"`),
            })
          }
        })
      }
    },
    [notify, onUploaded, patch, publicationId],
  )

  const dismiss = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id))
  }, [])

  return { items, upload, dismiss }
}
