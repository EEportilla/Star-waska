"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("StarWaska Application Error:", error);
  }, [error]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-slate-950">
      <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 mb-6">
        <AlertTriangle className="w-12 h-12" />
      </div>
      <h1 className="text-3xl font-extrabold text-white mb-2">Error inesperado</h1>
      <p className="text-slate-400 max-w-md mb-8">
        Ocurrió una excepción al procesar la solicitud en el sistema.
      </p>
      <button
        onClick={() => reset()}
        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold transition-all shadow-lg shadow-rose-500/20"
      >
        <RotateCcw className="w-4 h-4" />
        Reintentar operación
      </button>
    </div>
  );
}
