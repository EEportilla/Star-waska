-- ==============================================================================
-- STARWASKA - FASE A: CONFIGURACIÓN DE EMPRESA, UBICACIÓN Y TARIFAS DE DELIVERY
-- Migración incremental e idempotente (PostgreSQL / Supabase)
-- ==============================================================================

-- 1. TABLA SINGLETON: STORE_SETTINGS (Identidad, ubicación GPS y reglas de envío)
CREATE TABLE IF NOT EXISTS public.store_settings (
    id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    business_name TEXT NOT NULL DEFAULT 'StarWaska',
    business_tagline TEXT NOT NULL DEFAULT 'Distribuidora de Bebidas & Delivery Express',
    legal_name TEXT NOT NULL DEFAULT 'StarWaska E.I.R.L.',
    ruc TEXT NOT NULL DEFAULT '20608945123' CHECK (ruc = '' OR ruc ~ '^[0-9]{11}$'),
    phone TEXT NOT NULL DEFAULT '+51 964 123 456',
    whatsapp TEXT NOT NULL DEFAULT '51964123456',
    address TEXT NOT NULL DEFAULT 'Av. San Carlos 1980',
    city TEXT NOT NULL DEFAULT 'Huancayo, Perú',
    opening_hours TEXT NOT NULL DEFAULT 'Lun - Dom: 10:00 AM - 11:30 PM',
    store_lat NUMERIC(10,7) NOT NULL DEFAULT -12.0683000 CHECK (store_lat BETWEEN -90 AND 90),
    store_lng NUMERIC(10,7) NOT NULL DEFAULT -75.2104000 CHECK (store_lng BETWEEN -180 AND 180),
    free_delivery_min_amount NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (free_delivery_min_amount >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL
);

INSERT INTO public.store_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 2. TABLA: DELIVERY_ZONES (Zonas de cobertura y tarifas configurables)
CREATE TABLE IF NOT EXISTS public.delivery_zones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL CHECK (char_length(TRIM(name)) >= 2),
    fee NUMERIC(10,2) NOT NULL DEFAULT 5.00 CHECK (fee >= 0),
    min_order_amount NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (min_order_amount >= 0),
    estimated_minutes INT NOT NULL DEFAULT 35 CHECK (estimated_minutes BETWEEN 5 AND 360),
    center_lat NUMERIC(10,7) NOT NULL DEFAULT -12.0683000 CHECK (center_lat BETWEEN -90 AND 90),
    center_lng NUMERIC(10,7) NOT NULL DEFAULT -75.2104000 CHECK (center_lng BETWEEN -180 AND 180),
    display_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_delivery_zones_name_lower
    ON public.delivery_zones (LOWER(TRIM(name)));

CREATE INDEX IF NOT EXISTS idx_delivery_zones_active_order
    ON public.delivery_zones (is_active, display_order, name);

-- Semilla inicial idempotente de zonas de cobertura
INSERT INTO public.delivery_zones (name, fee, min_order_amount, estimated_minutes, center_lat, center_lng, display_order, is_active)
SELECT v.name, v.fee, v.min_order_amount, v.estimated_minutes, v.center_lat, v.center_lng, v.display_order, true
FROM (
    VALUES
        ('Huancayo Centro', 5.00, 0.00, 30, -12.0683000, -75.2104000, 1),
        ('El Tambo', 6.00, 0.00, 35, -12.0532000, -75.2215000, 2),
        ('Chilca', 6.00, 0.00, 35, -12.0825000, -75.2048000, 3),
        ('Pilcomayo', 8.00, 30.00, 45, -12.0450000, -75.2530000, 4),
        ('San Jerónimo de Tunán', 10.00, 50.00, 55, -11.9560000, -75.2850000, 5)
) AS v(name, fee, min_order_amount, estimated_minutes, center_lat, center_lng, display_order)
WHERE NOT EXISTS (
    SELECT 1
    FROM public.delivery_zones z
    WHERE LOWER(TRIM(z.name)) = LOWER(TRIM(v.name))
);

-- 3. RLS ESTRICTO (Lectura pública controlada / Escritura exclusiva admin)
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_zones ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "store_settings_public_read" ON public.store_settings;
CREATE POLICY "store_settings_public_read"
ON public.store_settings FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "store_settings_admin_insert" ON public.store_settings;
CREATE POLICY "store_settings_admin_insert"
ON public.store_settings FOR INSERT
TO authenticated
WITH CHECK (public.get_my_role() = 'admin');

DROP POLICY IF EXISTS "store_settings_admin_update" ON public.store_settings;
CREATE POLICY "store_settings_admin_update"
ON public.store_settings FOR UPDATE
TO authenticated
USING (public.get_my_role() = 'admin')
WITH CHECK (public.get_my_role() = 'admin');

DROP POLICY IF EXISTS "delivery_zones_public_read" ON public.delivery_zones;
CREATE POLICY "delivery_zones_public_read"
ON public.delivery_zones FOR SELECT
TO anon, authenticated
USING (is_active = true OR public.get_my_role() = 'admin');

DROP POLICY IF EXISTS "delivery_zones_admin_insert" ON public.delivery_zones;
CREATE POLICY "delivery_zones_admin_insert"
ON public.delivery_zones FOR INSERT
TO authenticated
WITH CHECK (public.get_my_role() = 'admin');

DROP POLICY IF EXISTS "delivery_zones_admin_update" ON public.delivery_zones;
CREATE POLICY "delivery_zones_admin_update"
ON public.delivery_zones FOR UPDATE
TO authenticated
USING (public.get_my_role() = 'admin')
WITH CHECK (public.get_my_role() = 'admin');

DROP POLICY IF EXISTS "delivery_zones_admin_delete" ON public.delivery_zones;
CREATE POLICY "delivery_zones_admin_delete"
ON public.delivery_zones FOR DELETE
TO authenticated
USING (public.get_my_role() = 'admin');

-- 4. ACTUALIZAR RPC create_delivery_order PARA LEER TARIFAS Y REGLAS DESDE BD
CREATE OR REPLACE FUNCTION public.create_delivery_order(
    p_recipient_name TEXT,
    p_recipient_phone TEXT,
    p_delivery_address TEXT,
    p_district TEXT,
    p_delivery_notes TEXT,
    p_latitude NUMERIC,
    p_longitude NUMERIC,
    p_payment_method TEXT,
    p_amount_to_pay_with NUMERIC,
    p_items JSONB,
    p_is_corporate BOOLEAN DEFAULT false,
    p_company_ruc TEXT DEFAULT NULL,
    p_company_name TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_customer_id UUID;
    v_order_id UUID;
    v_delivery_id UUID;
    v_payment_id UUID;
    v_order_number TEXT;
    v_lima_date TEXT;
    v_clean_district TEXT;
    v_zone_name TEXT;
    v_delivery_fee NUMERIC(10,2);
    v_min_order_amount NUMERIC(10,2) := 0;
    v_zone_lat NUMERIC(10,7) := -12.0683000;
    v_zone_lng NUMERIC(10,7) := -75.2104000;
    v_free_delivery_min NUMERIC(10,2) := 0;
    v_subtotal NUMERIC(10,2) := 0;
    v_tax NUMERIC(10,2) := 0;
    v_total NUMERIC(10,2) := 0;
    v_amount_paid NUMERIC(10,2);
    v_change NUMERIC(10,2) := 0;
    v_clean_notes TEXT;
    v_clean_ruc TEXT;
    v_clean_company TEXT;
    v_created_at TIMESTAMPTZ;
    v_invalid_items BOOLEAN := false;
    v_prod RECORD;
    v_line RECORD;
    v_current_stock INT;
    v_final_stock INT;
    v_product_price NUMERIC(10,2);
    v_product_name TEXT;
    v_case_price NUMERIC(10,2);
    v_tier_3_price NUMERIC(10,2);
    v_effective_case_price NUMERIC(10,2);
    v_units_to_deduct INT;
    v_line_subtotal NUMERIC(10,2);
    v_stored_unit_price NUMERIC(10,2);
    v_response_items JSONB := '[]'::jsonb;
BEGIN
    v_customer_id := auth.uid();

    IF NULLIF(TRIM(COALESCE(p_recipient_name, '')), '') IS NULL THEN
        RAISE EXCEPTION 'El nombre del destinatario es obligatorio.';
    END IF;

    IF NULLIF(TRIM(COALESCE(p_recipient_phone, '')), '') IS NULL THEN
        RAISE EXCEPTION 'El teléfono de contacto es obligatorio.';
    END IF;

    IF NULLIF(TRIM(COALESCE(p_delivery_address, '')), '') IS NULL THEN
        RAISE EXCEPTION 'La dirección de entrega es obligatoria.';
    END IF;

    v_clean_district := TRIM(COALESCE(p_district, ''));
    SELECT name, fee, min_order_amount, center_lat, center_lng
    INTO v_zone_name, v_delivery_fee, v_min_order_amount, v_zone_lat, v_zone_lng
    FROM public.delivery_zones
    WHERE LOWER(TRIM(name)) = LOWER(v_clean_district)
      AND is_active = true
    LIMIT 1;

    IF NOT FOUND OR v_delivery_fee IS NULL THEN
        RAISE EXCEPTION 'Zona de cobertura no disponible o inactiva: %', COALESCE(NULLIF(v_clean_district, ''), 'vacío');
    END IF;

    SELECT COALESCE(free_delivery_min_amount, 0)
    INTO v_free_delivery_min
    FROM public.store_settings
    WHERE id = 1;

    IF p_payment_method IS NULL OR p_payment_method NOT IN ('cash', 'yape', 'plin', 'card', 'bank_transfer') THEN
        RAISE EXCEPTION 'Método de pago no válido para pedidos online: %', COALESCE(p_payment_method, 'NULL');
    END IF;

    IF COALESCE(p_is_corporate, false) THEN
        v_clean_ruc := TRIM(COALESCE(p_company_ruc, ''));
        v_clean_company := TRIM(COALESCE(p_company_name, ''));
        IF v_clean_ruc !~ '^[0-9]{11}$' THEN
            RAISE EXCEPTION 'El RUC corporativo debe contener exactamente 11 dígitos numéricos.';
        END IF;
        IF v_clean_company = '' THEN
            RAISE EXCEPTION 'La Razón Social es obligatoria para pedidos con factura B2B.';
        END IF;
    END IF;

    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'El carrito de pedido no puede estar vacío.';
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(p_items) AS x(product_id UUID, quantity INT, unit_type TEXT)
        WHERE x.product_id IS NULL
           OR x.quantity IS NULL
           OR x.quantity <= 0
           OR COALESCE(NULLIF(TRIM(x.unit_type), ''), 'unit') NOT IN ('unit', 'case')
    ) INTO v_invalid_items;

    IF v_invalid_items THEN
        RAISE EXCEPTION 'El carrito contiene productos, cantidades o unidades inválidas.';
    END IF;

    v_clean_notes := NULLIF(TRIM(COALESCE(p_delivery_notes, '')), '');
    IF COALESCE(p_is_corporate, false) THEN
        v_clean_notes := CONCAT_WS(
            ' | ',
            FORMAT('[FACTURA B2B] RUC: %s - %s', v_clean_ruc, v_clean_company),
            v_clean_notes
        );
    END IF;

    v_lima_date := to_char(timezone('America/Lima'::text, now()), 'YYYYMMDD');
    v_order_number := 'ORD-' || v_lima_date || '-D' || LPAD(nextval('public.delivery_order_seq')::TEXT, 5, '0');

    INSERT INTO public.orders (
        order_number, customer_id, cashier_id, order_type, status,
        subtotal, tax, discount, delivery_fee, total, notes, created_at, updated_at
    ) VALUES (
        v_order_number, v_customer_id, NULL, 'delivery', 'pending',
        0, 0, 0, v_delivery_fee, 0, v_clean_notes, now(), now()
    )
    RETURNING id, created_at INTO v_order_id, v_created_at;

    FOR v_prod IN
        SELECT
            x.product_id,
            SUM(
                CASE
                    WHEN COALESCE(NULLIF(TRIM(x.unit_type), ''), 'unit') = 'case' THEN x.quantity * 12
                    ELSE x.quantity
                END
            )::INT AS total_units
        FROM jsonb_to_recordset(p_items) AS x(product_id UUID, quantity INT, unit_type TEXT)
        GROUP BY x.product_id
        ORDER BY x.product_id
    LOOP
        SELECT current_stock, price, name
        INTO v_current_stock, v_product_price, v_product_name
        FROM public.products
        WHERE id = v_prod.product_id
          AND is_active = true
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Producto % no encontrado o inactivo.', v_prod.product_id;
        END IF;

        IF v_current_stock < v_prod.total_units THEN
            RAISE EXCEPTION 'Stock insuficiente para %. Disponible: % unid., Solicitado: % unid.',
                v_product_name, v_current_stock, v_prod.total_units;
        END IF;

        v_final_stock := v_current_stock - v_prod.total_units;

        UPDATE public.products
        SET current_stock = v_final_stock,
            updated_at = now()
        WHERE id = v_prod.product_id;

        INSERT INTO public.inventory_kardex (
            product_id, order_id, movement_type, quantity, previous_stock, final_stock, created_by, notes, created_at
        ) VALUES (
            v_prod.product_id, v_order_id, 'sale_delivery', -v_prod.total_units,
            v_current_stock, v_final_stock, v_customer_id,
            FORMAT('Pedido Delivery %s (%s)', v_order_number, v_zone_name),
            now()
        );

        v_case_price := ROUND(v_product_price * 10.5, 2);
        v_tier_3_price := ROUND(v_case_price * 0.95, 2);

        FOR v_line IN
            SELECT
                COALESCE(NULLIF(TRIM(x.unit_type), ''), 'unit') AS unit_type,
                SUM(x.quantity)::INT AS line_qty
            FROM jsonb_to_recordset(p_items) AS x(product_id UUID, quantity INT, unit_type TEXT)
            WHERE x.product_id = v_prod.product_id
            GROUP BY COALESCE(NULLIF(TRIM(x.unit_type), ''), 'unit')
            ORDER BY unit_type
        LOOP
            IF v_line.unit_type = 'case' THEN
                v_units_to_deduct := v_line.line_qty * 12;
                v_effective_case_price := CASE
                    WHEN v_line.line_qty >= 3 THEN v_tier_3_price
                    ELSE v_case_price
                END;
                v_line_subtotal := ROUND(v_effective_case_price * v_line.line_qty, 2);
                v_stored_unit_price := ROUND(v_line_subtotal / v_units_to_deduct, 2);
            ELSE
                v_units_to_deduct := v_line.line_qty;
                v_line_subtotal := ROUND(v_product_price * v_line.line_qty, 2);
                v_stored_unit_price := v_product_price;
            END IF;

            v_subtotal := v_subtotal + v_line_subtotal;

            INSERT INTO public.order_items (
                order_id, product_id, quantity, unit_price, subtotal
            ) VALUES (
                v_order_id, v_prod.product_id, v_units_to_deduct, v_stored_unit_price, v_line_subtotal
            );

            v_response_items := v_response_items || jsonb_build_array(
                jsonb_build_object(
                    'product_id', v_prod.product_id,
                    'product_name', v_product_name,
                    'unit_type', v_line.unit_type,
                    'ordered_quantity', v_line.line_qty,
                    'quantity', v_units_to_deduct,
                    'unit_price', v_stored_unit_price,
                    'subtotal', v_line_subtotal
                )
            );
        END LOOP;
    END LOOP;

    v_subtotal := ROUND(v_subtotal, 2);

    -- Validar pedido mínimo por zona configurada
    IF v_min_order_amount > 0 AND v_subtotal < v_min_order_amount THEN
        RAISE EXCEPTION 'El monto mínimo de compra para % es S/ % (tu subtotal actual es S/ %).',
            v_zone_name, v_min_order_amount, v_subtotal;
    END IF;

    -- Aplicar regla global de envío gratis si está activa (> 0)
    IF v_free_delivery_min > 0 AND v_subtotal >= v_free_delivery_min THEN
        v_delivery_fee := 0.00;
    END IF;

    v_tax := ROUND(v_subtotal * (0.18 / 1.18), 2);
    v_total := ROUND(v_subtotal + v_delivery_fee, 2);

    IF p_payment_method = 'cash' THEN
        v_amount_paid := COALESCE(p_amount_to_pay_with, v_total);
        IF v_amount_paid < v_total THEN
            RAISE EXCEPTION 'El monto para pago en efectivo (S/ %) es menor al total del pedido (S/ %).', v_amount_paid, v_total;
        END IF;
        v_change := ROUND(v_amount_paid - v_total, 2);
    ELSE
        v_amount_paid := v_total;
        v_change := 0;
    END IF;

    UPDATE public.orders
    SET subtotal = v_subtotal,
        tax = v_tax,
        delivery_fee = v_delivery_fee,
        total = v_total,
        updated_at = now()
    WHERE id = v_order_id;

    INSERT INTO public.deliveries (
        order_id, driver_id, recipient_name, recipient_phone, delivery_address,
        latitude, longitude, delivery_notes, status, created_at
    ) VALUES (
        v_order_id,
        NULL,
        TRIM(p_recipient_name),
        TRIM(p_recipient_phone),
        TRIM(p_delivery_address) || ', ' || v_zone_name,
        COALESCE(p_latitude, v_zone_lat),
        COALESCE(p_longitude, v_zone_lng),
        v_clean_notes,
        'pending',
        now()
    )
    RETURNING id INTO v_delivery_id;

    INSERT INTO public.payments (
        order_id, payment_method, amount_paid, change_given, status, paid_at
    ) VALUES (
        v_order_id, p_payment_method, v_amount_paid, v_change, 'pending', now()
    )
    RETURNING id INTO v_payment_id;

    RETURN jsonb_build_object(
        'success', true,
        'order_id', v_order_id,
        'delivery_id', v_delivery_id,
        'payment_id', v_payment_id,
        'order_number', v_order_number,
        'subtotal', v_subtotal,
        'tax', v_tax,
        'delivery_fee', v_delivery_fee,
        'total', v_total,
        'amount_paid', v_amount_paid,
        'change_given', v_change,
        'notes', v_clean_notes,
        'created_at', v_created_at,
        'items', v_response_items
    );
END;
$$;

REVOKE ALL ON FUNCTION public.create_delivery_order(TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, TEXT, NUMERIC, JSONB, BOOLEAN, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_delivery_order(TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, TEXT, NUMERIC, JSONB, BOOLEAN, TEXT, TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
