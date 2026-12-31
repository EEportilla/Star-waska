"use client";

import { Product, Category } from "@/types";
import { formatCurrency } from "@/lib/utils";
import { 
  Edit3, 
  Layers, 
  History, 
  Search, 
  Camera,
  AlertTriangle, 
  CheckCircle2, 
  XCircle,
  Package
} from "lucide-react";
import { ProductImage } from "@/components/ui/ProductImage";

interface ProductTableProps {
  products: Product[];
  categories: Category[];
  searchQuery: string;
  selectedCategory: string | null;
  onSearchChange: (query: string) => void;
  onCategoryChange: (catId: string | null) => void;
  onOpenBarcodeScanner?: () => void;
  onAdjustStock: (product: Product) => void;
  onViewKardex: (product: Product) => void;
  onEditProduct: (product: Product) => void;
}

export function ProductTable({
  products,
  categories,
  searchQuery,
  selectedCategory,
  onSearchChange,
  onCategoryChange,
  onOpenBarcodeScanner,
  onAdjustStock,
  onViewKardex,
  onEditProduct,
}: ProductTableProps) {
  const getCategoryName = (catId?: string | null) => {
    if (!catId) return "Sin Categoría";
    const cat = categories.find((c) => c.id === catId);
    return cat ? cat.name : "General";
  };

  const formatStockBreakdown = (stock: number, unitsPerCase?: number | null): string | null => {
    const qty = unitsPerCase ?? 1;
    if (qty <= 1 || stock <= 0) return null;
    const cases = Math.floor(stock / qty);
    const rem = stock % qty;
    if (cases === 0) return null;
    if (rem === 0) return `${cases} ${cases === 1 ? "caja" : "cajas"}`;
    return `${cases} ${cases === 1 ? "cj" : "cajas"} + ${rem} u.`;
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
      {/* Search & Category Filter Toolbar */}
      <div className="p-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60">
        <div className="flex items-center gap-2 flex-1 min-w-[240px] max-w-lg">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar por nombre o código de barras..."
              className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-900"
            />
          </div>
          {onOpenBarcodeScanner && (
            <button
              type="button"
              onClick={onOpenBarcodeScanner}
              className="px-3 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors flex-shrink-0"
              title="Escanear código de barras con cámara"
              aria-label="Escanear código de barras en inventario"
            >
              <Camera className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Escanear</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs font-semibold text-slate-500 flex-shrink-0">Filtrar:</span>
          <select
            value={selectedCategory || ""}
            onChange={(e) => onCategoryChange(e.target.value ? e.target.value : null)}
            className="w-full sm:w-auto text-xs sm:text-sm bg-white border border-zinc-300 rounded-lg px-2.5 py-2 sm:py-1.5 text-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-900/15"
          >
            <option value="">Todas las Categorías</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Mobile Cards View (< md) */}
      <div className="md:hidden divide-y divide-slate-200">
        {products.length === 0 ? (
          <div className="text-center py-10 px-4 text-slate-400">
            <Package className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            <p className="font-semibold text-slate-600 text-sm">No se encontraron productos registrados</p>
            <p className="text-xs text-slate-400 mt-0.5">Ajusta los filtros de búsqueda o registra un nuevo producto.</p>
          </div>
        ) : (
          products.map((p) => {
            const isOutOfStock = p.current_stock <= 0;
            const isLowStock = !isOutOfStock && p.current_stock <= p.min_stock_alert;

            return (
              <div key={p.id} className="p-3.5 space-y-3 bg-white">
                <div className="flex items-start gap-3">
                  <div className="relative w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden flex-shrink-0">
                    <ProductImage
                      src={p.image_url}
                      alt={p.name}
                      sizes="48px"
                      className="object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-slate-900 text-sm leading-tight line-clamp-2">
                        {p.name}
                      </p>
                      {isOutOfStock ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 flex-shrink-0">
                          Agotado
                        </span>
                      ) : isLowStock ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300 flex-shrink-0">
                          Stock Bajo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex-shrink-0">
                          Óptimo
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-600">{getCategoryName(p.category_id)}</span>
                      {p.barcode && <span className="font-mono">{p.barcode}</span>}
                      {p.case_barcode && (
                        <span className="font-mono text-zinc-700 bg-zinc-100 border border-zinc-200 px-1.5 rounded">
                          Caja: {p.case_barcode}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs">
                  <div>
                    <span className="text-[10px] text-zinc-500 block">P. Venta</span>
                    <span className="font-mono font-black text-zinc-900 block">
                      {formatCurrency(p.price)}
                    </span>
                    {p.case_price && p.case_price > 0 && (
                      <span className="text-[10px] font-mono font-bold text-zinc-700 block">
                        Cj x{p.units_per_case || 12}: {formatCurrency(p.case_price)}
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Costo</span>
                    <span className="font-mono font-semibold text-slate-700 block">
                      {p.cost_price ? formatCurrency(p.cost_price) : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Stock (Mín {p.min_stock_alert})</span>
                    <span
                      className={`font-mono font-black block ${
                        isOutOfStock
                          ? "text-rose-700"
                          : isLowStock
                            ? "text-amber-700"
                            : "text-emerald-700"
                      }`}
                    >
                      {p.current_stock} u.
                    </span>
                    {formatStockBreakdown(p.current_stock, p.units_per_case) && (
                      <span className="text-[10px] font-semibold text-slate-500 block">
                        {formatStockBreakdown(p.current_stock, p.units_per_case)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => onAdjustStock(p)}
                    className="py-2.5 px-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Stock</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onViewKardex(p)}
                    className="py-2.5 px-2 rounded-xl bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-200 text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>Kardex</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditProduct(p)}
                    className="py-2.5 px-2 rounded-xl bg-white hover:bg-zinc-100 text-zinc-800 border border-zinc-200 text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Editar</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table Content (>= md) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-700">
          <thead className="bg-slate-100 text-slate-600 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">Producto / Detalle</th>
              <th className="py-3 px-3">Categoría</th>
              <th className="py-3 px-3">Código Barra</th>
              <th className="py-3 px-3 text-right">P. Venta</th>
              <th className="py-3 px-3 text-right">Costo Unit.</th>
              <th className="py-3 px-3 text-center">Stock Actual</th>
              <th className="py-3 px-3 text-center">Umbral Mín.</th>
              <th className="py-3 px-3 text-center">Estado</th>
              <th className="py-3 px-4 text-center">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {products.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center py-10 text-slate-400">
                  <Package className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  <p className="font-semibold text-slate-600 text-sm">No se encontraron productos registrados</p>
                  <p className="text-xs text-slate-400">Ajusta los filtros de búsqueda o registra un nuevo producto.</p>
                </td>
              </tr>
            ) : (
              products.map((p) => {
                const isOutOfStock = p.current_stock <= 0;
                const isLowStock = !isOutOfStock && p.current_stock <= p.min_stock_alert;

                return (
                  <tr
                    key={p.id}
                    className="hover:bg-slate-50/90 transition-colors group"
                  >
                    {/* Image & Name */}
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 flex-shrink-0">
                          <ProductImage
                            src={p.image_url}
                            alt={p.name}
                            sizes="40px"
                            className="object-cover"
                          />
                        </div>
                        <div>
                          <span className="font-bold text-slate-900 block text-xs sm:text-sm">
                            {p.name}
                          </span>
                          <span className="text-[11px] text-slate-500 line-clamp-1">
                            {p.description || "Sin descripción"}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold border border-slate-200 text-[11px]">
                        {getCategoryName(p.category_id)}
                      </span>
                    </td>

                    {/* Barcode */}
                    <td className="py-2.5 px-3 font-mono text-zinc-600">
                      <span className="block">{p.barcode || "—"}</span>
                      {p.case_barcode && (
                        <span className="text-[10px] font-bold text-zinc-500 block mt-0.5">
                          Cj: {p.case_barcode}
                        </span>
                      )}
                    </td>

                    {/* Sale Price (Unit + Case) */}
                    <td className="py-2.5 px-3 text-right font-mono">
                      <span className="font-black text-zinc-900 text-xs sm:text-sm block">
                        {formatCurrency(p.price)}
                      </span>
                      {p.case_price && p.case_price > 0 && (
                        <span className="text-[10px] font-bold text-zinc-600 block mt-0.5">
                          Caja x{p.units_per_case || 12}: {formatCurrency(p.case_price)}
                        </span>
                      )}
                    </td>

                    {/* Cost Price & Unit Margin */}
                    <td className="py-2.5 px-3 text-right font-mono">
                      {p.cost_price !== undefined && p.cost_price !== null && p.cost_price > 0 ? (
                        (() => {
                          const unitProfit = p.price - p.cost_price;
                          const marginPct = p.price > 0 ? (unitProfit / p.price) * 100 : 0;
                          return (
                            <div>
                              <span className="text-slate-600 block">
                                {formatCurrency(p.cost_price)}
                              </span>
                              <span
                                className={`text-[10px] font-bold block ${
                                  unitProfit >= 0 ? "text-emerald-700" : "text-rose-700"
                                }`}
                              >
                                {unitProfit >= 0 ? "+" : ""}
                                {formatCurrency(unitProfit)} ({marginPct.toFixed(1)}%)
                              </span>
                            </div>
                          );
                        })()
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    {/* Current Stock */}
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-md font-mono font-bold text-xs ${
                          isOutOfStock
                            ? "bg-rose-100 text-rose-800"
                            : isLowStock
                            ? "bg-amber-100 text-amber-900 font-extrabold"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {p.current_stock} u.
                      </span>
                      {formatStockBreakdown(p.current_stock, p.units_per_case) && (
                        <span className="block text-[10px] font-semibold text-slate-500 mt-0.5">
                          {formatStockBreakdown(p.current_stock, p.units_per_case)}
                        </span>
                      )}
                    </td>

                    {/* Min Stock Alert */}
                    <td className="py-2.5 px-3 text-center font-mono text-slate-500">
                      {p.min_stock_alert}
                    </td>

                    {/* Status Badge */}
                    <td className="py-2.5 px-3 text-center">
                      {isOutOfStock ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          <XCircle className="w-3 h-3" />
                          <span>Agotado</span>
                        </span>
                      ) : isLowStock ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300 animate-pulse">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Stock Bajo</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Óptimo</span>
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-2.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => onAdjustStock(p)}
                          className="p-1.5 rounded-md bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-600 transition-colors border border-slate-200"
                          title="Ajustar / Ingresar Stock"
                        >
                          <Layers className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onViewKardex(p)}
                          className="p-1.5 rounded-md bg-white hover:bg-zinc-100 hover:text-zinc-900 text-zinc-600 transition-colors border border-zinc-200"
                          title="Ver Historial Kardex"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditProduct(p)}
                          className="p-1.5 rounded-md bg-white hover:bg-zinc-100 hover:text-zinc-900 text-zinc-600 transition-colors border border-zinc-200"
                          title="Editar Datos del Producto"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
