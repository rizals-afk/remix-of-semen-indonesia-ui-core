import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DEMO_CART, type CartProduct } from "@/data/shopping";
import { fetchCart, addToCart, fetchCartCount, updateCartQuantity, deleteCartItem, type CartItem } from "@/lib/api/cart";
import { trackAddToCart, trackRemoveFromCart, toGA4CartItem } from "@/lib/gtm";
import { getToken } from "@/lib/auth";
import { toast } from "sonner";
import { useUser } from "./user";

export interface CartWarehouseGroup {
  warehouse: string;
  items: CartProduct[];
  selectedItems: CartProduct[];
  subTotal: number;
  tonase: number;
  allSelected: boolean;
  anySelected: boolean;
  lat?: number;
  long?: number;
}

interface CartContextValue {
  items: CartProduct[];
  selectedIds: Set<string>;
  groups: CartWarehouseGroup[];
  selectedGroups: CartWarehouseGroup[];
  totalQty: number;
  totalSelected: number;
  subTotal: number;
  totalDiscount: number;
  totalTonase: number;
  cartCount: number;
  addItem: (item: CartProduct, productId?: number, variantId?: number, branchId?: number, voucherId?: number) => Promise<void>;
  removeItem: (id: string) => Promise<void>;
  updateQty: (id: string, qty: number) => Promise<void>;
  refreshCart: () => Promise<void>;
  toggleSelect: (id: string) => void;
  toggleSelectAll: (select: boolean) => void;
  toggleSelectGroup: (warehouse: string, select: boolean) => void;
  clearSelected: () => void;
  clearSelections: () => void;
  updatingIds: Set<string>;
  deletingIds: Set<string>;
}

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "bm_cart_v2";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartProduct[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [cartCount, setCartCount] = useState<number>(0);
  const [hasLoadedFromStorage, setHasLoadedFromStorage] = useState(false);
  const [updatingIds, setUpdatingIds] = useState<Set<string>>(new Set());
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const { isAuthenticated, user } = useUser();

  // Transform API cart item to CartProduct format
  const transformApiItemToCartProduct = (item: CartItem): CartProduct => {
    // Find stock for this branch
    const stock = item.product_variant.stocks?.find(s => s.branch_id === item.branch_id);

    // Calculate discount price if flashsale is valid and voucher exists
    const originalPrice = item.price;
    let discountedPrice = item.price;
    let discountPercent: number | undefined;

    if (item.is_flashsale_valid && item.voucher) {
      if (item.voucher.discount_type === "percentage" && item.voucher.discount_percentage) {
        const percentage = parseFloat(item.voucher.discount_percentage);
        discountPercent = percentage;
        discountedPrice = originalPrice * (1 - percentage / 100);
      } else if (item.voucher.discount_type === "fixed" && item.voucher.discount_amount) {
        const amount = parseFloat(item.voucher.discount_amount);
        discountedPrice = originalPrice - amount;
        discountPercent = Math.round((amount / originalPrice) * 100);
      }
    }

    return {
      id: String(item.id),
      name: item.product.name,
      price: originalPrice, // Keep original price for display
      originalPrice: discountPercent ? originalPrice : undefined,
      discountPercent,
      discountedPrice: discountedPrice, // New field for actual price to use in calculations
      qty: item.qty,
      warehouse: item.branch.name,
      image: item.product_variant.media?.[0]?.url || item.product.photo || "",
      weightKg: parseFloat(item.product_variant.weight) || 0,
      division: item.product_variant.division,
      unit: "Sak", // Default unit
      variant: item.product_variant.variant_name,
      variant_id: item.product_variant_id,
      branch_id: item.branch_id,
      product_id: item.product_id,
      branch_latitude: parseFloat(item.branch.lat) || undefined,
      branch_longitude: parseFloat(item.branch.long) || undefined,
      stock: stock?.available_stock ?? stock?.online_stock ?? 0,
      voucher_id: item.voucher_id,
    };
  };

  // Load cart from localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { items: CartProduct[]; selected: string[] };
        if (parsed.items) setItems(parsed.items);
      }
      // Always start with empty selection
      setSelectedIds(new Set());
    } catch { /* ignore */ }
    setHasLoadedFromStorage(true);
  }, []);

  // Load cart from API when user is authenticated
  useEffect(() => {
    if (!hasLoadedFromStorage) return;

    const loadCartFromApi = async () => {
      const token = getToken();
      if (!token) return;

      try {
        const response = await fetchCart({ page: 1, per_page: 100 });
        const cartItems = response.data.map(transformApiItemToCartProduct);
        setItems(cartItems);
        setSelectedIds(new Set()); // Always clear selections on API load
      } catch (error) {
        console.error("Failed to load cart from API:", error);
        // Fall back to demo cart if API fails
        setItems(DEMO_CART);
        setSelectedIds(new Set()); // Always clear selections on API load
      }
    };

    loadCartFromApi();
  }, [hasLoadedFromStorage, isAuthenticated]);

  // Load cart count from API when authentication state changes
  useEffect(() => {
    const loadCartCount = async () => {
      const token = getToken();

      // Only clear cart if no token
      if (!token) {
        setCartCount(0);
        setItems([]);
        setSelectedIds(new Set());
        return;
      }

      // Retry mechanism for token availability
      const retryWithDelay = async (retries = 5, delay = 200): Promise<void> => {
        for (let i = 0; i < retries; i++) {
          const currentToken = getToken();
          if (currentToken) {
            try {
              const response = await fetchCartCount();
              setCartCount(response.count);
              return;
            } catch (error) {
              console.error("Failed to load cart count from API:", error);
            }
          }
          if (i < retries - 1) {
            await new Promise(resolve => setTimeout(resolve, delay));
          }
        }
        console.warn("Failed to fetch cart count after retries");
      };

      retryWithDelay();
    };

    loadCartCount();
  }, [isAuthenticated]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Always save empty selection to prevent restoring selections on page load
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ items, selected: [] }));
  }, [items]);

  // Refresh cart count from API
  const refreshCartCount = useCallback(async () => {
    const token = getToken();
    if (!token) return;

    try {
      const response = await fetchCartCount();
      setCartCount(response.count);
    } catch (error) {
      console.error("Failed to refresh cart count:", error);
    }
  }, []);

  const addItem = useCallback(async (item: CartProduct, productId?: number, variantId?: number, branchId?: number, voucherId?: number) => {
    // Update local state immediately for responsiveness
    setItems((prev) => {
      const existing = prev.find((p) => p.id === item.id);
      if (existing) return prev.map((p) => (p.id === item.id ? { ...p, qty: p.qty + item.qty } : p));
      return [...prev, item];
    });
    // Optimistically update cart count so the header badge updates instantly
    setCartCount((prev) => prev + item.qty);
    // Don't auto-select items when adding to cart
    // setSelectedIds((s) => new Set(s).add(item.id));

    // Call API if user is authenticated and required params are provided
    const token = getToken();
    if (token && productId && variantId) {
      try {
        await addToCart({
          product_id: productId,
          product_variant_id: variantId,
          branch_id: branchId,
          qty: item.qty,
          voucher_id: voucherId,
        });
        // Refresh cart count after successful add
        await refreshCartCount();
      } catch (error) {
        console.error("Failed to add item to cart via API:", error);
      }
    }

    // GA4 add_to_cart — fires after the item is in the cart (local state is
    // the source of truth for the UI; API failure is non-blocking by design).
    const unitPrice = item.discountedPrice ?? item.price;
    trackAddToCart({
      value: unitPrice * item.qty,
      items: [toGA4CartItem(item)],
    });
  }, [refreshCartCount]);

  const removeItem = useCallback(async (id: string) => {
    const token = getToken();
    const cartId = parseInt(id);
    
    // Optimistically update UI
    setDeletingIds((prev) => new Set(prev).add(id));
    const previousItems = items;
    const previousCartCount = cartCount;
    const removedItem = items.find((p) => p.id === id);
    const removedQty = removedItem?.qty ?? 0;
    setItems((prev) => prev.filter((p) => p.id !== id));
    setCartCount((prev) => Math.max(0, prev - removedQty));
    setSelectedIds((s) => { const n = new Set(s); n.delete(id); return n; });

    const trackRemoval = () => {
      if (!removedItem) return;
      trackRemoveFromCart({
        value: (removedItem.discountedPrice ?? removedItem.price) * removedItem.qty,
        items: [toGA4CartItem(removedItem)],
      });
    };

    // Call API if authenticated
    if (token && !isNaN(cartId)) {
      try {
        await deleteCartItem(cartId);
        trackRemoval();
        // Refresh cart count after successful delete
        await refreshCartCount();
      } catch (error) {
        console.error("Failed to delete cart item:", error);
        // Rollback on error
        setItems(previousItems);
        setCartCount(previousCartCount);
        setSelectedIds((s) => new Set(s).add(id));
        toast.error("Failed to remove item from cart. Please try again.");
      } finally {
        setDeletingIds((prev) => { const n = new Set(prev); n.delete(id); return n; });
      }
    } else {
      trackRemoval();
      setDeletingIds((prev) => { const n = new Set(prev); n.delete(id); return n; });
    }
  }, [items, cartCount, refreshCartCount]);

  const updateQty = useCallback(async (id: string, qty: number) => {
    // Prevent duplicate requests
    if (updatingIds.has(id)) return;
    
    const token = getToken();
    const cartId = parseInt(id);
    const newQty = Math.max(1, qty);
    
    // Optimistically update UI
    setUpdatingIds((prev) => new Set(prev).add(id));
    const previousItems = items;
    const previousCartCount = cartCount;
    const qtyDiff = newQty - (items.find((p) => p.id === id)?.qty ?? newQty);
    setItems((prev) => prev.map((p) => (p.id === id ? { ...p, qty: newQty } : p)));
    setCartCount((prev) => Math.max(0, prev + qtyDiff));

    // Call API if authenticated
    if (token && !isNaN(cartId)) {
      try {
        await updateCartQuantity(cartId, { qty: newQty });
        // Refresh cart count after successful update
        await refreshCartCount();
      } catch (error) {
        console.error("Failed to update cart quantity:", error);
        // Rollback on error
        setItems(previousItems);
        setCartCount(previousCartCount);
        toast.error("Failed to update cart quantity. Please try again.");
      } finally {
        setUpdatingIds((prev) => { const n = new Set(prev); n.delete(id); return n; });
      }
    } else {
      setUpdatingIds((prev) => { const n = new Set(prev); n.delete(id); return n; });
    }
  }, [items, updatingIds, cartCount, refreshCartCount]);

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }, []);

  const toggleSelectAll = useCallback((select: boolean) => {
    setSelectedIds(select ? new Set(items.map((i) => i.id)) : new Set());
  }, [items]);

  const toggleSelectGroup = useCallback((warehouse: string, select: boolean) => {
    setSelectedIds((s) => {
      const n = new Set(s);
      items.filter((i) => i.warehouse === warehouse).forEach((i) => {
        if (select) n.add(i.id);
        else n.delete(i.id);
      });
      return n;
    });
  }, [items]);

  const clearSelected = useCallback(async () => {
    const token = getToken();
    const selectedItems = items.filter((p) => selectedIds.has(p.id));
    const previousCartCount = cartCount;
    const removedQty = selectedItems.reduce((s, p) => s + p.qty, 0);

    // Optimistically update cart count
    setCartCount((prev) => Math.max(0, prev - removedQty));

    // Delete selected items via API if authenticated
    if (token && selectedItems.length > 0) {
      try {
        // Loop through each selected item and delete via API
        for (const item of selectedItems) {
          const cartId = parseInt(item.id);
          if (!isNaN(cartId)) {
            await deleteCartItem(cartId);
          }
        }
        // Refresh cart count after successful deletion
        await refreshCartCount();
      } catch (error) {
        console.error("Failed to delete selected items:", error);
        setCartCount(previousCartCount);
        toast.error("Gagal menghapus item. Silakan coba lagi.");
        return;
      }
    }

    // GA4 remove_from_cart — one event covering all removed lines
    if (selectedItems.length > 0) {
      trackRemoveFromCart({
        value: selectedItems.reduce((s, p) => s + (p.discountedPrice ?? p.price) * p.qty, 0),
        items: selectedItems.map(toGA4CartItem),
      });
    }

    // Update local state
    setItems((prev) => prev.filter((p) => !selectedIds.has(p.id)));
    setSelectedIds(new Set());
  }, [selectedIds, items, cartCount, refreshCartCount]);

  const clearSelections = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const refreshCart = useCallback(async () => {
    const token = getToken();
    if (!token) return;

    try {
      const response = await fetchCart({ page: 1, per_page: 100 });
      const cartItems = response.data.map(transformApiItemToCartProduct);
      setItems(cartItems);
      // Clear selections on refresh
      setSelectedIds(new Set());
      // Also refresh cart count
      await refreshCartCount();
    } catch (error) {
      console.error("Failed to refresh cart from API:", error);
    }
  }, [refreshCartCount]);

  const value = useMemo<CartContextValue>(() => {
    const byWarehouse = new Map<string, CartProduct[]>();
    items.forEach((it) => {
      const arr = byWarehouse.get(it.warehouse) ?? [];
      arr.push(it);
      byWarehouse.set(it.warehouse, arr);
    });
    const groups: CartWarehouseGroup[] = Array.from(byWarehouse.entries()).map(([warehouse, list]) => {
      const selected = list.filter((i) => selectedIds.has(i.id));
      // Use API-provided coordinates from cart items, fallback to first item's coordinates
      const firstItemWithCoords = selected.find(i => i.branch_latitude && i.branch_longitude) || list.find(i => i.branch_latitude && i.branch_longitude);
      return {
        warehouse,
        items: list,
        selectedItems: selected,
        subTotal: selected.reduce((s, i) => s + i.qty * i.price, 0), // Use original price
        tonase: selected.reduce((s, i) => s + (i.weightKg ?? 0) * i.qty, 0),
        allSelected: list.length > 0 && selected.length === list.length,
        anySelected: selected.length > 0,
        lat: firstItemWithCoords?.branch_latitude,
        long: firstItemWithCoords?.branch_longitude,
      };
    });
    const selectedGroups = groups.filter((g) => g.anySelected);
    const selectedItems = items.filter((i) => selectedIds.has(i.id));

    // Calculate subtotal (original prices) and total discount
    const subtotalOriginal = selectedItems.reduce((s, i) => s + i.qty * i.price, 0);
    const subtotalDiscounted = selectedItems.reduce((s, i) => s + i.qty * (i.discountedPrice ?? i.price), 0);
    const totalDiscount = subtotalOriginal - subtotalDiscounted;

    return {
      items,
      selectedIds,
      groups,
      selectedGroups,
      totalQty: items.reduce((s, i) => s + i.qty, 0),
      totalSelected: selectedItems.length,
      subTotal: subtotalOriginal, // Show original price subtotal
      totalDiscount, // Add total discount field
      totalTonase: selectedItems.reduce((s, i) => s + (i.weightKg ?? 0) * i.qty, 0),
      cartCount,
      addItem, removeItem, updateQty, refreshCart, toggleSelect, toggleSelectAll, toggleSelectGroup, clearSelected, clearSelections,
      updatingIds,
      deletingIds,
    };
  }, [items, selectedIds, addItem, removeItem, updateQty, toggleSelect, toggleSelectAll, toggleSelectGroup, clearSelected, clearSelections]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
