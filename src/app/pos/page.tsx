"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import dynamic from "next/dynamic";
import {
  Product,
  Category,
  CartItem,
  PaymentMethod,
  ReceiptType,
  ActiveCashShiftSummary,
} from "@/types";
import type { BarcodeScanFeedback } from "@/components/ui/BarcodeScannerModal";
import { CashShiftModal } from "@/components/pos/CashShiftModal";
import { getActiveCashShift } from "@/lib/services/cash-shift-service";
import {
  calculateCartTotals,
  getCartItemPhysicalUnits,
  getProductUnitsInCart,
  UNITS_PER_CASE,
} from "@/lib/pricing";

const BarcodeScannerModal = dynamic(
  () =>
    import("@/components/ui/BarcodeScannerModal").then(
      (mod) => mod.BarcodeScannerModal
    ),
  { ssr: false }
);
import { INITIAL_CATEGORIES, INITIAL_PRODUCTS } from "@/lib/data/mock-data";
import { getProducts, getCategories } from "@/lib/services/catalog-service";
import { POSHeader } from "@/components/pos/POSHeader";
import { CategoryFilter } from "@/components/pos/CategoryFilter";
import { ProductGrid } from "@/components/pos/ProductGrid";
import { CartPanel } from "@/components/pos/CartPanel";
import { PaymentModal } from "@/components/pos/PaymentModal";
import { ReceiptModal } from "@/components/pos/ReceiptModal";
import { processSupabaseSale, SaleResult } from "@/lib/services/pos-service";
import { getCurrentUserProfile } from "@/lib/services/auth-service";
import { formatCurrency } from "@/lib/utils";
import { AlertCircle, ShoppingCart, Camera } from "lucide-react";

export default function POSPage() {
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [cashierName, setCashierName] = useState<string>("Cargando cajero...");
  const [isProcessingSale, setIsProcessingSale] = useState<boolean>(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const isProcessingSaleRef = useRef<boolean>(false);

  useEffect(() => {
    async function loadCatalog() {
      const [fetchedProducts, fetchedCategories, userSession] = await Promise.all([
        getProducts(),
        getCategories(),
        getCurrentUserProfile(),
      ]);
      setProducts(fetchedProducts);
      setCategories(fetchedCategories);
      if (userSession.user) {
        setCashierName(userSession.profile?.full_name || userSession.user.email?.split("@")[0] || "Cajero Mostrador");
      }
    }
    loadCatalog();
  }, []);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const cartItemsRef = useRef<CartItem[]>([]);
  useEffect(() => {
    cartItemsRef.current = cartItems;
  }, [cartItems]);
  const [customerName, setCustomerName] = useState<string>("");
  const [customerDoc, setCustomerDoc] = useState<string>("");

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState<boolean>(false);
  const [isCameraScannerOpen, setIsCameraScannerOpen] = useState<boolean>(false);
  const [isMobileCartOpen, setIsMobileCartOpen] = useState<boolean>(false);
  const [lastSaleResult, setLastSaleResult] = useState<SaleResult | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  // Estado del Turno de Caja (Apertura / Arqueo / Cierre)
  const [activeShift, setActiveShift] = useState<ActiveCashShiftSummary | null>(null);
  const [isShiftLoading, setIsShiftLoading] = useState<boolean>(true);
  const [shiftModalMode, setShiftModalMode] = useState<"open" | "close" | null>(null);

  const refreshActiveShift = useCallback(async () => {
    const res = await getActiveCashShift();
    if (res.error) {
      triggerToast(`⚠️ ${res.error}`);
    } else {
      setActiveShift(res.hasOpenShift ? res.shift : null);
    }
    setIsShiftLoading(false);
  }, []);

  useEffect(() => {
    void refreshActiveShift();
  }, [refreshActiveShift]);

  useEffect(() => {
    if (!isMobileCartOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMobileCartOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileCartOpen]);

  // Quick toast banner
  const triggerToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => {
      setNotification((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  // Filtered products
  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchCategory = selectedCategoryId ? product.category_id === selectedCategoryId : true;
      const matchSearch = searchQuery.trim()
        ? product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (product.barcode &&
            product.barcode.toLowerCase().includes(searchQuery.trim().toLowerCase())) ||
          (product.case_barcode &&
            product.case_barcode.toLowerCase().includes(searchQuery.trim().toLowerCase()))
        : true;
      return matchCategory && matchSearch;
    });
  }, [products, selectedCategoryId, searchQuery]);

  // Add to cart (unit or case) validating unified physical stock
  const handleAddToCart = (product: Product, unitType: "unit" | "case" = "unit"): BarcodeScanFeedback => {
    const isCase = unitType === "case";
    const unitsPerStep = isCase
      ? product.units_per_case && product.units_per_case >= 1
        ? product.units_per_case
        : UNITS_PER_CASE
      : 1;

    if (isCase && (!product.case_price || Number(product.case_price) <= 0)) {
      const msg = `${product.name} no tiene precio por caja configurado.`;
      triggerToast(`⚠️ ${msg}`);
      return { status: "warning", message: msg };
    }

    if (product.current_stock < unitsPerStep) {
      const msg = isCase
        ? `Stock insuficiente para 1 caja (${unitsPerStep} u.) de ${product.name}. Disponible: ${product.current_stock} u.`
        : `El producto ${product.name} está agotado.`;
      triggerToast(`⚠️ ${msg}`);
      return { status: "warning", message: msg };
    }

    const currentCart = cartItemsRef.current;
    const totalUnitsAlready = getProductUnitsInCart(currentCart, product.id);
    if (totalUnitsAlready + unitsPerStep > product.current_stock) {
      const msg = `Stock máximo alcanzado para ${product.name} (${product.current_stock} u. disponibles).`;
      triggerToast(`⚠️ ${msg}`);
      return { status: "warning", message: msg };
    }

    const existing = currentCart.find(
      (item) => item.product.id === product.id && (item.unit_type || "unit") === unitType
    );
    const nextCart: CartItem[] = existing
      ? currentCart.map((item) =>
          item.product.id === product.id && (item.unit_type || "unit") === unitType
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      : [...currentCart, { product, quantity: 1, unit_type: unitType }];

    cartItemsRef.current = nextCart;
    setCartItems(nextCart);

    const msg = isCase
      ? `Caja x${unitsPerStep} de ${product.name} añadida.`
      : `${product.name} añadido a la orden.`;
    triggerToast(`✅ ${msg}`);
    return { status: "success", message: msg };
  };

  // Barcode scanner trigger (cámara móvil o lector físico — detecta unidad o caja automáticamente)
  const handleBarcodeScan = (barcode: string): BarcodeScanFeedback => {
    const clean = barcode.trim();
    const lower = clean.toLowerCase();

    // 1. Verificar si corresponde a un código de barras de CAJA cerrada
    const caseMatch = products.find(
      (p) => p.case_barcode && p.case_barcode.trim().toLowerCase() === lower
    );
    if (caseMatch) {
      return handleAddToCart(caseMatch, "case");
    }

    // 2. Verificar si corresponde al código de barras de UNIDAD
    const unitMatch = products.find(
      (p) => p.barcode && p.barcode.trim().toLowerCase() === lower
    );
    if (unitMatch) {
      return handleAddToCart(unitMatch, "unit");
    }

    const msg = `No se encontró producto ni caja con código: ${clean}`;
    triggerToast(`❌ ${msg}`);
    return { status: "error", message: msg };
  };

  // Update quantity (validating unified physical stock across unit + case)
  const handleUpdateQuantity = (productId: string, unitType: "unit" | "case", delta: number) => {
    const currentCart = cartItemsRef.current;
    const target = currentCart.find(
      (item) => item.product.id === productId && (item.unit_type || "unit") === unitType
    );
    if (!target) return;

    if (delta > 0) {
      const unitsPerStep =
        unitType === "case"
          ? target.product.units_per_case && target.product.units_per_case >= 1
            ? target.product.units_per_case
            : UNITS_PER_CASE
          : 1;
      const totalUnits = getProductUnitsInCart(currentCart, productId);
      if (totalUnits + delta * unitsPerStep > target.product.current_stock) {
        triggerToast(`⚠️ Stock máximo alcanzado (${target.product.current_stock} u.).`);
        return;
      }
    }

    const nextCart = currentCart
      .map((item) => {
        if (item.product.id === productId && (item.unit_type || "unit") === unitType) {
          const newQty = item.quantity + delta;
          if (newQty <= 0) return null;
          return { ...item, quantity: newQty };
        }
        return item;
      })
      .filter((item): item is CartItem => item !== null);

    cartItemsRef.current = nextCart;
    setCartItems(nextCart);
  };

  // Remove single line item
  const handleRemoveItem = (productId: string, unitType: "unit" | "case") => {
    const nextCart = cartItemsRef.current.filter(
      (item) => !(item.product.id === productId && (item.unit_type || "unit") === unitType)
    );
    cartItemsRef.current = nextCart;
    setCartItems(nextCart);
  };

  // Clear cart
  const handleClearCart = () => {
    cartItemsRef.current = [];
    setCartItems([]);
  };

  // Confirm payment & deduct stock via Supabase DB process_pos_sale RPC
  const handleConfirmPayment = async (
    paymentMethod: PaymentMethod,
    amountPaid: number,
    receiptType: ReceiptType
  ) => {
    if (isProcessingSaleRef.current) return;

    isProcessingSaleRef.current = true;
    setIsProcessingSale(true);
    setPaymentError(null);

    try {
      const saleResult = await processSupabaseSale({
        cashierName,
        customerName,
        customerDoc,
        items: cartItems,
        paymentMethod,
        amountPaid,
        receiptType,
      });

      if (!saleResult.success) {
        const errMsg = saleResult.error || "No se pudo completar la venta.";
        setPaymentError(errMsg);
        triggerToast(`Error al cobrar: ${errMsg}`);
        return;
      }

      // Deduct physical units (unit + case) in real-time only after confirmed DB transaction
      const soldUnitsByProduct = new Map<string, number>();
      for (const ci of cartItems) {
        soldUnitsByProduct.set(
          ci.product.id,
          (soldUnitsByProduct.get(ci.product.id) || 0) + getCartItemPhysicalUnits(ci)
        );
      }

      setProducts((prevProducts) =>
        prevProducts.map((p) => {
          const deducted = soldUnitsByProduct.get(p.id);
          if (deducted) {
            return {
              ...p,
              current_stock: Math.max(0, p.current_stock - deducted),
            };
          }
          return p;
        })
      );

      setIsPaymentModalOpen(false);
      setPaymentError(null);
      setLastSaleResult(saleResult);
      void refreshActiveShift();
    } finally {
      isProcessingSaleRef.current = false;
      setIsProcessingSale(false);
    }
  };

  // Reset for new sale
  const handleCloseAndReset = () => {
    setLastSaleResult(null);
    cartItemsRef.current = [];
    setCartItems([]);
    setCustomerName("");
    setCustomerDoc("");
    setSearchQuery("");
  };

  const { total: totalCartAmount } = calculateCartTotals(cartItems, 0);

  const totalItemsCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);

  const handleRequestOpenPayment = () => {
    if (isShiftLoading) {
      triggerToast("Verificando estado del turno de caja...");
      return;
    }
    if (!activeShift) {
      triggerToast("Abre tu turno de caja primero para registrar ventas en mostrador.");
      setShiftModalMode("open");
      return;
    }
    setPaymentError(null);
    setIsPaymentModalOpen(true);
  };

  const handleOpenShiftModal = async (mode: "open" | "close") => {
    if (mode === "close") {
      await refreshActiveShift();
    }
    setShiftModalMode(mode);
  };

  return (
    <div className="flex flex-col min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden bg-slate-50 text-slate-900">
      {/* POS Top Bar */}
      <POSHeader
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onBarcodeScan={handleBarcodeScan}
        onOpenCameraScanner={() => setIsCameraScannerOpen(true)}
        hasOpenShift={Boolean(activeShift)}
        isShiftLoading={isShiftLoading}
        onOpenShiftModal={handleOpenShiftModal}
        cashierName={cashierName}
      />

      {/* Aviso de Caja Cerrada */}
      {!isShiftLoading && !activeShift && (
        <div className="bg-amber-50 border-b border-amber-200 px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-amber-900">
            Tu turno de caja aún no está abierto. Registra el fondo inicial de sencillo para empezar a cobrar.
          </span>
          <button
            type="button"
            onClick={() => setShiftModalMode("open")}
            className="px-3 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-white font-black text-xs shadow-sm transition-colors"
          >
            Abrir Turno de Caja
          </button>
        </div>
      )}

      {/* Floating Notification */}
      {notification && (
        <div
          role="alert"
          className="fixed top-14 left-1/2 -translate-x-1/2 z-[60] bg-slate-900 text-white px-4 py-2 rounded-lg text-xs font-bold shadow-xl flex items-center gap-2 max-w-[92vw]"
        >
          <AlertCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span className="truncate">{notification}</span>
        </div>
      )}

      {/* Main Working Area: Catalog + Cart Sidebar */}
      <div className="flex-1 flex flex-col lg:flex-row lg:overflow-hidden">
        {/* Left Side: Category Filters & Product Grid */}
        <main className="flex-1 flex flex-col p-3 sm:p-4 pb-24 lg:pb-4 lg:overflow-hidden">
          {/* Categories Selector */}
          <div className="mb-3">
            <CategoryFilter
              categories={categories}
              selectedCategoryId={selectedCategoryId}
              onSelectCategory={setSelectedCategoryId}
            />
          </div>

          {/* Touch Product Grid */}
          <div className="flex-1 lg:overflow-hidden flex flex-col">
            <ProductGrid
              products={filteredProducts}
              onAddToCart={handleAddToCart}
            />
          </div>
        </main>

        {/* Right Side: Desktop Sales Cart Sidebar */}
        <div className="hidden lg:flex lg:h-full">
          <CartPanel
            items={cartItems}
            customerName={customerName}
            customerDoc={customerDoc}
            onUpdateCustomerName={setCustomerName}
            onUpdateCustomerDoc={setCustomerDoc}
            onUpdateQuantity={handleUpdateQuantity}
            onRemoveItem={handleRemoveItem}
            onClearCart={handleClearCart}
            onOpenPaymentModal={handleRequestOpenPayment}
          />
        </div>
      </div>

      {/* Mobile Fixed Bottom Bar (POS Quick Checkout + 1-Hand Camera) */}
      <div className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-white border-t border-slate-200 px-3 py-2.5 shadow-[0_-4px_16px_rgba(15,23,42,0.08)] flex items-center justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold text-slate-500 truncate">
            {totalItemsCount} {totalItemsCount === 1 ? "artículo" : "artículos"} en orden
          </p>
          <p className="text-lg font-black text-slate-900 font-mono leading-tight">
            {formatCurrency(totalCartAmount)}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => setIsCameraScannerOpen(true)}
            aria-label="Abrir cámara escáner"
            title="Escanear código de barras"
            className="w-11 h-11 rounded-xl bg-primary hover:bg-primary-hover text-emerald-400 flex items-center justify-center shadow-sm active:scale-[0.97] transition-all"
          >
            <Camera className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setIsMobileCartOpen(true)}
            className="px-4 py-2.5 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-sm active:scale-[0.98] transition-all"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>{cartItems.length > 0 ? "Ver Orden / Cobrar" : "Ver Orden"}</span>
          </button>
        </div>
      </div>

      {/* Mobile Slide-Over Cart Drawer */}
      {isMobileCartOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Orden de Mostrador"
          className="fixed inset-0 z-50 lg:hidden flex justify-end"
        >
          {/* Backdrop clicable real */}
          <div
            onClick={() => setIsMobileCartOpen(false)}
            aria-hidden="true"
            className="absolute inset-0 bg-slate-900/55 backdrop-blur-sm"
          />

          {/* Panel deslizable con ancho 92vw para dejar borde clicable y cabecera fija */}
          <div className="relative z-10 w-[92vw] max-w-md h-[100dvh] bg-white shadow-2xl flex flex-col overflow-hidden">
            <CartPanel
              items={cartItems}
              customerName={customerName}
              customerDoc={customerDoc}
              onUpdateCustomerName={setCustomerName}
              onUpdateCustomerDoc={setCustomerDoc}
              onUpdateQuantity={handleUpdateQuantity}
              onRemoveItem={handleRemoveItem}
              onClearCart={handleClearCart}
              onCloseMobile={() => setIsMobileCartOpen(false)}
              onOpenPaymentModal={() => {
                setIsMobileCartOpen(false);
                handleRequestOpenPayment();
              }}
            />
          </div>
        </div>
      )}

      {/* Payment Processing Modal */}
      <PaymentModal
        isOpen={isPaymentModalOpen}
        total={totalCartAmount}
        customerName={customerName}
        customerDoc={customerDoc}
        isSubmitting={isProcessingSale}
        submitError={paymentError}
        onClose={() => {
          if (isProcessingSale) return;
          setPaymentError(null);
          setIsPaymentModalOpen(false);
        }}
        onConfirmPayment={handleConfirmPayment}
      />

      {/* Printable Receipt Modal */}
      <ReceiptModal
        sale={lastSaleResult}
        onCloseAndReset={handleCloseAndReset}
      />

      {/* Mobile Camera Barcode Scanner (Modo Continuo) */}
      <BarcodeScannerModal
        isOpen={isCameraScannerOpen}
        onClose={() => setIsCameraScannerOpen(false)}
        onScan={handleBarcodeScan}
        title="Escáner POS en Vivo"
        subtitle="Apunta al código de barras para sumar productos al carrito"
        continuous={true}
      />

      {/* Modal de Apertura / Arqueo y Cierre de Caja */}
      <CashShiftModal
        isOpen={shiftModalMode !== null}
        mode={shiftModalMode || "open"}
        activeShift={activeShift}
        cashierName={cashierName}
        onClose={() => setShiftModalMode(null)}
        onShiftUpdated={async (msg) => {
          await refreshActiveShift();
          triggerToast(msg);
        }}
      />
    </div>
  );
}
