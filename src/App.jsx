/**
 * App.jsx — Step 3: Zustand State Management
 *
 * BEFORE (Step 2): 340 lines — still had 32 useState declarations
 * AFTER  (Step 3): ~120 lines — ZERO business useState
 *
 * ALL BUSINESS STATE MOVED TO:
 * ┌──────────────────────────────────────────────────────────────┐
 * │  useBranchStore     branches, branchFilter                    │
 * │  useCatalogStore    items, recipes, suppliers, itemCategories  │
 * │  useOperationsStore sales, waste, purchases, transfers        │
 * │  useWarehouseStore  inbound, outbound, inventory, balances    │
 * │  useFinanceStore    cashSales, expenses, vault transactions    │
 * │  useHRStore         employees, loans, payroll                  │
 * │  useUIStore         theme, costingMethod, printType (persisted)│
 * │  useBackupStore     getSnapshot(), restore()                   │
 * └──────────────────────────────────────────────────────────────┘
 *
 * WHAT STAYS HERE:
 * - Route declarations
 * - Auth wiring (useUsers hook → AuthProvider)
 * - useCalcEngine (reads from stores)
 * - PrintManager (reads from stores)
 * - Provider composition
 */

import { useEffect, useMemo } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

import { AuthProvider, useAuth }     from './context/AuthContext';
import ProtectedRoute                from './context/ProtectedRoute';
import { NavigationProvider }        from './context/NavigationContext';
import AppLayout                     from './layout/AppLayout';
import PageRenderer                  from './layout/PageRenderer';

// Stores
import {
  useBranchStore,
  useCatalogStore,
  useOperationsStore,
  useWarehouseStore,
  useFinanceStore,
  useHRStore,
  useUIStore,
  useBackupStore,
} from './stores';

import useCalcEngine  from './hooks/useCalcEngine';
import PrintManager   from './components/PrintManager';
import { ToastProvider } from './components/Toast';
import { storage }    from './hooks/useErrorHandler';
import useActivityLog from './hooks/useActivityLog';
import useUsers       from './hooks/useUsers';

import LoginScreen from './modules/LoginScreen';

// ─────────────────────────────────────────────────────────────
// LoginPage
// ─────────────────────────────────────────────────────────────
function LoginPage({ users }) {
  const { login, isLoggedIn } = useAuth();
  if (isLoggedIn) return <Navigate to="/app/dashboard" replace />;
  return <LoginScreen onLogin={login} users={users} />;
}

// ─────────────────────────────────────────────────────────────
// AppPage — full app shell, reads from stores directly
// ─────────────────────────────────────────────────────────────
function AppPage({ addLog, logs, users, addUser, updateUser,
                   deleteUser, toggleActive, setPermissions }) {
  const { canAccess, isAdmin } = useAuth();

  // ── Read from stores (replaces props) ────────────────────
  const { branches, branchFilter, setBranchFilter } = useBranchStore();
  const { items, recipes, suppliers, itemCategories } = useCatalogStore();
  const { purchases, sales, waste, transfers, salesEntries } = useOperationsStore();
  const { inbound, outbound, inventory, balances, periods } = useWarehouseStore();
  const { cashSales, otherIncome, expenses, supplierReceipts,
          supplierPayments, vaultTx, mainVaultTx,
          getBranchVaultBalances, getMainVaultBalance } = useFinanceStore();
  const { employees, loans, payroll } = useHRStore();
  const { theme, setTheme, costingMethod, setCostingMethod,
          printType, setPrintType } = useUIStore();
  const { getSnapshot, restore } = useBackupStore();

  // ── Computed values (were useMemo in App.jsx) ─────────────
  const branchVaultBalances = useMemo(
    () => getBranchVaultBalances(branches),
    [branches, cashSales, otherIncome, expenses, supplierPayments, vaultTx]
  );

  const mainVaultBalance = useMemo(
    () => getMainVaultBalance(branchVaultBalances),
    [branchVaultBalances, mainVaultTx]
  );

  // ── Calc engine ───────────────────────────────────────────
  const calc = useCalcEngine(
    items, recipes, purchases, sales, waste, transfers,
    balances, costingMethod, branchFilter
  );

  // ── Auto-backup on mount ──────────────────────────────────
  useEffect(() => {
    storage.set('ocash_autobackup_v5', {
      savedAt: new Date().toISOString(),
      data: getSnapshot(),
    });
  }, []); // eslint-disable-line

  // ── Theme sync on mount ───────────────────────────────────
  useEffect(() => {
    useUIStore.getState().applyTheme();
  }, []);

  return (
    <NavigationProvider canAccess={canAccess}>
      <ToastProvider>
        {printType && (
          <div data-theme={theme}>
            <PrintManager
              type={printType} calc={calc}
              items={items}     recipes={recipes}   purchases={purchases}
              sales={sales}     waste={waste}       transfers={transfers}
              balances={balances} branches={branches} suppliers={suppliers}
              branchFilter={branchFilter}
              cashSales={cashSales} otherIncome={otherIncome}
              expenses={expenses}   employees={employees}
              loans={loans}         payroll={payroll}
              supplierPayments={supplierPayments}
              onClose={() => setPrintType(null)}
            />
          </div>
        )}

        <div className="app" data-theme={theme}>
          <AppLayout
            branches={branches}
            branchFilter={branchFilter}
            setBranchFilter={setBranchFilter}
            branchVaultBalances={branchVaultBalances}
            mainVaultBalance={mainVaultBalance}
            outbound={outbound}
            theme={theme}
          >
            <PageRenderer
              // Catalog
              items={items}             recipes={recipes}
              suppliers={suppliers}     itemCategories={itemCategories}
              // Operations
              purchases={purchases}     sales={sales}
              waste={waste}             transfers={transfers}
              salesEntries={salesEntries}
              // Warehouse
              inbound={inbound}         outbound={outbound}
              inventory={inventory}     balances={balances}
              periods={periods}
              // Finance
              cashSales={cashSales}     otherIncome={otherIncome}
              expenses={expenses}       supplierReceipts={supplierReceipts}
              supplierPayments={supplierPayments}
              vaultTx={vaultTx}         mainVaultTx={mainVaultTx}
              branchVaultBalances={branchVaultBalances}
              mainVaultBalance={mainVaultBalance}
              // HR
              employees={employees}     loans={loans}
              payroll={payroll}
              // Branch
              branches={branches}       branchFilter={branchFilter}
              setBranchFilter={setBranchFilter}
              // UI
              theme={theme}             setTheme={setTheme}
              costingMethod={costingMethod} setCostingMethod={setCostingMethod}
              onPrint={setPrintType}
              // Calc
              calc={calc}
              // Backup
              getAppState={getSnapshot} onRestore={restore}
              // Auth / Users
              addLog={addLog}           logs={logs}
              users={users}             addUser={addUser}
              updateUser={updateUser}   deleteUser={deleteUser}
              toggleActive={toggleActive} setPermissions={setPermissions}
              // Store setters (still needed by PageRenderer until modules migrate)
              setBranches={useBranchStore.getState().setBranches}
              setItems={useCatalogStore.getState().setItems}
              setRecipes={useCatalogStore.getState().setRecipes}
              setSuppliers={useCatalogStore.getState().setSuppliers}
              setItemCategories={useCatalogStore.getState().setItemCategories}
              setPurchases={useOperationsStore.getState().setPurchases}
              setSales={useOperationsStore.getState().setSales}
              setWaste={useOperationsStore.getState().setWaste}
              setTransfers={useOperationsStore.getState().setTransfers}
              setSalesEntries={useOperationsStore.getState().setSalesEntries}
              setInbound={useWarehouseStore.getState().setInbound}
              setOutbound={useWarehouseStore.getState().setOutbound}
              setInventory={useWarehouseStore.getState().setInventory}
              setBalances={useWarehouseStore.getState().setBalances}
              setPeriods={useWarehouseStore.getState().setPeriods}
              setCashSales={useFinanceStore.getState().setCashSales}
              setOtherIncome={useFinanceStore.getState().setOtherIncome}
              setExpenses={useFinanceStore.getState().setExpenses}
              setSupplierReceipts={useFinanceStore.getState().setSupplierReceipts}
              setSupplierPayments={useFinanceStore.getState().setSupplierPayments}
              setVaultTx={useFinanceStore.getState().setVaultTx}
              setMainVaultTx={useFinanceStore.getState().setMainVaultTx}
              setEmployees={useHRStore.getState().setEmployees}
              setLoans={useHRStore.getState().setLoans}
              setPayroll={useHRStore.getState().setPayroll}
            />
          </AppLayout>
        </div>
      </ToastProvider>
    </NavigationProvider>
  );
}

// ─────────────────────────────────────────────────────────────
// App — root: auth wiring + routes only
// ─────────────────────────────────────────────────────────────
export default function App() {
  const { logs, addLog } = useActivityLog();
  const { users, addUser, updateUser, deleteUser,
          toggleActive, setPermissions, authenticate } = useUsers();

  const handleLogin = async (id, password) => {
    const result = await authenticate(id, password);
    if (result?.user) {
      addLog?.({ userName:result.user.id, action:'finance', module:'branches',
        recordId:'—', description:`تسجيل دخول: ${result.user.name}` });
    }
    return result;
  };

  const appPageProps = {
    addLog, logs, users, addUser, updateUser,
    deleteUser, toggleActive, setPermissions,
  };

  return (
    <AuthProvider onLogin={handleLogin} users={users}>
      <Routes>
        <Route path="/login" element={<LoginPage users={users} />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/app"          element={<Navigate to="/app/dashboard" replace />} />
          <Route path="/app/:pageId"  element={<AppPage {...appPageProps} />} />
        </Route>

        <Route path="/"  element={<Navigate to="/login" replace />} />
        <Route path="*"  element={<Navigate to="/login" replace />} />
      </Routes>
    </AuthProvider>
  );
}
