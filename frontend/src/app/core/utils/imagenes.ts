/** Opciones de compresión: suficiente para leer un comprobante o un certificado con claridad. */
const LADO_MAXIMO = 1600; // píxeles del lado más largo
const CALIDAD = 0.78; // JPEG
const NO_COMPRIMIR_DEBAJO_DE = 350 * 1024; // las fotos chicas se dejan como están

/** true si vale la pena intentar comprimir el archivo. */
export const esFotoComprimible = (f: File) =>
  /^image\/(jpeg|png|webp)$/.test(f.type) && f.size > NO_COMPRIMIR_DEBAJO_DE;

/**
 * Reduce una foto (por ejemplo, 5 MB del celular → ~300 KB) antes de subirla.
 * Respeta la orientación de la cámara. Si algo falla, o si el resultado no es más chico,
 * devuelve el archivo original: nunca impide la subida.
 */
export async function comprimirImagen(original: File): Promise<File> {
  if (!esFotoComprimible(original)) return original;
  try {
    const bitmap = await createImageBitmap(original, { imageOrientation: 'from-image' });
    const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height));
    const ancho = Math.round(bitmap.width * escala);
    const alto = Math.round(bitmap.height * escala);

    const canvas = document.createElement('canvas');
    canvas.width = ancho;
    canvas.height = alto;
    const ctx = canvas.getContext('2d');
    if (!ctx) return original;
    // fondo blanco: las PNG con transparencia no quedan negras al pasar a JPEG
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, ancho, alto);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, ancho, alto);
    bitmap.close?.();

    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', CALIDAD));
    if (!blob || blob.size >= original.size) return original;
    const nombre = original.name.replace(/\.[^.]+$/, '') + '.jpg';
    return new File([blob], nombre, { type: 'image/jpeg', lastModified: original.lastModified });
  } catch {
    return original; // por ejemplo, formatos que el navegador no puede abrir (HEIC en Android)
  }
}

/** Devuelve un FormData nuevo con las fotos comprimidas (el resto de los campos, igual). */
export async function comprimirFormulario(fd: FormData): Promise<FormData> {
  const entradas = [...fd.entries()];
  if (!entradas.some(([, v]) => v instanceof File && esFotoComprimible(v))) return fd;
  const nuevo = new FormData();
  for (const [clave, valor] of entradas) {
    if (valor instanceof File) {
      const f = await comprimirImagen(valor);
      nuevo.append(clave, f, f.name);
    } else {
      nuevo.append(clave, valor);
    }
  }
  return nuevo;
}
