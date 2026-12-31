import { NextResponse } from 'next/server';
import type { DocumentType, ManagedUser, UserRole } from '@/types';
import { requireAdminSession } from '@/lib/supabase/require-admin';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';
import { roundMoney } from '@/lib/pricing';

export const dynamic = 'force-dynamic';

const VALID_ROLES: ReadonlySet<UserRole> = new Set([
  'admin',
  'cashier',
  'driver',
  'customer',
]);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PHONE_ALLOWED_RE = /^[+\d\s()-]{6,20}$/;

function isValidRole(value: unknown): value is UserRole {
  return typeof value === 'string' && VALID_ROLES.has(value as UserRole);
}

function normalizePhone(raw: unknown): { value: string | null; valid: boolean } {
  if (raw === undefined || raw === null || raw === '') {
    return { value: null, valid: true };
  }
  if (typeof raw !== 'string') {
    return { value: null, valid: false };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: null, valid: true };
  }
  if (!PHONE_ALLOWED_RE.test(trimmed)) {
    return { value: null, valid: false };
  }
  return { value: trimmed, valid: true };
}

const PROFILE_SELECT =
  'id, full_name, phone, role, is_active, can_order, document_type, document_number, company_name, business_type, default_address, default_district, credit_enabled, credit_limit, created_at, updated_at';

interface ProfileRow {
  id: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
  can_order: boolean | null;
  document_type: DocumentType | null;
  document_number: string | null;
  company_name: string | null;
  business_type: string | null;
  default_address: string | null;
  default_district: string | null;
  credit_enabled: boolean | null;
  credit_limit: number | null;
  created_at: string;
  updated_at: string;
}

function normalizeOptionalText(raw: unknown, maxLen: number): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

function normalizeDocument(
  rawType: unknown,
  rawNumber: unknown
): { type: DocumentType | null; number: string | null; error: string | null } {
  const numStr = typeof rawNumber === 'string' ? rawNumber.replace(/\D/g, '') : '';
  const typeStr = typeof rawType === 'string' ? rawType.trim().toLowerCase() : '';

  if (!typeStr && !numStr) {
    return { type: null, number: null, error: null };
  }
  if (typeStr !== 'dni' && typeStr !== 'ruc') {
    return { type: null, number: null, error: 'El tipo de documento debe ser DNI o RUC.' };
  }
  if (typeStr === 'dni' && numStr.length !== 8) {
    return { type: null, number: null, error: 'El DNI debe contener exactamente 8 dígitos numéricos.' };
  }
  if (typeStr === 'ruc' && numStr.length !== 11) {
    return { type: null, number: null, error: 'El RUC debe contener exactamente 11 dígitos numéricos.' };
  }
  return { type: typeStr, number: numStr, error: null };
}

/**
 * PATCH /api/admin/users/[id]
 * Actualiza datos de perfil, rol, estado activo y contraseña opcional (con protección anti-autobloqueo).
 */
export async function PATCH(
  request: Request,
  context: { params: { id: string } }
) {
  const session = await requireAdminSession();
  if (!session.ok) {
    return NextResponse.json({ error: session.error }, { status: session.status });
  }

  const targetId = context.params?.id?.trim() || '';
  if (!UUID_RE.test(targetId)) {
    return NextResponse.json({ error: 'Identificador de usuario inválido.' }, { status: 400 });
  }

  const { client: adminClient, error: adminError } = getSupabaseAdminClient();
  if (!adminClient) {
    return NextResponse.json({ error: adminError }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json({ error: 'Formato JSON inválido.' }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Formato JSON inválido.' }, { status: 400 });
  }

  try {
    const { data: existingData, error: fetchError } = await adminClient
      .from('profiles')
      .select(PROFILE_SELECT)
      .eq('id', targetId)
      .single();

    if (fetchError || !existingData) {
      return NextResponse.json({ error: 'Usuario no encontrado.' }, { status: 404 });
    }

    const existing = existingData as ProfileRow;

    // Validar campos opcionales recibidos
    const nextFullName =
      body.full_name !== undefined
        ? typeof body.full_name === 'string'
          ? body.full_name.trim()
          : ''
        : existing.full_name;

    if (nextFullName.length < 2 || nextFullName.length > 120) {
      return NextResponse.json(
        { error: 'El nombre completo debe tener entre 2 y 120 caracteres.' },
        { status: 400 }
      );
    }

    let nextPhone = existing.phone;
    if (body.phone !== undefined) {
      const phoneCheck = normalizePhone(body.phone);
      if (!phoneCheck.valid) {
        return NextResponse.json(
          { error: 'El número de teléfono contiene caracteres inválidos o longitud incorrecta.' },
          { status: 400 }
        );
      }
      nextPhone = phoneCheck.value;
    }

    const nextRole: UserRole =
      body.role !== undefined
        ? isValidRole(body.role)
          ? body.role
          : (null as unknown as UserRole)
        : existing.role;

    if (!isValidRole(nextRole)) {
      return NextResponse.json({ error: 'El rol seleccionado no es válido.' }, { status: 400 });
    }

    let nextIsActive = existing.is_active;
    if (body.is_active !== undefined) {
      if (typeof body.is_active !== 'boolean') {
        return NextResponse.json({ error: 'El estado activo debe ser booleano.' }, { status: 400 });
      }
      nextIsActive = body.is_active;
    }

    let nextCanOrder = existing.can_order === true;
    if (body.can_order !== undefined) {
      if (typeof body.can_order !== 'boolean') {
        return NextResponse.json({ error: 'El permiso para pedir debe ser booleano.' }, { status: 400 });
      }
      nextCanOrder = body.can_order;
    }

    let nextCreditEnabled = existing.credit_enabled === true;
    if (body.credit_enabled !== undefined) {
      if (typeof body.credit_enabled !== 'boolean') {
        return NextResponse.json({ error: 'El estado de crédito debe ser booleano.' }, { status: 400 });
      }
      nextCreditEnabled = body.credit_enabled;
    }

    let nextCreditLimit = roundMoney(Number(existing.credit_limit ?? 0));
    if (body.credit_limit !== undefined) {
      const parsedLimit = roundMoney(Number(body.credit_limit));
      if (!Number.isFinite(parsedLimit) || parsedLimit < 0) {
        return NextResponse.json({ error: 'El límite de crédito no puede ser negativo.' }, { status: 400 });
      }
      nextCreditLimit = parsedLimit;
    }

    let nextDocType = existing.document_type ?? null;
    let nextDocNumber = existing.document_number ?? null;
    if (body.document_type !== undefined || body.document_number !== undefined) {
      const docCheck = normalizeDocument(
        body.document_type !== undefined ? body.document_type : existing.document_type,
        body.document_number !== undefined ? body.document_number : existing.document_number
      );
      if (docCheck.error) {
        return NextResponse.json({ error: docCheck.error }, { status: 400 });
      }
      nextDocType = docCheck.type;
      nextDocNumber = docCheck.number;
    }

    const nextCompanyName =
      body.company_name !== undefined
        ? normalizeOptionalText(body.company_name, 140)
        : existing.company_name ?? null;
    const nextBusinessType =
      body.business_type !== undefined
        ? normalizeOptionalText(body.business_type, 80)
        : existing.business_type ?? null;
    const nextDefaultAddress =
      body.default_address !== undefined
        ? normalizeOptionalText(body.default_address, 180)
        : existing.default_address ?? null;
    const nextDefaultDistrict =
      body.default_district !== undefined
        ? normalizeOptionalText(body.default_district, 80)
        : existing.default_district ?? null;

    let newPassword: string | null = null;
    if (body.password !== undefined && body.password !== null && body.password !== '') {
      if (typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 72) {
        return NextResponse.json(
          { error: 'La nueva contraseña debe tener entre 8 y 72 caracteres.' },
          { status: 400 }
        );
      }
      newPassword = body.password;
    }

    // Reglas anti-autobloqueo del administrador actual
    if (targetId === session.userId) {
      if (!nextIsActive) {
        return NextResponse.json(
          { error: 'No puedes desactivar tu propia cuenta de administrador.' },
          { status: 400 }
        );
      }
      if (nextRole !== 'admin') {
        return NextResponse.json(
          { error: 'No puedes cambiar tu propio rol de administrador.' },
          { status: 400 }
        );
      }
    }

    // Garantizar que siempre quede al menos 1 administrador activo
    const wasActiveAdmin = existing.role === 'admin' && existing.is_active;
    const willBeActiveAdmin = nextRole === 'admin' && nextIsActive;
    if (wasActiveAdmin && !willBeActiveAdmin) {
      const { count, error: countError } = await adminClient
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'admin')
        .eq('is_active', true);

      if (countError) {
        return NextResponse.json(
          { error: 'No se pudo verificar la cantidad de administradores activos.' },
          { status: 500 }
        );
      }

      if ((count ?? 0) <= 1) {
        return NextResponse.json(
          { error: 'Debe existir al menos un administrador activo en el sistema.' },
          { status: 400 }
        );
      }
    }

    const nowIso = new Date().toISOString();
    const { data: updatedData, error: updateProfileError } = await adminClient
      .from('profiles')
      .update({
        full_name: nextFullName,
        phone: nextPhone,
        role: nextRole,
        is_active: nextIsActive,
        can_order: nextRole === 'customer' ? nextCanOrder : true,
        document_type: nextDocType,
        document_number: nextDocNumber,
        company_name: nextCompanyName,
        business_type: nextBusinessType,
        default_address: nextDefaultAddress,
        default_district: nextDefaultDistrict,
        credit_enabled: nextRole === 'customer' ? nextCreditEnabled : false,
        credit_limit: nextRole === 'customer' && nextCreditEnabled ? nextCreditLimit : 0,
        updated_at: nowIso,
      })
      .eq('id', targetId)
      .select(PROFILE_SELECT)
      .single();

    if (updateProfileError || !updatedData) {
      console.error('[PATCH /api/admin/users/:id] Error al actualizar profile:', updateProfileError?.message);
      return NextResponse.json(
        { error: 'No se pudo actualizar el perfil del usuario.' },
        { status: 500 }
      );
    }

    // Sincronizar metadata, contraseña (si se proporcionó) y estado ban_duration en Supabase Auth
    const authPayload: {
      user_metadata: { full_name: string };
      password?: string;
      ban_duration?: string;
    } = {
      user_metadata: { full_name: nextFullName },
    };

    if (newPassword) {
      authPayload.password = newPassword;
    }
    if (nextIsActive !== existing.is_active) {
      authPayload.ban_duration = nextIsActive ? 'none' : '876000h';
    }

    const rollbackProfile = async () => {
      try {
        const { error: rbError } = await adminClient
          .from('profiles')
          .update({
            full_name: existing.full_name,
            phone: existing.phone,
            role: existing.role,
            is_active: existing.is_active,
            can_order: existing.can_order === true,
            document_type: existing.document_type,
            document_number: existing.document_number,
            company_name: existing.company_name,
            business_type: existing.business_type,
            default_address: existing.default_address,
            default_district: existing.default_district,
            credit_enabled: existing.credit_enabled === true,
            credit_limit: existing.credit_limit ?? 0,
            updated_at: existing.updated_at,
          })
          .eq('id', targetId);
        if (rbError) {
          console.error('[PATCH /api/admin/users/:id] Error en rollback de profile:', rbError.message);
        }
      } catch (rbEx) {
        console.error('[PATCH /api/admin/users/:id] Excepción en rollback de profile:', rbEx);
      }
    };

    let updatedAuthUser: { email?: string; last_sign_in_at?: string | null } | null = null;
    try {
      const { data: updatedAuth, error: updateAuthError } =
        await adminClient.auth.admin.updateUserById(targetId, authPayload);

      if (updateAuthError || !updatedAuth.user) {
        console.error('[PATCH /api/admin/users/:id] Error al actualizar Auth:', updateAuthError?.message);
        await rollbackProfile();
        return NextResponse.json(
          { error: 'No se pudo sincronizar la cuenta de autenticación. Se revirtieron los cambios.' },
          { status: 500 }
        );
      }
      updatedAuthUser = updatedAuth.user;
    } catch (authEx) {
      console.error('[PATCH /api/admin/users/:id] Excepción al actualizar Auth:', authEx);
      await rollbackProfile();
      return NextResponse.json(
        { error: 'No se pudo sincronizar la cuenta de autenticación. Se revirtieron los cambios.' },
        { status: 500 }
      );
    }

    const updatedProfile = updatedData as ProfileRow;
    const managedUser: ManagedUser = {
      id: updatedProfile.id,
      email: updatedAuthUser.email || 'Sin correo',
      full_name: updatedProfile.full_name,
      phone: updatedProfile.phone ?? null,
      role: updatedProfile.role,
      is_active: updatedProfile.is_active,
      can_order: updatedProfile.can_order === true,
      document_type: updatedProfile.document_type ?? null,
      document_number: updatedProfile.document_number ?? null,
      company_name: updatedProfile.company_name ?? null,
      business_type: updatedProfile.business_type ?? null,
      default_address: updatedProfile.default_address ?? null,
      default_district: updatedProfile.default_district ?? null,
      credit_enabled: updatedProfile.credit_enabled === true,
      credit_limit: roundMoney(Number(updatedProfile.credit_limit ?? 0)),
      created_at: updatedProfile.created_at,
      updated_at: updatedProfile.updated_at,
      last_sign_in_at: updatedAuthUser.last_sign_in_at || null,
    };

    return NextResponse.json({ user: managedUser }, { status: 200 });
  } catch (err) {
    console.error('[PATCH /api/admin/users/:id] Error inesperado:', err);
    return NextResponse.json(
      { error: 'Error interno al actualizar usuario.' },
      { status: 500 }
    );
  }
}
