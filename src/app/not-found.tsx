import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-slate-950">
      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 mb-6">
        <AlertCircle className="w-12 h-12" />
      </div>
      <h1 className="text-3xl font-extrabold text-white mb-2">404 - Página no encontrada</h1>
      <p className="text-slate-400 max-w-md mb-8">
        La ruta solicitada no existe o fue reubicada en el sistema StarWaska.
      </p>
      <Link
        href="/"
        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold transition-all shadow-lg shadow-amber-500/20"
      >
        <ArrowLeft className="w-4 h-4" />
        Volver al Panel Principal
      </Link>
    </div>
  );
}
