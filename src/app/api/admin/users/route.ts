import { NextResponse } from 'next/server';
import type { ManagedUser, UserRole } from '@/types';
import { requireAdminSession } from '@/lib/supabase/require-admin';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

const VALID_ROLES: ReadonlySet<UserRole> = new Set([
  'admin',
  'cashier',
  'driver',
  'customer',
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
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

interface ProfileRow {
  id: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * GET /api/admin/users
 * Lista todos los usuarios combinando public.profiles con auth.users (solo admin activo).
 */
export async function GET() {
  const session = await requireAdminSession();
  if (!session.ok) {
    return NextResponse.json({ error: session.error }, { status: session.status });
  }

  const { client: adminClient, error: adminError } = getSupabaseAdminClient();
  if (!adminClient) {
    return NextResponse.json({ error: adminError }, { status: 503 });
  }

  try {
    const { data: profilesData, error: profilesError } = await adminClient
      .from('profiles')
      .select('id, full_name, phone, role, is_active, created_at, updated_at')
      .order('created_at', { ascending: false });

    if (profilesError) {
      console.error('[GET /api/admin/users] Error al consultar profiles:', profilesError.message);
      return NextResponse.json(
        { error: 'No se pudo obtener la lista de perfiles.' },
        { status: 500 }
      );
    }

    // Recorrer páginas de auth.users de forma segura (hasta 10 páginas = 2000 usuarios)
    const authUserMap = new Map<string, { email: string; last_sign_in_at: string | null }>();
    const perPage = 200;
    for (let page = 1; page <= 10; page += 1) {
      const { data: authPage, error: authListError } = await adminClient.auth.admin.listUsers({
        page,
        perPage,
      });

      if (authListError) {
        console.error('[GET /api/admin/users] Error al consultar auth.users:', authListError.message);
        return NextResponse.json(
          { error: 'No se pudo sincronizar la información de autenticación.' },
          { status: 500 }
        );
      }

      const batch = authPage?.users || [];
      for (const u of batch) {
        authUserMap.set(u.id, {
          email: u.email || '',
          last_sign_in_at: u.last_sign_in_at || null,
        });
      }

      if (batch.length < perPage) break;
    }

    const users: ManagedUser[] = ((profilesData || []) as ProfileRow[]).map((profile) => {
      const authMeta = authUserMap.get(profile.id);
      return {
        id: profile.id,
        email: authMeta?.email || 'Sin correo',
        full_name: profile.full_name || 'Sin nombre',
        phone: profile.phone ?? null,
        role: isValidRole(profile.role) ? profile.role : 'customer',
        is_active: profile.is_active !== false,
        created_at: profile.created_at,
        updated_at: profile.updated_at,
        last_sign_in_at: authMeta?.last_sign_in_at ?? null,
      };
    });

    return NextResponse.json(
      { users, currentUserId: session.userId },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('[GET /api/admin/users] Error inesperado:', err);
    return NextResponse.json(
      { error: 'Error interno al cargar usuarios.' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/users
 * Crea un usuario en Supabase Auth y configura su perfil/rol en public.profiles (con rollback si falla).
 */
export async function POST(request: Request) {
  const session = await requireAdminSession();
  if (!session.ok) {
    return NextResponse.json({ error: session.error }, { status: session.status });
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

  const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const rawPassword = typeof body.password === 'string' ? body.password : '';
  const rawFullName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
  const rawRole = body.role;
  if (body.is_active !== undefined && typeof body.is_active !== 'boolean') {
    return NextResponse.json({ error: 'El estado activo debe ser booleano.' }, { status: 400 });
  }
  const isActive = body.is_active ?? true;
  const phoneCheck = normalizePhone(body.phone);

  if (!rawEmail || rawEmail.length > 254 || !EMAIL_RE.test(rawEmail)) {
    return NextResponse.json(
      { error: 'Ingresa un correo electrónico válido.' },
      { status: 400 }
    );
  }

  if (rawPassword.length < 8 || rawPassword.length > 72) {
    return NextResponse.json(
      { error: 'La contraseña debe tener entre 8 y 72 caracteres.' },
      { status: 400 }
    );
  }

  if (rawFullName.length < 2 || rawFullName.length > 120) {
    return NextResponse.json(
      { error: 'El nombre completo debe tener entre 2 y 120 caracteres.' },
      { status: 400 }
    );
  }

  if (!isValidRole(rawRole)) {
    return NextResponse.json(
      { error: 'El rol seleccionado no es válido.' },
      { status: 400 }
    );
  }

  if (!phoneCheck.valid) {
    return NextResponse.json(
      { error: 'El número de teléfono contiene caracteres inválidos o longitud incorrecta.' },
      { status: 400 }
    );
  }

  try {
    const { data: createdAuth, error: createAuthError } = await adminClient.auth.admin.createUser({
      email: rawEmail,
      password: rawPassword,
      email_confirm: true,
      user_metadata: {
        full_name: rawFullName,
      },
      ...(isActive ? {} : { ban_duration: '876000h' }),
    });

    if (createAuthError || !createdAuth.user) {
      const msg = (createAuthError?.message || '').toLowerCase();
      if (msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
        return NextResponse.json(
          { error: 'Ya existe una cuenta registrada con ese correo electrónico.' },
          { status: 409 }
        );
      }
      console.error('[POST /api/admin/users] Error al crear en Auth:', createAuthError?.message);
      return NextResponse.json(
        { error: 'No se pudo crear la cuenta de acceso en autenticación.' },
        { status: 400 }
      );
    }

    const newUserId = createdAuth.user.id;
    const nowIso = new Date().toISOString();

    const rollbackAuthUser = async () => {
      try {
        const { error: rbError } = await adminClient.auth.admin.deleteUser(newUserId);
        if (rbError) {
          console.error('[POST /api/admin/users] Error en rollback deleteUser:', rbError.message);
        }
      } catch (rbErr) {
        console.error('[POST /api/admin/users] Excepción en rollback deleteUser:', rbErr);
      }
    };

    let savedProfile: ProfileRow | null = null;
    try {
      const { data: profileData, error: profileError } = await adminClient
        .from('profiles')
        .upsert(
          {
            id: newUserId,
            full_name: rawFullName,
            phone: phoneCheck.value,
            role: rawRole,
            is_active: isActive,
            updated_at: nowIso,
          },
          { onConflict: 'id' }
        )
        .select('id, full_name, phone, role, is_active, created_at, updated_at')
        .single();

      if (profileError || !profileData) {
        console.error('[POST /api/admin/users] Error al guardar perfil:', profileError?.message);
        await rollbackAuthUser();
        return NextResponse.json(
          { error: 'No se pudo guardar el perfil del usuario. Se revirtió la operación.' },
          { status: 500 }
        );
      }

      savedProfile = profileData as ProfileRow;
    } catch (profileEx) {
      console.error('[POST /api/admin/users] Excepción al guardar perfil:', profileEx);
      await rollbackAuthUser();
      return NextResponse.json(
        { error: 'No se pudo guardar el perfil del usuario. Se revirtió la operación.' },
        { status: 500 }
      );
    }

    const profileRow = savedProfile;
    const managedUser: ManagedUser = {
      id: profileRow.id,
      email: createdAuth.user.email || rawEmail,
      full_name: profileRow.full_name,
      phone: profileRow.phone ?? null,
      role: profileRow.role,
      is_active: profileRow.is_active,
      created_at: profileRow.created_at,
      updated_at: profileRow.updated_at,
      last_sign_in_at: createdAuth.user.last_sign_in_at || null,
    };

    return NextResponse.json({ user: managedUser }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/admin/users] Error inesperado:', err);
    return NextResponse.json(
      { error: 'Error interno al crear usuario.' },
      { status: 500 }
    );
  }
}
