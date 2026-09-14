"use client";

import { useState, useMemo, useEffect } from "react";
import { Product, Category, CartItem, PaymentMethod, ReceiptType } from "@/types";
import { INITIAL_CATEGORIES, INITIAL_PRODUCTS } from "@/lib/data/mock-data";
import { getProducts, getCategories } from "@/lib/services/catalog-service";
import { POSHeader } from "@/components/pos/POSHeader";
import { CategoryFilter } from "@/components/pos/CategoryFilter";
import { ProductGrid } from "@/components/pos/ProductGrid";
import { CartPanel } from "@/components/pos/CartPanel";
import { PaymentModal } from "@/components/pos/PaymentModal";
import { ReceiptModal } from "@/components/pos/ReceiptModal";
import { processLocalSale, processSupabaseSale, SaleResult } from "@/lib/services/pos-service";
import { AlertCircle } from "lucide-react";

import { AdminNavbar } from "@/components/navigation/AdminNavbar";

export default function POSPage() {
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

  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState<string>("");
  const [customerDoc, setCustomerDoc] = useState<string>("");

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState<boolean>(false);
  const [lastSaleResult, setLastSaleResult] = useState<SaleResult | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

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
          (product.barcode && product.barcode.includes(searchQuery.trim()))
        : true;
      return matchCategory && matchSearch;
    });
  }, [products, selectedCategoryId, searchQuery]);

  // Add to cart with stock validation
  const handleAddToCart = (product: Product) => {
    if (product.current_stock <= 0) {
      triggerToast(`⚠️ El producto ${product.name} está agotado.`);
      return;
    }

    setCartItems((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.current_stock) {
          triggerToast(`⚠️ No hay más stock disponible para ${product.name}.`);
          return prev;
        }
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  // Barcode scanner trigger
  const handleBarcodeScan = (barcode: string) => {
    const product = products.find((p) => p.barcode === barcode);
    if (product) {
      handleAddToCart(product);
      triggerToast(`✅ ${product.name} añadido a la orden.`);
    } else {
      triggerToast(`❌ No se encontró producto con código de barra: ${barcode}`);
    }
  };

  // Update quantity
  const handleUpdateQuantity = (productId: string, delta: number) => {
    setCartItems((prev) => {
      return prev
        .map((item) => {
          if (item.product.id === productId) {
            const newQty = item.quantity + delta;
            if (newQty <= 0) return null;
            if (newQty > item.product.current_stock) {
              triggerToast(`⚠️ Stock máximo alcanzado (${item.product.current_stock}).`);
              return item;
            }
            return { ...item, quantity: newQty };
          }
          return item;
        })
        .filter((item): item is CartItem => item !== null);
    });
  };

  // Remove single line item
  const handleRemoveItem = (productId: string) => {
    setCartItems((prev) => prev.filter((item) => item.product.id !== productId));
  };

  // Clear cart
  const handleClearCart = () => {
    setCartItems([]);
  };

  // Confirm payment & deduct stock via Supabase DB process_pos_sale RPC
  const handleConfirmPayment = async (
    paymentMethod: PaymentMethod,
    amountPaid: number,
    receiptType: ReceiptType
  ) => {
    const saleResult = await processSupabaseSale({
      cashierName: "Efraín Portilla (Cajero 01)",
      customerName,
      customerDoc,
      items: cartItems,
      paymentMethod,
      amountPaid,
      receiptType,
    });

    // Deduct stock in real-time
    setProducts((prevProducts) =>
      prevProducts.map((p) => {
        const soldItem = cartItems.find((ci) => ci.product.id === p.id);
        if (soldItem) {
          return {
            ...p,
            current_stock: Math.max(0, p.current_stock - soldItem.quantity),
          };
        }
        return p;
      })
    );

    setIsPaymentModalOpen(false);
    setLastSaleResult(saleResult);
  };

  // Reset for new sale
  const handleCloseAndReset = () => {
    setLastSaleResult(null);
    setCartItems([]);
    setCustomerName("");
    setCustomerDoc("");
    setSearchQuery("");
  };

  const totalCartAmount = cartItems.reduce((acc, ci) => acc + ci.product.price * ci.quantity, 0);

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-slate-50 text-slate-900">
      <AdminNavbar />
      {/* POS Top Bar */}
      <POSHeader
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onBarcodeScan={handleBarcodeScan}
      />

      {/* Floating Notification */}
      {notification && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-4 py-2 rounded-lg text-xs font-bold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <AlertCircle className="w-4 h-4 text-amber-400" />
          <span>{notification}</span>
        </div>
      )}

      {/* Main Working Area: Catalog + Cart Sidebar */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Side: Category Filters & Product Grid */}
        <main className="flex-1 flex flex-col p-3 sm:p-4 overflow-hidden">
          {/* Categories Selector */}
          <div className="mb-3">
            <CategoryFilter
              categories={categories}
              selectedCategoryId={selectedCategoryId}
              onSelectCategory={setSelectedCategoryId}
            />
          </div>

          {/* Touch Product Grid */}
          <div className="flex-1 overflow-hidden flex flex-col">
            <ProductGrid
              products={filteredProducts}
              onAddToCart={handleAddToCart}
            />
          </div>
        </main>

        {/* Right Side: Sales Cart Sidebar */}
        <CartPanel
          items={cartItems}
          customerName={customerName}
          customerDoc={customerDoc}
          onUpdateCustomerName={setCustomerName}
          onUpdateCustomerDoc={setCustomerDoc}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveItem={handleRemoveItem}
          onClearCart={handleClearCart}
          onOpenPaymentModal={() => setIsPaymentModalOpen(true)}
        />
      </div>

      {/* Payment Processing Modal */}
      <PaymentModal
        isOpen={isPaymentModalOpen}
        total={totalCartAmount}
        customerName={customerName}
        customerDoc={customerDoc}
        onClose={() => setIsPaymentModalOpen(false)}
        onConfirmPayment={handleConfirmPayment}
      />

      {/* Printable Receipt Modal */}
      <ReceiptModal
        sale={lastSaleResult}
        onCloseAndReset={handleCloseAndReset}
      />
    </div>
  );
}
