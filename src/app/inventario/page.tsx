"use client";

import { useState, useMemo, useEffect } from "react";
import { Product, Category, InventoryKardex } from "@/types";
import { INITIAL_CATEGORIES, INITIAL_PRODUCTS } from "@/lib/data/mock-data";
import { getProducts, getCategories } from "@/lib/services/catalog-service";
import { INITIAL_KARDEX, recordKardexMovement } from "@/lib/services/inventory-service";
import { InventoryHeader } from "@/components/inventory/InventoryHeader";
import { ProductTable } from "@/components/inventory/ProductTable";
import { StockAdjustmentModal } from "@/components/inventory/StockAdjustmentModal";
import { KardexModal } from "@/components/inventory/KardexModal";
import { ProductFormModal } from "@/components/inventory/ProductFormModal";
import { CheckCircle2, AlertCircle } from "lucide-react";

import { AdminNavbar } from "@/components/navigation/AdminNavbar";

export default function InventoryPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [kardexEntries, setKardexEntries] = useState<InventoryKardex[]>(INITIAL_KARDEX);

  useEffect(() => {
    async function loadCatalog() {
      const [fetchedProducts, fetchedCategories] = await Promise.all([
        getProducts(),
        getCategories(),
      ]);
      setProducts(fetchedProducts);
      setCategories(fetchedCategories);
    }
    loadCatalog();
  }, []);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Modals state
  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [isKardexModalOpen, setIsKardexModalOpen] = useState(false);
  const [isProductFormOpen, setIsProductFormOpen] = useState(false);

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
          (p.barcode && p.barcode.includes(searchQuery.trim()))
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
  const handleSaveProduct = (productData: Partial<Product>) => {
    if (productData.id) {
      // Edit
      setProducts((prev) =>
        prev.map((p) => (p.id === productData.id ? ({ ...p, ...productData } as Product) : p))
      );
      triggerToast(`✅ Producto "${productData.name}" actualizado.`);
    } else {
      // New
      const newProduct: Product = {
        id: `prod-${Date.now()}`,
        name: productData.name!,
        category_id: productData.category_id || null,
        barcode: productData.barcode || null,
        description: productData.description || null,
        price: productData.price || 0,
        cost_price: productData.cost_price || 0,
        current_stock: productData.current_stock || 0,
        min_stock_alert: productData.min_stock_alert || 5,
        image_url: productData.image_url || null,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      setProducts((prev) => [newProduct, ...prev]);

      // Initial Kardex record if stock > 0
      if (newProduct.current_stock > 0) {
        const initialKardex: InventoryKardex = {
          id: `kdx-${Date.now()}`,
          product_id: newProduct.id,
          movement_type: 'restock',
          quantity: newProduct.current_stock,
          previous_stock: 0,
          final_stock: newProduct.current_stock,
          notes: 'Inventario inicial al registrar producto',
          created_by: 'Administrador General',
          created_at: new Date().toISOString(),
        };
        setKardexEntries((prev) => [initialKardex, ...prev]);
      }

      triggerToast(`✅ Producto "${newProduct.name}" registrado en catálogo.`);
    }
    setIsProductFormOpen(false);
  };

  // Confirm Stock Movement (Kardex)
  const handleConfirmStockMovement = (
    product: Product,
    movementType: 'restock' | 'adjustment',
    quantityDelta: number,
    notes: string
  ) => {
    const { updatedProduct, kardexEntry } = recordKardexMovement(product, {
      productId: product.id,
      movementType,
      quantityDelta,
      notes,
      userName: 'Administrador de Almacén',
    });

    setProducts((prev) =>
      prev.map((p) => (p.id === updatedProduct.id ? updatedProduct : p))
    );
    setKardexEntries((prev) => [kardexEntry, ...prev]);

    setIsStockModalOpen(false);
    triggerToast(`✅ Stock actualizado en Kardex para "${product.name}".`);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between">
      <AdminNavbar />

      {/* Toast notification */}
      {notification && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{notification}</span>
        </div>
      )}

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full space-y-5">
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

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500 mt-8">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>StarWaska • Módulo 3: Catálogo & Inventario Centralizado</span>
          <span>Desarrollado por: <strong>Efraín Emiliano Portilla Alanoca</strong></span>
        </div>
      </footer>
    </div>
  );
}
