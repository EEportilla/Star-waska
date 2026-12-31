"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { Product, Category, InventoryKardex } from "@/types";
import type { BarcodeScanFeedback } from "@/components/ui/BarcodeScannerModal";

const BarcodeScannerModal = dynamic(
  () =>
    import("@/components/ui/BarcodeScannerModal").then(
      (mod) => mod.BarcodeScannerModal
    ),
  { ssr: false }
);
import { INITIAL_CATEGORIES, INITIAL_PRODUCTS } from "@/lib/data/mock-data";
import { getProducts, getCategories } from "@/lib/services/catalog-service";
import { recordKardexMovement, getKardexEntries, saveProductToDb } from "@/lib/services/inventory-service";
import { InventoryHeader } from "@/components/inventory/InventoryHeader";
import { ProductTable } from "@/components/inventory/ProductTable";
import { StockAdjustmentModal } from "@/components/inventory/StockAdjustmentModal";
import { KardexModal } from "@/components/inventory/KardexModal";
import { ProductFormModal } from "@/components/inventory/ProductFormModal";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

import { AdminLayoutShell } from "@/components/navigation/AdminLayoutShell";

export default function InventoryPage() {
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [kardexEntries, setKardexEntries] = useState<InventoryKardex[]>([]);
  const isMutatingRef = useRef(false);

  useEffect(() => {
    async function loadCatalog() {
      const [fetchedProducts, fetchedCategories, fetchedKardex] = await Promise.all([
        getProducts({ includeCost: true, includeInactive: true }),
        getCategories(),
        getKardexEntries(),
      ]);
      setProducts(fetchedProducts);
      setCategories(fetchedCategories);
      setKardexEntries(fetchedKardex);
    }
    loadCatalog();

    // Suscripción Realtime a cambios en stock y Kardex
    try {
      const supabase = createClient();
      const channel = supabase
        .channel('realtime:inventory')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'products' },
          () => {
            loadCatalog();
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'inventory_kardex' },
          () => {
            loadCatalog();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    } catch {
      // offline fallback
    }
  }, []);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Modals state
  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [isKardexModalOpen, setIsKardexModalOpen] = useState(false);
  const [isProductFormOpen, setIsProductFormOpen] = useState(false);
  const [isBarcodeScannerOpen, setIsBarcodeScannerOpen] = useState(false);

  const [targetProduct, setTargetProduct] = useState<Product | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => {
      setNotification((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  // KPI Metrics Calculation
  const totalProductsCount = products.length;
  const totalInventoryValue = useMemo(() => {
    return products.reduce((acc, p) => acc + p.current_stock * (p.cost_price || p.price), 0);
  }, [products]);

  const lowStockCount = useMemo(() => {
    return products.filter((p) => p.current_stock > 0 && p.current_stock <= p.min_stock_alert).length;
  }, [products]);

  const outOfStockCount = useMemo(() => {
    return products.filter((p) => p.current_stock <= 0).length;
  }, [products]);

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat = selectedCategory ? p.category_id === selectedCategory : true;
      const matchQuery = searchQuery.trim()
        ? p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (p.barcode && p.barcode.toLowerCase().includes(searchQuery.trim().toLowerCase())) ||
          (p.case_barcode && p.case_barcode.toLowerCase().includes(searchQuery.trim().toLowerCase()))
        : true;
      return matchCat && matchQuery;
    });
  }, [products, selectedCategory, searchQuery]);

  // Handlers for Modals
  const handleOpenNewProduct = () => {
    setTargetProduct(null);
    setIsProductFormOpen(true);
  };

  const handleEditProduct = (product: Product) => {
    setTargetProduct(product);
    setIsProductFormOpen(true);
  };

  const handleAdjustStock = (product: Product) => {
    setTargetProduct(product);
    setIsStockModalOpen(true);
  };

  const handleOpenGlobalRestock = () => {
    setTargetProduct(products[0] || null);
    setIsStockModalOpen(true);
  };

  const handleViewKardex = (product: Product) => {
    setTargetProduct(product);
    setIsKardexModalOpen(true);
  };

  const handleOpenGlobalKardex = () => {
    setTargetProduct(null);
    setIsKardexModalOpen(true);
  };

  // Save/Update Product
  const handleSaveProduct = async (productData: Partial<Product>): Promise<boolean> => {
    if (isMutatingRef.current) return false;
    isMutatingRef.current = true;

    try {
      const result = await saveProductToDb(productData);

      if (!result.success || !result.product) {
        if (result.product && !productData.id) {
          setProducts((prev) => [result.product!, ...prev]);
          setIsProductFormOpen(false);
          triggerToast(`Error al guardar producto: ${result.error || "No se pudo completar la operación."}`);
          return true;
        }
        triggerToast(`Error al guardar producto: ${result.error || "No se pudo completar la operación."}`);
        return false;
      }

      const savedProduct = result.product;

      if (productData.id) {
        setProducts((prev) =>
          prev.map((p) => (p.id === savedProduct.id ? savedProduct : p))
        );
        triggerToast(`Producto "${savedProduct.name}" actualizado en catálogo y BD.`);
      } else {
        setProducts((prev) => [savedProduct, ...prev]);
        if (savedProduct.current_stock > 0) {
          const updatedKardex = await getKardexEntries();
          setKardexEntries(updatedKardex);
        }
        triggerToast(`Producto "${savedProduct.name}" registrado en la base de datos.`);
      }
      setIsProductFormOpen(false);
      return true;
    } finally {
      isMutatingRef.current = false;
    }
  };

  // Confirm Stock Movement (Kardex) via atomic RPC
  const handleConfirmStockMovement = async (
    product: Product,
    movementType: 'restock' | 'adjustment',
    quantityDelta: number,
    notes: string
  ) => {
    if (isMutatingRef.current) return;
    isMutatingRef.current = true;

    try {
      const result = await recordKardexMovement(product, {
        productId: product.id,
        movementType,
        quantityDelta,
        notes,
      });

      if (!result.success || !result.updatedProduct || !result.kardexEntry) {
        triggerToast(`Error en Kardex: ${result.error || "No se pudo registrar el movimiento."}`);
        return;
      }

      const { updatedProduct, kardexEntry } = result;
      setProducts((prev) =>
        prev.map((p) => (p.id === updatedProduct.id ? updatedProduct : p))
      );
      setKardexEntries((prev) => [kardexEntry, ...prev]);

      setIsStockModalOpen(false);
      triggerToast(`Stock actualizado en Kardex y sincronizado con BD para "${product.name}".`);
    } finally {
      isMutatingRef.current = false;
    }
  };

  return (
    <AdminLayoutShell criticalStockCount={lowStockCount + outOfStockCount}>
      {/* Toast notification */}
      {notification && (
        <div
          role="alert"
          className="fixed top-5 left-1/2 -translate-x-1/2 z-[60] bg-slate-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-xl flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Main Container */}
      <div className="w-full space-y-5">
        {/* Header & KPI Summary */}
        <InventoryHeader
          totalProductsCount={totalProductsCount}
          totalInventoryValue={totalInventoryValue}
          lowStockCount={lowStockCount}
          outOfStockCount={outOfStockCount}
          onOpenNewProductModal={handleOpenNewProduct}
          onOpenRestockModal={handleOpenGlobalRestock}
          onOpenGlobalKardex={handleOpenGlobalKardex}
        />

        {/* Product Table */}
        <ProductTable
          products={filteredProducts}
          categories={categories}
          searchQuery={searchQuery}
          selectedCategory={selectedCategory}
          onSearchChange={setSearchQuery}
          onCategoryChange={setSelectedCategory}
          onOpenBarcodeScanner={() => setIsBarcodeScannerOpen(true)}
          onAdjustStock={handleAdjustStock}
          onViewKardex={handleViewKardex}
          onEditProduct={handleEditProduct}
        />
      </div>

      {/* Modals */}
      <StockAdjustmentModal
        isOpen={isStockModalOpen}
        product={targetProduct}
        onClose={() => setIsStockModalOpen(false)}
        onConfirm={handleConfirmStockMovement}
      />

      <KardexModal
        isOpen={isKardexModalOpen}
        kardexEntries={kardexEntries}
        products={products}
        selectedProduct={targetProduct}
        onClose={() => setIsKardexModalOpen(false)}
      />

      <ProductFormModal
        isOpen={isProductFormOpen}
        product={targetProduct}
        categories={categories}
        onClose={() => setIsProductFormOpen(false)}
        onSave={handleSaveProduct}
      />

      <BarcodeScannerModal
        isOpen={isBarcodeScannerOpen}
        onClose={() => setIsBarcodeScannerOpen(false)}
        onScan={(code): BarcodeScanFeedback => {
          const clean = code.trim();
          setSelectedCategory(null);
          setSearchQuery(clean);
          const match = products.find(
            (p) =>
              (p.barcode && p.barcode.trim().toLowerCase() === clean.toLowerCase()) ||
              (p.case_barcode && p.case_barcode.trim().toLowerCase() === clean.toLowerCase())
          );
          if (match) {
            triggerToast(`Producto localizado: ${match.name} (Stock: ${match.current_stock} unid.).`);
            return { status: "success", message: `Encontrado: ${match.name}` };
          }
          triggerToast(`Código ${clean} no encontrado en catálogo. Puedes crearlo con "Nuevo Producto".`);
          return { status: "warning", message: `Sin coincidencias para ${clean}` };
        }}
        title="Buscar Producto en Almacén"
        subtitle="Escanea un código de barras para filtrar el producto y ajustar su stock"
        continuous={false}
      />
    </AdminLayoutShell>
  );
}
