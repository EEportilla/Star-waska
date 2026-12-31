-- ==============================================================================
-- STARWASKA - BLOQUE 2 (PRIORIDAD 1): ANULACIÓN / DEVOLUCIÓN DE VENTAS POS (ACID)
-- Migración incremental e idempotente (PostgreSQL / Supabase)
-- ==============================================================================

-- 1. Ampliar CHECK de public.payments.status para soportar 'refunded' de forma idempotente
DO $$
DECLARE
    v_constraint_name TEXT;
BEGIN
    SELECT c.conname INTO v_constraint_name
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'payments'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%status%completed%pending%failed%'
    LIMIT 1;

    IF v_constraint_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.payments DROP CONSTRAINT %I', v_constraint_name);
    END IF;

    ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_status_check;
    ALTER TABLE public.payments
        ADD CONSTRAINT payments_status_check
        CHECK (status IN ('completed', 'pending', 'failed', 'refunded'));
END $$;

-- 2. RPC ACID: cancel_pos_order (Solo admin; revierte stock + registra Kardex + marca cancelled/refunded)
CREATE OR REPLACE FUNCTION public.cancel_pos_order(
    p_order_id UUID,
    p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id UUID;
    v_clean_reason TEXT;
    v_order_number TEXT := NULL;
    v_order_type TEXT := NULL;
    v_order_status TEXT := NULL;
    v_existing_notes TEXT := NULL;
    v_item RECORD;
    v_prev_stock INT := 0;
    v_new_stock INT := 0;
    v_items_restored INT := 0;
    v_units_restored INT := 0;
    v_cancel_note TEXT;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL OR NOT public.is_staff_role(ARRAY['admin']) THEN
        RAISE EXCEPTION 'Acceso denegado: solo un administrador activo puede anular ventas POS.';
    END IF;

    IF p_order_id IS NULL THEN
        RAISE EXCEPTION 'Identificador de orden inválido.';
    END IF;

    v_clean_reason := LEFT(TRIM(COALESCE(p_reason, '')), 300);
    IF char_length(v_clean_reason) < 5 THEN
        RAISE EXCEPTION 'Debes ingresar un motivo de anulación de al menos 5 caracteres.';
    END IF;

    -- Bloqueo pesimista sobre la orden para evitar doble anulación/devolución de stock
    SELECT order_number, order_type, status, notes
    INTO v_order_number, v_order_type, v_order_status, v_existing_notes
    FROM public.orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF v_order_number IS NULL THEN
        RAISE EXCEPTION 'No se encontró la venta especificada.';
    END IF;

    IF v_order_type <> 'pos' THEN
        RAISE EXCEPTION 'Esta operación aplica únicamente a ventas de mostrador POS.';
    END IF;

    IF v_order_status = 'cancelled' THEN
        RAISE EXCEPTION 'Esta venta POS (%) ya se encuentra anulada.', v_order_number;
    END IF;

    -- Revertir stock físico producto por producto (orden determinístico por product_id para evitar deadlocks)
    FOR v_item IN
        SELECT oi.product_id, SUM(oi.quantity)::INT AS total_qty
        FROM public.order_items oi
        WHERE oi.order_id = p_order_id
          AND oi.product_id IS NOT NULL
        GROUP BY oi.product_id
        ORDER BY oi.product_id
    LOOP
        SELECT current_stock
        INTO v_prev_stock
        FROM public.products
        WHERE id = v_item.product_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'No se encontró el producto (%) para restaurar stock.', v_item.product_id;
        END IF;

        v_new_stock := v_prev_stock + v_item.total_qty;

        UPDATE public.products
        SET current_stock = v_new_stock,
            updated_at = now()
        WHERE id = v_item.product_id;

        INSERT INTO public.inventory_kardex (
            product_id,
            order_id,
            movement_type,
            quantity,
            previous_stock,
            final_stock,
            notes,
            created_by,
            created_at
        )
        VALUES (
            v_item.product_id,
            p_order_id,
            'cancellation',
            v_item.total_qty,
            v_prev_stock,
            v_new_stock,
            'Anulación POS ' || v_order_number || ': ' || v_clean_reason,
            v_user_id,
            now()
        );

        v_items_restored := v_items_restored + 1;
        v_units_restored := v_units_restored + v_item.total_qty;
    END LOOP;

    v_cancel_note := '[ANULADA POS] ' || v_clean_reason;

    UPDATE public.orders
    SET status = 'cancelled',
        notes = CASE
            WHEN v_existing_notes IS NULL OR TRIM(v_existing_notes) = '' THEN v_cancel_note
            ELSE v_existing_notes || ' | ' || v_cancel_note
        END,
        updated_at = now()
    WHERE id = p_order_id;

    UPDATE public.payments
    SET status = 'refunded'
    WHERE order_id = p_order_id;

    RETURN jsonb_build_object(
        'order_id', p_order_id,
        'order_number', v_order_number,
        'status', 'cancelled',
        'items_restored', v_items_restored,
        'units_restored', v_units_restored
    );
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_pos_order(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_pos_order(UUID, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
