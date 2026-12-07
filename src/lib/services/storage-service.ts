import { createClient } from '@/lib/supabase/client';

export const PRODUCT_IMAGES_BUCKET = 'product-images';
export const PRODUCT_PLACEHOLDER_IMAGE = '/images/product-placeholder.svg';

const ALLOWED_INPUT_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_INPUT_BYTES = 5 * 1024 * 1024; // 5 MB antes de comprimir
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB límite del bucket
const MAX_IMAGE_DIMENSION = 800;
const WEBP_QUALITY = 0.82;
const STORAGE_PUBLIC_PREFIX = '/storage/v1/object/public/';
const BUCKET_PUBLIC_PREFIX = `${STORAGE_PUBLIC_PREFIX}${PRODUCT_IMAGES_BUCKET}/`;
const SUPABASE_SUBDOMAIN_RE = /^[a-z0-9-]+\.supabase\.co$/i;
const SAFE_STORAGE_OBJECT_PATH_RE = /^products\/[a-zA-Z0-9-]+\.(webp|jpg|jpeg|png)$/;

export interface UploadProductImageResult {
  success: boolean;
  publicUrl?: string;
  filePath?: string;
  formatLabel?: 'WebP' | 'JPG';
  originalSizeKb?: number;
  compressedSizeKb?: number;
  error?: string;
}

function getConfiguredSupabaseOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw || raw.includes('mock')) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

function isAllowedSupabaseStorageOrigin(parsed: URL): boolean {
  const configuredOrigin = getConfiguredSupabaseOrigin();
  if (configuredOrigin && parsed.origin === configuredOrigin) {
    return true;
  }

  if (
    parsed.protocol === 'http:' &&
    (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost') &&
    (parsed.port === '54331' || parsed.port === '54321')
  ) {
    return true;
  }

  if (parsed.protocol === 'https:' && SUPABASE_SUBDOMAIN_RE.test(parsed.hostname)) {
    return true;
  }

  return false;
}

/**
 * Valida estrictamente que una URL de imagen sea segura y esté alineada con next.config.mjs
 * (previene SSRF, javascript:/data: y excepciones síncronas de next/image).
 */
export function isSafeProductImageUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return true;

  if (trimmed.startsWith('/images/')) {
    return !trimmed.includes('..') && !trimmed.includes('\\') && !trimmed.includes('//');
  }

  try {
    const parsed = new URL(trimmed);

    if (
      isAllowedSupabaseStorageOrigin(parsed) &&
      parsed.pathname.startsWith(STORAGE_PUBLIC_PREFIX)
    ) {
      return true;
    }

    if (parsed.protocol === 'https:' && parsed.hostname === 'images.unsplash.com') {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

/**
 * Extrae el path interno del bucket product-images únicamente si pertenece al origen Storage propio
 * y cumple el patrón estricto products/<id>.<ext>.
 */
export function extractStoragePathFromUrl(url?: string | null): string | null {
  if (!url) return null;

  try {
    const parsed = new URL(url.trim());
    const configuredOrigin = getConfiguredSupabaseOrigin();

    if (configuredOrigin) {
      if (parsed.origin !== configuredOrigin) {
        return null;
      }
    } else if (!isAllowedSupabaseStorageOrigin(parsed)) {
      return null;
    }

    if (!parsed.pathname.startsWith(BUCKET_PUBLIC_PREFIX)) {
      return null;
    }

    const rawPath = parsed.pathname.slice(BUCKET_PUBLIC_PREFIX.length);
    const decodedPath = decodeURIComponent(rawPath);

    if (!SAFE_STORAGE_OBJECT_PATH_RE.test(decodedPath)) {
      return null;
    }

    return decodedPath;
  } catch {
    return null;
  }
}

/**
 * Comprime y redimensiona una imagen en cliente a WebP (máx. 800x800px) para minimizar Egress.
 */
async function compressImageToWebP(
  file: File
): Promise<{ blob: Blob; contentType: string; extension: string; formatLabel: 'WebP' | 'JPG' }> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
      element.src = objectUrl;
    });

    if (!img.width || !img.height) {
      throw new Error('La imagen seleccionada tiene dimensiones inválidas.');
    }

    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(img.width, img.height));
    const targetWidth = Math.max(1, Math.round(img.width * scale));
    const targetHeight = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('No se pudo inicializar el procesador gráfico del navegador.');
    }

    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const webpBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', WEBP_QUALITY)
    );

    if (webpBlob && webpBlob.type === 'image/webp') {
      return {
        blob: webpBlob,
        contentType: 'image/webp',
        extension: 'webp',
        formatLabel: 'WebP',
      };
    }

    const jpegBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', WEBP_QUALITY)
    );

    if (jpegBlob) {
      return {
        blob: jpegBlob,
        contentType: 'image/jpeg',
        extension: 'jpg',
        formatLabel: 'JPG',
      };
    }

    throw new Error('No se pudo comprimir la imagen seleccionada.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function generateSafeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Sube una foto de producto optimizada (WebP/JPG) al bucket público `product-images` de Supabase Storage.
 * Requiere sesión con rol `admin` (validado por políticas RLS en `storage.objects`).
 */
export async function uploadProductImage(file: File): Promise<UploadProductImageResult> {
  if (!ALLOWED_INPUT_MIMES.has(file.type)) {
    return {
      success: false,
      error: 'Formato no permitido. Usa únicamente imágenes JPG, PNG o WebP.',
    };
  }

  if (file.size > MAX_INPUT_BYTES) {
    return {
      success: false,
      error: 'La imagen supera el límite de 5 MB. Selecciona un archivo más liviano.',
    };
  }

  try {
    const { blob, contentType, extension, formatLabel } = await compressImageToWebP(file);

    if (blob.size > MAX_UPLOAD_BYTES) {
      return {
        success: false,
        error: 'Incluso tras comprimir, la imagen supera el límite de 2 MB del almacenamiento.',
      };
    }

    const filePath = `products/${generateSafeId()}.${extension}`;
    const supabase = createClient();

    const { error: uploadError } = await supabase.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .upload(filePath, blob, {
        contentType,
        cacheControl: '31536000',
        upsert: false,
      });

    if (uploadError) {
      return {
        success: false,
        error: uploadError.message || 'No se pudo subir la imagen a Supabase Storage.',
      };
    }

    const { data } = supabase.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(filePath);

    return {
      success: true,
      publicUrl: data.publicUrl,
      filePath,
      formatLabel,
      originalSizeKb: Math.max(1, Math.round(file.size / 1024)),
      compressedSizeKb: Math.max(1, Math.round(blob.size / 1024)),
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Error inesperado al procesar la imagen.',
    };
  }
}

/**
 * Elimina del bucket `product-images` una imagen previa si pertenece al Storage propio de StarWaska.
 */
export async function deleteProductImageByUrl(url?: string | null): Promise<void> {
  const path = extractStoragePathFromUrl(url);
  if (!path) return;

  try {
    const supabase = createClient();
    const { error } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([path]);
    if (error) {
      console.warn('No se pudo eliminar la imagen previa en Storage:', error.message);
    }
  } catch (err) {
    console.warn('Error al limpiar imagen previa en Storage:', err);
  }
}
