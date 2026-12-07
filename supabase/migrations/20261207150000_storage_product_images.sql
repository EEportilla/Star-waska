-- ==============================================================================
-- STARWASKA - MIGRACIÓN INCREMENTAL: SUPABASE STORAGE (BUCKET product-images)
-- Archivo: supabase/migrations/20261207150000_storage_product_images.sql
-- Idempotente y segura para promover de Local -> Producción
-- ==============================================================================

-- 1. Crear o actualizar bucket público para fotos de productos (máx. 2 MB, solo imágenes)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'product-images',
    'product-images',
    true,
    2097152,
    ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Políticas RLS estrictas sobre storage.objects para product-images
DROP POLICY IF EXISTS "product_images_public_read" ON storage.objects;
DROP POLICY IF EXISTS "product_images_admin_insert" ON storage.objects;
DROP POLICY IF EXISTS "product_images_admin_update" ON storage.objects;
DROP POLICY IF EXISTS "product_images_admin_delete" ON storage.objects;

CREATE POLICY "product_images_public_read"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'product-images');

CREATE POLICY "product_images_admin_insert"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'product-images'
    AND public.is_staff_role(ARRAY['admin'])
);

CREATE POLICY "product_images_admin_update"
ON storage.objects FOR UPDATE
TO authenticated
USING (
    bucket_id = 'product-images'
    AND public.is_staff_role(ARRAY['admin'])
)
WITH CHECK (
    bucket_id = 'product-images'
    AND public.is_staff_role(ARRAY['admin'])
);

CREATE POLICY "product_images_admin_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (
    bucket_id = 'product-images'
    AND public.is_staff_role(ARRAY['admin'])
);

-- 3. Reemplazar únicamente las 2 URLs rotas (404) de Unsplash por el placeholder local
UPDATE public.products
SET image_url = '/images/product-placeholder.svg',
    updated_at = now()
WHERE image_url IN (
    'https://images.unsplash.com/photo-1608270192770-02a5c531d05a?w=400',
    'https://images.unsplash.com/photo-1548839140-29a749e1bc4e?w=400'
);

NOTIFY pgrst, 'reload schema';
