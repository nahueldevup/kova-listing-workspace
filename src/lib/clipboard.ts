export async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
      return true
    }
  } catch {
    // Cae al método heredado.
  }
  try {
    const area = document.createElement('textarea')
    area.value = value
    area.style.cssText = 'position:fixed;opacity:0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  } catch {
    return false
  }
}

async function toPngBlob(blob: Blob): Promise<Blob> {
  if (blob.type === 'image/png') {
    return blob
  }
  const bitmap = await createImageBitmap(blob)
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Canvas no disponible')
  }
  context.drawImage(bitmap, 0, 0)
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (result) => (result ? resolve(result) : reject(new Error('Sin PNG'))),
      'image/png',
    )
  })
}

/** Copia la imagen (copia limpia procesada) al portapapeles; devuelve false si el navegador no lo permite. */
export async function copyImageFromUrl(url: string): Promise<boolean> {
  try {
    if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
      return false
    }
    const response = await fetch(url)
    if (!response.ok) {
      return false
    }
    const png = await toPngBlob(await response.blob())
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
    return true
  } catch {
    return false
  }
}

export function downloadFromUrl(url: string, filename: string): void {
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}

export async function downloadSequence(
  items: Array<{ url: string; filename: string }>,
  delayMs = 280,
): Promise<void> {
  for (const item of items) {
    downloadFromUrl(item.url, item.filename)
    await new Promise((resolve) => window.setTimeout(resolve, delayMs))
  }
}
