"use client";

import { useState, useMemo, useEffect } from "react";
import { Product, Category, CartItem, PaymentMethod } from "@/types";
import { INITIAL_CATEGORIES, INITIAL_PRODUCTS } from "@/lib/data/mock-data";
import { getProducts, getCategories } from "@/lib/services/catalog-service";
import { createOnlineDeliveryOrder, DeliveryOrderResult } from "@/lib/services/delivery-service";
import { ShopHeader } from "@/components/shop/ShopHeader";
import { PublicProductCard } from "@/components/shop/PublicProductCard";
import { CartDrawer } from "@/components/shop/CartDrawer";
import { CheckoutModal } from "@/components/shop/CheckoutModal";
import { OrderConfirmationModal } from "@/components/shop/OrderConfirmationModal";
import { B2BOrderMatrixModal } from "@/components/shop/B2BOrderMatrixModal";
import { AuthModal } from "@/components/auth/AuthModal";
import { 
  CheckCircle2, 
  AlertCircle, 
  LayoutGrid, 
  Beer, 
  Wine, 
  GlassWater, 
  Coffee, 
  Cookie, 
  LucideIcon,
  ShoppingBag,
  Sparkles,
  TableProperties,
  Building2,
  Percent,
  Truck,
  FileSpreadsheet
} from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  Beer,
  Wine,
  GlassWater,
  Coffee,
  Cookie,
};

export default function ShopPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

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

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isMatrixOpen, setIsMatrixOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [orderResult, setOrderResult] = useState<DeliveryOrderResult | null>(null);

  const [notification, setNotification] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => {
      setNotification((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  // Cart total count
  const cartTotalCount = cartItems.reduce((acc, ci) => acc + ci.quantity, 0);

  // Filter products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat = selectedCategory ? p.category_id === selectedCategory : true;
      const matchQuery = searchQuery.trim()
        ? p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (p.description && p.description.toLowerCase().includes(searchQuery.toLowerCase()))
        : true;
      return matchCat && matchQuery;
    });
  }, [products, selectedCategory, searchQuery]);

  // Cart actions
  const handleAddToCart = (product: Product, unitType: "unit" | "case" = "unit") => {
    if (product.current_stock <= 0) {
      triggerToast(`⚠️ El producto ${product.name} está temporalmente agotado.`);
      return;
    }

    setCartItems((prev) => {
      const existing = prev.find(
        (item) => item.product.id === product.id && (item.unit_type || "unit") === unitType
      );
      if (existing) {
        if (existing.quantity >= product.current_stock) {
          triggerToast(`⚠️ Stock máximo disponible alcanzado.`);
          return prev;
        }
        return prev.map((item) =>
          item.product.id === product.id && (item.unit_type || "unit") === unitType
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1, unit_type: unitType }];
    });

    const label = unitType === "case" ? `Caja/Fardo de ${product.name}` : product.name;
    triggerToast(`🛒 ${label} añadido al carrito.`);
  };

  const handleUpdateQuantity = (productId: string, unitType: "unit" | "case", delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) => {
          if (item.product.id === productId && (item.unit_type || "unit") === unitType) {
            const newQty = item.quantity + delta;
            if (newQty <= 0) return null;
            if (newQty > item.product.current_stock) {
              triggerToast(`⚠️ No hay más unidades/cajas en stock.`);
              return item;
            }
            return { ...item, quantity: newQty };
          }
          return item;
        })
        .filter((item): item is CartItem => item !== null)
    );
  };

  const handleRemoveItem = (productId: string, unitType: "unit" | "case") => {
    setCartItems((prev) =>
      prev.filter(
        (item) => !(item.product.id === productId && (item.unit_type || "unit") === unitType)
      )
    );
  };

  // Add bulk items from matrix
  const handleAddBulkItems = (bulkItems: CartItem[]) => {
    setCartItems((prev) => {
      let updated = [...prev];
      for (const bi of bulkItems) {
        const itemType = bi.unit_type || "unit";
        const existingIndex = updated.findIndex(
          (u) => u.product.id === bi.product.id && (u.unit_type || "unit") === itemType
        );
        if (existingIndex >= 0) {
          updated[existingIndex] = {
            ...updated[existingIndex],
            quantity: updated[existingIndex].quantity + bi.quantity,
          };
        } else {
          updated.push({
            product: bi.product,
            quantity: bi.quantity,
            unit_type: itemType,
          });
        }
      }
      return updated;
    });

    triggerToast(`📦 ${bulkItems.length} líneas añadidas al pedido masivo B2B.`);
  };

  // Proceed to checkout
  const handleProceedToCheckout = () => {
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  // Confirm delivery order
  const handleConfirmOrder = (data: {
    recipientName: string;
    recipientPhone: string;
    deliveryAddress: string;
    district: string;
    deliveryNotes: string;
    latitude: number;
    longitude: number;
    paymentMethod: PaymentMethod;
    amountToPayWith?: number;
    isCorporate?: boolean;
    companyRuc?: string;
    companyName?: string;
  }) => {
    const result = createOnlineDeliveryOrder({
      ...data,
      items: cartItems,
      deliveryFee: 5.0,
    });

    setCartItems([]);
    setIsCheckoutOpen(false);
    setOrderResult(result);
  };

  const getCategoryName = (catId?: string | null) => {
    const cat = categories.find((c) => c.id === catId);
    return cat ? cat.name : undefined;
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between select-none">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-amber-400" />
          <span>{notification}</span>
        </div>
      )}

      {/* Header */}
      <ShopHeader
        searchQuery={searchQuery}
        cartCount={cartTotalCount}
        onSearchChange={setSearchQuery}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenMatrix={() => setIsMatrixOpen(true)}
        onOpenAuth={() => setIsAuthOpen(true)}
      />

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-6">
        {/* Banner Hero B2B Enterprise */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-amber-950 text-white p-6 sm:p-8 rounded-2xl shadow-sm flex flex-col lg:flex-row items-center justify-between gap-6 border border-slate-700">
          <div className="space-y-3 max-w-2xl text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-500/30 backdrop-blur-xs">
              <Building2 className="w-3.5 h-3.5 text-amber-400" />
              <span>Portal Mayorista B2B & Abastecimiento Comercial</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight leading-tight">
              Precios de Distribuidor por Fardos y Cajas Cerradas
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
              Atención especializada a licorerías, restobares, discotecas, minimarkets y organizadores de eventos en Huancayo, El Tambo y Chilca. Emisión de Factura electrónica y flete programado.
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-1 text-xs text-amber-200">
              <div className="flex items-center gap-1.5 font-bold">
                <Percent className="w-4 h-4 text-amber-400" />
                <span>Descuento por volumen (3+ cajas)</span>
              </div>
              <div className="flex items-center gap-1.5 font-bold">
                <Truck className="w-4 h-4 text-amber-400" />
                <span>Despacho en furgón logístico</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 w-full sm:w-auto flex-shrink-0">
            <button
              type="button"
              onClick={() => setIsMatrixOpen(true)}
              className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/10 transition-all"
            >
              <TableProperties className="w-4 h-4" />
              <span>Abrir Matriz de Pedido Masivo</span>
            </button>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="px-5 py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all border border-slate-200"
            >
              <ShoppingBag className="w-4 h-4 text-amber-600" />
              <span>Ver Pedido ({cartTotalCount} ítems)</span>
            </button>
          </div>
        </div>

        {/* Category Filters Carousel */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            onClick={() => setSelectedCategory(null)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all border shadow-xs ${
              selectedCategory === null
                ? "bg-amber-600 text-white border-amber-600 shadow-amber-600/10"
                : "bg-white hover:bg-slate-100 text-slate-700 border-slate-200"
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>Todos los Productos</span>
          </button>

          {categories.map((c) => {
            const Icon = c.icon ? ICON_MAP[c.icon] || LayoutGrid : LayoutGrid;
            const isSelected = selectedCategory === c.id;

            return (
              <button
                key={c.id}
                onClick={() => setSelectedCategory(c.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all border shadow-xs ${
                  isSelected
                    ? "bg-amber-600 text-white border-amber-600 shadow-amber-600/10"
                    : "bg-white hover:bg-slate-100 text-slate-700 border-slate-200"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{c.name}</span>
              </button>
            );
          })}
        </div>

        {/* Products Grid */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900">
              {selectedCategory
                ? categories.find((c) => c.id === selectedCategory)?.name
                : "Catálogo Mayorista y Minorista Disponible"}
            </h2>
            <span className="text-xs text-slate-500 font-medium">
              {filteredProducts.length} {filteredProducts.length === 1 ? "línea" : "líneas"} de producto
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-4">
            {filteredProducts.map((p) => (
              <PublicProductCard
                key={p.id}
                product={p}
                categoryName={getCategoryName(p.category_id)}
                onAddToCart={handleAddToCart}
              />
            ))}
          </div>
        </div>
      </main>

      {/* Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        items={cartItems}
        deliveryFee={5.0}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onProceedToCheckout={handleProceedToCheckout}
      />

      {/* Checkout Modal */}
      <CheckoutModal
        isOpen={isCheckoutOpen}
        items={cartItems}
        deliveryFee={5.0}
        onClose={() => setIsCheckoutOpen(false)}
        onConfirmOrder={handleConfirmOrder}
      />

      {/* B2B Bulk Order Matrix Modal */}
      <B2BOrderMatrixModal
        isOpen={isMatrixOpen}
        products={products}
        categories={categories}
        onClose={() => setIsMatrixOpen(false)}
        onAddBulkToCart={handleAddBulkItems}
      />

      {/* Order Confirmation */}
      <OrderConfirmationModal
        orderResult={orderResult}
        onClose={() => setOrderResult(null)}
      />

      {/* Auth Modal Popup */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
      />

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-xs text-slate-500 mt-12 shadow-inner">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>StarWaska Distribuidora B2B & Delivery © 2026 • Universidad Continental</span>
          <span>Desarrollado por: <strong>Efraín Emiliano Portilla Alanoca</strong></span>
        </div>
      </footer>
    </div>
  );
}
