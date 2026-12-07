import { redirect } from "next/navigation";
import { sanitizeInternalRedirectPath } from "@/lib/auth-routes";

interface LegacyLoginRedirectProps {
  searchParams?: {
    redirectedFrom?: string | string[];
    reason?: string | string[];
  };
}

/**
 * La ruta /login fue retirada en favor del inicio de sesión unificado vía AuthModal en /tienda.
 * Se mantiene esta redirección en servidor para compatibilidad con marcadores o enlaces previos.
 */
export default function LegacyLoginRedirectPage({ searchParams }: LegacyLoginRedirectProps) {
  const params = new URLSearchParams();
  params.set("auth", "login");

  const rawRedirect = Array.isArray(searchParams?.redirectedFrom)
    ? searchParams?.redirectedFrom[0]
    : searchParams?.redirectedFrom;
  const safeRedirect = sanitizeInternalRedirectPath(rawRedirect);
  if (safeRedirect) {
    params.set("redirectedFrom", safeRedirect);
  }

  const rawReason = Array.isArray(searchParams?.reason)
    ? searchParams?.reason[0]
    : searchParams?.reason;
  if (rawReason === "inactive") {
    params.set("reason", "inactive");
  }

  redirect(`/tienda?${params.toString()}`);
}
