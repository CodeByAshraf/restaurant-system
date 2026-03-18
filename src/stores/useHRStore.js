import { create } from 'zustand';
import { withPersist, PERSIST_VERSIONS } from './persistence';
import { INITIAL_EMPLOYEES, INITIAL_LOANS, INITIAL_PAYROLL } from '../data/initialData';

export const useHRStore = create(
  withPersist(
    'ocash-hr',
    (set, get) => ({
      employees: INITIAL_EMPLOYEES,
      loans:     INITIAL_LOANS,
      payroll:   INITIAL_PAYROLL,

      // ── Employees ────────────────────────────────────────
      setEmployees:   (v)     => set({ employees: v }),
      addEmployee:    (e)     => set(s => ({ employees: [...s.employees, e] })),
      updateEmployee: (id, u) => set(s => ({ employees: s.employees.map(e => e.id === id ? { ...e, ...u } : e) })),
      deleteEmployee: (id)    => set(s => ({ employees: s.employees.filter(e => e.id !== id) })),

      // ── Loans ────────────────────────────────────────────
      setLoans:   (v)     => set({ loans: v }),
      addLoan:    (l)     => set(s => ({ loans: [...s.loans, l] })),
      updateLoan: (id, u) => set(s => ({ loans: s.loans.map(l => l.id === id ? { ...l, ...u } : l) })),
      deleteLoan: (id)    => set(s => ({ loans: s.loans.filter(l => l.id !== id) })),

      // ── Payroll ──────────────────────────────────────────
      setPayroll:         (v)     => set({ payroll: v }),
      addPayrollEntry:    (e)     => set(s => ({ payroll: [...s.payroll, e] })),
      updatePayrollEntry: (id, u) => set(s => ({ payroll: s.payroll.map(p => p.id === id ? { ...p, ...u } : p) })),
      deletePayrollEntry: (id)    => set(s => ({ payroll: s.payroll.filter(p => p.id !== id) })),

      // ── Selectors ────────────────────────────────────────
      getEmployeeById:     (id)      => get().employees.find(e => e.id === id),
      getEmployeesByBranch:(branchId)=> get().employees.filter(e => e.branchId === branchId),
      getPendingLoans:     (empId)   => get().loans.filter(l => l.employeeId === empId && !l.fullyPaid),
    }),
    (state) => ({
      employees: state.employees,
      loans:     state.loans,
      payroll:   state.payroll,
    }),
    PERSIST_VERSIONS.hr
  )
);
