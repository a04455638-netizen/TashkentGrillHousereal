"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  calculateCartCount,
  calculateSubtotalCents,
  clampQuantity,
} from "@/lib/format";

/**
 * Build a deterministic cart line key so the same SKU with different
 * special instructions stays as separate lines, while identical
 * instructions combine cleanly.
 */
export function makeLineKey(productId, instructions = "") {
  const normalized = String(instructions || "").trim().toLowerCase();
  return `${productId}::${normalized}`;
}

const safeStorage = {
  getItem: (name) => {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(name, value);
    } catch {
      // Ignore storage errors in restricted webviews
    }
  },
  removeItem: (name) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(name);
    } catch {
      // Ignore storage errors
    }
  },
};

export const useCartStore = create(
  persist(
    (set, get) => ({
      items: [],

      /**
       * Add a menu item to the cart.
       * Strictly rejects unverified or missing-price products and clamps quantity.
       */
      addItem: (product, quantity = 1, specialInstructions = "") => {
        if (
          !product ||
          !product.id ||
          !product.priceVerified ||
          typeof product.priceCents !== "number"
        ) {
          return { added: false, reason: "PRICE_PENDING" };
        }
        if (!product.isAvailable) {
          return { added: false, reason: "SOLD_OUT" };
        }

        const safeQty = clampQuantity(quantity, 1, 99);
        const cleanInstructions = String(specialInstructions || "").trim().slice(0, 240);
        const lineKey = makeLineKey(product.id, cleanInstructions);

        set((state) => {
          const existingIndex = state.items.findIndex(
            (entry) => entry.lineKey === lineKey
          );

          if (existingIndex >= 0) {
            const updated = [...state.items];
            updated[existingIndex] = {
              ...updated[existingIndex],
              quantity: clampQuantity(updated[existingIndex].quantity + safeQty, 1, 99),
            };
            return { items: updated };
          }

          return {
            items: [
              ...state.items,
              {
                lineKey,
                id: product.id,
                slug: product.slug,
                name: product.name,
                categoryId: product.categoryId,
                priceCents: Math.round(product.priceCents),
                priceVerified: product.priceVerified,
                image: product.image,
                imageSource: product.imageSource,
                quantity: safeQty,
                specialInstructions: cleanInstructions,
              },
            ],
          };
        });

        return { added: true, lineKey };
      },

      setQuantity: (lineKey, nextQty) => {
        const numeric = Math.floor(Number(nextQty));
        if (!Number.isFinite(numeric) || numeric <= 0) {
          set((state) => ({
            items: state.items.filter((item) => item.lineKey !== lineKey),
          }));
          return;
        }
        const safeQty = clampQuantity(numeric, 1, 99);
        set((state) => ({
          items: state.items.map((item) =>
            item.lineKey === lineKey ? { ...item, quantity: safeQty } : item
          ),
        }));
      },

      incrementItem: (lineKey) => {
        set((state) => ({
          items: state.items.map((item) =>
            item.lineKey === lineKey
              ? { ...item, quantity: clampQuantity(item.quantity + 1, 1, 99) }
              : item
          ),
        }));
      },

      decrementItem: (lineKey) => {
        set((state) => ({
          items: state.items
            .map((item) =>
              item.lineKey === lineKey
                ? { ...item, quantity: item.quantity - 1 }
                : item
            )
            .filter((item) => item.quantity > 0),
        }));
      },

      /**
       * Edit special instructions for an existing cart line.
       * If the new instructions match another line for the same SKU,
       * quantities merge cleanly (clamped to 99).
       */
      updateInstructions: (lineKey, nextInstructions = "") => {
        const cleanInstructions = String(nextInstructions || "").trim().slice(0, 240);
        set((state) => {
          const targetIndex = state.items.findIndex(
            (entry) => entry.lineKey === lineKey
          );
          if (targetIndex < 0) return state;

          const target = state.items[targetIndex];
          const nextKey = makeLineKey(target.id, cleanInstructions);

          if (nextKey === lineKey) {
            const updated = [...state.items];
            updated[targetIndex] = { ...target, specialInstructions: cleanInstructions };
            return { items: updated };
          }

          const collisionIndex = state.items.findIndex(
            (entry) => entry.lineKey === nextKey
          );

          if (collisionIndex >= 0) {
            const updated = state.items
              .map((entry, idx) => {
                if (idx === collisionIndex) {
                  return {
                    ...entry,
                    quantity: clampQuantity(entry.quantity + target.quantity, 1, 99),
                  };
                }
                return entry;
              })
              .filter((_, idx) => idx !== targetIndex);
            return { items: updated };
          }

          const updated = [...state.items];
          updated[targetIndex] = {
            ...target,
            lineKey: nextKey,
            specialInstructions: cleanInstructions,
          };
          return { items: updated };
        });
      },

      removeItem: (lineKey) => {
        set((state) => ({
          items: state.items.filter((item) => item.lineKey !== lineKey),
        }));
      },

      clearCart: () => set({ items: [] }),

      getTotalCount: () => calculateCartCount(get().items),
      getSubtotalCents: () => calculateSubtotalCents(get().items),
    }),
    {
      name: "tgh-cart-v1",
      storage: createJSONStorage(() => safeStorage),
      partialize: (state) => ({ items: state.items }),
      // Sanitize persisted data on load to prevent invalid quantities or non-priced items
      merge: (persistedState, currentState) => {
        const rawItems = Array.isArray(persistedState?.items)
          ? persistedState.items
          : [];
        const cleanItems = rawItems
          .filter(
            (item) =>
              item &&
              item.id &&
              item.priceVerified &&
              typeof item.priceCents === "number" &&
              Number.isFinite(item.priceCents) &&
              item.priceCents >= 0
          )
          .map((item) => {
            const instructions = String(item.specialInstructions || "")
              .trim()
              .slice(0, 240);
            return {
              ...item,
              lineKey: makeLineKey(item.id, instructions),
              quantity: clampQuantity(item.quantity, 1, 99),
              specialInstructions: instructions,
              priceCents: Math.round(item.priceCents),
            };
          });
        return { ...currentState, items: cleanItems };
      },
    }
  )
);
