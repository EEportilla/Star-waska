-- ==============================================================================
-- STARWASKA - FASE B: GPS EN VIVO DEL MOTORIZADO Y RASTREO PÚBLICO (/rastreo)
-- Migración incremental e idempotente (PostgreSQL / Supabase)
-- ==============================================================================

-- 1. Columnas de ubicación en vivo del repartidor en public.deliveries
ALTER TABLE public.deliveries
    ADD COLUMN IF NOT EXISTS driver_lat NUMERIC(10,7),
    ADD COLUMN IF NOT EXISTS driver_lng NUMERIC(10,7),
    ADD COLUMN IF NOT EXISTS driver_location_updated_at TIMESTAMPTZ;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'deliveries_driver_lat_check'
    ) THEN
        ALTER TABLE public.deliveries
            ADD CONSTRAINT deliveries_driver_lat_check
            CHECK (driver_lat IS NULL OR (driver_lat BETWEEN -90 AND 90));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'deliveries_driver_lng_check'
    ) THEN
        ALTER TABLE public.deliveries
            ADD CONSTRAINT deliveries_driver_lng_check
            CHECK (driver_lng IS NULL OR (driver_lng BETWEEN -180 AND 180));
    END IF;
END $$;

-- 2. RPC SEGURA: update_driver_location (solo driver asignado o admin, solo en status 'in_transit')
CREATE OR REPLACE FUNCTION public.update_driver_location(
    p_order_id UUID,
    p_lat NUMERIC,
    p_lng NUMERIC
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID;
    v_role TEXT;
    v_active BOOLEAN;
    v_delivery RECORD;
    v_updated_at TIMESTAMPTZ;
BEGIN
    v_uid := auth.uid();
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Debes iniciar sesión para compartir ubicación GPS.';
    END IF;

    SELECT role, is_active
    INTO v_role, v_active
    FROM public.profiles
    WHERE id = v_uid;

    IF NOT FOUND OR v_active IS DISTINCT FROM true OR v_role NOT IN ('admin', 'driver') THEN
        RAISE EXCEPTION 'No tienes permisos para actualizar la ubicación de entregas.';
    END IF;

    IF p_order_id IS NULL THEN
        RAISE EXCEPTION 'Identificador de pedido inválido.';
    END IF;

    IF p_lat IS NULL OR p_lng IS NULL OR p_lat < -90 OR p_lat > 90 OR p_lng < -180 OR p_lng > 180 THEN
        RAISE EXCEPTION 'Coordenadas GPS fuera de rango válido.';
    END IF;

    SELECT d.id, d.driver_id, d.status, o.status AS order_status
    INTO v_delivery
    FROM public.deliveries d
    JOIN public.orders o ON o.id = d.order_id
    WHERE d.order_id = p_order_id
    FOR UPDATE OF d;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Entrega no encontrada para el pedido indicado.';
    END IF;

    IF v_role = 'driver' AND v_delivery.driver_id IS DISTINCT FROM v_uid THEN
        RAISE EXCEPTION 'Solo el repartidor asignado puede compartir el GPS de este pedido.';
    END IF;

    IF v_delivery.status <> 'in_transit' OR v_delivery.order_status <> 'in_transit' THEN
        RAISE EXCEPTION 'El GPS en vivo solo puede actualizarse cuando el pedido está En Ruta.';
    END IF;

    v_updated_at := now();

    UPDATE public.deliveries
    SET driver_lat = ROUND(p_lat, 7),
        driver_lng = ROUND(p_lng, 7),
        driver_location_updated_at = v_updated_at
    WHERE id = v_delivery.id;

    RETURN jsonb_build_object(
        'success', true,
        'driver_lat', ROUND(p_lat, 7),
        'driver_lng', ROUND(p_lng, 7),
        'driver_location_updated_at', v_updated_at
    );
END;
$$;

REVOKE ALL ON FUNCTION public.update_driver_location(UUID, NUMERIC, NUMERIC) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_driver_location(UUID, NUMERIC, NUMERIC) TO authenticated;

-- 3. RPC PÚBLICA ANTI-IDOR: get_public_order_tracking (código exacto + últimos 4 dígitos del teléfono)
CREATE OR REPLACE FUNCTION public.get_public_order_tracking(
    p_order_number TEXT,
    p_phone_last4 TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_clean_code TEXT;
    v_clean_last4 TEXT;
    v_rec RECORD;
    v_store RECORD;
    v_items JSONB;
    v_driver_first_name TEXT;
    v_recipient_first_name TEXT;
BEGIN
    v_clean_code := UPPER(TRIM(COALESCE(p_order_number, '')));
    v_clean_last4 := regexp_replace(COALESCE(p_phone_last4, ''), '\D', '', 'g');

    IF char_length(v_clean_code) < 4 OR char_length(v_clean_last4) <> 4 THEN
        RETURN jsonb_build_object(
            'found', false,
            'error', 'Ingresa un código de pedido válido y los últimos 4 dígitos del teléfono registrado.'
        );
    END IF;

    SELECT
        o.id AS order_id,
        o.order_number,
        o.status,
        o.subtotal,
        o.delivery_fee,
        o.total,
        o.created_at,
        d.recipient_name,
        d.delivery_address,
        d.latitude AS destination_lat,
        d.longitude AS destination_lng,
        d.driver_lat,
        d.driver_lng,
        d.driver_location_updated_at,
        d.assigned_at,
        d.picked_up_at,
        d.delivered_at,
        drv.full_name AS driver_full_name,
        pay.payment_method,
        pay.status AS payment_status
    INTO v_rec
    FROM public.orders o
    JOIN public.deliveries d ON d.order_id = o.id
    LEFT JOIN public.profiles drv ON drv.id = d.driver_id
    LEFT JOIN public.payments pay ON pay.order_id = o.id
    WHERE UPPER(TRIM(o.order_number)) = v_clean_code
      AND RIGHT(regexp_replace(COALESCE(d.recipient_phone, ''), '\D', '', 'g'), 4) = v_clean_last4
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'found', false,
            'error', 'No se encontró un pedido con ese código y los últimos 4 dígitos del teléfono.'
        );
    END IF;

    SELECT business_name, address, city, whatsapp, phone, store_lat, store_lng
    INTO v_store
    FROM public.store_settings
    WHERE id = 1;

    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'product_name', COALESCE(pr.name, 'Producto'),
                'quantity', oi.quantity,
                'subtotal', oi.subtotal
            )
            ORDER BY oi.id
        ),
        '[]'::jsonb
    )
    INTO v_items
    FROM public.order_items oi
    LEFT JOIN public.products pr ON pr.id = oi.product_id
    WHERE oi.order_id = v_rec.order_id;

    v_recipient_first_name := split_part(TRIM(COALESCE(v_rec.recipient_name, 'Cliente')), ' ', 1);
    v_driver_first_name := CASE
        WHEN NULLIF(TRIM(COALESCE(v_rec.driver_full_name, '')), '') IS NOT NULL
        THEN split_part(TRIM(v_rec.driver_full_name), ' ', 1)
        ELSE NULL
    END;

    RETURN jsonb_build_object(
        'found', true,
        'order_number', v_rec.order_number,
        'status', v_rec.status,
        'subtotal', v_rec.subtotal,
        'delivery_fee', v_rec.delivery_fee,
        'total', v_rec.total,
        'created_at', v_rec.created_at,
        'assigned_at', v_rec.assigned_at,
        'picked_up_at', v_rec.picked_up_at,
        'delivered_at', v_rec.delivered_at,
        'recipient_first_name', v_recipient_first_name,
        'delivery_address', v_rec.delivery_address,
        'destination_lat', v_rec.destination_lat,
        'destination_lng', v_rec.destination_lng,
        'driver_first_name', v_driver_first_name,
        -- Coordenadas del repartidor solo visibles mientras el pedido está en ruta
        'driver_lat', CASE WHEN v_rec.status = 'in_transit' THEN v_rec.driver_lat ELSE NULL END,
        'driver_lng', CASE WHEN v_rec.status = 'in_transit' THEN v_rec.driver_lng ELSE NULL END,
        'driver_location_updated_at', CASE WHEN v_rec.status = 'in_transit' THEN v_rec.driver_location_updated_at ELSE NULL END,
        'payment_method', COALESCE(v_rec.payment_method, 'cash'),
        'payment_status', COALESCE(v_rec.payment_status, 'pending'),
        'items', v_items,
        'store', jsonb_build_object(
            'business_name', COALESCE(v_store.business_name, 'StarWaska'),
            'address', COALESCE(v_store.address, 'Av. San Carlos 1980'),
            'city', COALESCE(v_store.city, 'Huancayo, Perú'),
            'whatsapp', COALESCE(v_store.whatsapp, ''),
            'phone', COALESCE(v_store.phone, ''),
            'store_lat', COALESCE(v_store.store_lat, -12.0683),
            'store_lng', COALESCE(v_store.store_lng, -75.2104)
        )
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_order_tracking(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_order_tracking(TEXT, TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
