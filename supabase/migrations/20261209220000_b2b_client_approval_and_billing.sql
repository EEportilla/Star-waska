-- ==============================================================================
-- STARWASKA - PARTE 1: APROBACIÓN COMERCIAL B2B, FICHA FISCAL Y FACTURACIÓN AUTO
-- Migración incremental e idempotente (PostgreSQL / Supabase)
-- ==============================================================================

-- 1. EXTENDER public.profiles CON APROBACIÓN COMERCIAL Y DATOS B2B
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS can_order BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS document_type TEXT,
    ADD COLUMN IF NOT EXISTS document_number TEXT,
    ADD COLUMN IF NOT EXISTS company_name TEXT,
    ADD COLUMN IF NOT EXISTS business_type TEXT,
    ADD COLUMN IF NOT EXISTS default_address TEXT,
    ADD COLUMN IF NOT EXISTS default_district TEXT,
    ADD COLUMN IF NOT EXISTS credit_enabled BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS credit_limit NUMERIC(10,2) NOT NULL DEFAULT 0;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_document_type_check') THEN
        ALTER TABLE public.profiles
            ADD CONSTRAINT profiles_document_type_check
            CHECK (document_type IS NULL OR document_type IN ('dni', 'ruc'));
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_credit_limit_check') THEN
        ALTER TABLE public.profiles
            ADD CONSTRAINT profiles_credit_limit_check
            CHECK (credit_limit >= 0);
    END IF;
END $$;

-- Garantizar que el personal interno existente quede habilitado para operar
UPDATE public.profiles
SET can_order = true
WHERE role IN ('admin', 'cashier', 'driver')
  AND can_order = false;

-- 2. TRIGGER ANTI-ESCALACIÓN EN public.profiles (ningún cliente puede auto-aprobarse ni darse crédito)
CREATE OR REPLACE FUNCTION public.prevent_profile_self_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    -- Permitir mutaciones desde service_role / migraciones (auth.uid() IS NULL) o admin activo
    IF auth.uid() IS NULL OR public.is_staff_role(ARRAY['admin']) THEN
        RETURN NEW;
    END IF;

    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.is_active IS DISTINCT FROM OLD.is_active
       OR NEW.can_order IS DISTINCT FROM OLD.can_order
       OR NEW.credit_enabled IS DISTINCT FROM OLD.credit_enabled
       OR NEW.credit_limit IS DISTINCT FROM OLD.credit_limit THEN
        RAISE EXCEPTION 'Acceso denegado: solo un administrador puede modificar rol, estado, aprobación comercial o línea de crédito.';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_self_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_self_escalation
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_self_escalation();

-- Actualizar handle_new_user() para copiar metadatos B2B no privilegiados y forzar can_order = false
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_doc_type TEXT;
BEGIN
    v_doc_type := NULLIF(LOWER(TRIM(COALESCE(NEW.raw_user_meta_data->>'document_type', ''))), '');
    IF v_doc_type NOT IN ('dni', 'ruc') THEN
        v_doc_type := NULL;
    END IF;

    INSERT INTO public.profiles (
        id, full_name, phone, role, is_active, can_order,
        document_type, document_number, company_name, business_type,
        default_address, default_district, credit_enabled, credit_limit,
        created_at, updated_at
    )
    VALUES (
        NEW.id,
        COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), 'Usuario StarWaska'),
        NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), ''),
        'customer',
        true,
        false,
        v_doc_type,
        NULLIF(TRIM(NEW.raw_user_meta_data->>'document_number'), ''),
        NULLIF(TRIM(NEW.raw_user_meta_data->>'company_name'), ''),
        NULLIF(TRIM(NEW.raw_user_meta_data->>'business_type'), ''),
        NULLIF(TRIM(NEW.raw_user_meta_data->>'default_address'), ''),
        NULLIF(TRIM(NEW.raw_user_meta_data->>'default_district'), ''),
        false,
        0,
        now(),
        now()
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;

-- 3. INTERRUPTOR GLOBAL DE APROBACIÓN EN public.store_settings
ALTER TABLE public.store_settings
    ADD COLUMN IF NOT EXISTS require_client_approval BOOLEAN NOT NULL DEFAULT true;

-- 4. SECUENCIA PARA COMPROBANTES AUTOMÁTICOS DE DELIVERY
CREATE SEQUENCE IF NOT EXISTS public.delivery_receipt_seq START 1;

-- 5. RLS EN public.receipts PARA QUE EL CLIENTE PUEDA VER SOLO SUS PROPIOS COMPROBANTES
DROP POLICY IF EXISTS "receipts_select_own_orders" ON public.receipts;
CREATE POLICY "receipts_select_own_orders"
ON public.receipts FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.orders o
        WHERE o.id = receipts.order_id
          AND o.customer_id = auth.uid()
    )
);

-- 6. ACTUALIZAR create_delivery_order (validación can_order + crédito 30 días aprobado)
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

    -- Gate de aprobación comercial B2B (cuando está activo en Configuración)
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

-- 7. ACTUALIZAR update_delivery_status PARA EMITIR BOLETA / FACTURA AUTOMÁTICA AL ENTREGAR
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
    v_order RECORD;
    v_current_driver_id UUID;
    v_recipient_name TEXT;
    v_effective_driver_id UUID;
    v_item RECORD;
    v_current_stock INT;
    v_final_stock INT;
    v_updated_at TIMESTAMPTZ;
    v_receipt_type TEXT;
    v_receipt_prefix TEXT;
    v_receipt_number TEXT;
    v_lima_date TEXT;
    v_customer_doc TEXT;
    v_customer_name TEXT;
    v_payment_method TEXT := 'cash';
    v_payment_amount NUMERIC(10,2) := 0;
    v_payment_change NUMERIC(10,2) := 0;
    v_cust_doc_type TEXT := NULL;
    v_cust_doc_number TEXT := NULL;
    v_cust_company_name TEXT := NULL;
    v_cust_full_name TEXT := NULL;
    v_snapshot_items JSONB;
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

    SELECT id, status, order_type, order_number, customer_id, subtotal, delivery_fee, total, notes
    INTO v_order
    FROM public.orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND OR v_order.order_type <> 'delivery' THEN
        RAISE EXCEPTION 'Orden de delivery no encontrada.';
    END IF;

    SELECT driver_id, recipient_name
    INTO v_current_driver_id, v_recipient_name
    FROM public.deliveries
    WHERE order_id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Registro de despacho no encontrado para la orden %.', v_order.order_number;
    END IF;

    IF v_order.status = 'cancelled' THEN
        RAISE EXCEPTION 'La orden % ya fue cancelada previamente.', v_order.order_number;
    END IF;

    IF v_order.status = 'delivered' THEN
        RAISE EXCEPTION 'La orden % ya fue entregada y no puede modificarse.', v_order.order_number;
    END IF;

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
            (v_order.status = 'preparing' AND p_status = 'in_transit')
            OR (v_order.status = 'in_transit' AND p_status = 'delivered')
        ) THEN
            RAISE EXCEPTION 'Transición de estado no permitida para repartidor (% -> %).', v_order.status, p_status;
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

        -- Emitir Boleta o Factura automática si aún no existe comprobante
        IF NOT EXISTS (SELECT 1 FROM public.receipts WHERE order_id = p_order_id) THEN
            SELECT payment_method, amount_paid, change_given
            INTO v_payment_method, v_payment_amount, v_payment_change
            FROM public.payments
            WHERE order_id = p_order_id
            LIMIT 1;

            IF v_order.customer_id IS NOT NULL THEN
                SELECT document_type, document_number, company_name, full_name
                INTO v_cust_doc_type, v_cust_doc_number, v_cust_company_name, v_cust_full_name
                FROM public.profiles
                WHERE id = v_order.customer_id;
            END IF;

            IF COALESCE(v_order.notes, '') LIKE '[FACTURA B2B] RUC:%' THEN
                v_receipt_type := 'factura';
                v_receipt_prefix := 'FAC';
                v_customer_doc := substring(v_order.notes FROM '\[FACTURA B2B\] RUC: ([0-9]{11})');
                v_customer_name := NULLIF(TRIM(split_part(substring(v_order.notes FROM '\[FACTURA B2B\] RUC: [0-9]{11} - (.*)'), ' | ', 1)), '');
            ELSIF v_cust_doc_type = 'ruc' AND COALESCE(v_cust_doc_number, '') ~ '^[0-9]{11}$' THEN
                v_receipt_type := 'factura';
                v_receipt_prefix := 'FAC';
                v_customer_doc := v_cust_doc_number;
                v_customer_name := COALESCE(NULLIF(TRIM(v_cust_company_name), ''), v_cust_full_name);
            ELSE
                v_receipt_type := 'boleta';
                v_receipt_prefix := 'BOL';
                v_customer_doc := NULLIF(TRIM(COALESCE(v_cust_doc_number, '')), '');
                v_customer_name := COALESCE(NULLIF(TRIM(v_recipient_name), ''), v_cust_full_name, 'Cliente Delivery');
            END IF;

            v_lima_date := to_char(timezone('America/Lima'::text, now()), 'YYYYMMDD');
            v_receipt_number := v_receipt_prefix || '-' || v_lima_date || '-D' || LPAD(nextval('public.delivery_receipt_seq')::TEXT, 5, '0');

            SELECT COALESCE(
                jsonb_agg(
                    jsonb_build_object(
                        'name', COALESCE(pr.name, 'Producto'),
                        'quantity', oi.quantity,
                        'unit_price', oi.unit_price,
                        'subtotal', oi.subtotal
                    )
                    ORDER BY oi.id
                ),
                '[]'::jsonb
            )
            INTO v_snapshot_items
            FROM public.order_items oi
            LEFT JOIN public.products pr ON pr.id = oi.product_id
            WHERE oi.order_id = p_order_id;

            INSERT INTO public.receipts (
                order_id, receipt_number, receipt_type, customer_doc, customer_name, snapshot_data, issued_at
            ) VALUES (
                p_order_id,
                v_receipt_number,
                v_receipt_type,
                v_customer_doc,
                COALESCE(v_customer_name, 'Cliente Delivery'),
                jsonb_build_object(
                    'order_number', v_order.order_number,
                    'subtotal', v_order.subtotal,
                    'delivery_fee', v_order.delivery_fee,
                    'total', v_order.total,
                    'payment_method', COALESCE(v_payment_method, 'cash'),
                    'amount_paid', COALESCE(v_payment_amount, v_order.total),
                    'change_given', COALESCE(v_payment_change, 0),
                    'items', v_snapshot_items
                ),
                now()
            );
        END IF;
    END IF;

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
                    FORMAT('Reversión de stock por cancelación de %s', v_order.order_number),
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

REVOKE ALL ON FUNCTION public.update_delivery_status(UUID, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_delivery_status(UUID, TEXT, UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';
