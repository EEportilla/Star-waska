"use client";

import { Category } from "@/types";
import { 
  LayoutGrid, 
  Beer, 
  Wine, 
  GlassWater, 
  Coffee, 
  Cookie, 
  LucideIcon 
} from "lucide-react";

interface CategoryFilterProps {
  categories: Category[];
  selectedCategoryId: string | null;
  onSelectCategory: (categoryId: string | null) => void;
}

const ICON_MAP: Record<string, LucideIcon> = {
  Beer,
  Wine,
  GlassWater,
  Coffee,
  Cookie,
};

export function CategoryFilter({
  categories,
  selectedCategoryId,
  onSelectCategory,
}: CategoryFilterProps) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none select-none">
      {/* Botón Todas las categorías */}
      <button
        onClick={() => onSelectCategory(null)}
        className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-all duration-200 border shadow-sm ${
          selectedCategoryId === null
            ? "bg-amber-600 text-white border-amber-600 shadow-amber-600/10 scale-[1.02]"
            : "bg-white hover:bg-slate-100 text-slate-700 border-slate-200"
        }`}
      >
        <LayoutGrid className="w-4 h-4" />
        <span>Todos los Productos</span>
      </button>

      {/* Lista de Categorías */}
      {categories.map((cat) => {
        const IconComponent = cat.icon ? ICON_MAP[cat.icon] || LayoutGrid : LayoutGrid;
        const isSelected = selectedCategoryId === cat.id;

        return (
          <button
            key={cat.id}
            onClick={() => onSelectCategory(cat.id)}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-all duration-200 border shadow-sm ${
              isSelected
                ? "bg-amber-600 text-white border-amber-600 shadow-amber-600/10 scale-[1.02]"
                : "bg-white hover:bg-slate-100 text-slate-700 border-slate-200"
            }`}
          >
            <IconComponent className="w-4 h-4" />
            <span>{cat.name}</span>
          </button>
        );
      })}
    </div>
  );
}
