-- ==============================================================================
-- STARWASKA - ESQUEMA DE BASE DE DATOS TRANSACCIONAL (POSTGRESQL / SUPABASE)
-- ==============================================================================

-- 1. Habilitar extensiones necesarias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. TABLA: PROFILES (Extensión de auth.users con roles RBAC)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    phone TEXT,
    role TEXT NOT NULL CHECK (role IN ('admin', 'cashier', 'driver', 'customer')) DEFAULT 'customer',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Lima'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Lima'::text, now())
);

-- 3. TABLA: CATEGORIES (Categorías de bebidas y botanas)
CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    icon TEXT,
    display_order INT DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Lima'::text, now())
);

-- 4. TABLA: PRODUCTS (Catálogo centralizado de bebidas y botanas)
CREATE TABLE IF NOT EXISTS public.products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    barcode TEXT UNIQUE,
    description TEXT,
    price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    cost_price NUMERIC(10,2) DEFAULT 0 CHECK (cost_price >= 0),
    current_stock INT NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
    min_stock_alert INT NOT NULL DEFAULT 5 CHECK (min_stock_alert >= 0),
    image_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Lima'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Lima'::text, now())
);

-- Índices de búsqueda para mostrador POS y catálogo
CREATE INDEX IF NOT EXISTS idx_products_barcode ON public.products(barcode);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_name ON public.products USING gin(to_tsvector('spanish', name));

-- 5. TABLA: ORDERS (Órdenes de Venta Mostrador y Delivery)
CREATE TABLE IF NOT EXISTS public.orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_number TEXT NOT NULL UNIQUE,
    customer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    cashier_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    order_type TEXT NOT NULL CHECK (order_type IN ('pos', 'delivery')),
    status TEXT NOT NULL CHECK (status IN ('pending', 'preparing', 'in_transit', 'delivered', 'cancelled')) DEFAULT 'pending',
    subtotal NUMERIC(10,2) NOT NULL DEFAULT 0,
    tax NUMERIC(10,2) NOT NULL DEFAULT 0,
    discount NUMERIC(10,2) NOT NULL DEFAULT 0,
    delivery_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
    total NUMERIC(10,2) NOT NULL DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Lima'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Lima'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_type ON public.orders(order_type);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at);

-- 6. TABLA: ORDER_ITEMS (Detalle de productos por orden)
CREATE TABLE IF NOT EXISTS public.order_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
    quantity INT NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(10,2) NOT NULL CHECK (unit_price >= 0),
    subtotal NUMERIC(10,2) NOT NULL CHECK (subtotal >= 0)
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);

-- 7. TABLA: PAYMENTS (Registro de Cobros)
CREATE TABLE IF NOT EXISTS public.payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
    payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'yape', 'plin', 'card')),
    amount_paid NUMERIC(10,2) NOT NULL CHECK (amount_paid >= 0),
    change_given NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (change_given >= 0),
    transaction_reference TEXT,
    status TEXT NOT NULL CHECK (status IN ('completed', 'pending', 'failed')) DEFAULT 'completed',
    paid_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Lima'::text, now())
);

-- 8. TABLA: DELIVERIES (Logística y Despacho en Vivo)
CREATE TABLE IF NOT EXISTS public.deliveries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
    driver_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    recipient_name TEXT NOT NULL,
    recipient_phone TEXT NOT NULL,
    delivery_address TEXT NOT NULL,
    latitude NUMERIC(10,8),
    longitude NUMERIC(11,8),
    delivery_notes TEXT,
    status TEXT NOT NULL CHECK (status IN ('pending', 'preparing', 'in_transit', 'delivered', 'cancelled')) DEFAULT 'pending',
    assigned_at TIMESTAMPTZ,
    picked_up_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Lima'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_deliveries_driver ON public.deliveries(driver_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_status ON public.deliveries(status);

-- 9. TABLA: INVENTORY_KARDEX (Control y Auditoría de Movimientos de Stock)
CREATE TABLE IF NOT EXISTS public.inventory_kardex (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
    order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
    movement_type TEXT NOT NULL CHECK (movement_type IN ('sale_pos', 'sale_delivery', 'restock', 'adjustment', 'cancellation')),
    quantity INT NOT NULL, -- Negativo para salidas, positivo para entradas
    previous_stock INT NOT NULL,
    final_stock INT NOT NULL,
    notes TEXT,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Lima'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_kardex_product ON public.inventory_kardex(product_id);

-- 10. TABLA: RECEIPTS (Comprobantes / Tickets de Venta)
CREATE TABLE IF NOT EXISTS public.receipts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
    receipt_number TEXT NOT NULL UNIQUE,
    receipt_type TEXT NOT NULL CHECK (receipt_type IN ('ticket', 'boleta', 'factura')) DEFAULT 'ticket',
    customer_doc TEXT,
    customer_name TEXT,
    snapshot_data JSONB NOT NULL,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Lima'::text, now())
);

-- ==============================================================================
-- PROCEDIMIENTOS ALMACENADOS (RPC) TRANSACCIONALES
-- ==============================================================================

-- Función RPC para procesamiento atómico de ventas en POS
CREATE OR REPLACE FUNCTION public.process_pos_sale(
    p_cashier_id UUID,
    p_customer_name TEXT,
    p_customer_doc TEXT,
    p_items JSONB, -- Array de { product_id: UUID, quantity: INT, unit_price: NUMERIC }
    p_payment_method TEXT,
    p_amount_paid NUMERIC,
    p_receipt_type TEXT DEFAULT 'ticket'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_order_id UUID;
    v_order_number TEXT;
    v_receipt_number TEXT;
    v_subtotal NUMERIC(10,2) := 0;
    v_total NUMERIC(10,2) := 0;
    v_change NUMERIC(10,2) := 0;
    v_item RECORD;
    v_current_stock INT;
    v_final_stock INT;
    v_product_price NUMERIC(10,2);
    v_item_subtotal NUMERIC(10,2);
BEGIN
    -- 1. Generar códigos únicos de orden y ticket
    v_order_number := 'ORD-' || to_char(now(), 'YYYYMMDD') || '-' || LPAD(FLOOR(random() * 10000)::TEXT, 4, '0');
    v_receipt_number := 'TKT-' || to_char(now(), 'YYYYMMDD') || '-' || LPAD(FLOOR(random() * 10000)::TEXT, 4, '0');

    -- 2. Crear la orden de tipo POS inicialmente en 0
    INSERT INTO public.orders (
        order_number, cashier_id, order_type, status, subtotal, tax, discount, delivery_fee, total
    ) VALUES (
        v_order_number, p_cashier_id, 'pos', 'delivered', 0, 0, 0, 0, 0
    ) RETURNING id INTO v_order_id;

    -- 3. Iterar por cada producto, bloquear fila para evitar concurrencia y descontar stock
    FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(product_id UUID, quantity INT, unit_price NUMERIC)
    LOOP
        -- Bloqueo FOR UPDATE
        SELECT current_stock, price INTO v_current_stock, v_product_price
        FROM public.products
        WHERE id = v_item.product_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Producto % no encontrado.', v_item.product_id;
        END IF;

        IF v_current_stock < v_item.quantity THEN
            RAISE EXCEPTION 'Stock insuficiente para el producto %. Disponible: %, Solicitado: %', 
                v_item.product_id, v_current_stock, v_item.quantity;
        END IF;

        v_final_stock := v_current_stock - v_item.quantity;
        v_item_subtotal := v_item.quantity * v_item.unit_price;
        v_subtotal := v_subtotal + v_item_subtotal;

        -- Actualizar stock
        UPDATE public.products
        SET current_stock = v_final_stock,
            updated_at = timezone('America/Lima'::text, now())
        WHERE id = v_item.product_id;

        -- Insertar item de orden
        INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, subtotal)
        VALUES (v_order_id, v_item.product_id, v_item.quantity, v_item.unit_price, v_item_subtotal);

        -- Registrar en Kardex
        INSERT INTO public.inventory_kardex (
            product_id, order_id, movement_type, quantity, previous_stock, final_stock, created_by, notes
        ) VALUES (
            v_item.product_id, v_order_id, 'sale_pos', -v_item.quantity, v_current_stock, v_final_stock, p_cashier_id, 'Venta rápida en POS'
        );
    END LOOP;

    v_total := v_subtotal;
    v_change := GREATEST(0, p_amount_paid - v_total);

    -- 4. Actualizar totales de la orden
    UPDATE public.orders
    SET subtotal = v_subtotal,
        total = v_total
    WHERE id = v_order_id;

    -- 5. Registrar Pago
    INSERT INTO public.payments (
        order_id, payment_method, amount_paid, change_given, status
    ) VALUES (
        v_order_id, p_payment_method, p_amount_paid, v_change, 'completed'
    );

    -- 6. Generar Comprobante (Receipt)
    INSERT INTO public.receipts (
        order_id, receipt_number, receipt_type, customer_doc, customer_name, snapshot_data
    ) VALUES (
        v_order_id,
        v_receipt_number,
        p_receipt_type,
        p_customer_doc,
        COALESCE(p_customer_name, 'Cliente Mostrador'),
        jsonb_build_object(
            'order_number', v_order_number,
            'items', p_items,
            'subtotal', v_subtotal,
            'total', v_total,
            'payment_method', p_payment_method,
            'amount_paid', p_amount_paid,
            'change_given', v_change
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'order_id', v_order_id,
        'order_number', v_order_number,
        'receipt_number', v_receipt_number,
        'total', v_total,
        'change_given', v_change
    );
END;
$$;
