-- ==============================================================================
-- STARWASKA - SEED LOCAL DE USUARIOS DEMO (SOLO ENTORNO DE DESARROLLO LOCAL)
-- ==============================================================================
-- Las políticas RLS y el trigger handle_new_user() se gestionan exclusivamente
-- en supabase/migrations/. Este script únicamente siembra cuentas locales de prueba.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Crear o actualizar usuarios locales con todos los campos requeridos por GoTrue
DO $$
DECLARE
    v_password_hash TEXT;
    v_admin_id UUID := 'a0000000-0000-0000-0000-000000000001';
    v_cashier_id UUID := 'a0000000-0000-0000-0000-000000000002';
    v_driver_id UUID := 'a0000000-0000-0000-0000-000000000003';
    v_customer_id UUID := 'a0000000-0000-0000-0000-000000000004';
BEGIN
    v_password_hash := crypt('Password123!', gen_salt('bf'));

    -- 3.1 ADMINISTRADOR: admin@starwaska.pe
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'admin@starwaska.pe') THEN
        INSERT INTO auth.users (
            id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
            confirmation_token, recovery_token, email_change_token_new, email_change,
            phone_change, phone_change_token, email_change_token_current, reauthentication_token
        ) VALUES (
            v_admin_id,
            '00000000-0000-0000-0000-000000000000',
            'authenticated',
            'authenticated',
            'admin@starwaska.pe',
            v_password_hash,
            now(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            '{"full_name":"Efraín Portilla","role":"admin"}'::jsonb,
            now(),
            now(),
            '', '', '', '', '', '', '', ''
        );
    ELSE
        SELECT id INTO v_admin_id FROM auth.users WHERE email = 'admin@starwaska.pe';
        UPDATE auth.users 
        SET encrypted_password = v_password_hash,
            email_confirmed_at = COALESCE(email_confirmed_at, now()),
            raw_app_meta_data = '{"provider":"email","providers":["email"]}'::jsonb,
            raw_user_meta_data = '{"full_name":"Efraín Portilla","role":"admin"}'::jsonb,
            confirmation_token = COALESCE(confirmation_token, ''),
            recovery_token = COALESCE(recovery_token, ''),
            email_change_token_new = COALESCE(email_change_token_new, ''),
            email_change = COALESCE(email_change, ''),
            phone_change = COALESCE(phone_change, ''),
            phone_change_token = COALESCE(phone_change_token, ''),
            email_change_token_current = COALESCE(email_change_token_current, ''),
            reauthentication_token = COALESCE(reauthentication_token, '')
        WHERE id = v_admin_id;
    END IF;

    -- 3.2 CAJERO: cajero@starwaska.pe
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'cajero@starwaska.pe') THEN
        INSERT INTO auth.users (
            id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
            confirmation_token, recovery_token, email_change_token_new, email_change,
            phone_change, phone_change_token, email_change_token_current, reauthentication_token
        ) VALUES (
            v_cashier_id,
            '00000000-0000-0000-0000-000000000000',
            'authenticated',
            'authenticated',
            'cajero@starwaska.pe',
            v_password_hash,
            now(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            '{"full_name":"Carlos Cajero","role":"cashier"}'::jsonb,
            now(),
            now(),
            '', '', '', '', '', '', '', ''
        );
    ELSE
        SELECT id INTO v_cashier_id FROM auth.users WHERE email = 'cajero@starwaska.pe';
        UPDATE auth.users 
        SET encrypted_password = v_password_hash,
            email_confirmed_at = COALESCE(email_confirmed_at, now()),
            raw_app_meta_data = '{"provider":"email","providers":["email"]}'::jsonb,
            raw_user_meta_data = '{"full_name":"Carlos Cajero","role":"cashier"}'::jsonb,
            confirmation_token = COALESCE(confirmation_token, ''),
            recovery_token = COALESCE(recovery_token, ''),
            email_change_token_new = COALESCE(email_change_token_new, ''),
            email_change = COALESCE(email_change, ''),
            phone_change = COALESCE(phone_change, ''),
            phone_change_token = COALESCE(phone_change_token, ''),
            email_change_token_current = COALESCE(email_change_token_current, ''),
            reauthentication_token = COALESCE(reauthentication_token, '')
        WHERE id = v_cashier_id;
    END IF;

    -- 3.3 REPARTIDOR: repartidor@starwaska.pe
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'repartidor@starwaska.pe') THEN
        INSERT INTO auth.users (
            id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
            confirmation_token, recovery_token, email_change_token_new, email_change,
            phone_change, phone_change_token, email_change_token_current, reauthentication_token
        ) VALUES (
            v_driver_id,
            '00000000-0000-0000-0000-000000000000',
            'authenticated',
            'authenticated',
            'repartidor@starwaska.pe',
            v_password_hash,
            now(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            '{"full_name":"Jorge Motorizado","role":"driver"}'::jsonb,
            now(),
            now(),
            '', '', '', '', '', '', '', ''
        );
    ELSE
        SELECT id INTO v_driver_id FROM auth.users WHERE email = 'repartidor@starwaska.pe';
        UPDATE auth.users 
        SET encrypted_password = v_password_hash,
            email_confirmed_at = COALESCE(email_confirmed_at, now()),
            raw_app_meta_data = '{"provider":"email","providers":["email"]}'::jsonb,
            raw_user_meta_data = '{"full_name":"Jorge Motorizado","role":"driver"}'::jsonb,
            confirmation_token = COALESCE(confirmation_token, ''),
            recovery_token = COALESCE(recovery_token, ''),
            email_change_token_new = COALESCE(email_change_token_new, ''),
            email_change = COALESCE(email_change, ''),
            phone_change = COALESCE(phone_change, ''),
            phone_change_token = COALESCE(phone_change_token, ''),
            email_change_token_current = COALESCE(email_change_token_current, ''),
            reauthentication_token = COALESCE(reauthentication_token, '')
        WHERE id = v_driver_id;
    END IF;

    -- 3.4 CLIENTE: cliente@starwaska.pe
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'cliente@starwaska.pe') THEN
        INSERT INTO auth.users (
            id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
            confirmation_token, recovery_token, email_change_token_new, email_change,
            phone_change, phone_change_token, email_change_token_current, reauthentication_token
        ) VALUES (
            v_customer_id,
            '00000000-0000-0000-0000-000000000000',
            'authenticated',
            'authenticated',
            'cliente@starwaska.pe',
            v_password_hash,
            now(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            '{"full_name":"María Cliente B2B","role":"customer"}'::jsonb,
            now(),
            now(),
            '', '', '', '', '', '', '', ''
        );
    ELSE
        SELECT id INTO v_customer_id FROM auth.users WHERE email = 'cliente@starwaska.pe';
        UPDATE auth.users 
        SET encrypted_password = v_password_hash,
            email_confirmed_at = COALESCE(email_confirmed_at, now()),
            raw_app_meta_data = '{"provider":"email","providers":["email"]}'::jsonb,
            raw_user_meta_data = '{"full_name":"María Cliente B2B","role":"customer"}'::jsonb,
            confirmation_token = COALESCE(confirmation_token, ''),
            recovery_token = COALESCE(recovery_token, ''),
            email_change_token_new = COALESCE(email_change_token_new, ''),
            email_change = COALESCE(email_change, ''),
            phone_change = COALESCE(phone_change, ''),
            phone_change_token = COALESCE(phone_change_token, ''),
            email_change_token_current = COALESCE(email_change_token_current, ''),
            reauthentication_token = COALESCE(reauthentication_token, '')
        WHERE id = v_customer_id;
    END IF;

    -- 4. Reparar CUALQUIER usuario en auth.users con tokens NULL
    UPDATE auth.users
    SET confirmation_token = COALESCE(confirmation_token, ''),
        recovery_token = COALESCE(recovery_token, ''),
        email_change_token_new = COALESCE(email_change_token_new, ''),
        email_change = COALESCE(email_change, ''),
        phone_change = COALESCE(phone_change, ''),
        phone_change_token = COALESCE(phone_change_token, ''),
        email_change_token_current = COALESCE(email_change_token_current, ''),
        reauthentication_token = COALESCE(reauthentication_token, '')
    WHERE confirmation_token IS NULL
       OR recovery_token IS NULL
       OR email_change_token_new IS NULL
       OR email_change IS NULL
       OR phone_change IS NULL
       OR phone_change_token IS NULL
       OR email_change_token_current IS NULL
       OR reauthentication_token IS NULL;

    -- 5. Crear registros en auth.identities para autenticación con contraseña
    INSERT INTO auth.identities (
        id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
    )
    SELECT 
        id,
        id,
        jsonb_build_object('sub', id::text, 'email', email),
        'email',
        id::text,
        now(),
        created_at,
        updated_at
    FROM auth.users
    WHERE email IN ('admin@starwaska.pe', 'cajero@starwaska.pe', 'repartidor@starwaska.pe', 'cliente@starwaska.pe')
      AND id NOT IN (SELECT id FROM auth.identities);

    -- 6. Sincronizar perfiles en public.profiles (incluyendo ficha B2B demo para cliente@starwaska.pe)
    INSERT INTO public.profiles (
        id, full_name, phone, role, is_active, can_order,
        document_type, document_number, company_name, business_type,
        default_address, default_district, credit_enabled, credit_limit
    )
    VALUES
        (v_admin_id, 'Efraín Portilla', '987654321', 'admin', true, true, NULL, NULL, NULL, NULL, NULL, NULL, false, 0),
        (v_cashier_id, 'Carlos Cajero (Mostrador 01)', '987654322', 'cashier', true, true, NULL, NULL, NULL, NULL, NULL, NULL, false, 0),
        (v_driver_id, 'Jorge Quispe (Motorizado 01)', '954321987', 'driver', true, true, NULL, NULL, NULL, NULL, NULL, NULL, false, 0),
        (v_customer_id, 'María Cliente B2B', '978112233', 'customer', true, true, 'ruc', '20568941231', 'Bodega San Carlos E.I.R.L.', 'Bodega / Minimarket', 'Av. Giráldez 480', 'Huancayo Centro', true, 1500.00)
    ON CONFLICT (id) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        role = EXCLUDED.role,
        is_active = true,
        can_order = EXCLUDED.can_order,
        document_type = EXCLUDED.document_type,
        document_number = EXCLUDED.document_number,
        company_name = EXCLUDED.company_name,
        business_type = EXCLUDED.business_type,
        default_address = EXCLUDED.default_address,
        default_district = EXCLUDED.default_district,
        credit_enabled = EXCLUDED.credit_enabled,
        credit_limit = EXCLUDED.credit_limit;

END $$;
