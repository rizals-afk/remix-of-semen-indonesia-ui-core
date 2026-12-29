import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, MapPin, Ticket, Truck, Store, Check, Loader2, Info, Package, ShieldCheck, ChevronRight, Lock } from "lucide-react";
import { Breadcrumbs } from "@/components/common/Breadcrumbs";
import { MainLayout } from "@/components/layout/MainLayout";
import { OrderProductGroup } from "@/components/checkout/OrderProductGroup";
import { Switch } from "@/components/ui/switch";
import { useCart } from "@/store/cart";
import { useCheckout, type FulfillmentMode, type BuyNowItem } from "@/store/checkout";
import { useCustomerLocation } from "@/store/customer-location";
import { useUser } from "@/store/user";
import { formatRupiah } from "@/lib/format";
import { ESTIMATED_GROUP_SHIPPING_FEE } from "@/data/shopping";
import type { CartWarehouseGroup } from "@/store/cart";
import { createBulkTrx, type BulkTrxRequest, calculateTrx, type CalculateRequest, validateVouchers } from "@/lib/api/trx";
import { checkDelivery, type CheckDeliveryRequest } from "@/lib/api/delivery";
import { deleteCartItem } from "@/lib/api/cart";
import { fetchBranchById } from "@/lib/api/warehouse";
import { toast } from "sonner";
import { useState, useEffect, useMemo, useRef } from "react";
import { getCurrentUser } from "@/lib/auth";
import { trackAddPaymentInfo, trackAddShippingInfo, toGA4CartItem, wasSessionEventTracked, markSessionEventTracked } from "@/lib/gtm";

export const Route = createFileRoute("/checkout/")({
  head: () => ({ meta: [{ title: "Checkout — BahanMaterial.com" }] }),
  component: CheckoutPage,
});

const MAX_VOUCHERS = 3;

// Helper to convert BuyNowItem to CartWarehouseGroup format
function createGroupFromBuyNowItem(item: BuyNowItem): CartWarehouseGroup {
  const cartItem = {
    id: item.productId,
    product_id: parseInt(item.productId),  // Add product_id for discount matching
    name: item.name,
    price: item.price, // Original price
    discountedPrice: item.discountedPrice ?? item.price, // Use discounted price if available
    qty: item.qty,
    warehouse: item.warehouse,
    image: item.image,
    weightKg: item.weightKg,
    unit: "Sak",
    variant: item.variantName,
    variant_id: parseInt(item.variantId),
    branch_id: parseInt(item.branchId),
    voucher_id: item.voucherId,
    stock: item.stock,
  };

  return {
    warehouse: item.warehouse,
    items: [cartItem],
    selectedItems: [cartItem],
    subTotal: item.price * item.qty,
    tonase: (item.weightKg * item.qty),
    allSelected: true,
    anySelected: true,
    lat: item.branch_latitude,
    long: item.branch_longitude,
  };
}

function CheckoutPage() {
  const { user, setUser } = useUser();
  const cart = useCart();
  const checkout = useCheckout();
  const {
    calculatedShippingFees,
    deliveryRuleIds,
    clearCalculatedShippingFee,
    clearDeliveryRuleId,
  } = checkout;
  const customerLocation = useCustomerLocation();
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [shippingStates, setShippingStates] = useState<Record<string, 'initial' | 'loading' | 'calculated'>>({});
  const [shippingDistances, setShippingDistances] = useState<Record<string, number>>({});
  const [shippingErrors, setShippingErrors] = useState<Record<string, string>>({});
  const [isCalculatingDiscount, setIsCalculatingDiscount] = useState(false);
  const isProcessingRef = useRef(false);
  const checkoutRef = useRef(checkout);
  const hasAutoAppliedVouchersRef = useRef(false);
  checkoutRef.current = checkout;

  // Fetch fresh user data from server on mount
  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const freshUserData = await getCurrentUser();
        if (freshUserData) {
          setUser(freshUserData as Parameters<typeof setUser>[0]);
        }
      } catch (error) {
        console.error("Failed to fetch fresh user data:", error);
        // Don't show error to user, continue with localStorage data
      }
    };

    if (user?.isAuthenticated) {
      fetchUserData();
    }
  }, [user?.isAuthenticated, setUser]);

  // Use buyNowItem if set, otherwise use cart groups
  // Memoized so `groups` keeps a stable reference across renders —
  // the effects below depend on it and would loop forever otherwise.
  const groups = useMemo(
    () => (checkout.buyNowItem ? [createGroupFromBuyNowItem(checkout.buyNowItem)] : cart.selectedGroups),
    [checkout.buyNowItem, cart.selectedGroups],
  );

  // Auto-apply vouchers from cart items or buyNowItem (run once when groups are available)
  useEffect(() => {
    // Only auto-apply if not already done and groups are available
    if (hasAutoAppliedVouchersRef.current || groups.length === 0) {
      return;
    }

    const autoApplyVouchers = async () => {
      // Collect all unique voucher_ids from cart items or buyNowItem
      const voucherIds = new Set<number>();

      if (checkout.buyNowItem?.voucherId) {
        voucherIds.add(checkout.buyNowItem.voucherId);
      } else {
        // Collect from cart items
        groups.forEach((group) => {
          group.selectedItems.forEach((item) => {
            if (item.voucher_id) {
              voucherIds.add(item.voucher_id);
            }
          });
        });
      }

      // If there are voucher_ids, fetch voucher details and auto-apply
      if (voucherIds.size > 0) {
        try {
          const { fetchVouchers } = await import("@/lib/api/voucher");
          const response = await fetchVouchers({
            per_page: 100,
            page: 1,
            type: "flashsale",
          });

          // Find vouchers that match the IDs (max 3 combined with voucher/promo)
          const matchedVouchers = response.data
            .filter((v) => voucherIds.has(v.id))
            .slice(0, MAX_VOUCHERS);

          if (voucherIds.size > MAX_VOUCHERS) {
            toast.info(`Maksimal kombinasi ${MAX_VOUCHERS} voucher, promo, atau flash sale per transaksi. Beberapa flash sale tidak diterapkan.`);
          }

          if (matchedVouchers.length > 0) {
            // Convert to Voucher format expected by checkout store
            const checkoutVouchers = matchedVouchers.map((v) => ({
              id: String(v.id),
              code: v.code || "",
              title: v.name,
              description: v.description || "",
              discount: parseFloat(v.discount_percentage || "0"),
              minSpend: parseFloat(v.min_purchase || "0"),
              expiresAt: v.valid_end || "",
              type: "discount" as const,
              backendType: v.type as "voucher" | "promo" | "flashsale",
              isClaimed: v.is_claim,
              isClaimable: !v.is_claim,
              validEnd: v.valid_end,
              apiVoucher: v,
            }));

            // Merge auto-applied flash sale vouchers with the latest selections so
            // returning from the voucher picker does not drop voucher/promo choices.
            checkout.setVouchers((prev) => {
              const merged = [...prev];
              checkoutVouchers.forEach((v) => {
                if (!merged.some((existing) => existing.id === v.id)) {
                  merged.push(v);
                }
              });
              return merged.slice(0, MAX_VOUCHERS);
            });
            hasAutoAppliedVouchersRef.current = true;
            console.log("[Checkout] Auto-applied vouchers:", checkoutVouchers);
          }
        } catch (error) {
          console.error("[Checkout] Failed to auto-apply vouchers:", error);
        }
      }
    };

    autoApplyVouchers();
    // Run only when groups become available
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups.length]);

  // Restore shipping states from delivery rule IDs on mount
  useEffect(() => {
    const restoredStates: Record<string, 'initial' | 'loading' | 'calculated'> = {};
    groups.forEach((group) => {
      // A delivery rule ID means shipping was calculated — the fee itself
      // can legitimately be 0 (free delivery), so don't require > 0.
      if (checkout.deliveryRuleIds[group.warehouse]) {
        restoredStates[group.warehouse] = 'calculated';
      }
    });
    // Only update state when the result actually differs, otherwise this
    // effect would re-render and re-run itself forever.
    setShippingStates((prev) => {
      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(restoredStates);
      const unchanged =
        prevKeys.length === nextKeys.length &&
        nextKeys.every((key) => prev[key] === restoredStates[key]);
      return unchanged ? prev : restoredStates;
    });
  }, [groups, checkout.deliveryRuleIds, checkout.calculatedShippingFees]);

  useEffect(() => {
    if (groups.length === 0) return;
    const validWarehouses = new Set(groups.map((g) => g.warehouse));
    Object.keys(calculatedShippingFees).forEach((warehouse) => {
      if (!validWarehouses.has(warehouse)) clearCalculatedShippingFee(warehouse);
    });
    Object.keys(deliveryRuleIds).forEach((warehouse) => {
      if (!validWarehouses.has(warehouse)) clearDeliveryRuleId(warehouse);
    });
  }, [groups, calculatedShippingFees, deliveryRuleIds, clearCalculatedShippingFee, clearDeliveryRuleId]);

  // Trigger shipping recalculation when address changes
  useEffect(() => {
    const currentAddress = customerLocation.selectedLocation?.address;

    // Only reset if address actually changed (compared to stored previous address)
    if (currentAddress && currentAddress !== checkoutRef.current.previousAddress) {
      console.log("[Checkout] Address changed, resetting shipping fees");
      // Reset states to 'initial' to indicate recalculation is needed
      setShippingStates({});
      // Clear calculated shipping fees when address changes
      checkoutRef.current.clearCalculatedShippingFees();
      // Clear delivery rule IDs when address changes
      Object.keys(checkoutRef.current.deliveryRuleIds).forEach(warehouse => {
        checkoutRef.current.setDeliveryRuleId(warehouse, 0);
      });
      // Update previous address in store
      checkoutRef.current.setPreviousAddress(currentAddress);
    }
  }, [customerLocation.selectedLocation?.address]);

  // Calculate discounts for each warehouse when voucher, shipping method, or address changes
  useEffect(() => {
    const calculateDiscounts = async () => {
      // Prevent concurrent calculations
      if (isProcessingRef.current) {
        console.log("[Checkout] Already processing discount calculation, skipping");
        return;
      }

      if (checkout.vouchers.length === 0 || !customerLocation.selectedLocation) {
        checkout.clearCalculatedDiscounts();
        return;
      }

      const selectedLocation = customerLocation.selectedLocation;
      const userId = user?.id as number | undefined;
      // Combine all selected voucher and promo IDs
      const voucherIds = checkout.vouchers.map((v) => parseInt(v.id));

      console.log("[Checkout] Calculating discount with voucher IDs:", voucherIds);
      console.log("[Checkout] Full vouchers object:", checkout.vouchers);

      isProcessingRef.current = true;
      setIsCalculatingDiscount(true);

      try {
        // Validate vouchers per warehouse branch so each calculate call only
        // sends the vouchers applicable to that branch — a voucher invalid
        // for one branch must not fail or skew another branch's discount.
        const validIdsByWarehouse = new Map<string, number[]>();
        await Promise.all(
          groups.map(async (group) => {
            const firstItemBranchId = group.selectedItems[0]?.branch_id;
            const branchId = checkout.buyNowItem
              ? parseInt(checkout.buyNowItem.branchId)
              : (typeof firstItemBranchId === 'number' ? firstItemBranchId : 0);

            if (!branchId) {
              validIdsByWarehouse.set(group.warehouse, voucherIds);
              return;
            }

            try {
              const validation = await validateVouchers({
                voucher_ids: voucherIds,
                branch_id: branchId,
                customer_id: userId,
                shipping_cost: checkout.mode === "dikirim"
                  ? (checkout.calculatedShippingFees[group.warehouse] || 0)
                  : 0,
                lines: group.selectedItems.map((item) => ({
                  product_id: checkout.buyNowItem
                    ? parseInt(checkout.buyNowItem.productId)
                    : (item.product_id || 0),
                  product_variant_id: checkout.buyNowItem
                    ? parseInt(checkout.buyNowItem.variantId)
                    : (item.variant_id || 0),
                  price: item.price,
                  qty: item.qty,
                  branch_id: checkout.buyNowItem
                    ? parseInt(checkout.buyNowItem.branchId)
                    : (item.branch_id || undefined),
                })),
              });
              validIdsByWarehouse.set(group.warehouse, validation.valid_voucher_ids);
            } catch (validationError) {
              // Fail open — send all vouchers and let calculate enforce rules.
              console.error(`[Checkout] Voucher validation failed for ${group.warehouse}:`, validationError);
              validIdsByWarehouse.set(group.warehouse, voucherIds);
            }
          })
        );

        // Calculate for each warehouse group
        const calculations = await Promise.all(
          groups.map(async (group) => {
            const firstItemBranchId = group.selectedItems[0]?.branch_id;
            const branchId = checkout.buyNowItem
              ? parseInt(checkout.buyNowItem.branchId)
              : (typeof firstItemBranchId === 'number' ? firstItemBranchId : 0);

            if (!branchId) {
              console.warn(`No branch_id for warehouse ${group.warehouse}`);
              return null;
            }

            const request: CalculateRequest = {
              customer_id: userId,
              customer_location_address: selectedLocation.address,
              customer_location_phone: selectedLocation.phone,
              customer_location_name: checkout.mode === "diambil" ? (user?.name ?? selectedLocation.name) : selectedLocation.name,
              customer_location_city: selectedLocation.city || "",
              customer_location_postal_code: selectedLocation.postal_code || "",
              customer_location_lat: selectedLocation.lat || 0,
              customer_location_long: selectedLocation.long || 0,
              doc_type: "ZEO1",
              trx_type: "order",
              subtotal: group.selectedItems.reduce((sum, item) => sum + (item.price * item.qty), 0),
              shipping_cost: checkout.mode === "dikirim" ? (checkout.calculatedShippingFees[group.warehouse] || 0) : 0,
              total: group.selectedItems.reduce((sum, item) => sum + (item.price * item.qty), 0) + (checkout.mode === "dikirim" ? (checkout.calculatedShippingFees[group.warehouse] || 0) : 0),
              branch_id: branchId,
              shipping_address: selectedLocation.address,
              shipping_phone: selectedLocation.phone,
              shipping_method: checkout.mode === "dikirim" ? "FRC" : "LOC",
              notes: checkout.notes[group.warehouse] || "",
              voucher_ids: (() => {
                const ids = validIdsByWarehouse.get(group.warehouse) ?? voucherIds;
                return ids.length > 0 ? ids : undefined;
              })(),
              lines: group.selectedItems.map((item) => ({
                product_id: checkout.buyNowItem
                  ? parseInt(checkout.buyNowItem.productId)
                  : (item.product_id || 0),
                product_variant_id: checkout.buyNowItem
                  ? parseInt(checkout.buyNowItem.variantId)
                  : (item.variant_id || 0),
                price: item.price,
                qty: item.qty,
                subtotal: item.price * item.qty,
                tonase: (item.weightKg || 0) * item.qty,
              })),
            };

            try {
              const response = await calculateTrx(request);

              // Map line discounts to key format: "productId_variantId"
              const lineDiscountsMap: Record<string, number> = {};
              const appliedVoucherIds: number[] = [];
              const voucherDetails: Array<{ voucher_id: number; voucher_code: string; discount: number }> = [];
              response.voucher_details.forEach((voucherDetail) => {
                // Only include vouchers that actually have a discount applied
                if (voucherDetail.discount > 0 || voucherDetail.line_discounts.length > 0) {
                  appliedVoucherIds.push(voucherDetail.voucher_id);
                  voucherDetails.push({
                    voucher_id: voucherDetail.voucher_id,
                    voucher_code: voucherDetail.voucher_code,
                    discount: voucherDetail.discount,
                  });
                  voucherDetail.line_discounts.forEach((lineDiscount) => {
                    const key = `${lineDiscount.product_id}_${lineDiscount.product_variant_id}`;
                    lineDiscountsMap[key] = (lineDiscountsMap[key] ?? 0) + lineDiscount.discount;
                  });
                }
              });

              return {
                warehouse: group.warehouse,
                totalDiscount: response.total_discount,
                lineDiscounts: lineDiscountsMap,
                appliedVoucherIds: appliedVoucherIds,
                voucherDetails: voucherDetails,
              };
            } catch (calcError) {
              // A voucher invalid for this branch can fail the whole calculate
              // call — skip this warehouse's discount instead of rejecting
              // Promise.all and wiping the voucher list.
              console.error(`[Checkout] Discount calculation failed for ${group.warehouse}:`, calcError);
              return null;
            }
          })
        );

        // Store calculated discounts
        calculations.forEach((calc) => {
          if (calc) {
            checkout.setCalculatedDiscount(calc.warehouse, {
              totalDiscount: calc.totalDiscount,
              lineDiscounts: calc.lineDiscounts,
              voucherDetails: calc.voucherDetails,
            });
          }
        });

        // Collect all applied voucher IDs from all warehouses
        const allAppliedVoucherIds = new Set<number>();
        calculations.forEach((calc) => {
          if (calc && calc.appliedVoucherIds) {
            calc.appliedVoucherIds.forEach(id => allAppliedVoucherIds.add(id));
          }
        });

        console.log("[Checkout] Applied voucher IDs from backend:", Array.from(allAppliedVoucherIds));

        // Filter vouchers to keep only those that were actually applied.
        // Skip filtering entirely if every warehouse calculation failed —
        // an empty appliedVoucherIds would wrongly wipe all vouchers.
        const hasSuccessfulCalculation = calculations.some((calc) => calc !== null);
        const originalVoucherCount = checkout.vouchers.length;
        const appliedVouchers = hasSuccessfulCalculation
          ? checkout.vouchers.filter((v) => allAppliedVoucherIds.has(parseInt(v.id)))
          : checkout.vouchers;

        // Check if this is a user-initiated voucher change
        const isUserVoucherChange = typeof window !== 'undefined' && window.sessionStorage.getItem('userVoucherChange') === 'true';

        // If some vouchers were not applied, update the voucher list
        if (appliedVouchers.length !== originalVoucherCount) {
          console.log("[Checkout] Some vouchers were not applied, updating voucher list");
          console.log("[Checkout] Original count:", originalVoucherCount, "Applied count:", appliedVouchers.length);
          checkout.setVouchers(appliedVouchers);

          if (appliedVouchers.length > 0) {
            toast.info(`${originalVoucherCount - appliedVouchers.length} voucher/promo tidak dapat diterapkan dan telah dihapus.`);
          } else if (isUserVoucherChange) {
            // All vouchers were rejected and this was a user-initiated change
            toast.error("Voucher atau promo tidak dapat diterapkan. Silakan pilih yang lain.");
          }
        }

        // Clear the user voucher change flag
        if (typeof window !== 'undefined') {
          window.sessionStorage.removeItem('userVoucherChange');
        }

        // Check if any warehouse has a valid discount
        const hasValidDiscount = calculations.some(calc => calc && calc.totalDiscount > 0);

        // If no valid discounts were calculated but we have vouchers selected, this might be a temporary state
        // (e.g., shipping fee not yet calculated). Don't clear vouchers, just log it.
        if (!hasValidDiscount && checkout.vouchers.length > 0) {
          console.log("[Checkout] No valid discounts calculated but vouchers are selected. This might be temporary (e.g., shipping fee not calculated).");
          // Don't clear vouchers - they might become valid once shipping is calculated
        }
      } catch (error: any) {
        console.error("Failed to calculate discounts:", error);

        // Extract error message from API response
        const errorMessage = error?.response?.data?.message || error?.message || error?.toString() || "";

        // If there's an error message, show it to the user
        if (errorMessage) {
          // Check if error is related to voucher validation
          if (errorMessage.toLowerCase().includes("voucher") || errorMessage.toLowerCase().includes("not valid") || errorMessage.toLowerCase().includes("tidak valid")) {
            // Keep the vouchers — per-branch validity is enforced at submit;
            // clearing them here would drop vouchers valid on other branches.
            checkout.clearCalculatedDiscounts();
            toast.error(errorMessage);
          } else {
            // For other errors, just clear discounts and show the message
            checkout.clearCalculatedDiscounts();
            toast.error(errorMessage);
          }
        } else {
          // Fallback to clearing discounts and vouchers
          checkout.setVouchers([]);
          checkout.clearCalculatedDiscounts();
          toast.error("Gagal menerapkan voucher atau promo. Silakan coba lagi.");
        }
      } finally {
        setIsCalculatingDiscount(false);
        isProcessingRef.current = false;
      }
    };

    calculateDiscounts();
  }, [checkout.vouchers.map((v) => v.id).join(","), checkout.mode, customerLocation.selectedLocation?.address, groups.length, user?.id, JSON.stringify(checkout.calculatedShippingFees)]);

  const subtotalPesanan = groups.reduce((s, g) => s + g.subTotal, 0);
  const originalSubtotal = groups.reduce((sum, group) => sum + group.selectedItems.reduce((s, item) => s + (item.price * item.qty), 0), 0);
  const totalTonase = groups.reduce((s, g) => s + g.tonase, 0);
  // Pre-verification shipping estimate: per-group fee, only when "dikirim" and not COD.
  const showShipping = checkout.mode === "dikirim";
  const subtotalShipping = showShipping ? groups.reduce((sum, group) => sum + (checkout.calculatedShippingFees[group.warehouse] || 0), 0) : 0;

  // Calculate total discount from calculated discounts only (not from voucher discount values)
  const totalCalculatedDiscount = Object.values(checkout.calculatedDiscounts).reduce(
    (sum, d) => sum + d.totalDiscount,
    0
  );
  const discount = totalCalculatedDiscount;
  const total = originalSubtotal + subtotalShipping - discount;

  // GA4 add_shipping_info — fires once per checkout session (sessionStorage
  // dedup, cleared when leaving /checkout/*) at the first shipping
  // confirmation: fulfillment-mode selection, address confirmation, or order
  // submission as fallback. No address/PII fields are sent.
  const fireAddShippingInfo = (tier: string) => {
    if (wasSessionEventTracked("add_shipping_info")) return;
    markSessionEventTracked("add_shipping_info");
    trackAddShippingInfo({
      value: total,
      shipping_tier: tier,
      items: groups.flatMap((g) => g.selectedItems).map(toGA4CartItem),
    });
  };

  const submit = async () => {
    const selectedLocation = customerLocation.selectedLocation;
    if (!selectedLocation) {
      toast.error("Silakan pilih alamat pengiriman terlebih dahulu.");
      return;
    }

    // Validate delivery method selection for shipping mode
    if (checkout.mode === "dikirim") {
      const warehousesWithoutDeliveryRule = groups.filter(
        (group) => !checkout.deliveryRuleIds[group.warehouse]
      );
      
      if (warehousesWithoutDeliveryRule.length > 0) {
        const warehouseNames = warehousesWithoutDeliveryRule
          .map((g) => g.warehouse)
          .join(", ");
        toast.error(`Silakan pilih metode pengiriman untuk gudang: ${warehouseNames}`);
        return;
      }
    }

    // Block checkout when requested quantity exceeds available stock
    const outOfStockNames = groups.flatMap((group) =>
      group.selectedItems
        .filter((item) => item.stock !== undefined && item.qty > item.stock)
        .map((item) => item.name)
    );
    if (outOfStockNames.length > 0) {
      toast.error(`Stok tidak mencukupi untuk: ${[...new Set(outOfStockNames)].join(", ")}. Silakan kurangi jumlah atau kembali ke keranjang.`);
      return;
    }

    // Validate user identity documents
    const isNik = user?.is_nik === true;
    const nik = user?.nik_ktp as string | undefined;
    const npwp1 = user?.npwp_1 as string | undefined;
    const npwp2 = user?.npwp_2 as string | undefined;

    if (isNik) {
      if (!nik || nik.trim() === "") {
        toast.error("Silakan lengkapi NIK KTP pada profil Anda sebelum melakukan checkout.");
        return;
      }
    } else {
      if (!npwp1 || npwp1.trim() === "" || !npwp2 || npwp2.trim() === "") {
        toast.error("Silakan lengkapi NPWP pada profil Anda sebelum melakukan checkout.");
        return;
      }
    }

    setIsSubmitting(true);

    try {
      // Group items by warehouse + division — each group becomes its own
      // transaction, so voucher validation runs once per group.
      const warehouseDivisionGroups = new Map<string, typeof groups[0]['selectedItems']>();

      groups.forEach((group) => {
        group.selectedItems.forEach((item) => {
          const division = checkout.buyNowItem?.division || item.division || "UNKNOWN";
          const key = `${group.warehouse}|${division}`;

          if (!warehouseDivisionGroups.has(key)) {
            warehouseDivisionGroups.set(key, []);
          }
          warehouseDivisionGroups.get(key)!.push(item);
        });
      });

      // Pre-flight voucher validation per transaction group: drop vouchers the
      // backend considers invalid (expired, no quota, unclaimed, wrong branch,
      // not applicable) before creating transactions, since the backend rejects them.
      const voucherIds = checkout.vouchers.map((v) => parseInt(v.id));
      // Per-group valid voucher IDs — each trx only receives the vouchers
      // the backend marked valid for its own branch/lines.
      const validIdsByGroup = new Map<string, Set<number>>();
      if (voucherIds.length > 0) {
        const invalidIds = new Set<number>();
        const invalidReasons = new Map<number, string>();
        const validIdsUnion = new Set<number>();
        const isShipping = checkout.mode === "dikirim";

        for (const [key, items] of warehouseDivisionGroups) {
          const [warehouse] = key.split('|');

          const branchId = checkout.buyNowItem
            ? parseInt(checkout.buyNowItem.branchId)
            : (items[0].branch_id || undefined);

          // Shipping is allocated to the first division group per warehouse,
          // mirroring the bulkItems logic below.
          const warehouseKeys = Array.from(warehouseDivisionGroups.keys()).filter((k) => k.startsWith(`${warehouse}|`));
          const isFirstDivision = warehouseKeys.indexOf(key) === 0;
          const shippingCost = isShipping && isFirstDivision
            ? (checkout.calculatedShippingFees[warehouse] || 0)
            : 0;

          const validationLines = items.map((item) => ({
            product_id: checkout.buyNowItem
              ? parseInt(checkout.buyNowItem.productId)
              : (item.product_id || 0),
            product_variant_id: checkout.buyNowItem
              ? parseInt(checkout.buyNowItem.variantId)
              : (item.variant_id || 0),
            price: item.price,
            qty: item.qty,
            branch_id: checkout.buyNowItem
              ? parseInt(checkout.buyNowItem.branchId)
              : (item.branch_id || undefined),
          }));

          try {
            const validation = await validateVouchers({
              voucher_ids: voucherIds,
              branch_id: branchId,
              customer_id: user?.id as number | undefined,
              shipping_cost: shippingCost,
              lines: validationLines,
            });

            validation.valid_voucher_ids.forEach((id) => validIdsUnion.add(id));
            validIdsByGroup.set(key, new Set(validation.valid_voucher_ids));
            validation.invalid_voucher_ids.forEach((id) => invalidIds.add(id));
            validation.invalid_vouchers.forEach((iv) => {
              if (!invalidReasons.has(iv.voucher_id)) {
                invalidReasons.set(iv.voucher_id, iv.voucher_code ? `${iv.voucher_code}: ${iv.reason}` : iv.reason);
              }
            });
          } catch (validationError) {
            // If validation itself fails for one group, fail open — send all
            // selected vouchers for that trx and let the backend enforce rules.
            console.error(`[Checkout] Voucher validation failed for ${key}:`, validationError);
            voucherIds.forEach((id) => validIdsUnion.add(id));
            validIdsByGroup.set(key, new Set(voucherIds));
          }
        }

        // A voucher stays applied as long as it's valid for at least one trx;
        // it's only removed when invalid for every group.
        const stillValid = checkout.vouchers.filter((v) => validIdsUnion.has(parseInt(v.id)));

        if (stillValid.length !== checkout.vouchers.length) {
          checkout.setVouchers(stillValid);
          checkout.clearCalculatedDiscounts();

          invalidReasons.forEach((reason) => {
            toast.error(reason);
          });
          toast.info("Beberapa voucher tidak valid dan telah dihapus. Pesanan tetap dilanjutkan dengan voucher yang valid.");
        } else if (invalidIds.size > 0) {
          // Vouchers remain applied but are skipped on trx groups where invalid.
          invalidReasons.forEach((reason) => {
            toast.info(reason);
          });
          toast.info("Beberapa voucher tidak berlaku untuk semua cabang dan hanya diterapkan pada pesanan yang memenuhi syarat.");
        }
      }

      // Calculate original totals for validation (pre-discount for comparison with backend request)
      const originalSubtotal = groups.reduce((sum, group) => sum + group.selectedItems.reduce((s, item) => s + (item.price * item.qty), 0), 0);
      const originalShipping = subtotalShipping;
      const originalTotal = originalSubtotal + originalShipping; // Compare pre-discount totals

      // Build bulk transaction items
      const bulkItems = Array.from(warehouseDivisionGroups.entries()).map(([key, items]) => {
        const [warehouse, division] = key.split('|');
        
        // Get branch_id from first item or buyNowItem
        const branchId = checkout.buyNowItem
          ? parseInt(checkout.buyNowItem.branchId)
          : (items[0].branch_id || 0);

        // Shipping only applies to "dikirim"; ignore stale calculated fees
        // left over from a previous "dikirim" calculation when mode is "diambil".
        const isShipping = checkout.mode === "dikirim";
        const warehouseShippingCost = isShipping ? (checkout.calculatedShippingFees[warehouse] || 0) : 0;

        // Check if this is the first division in this warehouse (gets shipping cost)
        const warehouseKeys = Array.from(warehouseDivisionGroups.keys()).filter(k => k.startsWith(`${warehouse}|`));
        const isFirstDivision = warehouseKeys.indexOf(key) === 0;

        // Allocate shipping cost to first division only
        const allocatedShippingCost = isFirstDivision ? warehouseShippingCost : 0;

        // Map shipping method: "dikirim" → "FRC", "diambil" → "LOC"
        const shippingMethod = checkout.mode === "dikirim" ? "FRC" : "LOC";

        // Map COD: checkout.cod → is_pay_store
        const isPayStore = checkout.cod;

        // Get warehouse note and delivery rule ID
        const warehouseNote = checkout.notes[warehouse] || "";
        const deliveryRuleId = isShipping ? (checkout.deliveryRuleIds[warehouse] || undefined) : undefined;

        // Build lines for this group
        const lines = items.map((item) => ({
          product_variant_id: checkout.buyNowItem
            ? parseInt(checkout.buyNowItem.variantId)
            : (item.variant_id || 0),
          product_id: checkout.buyNowItem
            ? parseInt(checkout.buyNowItem.productId)
            : (item.product_id || 0),
          price: item.price,
          qty: item.qty,
          subtotal: item.price * item.qty,
          tonase: (item.weightKg || 0) * item.qty,
          division: checkout.buyNowItem?.division || item.division,
          voucher_id: checkout.buyNowItem?.voucherId || item.voucher_id,
        }));

        // Recalculate financial totals for this order
        const orderSubtotal = lines.reduce((sum, line) => sum + line.subtotal, 0);
        const orderShippingCost = allocatedShippingCost;
        const orderTotal = orderSubtotal + orderShippingCost;

        return {
          doc_type: "ZEO1",
          trx_type: "order" as const,
          subtotal: orderSubtotal,
          shipping_cost: orderShippingCost,
          total: orderTotal,
          branch_id: branchId,
          division: division === "UNKNOWN" ? undefined : division,
          delivery_rule_id: deliveryRuleId,
          notes: warehouseNote,
          shipping_method: shippingMethod,
          is_pay_store: isPayStore,
          shipping_address: selectedLocation.address,
          shipping_phone: selectedLocation.phone,
          customer_location_name: checkout.mode === "diambil" ? user?.name : selectedLocation.name,
          customer_location_address: selectedLocation.address,
          customer_location_phone: selectedLocation.phone,
          customer_location_city: selectedLocation.city || "",
          customer_location_postal_code: selectedLocation.postal_code || "",
          customer_location_lat: selectedLocation.lat || 0,
          customer_location_long: selectedLocation.long || 0,
          // Only send vouchers the backend validated as applicable for this trx
          voucher_ids: (() => {
            const groupValidIds = validIdsByGroup.get(key);
            if (!groupValidIds) return undefined;
            const ids = Array.from(groupValidIds);
            return ids.length > 0 ? ids : undefined;
          })(),
          lines: lines,
        };
      });

      // Validate financial totals
      const calculatedSubtotal = bulkItems.reduce((sum, item) => sum + (item.subtotal || 0), 0);
      const calculatedShipping = bulkItems.reduce((sum, item) => sum + (item.shipping_cost || 0), 0);
      const calculatedTotal = bulkItems.reduce((sum, item) => sum + (item.total || 0), 0);

      // Allow small floating point differences
      const epsilon = 0.01;
      if (Math.abs(calculatedSubtotal - originalSubtotal) > epsilon) {
        console.error(`Subtotal mismatch: calculated=${calculatedSubtotal}, original=${originalSubtotal}`);
        toast.error("Terjadi kesalahan perhitungan subtotal. Silakan coba lagi.");
        return;
      }
      if (Math.abs(calculatedShipping - originalShipping) > epsilon) {
        console.error(`Shipping mismatch: calculated=${calculatedShipping}, original=${originalShipping}`);
        toast.error("Terjadi kesalahan perhitungan ongkir. Silakan coba lagi.");
        return;
      }
      if (Math.abs(calculatedTotal - originalTotal) > epsilon) {
        console.error(`Total mismatch: calculated=${calculatedTotal}, original=${originalTotal}`);
        toast.error("Terjadi kesalahan perhitungan total. Silakan coba lagi.");
        return;
      }

      const payload: BulkTrxRequest = {
        items: bulkItems,
      };

      const response = await createBulkTrx(payload);

      // Extract transaction codes from bulk response
      const codes = response.data.map((trx) => trx.code);
      checkout.setTransactionCodes(codes);

      // Save order totals for verifikasi page (with discount for display)
      checkout.setOrderTotals({
        subtotal: originalSubtotal,
        shipping: originalShipping,
        discount: discount,
        total: originalSubtotal + originalShipping - discount, // Final total with discount
      });

      // GA4 add_shipping_info fallback — covers users who never explicitly
      // re-confirmed shipping (default address + auto-calculated ongkir).
      // Skipped when an earlier shipping confirmation already fired.
      fireAddShippingInfo(checkout.mode === "dikirim" ? "Dikirim" : "Diambil di Toko");

      console.log("[Checkout] Order created successfully");

      // Clear buyNowItem after successful order
      if (checkout.buyNowItem) {
        checkout.clearBuyNowItem();
        console.log("[Checkout] Origin: buyNow - no cart cleanup needed");
      } else {
        // Cart checkout: delete selected cart items after successful order
        console.log("[Checkout] Origin: cart");
        console.log("[Checkout] Selected cart IDs:", checkout.selectedCartIds);

        if (checkout.selectedCartIds.length > 0) {
          try {
            // Delete all selected cart items
            const deletePromises = checkout.selectedCartIds.map(async (cartIdStr) => {
              const cartId = parseInt(cartIdStr, 10);
              console.log(`[Checkout] Deleting cart item: ${cartId}`);
              try {
                await deleteCartItem(cartId);
                console.log(`[Checkout] Cart item deleted successfully: ${cartId}`);
              } catch (deleteError) {
                console.error(`[Checkout] Failed to delete cart item ${cartId}:`, deleteError);
                throw deleteError;
              }
            });

            await Promise.all(deletePromises);
            console.log("[Checkout] Cart cleanup completed");

            // Refresh cart to update state
            await cart.refreshCart();
            console.log("[Checkout] Cart refreshed after cleanup");
          } catch (cartDeleteError) {
            console.error("[Checkout] Cart deletion failed:", cartDeleteError);
            // Order was already created successfully, so don't show error to user
            // Just refresh cart to reflect actual server state
            try {
              await cart.refreshCart();
            } catch (refreshError) {
              console.error("[Checkout] Failed to refresh cart after deletion error:", refreshError);
            }
          }
        }

        // Clear selected cart IDs after cleanup
        checkout.clearSelectedCartIds();
      }

      toast.success("Pesanan berhasil dibuat!");

      // Navigate to verification or success page
      const warehouses = groups.map((g) => g.warehouse);
      checkout.submitOrder(warehouses);
      navigate({ to: "/checkout/verifikasi" });
    } catch (error) {
      console.error("Failed to create order:", error);
      toast.error("Gagal membuat pesanan. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCalculateShipping = async (group: CartWarehouseGroup) => {
    checkout.clearCalculatedShippingFee(group.warehouse);
    checkout.clearDeliveryRuleId(group.warehouse);
    setShippingStates((prev) => ({ ...prev, [group.warehouse]: 'initial' }));

    const setShippingError = (message?: string) => {
      setShippingErrors((prev) => {
        if (!message) {
          if (!(group.warehouse in prev)) return prev;
          const next = { ...prev };
          delete next[group.warehouse];
          return next;
        }
        return prev[group.warehouse] === message ? prev : { ...prev, [group.warehouse]: message };
      });
    };

    setShippingError(undefined);

    if (!customerLocation.selectedLocation) {
      setShippingError("Silakan pilih alamat pengiriman terlebih dahulu.");
      return;
    }

    if (!group.lat || !group.long) {
      setShippingError("Koordinat gudang tidak tersedia.");
      return;
    }

    setShippingStates(prev => ({ ...prev, [group.warehouse]: 'loading' }));

    try {
      // Get branch_id from the group (either from buyNowItem or from cart items)
      const branchId = checkout.buyNowItem
        ? parseInt(checkout.buyNowItem.branchId)
        : (group.selectedItems[0]?.branch_id || 0);

      if (!branchId) {
        setShippingError("ID gudang tidak ditemukan.");
        setShippingStates(prev => ({ ...prev, [group.warehouse]: 'initial' }));
        return;
      }

      // Fetch branch data to get tonase limits
      const branch = await fetchBranchById(branchId);

      // Validate tonase against branch limits
      const tonaseInTons = group.tonase / 1000;
      const minTonase = branch.min_tonase ? parseFloat(branch.min_tonase) : 0;
      const maxTonase = branch.max_tonase ? parseFloat(branch.max_tonase) : Infinity;

      if (tonaseInTons < minTonase || tonaseInTons > maxTonase) {
        const minDisplay = minTonase === 0 ? "0" : minTonase.toFixed(2);
        const maxDisplay = maxTonase === Infinity ? "∞" : maxTonase.toFixed(2);
        setShippingError(
          `Total tonase pesanan (${tonaseInTons.toFixed(2)} ton) di luar jangkauan pengiriman untuk gudang ini (${minDisplay}-${maxDisplay} ton). Silakan kurangi jumlah barang atau hubungi customer service.`
        );
        setShippingStates(prev => ({ ...prev, [group.warehouse]: 'initial' }));
        return;
      }

      // Proceed with delivery check if tonase is valid
      const request: CheckDeliveryRequest = {
        customer_lat: customerLocation.selectedLocation.lat || 0,
        customer_long: customerLocation.selectedLocation.long || 0,
        branch_lat: group.lat,
        branch_long: group.long,
        tonase: Math.round(group.tonase) / 1000,
      };

      const response = await checkDelivery(request);
      const deliveryPrice = parseFloat(response.delivery_rule.delivery_price);

      checkout.setCalculatedShippingFee(group.warehouse, deliveryPrice);
      setShippingDistances(prev => ({ ...prev, [group.warehouse]: response.distance * 2 }));
      checkout.setDeliveryRuleId(group.warehouse, response.delivery_rule.id);
      setShippingStates(prev => ({ ...prev, [group.warehouse]: 'calculated' }));
    } catch (error: any) {
      console.error("Failed to calculate shipping:", error);
      const errorMessage = error?.response?.data?.message || error?.message || "Gagal menghitung ongkir. Silakan coba lagi.";
      setShippingError(errorMessage);
      setShippingStates(prev => ({ ...prev, [group.warehouse]: 'initial' }));
    }
  };

  // Automatically calculate shipping ("Hitung Ongkir") for every warehouse
  // whenever the mode is "dikirim" and any of its inputs change — shipping
  // address, warehouse coordinates, or order tonase.
  const shippingSignature = groups
    .map((g) => `${g.warehouse}|${g.lat},${g.long}|${g.tonase}`)
    .join(";");
  const shippingLocationSignature = customerLocation.selectedLocation
    ? `${customerLocation.selectedLocation.address}|${customerLocation.selectedLocation.lat},${customerLocation.selectedLocation.long}`
    : "";

  useEffect(() => {
    if (checkout.mode !== "dikirim" || !customerLocation.selectedLocation) return;
    groups.forEach((g) => handleCalculateShipping(g));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkout.mode, shippingSignature, shippingLocationSignature]);

  const handleChangeShipping = (warehouse: string) => {
    setShippingStates(prev => ({ ...prev, [warehouse]: 'initial' }));
    checkout.setDeliveryRuleId(warehouse, 0);
    checkout.setCalculatedShippingFee(warehouse, 0);
    const group = groups.find((g) => g.warehouse === warehouse);
    if (group) handleCalculateShipping(group);
  };

  const handleViewMap = (group: CartWarehouseGroup) => {
    if (group.lat && group.long) {
      const url = `https://www.google.com/maps?q=${group.lat},${group.long}`;
      window.open(url, '_blank');
    } else {
      toast.error("Koordinat gudang tidak tersedia.");
    }
  };

  if (groups.length === 0) {
    return (
      <MainLayout>
        <div className="container mx-auto max-w-3xl px-4 py-12 text-center">
          <h1 className="text-xl font-bold text-foreground">Belum ada produk dipilih</h1>
          <p className="mt-2 text-sm text-muted-foreground">Kembali ke keranjang untuk memilih produk.</p>
          <Link to="/keranjang" className="mt-5 inline-block rounded-md bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground">
            Ke Keranjang
          </Link>
        </div>
      </MainLayout>
    );
  }

  // Set warehouse from buyNowItem if available
  if (checkout.buyNowItem && checkout.buyNowItem.warehouse !== checkout.warehouse.name) {
    // Update checkout warehouse to match buyNowItem warehouse
    // This is a simplified approach - in production you might want to match by ID
  }

  return (
    <MainLayout>
      <div className="border-b border-border bg-card">
        <div className="container mx-auto flex max-w-7xl items-center gap-4 px-4 py-5">
          <h1 className="text-2xl font-bold text-primary">Checkout</h1>
        </div>
      </div>

      <div className="container mx-auto max-w-7xl px-4 py-6">
        <Link to="/keranjang" className="inline-flex items-center gap-1 text-sm font-semibold text-foreground hover:text-primary">
          <ChevronLeft className="h-4 w-4" /> Kembali ke Keranjang
        </Link>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
          <div className="space-y-6">
            {/* Info banner */}
            <div className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary-soft/50 px-5 py-4">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div className="min-w-0 text-sm">
                <p className="font-semibold text-primary">Pesanan akan dibuat terpisah berdasarkan gudang pengirim.</p>
                <p className="mt-0.5 text-muted-foreground">Total pembayaran tetap dihitung menjadi satu.</p>
              </div>
            </div>

            {/* Address card — only when shipping */}
            {checkout.mode === "dikirim" ? (
              <div className="rounded-2xl border border-border bg-card p-5">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 text-primary"><MapPin className="h-5 w-5" /></span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <p className="text-base font-bold text-foreground">Alamat Pengiriman</p>
                      <Link to="/checkout/alamat" className="text-sm font-semibold text-primary hover:underline">Ubah</Link>
                    </div>
                    {customerLocation.selectedLocation ? (
                      <>
                        <p className="mt-2 text-sm text-foreground">
                          <span className="font-semibold">{customerLocation.selectedLocation.name}</span>{" "}
                          <span className="text-muted-foreground">({customerLocation.selectedLocation.phone})</span>
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {customerLocation.selectedLocation.address}
                        </p>
                      </>
                    ) : (
                      <p className="mt-2 text-sm text-muted-foreground">Memuat alamat...</p>
                    )}
                  </div>
                </div>
              </div>
            ) : null}

            {/* Fulfillment mode toggle */}
            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="text-base font-bold text-foreground">Metode Pengiriman</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <ModeOption
                  active={checkout.mode === "dikirim"}
                  onClick={() => {
                    checkout.setMode("dikirim");
                    checkout.setCod(false);
                    // GA4 add_shipping_info — user confirmed shipping method.
                    fireAddShippingInfo("Dikirim");
                    // Reset states to 'initial' to indicate recalculation is needed
                    // Don't reset calculatedShippingFees to preserve calculated values if available
                    setShippingStates({});
                    Object.keys(checkout.deliveryRuleIds).forEach(warehouse => {
                      checkout.setDeliveryRuleId(warehouse, 0);
                    });
                    // Don't clear calculated shipping fees - preserve them for when switching back
                  }}
                  icon={<Truck className="h-5 w-5" />}
                  title="Dikirim"
                />
                <ModeOption
                  active={checkout.mode === "diambil"}
                  onClick={() => {
                    checkout.setMode("diambil");
                    // GA4 add_shipping_info — user confirmed pickup fulfillment.
                    fireAddShippingInfo("Diambil di Toko");
                    // Reset states to 'initial' when switching to diambil mode
                    // Don't reset calculatedShippingFees to preserve calculated values for when switching back
                    setShippingStates({});
                    Object.keys(checkout.deliveryRuleIds).forEach(warehouse => {
                      checkout.setDeliveryRuleId(warehouse, 0);
                    });
                  }}
                  icon={<Store className="h-5 w-5" />}
                  title="Diambil"
                />
              </div>
            </div>

            {/* COD toggle — only when "diambil" */}
            {checkout.mode === "diambil" ? (
              <div className="rounded-2xl border border-border bg-card p-5">
                <h2 className="text-base font-bold text-foreground">Metode Pembayaran</h2>
                <div className="mt-3 flex items-center justify-between rounded-md border border-border px-4 py-3">
                  <span className="text-sm font-semibold text-foreground">COD (Cash On Delivery)</span>
                  <Switch
                    checked={checkout.cod}
                    onCheckedChange={(checked) => {
                      checkout.setCod(checked);
                      // GA4 add_payment_info — COD is the payment method chosen
                      // here. Deduped per checkout session so toggling the
                      // switch repeatedly doesn't re-fire the same selection.
                      if (checked && !wasSessionEventTracked("add_payment_info:COD")) {
                        markSessionEventTracked("add_payment_info:COD");
                        const items = groups.flatMap((g) => g.selectedItems).map(toGA4CartItem);
                        trackAddPaymentInfo({ value: total, payment_type: "COD", items });
                      }
                    }}
                  />
                </div>
              </div>
            ) : null}

            {/* Multi-warehouse product groups */}
            {groups.map((g) => (
              <OrderProductGroup
                key={g.warehouse}
                group={g}
                note={checkout.notes[g.warehouse] ?? ""}
                onNoteChange={(t) => checkout.setNote(g.warehouse, t)}
                shippingFee={showShipping && shippingStates[g.warehouse] === 'calculated' ? checkout.calculatedShippingFees[g.warehouse] : undefined}
                readOnly={false}
                address={g.warehouse}
                etaLabel={shippingStates[g.warehouse] === 'calculated' ? `${shippingDistances[g.warehouse]?.toFixed(1)} km` : ""}
                onViewMap={() => handleViewMap(g)}
                shippingState={shippingStates[g.warehouse] || 'initial'}
                shippingError={shippingErrors[g.warehouse]}
                onChangeShipping={() => handleChangeShipping(g.warehouse)}
                hideShipping={checkout.mode === "diambil"}
                calculatedDiscount={checkout.calculatedDiscounts[g.warehouse]}
              />
            ))}

            {/* Voucher — below all warehouse cards */}
            <Link
              to="/checkout/voucher"
              state={{ type: "voucher" } as any}
              className="flex items-center justify-between gap-4 rounded-2xl border border-border/70 bg-card p-5 shadow-sm transition-colors hover:border-primary"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                  <Ticket className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-base font-bold text-foreground">Gunakan Voucher</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {totalCalculatedDiscount > 0 && checkout.vouchers.filter((v) => v.backendType === "voucher").length > 0
                      ? `${checkout.vouchers.filter((v) => v.backendType === "voucher").length} voucher diterapkan`
                      : "Pilih voucher untuk mendapatkan potongan harga"}
                  </p>
                </div>
              </div>
              {totalCalculatedDiscount > 0 && checkout.vouchers.filter((v) => v.backendType === "voucher").length > 0 ? (
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Check className="h-3.5 w-3.5" />
                </span>
              ) : (
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
              )}
            </Link>

            {/* Promo — below voucher */}
            <Link
              to="/checkout/voucher"
              state={{ type: "promo" } as any}
              className="flex items-center justify-between gap-4 rounded-2xl border border-border/70 bg-card p-5 shadow-sm transition-colors hover:border-primary"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                  <Ticket className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-base font-bold text-foreground">Gunakan Promo</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {totalCalculatedDiscount > 0 && checkout.vouchers.filter((v) => v.backendType === "promo").length > 0
                      ? `${checkout.vouchers.filter((v) => v.backendType === "promo").length} promo diterapkan`
                      : "Pilih promo untuk mendapatkan keuntungan lain"}
                  </p>
                </div>
              </div>
              {totalCalculatedDiscount > 0 && checkout.vouchers.filter((v) => v.backendType === "promo").length > 0 ? (
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
                  <Check className="h-3.5 w-3.5" />
                </span>
              ) : (
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
              )}
            </Link>
          </div>

          {/* Right rail */}
          <aside className="space-y-5 lg:sticky lg:top-24 lg:h-fit">
            <div className="rounded-2xl border border-border/70 bg-card p-6 shadow-sm">
              <h2 className="text-base font-bold text-foreground">Ringkasan Pembayaran</h2>
              <dl className="mt-5 space-y-3.5 text-sm">
                <Row label="Subtotal Tonase" value={`${totalTonase.toLocaleString("id-ID")} Kg`} />
                <Row label="Subtotal Barang" value={formatRupiah(subtotalPesanan)} />
                {showShipping ? (
                  <Row label="Subtotal Ongkir" value={formatRupiah(subtotalShipping)} />
                ) : null}
                {totalCalculatedDiscount > 0 ? (
                  <Row
                    label="Diskon Voucher/Promo"
                    value={`- ${formatRupiah(totalCalculatedDiscount)}`}
                    accent="success"
                  />
                ) : null}
              </dl>
              <div className="mt-5 flex items-baseline justify-between gap-3 border-t border-border pt-5">
                <span className="text-sm font-bold text-foreground">Total Pembayaran</span>
                <span className="text-2xl font-bold text-accent">{formatRupiah(total)}</span>
              </div>
              <button
                onClick={submit}
                disabled={isSubmitting || (checkout.mode === "dikirim" && groups.some((g) => !checkout.deliveryRuleIds[g.warehouse]))}
                className="mt-5 w-full rounded-xl bg-primary py-3.5 text-sm font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin inline" />
                    Memproses...
                  </>
                ) : (
                  "Ajukan Pesanan"
                )}
              </button>
              {checkout.mode === "dikirim" && groups.some((g) => !checkout.deliveryRuleIds[g.warehouse]) && !isSubmitting ? (
                <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Menghitung ongkir...
                </p>
              ) : null}
              <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="h-3.5 w-3.5" /> Data aman dan terenkripsi
              </p>
            </div>

            <div className="rounded-2xl border border-border/70 bg-card p-6 shadow-sm">
              <h2 className="text-base font-bold text-foreground">Informasi Penting</h2>
              <ul className="mt-4 space-y-4 text-sm text-muted-foreground">
                <InfoItem icon={<Info className="h-4 w-4" />}>
                  Harga yang tertera masih belum termasuk ongkir.
                </InfoItem>
                <InfoItem icon={<Package className="h-4 w-4" />}>
                  Pesanan akan dibuat terpisah berdasarkan gudang pengirim.
                </InfoItem>
                <InfoItem icon={<Truck className="h-4 w-4" />}>
                  Pengiriman dari setiap gudang mungkin datang berbeda.
                </InfoItem>
                <InfoItem icon={<ShieldCheck className="h-4 w-4" />}>
                  Total pembayaran tetap dilakukan satu kali.
                </InfoItem>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </MainLayout>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: "success" }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={"font-semibold " + (accent === "success" ? "text-success" : "text-foreground")}>{value}</dd>
    </div>
  );
}

function InfoItem({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">{icon}</span>
      <span className="min-w-0 leading-relaxed">{children}</span>
    </li>
  );
}

function ModeOption({
  active, onClick, icon, title,
}: { active: boolean; onClick: () => void; icon: React.ReactNode; title: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "flex items-center justify-center gap-2 rounded-md border-2 px-4 py-3 text-sm font-bold transition-colors " +
        (active ? "border-primary bg-primary-soft/40 text-primary" : "border-border bg-card text-foreground hover:border-primary/60")
      }
    >
      {icon}
      {title}
    </button>
  );
}

// satisfy unused import elision in some TS configs
void (null as unknown as FulfillmentMode);
