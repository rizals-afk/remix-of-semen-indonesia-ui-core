import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Warehouse } from "@/lib/api/warehouse";
import { fetchWarehouses } from "@/lib/api/warehouse";
import { getUserLocation } from "@/lib/location";
import { AUTH_LOGOUT_EVENT, WAREHOUSE_STORAGE_KEY } from "@/lib/api";

interface WarehouseContextValue {
  selectedWarehouse: Warehouse | null;
  setSelectedWarehouse: (warehouse: Warehouse | null) => void;
  clearSelectedWarehouse: () => void;
  /** True while the initial warehouse resolution (storage + default fetch) is in flight. */
  isResolving: boolean;
}

const WarehouseContext = createContext<WarehouseContextValue | null>(null);
const STORAGE_KEY = WAREHOUSE_STORAGE_KEY;

export function WarehouseProvider({ children }: { children: ReactNode }) {
  const [selectedWarehouse, setSelectedWarehouseState] = useState<Warehouse | null>(null);
  const [hasLoadedFromStorage, setHasLoadedFromStorage] = useState(false);
  const [isResolving, setIsResolving] = useState(true);

  // Load selected warehouse from localStorage on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Warehouse;
        setSelectedWarehouseState(parsed);
      }
    } catch { /* ignore */ }
    setHasLoadedFromStorage(true);
  }, []);

  // Auto-select default warehouse if no warehouse is selected after loading from storage
  useEffect(() => {
    if (!hasLoadedFromStorage) return;
    if (selectedWarehouse) {
      setIsResolving(false);
      return;
    }
    if (typeof window === "undefined") {
      setIsResolving(false);
      return;
    }

    const loadDefaultWarehouse = async () => {
      try {
        // First try to load default warehouse without location
        const params: any = { per_page: 999, page: 1, is_default: true };
        const response = await fetchWarehouses(params);
        if (response.data && response.data.length > 0) {
          const defaultWarehouse = response.data[0];
          setSelectedWarehouseState(defaultWarehouse);
        }
      } catch (error) {
        console.error("Error loading default warehouse:", error);
      } finally {
        setIsResolving(false);
      }
    };

    loadDefaultWarehouse();
  }, [hasLoadedFromStorage, selectedWarehouse]);

  // Clear in-memory selection when the user logs out
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleLogout = () => setSelectedWarehouseState(null);
    window.addEventListener(AUTH_LOGOUT_EVENT, handleLogout);
    return () => window.removeEventListener(AUTH_LOGOUT_EVENT, handleLogout);
  }, []);

  // Persist selected warehouse to localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (selectedWarehouse) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(selectedWarehouse));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, [selectedWarehouse]);

  const setSelectedWarehouse = useCallback((warehouse: Warehouse | null) => {
    setSelectedWarehouseState(warehouse);
  }, []);

  const clearSelectedWarehouse = useCallback(() => {
    setSelectedWarehouseState(null);
  }, []);

  const value = useMemo<WarehouseContextValue>(() => ({
    selectedWarehouse,
    setSelectedWarehouse,
    clearSelectedWarehouse,
    isResolving,
  }), [selectedWarehouse, setSelectedWarehouse, clearSelectedWarehouse, isResolving]);

  return <WarehouseContext.Provider value={value}>{children}</WarehouseContext.Provider>;
}

export function useWarehouse() {
  const ctx = useContext(WarehouseContext);
  if (!ctx) throw new Error("useWarehouse must be used inside WarehouseProvider");
  return ctx;
}
