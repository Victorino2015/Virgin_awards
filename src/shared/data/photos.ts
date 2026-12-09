import { useQuery } from '@tanstack/react-query'
import { getSupabase } from '@/lib/supabase'
import { isStoredPhoto, STORED_PHOTO_PREFIX, storedPhotoPath } from '@/shared/lib/media'
import { keys } from './queries'

export const PHOTO_BUCKET = 'nominee-photos'
/** Tamaño máximo del archivo original que se acepta antes de comprimir */
export const MAX_ORIGINAL_BYTES = 15 * 1024 * 1024
const MAX_SIDE = 1600
const SIGNED_URL_SECONDS = 60 * 60

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(resolve, type, quality)
  })
}

/**
 * Reduce la foto a 1600 px como mucho y la comprime en WebP (o JPEG si el
 * navegador no sabe generar WebP). Respeta la orientación de la cámara.
 */
export async function compressImage(file: File): Promise<Blob> {
  if (file.size > MAX_ORIGINAL_BYTES) throw new Error('La foto pesa demasiado (máximo 15 MB).')
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('No se pudo leer la imagen. Prueba con una foto JPG o PNG.')
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Tu navegador no puede procesar la imagen.')
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const webp = await toBlob(canvas, 'image/webp', 0.82)
  if (webp?.type === 'image/webp') return webp
  const jpeg = await toBlob(canvas, 'image/jpeg', 0.85)
  if (!jpeg) throw new Error('No se pudo comprimir la imagen.')
  return jpeg
}

/** Comprime y sube la foto a la carpeta del miembro. Devuelve el valor para media_url. */
export async function uploadPhoto(file: File, participantId: string): Promise<string> {
  const blob = await compressImage(file)
  const extension = blob.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `${participantId}/${crypto.randomUUID()}.${extension}`
  const { error } = await getSupabase()
    .storage.from(PHOTO_BUCKET)
    .upload(path, blob, { contentType: blob.type, cacheControl: '31536000' })
  if (error) throw error
  return `${STORED_PHOTO_PREFIX}${path}`
}

export async function deletePhoto(url: string | null): Promise<void> {
  if (!isStoredPhoto(url)) return
  const { error } = await getSupabase()
    .storage.from(PHOTO_BUCKET)
    .remove([storedPhotoPath(url)])
  if (error) throw error
}

/**
 * Las fotos del almacén son privadas: se muestran con un enlace firmado que
 * caduca en una hora. Los enlaces externos se devuelven tal cual.
 */
export function usePhotoUrl(url: string | null) {
  const stored = isStoredPhoto(url)
  const signed = useQuery({
    queryKey: [...keys.all, 'photo', url ?? ''],
    enabled: stored,
    staleTime: (SIGNED_URL_SECONDS - 5 * 60) * 1000,
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .storage.from(PHOTO_BUCKET)
        .createSignedUrl(storedPhotoPath(url ?? ''), SIGNED_URL_SECONDS)
      if (error) throw error
      return data.signedUrl
    },
  })
  if (!stored) return { src: url, pending: false, failed: false }
  return { src: signed.data ?? null, pending: signed.isPending, failed: signed.isError }
}
