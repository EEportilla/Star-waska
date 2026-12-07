-- ==============================================================================
-- STARWASKA - SEMILLA LOCAL DE TRANSACCIONES DEMO (SOLO DESARROLLO / 0 EGRESS)
-- ⚠️ NUNCA ejecutar este archivo en Producción.
-- Genera historial realista (POS + Delivery, Pagos, Comprobantes y Kardex)
-- con fechas dinámicas relativas a now() para poblar Turno, Hoy, Semana y Mes.
-- ==============================================================================

DO $$
DECLARE
    v_admin_id UUID;
    v_cashier_id UUID;
    v_driver_id UUID;
    v_customer_id UUID;

    -- IDs de productos base (desde seed.sql por barcode)
    p_pilsen UUID;
    p_cusquena UUID;
    p_corona UUID;
    p_stella UUID;
    p_pisco UUID;
    p_whisky UUID;
    p_ron UUID;
    p_gin UUID;
    p_chilcano UUID;
    p_coca UUID;
    p_ginger UUID;
    p_lays UUID;
    p_doritos UUID;

    -- IDs de órdenes simuladas
    v_ord UUID;
    v_ts TIMESTAMPTZ;
BEGIN
    -- Idempotencia: si ya existen órdenes de simulación, salir sin duplicar
    IF EXISTS (SELECT 1 FROM public.orders WHERE order_number = 'SIM-POS-001') THEN
        RETURN;
    END IF;

    -- Resolver perfiles locales sembrados en auth_users_seed.sql
    SELECT id INTO v_admin_id FROM auth.users WHERE email = 'admin@starwaska.pe' LIMIT 1;
    SELECT id INTO v_cashier_id FROM auth.users WHERE email = 'cajero@starwaska.pe' LIMIT 1;
    SELECT id INTO v_driver_id FROM auth.users WHERE email = 'repartidor@starwaska.pe' LIMIT 1;
    SELECT id INTO v_customer_id FROM auth.users WHERE email = 'cliente@starwaska.pe' LIMIT 1;

    -- Resolver productos por barcode
    SELECT id INTO p_pilsen FROM public.products WHERE barcode = '7750243000101' LIMIT 1;
    SELECT id INTO p_cusquena FROM public.products WHERE barcode = '7750243000102' LIMIT 1;
    SELECT id INTO p_corona FROM public.products WHERE barcode = '7750243000103' LIMIT 1;
    SELECT id INTO p_stella FROM public.products WHERE barcode = '7750243000104' LIMIT 1;
    SELECT id INTO p_pisco FROM public.products WHERE barcode = '7750243000201' LIMIT 1;
    SELECT id INTO p_whisky FROM public.products WHERE barcode = '7750243000202' LIMIT 1;
    SELECT id INTO p_ron FROM public.products WHERE barcode = '7750243000203' LIMIT 1;
    SELECT id INTO p_gin FROM public.products WHERE barcode = '7750243000204' LIMIT 1;
    SELECT id INTO p_chilcano FROM public.products WHERE barcode = '7750243000301' LIMIT 1;
    SELECT id INTO p_coca FROM public.products WHERE barcode = '7750243000401' LIMIT 1;
    SELECT id INTO p_ginger FROM public.products WHERE barcode = '7750243000402' LIMIT 1;
    SELECT id INTO p_lays FROM public.products WHERE barcode = '7750243000501' LIMIT 1;
    SELECT id INTO p_doritos FROM public.products WHERE barcode = '7750243000502' LIMIT 1;

    -- Verificar que existan todos los productos referenciados
    IF p_pilsen IS NULL OR p_cusquena IS NULL OR p_corona IS NULL OR p_stella IS NULL
       OR p_pisco IS NULL OR p_whisky IS NULL OR p_ron IS NULL OR p_gin IS NULL
       OR p_chilcano IS NULL OR p_coca IS NULL OR p_ginger IS NULL OR p_lays IS NULL
       OR p_doritos IS NULL THEN
        RETURN;
    END IF;

    -- ==========================================================================
    -- 1. VENTAS POS DEL TURNO ACTUAL / HOY (Efectivo con vuelto, Yape, Tarjeta)
    -- ==========================================================================

    -- SIM-POS-001 (hace 18 min — Efectivo con vuelto, Ticket)
    v_ts := now() - interval '18 minutes';
    INSERT INTO public.orders (order_number, cashier_id, order_type, status, subtotal, tax, discount, delivery_fee, total, created_at, updated_at)
    VALUES ('SIM-POS-001', v_cashier_id, 'pos', 'delivered', 73.50, 0, 0, 0, 73.50, v_ts, v_ts)
    RETURNING id INTO v_ord;

    INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, subtotal) VALUES
        (v_ord, p_pilsen, 6, 8.50, 51.00),
        (v_ord, p_coca, 1, 7.50, 7.50),
        (v_ord, p_lays, 1, 8.50, 8.50),
        (v_ord, p_ginger, 1, 6.50, 6.50);

    INSERT INTO public.payments (order_id, payment_method, amount_paid, change_given, status, paid_at)
    VALUES (v_ord, 'cash', 100.00, 26.50, 'completed', v_ts);

    INSERT INTO public.receipts (order_id, receipt_number, receipt_type, customer_name, snapshot_data, issued_at)
    VALUES (
        v_ord, 'TKT-SIM-001', 'ticket', 'Cliente Mostrador',
        jsonb_build_object(
            'order_number', 'SIM-POS-001',
            'total', 73.50,
            'payment_method', 'cash',
            'amount_paid', 100.00,
            'change_given', 26.50,
            'items', jsonb_build_array(
                jsonb_build_object('name', 'Cerveza Pilsen Callao 630ml', 'quantity', 6, 'unit_price', 8.50, 'subtotal', 51.00),
                jsonb_build_object('name', 'Coca Cola Regular 1.5L', 'quantity', 1, 'unit_price', 7.50, 'subtotal', 7.50),
                jsonb_build_object('name', 'Papas Lays Clásicas Familiar 160g', 'quantity', 1, 'unit_price', 8.50, 'subtotal', 8.50),
                jsonb_build_object('name', 'Evervess Ginger Ale 1.5L', 'quantity', 1, 'unit_price', 6.50, 'subtotal', 6.50)
            )
        ),
        v_ts
    );

    -- SIM-POS-002 (hace 35 min — Yape, Boleta)
    v_ts := now() - interval '35 minutes';
    INSERT INTO public.orders (order_number, cashier_id, order_type, status, subtotal, tax, discount, delivery_fee, total, created_at, updated_at)
    VALUES ('SIM-POS-002', v_cashier_id, 'pos', 'delivered', 147.00, 0, 0, 0, 147.00, v_ts, v_ts)
    RETURNING id INTO v_ord;

    INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, subtotal) VALUES
        (v_ord, p_corona, 3, 38.00, 114.00),
        (v_ord, p_chilcano, 2, 12.00, 24.00),
        (v_ord, p_doritos, 1, 9.00, 9.00);

    INSERT INTO public.payments (order_id, payment_method, amount_paid, change_given, transaction_reference, status, paid_at)
    VALUES (v_ord, 'yape', 147.00, 0, 'YAPE-984512', 'completed', v_ts);

    INSERT INTO public.receipts (order_id, receipt_number, receipt_type, customer_doc, customer_name, snapshot_data, issued_at)
    VALUES (
        v_ord, 'BOL-SIM-002', 'boleta', '71234568', 'Luis Ramírez Soto',
        jsonb_build_object(
            'order_number', 'SIM-POS-002',
            'total', 147.00,
            'payment_method', 'yape',
            'amount_paid', 147.00,
            'change_given', 0,
            'items', jsonb_build_array(
                jsonb_build_object('name', 'Cerveza Corona Extra 355ml Six Pack', 'quantity', 3, 'unit_price', 38.00, 'subtotal', 114.00),
                jsonb_build_object('name', 'Chilcano de Pisco Listo 275ml', 'quantity', 2, 'unit_price', 12.00, 'subtotal', 24.00),
                jsonb_build_object('name', 'Doritos Mega Queso 180g', 'quantity', 1, 'unit_price', 9.00, 'subtotal', 9.00)
            )
        ),
        v_ts
    );

    -- SIM-POS-003 (hace 52 min — Tarjeta POS, Boleta)
    v_ts := now() - interval '52 minutes';
    INSERT INTO public.orders (order_number, cashier_id, order_type, status, subtotal, tax, discount, delivery_fee, total, created_at, updated_at)
    VALUES ('SIM-POS-003', v_admin_id, 'pos', 'delivered', 221.00, 0, 0, 0, 221.00, v_ts, v_ts)
    RETURNING id INTO v_ord;

    INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, subtotal) VALUES
        (v_ord, p_whisky, 1, 119.00, 119.00),
        (v_ord, p_gin, 1, 89.00, 89.00),
        (v_ord, p_ginger, 2, 6.50, 13.00);

    INSERT INTO public.payments (order_id, payment_method, amount_paid, change_given, transaction_reference, status, paid_at)
    VALUES (v_ord, 'card', 221.00, 0, 'VISA-448192', 'completed', v_ts);

    INSERT INTO public.receipts (order_id, receipt_number, receipt_type, customer_doc, customer_name, snapshot_data, issued_at)
    VALUES (
        v_ord, 'BOL-SIM-003', 'boleta', '45891234', 'Andrea Paredes Vila',
        jsonb_build_object(
            'order_number', 'SIM-POS-003',
            'total', 221.00,
            'payment_method', 'card',
            'amount_paid', 221.00,
            'change_given', 0,
            'items', jsonb_build_array(
                jsonb_build_object('name', 'Whisky Johnnie Walker Black Label 750ml', 'quantity', 1, 'unit_price', 119.00, 'subtotal', 119.00),
                jsonb_build_object('name', 'Gin Tanqueray London Dry 750ml', 'quantity', 1, 'unit_price', 89.00, 'subtotal', 89.00),
                jsonb_build_object('name', 'Evervess Ginger Ale 1.5L', 'quantity', 2, 'unit_price', 6.50, 'subtotal', 13.00)
            )
        ),
        v_ts
    );

    -- ==========================================================================
    -- 2. VENTAS POS HISTÓRICAS (Últimos 7 días y Mes en curso)
    -- ==========================================================================

    -- SIM-POS-004 (hace 2 días — Plin, Ticket)
    v_ts := now() - interval '2 days';
    INSERT INTO public.orders (order_number, cashier_id, order_type, status, subtotal, tax, discount, delivery_fee, total, created_at, updated_at)
    VALUES ('SIM-POS-004', v_cashier_id, 'pos', 'delivered', 174.80, 0, 0, 0, 174.80, v_ts, v_ts)
    RETURNING id INTO v_ord;

    INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, subtotal) VALUES
        (v_ord, p_cusquena, 10, 9.50, 95.00),
        (v_ord, p_pisco, 2, 39.90, 79.80);

    INSERT INTO public.payments (order_id, payment_method, amount_paid, change_given, transaction_reference, status, paid_at)
    VALUES (v_ord, 'plin', 174.80, 0, 'PLIN-302911', 'completed', v_ts);

    INSERT INTO public.receipts (order_id, receipt_number, receipt_type, customer_name, snapshot_data, issued_at)
    VALUES (
        v_ord, 'TKT-SIM-004', 'ticket', 'Cliente Mostrador',
        jsonb_build_object(
            'order_number', 'SIM-POS-004',
            'total', 174.80,
            'payment_method', 'plin',
            'amount_paid', 174.80,
            'change_given', 0,
            'items', jsonb_build_array(
                jsonb_build_object('name', 'Cerveza Cusqueña Dorada 620ml', 'quantity', 10, 'unit_price', 9.50, 'subtotal', 95.00),
                jsonb_build_object('name', 'Pisco Quebranta Tabernero 750ml', 'quantity', 2, 'unit_price', 39.90, 'subtotal', 79.80)
            )
        ),
        v_ts
    );

    -- SIM-POS-005 (hace 4 días — Efectivo con vuelto, Boleta)
    v_ts := now() - interval '4 days';
    INSERT INTO public.orders (order_number, cashier_id, order_type, status, subtotal, tax, discount, delivery_fee, total, created_at, updated_at)
    VALUES ('SIM-POS-005', v_cashier_id, 'pos', 'delivered', 165.00, 0, 0, 0, 165.00, v_ts, v_ts)
    RETURNING id INTO v_ord;

    INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, subtotal) VALUES
        (v_ord, p_stella, 2, 42.00, 84.00),
        (v_ord, p_ron, 2, 28.50, 57.00),
        (v_ord, p_chilcano, 2, 12.00, 24.00);

    INSERT INTO public.payments (order_id, payment_method, amount_paid, change_given, status, paid_at)
    VALUES (v_ord, 'cash', 200.00, 35.00, 'completed', v_ts);

    INSERT INTO public.receipts (order_id, receipt_number, receipt_type, customer_doc, customer_name, snapshot_data, issued_at)
    VALUES (
        v_ord, 'BOL-SIM-005', 'boleta', '40987654', 'Marco Antonio Quispe',
        jsonb_build_object(
            'order_number', 'SIM-POS-005',
            'total', 165.00,
            'payment_method', 'cash',
            'amount_paid', 200.00,
            'change_given', 35.00,
            'items', jsonb_build_array(
                jsonb_build_object('name', 'Cerveza Stella Artois 330ml Six Pack', 'quantity', 2, 'unit_price', 42.00, 'subtotal', 84.00),
                jsonb_build_object('name', 'Ron Cartavio Black 750ml', 'quantity', 2, 'unit_price', 28.50, 'subtotal', 57.00),
                jsonb_build_object('name', 'Chilcano de Pisco Listo 275ml', 'quantity', 2, 'unit_price', 12.00, 'subtotal', 24.00)
            )
        ),
        v_ts
    );

    -- SIM-POS-006 (hace 5 días — Transferencia B2B, Factura RUC 20)
    v_ts := now() - interval '5 days';
    INSERT INTO public.orders (order_number, cashier_id, order_type, status, subtotal, tax, discount, delivery_fee, total, created_at, updated_at)
    VALUES ('SIM-POS-006', v_admin_id, 'pos', 'delivered', 582.00, 0, 0, 0, 582.00, v_ts, v_ts)
    RETURNING id INTO v_ord;

    INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, subtotal) VALUES
        (v_ord, p_whisky, 3, 119.00, 357.00),
        (v_ord, p_pilsen, 12, 8.50, 102.00),
        (v_ord, p_corona, 2, 38.00, 76.00),
        (v_ord, p_coca, 4, 7.50, 30.00),
        (v_ord, p_lays, 2, 8.50, 17.00);

    INSERT INTO public.payments (order_id, payment_method, amount_paid, change_given, transaction_reference, status, paid_at)
    VALUES (v_ord, 'bank_transfer', 582.00, 0, 'BCP-OP-774120', 'completed', v_ts);

    INSERT INTO public.receipts (order_id, receipt_number, receipt_type, customer_doc, customer_name, snapshot_data, issued_at)
    VALUES (
        v_ord, 'FAC-SIM-006', 'factura', '20601234561', 'Restobar El Mirador SAC',
        jsonb_build_object(
            'order_number', 'SIM-POS-006',
            'total', 582.00,
            'payment_method', 'bank_transfer',
            'amount_paid', 582.00,
            'change_given', 0,
            'items', jsonb_build_array(
                jsonb_build_object('name', 'Whisky Johnnie Walker Black Label 750ml', 'quantity', 3, 'unit_price', 119.00, 'subtotal', 357.00),
                jsonb_build_object('name', 'Cerveza Pilsen Callao 630ml', 'quantity', 12, 'unit_price', 8.50, 'subtotal', 102.00),
                jsonb_build_object('name', 'Cerveza Corona Extra 355ml Six Pack', 'quantity', 2, 'unit_price', 38.00, 'subtotal', 76.00),
                jsonb_build_object('name', 'Coca Cola Regular 1.5L', 'quantity', 4, 'unit_price', 7.50, 'subtotal', 30.00),
                jsonb_build_object('name', 'Papas Lays Clásicas Familiar 160g', 'quantity', 2, 'unit_price', 8.50, 'subtotal', 17.00)
            )
        ),
        v_ts
    );

    -- ==========================================================================
    -- 3. PEDIDOS DELIVERY EN TODOS LOS ESTADOS (Entregados + Activos + Cancelado)
    -- ==========================================================================

    -- SIM-DEL-001 (hace 42 min — ENTREGADO, Yape, entra en Turno Actual y Hoy)
    v_ts := now() - interval '42 minutes';
    INSERT INTO public.orders (order_number, customer_id, order_type, status, subtotal, tax, discount, delivery_fee, total, created_at, updated_at)
    VALUES ('SIM-DEL-001', v_customer_id, 'delivery', 'delivered', 146.90, 0, 0, 5.00, 151.90, v_ts, v_ts + interval '25 minutes')
    RETURNING id INTO v_ord;

    INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, subtotal) VALUES
        (v_ord, p_corona, 2, 38.00, 76.00),
        (v_ord, p_pisco, 1, 39.90, 39.90),
        (v_ord, p_ginger, 2, 6.50, 13.00),
        (v_ord, p_doritos, 2, 9.00, 18.00);

    INSERT INTO public.payments (order_id, payment_method, amount_paid, change_given, transaction_reference, status, paid_at)
    VALUES (v_ord, 'yape', 151.90, 0, 'YAPE-DEL-8821', 'completed', v_ts + interval '25 minutes');

    INSERT INTO public.deliveries (order_id, driver_id, recipient_name, recipient_phone, delivery_address, delivery_notes, status, assigned_at, picked_up_at, delivered_at, created_at)
    VALUES (v_ord, v_driver_id, 'María Cliente B2B', '978112233', 'Av. Giráldez 480, Huancayo', 'Frente al parque Constitución, portón negro', 'delivered', v_ts + interval '5 minutes', v_ts + interval '12 minutes', v_ts + interval '25 minutes', v_ts);

    INSERT INTO public.receipts (order_id, receipt_number, receipt_type, customer_doc, customer_name, snapshot_data, issued_at)
    VALUES (
        v_ord, 'BOL-SIM-D01', 'boleta', '74125896', 'María Cliente B2B',
        jsonb_build_object(
            'order_number', 'SIM-DEL-001',
            'total', 151.90,
            'payment_method', 'yape',
            'amount_paid', 151.90,
            'change_given', 0,
            'items', jsonb_build_array(
                jsonb_build_object('name', 'Cerveza Corona Extra 355ml Six Pack', 'quantity', 2, 'unit_price', 38.00, 'subtotal', 76.00),
                jsonb_build_object('name', 'Pisco Quebranta Tabernero 750ml', 'quantity', 1, 'unit_price', 39.90, 'subtotal', 39.90),
                jsonb_build_object('name', 'Evervess Ginger Ale 1.5L', 'quantity', 2, 'unit_price', 6.50, 'subtotal', 13.00),
                jsonb_build_object('name', 'Doritos Mega Queso 180g', 'quantity', 2, 'unit_price', 9.00, 'subtotal', 18.00)
            )
        ),
        v_ts
    );

    -- SIM-DEL-002 (hace 1 día — ENTREGADO B2B Transferencia, Factura RUC 20)
    v_ts := now() - interval '1 day';
    INSERT INTO public.orders (order_number, customer_id, order_type, status, subtotal, tax, discount, delivery_fee, total, created_at, updated_at)
    VALUES ('SIM-DEL-002', v_customer_id, 'delivery', 'delivered', 426.00, 0, 0, 8.00, 434.00, v_ts, v_ts + interval '35 minutes')
    RETURNING id INTO v_ord;

    INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, subtotal) VALUES
        (v_ord, p_pilsen, 24, 8.50, 204.00),
        (v_ord, p_cusquena, 12, 9.50, 114.00),
        (v_ord, p_ron, 3, 28.50, 85.50),
        (v_ord, p_coca, 3, 7.50, 22.50);

    INSERT INTO public.payments (order_id, payment_method, amount_paid, change_given, transaction_reference, status, paid_at)
    VALUES (v_ord, 'bank_transfer', 434.00, 0, 'BBVA-992014', 'completed', v_ts + interval '35 minutes');

    INSERT INTO public.deliveries (order_id, driver_id, recipient_name, recipient_phone, delivery_address, delivery_notes, status, assigned_at, picked_up_at, delivered_at, created_at)
    VALUES (v_ord, v_driver_id, 'Bodega San Carlos EIRL', '964223344', 'Av. San Carlos 1420, Huancayo', 'Entregar en puerta de almacén lateral', 'delivered', v_ts + interval '6 minutes', v_ts + interval '15 minutes', v_ts + interval '35 minutes', v_ts);

    INSERT INTO public.receipts (order_id, receipt_number, receipt_type, customer_doc, customer_name, snapshot_data, issued_at)
    VALUES (
        v_ord, 'FAC-SIM-D02', 'factura', '20568941231', 'Bodega San Carlos EIRL',
        jsonb_build_object(
            'order_number', 'SIM-DEL-002',
            'total', 434.00,
            'payment_method', 'bank_transfer',
            'amount_paid', 434.00,
            'change_given', 0,
            'items', jsonb_build_array(
                jsonb_build_object('name', 'Cerveza Pilsen Callao 630ml', 'quantity', 24, 'unit_price', 8.50, 'subtotal', 204.00),
                jsonb_build_object('name', 'Cerveza Cusqueña Dorada 620ml', 'quantity', 12, 'unit_price', 9.50, 'subtotal', 114.00),
                jsonb_build_object('name', 'Ron Cartavio Black 750ml', 'quantity', 3, 'unit_price', 28.50, 'subtotal', 85.50),
                jsonb_build_object('name', 'Coca Cola Regular 1.5L', 'quantity', 3, 'unit_price', 7.50, 'subtotal', 22.50)
            )
        ),
        v_ts + interval '35 minutes'
    );

    -- SIM-DEL-003 (hace 22 min — EN RUTA, asignado a Jorge Quispe)
    v_ts := now() - interval '22 minutes';
    INSERT INTO public.orders (order_number, customer_id, order_type, status, subtotal, tax, discount, delivery_fee, total, created_at, updated_at)
    VALUES ('SIM-DEL-003', v_customer_id, 'delivery', 'in_transit', 127.00, 0, 0, 6.00, 133.00, v_ts, now() - interval '8 minutes')
    RETURNING id INTO v_ord;

    INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, subtotal) VALUES
        (v_ord, p_gin, 1, 89.00, 89.00),
        (v_ord, p_corona, 1, 38.00, 38.00);

    INSERT INTO public.payments (order_id, payment_method, amount_paid, change_given, status, paid_at)
    VALUES (v_ord, 'cash', 150.00, 17.00, 'pending', v_ts);

    INSERT INTO public.deliveries (order_id, driver_id, recipient_name, recipient_phone, delivery_address, delivery_notes, status, assigned_at, picked_up_at, created_at)
    VALUES (v_ord, v_driver_id, 'Diego Fernández Luna', '951887766', 'Jr. Nemesio Ráez 615, El Tambo', 'Casa de 3 pisos con reja blanca, tocar timbre 2', 'in_transit', v_ts + interval '5 minutes', now() - interval '8 minutes', v_ts);

    -- SIM-DEL-004 (hace 11 min — EN PREPARACIÓN, asignado a Jorge Quispe)
    v_ts := now() - interval '11 minutes';
    INSERT INTO public.orders (order_number, customer_id, order_type, status, subtotal, tax, discount, delivery_fee, total, created_at, updated_at)
    VALUES ('SIM-DEL-004', v_customer_id, 'delivery', 'preparing', 102.00, 0, 0, 5.00, 107.00, v_ts, now() - interval '4 minutes')
    RETURNING id INTO v_ord;

    INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, subtotal) VALUES
        (v_ord, p_stella, 2, 42.00, 84.00),
        (v_ord, p_doritos, 2, 9.00, 18.00);

    INSERT INTO public.payments (order_id, payment_method, amount_paid, change_given, status, paid_at)
    VALUES (v_ord, 'yape', 107.00, 0, 'pending', v_ts);

    INSERT INTO public.deliveries (order_id, driver_id, recipient_name, recipient_phone, delivery_address, delivery_notes, status, assigned_at, created_at)
    VALUES (v_ord, v_driver_id, 'Valeria Campos Ríos', '964110022', 'Av. Ferrocarril 1105, Huancayo', 'Enviar las cervezas bien heladas por favor', 'preparing', now() - interval '4 minutes', v_ts);

    -- SIM-DEL-005 (hace 5 min — PENDIENTE sin motorizado, listo para asignar; Chilca = S/ 6.00)
    v_ts := now() - interval '5 minutes';
    INSERT INTO public.orders (order_number, customer_id, order_type, status, subtotal, tax, discount, delivery_fee, total, created_at, updated_at)
    VALUES ('SIM-DEL-005', v_customer_id, 'delivery', 'pending', 78.90, 0, 0, 6.00, 84.90, v_ts, v_ts)
    RETURNING id INTO v_ord;

    INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, subtotal) VALUES
        (v_ord, p_pisco, 1, 39.90, 39.90),
        (v_ord, p_chilcano, 2, 12.00, 24.00),
        (v_ord, p_ginger, 1, 6.50, 6.50),
        (v_ord, p_lays, 1, 8.50, 8.50);

    INSERT INTO public.payments (order_id, payment_method, amount_paid, change_given, status, paid_at)
    VALUES (v_ord, 'plin', 84.90, 0, 'pending', v_ts);

    INSERT INTO public.deliveries (order_id, driver_id, recipient_name, recipient_phone, delivery_address, delivery_notes, status, created_at)
    VALUES (v_ord, NULL, 'Renato Salazar Poma', '988334455', 'Av. 9 de Diciembre 320, Chilca', 'A media cuadra del grifo Primax', 'pending', v_ts);

    -- SIM-DEL-006 (hace 3 horas — CANCELADO con reversión en Kardex)
    v_ts := now() - interval '3 hours';
    INSERT INTO public.orders (order_number, customer_id, order_type, status, subtotal, tax, discount, delivery_fee, total, created_at, updated_at)
    VALUES ('SIM-DEL-006', v_customer_id, 'delivery', 'cancelled', 119.00, 0, 0, 5.00, 124.00, v_ts, v_ts + interval '10 minutes')
    RETURNING id INTO v_ord;

    INSERT INTO public.order_items (order_id, product_id, quantity, unit_price, subtotal) VALUES
        (v_ord, p_whisky, 1, 119.00, 119.00);

    INSERT INTO public.payments (order_id, payment_method, amount_paid, change_given, status, paid_at)
    VALUES (v_ord, 'cash', 124.00, 0, 'failed', v_ts);

    INSERT INTO public.deliveries (order_id, driver_id, recipient_name, recipient_phone, delivery_address, delivery_notes, status, created_at)
    VALUES (v_ord, NULL, 'Pedido Cancelado Demo', '999000111', 'Jr. Puno 240, Huancayo', 'Cliente reprogramó para mañana', 'cancelled', v_ts);

    -- ==========================================================================
    -- 4. TRAZABILIDAD KARDEX Y STOCK CRÍTICO REALISTA PARA ALERTAS / REPOSICIÓN
    -- ==========================================================================

    -- Dejar 3 productos bajo min_stock_alert con registros Kardex 100% consistentes
    -- (Whisky: 12 -> 2 [min 3], Gin: 10 -> 2 [min 3], Corona: 20 -> 4 [min 5])
    UPDATE public.products SET current_stock = 2, updated_at = now() WHERE id = p_whisky;
    UPDATE public.products SET current_stock = 2, updated_at = now() WHERE id = p_gin;
    UPDATE public.products SET current_stock = 4, updated_at = now() WHERE id = p_corona;
    UPDATE public.products SET current_stock = 18, updated_at = now() WHERE id = p_pilsen;
    UPDATE public.products SET current_stock = 14, updated_at = now() WHERE id = p_cusquena;

    INSERT INTO public.inventory_kardex (product_id, movement_type, quantity, previous_stock, final_stock, notes, created_by, created_at) VALUES
        (p_pilsen, 'restock', 24, 36, 60, 'Reposición semanal Backus - Guía #001-4821', v_admin_id, now() - interval '5 days'),
        (p_pilsen, 'sale_delivery', -24, 60, 36, 'Salida Delivery B2B SIM-DEL-002', v_admin_id, now() - interval '1 day'),
        (p_pilsen, 'sale_pos', -18, 36, 18, 'Salidas acumuladas POS mostrador (SIM-POS-001/006)', v_cashier_id, now() - interval '18 minutes'),
        (p_corona, 'sale_pos', -10, 20, 10, 'Ventas mostrador Corona Six Pack', v_cashier_id, now() - interval '35 minutes'),
        (p_corona, 'sale_delivery', -6, 10, 4, 'Despachos Delivery SIM-DEL-001 y SIM-DEL-003 (Stock Crítico)', v_admin_id, now() - interval '22 minutes'),
        (p_whisky, 'sale_delivery', -1, 12, 11, 'Reserva temporal pedido SIM-DEL-006', v_admin_id, now() - interval '3 hours'),
        (p_whisky, 'cancellation', 1, 11, 12, 'Reversión automática por cancelación SIM-DEL-006', v_admin_id, now() - interval '2 hours 50 minutes'),
        (p_whisky, 'sale_pos', -10, 12, 2, 'Salidas Whisky Black Label (incluye SIM-POS-003 y SIM-POS-006)', v_admin_id, now() - interval '52 minutes'),
        (p_gin, 'sale_pos', -6, 10, 4, 'Salidas POS Gin Tanqueray (SIM-POS-003)', v_admin_id, now() - interval '52 minutes'),
        (p_gin, 'sale_delivery', -2, 4, 2, 'Salida Delivery SIM-DEL-003 (Stock Crítico)', v_admin_id, now() - interval '22 minutes'),
        (p_cusquena, 'sale_pos', -22, 36, 14, 'Ventas Cusqueña Dorada POS y Delivery B2B', v_cashier_id, now() - interval '1 day');

END $$;
