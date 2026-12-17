/** Lado mayor máximo: suficiente para ver detalles sin llenar el almacenamiento. */
const MAX_SIDE = 1600
const JPEG_QUALITY = 0.8

export interface CompressedImage {
  blob: Blob
  width: number
  height: number
}

/**
 * Reduce la foto de la cámara (suelen ser 3–6 MB) a JPEG de ~200–400 KB.
 * Si el navegador no puede procesarla, devuelve el archivo original.
 */
export async function compressImage(file: File): Promise<CompressedImage> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    try {
      bitmap = await createImageBitmap(file)
    } catch {
      return { blob: file, width: 0, height: 0 }
    }
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bitmap.close()
    return { blob: file, width: bitmap.width, height: bitmap.height }
  }
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY))
  return blob ? { blob, width, height } : { blob: file, width, height }
}
