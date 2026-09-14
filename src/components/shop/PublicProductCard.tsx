"use client";

import { Product } from "@/types";
import { formatCurrency } from "@/lib/utils";
import { Plus, Package, Sparkles, Building2 } from "lucide-react";
import Image from "next/image";

interface PublicProductCardProps {
  product: Product;
  categoryName?: string;
  onAddToCart: (product: Product, unitType: 'unit' | 'case') => void;
}

export function PublicProductCard({
  product,
  categoryName,
  onAddToCart,
}: PublicProductCardProps) {
  const isOutOfStock = product.current_stock <= 0;

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col justify-between group">
      {/* Top Image Box */}
      <div className="relative w-full aspect-square bg-slate-100 p-4 flex items-center justify-center overflow-hidden border-b border-slate-100">
        {categoryName && (
          <span className="absolute top-2.5 left-2.5 z-10 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/95 text-slate-700 border border-slate-200/80 shadow-2xs backdrop-blur-xs">
            {categoryName}
          </span>
        )}

        {product.case_price && (
          <span className="absolute top-2.5 right-2.5 z-10 text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-300">
            Lote B2B
          </span>
        )}

        {product.image_url ? (
          <Image
            src={product.image_url}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-400">
            <Sparkles className="w-8 h-8 text-slate-300" />
          </div>
        )}
      </div>

      {/* Content Info */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <h3 className="font-bold text-slate-900 text-sm line-clamp-2 leading-tight group-hover:text-amber-700 transition-colors">
            {product.name}
          </h3>
          <p className="text-xs text-slate-500 line-clamp-1 mt-1">
            {product.description || "Bebida StarWaska"}
          </p>

          {/* Wholesale B2B Pricing Callout */}
          {product.case_price && (
            <div className="mt-2.5 p-2 rounded-lg bg-slate-50 border border-slate-200 space-y-0.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-500 font-semibold">Caja x {product.units_per_case || 12}:</span>
                <span className="font-bold text-slate-900 font-mono">{formatCurrency(product.case_price)}</span>
              </div>
              {product.tier_price_3_plus && (
                <div className="flex justify-between text-[10px] text-emerald-700 font-extrabold">
                  <span>3+ Cajas:</span>
                  <span className="font-mono">{formatCurrency(product.tier_price_3_plus)} /caja</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Action Buttons: Unit vs Case */}
        <div className="pt-3 mt-3 border-t border-slate-100 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-[10px] text-slate-500 uppercase font-semibold">Unitario</span>
              <span className="text-sm font-black text-slate-900 font-mono">
                {formatCurrency(product.price)}
              </span>
            </div>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => onAddToCart(product, 'unit')}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 transition-colors border border-slate-200"
              title="Añadir 1 Unidad"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Unid.</span>
            </button>
          </div>

          {product.case_price && (
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => onAddToCart(product, 'case')}
              className="w-full py-1.5 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-black flex items-center justify-center gap-1.5 transition-all shadow-2xs active:scale-[0.98]"
            >
              <Package className="w-3.5 h-3.5" />
              <span>+ 1 Caja ({formatCurrency(product.case_price)})</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
