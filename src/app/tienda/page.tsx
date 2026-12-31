"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { Product, Category, CartItem, PaymentMethod, Profile, StoreSettings, DeliveryZone } from "@/types";
import { INITIAL_CATEGORIES, INITIAL_PRODUCTS } from "@/lib/data/mock-data";
import { getProducts, getCategories } from "@/lib/services/catalog-service";
import { createOnlineDeliveryOrder, DeliveryOrderResult } from "@/lib/services/delivery-service";
import { getCurrentUserProfile } from "@/lib/services/auth-service";
import {
  REPEAT_ORDER_STORAGE_KEY,
  RepeatOrderPayloadItem,
} from "@/lib/services/client-orders-service";
import { createClient } from "@/lib/supabase/client";
import {
  DEFAULT_STORE_SETTINGS,
  DEFAULT_DELIVERY_ZONES,
  getStoreSettings,
  getDeliveryZones,
} from "@/lib/services/settings-service";
import { sanitizeInternalRedirectPath } from "@/lib/auth-routes";
import {
  getProductUnitsInCart,
  getDistrictDeliveryFee,
  calculateCartTotals,
  UNITS_PER_CASE,
} from "@/lib/pricing";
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
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>(DEFAULT_DELIVERY_ZONES);
  const [currentProfile, setCurrentProfile] = useState<Profile | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function loadCatalog() {
      const [fetchedProducts, fetchedCategories, fetchedSettings, fetchedZones] =
        await Promise.all([
          getProducts(),
          getCategories(),
          getStoreSettings(),
          getDeliveryZones({ includeInactive: false, allowFallback: true }),
        ]);
      if (!isMounted) return;
      setProducts(fetchedProducts);
      setCategories(fetchedCategories);
      setStoreSettings(fetchedSettings);
      setDeliveryZones(fetchedZones);
      setCatalogLoaded(true);
    }
    loadCatalog();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    const syncProfile = async () => {
      const { profile } = await getCurrentUserProfile();
      if (isMounted) setCurrentProfile(profile);
    };
    syncProfile();

    try {
      const supabase = createClient();
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(() => {
        syncProfile();
      });
      return () => {
        isMounted = false;
        subscription.unsubscribe();
      };
    } catch {
      return () => {
        isMounted = false;
      };
    }
  }, []);

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isMatrixOpen, setIsMatrixOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authRedirectedFrom, setAuthRedirectedFrom] = useState<string | null>(null);
  const [authInitialError, setAuthInitialError] = useState<string | null>(null);
  const [orderResult, setOrderResult] = useState<DeliveryOrderResult | null>(null);

  const handleCloseAuthModal = useCallback(() => {
    setIsAuthOpen(false);
    setAuthRedirectedFrom(null);
    setAuthInitialError(null);
  }, []);

  // Abrir AuthModal automáticamente si el middleware redirigió con ?auth=login
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("auth") !== "login") return;

    let isMounted = true;
    const safeRedirect = sanitizeInternalRedirectPath(params.get("redirectedFrom"));
    const reason = params.get("reason");
    const inactiveMsg =
      reason === "inactive"
        ? "Tu cuenta se encuentra desactivada. Contacta al administrador."
        : null;

    getCurrentUserProfile()
      .then(({ user, profile }) => {
        if (!isMounted) return;
        // Limpiar query params únicamente tras validar montaje (seguro bajo React 18 StrictMode)
        window.history.replaceState(null, "", window.location.pathname);
        if (!user || !profile || profile.is_active !== true) {
          setAuthRedirectedFrom(safeRedirect);
          setAuthInitialError(inactiveMsg);
          setIsAuthOpen(true);
        }
      })
      .catch(() => {
        if (!isMounted) return;
        window.history.replaceState(null, "", window.location.pathname);
        setAuthRedirectedFrom(safeRedirect);
        setAuthInitialError(inactiveMsg);
        setIsAuthOpen(true);
      });

    return () => {
      isMounted = false;
    };
  }, []);
  const [notification, setNotification] = useState<string | null>(null);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const isSubmittingOrderRef = useRef(false);
  const isMountedRef = useRef(true);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  const triggerToast = useCallback((msg: string) => {
    setNotification(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) {
        setNotification((curr) => (curr === msg ? null : curr));
      }
      toastTimerRef.current = null;
    }, 3500);
  }, []);

  // Hidratar "Repetir Pedido" desde /mis-pedidos validando stock real vigente
  useEffect(() => {
    if (!catalogLoaded || typeof window === "undefined") return;

    let raw: string | null = null;
    try {
      raw = sessionStorage.getItem(REPEAT_ORDER_STORAGE_KEY);
      if (!raw) return;
      sessionStorage.removeItem(REPEAT_ORDER_STORAGE_KEY);
    } catch {
      return;
    }

    try {
      const parsed = JSON.parse(raw) as RepeatOrderPayloadItem[];
      if (!Array.isArray(parsed) || parsed.length === 0) return;

      // Consolidar cantidades por productId para evitar duplicados y bypass de stock
      const requestedByProduct = new Map<string, number>();
      for (const reqItem of parsed.slice(0, 100)) {
        if (!reqItem || typeof reqItem.productId !== "string") continue;
        const qty = Number(reqItem.quantity);
        if (!Number.isFinite(qty)) continue;
        const safeIntQty = Math.floor(qty);
        if (safeIntQty <= 0) continue;
        requestedByProduct.set(
          reqItem.productId,
          (requestedByProduct.get(reqItem.productId) || 0) + safeIntQty
        );
      }

      const hydrated: CartItem[] = [];
      let adjustedOrSkipped = 0;

      for (const [productId, totalRequestedQty] of requestedByProduct.entries()) {
        const product = products.find((p) => p.id === productId && p.is_active !== false);
        if (!product || product.current_stock <= 0) {
          adjustedOrSkipped += 1;
          continue;
        }

        const safeQty = Math.min(totalRequestedQty, product.current_stock);
        if (safeQty < totalRequestedQty) adjustedOrSkipped += 1;

        hydrated.push({
          product,
          quantity: safeQty,
          unit_type: "unit",
        });
      }

      if (hydrated.length > 0) {
        setCartItems(hydrated);
        setIsCartOpen(true);
        triggerToast(
          adjustedOrSkipped > 0
            ? `Pedido cargado al carrito (${adjustedOrSkipped} producto(s) ajustado(s) por stock disponible).`
            : `Se cargaron ${hydrated.length} producto(s) de tu pedido anterior al carrito.`
        );
      } else {
        triggerToast("Los productos de ese pedido no tienen stock disponible actualmente.");
      }

      if (window.location.search.includes("repeat=1")) {
        window.history.replaceState(null, "", window.location.pathname);
      }
    } catch {
      // Ignorar payload corrupto
    }
  }, [catalogLoaded, products, triggerToast]);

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

  // Cart actions (validando unidades físicas reales: 1 caja = 12 unidades)
  const handleAddToCart = (product: Product, unitType: "unit" | "case" = "unit") => {
    const unitsPerAddition = unitType === "case" ? (product.units_per_case || UNITS_PER_CASE) : 1;

    if (product.current_stock < unitsPerAddition) {
      triggerToast(
        unitType === "case"
          ? `Stock insuficiente para 1 caja (${unitsPerAddition} unid.) de ${product.name}. Disponible: ${product.current_stock} unid.`
          : `El producto ${product.name} está temporalmente agotado.`
      );
      return;
    }

    const unitsAlreadyInCart = getProductUnitsInCart(cartItems, product.id);
    if (unitsAlreadyInCart + unitsPerAddition > product.current_stock) {
      triggerToast(`Stock máximo disponible alcanzado para ${product.name} (${product.current_stock} unid.).`);
      return;
    }

    setCartItems((prev) => {
      const existing = prev.find(
        (item) => item.product.id === product.id && (item.unit_type || "unit") === unitType
      );
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id && (item.unit_type || "unit") === unitType
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1, unit_type: unitType }];
    });

    const label = unitType === "case" ? `Caja/Fardo de ${product.name}` : product.name;
    triggerToast(`${label} añadido al carrito.`);
  };

  const handleUpdateQuantity = (productId: string, unitType: "unit" | "case", delta: number) => {
    if (delta > 0) {
      const target = cartItems.find(
        (item) => item.product.id === productId && (item.unit_type || "unit") === unitType
      );
      if (target) {
        const unitsPerStep = unitType === "case" ? (target.product.units_per_case || UNITS_PER_CASE) : 1;
        const currentUnits = getProductUnitsInCart(cartItems, productId);
        if (currentUnits + delta * unitsPerStep > target.product.current_stock) {
          triggerToast(`No hay más stock disponible para ${target.product.name} (${target.product.current_stock} unid.).`);
          return;
        }
      }
    }

    setCartItems((prev) =>
      prev
        .map((item) => {
          if (item.product.id === productId && (item.unit_type || "unit") === unitType) {
            const newQty = item.quantity + delta;
            if (newQty <= 0) return null;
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

  // Add bulk items from matrix validating physical stock
  const handleAddBulkItems = (bulkItems: CartItem[]) => {
    const updated = [...cartItems];
    let skipped = 0;

    for (const bi of bulkItems) {
      const itemType = bi.unit_type === "case" ? "case" : "unit";
      const unitsPerQty = itemType === "case" ? (bi.product.units_per_case || UNITS_PER_CASE) : 1;
      const neededUnits = bi.quantity * unitsPerQty;
      const existingUnits = getProductUnitsInCart(updated, bi.product.id);

      if (existingUnits + neededUnits > bi.product.current_stock) {
        skipped++;
        continue;
      }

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

    setCartItems(updated);

    if (skipped > 0) {
      triggerToast(`Se añadieron líneas válidas; ${skipped} línea(s) excedían el stock físico disponible.`);
    } else {
      triggerToast(`${bulkItems.length} líneas añadidas al pedido masivo B2B.`);
    }
  };

  // Proceed to checkout
  const handleProceedToCheckout = () => {
    setCheckoutError(null);
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  // Confirm delivery order via atomic RPC create_delivery_order
  const handleConfirmOrder = async (data: {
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
    if (isSubmittingOrderRef.current) return;
    isSubmittingOrderRef.current = true;
    setIsSubmittingOrder(true);
    setCheckoutError(null);

    try {
      const matchedZone = deliveryZones.find(
        (z) => z.name.trim().toLowerCase() === data.district.trim().toLowerCase()
      );
      const baseFee = matchedZone ? matchedZone.fee : getDistrictDeliveryFee(data.district);
      const { subtotal } = calculateCartTotals(cartItems, baseFee);
      const effectiveFee =
        storeSettings.free_delivery_min_amount > 0 &&
        subtotal >= storeSettings.free_delivery_min_amount
          ? 0
          : baseFee;

      const result = await createOnlineDeliveryOrder({
        ...data,
        items: cartItems,
        deliveryFee: effectiveFee,
      });

      if (!isMountedRef.current) return;

      if (!result.success) {
        const errMsg = result.error || "No se pudo registrar el pedido. Verifica el stock disponible.";
        setCheckoutError(errMsg);
        triggerToast(`Error en pedido: ${errMsg}`);
        return;
      }

      setCartItems([]);
      setIsCheckoutOpen(false);
      setCheckoutError(null);
      setOrderResult(result);

      // Refrescar stock actualizado tras transacción confirmada
      const refreshedProducts = await getProducts();
      if (!isMountedRef.current) return;
      setProducts(refreshedProducts);
    } finally {
      isSubmittingOrderRef.current = false;
      if (isMountedRef.current) {
        setIsSubmittingOrder(false);
      }
    }
  };

  const getCategoryName = (catId?: string | null) => {
    const cat = categories.find((c) => c.id === catId);
    return cat ? cat.name : undefined;
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between select-none">
      {/* Toast Notification */}
      {notification && (
        <div
          role="alert"
          className="fixed top-5 left-1/2 -translate-x-1/2 z-[60] bg-slate-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-xl flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-amber-400 flex-shrink-0" />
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
        storeName={storeSettings.business_name}
        storeTagline={storeSettings.business_tagline}
      />

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-6">


        {/* Category Filters Carousel */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => setSelectedCategory(null)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all border shadow-sm ${selectedCategory === null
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
                type="button"
                key={c.id}
                onClick={() => setSelectedCategory(c.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all border shadow-sm ${isSelected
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

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-2.5 sm:gap-4">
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
        deliveryFee={deliveryZones[0]?.fee ?? 5.0}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onProceedToCheckout={handleProceedToCheckout}
      />

      {/* Checkout Modal */}
      <CheckoutModal
        isOpen={isCheckoutOpen}
        items={cartItems}
        deliveryFee={deliveryZones[0]?.fee ?? 5.0}
        deliveryZones={deliveryZones}
        freeDeliveryMinAmount={storeSettings.free_delivery_min_amount}
        currentProfile={currentProfile}
        requireClientApproval={storeSettings.require_client_approval}
        onOpenAuth={() => {
          setIsCheckoutOpen(false);
          setIsAuthOpen(true);
        }}
        isSubmitting={isSubmittingOrder}
        submitError={checkoutError}
        onClose={() => {
          if (isSubmittingOrder) return;
          setCheckoutError(null);
          setIsCheckoutOpen(false);
        }}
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
        redirectedFrom={authRedirectedFrom}
        initialError={authInitialError}
        onClose={handleCloseAuthModal}
      />

      
    </div>
  );
}
