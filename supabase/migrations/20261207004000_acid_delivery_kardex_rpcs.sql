-- ==============================================================================
-- STARWASKA - MIGRACIÓN INCREMENTAL ACID: KARDEX, DELIVERY Y REPARTIDORES REALES
-- Archivo: supabase/migrations/20261207004000_acid_delivery_kardex_rpcs.sql
-- Idempotente y segura para promover de Local -> Producción
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. AMPLIAR CONSTRAINTS DE PAGOS B2B E INVARIANTE CONTABLE DE KARDEX
-- ------------------------------------------------------------------------------
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_payment_method_check;
ALTER TABLE public.payments
ADD CONSTRAINT payments_payment_method_check
CHECK (payment_method IN ('cash', 'yape', 'plin', 'card', 'bank_transfer', 'credit_30_days'));

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'inventory_kardex_stock_invariant') THEN
        ALTER TABLE public.inventory_kardex
        ADD CONSTRAINT inventory_kardex_stock_invariant
        CHECK (final_stock >= 0 AND previous_stock + quantity = final_stock);
    END IF;
END $$;

CREATE SEQUENCE IF NOT EXISTS public.delivery_order_seq START 1;

-- ------------------------------------------------------------------------------
-- 2. ENDURECER POLÍTICAS INSERT (LOS PEDIDOS ONLINE PASAN SOLO POR RPC ATÓMICA)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "orders_insert_policy" ON public.orders;
CREATE POLICY "orders_insert_policy"
ON public.orders FOR INSERT
TO authenticated
WITH CHECK (public.is_staff_role(ARRAY['admin', 'cashier']));

DROP POLICY IF EXISTS "order_items_insert_policy" ON public.order_items;
CREATE POLICY "order_items_insert_policy"
ON public.order_items FOR INSERT
TO authenticated
WITH CHECK (public.is_staff_role(ARRAY['admin', 'cashier']));

DROP POLICY IF EXISTS "payments_insert_policy" ON public.payments;
CREATE POLICY "payments_insert_policy"
ON public.payments FOR INSERT
TO authenticated
WITH CHECK (public.is_staff_role(ARRAY['admin', 'cashier']));

DROP POLICY IF EXISTS "deliveries_insert_policy" ON public.deliveries;
CREATE POLICY "deliveries_insert_policy"
ON public.deliveries FOR INSERT
TO authenticated
WITH CHECK (public.is_staff_role(ARRAY['admin', 'cashier']));

-- ------------------------------------------------------------------------------
-- 3. RPC ATÓMICA: record_kardex_movement (BLOQUEO FOR UPDATE, SIN LOST UPDATES)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_kardex_movement(
    p_product_id UUID,
    p_movement_type TEXT,
    p_quantity_delta INT,
    p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_caller_id UUID;
    v_previous_stock INT;
    v_final_stock INT;
    v_product_name TEXT;
    v_kardex_id UUID;
    v_created_at TIMESTAMPTZ;
    v_clean_notes TEXT;
BEGIN
    v_caller_id := auth.uid();
    IF v_caller_id IS NULL OR NOT public.is_staff_role(ARRAY['admin', 'cashier']) THEN
        RAISE EXCEPTION 'Acceso denegado: solo personal autorizado (admin/cashier) puede registrar movimientos de Kardex.';
    END IF;

    IF p_product_id IS NULL THEN
        RAISE EXCEPTION 'Debe especificar un producto válido.';
    END IF;

    IF p_movement_type IS NULL OR p_movement_type NOT IN ('restock', 'adjustment') THEN
        RAISE EXCEPTION 'Tipo de movimiento manual no válido: %', COALESCE(p_movement_type, 'NULL');
    END IF;

    IF p_quantity_delta IS NULL OR p_quantity_delta = 0 THEN
        RAISE EXCEPTION 'La cantidad del movimiento debe ser distinta de cero.';
    END IF;

    IF p_movement_type = 'restock' AND p_quantity_delta < 0 THEN
        RAISE EXCEPTION 'Una reposición de inventario debe tener cantidad positiva.';
    END IF;

    SELECT current_stock, name
    INTO v_previous_stock, v_product_name
    FROM public.products
    WHERE id = p_product_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Producto no encontrado.';
    END IF;

    v_final_stock := v_previous_stock + p_quantity_delta;
    IF v_final_stock < 0 THEN
        RAISE EXCEPTION 'Stock insuficiente para el ajuste en %. Disponible: %, Ajuste solicitado: %',
            v_product_name, v_previous_stock, p_quantity_delta;
    END IF;

    v_clean_notes := COALESCE(NULLIF(TRIM(COALESCE(p_notes, '')), ''), 'Movimiento de inventario');

    UPDATE public.products
    SET current_stock = v_final_stock,
        updated_at = now()
    WHERE id = p_product_id;

    INSERT INTO public.inventory_kardex (
        product_id, movement_type, quantity, previous_stock, final_stock, notes, created_by, created_at
    ) VALUES (
        p_product_id, p_movement_type, p_quantity_delta, v_previous_stock, v_final_stock, v_clean_notes, v_caller_id, now()
    )
    RETURNING id, created_at INTO v_kardex_id, v_created_at;

    RETURN jsonb_build_object(
        'success', true,
        'id', v_kardex_id,
        'product_id', p_product_id,
        'movement_type', p_movement_type,
        'quantity', p_quantity_delta,
        'previous_stock', v_previous_stock,
        'final_stock', v_final_stock,
        'notes', v_clean_notes,
        'created_by', v_caller_id,
        'created_at', v_created_at
    );
END;
$$;

REVOKE ALL ON FUNCTION public.record_kardex_movement(UUID, TEXT, INT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_kardex_movement(UUID, TEXT, INT, TEXT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 4. RPC ATÓMICA: create_delivery_order (ACID + PRECIOS B2B EN SERVIDOR + KARDEX)
-- ------------------------------------------------------------------------------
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
    v_delivery_fee NUMERIC(10,2);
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
    v_delivery_fee := CASE v_clean_district
        WHEN 'Huancayo Centro' THEN 5.00
        WHEN 'El Tambo' THEN 6.00
        WHEN 'Chilca' THEN 6.00
        WHEN 'Pilcomayo' THEN 8.00
        WHEN 'San Jerónimo de Tunán' THEN 10.00
        ELSE NULL
    END;

    IF v_delivery_fee IS NULL THEN
        RAISE EXCEPTION 'Distrito de cobertura no válido: %', COALESCE(NULLIF(v_clean_district, ''), 'vacío');
    END IF;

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

    -- Validar estructura de todas las líneas antes de bloquear inventario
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

    -- Bloquear productos en orden determinístico por product_id (previene deadlocks)
    -- y descontar el total físico de unidades (1 caja = 12 unidades)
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
            FORMAT('Pedido Delivery %s (%s)', v_order_number, v_clean_district),
            now()
        );

        -- Calcular e insertar order_items agrupados por (product_id, unit_type)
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
        TRIM(p_delivery_address) || ', ' || v_clean_district,
        COALESCE(p_latitude, -12.0683),
        COALESCE(p_longitude, -75.2104),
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

-- ------------------------------------------------------------------------------
-- 5. RPC ATÓMICA: update_delivery_status (TRANSICIÓN + ASIGNACIÓN + REVERSIÓN STOCK)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_delivery_status(
    p_order_id UUID,
    p_status TEXT,
    p_driver_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_caller_id UUID;
    v_is_manager BOOLEAN := false;
    v_current_status TEXT;
    v_order_type TEXT;
    v_order_number TEXT;
    v_current_driver_id UUID;
    v_effective_driver_id UUID;
    v_item RECORD;
    v_current_stock INT;
    v_final_stock INT;
    v_updated_at TIMESTAMPTZ;
BEGIN
    v_caller_id := auth.uid();
    IF v_caller_id IS NULL OR NOT public.is_staff_role(ARRAY['admin', 'cashier', 'driver']) THEN
        RAISE EXCEPTION 'Acceso denegado: solo personal operativo autorizado puede actualizar despachos.';
    END IF;

    v_is_manager := public.is_staff_role(ARRAY['admin', 'cashier']);

    IF p_order_id IS NULL THEN
        RAISE EXCEPTION 'ID de orden inválido.';
    END IF;

    IF p_status IS NULL OR p_status NOT IN ('pending', 'preparing', 'in_transit', 'delivered', 'cancelled') THEN
        RAISE EXCEPTION 'Estado de pedido no válido: %', COALESCE(p_status, 'NULL');
    END IF;

    SELECT status, order_type, order_number
    INTO v_current_status, v_order_type, v_order_number
    FROM public.orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND OR v_order_type <> 'delivery' THEN
        RAISE EXCEPTION 'Orden de delivery no encontrada.';
    END IF;

    SELECT driver_id
    INTO v_current_driver_id
    FROM public.deliveries
    WHERE order_id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Registro de despacho no encontrado para la orden %.', v_order_number;
    END IF;

    IF v_current_status = 'cancelled' THEN
        RAISE EXCEPTION 'La orden % ya fue cancelada previamente.', v_order_number;
    END IF;

    IF v_current_status = 'delivered' THEN
        RAISE EXCEPTION 'La orden % ya fue entregada y no puede modificarse.', v_order_number;
    END IF;

    -- Separación estricta de permisos RBAC: el rol driver solo avanza sus propios despachos asignados
    IF NOT v_is_manager THEN
        IF p_driver_id IS NOT NULL THEN
            RAISE EXCEPTION 'Acceso denegado: solo administradores o cajeros pueden asignar repartidores.';
        END IF;

        IF p_status IN ('cancelled', 'pending') THEN
            RAISE EXCEPTION 'Acceso denegado: el repartidor no puede cancelar ni revertir pedidos.';
        END IF;

        IF v_current_driver_id IS NULL OR v_current_driver_id <> v_caller_id THEN
            RAISE EXCEPTION 'Acceso denegado: solo puedes actualizar pedidos asignados a tu cuenta.';
        END IF;

        IF NOT (
            (v_current_status = 'preparing' AND p_status = 'in_transit')
            OR (v_current_status = 'in_transit' AND p_status = 'delivered')
        ) THEN
            RAISE EXCEPTION 'Transición de estado no permitida para repartidor (% -> %).', v_current_status, p_status;
        END IF;
    END IF;

    IF p_driver_id IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = p_driver_id
              AND role = 'driver'
              AND is_active = true
        ) THEN
            RAISE EXCEPTION 'El repartidor seleccionado no existe o no está activo.';
        END IF;
    END IF;

    v_effective_driver_id := COALESCE(p_driver_id, v_current_driver_id);

    UPDATE public.orders
    SET status = p_status,
        updated_at = now()
    WHERE id = p_order_id
    RETURNING updated_at INTO v_updated_at;

    UPDATE public.deliveries
    SET status = p_status,
        driver_id = v_effective_driver_id,
        assigned_at = CASE
            WHEN p_driver_id IS NOT NULL THEN now()
            ELSE assigned_at
        END,
        picked_up_at = CASE
            WHEN p_status = 'in_transit' THEN COALESCE(picked_up_at, now())
            ELSE picked_up_at
        END,
        delivered_at = CASE
            WHEN p_status = 'delivered' THEN COALESCE(delivered_at, now())
            ELSE delivered_at
        END
    WHERE order_id = p_order_id;

    IF p_status = 'delivered' THEN
        UPDATE public.payments
        SET status = 'completed',
            paid_at = now()
        WHERE order_id = p_order_id
          AND status = 'pending';
    END IF;

    -- Reversión atómica de inventario si se cancela el pedido
    IF p_status = 'cancelled' THEN
        FOR v_item IN
            SELECT product_id, SUM(quantity)::INT AS qty
            FROM public.order_items
            WHERE order_id = p_order_id
            GROUP BY product_id
            ORDER BY product_id
        LOOP
            SELECT current_stock
            INTO v_current_stock
            FROM public.products
            WHERE id = v_item.product_id
            FOR UPDATE;

            IF FOUND THEN
                v_final_stock := v_current_stock + v_item.qty;

                UPDATE public.products
                SET current_stock = v_final_stock,
                    updated_at = now()
                WHERE id = v_item.product_id;

                INSERT INTO public.inventory_kardex (
                    product_id, order_id, movement_type, quantity, previous_stock, final_stock, created_by, notes, created_at
                ) VALUES (
                    v_item.product_id, p_order_id, 'cancellation', v_item.qty,
                    v_current_stock, v_final_stock, v_caller_id,
                    FORMAT('Reversión de stock por cancelación de %s', v_order_number),
                    now()
                );
            END IF;
        END LOOP;

        UPDATE public.payments
        SET status = 'failed'
        WHERE order_id = p_order_id
          AND status = 'pending';
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'order_id', p_order_id,
        'status', p_status,
        'driver_id', v_effective_driver_id,
        'updated_at', v_updated_at
    );
END;
$$;

REVOKE ALL ON FUNCTION public.update_delivery_status(UUID, TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_delivery_status(UUID, TEXT, UUID) TO authenticated;

-- ------------------------------------------------------------------------------
-- 6. RPC OPERATIVA: get_active_drivers (REPARTIDORES REALES CON UUID DE profiles)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_active_drivers()
RETURNS TABLE (
    id UUID,
    full_name TEXT,
    phone TEXT,
    active_orders_count BIGINT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF auth.uid() IS NULL OR NOT public.is_staff_role(ARRAY['admin', 'cashier', 'driver']) THEN
        RAISE EXCEPTION 'Acceso denegado: solo personal operativo autorizado puede listar repartidores.';
    END IF;

    RETURN QUERY
    SELECT
        p.id,
        p.full_name,
        p.phone,
        COUNT(d.id) FILTER (WHERE d.status IN ('pending', 'preparing', 'in_transit')) AS active_orders_count
    FROM public.profiles p
    LEFT JOIN public.deliveries d ON d.driver_id = p.id
    WHERE p.role = 'driver'
      AND p.is_active = true
    GROUP BY p.id, p.full_name, p.phone
    ORDER BY active_orders_count ASC, p.full_name ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_active_drivers() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_active_drivers() TO authenticated;

-- Recargar caché de esquema en PostgREST
NOTIFY pgrst, 'reload schema';
