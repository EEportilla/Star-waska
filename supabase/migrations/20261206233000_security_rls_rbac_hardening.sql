-- ==============================================================================
-- STARWASKA - MIGRACIÓN INCREMENTAL DE SEGURIDAD: RLS, RBAC, RPC POS & TIMESTAMPTZ
-- Archivo: supabase/migrations/20261206233000_security_rls_rbac_hardening.sql
-- Idempotente y segura para promover de Local -> Producción
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. FUNCIONES HELPER RBAC (SECURITY DEFINER CON search_path FIJO)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT role
    FROM public.profiles
    WHERE id = auth.uid()
      AND is_active = true
    LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_my_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated, anon;

CREATE OR REPLACE FUNCTION public.is_staff_role(allowed_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT COALESCE(public.get_my_role() = ANY(allowed_roles), false);
$$;

REVOKE ALL ON FUNCTION public.is_staff_role(TEXT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_staff_role(TEXT[]) TO authenticated, anon;

-- ------------------------------------------------------------------------------
-- 2. ENDURECIMIENTO DE public.profiles Y TRIGGER handle_new_user()
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Perfiles legibles por todos" ON public.profiles;
DROP POLICY IF EXISTS "Usuarios pueden actualizar su propio perfil" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_self_or_staff" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_self_safe" ON public.profiles;
DROP POLICY IF EXISTS "profiles_admin_all" ON public.profiles;

-- Solo usuarios autenticados pueden leer su propio perfil; admin/cashier pueden leer perfiles operativos
CREATE POLICY "profiles_select_self_or_staff"
ON public.profiles FOR SELECT
TO authenticated
USING (
    auth.uid() = id
    OR public.is_staff_role(ARRAY['admin', 'cashier'])
);

-- Un usuario autenticado activo solo puede editar su propio perfil SIN cambiar role ni is_active
CREATE POLICY "profiles_update_self_safe"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id AND public.get_my_role() IS NOT NULL)
WITH CHECK (
    auth.uid() = id
    AND role = public.get_my_role()
    AND is_active = true
);

-- El administrador activo tiene control total sobre perfiles
CREATE POLICY "profiles_admin_all"
ON public.profiles FOR ALL
TO authenticated
USING (public.is_staff_role(ARRAY['admin']))
WITH CHECK (public.is_staff_role(ARRAY['admin']));

-- Trigger blindado: siempre asigna role = 'customer' en nuevos registros (ignora raw_user_meta_data->>'role')
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, phone, role, is_active, created_at, updated_at)
    VALUES (
        NEW.id,
        COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), 'Usuario StarWaska'),
        NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), ''),
        'customer',
        true,
        now(),
        now()
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ------------------------------------------------------------------------------
-- 3. ACTIVAR RLS Y POLÍTICAS RBAC EN LAS 8 TABLAS CORE RESTANTES
-- ------------------------------------------------------------------------------

-- 3.1 CATEGORIES
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "categories_select_public_or_staff" ON public.categories;
DROP POLICY IF EXISTS "categories_admin_write" ON public.categories;

CREATE POLICY "categories_select_public_or_staff"
ON public.categories FOR SELECT
TO anon, authenticated
USING (
    is_active = true
    OR public.is_staff_role(ARRAY['admin', 'cashier'])
);

CREATE POLICY "categories_admin_write"
ON public.categories FOR ALL
TO authenticated
USING (public.is_staff_role(ARRAY['admin']))
WITH CHECK (public.is_staff_role(ARRAY['admin']));

-- 3.2 PRODUCTS (protección de cost_price frente a anon + RLS estricto)
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "products_select_public_or_staff" ON public.products;
DROP POLICY IF EXISTS "products_admin_write" ON public.products;

CREATE POLICY "products_select_public_or_staff"
ON public.products FOR SELECT
TO anon, authenticated
USING (
    is_active = true
    OR public.is_staff_role(ARRAY['admin', 'cashier'])
);

CREATE POLICY "products_admin_write"
ON public.products FOR ALL
TO authenticated
USING (public.is_staff_role(ARRAY['admin']))
WITH CHECK (public.is_staff_role(ARRAY['admin']));

-- Revocar acceso de lectura a cost_price para visitantes anónimos
REVOKE SELECT ON public.products FROM anon;
GRANT SELECT (
    id, category_id, name, barcode, description, price,
    current_stock, min_stock_alert, image_url, is_active,
    created_at, updated_at
) ON public.products TO anon;

-- 3.3 ORDERS
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "orders_select_policy" ON public.orders;
DROP POLICY IF EXISTS "orders_insert_policy" ON public.orders;
DROP POLICY IF EXISTS "orders_update_staff" ON public.orders;
DROP POLICY IF EXISTS "orders_delete_admin" ON public.orders;

CREATE POLICY "orders_select_policy"
ON public.orders FOR SELECT
TO authenticated
USING (
    customer_id = auth.uid()
    OR public.is_staff_role(ARRAY['admin', 'cashier', 'driver'])
);

CREATE POLICY "orders_insert_policy"
ON public.orders FOR INSERT
TO authenticated
WITH CHECK (
    public.is_staff_role(ARRAY['admin', 'cashier'])
    OR (
        customer_id = auth.uid()
        AND order_type = 'delivery'
        AND status = 'pending'
        AND cashier_id IS NULL
    )
);

CREATE POLICY "orders_update_staff"
ON public.orders FOR UPDATE
TO authenticated
USING (
    public.is_staff_role(ARRAY['admin', 'cashier'])
    OR (public.is_staff_role(ARRAY['driver']) AND order_type = 'delivery')
)
WITH CHECK (
    public.is_staff_role(ARRAY['admin', 'cashier'])
    OR (public.is_staff_role(ARRAY['driver']) AND order_type = 'delivery')
);

CREATE POLICY "orders_delete_admin"
ON public.orders FOR DELETE
TO authenticated
USING (public.is_staff_role(ARRAY['admin']));

-- 3.4 ORDER_ITEMS
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "order_items_select_policy" ON public.order_items;
DROP POLICY IF EXISTS "order_items_insert_policy" ON public.order_items;
DROP POLICY IF EXISTS "order_items_admin_write" ON public.order_items;

CREATE POLICY "order_items_select_policy"
ON public.order_items FOR SELECT
TO authenticated
USING (
    public.is_staff_role(ARRAY['admin', 'cashier', 'driver'])
    OR EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.id = order_items.order_id
          AND o.customer_id = auth.uid()
    )
);

CREATE POLICY "order_items_insert_policy"
ON public.order_items FOR INSERT
TO authenticated
WITH CHECK (
    public.is_staff_role(ARRAY['admin', 'cashier'])
    OR EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.id = order_items.order_id
          AND o.customer_id = auth.uid()
          AND o.order_type = 'delivery'
    )
);

CREATE POLICY "order_items_admin_write"
ON public.order_items FOR UPDATE
TO authenticated
USING (public.is_staff_role(ARRAY['admin']))
WITH CHECK (public.is_staff_role(ARRAY['admin']));

-- 3.5 PAYMENTS
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "payments_select_policy" ON public.payments;
DROP POLICY IF EXISTS "payments_insert_policy" ON public.payments;
DROP POLICY IF EXISTS "payments_update_staff" ON public.payments;

CREATE POLICY "payments_select_policy"
ON public.payments FOR SELECT
TO authenticated
USING (
    public.is_staff_role(ARRAY['admin', 'cashier', 'driver'])
    OR EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.id = payments.order_id
          AND o.customer_id = auth.uid()
    )
);

CREATE POLICY "payments_insert_policy"
ON public.payments FOR INSERT
TO authenticated
WITH CHECK (
    public.is_staff_role(ARRAY['admin', 'cashier'])
    OR (
        status = 'pending'
        AND EXISTS (
            SELECT 1 FROM public.orders o
            WHERE o.id = payments.order_id
              AND o.customer_id = auth.uid()
              AND o.order_type = 'delivery'
        )
    )
);

CREATE POLICY "payments_update_staff"
ON public.payments FOR UPDATE
TO authenticated
USING (public.is_staff_role(ARRAY['admin', 'cashier']))
WITH CHECK (public.is_staff_role(ARRAY['admin', 'cashier']));

-- 3.6 DELIVERIES (PII y coordenadas GPS protegidas contra anon)
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "deliveries_select_policy" ON public.deliveries;
DROP POLICY IF EXISTS "deliveries_insert_policy" ON public.deliveries;
DROP POLICY IF EXISTS "deliveries_update_staff" ON public.deliveries;

CREATE POLICY "deliveries_select_policy"
ON public.deliveries FOR SELECT
TO authenticated
USING (
    driver_id = auth.uid()
    OR public.is_staff_role(ARRAY['admin', 'cashier', 'driver'])
    OR EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.id = deliveries.order_id
          AND o.customer_id = auth.uid()
    )
);

CREATE POLICY "deliveries_insert_policy"
ON public.deliveries FOR INSERT
TO authenticated
WITH CHECK (
    public.is_staff_role(ARRAY['admin', 'cashier'])
    OR EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.id = deliveries.order_id
          AND o.customer_id = auth.uid()
          AND o.order_type = 'delivery'
    )
);

CREATE POLICY "deliveries_update_staff"
ON public.deliveries FOR UPDATE
TO authenticated
USING (public.is_staff_role(ARRAY['admin', 'cashier', 'driver']))
WITH CHECK (public.is_staff_role(ARRAY['admin', 'cashier', 'driver']));

-- 3.7 INVENTORY_KARDEX (Libro contable append-only; sin UPDATE ni DELETE)
ALTER TABLE public.inventory_kardex ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "kardex_select_staff" ON public.inventory_kardex;
DROP POLICY IF EXISTS "kardex_insert_staff" ON public.inventory_kardex;

CREATE POLICY "kardex_select_staff"
ON public.inventory_kardex FOR SELECT
TO authenticated
USING (public.is_staff_role(ARRAY['admin', 'cashier']));

CREATE POLICY "kardex_insert_staff"
ON public.inventory_kardex FOR INSERT
TO authenticated
WITH CHECK (public.is_staff_role(ARRAY['admin', 'cashier']));

-- 3.8 RECEIPTS (Comprobantes inmutables; protegidos contra anon)
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "receipts_select_policy" ON public.receipts;
DROP POLICY IF EXISTS "receipts_insert_staff" ON public.receipts;

CREATE POLICY "receipts_select_policy"
ON public.receipts FOR SELECT
TO authenticated
USING (
    public.is_staff_role(ARRAY['admin', 'cashier'])
    OR EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.id = receipts.order_id
          AND o.customer_id = auth.uid()
    )
);

CREATE POLICY "receipts_insert_staff"
ON public.receipts FOR INSERT
TO authenticated
WITH CHECK (public.is_staff_role(ARRAY['admin', 'cashier']));

-- ------------------------------------------------------------------------------
-- 4. CORRECCIÓN DE TIMESTAMPTZ (ELIMINAR DOBLE DESPLAZAMIENTO -5H), CONSTRAINTS E ÍNDICES
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.profiles ALTER COLUMN updated_at SET DEFAULT now();
ALTER TABLE public.categories ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.products ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.products ALTER COLUMN updated_at SET DEFAULT now();
ALTER TABLE public.orders ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.orders ALTER COLUMN updated_at SET DEFAULT now();
ALTER TABLE public.payments ALTER COLUMN paid_at SET DEFAULT now();
ALTER TABLE public.deliveries ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.inventory_kardex ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE public.receipts ALTER COLUMN issued_at SET DEFAULT now();

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_amounts_non_negative') THEN
        ALTER TABLE public.orders
        ADD CONSTRAINT orders_amounts_non_negative
        CHECK (subtotal >= 0 AND tax >= 0 AND discount >= 0 AND delivery_fee >= 0 AND total >= 0);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_kardex_created_at ON public.inventory_kardex(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_kardex_order_id ON public.inventory_kardex(order_id);
CREATE INDEX IF NOT EXISTS idx_receipts_issued_at ON public.receipts(issued_at DESC);

-- ------------------------------------------------------------------------------
-- 5. SECUENCIAS Y BLINDAJE DE RPC process_pos_sale (ACID + RBAC + ANTI PRICE TAMPERING)
-- ------------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS public.pos_order_seq START 1;
CREATE SEQUENCE IF NOT EXISTS public.pos_receipt_seq START 1;

CREATE OR REPLACE FUNCTION public.process_pos_sale(
    p_cashier_id UUID,
    p_customer_name TEXT,
    p_customer_doc TEXT,
    p_items JSONB,
    p_payment_method TEXT,
    p_amount_paid NUMERIC,
    p_receipt_type TEXT DEFAULT 'ticket'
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
    v_item RECORD;
    v_current_stock INT;
    v_final_stock INT;
    v_product_price NUMERIC(10,2);
    v_product_name TEXT;
    v_item_subtotal NUMERIC(10,2);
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

    IF p_payment_method IS NULL OR p_payment_method NOT IN ('cash', 'yape', 'plin', 'card') THEN
        RAISE EXCEPTION 'Método de pago no válido: %', COALESCE(p_payment_method, 'NULL');
    END IF;

    IF p_receipt_type IS NULL OR p_receipt_type NOT IN ('ticket', 'boleta', 'factura') THEN
        RAISE EXCEPTION 'Tipo de comprobante no válido: %', COALESCE(p_receipt_type, 'NULL');
    END IF;

    IF p_amount_paid IS NULL OR p_amount_paid < 0 THEN
        RAISE EXCEPTION 'El monto pagado debe ser mayor o igual a cero.';
    END IF;

    -- 3. Generación determinística de correlativos usando fecha local de Lima y secuencias
    v_lima_date := to_char(timezone('America/Lima'::text, now()), 'YYYYMMDD');
    v_receipt_prefix := CASE p_receipt_type
        WHEN 'boleta' THEN 'BOL'
        WHEN 'factura' THEN 'FAC'
        ELSE 'TKT'
    END;

    v_order_number := 'ORD-' || v_lima_date || '-' || LPAD(nextval('public.pos_order_seq')::TEXT, 6, '0');
    v_receipt_number := v_receipt_prefix || '-' || v_lima_date || '-' || LPAD(nextval('public.pos_receipt_seq')::TEXT, 6, '0');

    INSERT INTO public.orders (
        order_number, cashier_id, order_type, status, subtotal, tax, discount, delivery_fee, total
    ) VALUES (
        v_order_number, v_caller_id, 'pos', 'delivered', 0, 0, 0, 0, 0
    ) RETURNING id INTO v_order_id;

    -- 4. Agrupar y ordenar por product_id antes de FOR UPDATE para prevenir deadlocks y duplicados
    FOR v_item IN
        SELECT
            product_id,
            SUM(quantity)::INT AS quantity,
            BOOL_OR(quantity IS NULL OR quantity <= 0) AS has_invalid_qty
        FROM jsonb_to_recordset(p_items) AS x(product_id UUID, quantity INT, unit_price NUMERIC)
        GROUP BY product_id
        ORDER BY product_id
    LOOP
        IF v_item.product_id IS NULL OR v_item.has_invalid_qty OR v_item.quantity IS NULL OR v_item.quantity <= 0 THEN
            RAISE EXCEPTION 'Cantidad o producto inválido en el detalle de venta.';
        END IF;

        SELECT current_stock, price, name
        INTO v_current_stock, v_product_price, v_product_name
        FROM public.products
        WHERE id = v_item.product_id
          AND is_active = true
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Producto % no encontrado o inactivo.', v_item.product_id;
        END IF;

        IF v_current_stock < v_item.quantity THEN
            RAISE EXCEPTION 'Stock insuficiente para %. Disponible: %, Solicitado: %',
                v_product_name, v_current_stock, v_item.quantity;
        END IF;

        -- Precio autoritativo tomado SIEMPRE de public.products (anti price tampering)
        v_final_stock := v_current_stock - v_item.quantity;
        v_item_subtotal := ROUND(v_item.quantity * v_product_price, 2);
        v_subtotal := v_subtotal + v_item_subtotal;

        UPDATE public.products
        SET current_stock = v_final_stock,
            updated_at = now()
        WHERE id = v_item.product_id;

        INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, subtotal)
        VALUES (v_order_id, v_item.product_id, v_item.quantity, v_product_price, v_item_subtotal);

        INSERT INTO public.inventory_kardex (
            product_id, order_id, movement_type, quantity, previous_stock, final_stock, created_by, notes
        ) VALUES (
            v_item.product_id, v_order_id, 'sale_pos', -v_item.quantity, v_current_stock, v_final_stock, v_caller_id, 'Venta rápida en POS'
        );

        v_snapshot_items := v_snapshot_items || jsonb_build_array(
            jsonb_build_object(
                'product_id', v_item.product_id,
                'product_name', v_product_name,
                'quantity', v_item.quantity,
                'unit_price', v_product_price,
                'subtotal', v_item_subtotal
            )
        );
    END LOOP;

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

REVOKE ALL ON FUNCTION public.process_pos_sale(UUID, TEXT, TEXT, JSONB, TEXT, NUMERIC, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_pos_sale(UUID, TEXT, TEXT, JSONB, TEXT, NUMERIC, TEXT) TO authenticated;

-- Recargar caché de esquema en PostgREST
NOTIFY pgrst, 'reload schema';
