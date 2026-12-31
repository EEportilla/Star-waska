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
  const [currentStock, setCurrentStock] = useState<number>(20);
  const [minStockAlert, setMinStockAlert] = useState<number>(5);
  const [imageUrl, setImageUrl] = useState("");
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isBarcodeScannerOpen, setIsBarcodeScannerOpen] = useState(false);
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
      setIsBarcodeScannerOpen(false);
      return;
    }

    setFormError(null);
    setUploadInfo(null);
    setIsSaving(false);
    isSavingRef.current = false;
    unsavedUploadsRef.current = [];

    const firstCategoryId = initialCategoriesRef.current[0]?.id || "";

    if (product) {
      setName(product.name);
      setCategoryId(product.category_id || firstCategoryId);
      setBarcode(product.barcode || "");
      setDescription(product.description || "");
      setPrice(product.price);
      setCostPrice(product.cost_price ?? 0);
      setCurrentStock(product.current_stock);
      setMinStockAlert(product.min_stock_alert);
      setImageUrl(product.image_url || "");
    } else {
      setName("");
      setCategoryId(firstCategoryId);
      setBarcode("");
      setDescription("");
      setPrice(10.0);
      setCostPrice(7.0);
      setCurrentStock(20);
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

    const previousSavedUrl = product?.image_url || "";
    const payload: Partial<Product> = {
      ...(product ? { id: product.id } : { current_stock: currentStock }),
      name: name.trim(),
      category_id: categoryId || null,
      barcode: barcode.trim() || null,
      description: description.trim() || null,
      price,
      cost_price: costPrice,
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
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center">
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
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                        <span>Subiendo foto...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5 text-amber-400" />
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
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:bg-slate-100"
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
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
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
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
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
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm text-slate-900 placeholder-slate-400 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setIsBarcodeScannerOpen(true)}
                  title="Escanear código de barras con cámara"
                  aria-label="Escanear código de barras del producto"
                  className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 disabled:opacity-40 text-amber-800 border border-amber-200 flex items-center justify-center transition-colors flex-shrink-0"
                >
                  <Camera className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Prices */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="product-price" className="text-xs font-bold text-slate-700">
                Precio de Venta al Público (S/.) *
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
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-bold text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="product-cost" className="text-xs font-bold text-slate-700">
                Costo Unitario de Compra (S/.)
              </label>
              <input
                id="product-cost"
                type="number"
                step="0.01"
                min="0"
                disabled={isSaving}
                value={costPrice}
                onChange={(e) => setCostPrice(parseFloat(e.target.value) || 0)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-700 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* Stock & Threshold */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="product-stock" className="text-xs font-bold text-slate-700">
                {isEditing ? "Stock Actual (Solo lectura)" : "Stock Inicial (Unidades) *"}
              </label>
              <input
                id="product-stock"
                type="number"
                min="0"
                required
                disabled={isEditing || isSaving}
                value={currentStock}
                onChange={(e) => setCurrentStock(parseInt(e.target.value, 10) || 0)}
                className={`w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-bold font-mono focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                  isEditing
                    ? "bg-slate-100 text-slate-500 cursor-not-allowed"
                    : "bg-white text-slate-900"
                }`}
              />
              {isEditing && (
                <p className="text-[10px] text-slate-500">
                  Para modificar el stock usa <strong>Ajustar Stock / Kardex</strong>.
                </p>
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
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-700 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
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
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"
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
              className="flex-1 py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all"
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
        isOpen={isBarcodeScannerOpen}
        onClose={() => setIsBarcodeScannerOpen(false)}
        onScan={(code) => {
          setBarcode(code);
          return { status: "success", message: `Código capturado: ${code}` };
        }}
        title="Capturar Código de Barras"
        subtitle="Escanea la etiqueta del producto para completar el campo automáticamente"
        continuous={false}
      />
    </div>
  );
}
