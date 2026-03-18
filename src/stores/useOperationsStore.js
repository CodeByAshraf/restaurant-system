import { create } from 'zustand';
import { withPersist, PERSIST_VERSIONS } from './persistence';
import {
  INITIAL_PURCHASES, INITIAL_SALES,
  INITIAL_WASTE, INITIAL_TRANSFERS,
} from '../data/initialData';

export const useOperationsStore = create(
  withPersist(
    'ocash-operations',
    (set, get) => ({
      purchases:    INITIAL_PURCHASES,
      sales:        INITIAL_SALES,
      waste:        INITIAL_WASTE,
      transfers:    INITIAL_TRANSFERS,
      salesEntries: [],

      // ── Purchases ────────────────────────────────────────
      setPurchases:   (p)      => set({ purchases: p }),
      addPurchase:    (p)      => set(s => ({ purchases: [...s.purchases, p] })),
      updatePurchase: (id, u)  => set(s => ({ purchases: s.purchases.map(p => p.id === id ? { ...p, ...u } : p) })),
      deletePurchase: (id)     => set(s => ({ purchases: s.purchases.filter(p => p.id !== id) })),

      // ── Sales ────────────────────────────────────────────
      setSales: (sales) => set({ sales }),

      postSales: (saleIds, recipes) => {
        const ids = new Set(saleIds);
        set(s => {
          const updatedSales = s.sales.map(sale =>
            ids.has(sale.id) ? { ...sale, posted: true } : sale);
          const newEntries = s.sales
            .filter(sale => ids.has(sale.id) && sale.qty > 0)
            .map(sale => {
              const recipe    = recipes.find(r => r.id === sale.recipeId);
              const unitPrice = recipe?.sellingPrice || 0;
              return {
                id: 'SA-' + sale.id, date: sale.date, branchId: sale.branchId,
                recipeId: sale.recipeId, itemName: recipe?.name || sale.recipeId,
                qty: sale.qty, unitPrice, total: sale.qty * unitPrice,
                saleType: sale.saleType || 'صالة', notes: 'مرحّل من المبيعات', _fromSales: true,
              };
            });
          const newIds = new Set(newEntries.map(e => e.id));
          return {
            sales: updatedSales,
            salesEntries: [...s.salesEntries.filter(e => !newIds.has(e.id)), ...newEntries],
          };
        });
      },

      // ── Waste ────────────────────────────────────────────
      setWaste:    (waste) => set({ waste }),
      addWaste:    (w)     => set(s => ({ waste: [...s.waste, w] })),
      deleteWaste: (id)    => set(s => ({ waste: s.waste.filter(w => w.id !== id) })),

      // ── Transfers ────────────────────────────────────────
      setTransfers:   (t)     => set({ transfers: t }),
      addTransfer:    (t)     => set(s => ({ transfers: [...s.transfers, t] })),
      updateTransfer: (id, u) => set(s => ({ transfers: s.transfers.map(t => t.id === id ? { ...t, ...u } : t) })),
      deleteTransfer: (id)    => set(s => ({ transfers: s.transfers.filter(t => t.id !== id) })),

      // ── SalesEntries ─────────────────────────────────────
      setSalesEntries: (e)  => set({ salesEntries: e }),
      addSalesEntry:   (e)  => set(s => ({ salesEntries: [...s.salesEntries, e] })),
    }),
    (state) => ({
      purchases:    state.purchases,
      sales:        state.sales,
      waste:        state.waste,
      transfers:    state.transfers,
      salesEntries: state.salesEntries,
    }),
    PERSIST_VERSIONS.operations
  )
);
