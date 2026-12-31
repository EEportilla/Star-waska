import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { Profile, UserRole } from '@/types';

export type AuthErrorCode =
  | 'email_not_confirmed'
  | 'invalid_credentials'
  | 'rate_limited'
  | 'generic';

export interface AuthResult {
  success: boolean;
  user?: User;
  profile?: Profile;
  role?: UserRole;
  redirectUrl?: string;
  error?: string;
  errorCode?: AuthErrorCode;
}

export interface B2BRegistrationInput {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  documentType: 'dni' | 'ruc';
  documentNumber: string;
  companyName?: string;
  businessType?: string;
  defaultAddress: string;
  defaultDistrict: string;
}

export interface RegisterB2BResult {
  success: boolean;
  requiresEmailConfirmation?: boolean;
  email?: string;
  error?: string;
}

export interface VerifyOtpResult {
  success: boolean;
  profile?: Profile;
  canOrder?: boolean;
  requireClientApproval?: boolean;
  error?: string;
}

export interface ResendOtpResult {
  success: boolean;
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

function classifyAuthError(rawMessage?: string): { message: string; code: AuthErrorCode } {
  const normalized = (rawMessage || '').toLowerCase();
  if (normalized.includes('invalid login credentials')) {
    return {
      message: 'Credenciales inválidas. Verifica tu correo y contraseña.',
      code: 'invalid_credentials',
    };
  }
  if (normalized.includes('email not confirmed')) {
    return {
      message: 'Tu correo electrónico aún no ha sido confirmado.',
      code: 'email_not_confirmed',
    };
  }
  if (normalized.includes('too many requests') || normalized.includes('rate limit') || normalized.includes('security purposes')) {
    return {
      message: 'Demasiados intentos recientes. Espera unos segundos e intenta nuevamente.',
      code: 'rate_limited',
    };
  }
  if (normalized.includes('token has expired') || normalized.includes('otp_expired') || normalized.includes('invalid token') || normalized.includes('expired or is invalid')) {
    return {
      message: 'El código de verificación es incorrecto o ha expirado. Solicita uno nuevo.',
      code: 'generic',
    };
  }
  if (normalized.includes('user already registered')) {
    return {
      message: 'Ya existe una cuenta registrada con este correo. Intenta iniciar sesión.',
      code: 'generic',
    };
  }
  if (normalized.includes('password should be at least')) {
    return {
      message: 'La contraseña debe tener al menos 8 caracteres.',
      code: 'generic',
    };
  }
  return {
    message: 'No se pudo completar la operación de autenticación. Intenta nuevamente.',
    code: 'generic',
  };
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
      const classified = classifyAuthError(authError?.message);
      return {
        success: false,
        error: classified.message,
        errorCode: classified.code,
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
 * Registra un nuevo cliente B2B mediante Supabase Auth (envía código OTP de 6 dígitos al correo).
 * El trigger public.handle_new_user() fuerza siempre role='customer', can_order=false, credit_limit=0.
 */
export async function registerB2BClient(
  input: B2BRegistrationInput
): Promise<RegisterB2BResult> {
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanName = input.fullName.trim();
  const cleanPhone = input.phone.trim();
  const phoneDigits = cleanPhone.replace(/\D/g, '');
  const docNumber = input.documentNumber.trim();
  const cleanCompany = (input.companyName || '').trim();
  const cleanBusinessType = (input.businessType || '').trim();
  const cleanAddress = input.defaultAddress.trim();
  const cleanDistrict = input.defaultDistrict.trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { success: false, error: 'Ingresa un correo electrónico válido.' };
  }
  if (input.password.length < 8 || input.password.length > 128) {
    return { success: false, error: 'La contraseña debe tener entre 8 y 128 caracteres.' };
  }
  if (cleanName.length < 2) {
    return { success: false, error: 'Ingresa tu nombre y apellido completo.' };
  }
  if (phoneDigits.length < 7 || phoneDigits.length > 15) {
    return { success: false, error: 'Ingresa un teléfono o WhatsApp válido (7 a 15 dígitos).' };
  }
  if (input.documentType === 'dni' && !/^\d{8}$/.test(docNumber)) {
    return { success: false, error: 'El DNI debe tener exactamente 8 dígitos numéricos.' };
  }
  if (input.documentType === 'ruc') {
    if (!/^\d{11}$/.test(docNumber)) {
      return { success: false, error: 'El RUC debe tener exactamente 11 dígitos numéricos.' };
    }
    if (cleanCompany.length < 2) {
      return { success: false, error: 'La Razón Social es obligatoria para cuentas con RUC.' };
    }
  }
  if (cleanAddress.length < 4) {
    return { success: false, error: 'Ingresa tu dirección principal de entrega.' };
  }
  if (cleanDistrict.length < 2) {
    return { success: false, error: 'Ingresa el distrito o zona de entrega.' };
  }

  const supabase = createClient();

  try {
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: input.password,
      options: {
        data: {
          full_name: cleanName,
          phone: cleanPhone,
          document_type: input.documentType,
          document_number: docNumber,
          company_name: cleanCompany || null,
          business_type: cleanBusinessType || null,
          default_address: cleanAddress,
          default_district: cleanDistrict,
        },
      },
    });

    if (error) {
      const classified = classifyAuthError(error.message);
      return { success: false, error: classified.message };
    }

    // Anti-enumeración estricta: si el correo ya existe (identities: []), mantener
    // el mismo flujo hacia OTP sin revelar si la cuenta ya estaba registrada.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return {
        success: true,
        requiresEmailConfirmation: true,
        email: cleanEmail,
      };
    }

    const requiresConfirmation = !data.session;
    return {
      success: true,
      requiresEmailConfirmation: requiresConfirmation,
      email: cleanEmail,
    };
  } catch {
    return {
      success: false,
      error: 'No se pudo conectar con el servidor de registro. Intenta nuevamente.',
    };
  }
}

/**
 * Verifica el código OTP de 6 dígitos enviado al correo durante el registro B2B.
 */
export async function verifySignupOtp(
  email: string,
  token: string
): Promise<VerifyOtpResult> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanToken = token.trim().replace(/\s+/g, '');

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return {
      success: false,
      error: 'Ingresa un correo electrónico válido.',
    };
  }
  if (!/^\d{6}$/.test(cleanToken)) {
    return {
      success: false,
      error: 'El código de verificación debe tener exactamente 6 dígitos numéricos.',
    };
  }

  const supabase = createClient();

  try {
    const { data, error } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanToken,
      type: 'signup',
    });

    if (error || !data.user) {
      const classified = classifyAuthError(error?.message);
      return { success: false, error: classified.message };
    }

    const [
      { data: profileData, error: profileError },
      { data: settingsData, error: settingsError },
    ] = await Promise.all([
      supabase
        .from('profiles')
        .select(
          'id, full_name, phone, role, is_active, can_order, document_type, document_number, company_name, business_type, default_address, default_district, credit_enabled, credit_limit, created_at, updated_at'
        )
        .eq('id', data.user.id)
        .single(),
      supabase
        .from('store_settings')
        .select('require_client_approval')
        .eq('id', 1)
        .maybeSingle(),
    ]);

    if (profileError || !profileData) {
      await supabase.auth.signOut();
      return {
        success: false,
        error: 'No se pudo verificar tu perfil de acceso tras confirmar el correo. Contacta al administrador.',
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

    const requireClientApproval =
      !settingsError && typeof settingsData?.require_client_approval === 'boolean'
        ? settingsData.require_client_approval
        : true;
    const canOrder =
      profile.is_active === true &&
      (profile.can_order === true || (!settingsError && !requireClientApproval));

    return {
      success: true,
      profile,
      canOrder,
      requireClientApproval,
    };
  } catch {
    return {
      success: false,
      error: 'No se pudo verificar el código en este momento. Intenta nuevamente.',
    };
  }
}

/**
 * Reenvía el código OTP de confirmación de registro al correo indicado.
 */
export async function resendSignupOtp(email: string): Promise<ResendOtpResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { success: false, error: 'Ingresa un correo electrónico válido.' };
  }

  const supabase = createClient();

  try {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: cleanEmail,
    });

    if (error) {
      const classified = classifyAuthError(error.message);
      return { success: false, error: classified.message };
    }

    return { success: true };
  } catch {
    return {
      success: false,
      error: 'No se pudo reenviar el código de verificación. Intenta nuevamente.',
    };
  }
}

/**
 * Cierra la sesión activa en Supabase
 */
export async function signOutUser(): Promise<void> {
  const supabase = createClient();
  await supabase.auth.signOut();
}
