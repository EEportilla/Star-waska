"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { Product, Category } from "@/types";
import {
  X,
  PackagePlus,
  Edit3,
  CheckCircle2,
  Upload,
  Trash2,
  Loader2,
  AlertCircle,
  Camera,
  ChevronDown,
  ChevronUp,
  Package,
} from "lucide-react";

const BarcodeScannerModal = dynamic(
  () =>
    import("@/components/ui/BarcodeScannerModal").then(
      (mod) => mod.BarcodeScannerModal
    ),
  { ssr: false }
);
import { ProductImage } from "@/components/ui/ProductImage";
import {
  uploadProductImage,
  deleteProductImageByUrl,
  isSafeProductImageUrl,
  PRODUCT_PLACEHOLDER_IMAGE,
} from "@/lib/services/storage-service";

interface ProductFormModalProps {
  isOpen: boolean;
  product: Product | null; // null for new, Product for edit
  categories: Category[];
  onClose: () => void;
  onSave: (productData: Partial<Product>) => boolean | Promise<boolean>;
}

export function ProductFormModal({
  isOpen,
  product,
  categories,
  onClose,
  onSave,
}: ProductFormModalProps) {
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [barcode, setBarcode] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState<number>(10.0);
  const [costPrice, setCostPrice] = useState<number>(7.0);
  const [hasCaseMode, setHasCaseMode] = useState<boolean>(false);
  const [costInputMode, setCostInputMode] = useState<"unit" | "case">("case");
  const [caseCostInput, setCaseCostInput] = useState<string>("");
  const [unitsPerCase, setUnitsPerCase] = useState<number>(24);
  const [casePriceInput, setCasePriceInput] = useState<string>("");
  const [tier3PriceInput, setTier3PriceInput] = useState<string>("");
  const [caseBarcode, setCaseBarcode] = useState<string>("");
  const [showAdvancedCase, setShowAdvancedCase] = useState<boolean>(false);
  const [currentStock, setCurrentStock] = useState<number>(20);
  const [initialCases, setInitialCases] = useState<number>(0);
  const [initialLooseUnits, setInitialLooseUnits] = useState<number>(0);
  const [minStockAlert, setMinStockAlert] = useState<number>(5);
  const [imageUrl, setImageUrl] = useState("");
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [scannerTarget, setScannerTarget] = useState<"unit" | "case" | null>(null);
  const [uploadInfo, setUploadInfo] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  // Rastrea imágenes subidas en esta sesión de modal que aún no fueron guardadas en BD
  const unsavedUploadsRef = useRef<string[]>([]);
  const isMountedRef = useRef(true);
  const isSavingRef = useRef(false);
  const initialCategoriesRef = useRef<Category[]>(categories);
  initialCategoriesRef.current = categories;

  const isEditing = Boolean(product);
  const isBusy = isUploadingImage || isSaving;
  const productId = product?.id ?? null;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      // Si el modal se desmonta sin guardar, limpiar archivos huérfanos subidos en esta sesión
      if (!isSavingRef.current && unsavedUploadsRef.current.length > 0) {
        const orphaned = [...unsavedUploadsRef.current];
        unsavedUploadsRef.current = [];
        void Promise.all(orphaned.map((u) => deleteProductImageByUrl(u)));
      }
    };
  }, []);

  // Inicializar solo al abrir o cambiar de producto (inmune a refetches Realtime de categories)
  useEffect(() => {
    if (!isOpen) {
      setScannerTarget(null);
      return;
    }

    setFormError(null);
    setUploadInfo(null);
    setIsSaving(false);
    isSavingRef.current = false;
    unsavedUploadsRef.current = [];

    const firstCategoryId = initialCategoriesRef.current[0]?.id || "";

    if (product) {
      const hasConfiguredCase = Boolean(
        (product.case_price !== null && product.case_price !== undefined && product.case_price > 0) ||
          product.case_barcode ||
          (product.units_per_case && product.units_per_case > 1)
      );
      const resolvedUnitsPerCase =
        product.units_per_case && product.units_per_case >= 2 ? product.units_per_case : 24;
      const savedCost = product.cost_price ?? 0;

      setName(product.name);
      setCategoryId(product.category_id || firstCategoryId);
      setBarcode(product.barcode || "");
      setCaseBarcode(product.case_barcode || "");
      setDescription(product.description || "");
      setPrice(product.price);
      setCostPrice(savedCost);
      setHasCaseMode(hasConfiguredCase);
      setUnitsPerCase(resolvedUnitsPerCase);
      setCostInputMode(hasConfiguredCase ? "case" : "unit");
      setCaseCostInput(
        hasConfiguredCase && savedCost > 0
          ? (savedCost * resolvedUnitsPerCase).toFixed(2)
          : ""
      );
      setCasePriceInput(
        product.case_price !== null && product.case_price !== undefined && product.case_price > 0
          ? String(product.case_price)
          : ""
      );
      setTier3PriceInput(
        product.tier_price_3_plus !== null &&
          product.tier_price_3_plus !== undefined &&
          product.tier_price_3_plus > 0
          ? String(product.tier_price_3_plus)
          : ""
      );
      setShowAdvancedCase(
        Boolean(
          (product.tier_price_3_plus !== null &&
            product.tier_price_3_plus !== undefined &&
            product.tier_price_3_plus > 0) ||
            product.case_barcode
        )
      );
      setCurrentStock(product.current_stock);
      setInitialCases(0);
      setInitialLooseUnits(0);
      setMinStockAlert(product.min_stock_alert);
      setImageUrl(product.image_url || "");
    } else {
      setName("");
      setCategoryId(firstCategoryId);
      setBarcode("");
      setCaseBarcode("");
      setDescription("");
      setPrice(10.0);
      setCostPrice(7.0);
      setHasCaseMode(false);
      setUnitsPerCase(24);
      setCostInputMode("case");
      setCaseCostInput("");
      setCasePriceInput("");
      setTier3PriceInput("");
      setShowAdvancedCase(false);
      setCurrentStock(20);
      setInitialCases(0);
      setInitialLooseUnits(0);
      setMinStockAlert(5);
      setImageUrl("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, productId]);

  // Si las categorías llegan después de abrir el modal y no había categoría seleccionada
  useEffect(() => {
    if (isOpen && !categoryId && categories.length > 0) {
      setCategoryId(categories[0].id);
    }
  }, [isOpen, categoryId, categories]);

  // Cierre con tecla Escape (respeta subida/guardado y escáner activo)
  useEffect(() => {
    if (!isOpen || isBusy || scannerTarget !== null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        const toDelete = unsavedUploadsRef.current.filter(Boolean);
        unsavedUploadsRef.current = [];
        void Promise.all(toDelete.map((u) => deleteProductImageByUrl(u)));
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isBusy, scannerTarget, onClose]);

  if (!isOpen) return null;

  const cleanupUnsavedUploads = async (keepUrl?: string) => {
    const toDelete = unsavedUploadsRef.current.filter((u) => u && u !== keepUrl);
    unsavedUploadsRef.current = [];
    await Promise.all(toDelete.map((u) => deleteProductImageByUrl(u)));
  };

  const handleCancel = () => {
    if (isBusy) return;
    void cleanupUnsavedUploads();
    onClose();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || isBusy) return;

    setFormError(null);
    setUploadInfo(null);
    setIsUploadingImage(true);

    try {
      const result = await uploadProductImage(file);

      if (!isMountedRef.current) {
        // Evitar fuga en Storage si el componente se desmontó durante la subida
        if (result.success && result.publicUrl) {
          void deleteProductImageByUrl(result.publicUrl);
        }
        return;
      }

      if (!result.success || !result.publicUrl) {
        setFormError(result.error || "No se pudo subir la imagen.");
        return;
      }

      unsavedUploadsRef.current.push(result.publicUrl);
      setImageUrl(result.publicUrl);
      setUploadInfo(
        `Imagen optimizada y subida (${result.originalSizeKb} KB → ${result.compressedSizeKb} KB ${result.formatLabel || "WebP"}).`
      );
    } finally {
      if (isMountedRef.current) {
        setIsUploadingImage(false);
      }
    }
  };

  const handleRemoveImage = () => {
    if (isBusy) return;
    setImageUrl("");
    setUploadInfo(null);
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy || isSavingRef.current) return;

    setFormError(null);

    if (!name.trim()) {
      setFormError("El nombre del producto es obligatorio.");
      return;
    }

    if (price <= 0) {
      setFormError("El precio de venta debe ser mayor a S/ 0.00.");
      return;
    }

    const cleanImageUrl = imageUrl.trim();
    if (cleanImageUrl && !isSafeProductImageUrl(cleanImageUrl)) {
      setFormError(
        "URL no permitida. Sube la foto con 'Subir Foto' o usa una URL de Supabase Storage, Unsplash o /images/."
      );
      return;
    }

    if (hasCaseMode && (!Number.isFinite(unitsPerCase) || unitsPerCase < 2)) {
      setFormError("Una caja o paquete debe tener al menos 2 unidades.");
      return;
    }

    const parsedCasePrice =
      hasCaseMode && casePriceInput.trim() ? parseFloat(casePriceInput) : null;
    if (parsedCasePrice !== null && (!Number.isFinite(parsedCasePrice) || parsedCasePrice <= 0)) {
      setFormError("El precio por caja debe ser mayor a S/ 0.00 (o déjalo vacío si solo vendes por unidad).");
      return;
    }

    const parsedTier3 =
      hasCaseMode && tier3PriceInput.trim() ? parseFloat(tier3PriceInput) : null;
    if (parsedTier3 !== null && (!Number.isFinite(parsedTier3) || parsedTier3 <= 0)) {
      setFormError("El precio por 3+ cajas debe ser mayor a S/ 0.00.");
      return;
    }
    if (parsedCasePrice !== null && parsedTier3 !== null && parsedTier3 >= parsedCasePrice) {
      setFormError("El precio por 3+ cajas debe ser menor al precio normal por caja.");
      return;
    }

    const cleanUnitBarcode = barcode.trim() || null;
    const cleanCaseBarcodeVal = hasCaseMode ? caseBarcode.trim() || null : null;
    if (
      cleanUnitBarcode &&
      cleanCaseBarcodeVal &&
      cleanUnitBarcode.toLowerCase() === cleanCaseBarcodeVal.toLowerCase()
    ) {
      setFormError("El código de barras de la caja debe ser distinto al código de la unidad.");
      return;
    }

    const safeUnitsPerCase = hasCaseMode ? Math.max(2, Math.floor(unitsPerCase || 24)) : 1;
    const physicalInitialStock = !product
      ? hasCaseMode
        ? Math.max(0, Math.floor(initialCases || 0)) * safeUnitsPerCase +
          Math.max(0, Math.floor(initialLooseUnits || 0))
        : Math.max(0, Math.floor(currentStock || 0))
      : product.current_stock;

    const previousSavedUrl = product?.image_url || "";
    const payload: Partial<Product> = {
      ...(product ? { id: product.id } : { current_stock: physicalInitialStock }),
      name: name.trim(),
      category_id: categoryId || null,
      barcode: cleanUnitBarcode,
      case_barcode: cleanCaseBarcodeVal,
      description: description.trim() || null,
      price,
      cost_price: Number(Math.max(0, costPrice).toFixed(2)),
      units_per_case: safeUnitsPerCase,
      case_price: parsedCasePrice !== null ? Number(parsedCasePrice.toFixed(2)) : null,
      tier_price_3_plus:
        parsedCasePrice !== null && parsedTier3 !== null
          ? Number(parsedTier3.toFixed(2))
          : null,
      min_stock_alert: minStockAlert,
      image_url: cleanImageUrl || null,
      is_active: true,
    };

    isSavingRef.current = true;
    setIsSaving(true);

    try {
      const saved = await onSave(payload);

      if (saved) {
        // Limpiar subidas intermedias no seleccionadas y la imagen previa reemplazada solo tras guardar con éxito
        await cleanupUnsavedUploads(cleanImageUrl);
        if (previousSavedUrl && previousSavedUrl !== cleanImageUrl) {
          void deleteProductImageByUrl(previousSavedUrl);
        }
      }
    } finally {
      isSavingRef.current = false;
      if (isMountedRef.current) {
        setIsSaving(false);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-form-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary text-emerald-400 flex items-center justify-center">
              {isEditing ? <Edit3 className="w-4 h-4" /> : <PackagePlus className="w-4 h-4" />}
            </div>
            <div>
              <h3 id="product-form-modal-title" className="text-sm font-bold text-slate-900">
                {isEditing ? "Editar Producto" : "Registrar Nuevo Producto"}
              </h3>
              <p className="text-xs text-slate-500">
                Catálogo centralizado de bebidas y botanas StarWaska.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCancel}
            disabled={isBusy}
            aria-label="Cerrar formulario de producto"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 disabled:opacity-40 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Content */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* Photo Uploader (Supabase Storage + WebP) */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center gap-3.5">
              <div className="relative w-20 h-20 rounded-xl bg-white border border-slate-200 overflow-hidden flex-shrink-0 shadow-sm">
                <ProductImage
                  src={imageUrl || PRODUCT_PLACEHOLDER_IMAGE}
                  alt={name || "Vista previa de producto"}
                  sizes="80px"
                  className="object-cover"
                />
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                <div>
                  <span className="text-xs font-bold text-slate-800 block">
                    Fotografía del Producto (Supabase Storage)
                  </span>
                  <span className="text-[11px] text-slate-500 block">
                    JPG, PNG o WebP (máx. 5 MB). Se comprime automáticamente a WebP 800px.
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm"
                  >
                    {isUploadingImage ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                        <span>Subiendo foto...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Subir Foto</span>
                      </>
                    )}
                  </button>

                  {imageUrl && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleRemoveImage}
                      className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 disabled:opacity-40 text-rose-700 border border-rose-200 font-bold text-xs flex items-center gap-1 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Quitar</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {uploadInfo && (
              <p
                role="status"
                className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg"
              >
                {uploadInfo}
              </p>
            )}

            <div className="space-y-1">
              <label htmlFor="product-image-url" className="text-[11px] font-bold text-slate-600">
                O pegar URL de imagen permitida (opcional)
              </label>
              <input
                id="product-image-url"
                type="text"
                disabled={isBusy}
                value={imageUrl}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  setUploadInfo(null);
                  setFormError(null);
                }}
                placeholder="https://images.unsplash.com/... o /images/product-placeholder.svg"
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 disabled:bg-slate-100"
              />
            </div>
          </div>

          {/* Name */}
          <div className="space-y-1">
            <label htmlFor="product-name" className="text-xs font-bold text-slate-700">
              Nombre del Producto *
            </label>
            <input
              id="product-name"
              type="text"
              required
              disabled={isSaving}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Cerveza Corona Six Pack, Pisco Quebranta 750ml..."
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
            />
          </div>

          {/* Category & Barcode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="product-category" className="text-xs font-bold text-slate-700">
                Categoría *
              </label>
              <select
                id="product-category"
                disabled={isSaving}
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="product-barcode" className="text-xs font-bold text-slate-700">
                Código de Barras (EAN / UPC)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="product-barcode"
                  type="text"
                  disabled={isSaving}
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="7750243000..."
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm text-slate-900 placeholder-slate-400 font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                />
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setScannerTarget("unit")}
                  title="Escanear código de barras de la unidad"
                  aria-label="Escanear código de barras de la unidad"
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 text-zinc-800 border border-zinc-300 flex items-center justify-center transition-colors flex-shrink-0"
                >
                  <Camera className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Paso 1: Presentación (Solo Unidad vs Unidad y Caja) */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="space-y-1.5">
              <span className="text-xs font-black text-slate-900 block">
                ¿Este producto viene en Caja o Paquete?
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    setHasCaseMode(false);
                    setCostInputMode("unit");
                  }}
                  className={`py-2 px-3 rounded-lg border text-xs font-bold transition-all ${
                    !hasCaseMode
                      ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  Solo por Unidad
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    setHasCaseMode(true);
                    const qty = unitsPerCase >= 2 ? unitsPerCase : 24;
                    setUnitsPerCase(qty);
                    setCostInputMode("case");
                    setCaseCostInput(costPrice > 0 ? (costPrice * qty).toFixed(2) : "");
                  }}
                  className={`py-2 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      hasCaseMode
                        ? "bg-primary text-white border-primary shadow-sm"
                        : "bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-100"
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>Unidad y Caja</span>
                </button>
              </div>
            </div>

            {hasCaseMode && (
              <div className="space-y-2 pt-2 border-t border-slate-200">
                <label
                  htmlFor="product-units-per-case"
                  className="text-xs font-bold text-slate-700 block"
                >
                  ¿Cuántas unidades trae cada caja / paquete?
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[6, 12, 15, 24].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={isSaving}
                      onClick={() => {
                        setUnitsPerCase(preset);
                        if (costInputMode === "case" && caseCostInput.trim()) {
                          const parsed = parseFloat(caseCostInput);
                          if (Number.isFinite(parsed) && parsed >= 0) {
                            setCostPrice(Number((parsed / preset).toFixed(2)));
                          }
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black font-mono border transition-colors ${
                        unitsPerCase === preset
                          ? "bg-primary text-white border-primary shadow-sm"
                          : "bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-100"
                      }`}
                    >
                      x{preset}
                    </button>
                  ))}
                  <div className="flex items-center gap-1.5 ml-auto">
                    <span className="text-[11px] font-semibold text-slate-500">Otra:</span>
                    <input
                      id="product-units-per-case"
                      type="number"
                      min="2"
                      max="500"
                      disabled={isSaving}
                      value={unitsPerCase}
                      onChange={(e) => {
                        const nextQty = Math.max(1, parseInt(e.target.value, 10) || 1);
                        setUnitsPerCase(nextQty);
                        if (costInputMode === "case" && caseCostInput.trim() && nextQty >= 1) {
                          const parsed = parseFloat(caseCostInput);
                          if (Number.isFinite(parsed) && parsed >= 0) {
                            setCostPrice(Number((parsed / nextQty).toFixed(2)));
                          }
                        }
                      }}
                      className="w-20 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-black text-slate-900 font-mono text-center focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                    />
                    <span className="text-[11px] font-semibold text-slate-500">u.</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Paso 2: Costo y Precios de Venta */}
          {!hasCaseMode ? (
            <div className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="product-cost" className="text-xs font-bold text-slate-700">
                    Costo de Compra (S/.)
                  </label>
                  <input
                    id="product-cost"
                    type="number"
                    step="0.01"
                    min="0"
                    disabled={isSaving}
                    value={costPrice}
                    onChange={(e) => setCostPrice(parseFloat(e.target.value) || 0)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-700 font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="product-price" className="text-xs font-bold text-slate-700">
                    Precio de Venta (S/.) *
                  </label>
                  <input
                    id="product-price"
                    type="number"
                    step="0.01"
                    min="0.10"
                    required
                    disabled={isSaving}
                    value={price}
                    onChange={(e) => setPrice(parseFloat(e.target.value) || 0)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-bold text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                  />
                </div>
              </div>

              {costPrice > 0 && price > 0 && (() => {
                const profit = price - costPrice;
                const margin = (profit / price) * 100;
                return (
                  <p className="text-[11px] font-mono text-slate-600 px-1">
                    Ganancia por unidad:{" "}
                    <strong className={profit >= 0 ? "text-emerald-700" : "text-rose-700"}>
                      {profit >= 0 ? "+" : ""}S/ {profit.toFixed(2)} ({margin.toFixed(1)}%)
                    </strong>
                  </p>
                );
              })()}
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3.5">
              {/* Costo de Compra al Proveedor */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="product-cost" className="text-xs font-bold text-slate-800">
                    {costInputMode === "case"
                      ? `Costo de compra por Caja (x${unitsPerCase})`
                      : "Costo de compra por Unidad"}
                  </label>
                  <div className="inline-flex rounded-md bg-white p-0.5 border border-slate-200 text-[10px] font-bold">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => {
                        setCostInputMode("case");
                        const qty = Math.max(1, unitsPerCase || 1);
                        setCaseCostInput(costPrice > 0 ? (costPrice * qty).toFixed(2) : "");
                      }}
                      className={`px-2 py-0.5 rounded transition-colors ${
                        costInputMode === "case"
                          ? "bg-primary text-white"
                          : "text-zinc-500 hover:text-zinc-800"
                      }`}
                    >
                      Por Caja
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => setCostInputMode("unit")}
                      className={`px-2 py-0.5 rounded transition-colors ${
                        costInputMode === "unit"
                          ? "bg-slate-900 text-white"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      Por Unidad
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  {costInputMode === "case" ? (
                    <input
                      id="product-cost"
                      type="number"
                      step="0.01"
                      min="0"
                      disabled={isSaving}
                      value={caseCostInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCaseCostInput(val);
                        const parsed = parseFloat(val);
                        const qty = Math.max(1, unitsPerCase || 1);
                        setCostPrice(
                          Number.isFinite(parsed) && parsed >= 0
                            ? Number((parsed / qty).toFixed(2))
                            : 0
                        );
                      }}
                      placeholder={`Ej. ${(unitsPerCase * 4).toFixed(2)}`}
                      className="w-40 bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-bold text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                    />
                  ) : (
                    <input
                      id="product-cost"
                      type="number"
                      step="0.01"
                      min="0"
                      disabled={isSaving}
                      value={costPrice}
                      onChange={(e) => setCostPrice(parseFloat(e.target.value) || 0)}
                      className="w-40 bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-bold text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                    />
                  )}
                  <span className="text-xs font-mono text-slate-600">
                    {costInputMode === "case"
                      ? `= S/ ${costPrice.toFixed(2)} por unidad`
                      : `= S/ ${(costPrice * Math.max(1, unitsPerCase)).toFixed(2)} por caja`}
                  </span>
                </div>
              </div>

              {/* Precios de Venta (Unidad y Caja lado a lado) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-200">
                <div className="space-y-1">
                  <label htmlFor="product-price" className="text-xs font-bold text-slate-800">
                    Precio Venta Unidad (S/.) *
                  </label>
                  <input
                    id="product-price"
                    type="number"
                    step="0.01"
                    min="0.10"
                    required
                    disabled={isSaving}
                    value={price}
                    onChange={(e) => setPrice(parseFloat(e.target.value) || 0)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-bold text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                  />
                  {costPrice > 0 && price > 0 && (
                    <span
                      className={`text-[11px] font-mono font-bold block ${
                        price - costPrice >= 0 ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      Ganas {price - costPrice >= 0 ? "+" : ""}S/ {(price - costPrice).toFixed(2)} c/u
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <label htmlFor="product-case-price" className="text-xs font-bold text-slate-800">
                    Precio Venta Caja x{unitsPerCase} (S/.)
                  </label>
                  <input
                    id="product-case-price"
                    type="number"
                    step="0.01"
                    min="0"
                    disabled={isSaving}
                    value={casePriceInput}
                    onChange={(e) => setCasePriceInput(e.target.value)}
                    placeholder={`Ej. ${(price * Math.max(2, unitsPerCase) * 0.92).toFixed(2)}`}
                    className="w-full bg-white border border-zinc-300 rounded-lg px-3 py-1.5 text-sm font-bold text-zinc-900 font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                  />
                  {(() => {
                    const parsedCaseSale = casePriceInput.trim() ? parseFloat(casePriceInput) : 0;
                    const caseCost = Number((costPrice * Math.max(1, unitsPerCase)).toFixed(2));
                    if (costPrice > 0 && Number.isFinite(parsedCaseSale) && parsedCaseSale > 0) {
                      const caseProfit = parsedCaseSale - caseCost;
                      return (
                        <span
                          className={`text-[11px] font-mono font-bold block ${
                            caseProfit >= 0 ? "text-emerald-700" : "text-rose-700"
                          }`}
                        >
                          Ganas {caseProfit >= 0 ? "+" : ""}S/ {caseProfit.toFixed(2)} por caja
                        </span>
                      );
                    }
                    return (
                      <span className="text-[10px] text-slate-500 block">
                        Déjalo vacío si solo vendes por unidad.
                      </span>
                    );
                  })()}
                </div>
              </div>

              {/* Opciones avanzadas colapsables */}
              <div className="pt-1 border-t border-zinc-200">
                <button
                  type="button"
                  aria-expanded={showAdvancedCase}
                  onClick={() => setShowAdvancedCase((prev) => !prev)}
                  className="text-[11px] font-bold text-zinc-700 hover:text-zinc-900 flex items-center gap-1"
                >
                  {showAdvancedCase ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  <span>Opciones avanzadas (precio 3+ cajas y código de barra de caja)</span>
                </button>

                {showAdvancedCase && (
                  <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label
                        htmlFor="product-tier3-price"
                        className="text-[11px] font-bold text-slate-700"
                      >
                        Precio por 3+ Cajas (Opcional)
                      </label>
                      <input
                        id="product-tier3-price"
                        type="number"
                        step="0.01"
                        min="0"
                        disabled={isSaving || !casePriceInput.trim()}
                        value={tier3PriceInput}
                        onChange={(e) => setTier3PriceInput(e.target.value)}
                        placeholder="Ej. descuento mayorista"
                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 disabled:bg-slate-100"
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="product-case-barcode"
                        className="text-[11px] font-bold text-slate-700"
                      >
                        Código de Barras de la Caja
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          id="product-case-barcode"
                          type="text"
                          disabled={isSaving}
                          value={caseBarcode}
                          onChange={(e) => setCaseBarcode(e.target.value)}
                          placeholder="Código impreso en la caja..."
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setScannerTarget("case")}
                          title="Escanear código de barras de la caja con cámara"
                          aria-label="Escanear código de barras de la caja"
                          className="px-2.5 py-1.5 rounded-lg bg-primary hover:bg-primary-hover disabled:opacity-40 text-white flex items-center justify-center transition-colors flex-shrink-0 shadow-sm"
                        >
                          <Camera className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Paso 3: Stock & Alerta Mínima */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              {isEditing ? (
                <>
                  <label htmlFor="product-stock" className="text-xs font-bold text-slate-700">
                    Stock Actual (Solo lectura)
                  </label>
                  <input
                    id="product-stock"
                    type="number"
                    disabled
                    value={currentStock}
                    className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-bold font-mono bg-slate-100 text-slate-500 cursor-not-allowed"
                  />
                  <p className="text-[10px] text-slate-500">
                    {hasCaseMode && unitsPerCase > 1 && currentStock >= unitsPerCase
                      ? (() => {
                          const fullCases = Math.floor(currentStock / unitsPerCase);
                          const remUnits = currentStock % unitsPerCase;
                          return `Equivale a ${fullCases} ${fullCases === 1 ? "caja" : "cajas"}${
                            remUnits > 0 ? ` + ${remUnits} u.` : ""
                          }. `;
                        })()
                      : ""}
                    Para modificar usa <strong>Stock / Kardex</strong>.
                  </p>
                </>
              ) : hasCaseMode ? (
                <>
                  <span className="text-xs font-bold text-slate-700 block">
                    Stock Inicial (Cajas x{unitsPerCase} + Sueltas)
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <input
                        id="product-initial-cases"
                        type="number"
                        min="0"
                        disabled={isSaving}
                        value={initialCases}
                        onChange={(e) =>
                          setInitialCases(Math.max(0, parseInt(e.target.value, 10) || 0))
                        }
                        aria-label="Cajas iniciales"
                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm font-bold text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                      />
                      <span className="text-[10px] text-slate-500 block mt-0.5">Cajas</span>
                    </div>
                    <div>
                      <input
                        id="product-initial-loose"
                        type="number"
                        min="0"
                        disabled={isSaving}
                        value={initialLooseUnits}
                        onChange={(e) =>
                          setInitialLooseUnits(Math.max(0, parseInt(e.target.value, 10) || 0))
                        }
                        aria-label="Unidades sueltas iniciales"
                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm font-bold text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                      />
                      <span className="text-[10px] text-slate-500 block mt-0.5">Sueltas</span>
                    </div>
                  </div>
                  <p className="text-[11px] font-bold text-emerald-700 font-mono">
                    Total: {initialCases * Math.max(2, unitsPerCase) + initialLooseUnits} unidades
                  </p>
                </>
              ) : (
                <>
                  <label htmlFor="product-stock" className="text-xs font-bold text-slate-700">
                    Stock Inicial (Unidades) *
                  </label>
                  <input
                    id="product-stock"
                    type="number"
                    min="0"
                    required
                    disabled={isSaving}
                    value={currentStock}
                    onChange={(e) => setCurrentStock(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-bold text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
                  />
                </>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="product-min-stock" className="text-xs font-bold text-slate-700">
                Umbral de Alerta Mínima
              </label>
              <input
                id="product-min-stock"
                type="number"
                min="1"
                required
                disabled={isSaving}
                value={minStockAlert}
                onChange={(e) => setMinStockAlert(parseInt(e.target.value, 10) || 5)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-700 font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900"
              />
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1">
            <label htmlFor="product-description" className="text-xs font-bold text-slate-700">
              Descripción Corta
            </label>
            <textarea
              id="product-description"
              rows={2}
              disabled={isSaving}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detalles sobre presentación, mililitros o maridaje..."
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 resize-none"
            />
          </div>

          {formError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
              <span>{formError}</span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={handleCancel}
              disabled={isBusy}
              className="flex-1 py-2 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-bold text-xs transition-colors border border-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isBusy}
              className="flex-1 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 font-bold" />
                  <span>{isEditing ? "Actualizar Producto" : "Guardar Producto"}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      <BarcodeScannerModal
        isOpen={scannerTarget !== null}
        onClose={() => setScannerTarget(null)}
        onScan={(code) => {
          if (scannerTarget === "case") {
            setCaseBarcode(code);
            return { status: "success", message: `Código de caja capturado: ${code}` };
          }
          setBarcode(code);
          return { status: "success", message: `Código de unidad capturado: ${code}` };
        }}
        title={
          scannerTarget === "case"
            ? "Capturar Código de Barra de Caja"
            : "Capturar Código de Barra de Unidad"
        }
        subtitle={
          scannerTarget === "case"
            ? "Escanea el código impreso en la caja o fardo cerrado"
            : "Escanea la etiqueta de la botella o unidad individual"
        }
        continuous={false}
      />
    </div>
  );
}
