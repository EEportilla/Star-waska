import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { UserRole } from '@/types';
import { matchProtectedRoute } from '@/lib/auth-routes';

const ROLE_HOME: Record<UserRole, string> = {
  admin: '/admin',
  cashier: '/pos',
  driver: '/delivery',
  customer: '/tienda',
};

function buildModalLoginRedirect(
  request: NextRequest,
  options?: { redirectedFrom?: string; reason?: 'inactive' }
): NextResponse {
  const targetUrl = request.nextUrl.clone();
  targetUrl.pathname = '/tienda';
  targetUrl.search = '';
  targetUrl.searchParams.set('auth', 'login');
  if (options?.redirectedFrom) {
    targetUrl.searchParams.set('redirectedFrom', options.redirectedFrom);
  }
  if (options?.reason) {
    targetUrl.searchParams.set('reason', options.reason);
  }
  return NextResponse.redirect(targetUrl);
}

function isValidRole(value: unknown): value is UserRole {
  return value === 'admin' || value === 'cashier' || value === 'driver' || value === 'customer';
}

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const { pathname } = request.nextUrl;
  const matchedRoute = matchProtectedRoute(pathname);

  if (!matchedRoute) {
    return supabaseResponse;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Fail-closed: nunca permitir acceso a rutas privadas si falta configuración de Supabase
  if (!supabaseUrl || !supabaseKey || supabaseUrl.includes('mock')) {
    return buildModalLoginRedirect(request, { redirectedFrom: pathname });
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: Record<string, unknown> }>) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  let user = null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (!error) {
      user = data.user;
    }
  } catch (err) {
    console.warn('Middleware: error al verificar sesión:', err);
  }

  if (!user) {
    return buildModalLoginRedirect(request, { redirectedFrom: pathname });
  }

  // Verificar rol y estado activo exclusivamente en public.profiles (RBAC en servidor, fail-closed)
  let profile: { role: unknown; is_active: boolean } | null = null;
  let profileError: unknown = null;
  try {
    const result = await supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', user.id)
      .single();
    profile = result.data;
    profileError = result.error;
  } catch (err) {
    profileError = err;
  }

  if (profileError || !profile || profile.is_active !== true || !isValidRole(profile.role)) {
    return buildModalLoginRedirect(request, {
      reason: profile?.is_active === false ? 'inactive' : undefined,
    });
  }

  const userRole: UserRole = profile.role;

  if (!matchedRoute.roles.includes(userRole)) {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = ROLE_HOME[userRole] || '/';
    homeUrl.search = '';
    return NextResponse.redirect(homeUrl);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/pos/:path*',
    '/inventario/:path*',
    '/delivery/:path*',
    '/reportes/:path*',
    '/usuarios/:path*',
    '/configuracion/:path*',
    '/mis-pedidos/:path*',
  ],
};
