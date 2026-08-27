/** Downscale a photo to something Gemini-inline friendly and return raw base64 (no data: prefix). */
export async function fileToResizedBase64(
  file: File,
  maxDim = 1024,
  quality = 0.85,
): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality).split(',')[1]
}

/** PDFs can't be resized — pass bytes through as-is (Gemini inline cap ~20 MB). */
export async function fileToBase64(file: File): Promise<string> {
  if (file.size > 15 * 1024 * 1024) throw new Error('File too large — keep soil cards under 15 MB')
  const buf = await file.arrayBuffer()
  let bin = ''
  const bytes = new Uint8Array(buf)
  const CHUNK = 8192
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return btoa(bin)
}
