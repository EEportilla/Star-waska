import type { CartItem, Product } from '@/types';

export const UNITS_PER_CASE = 12;
export const CASE_PRICE_MULTIPLIER = 10.5;
export const TIER_3_PLUS_DISCOUNT_MULTIPLIER = 0.95;

export interface DistrictOption {
  name: string;
  fee: number;
  lat: number;
  lng: number;
}

/**
 * Tarifario oficial por distrito (sincronizado con RPC create_delivery_order en PostgreSQL)
 */
export const DEFAULT_DISTRICTS: readonly DistrictOption[] = [
  { name: 'Zona Centro', fee: 5.0, lat: -12.0683, lng: -75.2104 },
  { name: 'El Tambo', fee: 6.0, lat: -12.0532, lng: -75.2215 },
  { name: 'Chilca', fee: 6.0, lat: -12.0825, lng: -75.2048 },
  { name: 'Pilcomayo', fee: 8.0, lat: -12.0450, lng: -75.2530 },
  { name: 'San Jerónimo de Tunán', fee: 10.0, lat: -11.9560, lng: -75.2850 },
] as const;

export function roundMoney(amount: number): number {
  return Number(`${Math.round(Number(`${amount}e2`))}e-2`);
}

/**
 * Calcula precios mayoristas consistentes con la RPC de PostgreSQL
 */
export function computeProductPricing(unitPrice: number): {
  case_price: number;
  tier_price_3_plus: number;
  units_per_case: number;
} {
  const casePrice = roundMoney(unitPrice * CASE_PRICE_MULTIPLIER);
  const tier3Price = roundMoney(casePrice * TIER_3_PLUS_DISCOUNT_MULTIPLIER);
  return {
    case_price: casePrice,
    tier_price_3_plus: tier3Price,
    units_per_case: UNITS_PER_CASE,
  };
}

export function getDistrictDeliveryFee(districtName: string): number {
  const match = DEFAULT_DISTRICTS.find((d) => d.name === districtName.trim());
  return match ? match.fee : DEFAULT_DISTRICTS[0].fee;
}

/**
 * Calcula unidades físicas requeridas por un ítem del carrito usando units_per_case real del producto
 */
export function getCartItemPhysicalUnits(item: CartItem): number {
  const perCase =
    item.product.units_per_case && item.product.units_per_case >= 1
      ? item.product.units_per_case
      : UNITS_PER_CASE;
  return item.unit_type === 'case' ? item.quantity * perCase : item.quantity;
}

/**
 * Total de unidades físicas en carrito para un producto específico (sumando unidades + cajas)
 */
export function getProductUnitsInCart(items: CartItem[], productId: string): number {
  return items
    .filter((item) => item.product.id === productId)
    .reduce((acc, item) => acc + getCartItemPhysicalUnits(item), 0);
}

/**
 * Calcula precio unitario efectivo de línea y subtotal sincronizado con PostgreSQL
 */
export function calculateCartItemLineTotal(item: CartItem): {
  effectiveLinePrice: number;
  lineSubtotal: number;
  physicalUnits: number;
  hasVolumeDiscount: boolean;
} {
  const baseUnitPrice = Number(item.product.price);

  if (item.unit_type === 'case') {
    const dbCasePrice =
      item.product.case_price === undefined
        ? computeProductPricing(baseUnitPrice).case_price
        : item.product.case_price !== null && Number(item.product.case_price) > 0
          ? roundMoney(Number(item.product.case_price))
          : 0;

    if (dbCasePrice <= 0) {
      return {
        effectiveLinePrice: 0,
        lineSubtotal: 0,
        physicalUnits: getCartItemPhysicalUnits(item),
        hasVolumeDiscount: false,
      };
    }

    const dbTier3Price =
      item.product.tier_price_3_plus !== null &&
      item.product.tier_price_3_plus !== undefined &&
      Number(item.product.tier_price_3_plus) > 0
        ? roundMoney(Number(item.product.tier_price_3_plus))
        : dbCasePrice;

    const hasVolumeDiscount = item.quantity >= 3 && dbTier3Price < dbCasePrice;
    const effectiveLinePrice = hasVolumeDiscount ? dbTier3Price : dbCasePrice;
    return {
      effectiveLinePrice,
      lineSubtotal: roundMoney(effectiveLinePrice * item.quantity),
      physicalUnits: getCartItemPhysicalUnits(item),
      hasVolumeDiscount,
    };
  }

  return {
    effectiveLinePrice: baseUnitPrice,
    lineSubtotal: roundMoney(baseUnitPrice * item.quantity),
    physicalUnits: item.quantity,
    hasVolumeDiscount: false,
  };
}

/**
 * Calcula subtotal, conteos y total de un carrito agrupando duplicados igual que PostgreSQL
 */
export function calculateCartTotals(
  items: CartItem[],
  deliveryFee: number
): {
  subtotal: number;
  totalCases: number;
  totalUnits: number;
  totalPhysicalUnits: number;
  deliveryFee: number;
  total: number;
} {
  // Agrupar por (product.id, unit_type) para que el descuento 3+ cajas coincida con SQL
  const grouped = new Map<string, CartItem>();
  for (const item of items) {
    const unitType = item.unit_type === 'case' ? 'case' : 'unit';
    const key = `${item.product.id}::${unitType}`;
    const existing = grouped.get(key);
    if (existing) {
      grouped.set(key, {
        ...existing,
        quantity: existing.quantity + item.quantity,
      });
    } else {
      grouped.set(key, { ...item, unit_type: unitType });
    }
  }

  let subtotal = 0;
  let totalCases = 0;
  let totalUnits = 0;
  let totalPhysicalUnits = 0;

  for (const item of grouped.values()) {
    const line = calculateCartItemLineTotal(item);
    subtotal = roundMoney(subtotal + line.lineSubtotal);
    totalPhysicalUnits += line.physicalUnits;
    if (item.unit_type === 'case') {
      totalCases += item.quantity;
    } else {
      totalUnits += item.quantity;
    }
  }

  const effectiveFee = items.length > 0 ? roundMoney(deliveryFee) : 0;
  return {
    subtotal,
    totalCases,
    totalUnits,
    totalPhysicalUnits,
    deliveryFee: effectiveFee,
    total: roundMoney(subtotal + effectiveFee),
  };
}

export function attachProductPricing(product: Product): Product {
  const unitPrice = Number(product.price);
  const unitsPerCase =
    product.units_per_case && Number(product.units_per_case) >= 1
      ? Math.floor(Number(product.units_per_case))
      : UNITS_PER_CASE;
  const hasExplicitCasePrice =
    product.case_price !== undefined;
  const casePrice =
    hasExplicitCasePrice
      ? product.case_price !== null && Number(product.case_price) > 0
        ? roundMoney(Number(product.case_price))
        : null
      : computeProductPricing(unitPrice).case_price;
  const tier3Price =
    product.tier_price_3_plus !== undefined
      ? product.tier_price_3_plus !== null && Number(product.tier_price_3_plus) > 0
        ? roundMoney(Number(product.tier_price_3_plus))
        : null
      : casePrice !== null
        ? roundMoney(casePrice * TIER_3_PLUS_DISCOUNT_MULTIPLIER)
        : null;

  return {
    ...product,
    price: unitPrice,
    case_price: casePrice,
    tier_price_3_plus: tier3Price,
    units_per_case: unitsPerCase,
    case_barcode: product.case_barcode ?? null,
  };
}
