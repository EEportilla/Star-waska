import { createServerSupabaseClient } from '@/lib/supabase/server';

export type AdminSessionResult =
  | {
      ok: true;
      userId: string;
      email: string;
      fullName: string;
    }
  | {
      ok: false;
      status: 401 | 403;
      error: string;
    };

/**
 * Guard fail-closed para endpoints administrativos.
 * Verifica la sesión JWT real en Supabase Auth (getUser) y comprueba role='admin' e is_active=true en public.profiles.
 */
export async function requireAdminSession(): Promise<AdminSessionResult> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('mock')) {
    return {
      ok: false,
      status: 401,
      error: 'Servicio de autenticación no disponible.',
    };
  }

  const supabase = createServerSupabaseClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      status: 401,
      error: 'Debes iniciar sesión para realizar esta acción.',
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, full_name, role, is_active')
    .eq('id', user.id)
    .single();

  if (
    profileError ||
    !profile ||
    profile.is_active !== true ||
    profile.role !== 'admin'
  ) {
    return {
      ok: false,
      status: 403,
      error: 'Acceso denegado. Se requiere un administrador activo.',
    };
  }

  return {
    ok: true,
    userId: user.id,
    email: user.email || '',
    fullName: profile.full_name || 'Administrador',
  };
}
