import { create } from 'zustand';
import { withPersist, PERSIST_VERSIONS } from './persistence';
import { INITIAL_CASH_SALES, INITIAL_EXPENSES } from '../data/initialData';

const METHODS = ['نقدي', 'تحويل بنكي', 'محافظ إلكترونية', 'محفظة إلكترونية'];

export const useFinanceStore = create(
  withPersist(
    'ocash-finance',
    (set, get) => ({
      cashSales:        INITIAL_CASH_SALES,
      otherIncome:      [],
      expenses:         INITIAL_EXPENSES,
      supplierReceipts: [],
      supplierPayments: [],
      vaultTx:          {},
      mainVaultTx:      [],

      // ── Cash Sales ───────────────────────────────────────
      setCashSales:          (v)    => set({ cashSales: v }),
      addCashSales:          (arr)  => set(s => ({ cashSales: [...s.cashSales, ...arr] })),
      deleteCashSalesByCode: (code) => set(s => ({ cashSales: s.cashSales.filter(e => e.code !== code) })),

      // ── Other Income ─────────────────────────────────────
      setOtherIncome:   (v)  => set({ otherIncome: v }),
      addOtherIncome:   (e)  => set(s => ({ otherIncome: [...s.otherIncome, e] })),
      deleteOtherIncome:(id) => set(s => ({ otherIncome: s.otherIncome.filter(e => e.id !== id) })),

      // ── Expenses ─────────────────────────────────────────
      setExpenses:   (v)     => set({ expenses: v }),
      addExpense:    (e)     => set(s => ({ expenses: [...s.expenses, e] })),
      updateExpense: (id, u) => set(s => ({ expenses: s.expenses.map(e => e.id === id ? { ...e, ...u } : e) })),
      deleteExpense: (id)    => set(s => ({ expenses: s.expenses.filter(e => e.id !== id) })),

      // ── Supplier Receipts ────────────────────────────────
      setSupplierReceipts: (v) => set({ supplierReceipts: v }),
      addSupplierReceipt:  (r) => set(s => ({ supplierReceipts: [...s.supplierReceipts, r] })),

      // ── Supplier Payments ────────────────────────────────
      setSupplierPayments: (v) => set({ supplierPayments: v }),
      addSupplierPayment:  (p) => set(s => ({ supplierPayments: [...s.supplierPayments, p] })),

      // ── Vault Tx ─────────────────────────────────────────
      setVaultTx: (v)           => set({ vaultTx: v }),
      addBranchVaultTx: (bId, tx) => set(s => ({
        vaultTx: { ...s.vaultTx, [bId]: [...(s.vaultTx[bId] || []), tx] },
      })),
      setMainVaultTx:    (v)  => set({ mainVaultTx: v }),
      addMainVaultTx:    (tx) => set(s => ({ mainVaultTx: [...s.mainVaultTx, tx] })),
      deleteMainVaultTx: (id) => set(s => ({ mainVaultTx: s.mainVaultTx.filter(t => t.id !== id) })),

      // ── Computed ─────────────────────────────────────────
      getBranchVaultBalances: (branches) => {
        const { cashSales, otherIncome, expenses, supplierPayments, vaultTx } = get();
        const map = {};
        branches.forEach(b => {
          const bId = b.id;
          const byMethod = {};
          METHODS.forEach(m => {
            const inCS  = cashSales.filter(s=>s.branchId===bId&&s.method===m).reduce((s,r)=>s+(+r.amount||0),0);
            const inOI  = otherIncome.filter(o=>o.branchId===bId&&o.method===m).reduce((s,r)=>s+(+r.amount||0),0);
            const outEX = expenses.filter(e=>e.branchId===bId&&e.method===m).reduce((s,r)=>s+(+r.amount||0),0);
            const outSP = supplierPayments.filter(p=>p.branchId===bId&&p.method===m).reduce((s,r)=>s+(+r.amount||0),0);
            const mx = (vaultTx[bId]||[]).filter(t=>t.method===m||!t.method);
            const mIn  = mx.filter(t=>t.dir==='in').reduce((s,t)=>s+(+t.amount||0),0);
            const mOut = mx.filter(t=>t.dir==='out').reduce((s,t)=>s+(+t.amount||0),0);
            byMethod[m] = { in:inCS+inOI+mIn, out:outEX+outSP+mOut, balance:inCS+inOI+mIn-outEX-outSP-mOut };
          });
          const inCS  = cashSales.filter(s=>s.branchId===bId).reduce((s,r)=>s+(+r.amount||0),0);
          const inOI  = otherIncome.filter(o=>o.branchId===bId).reduce((s,r)=>s+(+r.amount||0),0);
          const outEX = expenses.filter(e=>e.branchId===bId).reduce((s,r)=>s+(+r.amount||0),0);
          const outSP = supplierPayments.filter(p=>p.branchId===bId).reduce((s,r)=>s+(+r.amount||0),0);
          const mx = (vaultTx[bId]||[]);
          const mIn  = mx.filter(t=>t.dir==='in').reduce((s,t)=>s+(+t.amount||0),0);
          const mOut = mx.filter(t=>t.dir==='out').reduce((s,t)=>s+(+t.amount||0),0);
          map[bId] = { totalIn:inCS+inOI+mIn, totalOut:outEX+outSP+mOut, balance:inCS+inOI+mIn-outEX-outSP-mOut, byMethod };
        });
        return map;
      },

      getMainVaultBalance: (branchVaultBalances) => {
        const { mainVaultTx } = get();
        const branchTotal = Object.values(branchVaultBalances).reduce((s,v)=>s+v.balance,0);
        const mainIn  = mainVaultTx.filter(t=>t.dir==='in').reduce((s,t)=>s+(+t.amount||0),0);
        const mainOut = mainVaultTx.filter(t=>t.dir==='out').reduce((s,t)=>s+(+t.amount||0),0);
        return { branchTotal, mainIn, mainOut, balance: branchTotal+mainIn-mainOut };
      },
    }),
    (state) => ({
      cashSales:        state.cashSales,
      otherIncome:      state.otherIncome,
      expenses:         state.expenses,
      supplierReceipts: state.supplierReceipts,
      supplierPayments: state.supplierPayments,
      vaultTx:          state.vaultTx,
      mainVaultTx:      state.mainVaultTx,
    }),
    PERSIST_VERSIONS.finance
  )
);
