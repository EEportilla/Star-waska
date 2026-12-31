-- ==============================================================================
-- STARWASKA - PRECIOS REALES POR UNIDAD/CAJA Y CÓDIGO DE BARRAS DE CAJA
-- Migración incremental e idempotente (PostgreSQL / Supabase)
-- ==============================================================================

-- 1. COLUMNAS REALES DE PRESENTACIÓN POR CAJA EN public.products
ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS units_per_case INT NOT NULL DEFAULT 12 CHECK (units_per_case >= 1),
    ADD COLUMN IF NOT EXISTS case_price NUMERIC(10,2) CHECK (case_price IS NULL OR case_price > 0),
    ADD COLUMN IF NOT EXISTS tier_price_3_plus NUMERIC(10,2) CHECK (tier_price_3_plus IS NULL OR tier_price_3_plus > 0),
    ADD COLUMN IF NOT EXISTS case_barcode TEXT;

ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_distinct_unit_case_barcode;
ALTER TABLE public.products
    ADD CONSTRAINT products_distinct_unit_case_barcode
    CHECK (
        barcode IS NULL
        OR case_barcode IS NULL
        OR TRIM(barcode) = ''
        OR TRIM(case_barcode) = ''
        OR LOWER(TRIM(barcode)) <> LOWER(TRIM(case_barcode))
    );

-- Índice único parcial para evitar códigos de barras de caja duplicados
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_case_barcode_unique
    ON public.products (LOWER(TRIM(case_barcode)))
    WHERE case_barcode IS NOT NULL AND TRIM(case_barcode) <> '';

-- Mantener protegido cost_price frente a anon, exponiendo las nuevas columnas públicas
GRANT SELECT (units_per_case, case_price, tier_price_3_plus, case_barcode) ON public.products TO anon;

-- Backfill inicial no destructivo para productos previos que aún no tienen case_price
UPDATE public.products
SET case_price = ROUND(price * 10.5, 2),
    tier_price_3_plus = ROUND(ROUND(price * 10.5, 2) * 0.95, 2)
WHERE case_price IS NULL
  AND price > 0;

-- 2. ACTUALIZAR RPC process_pos_sale PARA SOPORTAR UNIDAD Y CAJA CON PRECIOS REALES DE BD
CREATE OR REPLACE FUNCTION public.process_pos_sale(
    p_cashier_id UUID,
    p_customer_name TEXT,
    p_customer_doc TEXT,
    p_items JSONB,
    p_payment_method TEXT,
    p_amount_paid NUMERIC,
    p_receipt_type TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_caller_id UUID;
    v_order_id UUID;
    v_order_number TEXT;
    v_receipt_number TEXT;
    v_receipt_prefix TEXT;
    v_lima_date TEXT;
    v_subtotal NUMERIC(10,2) := 0;
    v_total NUMERIC(10,2) := 0;
    v_change NUMERIC(10,2) := 0;
    v_invalid_items BOOLEAN := false;
    v_prod RECORD;
    v_line RECORD;
    v_current_stock INT := 0;
    v_final_stock INT := 0;
    v_product_price NUMERIC(10,2) := 0;
    v_product_name TEXT := '';
    v_units_per_case INT := 12;
    v_case_price NUMERIC(10,2) := NULL;
    v_tier_3_price NUMERIC(10,2) := NULL;
    v_effective_case_price NUMERIC(10,2) := 0;
    v_total_units_for_prod INT := 0;
    v_units_to_deduct INT := 0;
    v_line_subtotal NUMERIC(10,2) := 0;
    v_stored_unit_price NUMERIC(10,2) := 0;
    v_snapshot_items JSONB := '[]'::jsonb;
BEGIN
    -- 1. Verificación estricta de identidad y rol RBAC (ignora p_cashier_id del cliente)
    v_caller_id := auth.uid();
    IF v_caller_id IS NULL OR NOT public.is_staff_role(ARRAY['admin', 'cashier']) THEN
        RAISE EXCEPTION 'Acceso denegado: solo personal autorizado (admin/cashier) puede registrar ventas POS.';
    END IF;

    -- 2. Validación de entradas básicas
    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'El carrito de venta no puede estar vacío.';
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(p_items) AS x(product_id UUID, quantity INT, unit_price NUMERIC, unit_type TEXT)
        WHERE x.product_id IS NULL
           OR x.quantity IS NULL
           OR x.quantity <= 0
           OR COALESCE(NULLIF(TRIM(x.unit_type), ''), 'unit') NOT IN ('unit', 'case')
    ) INTO v_invalid_items;

    IF v_invalid_items THEN
        RAISE EXCEPTION 'Cantidad, producto o tipo de unidad inválido en el detalle de venta.';
    END IF;

    IF p_payment_method IS NULL OR p_payment_method NOT IN ('cash', 'yape', 'plin', 'card') THEN
        RAISE EXCEPTION 'Método de pago no válido: %', COALESCE(p_payment_method, 'NULL');
    END IF;

    IF p_receipt_type IS NULL OR p_receipt_type NOT IN ('ticket', 'boleta', 'factura') THEN
        RAISE EXCEPTION 'Tipo de comprobante no válido: %', COALESCE(p_receipt_type, 'NULL');
    END IF;

    IF p_amount_paid IS NULL OR p_amount_paid < 0 THEN
        RAISE EXCEPTION 'El monto pagado debe ser mayor o igual a cero.';
    END IF;

    -- 3. Correlativos con fecha local America/Lima
    v_lima_date := to_char(timezone('America/Lima'::text, now()), 'YYYYMMDD');
    v_receipt_prefix := CASE p_receipt_type
        WHEN 'boleta' THEN 'BOL'
        WHEN 'factura' THEN 'FAC'
        ELSE 'TKT'
    END;

    v_order_number := 'ORD-' || v_lima_date || '-' || LPAD(nextval('public.pos_order_seq')::TEXT, 6, '0');
    v_receipt_number := v_receipt_prefix || '-' || v_lima_date || '-' || LPAD(nextval('public.pos_receipt_seq')::TEXT, 6, '0');

    INSERT INTO public.orders (
        order_number, cashier_id, order_type, status, subtotal, tax, discount, delivery_fee, total, created_at, updated_at
    ) VALUES (
        v_order_number, v_caller_id, 'pos', 'delivered', 0, 0, 0, 0, 0, now(), now()
    ) RETURNING id INTO v_order_id;

    -- 4. Bloquear productos en orden determinístico por product_id (anti-deadlock y stock unificado)
    FOR v_prod IN
        SELECT DISTINCT x.product_id
        FROM jsonb_to_recordset(p_items) AS x(product_id UUID, quantity INT, unit_price NUMERIC, unit_type TEXT)
        ORDER BY x.product_id
    LOOP
        SELECT current_stock, price, name, COALESCE(units_per_case, 12), case_price, tier_price_3_plus
        INTO v_current_stock, v_product_price, v_product_name, v_units_per_case, v_case_price, v_tier_3_price
        FROM public.products
        WHERE id = v_prod.product_id
          AND is_active = true
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Producto % no encontrado o inactivo.', v_prod.product_id;
        END IF;

        -- Calcular unidades físicas totales solicitadas (unidades sueltas + cajas * units_per_case)
        SELECT COALESCE(SUM(
            CASE
                WHEN COALESCE(NULLIF(TRIM(x.unit_type), ''), 'unit') = 'case' THEN x.quantity * v_units_per_case
                ELSE x.quantity
            END
        ), 0)::INT
        INTO v_total_units_for_prod
        FROM jsonb_to_recordset(p_items) AS x(product_id UUID, quantity INT, unit_price NUMERIC, unit_type TEXT)
        WHERE x.product_id = v_prod.product_id;

        IF v_current_stock < v_total_units_for_prod THEN
            RAISE EXCEPTION 'Stock insuficiente para %. Disponible: % unid., Solicitado: % unid.',
                v_product_name, v_current_stock, v_total_units_for_prod;
        END IF;

        v_final_stock := v_current_stock - v_total_units_for_prod;

        UPDATE public.products
        SET current_stock = v_final_stock,
            updated_at = now()
        WHERE id = v_prod.product_id;

        INSERT INTO public.inventory_kardex (
            product_id, order_id, movement_type, quantity, previous_stock, final_stock, created_by, notes, created_at
        ) VALUES (
            v_prod.product_id, v_order_id, 'sale_pos', -v_total_units_for_prod,
            v_current_stock, v_final_stock, v_caller_id,
            'Venta rápida en POS (' || v_order_number || ')',
            now()
        );

        -- Procesar cada presentación (unit vs case) con precios autoritativos de BD
        FOR v_line IN
            SELECT
                COALESCE(NULLIF(TRIM(x.unit_type), ''), 'unit') AS unit_type,
                SUM(x.quantity)::INT AS line_qty
            FROM jsonb_to_recordset(p_items) AS x(product_id UUID, quantity INT, unit_price NUMERIC, unit_type TEXT)
            WHERE x.product_id = v_prod.product_id
            GROUP BY COALESCE(NULLIF(TRIM(x.unit_type), ''), 'unit')
            ORDER BY unit_type
        LOOP
            IF v_line.unit_type = 'case' THEN
                IF v_case_price IS NULL OR v_case_price <= 0 THEN
                    RAISE EXCEPTION 'El producto % no tiene precio por caja configurado.', v_product_name;
                END IF;
                v_units_to_deduct := v_line.line_qty * v_units_per_case;
                v_effective_case_price := CASE
                    WHEN v_line.line_qty >= 3 AND v_tier_3_price IS NOT NULL AND v_tier_3_price > 0 AND v_tier_3_price < v_case_price
                        THEN v_tier_3_price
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

            INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, subtotal)
            VALUES (v_order_id, v_prod.product_id, v_units_to_deduct, v_stored_unit_price, v_line_subtotal);

            v_snapshot_items := v_snapshot_items || jsonb_build_array(
                jsonb_build_object(
                    'product_id', v_prod.product_id,
                    'product_name', CASE
                        WHEN v_line.unit_type = 'case' THEN v_product_name || ' (Caja x' || v_units_per_case || ')'
                        ELSE v_product_name
                    END,
                    'unit_type', v_line.unit_type,
                    'quantity', v_line.line_qty,
                    'physical_units', v_units_to_deduct,
                    'unit_price', CASE
                        WHEN v_line.unit_type = 'case' THEN v_effective_case_price
                        ELSE v_product_price
                    END,
                    'subtotal', v_line_subtotal
                )
            );
        END LOOP;
    END LOOP;

    v_subtotal := ROUND(v_subtotal, 2);
    v_total := ROUND(v_subtotal, 2);

    IF p_amount_paid < v_total THEN
        RAISE EXCEPTION 'Monto pagado (S/ %) es inferior al total de la venta (S/ %).', p_amount_paid, v_total;
    END IF;

    v_change := ROUND(p_amount_paid - v_total, 2);

    UPDATE public.orders
    SET subtotal = v_subtotal,
        total = v_total,
        updated_at = now()
    WHERE id = v_order_id;

    INSERT INTO public.payments (
        order_id, payment_method, amount_paid, change_given, status, paid_at
    ) VALUES (
        v_order_id, p_payment_method, p_amount_paid, v_change, 'completed', now()
    );

    INSERT INTO public.receipts (
        order_id, receipt_number, receipt_type, customer_doc, customer_name, snapshot_data, issued_at
    ) VALUES (
        v_order_id,
        v_receipt_number,
        p_receipt_type,
        NULLIF(TRIM(COALESCE(p_customer_doc, '')), ''),
        COALESCE(NULLIF(TRIM(COALESCE(p_customer_name, '')), ''), 'Cliente Mostrador'),
        jsonb_build_object(
            'order_number', v_order_number,
            'items', v_snapshot_items,
            'subtotal', v_subtotal,
            'total', v_total,
            'payment_method', p_payment_method,
            'amount_paid', p_amount_paid,
            'change_given', v_change
        ),
        now()
    );

    RETURN jsonb_build_object(
        'success', true,
        'order_id', v_order_id,
        'order_number', v_order_number,
        'receipt_number', v_receipt_number,
        'subtotal', v_subtotal,
        'total', v_total,
        'change_given', v_change,
        'items', v_snapshot_items
    );
END;
$$;

-- 3. ACTUALIZAR RPC create_delivery_order PARA USAR PRECIOS Y UNIDADES POR CAJA REALES DE BD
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
    v_cust_role TEXT := NULL;
    v_cust_is_active BOOLEAN := false;
    v_cust_can_order BOOLEAN := false;
    v_cust_credit_enabled BOOLEAN := false;
    v_cust_credit_limit NUMERIC(10,2) := 0;
    v_require_approval BOOLEAN := true;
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
    v_current_stock INT := 0;
    v_final_stock INT := 0;
    v_product_price NUMERIC(10,2) := 0;
    v_product_name TEXT := '';
    v_units_per_case INT := 12;
    v_case_price NUMERIC(10,2) := NULL;
    v_tier_3_price NUMERIC(10,2) := NULL;
    v_effective_case_price NUMERIC(10,2) := 0;
    v_total_units_for_prod INT := 0;
    v_units_to_deduct INT := 0;
    v_line_subtotal NUMERIC(10,2) := 0;
    v_stored_unit_price NUMERIC(10,2) := 0;
    v_response_items JSONB := '[]'::jsonb;
BEGIN
    v_customer_id := auth.uid();

    SELECT COALESCE(free_delivery_min_amount, 0), COALESCE(require_client_approval, true)
    INTO v_free_delivery_min, v_require_approval
    FROM public.store_settings
    WHERE id = 1;

    IF v_customer_id IS NOT NULL THEN
        SELECT role, is_active, can_order, credit_enabled, COALESCE(credit_limit, 0)
        INTO v_cust_role, v_cust_is_active, v_cust_can_order, v_cust_credit_enabled, v_cust_credit_limit
        FROM public.profiles
        WHERE id = v_customer_id;

        IF NOT FOUND OR v_cust_is_active IS DISTINCT FROM true THEN
            RAISE EXCEPTION 'Tu cuenta se encuentra desactivada. Contacta al administrador.';
        END IF;
    END IF;

    IF v_require_approval THEN
        IF v_customer_id IS NULL THEN
            RAISE EXCEPTION 'Inicia sesión con tu cuenta B2B aprobada para realizar pedidos.';
        END IF;

        IF v_cust_role <> 'admin' AND v_cust_can_order IS DISTINCT FROM true THEN
            RAISE EXCEPTION 'Tu cuenta aún está pendiente de aprobación comercial por el gerente para realizar pedidos.';
        END IF;
    END IF;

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

    IF p_payment_method IS NULL OR p_payment_method NOT IN ('cash', 'yape', 'plin', 'card', 'bank_transfer', 'credit_30_days') THEN
        RAISE EXCEPTION 'Método de pago no válido para pedidos online: %', COALESCE(p_payment_method, 'NULL');
    END IF;

    IF p_payment_method = 'credit_30_days' THEN
        IF v_customer_id IS NULL OR v_cust_credit_enabled IS DISTINCT FROM true THEN
            RAISE EXCEPTION 'Tu cuenta no tiene línea de Crédito 30 días aprobada por gerencia.';
        END IF;
        IF v_cust_credit_limit <= 0 THEN
            RAISE EXCEPTION 'Tu línea de Crédito 30 días no tiene un tope configurado. Contacta a gerencia.';
        END IF;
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
        SELECT DISTINCT x.product_id
        FROM jsonb_to_recordset(p_items) AS x(product_id UUID, quantity INT, unit_type TEXT)
        ORDER BY x.product_id
    LOOP
        SELECT current_stock, price, name, COALESCE(units_per_case, 12), case_price, tier_price_3_plus
        INTO v_current_stock, v_product_price, v_product_name, v_units_per_case, v_case_price, v_tier_3_price
        FROM public.products
        WHERE id = v_prod.product_id
          AND is_active = true
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Producto % no encontrado o inactivo.', v_prod.product_id;
        END IF;

        SELECT COALESCE(SUM(
            CASE
                WHEN COALESCE(NULLIF(TRIM(x.unit_type), ''), 'unit') = 'case' THEN x.quantity * v_units_per_case
                ELSE x.quantity
            END
        ), 0)::INT
        INTO v_total_units_for_prod
        FROM jsonb_to_recordset(p_items) AS x(product_id UUID, quantity INT, unit_type TEXT)
        WHERE x.product_id = v_prod.product_id;

        IF v_current_stock < v_total_units_for_prod THEN
            RAISE EXCEPTION 'Stock insuficiente para %. Disponible: % unid., Solicitado: % unid.',
                v_product_name, v_current_stock, v_total_units_for_prod;
        END IF;

        v_final_stock := v_current_stock - v_total_units_for_prod;

        UPDATE public.products
        SET current_stock = v_final_stock,
            updated_at = now()
        WHERE id = v_prod.product_id;

        INSERT INTO public.inventory_kardex (
            product_id, order_id, movement_type, quantity, previous_stock, final_stock, created_by, notes, created_at
        ) VALUES (
            v_prod.product_id, v_order_id, 'sale_delivery', -v_total_units_for_prod,
            v_current_stock, v_final_stock, v_customer_id,
            FORMAT('Pedido Delivery %s (%s)', v_order_number, v_zone_name),
            now()
        );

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
                IF v_case_price IS NULL OR v_case_price <= 0 THEN
                    RAISE EXCEPTION 'El producto % no tiene venta por caja habilitada.', v_product_name;
                END IF;
                v_units_to_deduct := v_line.line_qty * v_units_per_case;
                v_effective_case_price := CASE
                    WHEN v_line.line_qty >= 3 AND v_tier_3_price IS NOT NULL AND v_tier_3_price > 0 AND v_tier_3_price < v_case_price
                        THEN v_tier_3_price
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

    IF v_min_order_amount > 0 AND v_subtotal < v_min_order_amount THEN
        RAISE EXCEPTION 'El monto mínimo de compra para % es S/ % (tu subtotal actual es S/ %).',
            v_zone_name, v_min_order_amount, v_subtotal;
    END IF;

    IF v_free_delivery_min > 0 AND v_subtotal >= v_free_delivery_min THEN
        v_delivery_fee := 0.00;
    END IF;

    v_tax := ROUND(v_subtotal * (0.18 / 1.18), 2);
    v_total := ROUND(v_subtotal + v_delivery_fee, 2);

    IF p_payment_method = 'credit_30_days' AND v_total > v_cust_credit_limit THEN
        RAISE EXCEPTION 'El total del pedido (S/ %) excede tu línea de crédito aprobada (S/ %).',
            v_total, v_cust_credit_limit;
    END IF;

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
        'order_number', v_order_number,
        'delivery_id', v_delivery_id,
        'payment_id', v_payment_id,
        'subtotal', v_subtotal,
        'delivery_fee', v_delivery_fee,
        'total', v_total,
        'change_given', v_change,
        'created_at', v_created_at,
        'items', v_response_items
    );
END;
$$;

REVOKE ALL ON FUNCTION public.process_pos_sale(UUID, TEXT, TEXT, JSONB, TEXT, NUMERIC, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_pos_sale(UUID, TEXT, TEXT, JSONB, TEXT, NUMERIC, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.create_delivery_order(TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, TEXT, NUMERIC, JSONB, BOOLEAN, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_delivery_order(TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, TEXT, NUMERIC, JSONB, BOOLEAN, TEXT, TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
