"use client";

import { Product } from "@/types";
import { formatCurrency } from "@/lib/utils";
import { AlertCircle, Plus, Sparkles } from "lucide-react";
import Image from "next/image";

interface ProductGridProps {
  products: Product[];
  onAddToCart: (product: Product) => void;
}

export function ProductGrid({ products, onAddToCart }: ProductGridProps) {
  if (products.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-white rounded-xl border border-dashed border-slate-300">
        <AlertCircle className="w-10 h-10 text-slate-400 mb-2" />
        <h3 className="text-sm font-bold text-slate-700">No se encontraron productos</h3>
        <p className="text-xs text-slate-500 max-w-sm mt-1">
          Intenta cambiar de categoría o buscar con otro término en el mostrador.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-3 select-none overflow-y-auto pr-1">
      {products.map((product) => {
        const isOutOfStock = product.current_stock <= 0;
        const isLowStock = !isOutOfStock && product.current_stock <= product.min_stock_alert;

        return (
          <button
            key={product.id}
            type="button"
            disabled={isOutOfStock}
            onClick={() => onAddToCart(product)}
            className={`group relative flex flex-col justify-between p-3 rounded-xl border text-left transition-all duration-150 shadow-sm ${
              isOutOfStock
                ? "bg-slate-100/60 border-slate-200 opacity-60 cursor-not-allowed"
                : "bg-white hover:bg-slate-50/80 border-slate-200 hover:border-amber-500/80 hover:shadow-md active:scale-[0.98]"
            }`}
          >
            {/* Top Bar: Stock Tag */}
            <div className="flex items-center justify-between gap-1 mb-2 w-full">
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider ${
                  isOutOfStock
                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                    : isLowStock
                    ? "bg-amber-50 text-amber-800 border border-amber-300 animate-pulse font-extrabold"
                    : "bg-slate-100 text-slate-700 border border-slate-200"
                }`}
              >
                {isOutOfStock
                  ? "Agotado"
                  : isLowStock
                  ? `Stock Crítico: ${product.current_stock}`
                  : `Stock: ${product.current_stock}`}
              </span>

              {product.barcode && (
                <span className="text-[10px] font-mono text-slate-400 truncate max-w-[70px]">
                  {product.barcode}
                </span>
              )}
            </div>

            {/* Product Image & Info */}
            <div className="flex flex-col items-center text-center my-1 w-full">
              <div className="relative w-24 h-24 sm:w-26 sm:h-26 rounded-lg overflow-hidden bg-slate-100 mb-2 border border-slate-200 group-hover:border-amber-300 transition-colors">
                {product.image_url ? (
                  <Image
                    src={product.image_url}
                    alt={product.name}
                    fill
                    sizes="(max-width: 640px) 96px, 110px"
                    className="object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400">
                    <Sparkles className="w-6 h-6 text-slate-300" />
                  </div>
                )}
              </div>

              <h4 className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-2 leading-tight group-hover:text-amber-700 transition-colors w-full">
                {product.name}
              </h4>
              <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                {product.description || "Bebida StarWaska"}
              </p>
            </div>

            {/* Bottom Bar: Price & Touch Add Icon */}
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 w-full">
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-500 uppercase font-semibold">Precio</span>
                <span className="text-sm sm:text-base font-extrabold text-slate-900 font-mono">
                  {formatCurrency(product.price)}
                </span>
              </div>

              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
                  isOutOfStock
                    ? "bg-slate-200 text-slate-400"
                    : "bg-amber-500 group-hover:bg-amber-600 text-white shadow-sm"
                }`}
              >
                <Plus className="w-4 h-4 font-bold" />
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
