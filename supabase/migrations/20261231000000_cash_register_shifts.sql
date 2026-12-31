-- ==============================================================================
-- STARWASKA - BLOQUE 1 (PRIORIDAD 1): APERTURA Y CIERRE DE CAJA (ARQUEO POS)
-- Migración incremental e idempotente (PostgreSQL / Supabase)
-- ==============================================================================

-- 1. TABLA: public.cash_shifts
CREATE TABLE IF NOT EXISTS public.cash_shifts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cashier_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    closed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
    opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    closed_at TIMESTAMPTZ,
    opening_cash NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (opening_cash >= 0),
    sales_cash_received NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (sales_cash_received >= 0),
    sales_cash_change NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (sales_cash_change >= 0),
    sales_cash_net NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (sales_cash_net >= 0),
    sales_digital_total NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (sales_digital_total >= 0),
    sales_card_total NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (sales_card_total >= 0),
    sales_total NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (sales_total >= 0),
    orders_count INT NOT NULL DEFAULT 0 CHECK (orders_count >= 0),
    expected_cash NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (expected_cash >= 0),
    counted_cash NUMERIC(10,2) CHECK (counted_cash IS NULL OR counted_cash >= 0),
    cash_difference NUMERIC(10,2),
    opening_notes TEXT,
    closing_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT cash_shifts_closed_fields_check CHECK (
        (status = 'open' AND closed_at IS NULL AND counted_cash IS NULL)
        OR (status = 'closed' AND closed_at IS NOT NULL AND counted_cash IS NOT NULL)
    )
);

-- Un solo turno abierto por cajero a la vez (garantía ACID contra concurrencia)
CREATE UNIQUE INDEX IF NOT EXISTS idx_cash_shifts_one_open_per_cashier
    ON public.cash_shifts (cashier_id)
    WHERE status = 'open';

CREATE INDEX IF NOT EXISTS idx_cash_shifts_opened_at
    ON public.cash_shifts (opened_at DESC);

CREATE INDEX IF NOT EXISTS idx_cash_shifts_cashier_status
    ON public.cash_shifts (cashier_id, status);

-- 2. SEGURIDAD RLS ESTRICTA (Solo lectura por staff; mutaciones exclusivamente vía RPC ACID)
ALTER TABLE public.cash_shifts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cash_shifts_select_staff" ON public.cash_shifts;
CREATE POLICY "cash_shifts_select_staff"
ON public.cash_shifts FOR SELECT
TO authenticated
USING (
    public.is_staff_role(ARRAY['admin'])
    OR (public.is_staff_role(ARRAY['cashier']) AND cashier_id = auth.uid())
);

REVOKE INSERT, UPDATE, DELETE ON public.cash_shifts FROM anon, authenticated;
GRANT SELECT ON public.cash_shifts TO authenticated;

-- 3. RPC: open_cash_shift (Abre turno con fondo inicial de sencillo)
CREATE OR REPLACE FUNCTION public.open_cash_shift(
    p_opening_cash NUMERIC,
    p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id UUID;
    v_opening NUMERIC(10,2);
    v_existing_id UUID;
    v_new_id UUID;
    v_opened_at TIMESTAMPTZ;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL OR NOT public.is_staff_role(ARRAY['admin', 'cashier']) THEN
        RAISE EXCEPTION 'Acceso denegado: solo administradores o cajeros activos pueden abrir turno de caja.';
    END IF;

    IF p_opening_cash IS NULL OR p_opening_cash < 0 THEN
        RAISE EXCEPTION 'El fondo inicial de caja debe ser un monto mayor o igual a S/ 0.00.';
    END IF;

    v_opening := ROUND(p_opening_cash::NUMERIC, 2);

    SELECT id INTO v_existing_id
    FROM public.cash_shifts
    WHERE cashier_id = v_user_id
      AND status = 'open'
    LIMIT 1;

    IF v_existing_id IS NOT NULL THEN
        RAISE EXCEPTION 'Ya tienes un turno de caja abierto. Ciérralo antes de abrir uno nuevo.';
    END IF;

    INSERT INTO public.cash_shifts (
        cashier_id,
        status,
        opened_at,
        opening_cash,
        expected_cash,
        opening_notes,
        created_at,
        updated_at
    )
    VALUES (
        v_user_id,
        'open',
        now(),
        v_opening,
        v_opening,
        NULLIF(LEFT(TRIM(COALESCE(p_notes, '')), 300), ''),
        now(),
        now()
    )
    RETURNING id, opened_at INTO v_new_id, v_opened_at;

    RETURN jsonb_build_object(
        'id', v_new_id,
        'cashier_id', v_user_id,
        'status', 'open',
        'opened_at', v_opened_at,
        'opening_cash', v_opening,
        'expected_cash', v_opening
    );
END;
$$;

-- 4. RPC: get_active_cash_shift_summary (Turno abierto actual + métricas POS en tiempo real)
CREATE OR REPLACE FUNCTION public.get_active_cash_shift_summary()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id UUID;
    v_shift_id UUID := NULL;
    v_shift_cashier_id UUID := NULL;
    v_opened_at TIMESTAMPTZ := NULL;
    v_opening_cash NUMERIC(10,2) := 0;
    v_opening_notes TEXT := NULL;
    v_sales_cash_received NUMERIC(10,2) := 0;
    v_sales_cash_change NUMERIC(10,2) := 0;
    v_sales_cash_net NUMERIC(10,2) := 0;
    v_sales_digital NUMERIC(10,2) := 0;
    v_sales_card NUMERIC(10,2) := 0;
    v_sales_total NUMERIC(10,2) := 0;
    v_orders_count INT := 0;
    v_expected_cash NUMERIC(10,2) := 0;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL OR NOT public.is_staff_role(ARRAY['admin', 'cashier']) THEN
        RAISE EXCEPTION 'Acceso denegado: solo personal autorizado puede consultar turnos de caja.';
    END IF;

    SELECT id, cashier_id, opened_at, opening_cash, opening_notes
    INTO v_shift_id, v_shift_cashier_id, v_opened_at, v_opening_cash, v_opening_notes
    FROM public.cash_shifts
    WHERE cashier_id = v_user_id
      AND status = 'open'
    LIMIT 1;

    IF v_shift_id IS NULL THEN
        RETURN jsonb_build_object('has_open_shift', false, 'shift', NULL);
    END IF;

    SELECT
        COALESCE(ROUND(SUM(CASE WHEN p.payment_method = 'cash' THEN COALESCE(p.amount_paid, o.total) ELSE 0 END), 2), 0),
        COALESCE(ROUND(SUM(CASE WHEN p.payment_method = 'cash' THEN COALESCE(p.change_given, 0) ELSE 0 END), 2), 0),
        COALESCE(ROUND(SUM(CASE WHEN p.payment_method = 'cash' THEN o.total ELSE 0 END), 2), 0),
        COALESCE(ROUND(SUM(CASE WHEN p.payment_method IN ('yape', 'plin', 'bank_transfer') THEN o.total ELSE 0 END), 2), 0),
        COALESCE(ROUND(SUM(CASE WHEN p.payment_method = 'card' THEN o.total ELSE 0 END), 2), 0),
        COALESCE(ROUND(SUM(o.total), 2), 0),
        COUNT(DISTINCT o.id)::INT
    INTO
        v_sales_cash_received,
        v_sales_cash_change,
        v_sales_cash_net,
        v_sales_digital,
        v_sales_card,
        v_sales_total,
        v_orders_count
    FROM public.orders o
    JOIN public.payments p ON p.order_id = o.id
    WHERE o.order_type = 'pos'
      AND o.cashier_id = v_shift_cashier_id
      AND o.status <> 'cancelled'
      AND p.status = 'completed'
      AND o.created_at >= v_opened_at;

    v_expected_cash := ROUND(v_opening_cash + v_sales_cash_net, 2);

    RETURN jsonb_build_object(
        'has_open_shift', true,
        'shift', jsonb_build_object(
            'id', v_shift_id,
            'cashier_id', v_shift_cashier_id,
            'status', 'open',
            'opened_at', v_opened_at,
            'opening_cash', v_opening_cash,
            'opening_notes', v_opening_notes,
            'sales_cash_received', v_sales_cash_received,
            'sales_cash_change', v_sales_cash_change,
            'sales_cash_net', v_sales_cash_net,
            'sales_digital_total', v_sales_digital,
            'sales_card_total', v_sales_card,
            'sales_total', v_sales_total,
            'orders_count', v_orders_count,
            'expected_cash', v_expected_cash
        )
    );
END;
$$;

-- 5. RPC: close_cash_shift (Arqueo y cierre atómico recalculando totales en servidor)
CREATE OR REPLACE FUNCTION public.close_cash_shift(
    p_shift_id UUID,
    p_counted_cash NUMERIC,
    p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id UUID;
    v_is_admin BOOLEAN := false;
    v_shift_cashier_id UUID := NULL;
    v_shift_status TEXT := NULL;
    v_opened_at TIMESTAMPTZ := NULL;
    v_opening_cash NUMERIC(10,2) := 0;
    v_closed_at TIMESTAMPTZ;
    v_counted NUMERIC(10,2);
    v_sales_cash_received NUMERIC(10,2) := 0;
    v_sales_cash_change NUMERIC(10,2) := 0;
    v_sales_cash_net NUMERIC(10,2) := 0;
    v_sales_digital NUMERIC(10,2) := 0;
    v_sales_card NUMERIC(10,2) := 0;
    v_sales_total NUMERIC(10,2) := 0;
    v_orders_count INT := 0;
    v_expected_cash NUMERIC(10,2) := 0;
    v_difference NUMERIC(10,2) := 0;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL OR NOT public.is_staff_role(ARRAY['admin', 'cashier']) THEN
        RAISE EXCEPTION 'Acceso denegado: solo administradores o cajeros activos pueden cerrar caja.';
    END IF;

    IF p_shift_id IS NULL THEN
        RAISE EXCEPTION 'Identificador de turno inválido.';
    END IF;

    IF p_counted_cash IS NULL OR p_counted_cash < 0 THEN
        RAISE EXCEPTION 'El efectivo contado físicamente debe ser mayor o igual a S/ 0.00.';
    END IF;

    v_is_admin := public.is_staff_role(ARRAY['admin']);
    v_counted := ROUND(p_counted_cash::NUMERIC, 2);

    -- Bloqueo pesimista para evitar doble cierre concurrente
    SELECT cashier_id, status, opened_at, opening_cash
    INTO v_shift_cashier_id, v_shift_status, v_opened_at, v_opening_cash
    FROM public.cash_shifts
    WHERE id = p_shift_id
    FOR UPDATE;

    IF v_shift_cashier_id IS NULL THEN
        RAISE EXCEPTION 'No se encontró el turno de caja especificado.';
    END IF;

    IF NOT v_is_admin AND v_shift_cashier_id <> v_user_id THEN
        RAISE EXCEPTION 'Acceso denegado: solo puedes cerrar tu propio turno de caja.';
    END IF;

    IF v_shift_status <> 'open' THEN
        RAISE EXCEPTION 'Este turno de caja ya fue cerrado previamente.';
    END IF;

    v_closed_at := now();

    SELECT
        COALESCE(ROUND(SUM(CASE WHEN p.payment_method = 'cash' THEN COALESCE(p.amount_paid, o.total) ELSE 0 END), 2), 0),
        COALESCE(ROUND(SUM(CASE WHEN p.payment_method = 'cash' THEN COALESCE(p.change_given, 0) ELSE 0 END), 2), 0),
        COALESCE(ROUND(SUM(CASE WHEN p.payment_method = 'cash' THEN o.total ELSE 0 END), 2), 0),
        COALESCE(ROUND(SUM(CASE WHEN p.payment_method IN ('yape', 'plin', 'bank_transfer') THEN o.total ELSE 0 END), 2), 0),
        COALESCE(ROUND(SUM(CASE WHEN p.payment_method = 'card' THEN o.total ELSE 0 END), 2), 0),
        COALESCE(ROUND(SUM(o.total), 2), 0),
        COUNT(DISTINCT o.id)::INT
    INTO
        v_sales_cash_received,
        v_sales_cash_change,
        v_sales_cash_net,
        v_sales_digital,
        v_sales_card,
        v_sales_total,
        v_orders_count
    FROM public.orders o
    JOIN public.payments p ON p.order_id = o.id
    WHERE o.order_type = 'pos'
      AND o.cashier_id = v_shift_cashier_id
      AND o.status <> 'cancelled'
      AND p.status = 'completed'
      AND o.created_at >= v_opened_at
      AND o.created_at <= v_closed_at;

    v_expected_cash := ROUND(v_opening_cash + v_sales_cash_net, 2);
    v_difference := ROUND(v_counted - v_expected_cash, 2);

    UPDATE public.cash_shifts
    SET status = 'closed',
        closed_at = v_closed_at,
        closed_by = v_user_id,
        sales_cash_received = v_sales_cash_received,
        sales_cash_change = v_sales_cash_change,
        sales_cash_net = v_sales_cash_net,
        sales_digital_total = v_sales_digital,
        sales_card_total = v_sales_card,
        sales_total = v_sales_total,
        orders_count = v_orders_count,
        expected_cash = v_expected_cash,
        counted_cash = v_counted,
        cash_difference = v_difference,
        closing_notes = NULLIF(LEFT(TRIM(COALESCE(p_notes, '')), 500), ''),
        updated_at = v_closed_at
    WHERE id = p_shift_id;

    RETURN jsonb_build_object(
        'id', p_shift_id,
        'status', 'closed',
        'opened_at', v_opened_at,
        'closed_at', v_closed_at,
        'opening_cash', v_opening_cash,
        'sales_cash_net', v_sales_cash_net,
        'sales_digital_total', v_sales_digital,
        'sales_card_total', v_sales_card,
        'sales_total', v_sales_total,
        'orders_count', v_orders_count,
        'expected_cash', v_expected_cash,
        'counted_cash', v_counted,
        'cash_difference', v_difference
    );
END;
$$;

REVOKE ALL ON FUNCTION public.open_cash_shift(NUMERIC, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.open_cash_shift(NUMERIC, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.get_active_cash_shift_summary() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_active_cash_shift_summary() TO authenticated;

REVOKE ALL ON FUNCTION public.close_cash_shift(UUID, NUMERIC, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.close_cash_shift(UUID, NUMERIC, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
