import { create } from 'zustand';
import { withPersist, PERSIST_VERSIONS } from './persistence';
import {
  INITIAL_OUTBOUND, INITIAL_ITEMS, INITIAL_BRANCHES,
  INITIAL_PERIODS, INITIAL_INBOUND_DATA, INITIAL_BALANCES,
} from '../data/initialData';

function enrichOutbound(records) {
  return records.map(o => ({
    ...o,
    itemName:   INITIAL_ITEMS.find(i => i.id === o.itemId)?.name   || o.itemId,
    uom:        INITIAL_ITEMS.find(i => i.id === o.itemId)?.uom    || '',
    branchName: INITIAL_BRANCHES.find(b => b.id === o.branchId)?.name || o.branchId,
    total:      o.qty * o.unitCost,
  }));
}

export const useWarehouseStore = create(
  withPersist(
    'ocash-warehouse',
    (set, get) => ({
      inbound:   INITIAL_INBOUND_DATA,
      outbound:  enrichOutbound(INITIAL_OUTBOUND),
      inventory: [],
      balances:  INITIAL_BALANCES,
      periods:   INITIAL_PERIODS,

      // ── Inbound ──────────────────────────────────────────
      setInbound:    (r)     => set({ inbound: r }),
      addInbound:    (r)     => set(s => ({ inbound: [...s.inbound, r] })),
      updateInbound: (id, u) => set(s => ({ inbound: s.inbound.map(r => r.id === id ? { ...r, ...u } : r) })),
      deleteInbound: (id)    => set(s => ({ inbound: s.inbound.filter(r => r.id !== id) })),

      // ── Outbound ─────────────────────────────────────────
      setOutbound:    (r)     => set({ outbound: r }),
      addOutbound:    (r)     => set(s => ({ outbound: [...s.outbound, r] })),
      updateOutbound: (id, u) => set(s => ({ outbound: s.outbound.map(r => r.id === id ? { ...r, ...u } : r) })),
      deleteOutbound: (id)    => set(s => ({ outbound: s.outbound.filter(r => r.id !== id) })),

      // ── Inventory ────────────────────────────────────────
      setInventory: (inv) => set({ inventory: inv }),

      // ── Balances ─────────────────────────────────────────
      setBalances:           (b)          => set({ balances: b }),
      updateBranchBalances:  (bId, rows)  => set(s => ({ balances: { ...s.balances, [bId]: rows } })),

      // ── Periods ──────────────────────────────────────────
      setPeriods:   (p)       => set({ periods: p }),
      addPeriod:    (p)       => set(s => ({ periods: [...s.periods, p] })),
      updatePeriod: (key, u)  => set(s => ({
        periods: s.periods.map(p => p.monthKey === key ? { ...p, ...u } : p),
      })),

      // ── Selector ─────────────────────────────────────────
      getItemStock: (itemId) => {
        const { inbound, outbound, balances } = get();
        let openQty = 0;
        Object.values(balances || {}).forEach(brData => {
          if (Array.isArray(brData)) {
            const b = brData.find(x => x?.itemId === itemId);
            if (b) openQty += b.openQty || 0;
          }
        });
        const inQty  = inbound.filter(r => r.itemId === itemId).reduce((s, r) => s + (r.qty || 0), 0);
        const outQty = outbound.filter(r => r.itemId === itemId).reduce((s, r) => s + (r.qty || 0), 0);
        return openQty + inQty - outQty;
      },
    }),
    (state) => ({
      inbound:   state.inbound,
      outbound:  state.outbound,
      inventory: state.inventory,
      balances:  state.balances,
      periods:   state.periods,
    }),
    PERSIST_VERSIONS.warehouse
  )
);
