"use client";

import { Product, Category } from "@/types";
import { formatCurrency } from "@/lib/utils";
import { 
  Edit3, 
  Layers, 
  History, 
  Search, 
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
  onAdjustStock,
  onViewKardex,
  onEditProduct,
}: ProductTableProps) {
  const getCategoryName = (catId?: string | null) => {
    if (!catId) return "Sin Categoría";
    const cat = categories.find((c) => c.id === catId);
    return cat ? cat.name : "General";
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
      {/* Search & Category Filter Toolbar */}
      <div className="p-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar por nombre o código de barras..."
            className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Filtrar:</span>
          <select
            value={selectedCategory || ""}
            onChange={(e) => onCategoryChange(e.target.value ? e.target.value : null)}
            className="text-xs sm:text-sm bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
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

      {/* Table Content */}
      <div className="overflow-x-auto">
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
                    <td className="py-2.5 px-3 font-mono text-slate-600">
                      {p.barcode || "—"}
                    </td>

                    {/* Sale Price */}
                    <td className="py-2.5 px-3 text-right font-black text-slate-900 font-mono text-xs sm:text-sm">
                      {formatCurrency(p.price)}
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
                        {p.current_stock}
                      </span>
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
                          className="p-1.5 rounded-md bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 transition-colors border border-slate-200"
                          title="Ver Historial Kardex"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditProduct(p)}
                          className="p-1.5 rounded-md bg-slate-100 hover:bg-amber-50 hover:text-amber-700 text-slate-600 transition-colors border border-slate-200"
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
