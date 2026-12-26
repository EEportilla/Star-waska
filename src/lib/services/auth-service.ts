import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { Profile, UserRole } from '@/types';

export interface AuthResult {
  success: boolean;
  user?: User;
  profile?: Profile;
  role?: UserRole;
  redirectUrl?: string;
  error?: string;
}

const VALID_ROLES: ReadonlySet<UserRole> = new Set([
  'admin',
  'cashier',
  'driver',
  'customer',
]);

function resolveProfileRole(roleValue: unknown): UserRole {
  if (typeof roleValue === 'string' && VALID_ROLES.has(roleValue as UserRole)) {
    return roleValue as UserRole;
  }
  return 'customer';
}

/**
 * Mapeo oficial de roles a rutas principales del sistema
 */
export const ROLE_REDIRECTS: Record<UserRole, string> = {
  admin: '/admin',
  cashier: '/pos',
  driver: '/delivery',
  customer: '/',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrador Gerencial',
  cashier: 'Cajero Mostrador POS',
  driver: 'Repartidor Logístico',
  customer: 'Cliente B2B / Minorista',
};

function translateAuthError(rawMessage?: string): string {
  const normalized = (rawMessage || '').toLowerCase();
  if (normalized.includes('invalid login credentials')) {
    return 'Credenciales inválidas. Verifica tu correo y contraseña.';
  }
  if (normalized.includes('email not confirmed')) {
    return 'Tu correo electrónico aún no ha sido confirmado.';
  }
  if (normalized.includes('too many requests') || normalized.includes('rate limit')) {
    return 'Demasiados intentos de acceso. Espera un momento e intenta nuevamente.';
  }
  return 'No se pudo completar la verificación de acceso en este momento. Intenta nuevamente.';
}

/**
 * Autentica al usuario contra Supabase Auth y consulta su rol en la tabla public.profiles
 */
export async function signInWithCredentials(
  email: string,
  password: string
): Promise<AuthResult> {
  const supabase = createClient();
  const cleanEmail = email.trim().toLowerCase();

  try {
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (authError || !authData.user) {
      return {
        success: false,
        error: translateAuthError(authError?.message),
      };
    }

    const user = authData.user;

    // Consultar perfil y rol exclusivamente en public.profiles (fail-closed, nunca user_metadata)
    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select(
        'id, full_name, phone, role, is_active, can_order, document_type, document_number, company_name, business_type, default_address, default_district, credit_enabled, credit_limit, created_at, updated_at'
      )
      .eq('id', user.id)
      .single();

    if (profileError || !profileData) {
      await supabase.auth.signOut();
      return {
        success: false,
        error: 'No se pudo verificar tu perfil de acceso. Contacta al administrador.',
      };
    }

    const profile = profileData as Profile;

    if (profile.is_active === false) {
      await supabase.auth.signOut();
      return {
        success: false,
        error: 'Tu cuenta se encuentra desactivada. Contacta al administrador.',
      };
    }

    const role = resolveProfileRole(profile.role);
    const redirectUrl = ROLE_REDIRECTS[role] || '/';

    return {
      success: true,
      user,
      profile,
      role,
      redirectUrl,
    };
  } catch {
    return {
      success: false,
      error: 'No se pudo conectar con el servidor de autenticación. Intenta nuevamente.',
    };
  }
}

/**
 * Obtiene la sesión actual y el perfil en BD del usuario logueado
 */
export async function getCurrentUserProfile(): Promise<{
  user: User | null;
  profile: Profile | null;
  role: UserRole | null;
}> {
  const supabase = createClient();

  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return { user: null, profile: null, role: null };
    }

    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select(
        'id, full_name, phone, role, is_active, can_order, document_type, document_number, company_name, business_type, default_address, default_district, credit_enabled, credit_limit, created_at, updated_at'
      )
      .eq('id', user.id)
      .single();

    if (profileError || !profileData) {
      return { user: null, profile: null, role: null };
    }

    const profile = profileData as Profile;

    if (profile.is_active === false) {
      await supabase.auth.signOut();
      return { user: null, profile: null, role: null };
    }

    const role = resolveProfileRole(profile.role);

    return {
      user,
      profile,
      role,
    };
  } catch {
    return { user: null, profile: null, role: null };
  }
}

/**
 * Cierra la sesión activa en Supabase
 */
export async function signOutUser(): Promise<void> {
  const supabase = createClient();
  await supabase.auth.signOut();
}
