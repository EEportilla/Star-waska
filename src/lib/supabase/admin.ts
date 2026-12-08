import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface AdminClientResult {
  client: SupabaseClient | null;
  error: string | null;
}

/**
 * Cliente administrativo de Supabase (service_role).
 * USO EXCLUSIVO EN SERVIDOR (Route Handlers / Server Actions). Nunca importar desde componentes cliente.
 */
export function getSupabaseAdminClient(): AdminClientResult {
  if (typeof window !== 'undefined') {
    throw new Error('getSupabaseAdminClient solo puede ejecutarse en el servidor.');
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey || supabaseUrl.includes('mock')) {
    console.error(
      '[getSupabaseAdminClient] Configuración incompleta del cliente administrativo (verifica SUPABASE_SERVICE_ROLE_KEY).'
    );
    return {
      client: null,
      error:
        'El servicio de administración de usuarios no está configurado en el servidor.',
    };
  }

  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return { client, error: null };
}
