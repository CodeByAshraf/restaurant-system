import { create } from 'zustand';
import { withPersist, PERSIST_VERSIONS } from './persistence';
import { INITIAL_BRANCHES } from '../data/initialData';

export const useBranchStore = create(
  withPersist(
    'ocash-branches',
    (set, get) => ({
      branches:     INITIAL_BRANCHES,
      branchFilter: 'ALL',   // NOT persisted — always resets to ALL on load

      setBranches:   (branches) => set({ branches }),
      addBranch:     (branch)   => set(s => ({ branches: [...s.branches, branch] })),
      updateBranch:  (id, upd)  => set(s => ({ branches: s.branches.map(b => b.id === id ? { ...b, ...upd } : b) })),
      deleteBranch:  (id)       => set(s => ({ branches: s.branches.filter(b => b.id !== id) })),
      setBranchFilter: (f)      => set({ branchFilter: f }),
      getBranchById: (id)       => get().branches.find(b => b.id === id),
    }),
    // Only persist branches array — branchFilter intentionally resets each session
    (state) => ({ branches: state.branches }),
    PERSIST_VERSIONS.branches
  )
);
