"use client";

import { Product } from "@/types";
import { formatCurrency } from "@/lib/utils";
import { AlertCircle, Plus, Package } from "lucide-react";
import { ProductImage } from "@/components/ui/ProductImage";

interface ProductGridProps {
  products: Product[];
  onAddToCart: (product: Product, unitType?: "unit" | "case") => void;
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
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-2.5 sm:gap-3 select-none lg:overflow-y-auto lg:pr-1">
      {products.map((product) => {
        const isOutOfStock = product.current_stock <= 0;
        const isLowStock = !isOutOfStock && product.current_stock <= product.min_stock_alert;
        const unitsPerCase =
          product.units_per_case && product.units_per_case >= 1
            ? product.units_per_case
            : 12;
        const hasCasePrice =
          product.case_price !== null &&
          product.case_price !== undefined &&
          Number(product.case_price) > 0;
        const canSellCase = hasCasePrice && product.current_stock >= unitsPerCase;

        return (
          <div
            key={product.id}
            className={`group relative flex flex-col justify-between p-2.5 sm:p-3 rounded-xl border text-left transition-all duration-150 shadow-sm ${
              isOutOfStock
                ? "bg-zinc-100/60 border-zinc-200 opacity-60"
                : "bg-white hover:bg-zinc-50/80 border-zinc-200 hover:border-zinc-400 hover:shadow-md"
            }`}
          >
            {/* Clickable Top Area -> Adds 1 Unit */}
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => onAddToCart(product, "unit")}
              className="flex flex-col text-left w-full disabled:cursor-not-allowed active:scale-[0.99] transition-transform"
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
                    ? `Bajo: ${product.current_stock}`
                    : `Stock: ${product.current_stock}`}
                </span>

                {product.barcode && (
                  <span className="hidden sm:inline text-[10px] font-mono text-slate-400 truncate max-w-[70px]">
                    {product.barcode}
                  </span>
                )}
              </div>

              {/* Product Image & Info */}
              <div className="flex flex-col items-center text-center my-1 w-full">
                <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-lg overflow-hidden bg-zinc-100 mb-2 border border-zinc-200 group-hover:border-zinc-300 transition-colors">
                  <ProductImage
                    src={product.image_url}
                    alt={product.name}
                    sizes="(max-width: 640px) 80px, 96px"
                    className="object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                </div>

                <h4 className="text-xs sm:text-sm font-bold text-zinc-900 line-clamp-2 leading-tight group-hover:text-zinc-700 transition-colors w-full">
                  {product.name}
                </h4>
                <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                  {product.description || "Bebida StarWaska"}
                </p>
              </div>
            </button>

            {/* Bottom Action Buttons: Unit & Case */}
            <div className="mt-2 pt-2 border-t border-slate-100 w-full space-y-1.5">
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() => onAddToCart(product, "unit")}
                className="w-full py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-slate-900 border border-slate-200 text-xs font-bold flex items-center justify-between gap-1 transition-colors"
              >
                <span className="inline-flex items-center gap-1 text-[11px] text-zinc-600">
                  <Plus className="w-3 h-3 text-emerald-600" />
                  <span>Unid.</span>
                </span>
                <span className="font-mono font-black text-zinc-900">
                  {formatCurrency(product.price)}
                </span>
              </button>

              {hasCasePrice && (
                <button
                  type="button"
                  disabled={!canSellCase}
                  onClick={() => onAddToCart(product, "case")}
                  className="w-full py-1.5 px-2 rounded-lg bg-primary hover:bg-primary-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-black flex items-center justify-between gap-1 shadow-sm transition-colors"
                  title={
                    canSellCase
                      ? `Añadir 1 Caja (${unitsPerCase} unidades)`
                      : `Requiere al menos ${unitsPerCase} unidades en stock`
                  }
                >
                  <span className="inline-flex items-center gap-1 text-[11px] truncate">
                    <Package className="w-3 h-3 flex-shrink-0" />
                    <span>Caja x{unitsPerCase}</span>
                  </span>
                  <span className="font-mono font-black flex-shrink-0">
                    {formatCurrency(Number(product.case_price))}
                  </span>
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
