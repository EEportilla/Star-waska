import type { UserRole } from '@/types';

export const PROTECTED_ROUTES: ReadonlyArray<{
  prefix: string;
  roles: readonly UserRole[];
}> = [
  { prefix: '/admin', roles: ['admin'] },
  { prefix: '/inventario', roles: ['admin'] },
  { prefix: '/reportes', roles: ['admin'] },
  { prefix: '/usuarios', roles: ['admin'] },
  { prefix: '/configuracion', roles: ['admin'] },
  { prefix: '/pos', roles: ['admin', 'cashier'] },
  { prefix: '/delivery', roles: ['admin', 'driver'] },
  { prefix: '/mis-pedidos', roles: ['admin', 'cashier', 'driver', 'customer'] },
];

export function matchProtectedRoute(pathname: string) {
  return PROTECTED_ROUTES.find(
    (route) => pathname === route.prefix || pathname.startsWith(`${route.prefix}/`)
  );
}

/**
 * Valida estrictamente que una ruta de redirección interna pertenezca a una ruta protegida conocida
 * (previene Open Redirect con //evil.com, esquemas o backslashes).
 */
export function sanitizeInternalRedirectPath(rawPath?: string | null): string | null {
  if (!rawPath) return null;
  const trimmed = rawPath.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.includes('//') ||
    trimmed.includes('..') ||
    trimmed.includes('\\') ||
    trimmed.includes(':') ||
    /[\x00-\x1f\x7f]/.test(trimmed)
  ) {
    return null;
  }

  const pathnameOnly = trimmed.split('?')[0]?.split('#')[0] || '';
  if (!matchProtectedRoute(pathnameOnly)) {
    return null;
  }

  return pathnameOnly;
}

export function isRouteAllowedForRole(pathname: string, role: UserRole): boolean {
  const matched = matchProtectedRoute(pathname);
  if (!matched) return false;
  return matched.roles.includes(role);
}
