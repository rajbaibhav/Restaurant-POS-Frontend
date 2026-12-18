import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Table, OrderItem, Transaction, MenuItem, View } from './types';
import {
  ApiError,
  CreateTablesBatchPayload,
  fetchMenu,
  fetchTables,
  fetchTransactions,
  createTablesBatch as apiCreateTablesBatch,
  deleteTableApi as apiDeleteTable,
  updateTableOrder as apiUpdateTableOrder,
  finalizeTransaction as apiFinalizeTransaction,
  fetchCurrentUser,
} from './services/backendApi';
import { mapMenuItem, mapTable, mapTransaction } from './utils/formatters';
import Dashboard from './components/Dashboard';
import OrderModule from './components/OrderModule';
import BillingModule from './components/BillingModule';
import CheckoutMap from './components/CheckoutMap';
import SalesHistory from './components/SalesHistory';
import Sidebar from './components/Sidebar';
import Auth from './components/Auth';
import ChangePinModal from './components/ChangePinModal';
import PWAInstallPrompt from './components/PWAInstallPrompt';
import BluetoothPrinterModal from './components/BluetoothPrinterModal';
import { bluetoothPrinter, PrinterState } from './services/bluetoothPrinter';

const AdminDashboard = React.lazy(() => import('./components/AdminDashboard'));

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isAuthChecked, setIsAuthChecked] = useState<boolean>(false);
  const [isOwner, setIsOwner] = useState<boolean>(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [syncTick, setSyncTick] = useState<number>(0);

  // GLOBAL MENU STATE
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [selectedTableId, setSelectedTableId] = useState<number | null>(null);
  const [view, setView] = useState<View>('dashboard');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isChangePinModalOpen, setIsChangePinModalOpen] = useState<boolean>(false);
  const [isBluetoothModalOpen, setIsBluetoothModalOpen] = useState<boolean>(false);
  const [printerState, setPrinterState] = useState<PrinterState>(bluetoothPrinter.getState());

  useEffect(() => {
    const unsub = bluetoothPrinter.subscribe((state) => setPrinterState(state));
    return () => unsub();
  }, []);


  // Restore role on page refresh: if a token already exists in localStorage,
  // validate it against the backend and recover isOwner without requiring a new login
  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    if (!savedToken) {
      setIsAuthChecked(true);
      return;
    }

    fetchCurrentUser(savedToken)
      .then(user => {
        setIsOwner(user.role === 'admin');
        setToken(savedToken);
        setIsAuthenticated(true);
        if (user.role === 'admin') setView('admin-dashboard');
      })
      .catch((err: unknown) => {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          // Token is expired or invalid — clear everything and force re-login
          localStorage.removeItem('token');
          setIsAuthenticated(false);
          setToken(null);
        } else {
          // Preserve token on offline/transient/5xx errors so staff stay logged in mid-shift
          setToken(savedToken);
          setIsAuthenticated(true);
          setDataError('Unable to reach server. Running with limited connectivity — tap Retry when online.');
        }
      })
      .finally(() => {
        setIsAuthChecked(true);
      });
  }, []);

  const navigateTo = (v: View) => {
    if (v === 'admin-dashboard' && !isOwner) {
      setSelectedTableId(null);
      setView('dashboard');
      setIsSidebarOpen(false);
      return;
    }
    if ((v === 'order' || v === 'billing') && selectedTableId === null) {
      setView('dashboard');
      setIsSidebarOpen(false);
      return;
    }
    if (v !== 'order' && v !== 'billing') setSelectedTableId(null);
    setView(v);
    setIsSidebarOpen(false);
  };

  const selectedTable = useMemo(() => tables.find(t => t.id === selectedTableId) || null, [tables, selectedTableId]);

  const handleLogin = (role: 'owner' | 'staff', newToken: string) => {
    setIsOwner(role === 'owner');
    setIsAuthenticated(true);
    setToken(newToken);
    setDataError(null);
    if (role === 'owner') setView('admin-dashboard');
  };

  const handleLogout = useCallback(() => {
    setIsAuthenticated(false);
    setIsOwner(false);
    setToken(null);
    localStorage.removeItem('token');
    setDataError(null);
    setView('dashboard');
    setSelectedTableId(null);
    setIsSidebarOpen(false);
  }, []);

  const refreshTables = useCallback(async () => {
    if (!token) return;
    try {
      const rawTables = await fetchTables(token);
      setTables(rawTables.map(mapTable));
    } catch (err: unknown) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        handleLogout();
      }
    }
  }, [token, handleLogout]);

  const handleTableClick = (id: number, action?: 'order' | 'bill') => {
    const table = tables.find(t => t.id === id);
    if (!table) return;
    setSelectedTableId(id);
    if (action === 'bill') setView('billing');
    else setView('order');
  };

  const handleCreateTablesBatch = async (payload: CreateTablesBatchPayload) => {
    if (!token) throw new Error('Authentication required');
    const res = await apiCreateTablesBatch(payload, token);
    const added = (res.tables || []).map(mapTable);
    setTables((prev) => {
      const byId = new Map<number, Table>();
      prev.forEach((t) => byId.set(t.id, t));
      added.forEach((t) => byId.set(t.id, t));
      return Array.from(byId.values()).sort((a, b) => a.id - b.id);
    });
  };

  const handleDeleteTable = async (tableId: number) => {
    if (!token) throw new Error('Authentication required');
    await apiDeleteTable(tableId, token);
    setTables((prev) => prev.filter((t) => t.id !== tableId));
    setSelectedTableId((prev) => (prev === tableId ? null : prev));
  };

  const updateTableOrder = async (tableId: number, newItems: OrderItem[]) => {
    if (!token) return;
    await apiUpdateTableOrder(tableId, newItems, token);
    // Refetch tables after update, mapping backend shape to frontend types
    const rawTables = await fetchTables(token);
    setTables(rawTables.map(mapTable));
    setSelectedTableId(null);
    setView('dashboard');
  };

  const finalizeTransaction = async (transaction: Transaction) => {
    if (!token) return;
    // Backend calculates totals securely and persists optional customerName
    await apiFinalizeTransaction(
      transaction.tableId,
      transaction.paymentMethod,
      token,
      transaction.customerName
    );
    // Always refresh tables; only owners may access GET /transactions (avoids staff 403 freeze)
    const rawTables = await fetchTables(token);
    setTables(rawTables.map(mapTable));
    if (isOwner) {
      const rawTxs = await fetchTransactions(token);
      setTransactions(rawTxs.map(mapTransaction));
    }
    setSelectedTableId(null);
    setView('bill-registry');
  };

  // Fetch menu, tables, transactions after login
  useEffect(() => {
    const fetchData = async () => {
      if (!token) return;
      setIsLoading(true);
      setDataError(null);
      try {
        const [rawMenu, rawTables] = await Promise.all([
          fetchMenu(token),
          fetchTables(token),
        ]);

        setMenuItems(rawMenu.map(mapMenuItem));
        setTables(rawTables.map(mapTable));

        if (isOwner) {
          const rawTxs = await fetchTransactions(token);
          setTransactions(rawTxs.map(mapTransaction));
        } else {
          setTransactions([]);
        }
      } catch (err: unknown) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          handleLogout();
        } else {
          setDataError(
            err instanceof Error
              ? err.message
              : 'Unable to load terminal data. Check connection and retry.'
          );
        }
      } finally {
        setIsLoading(false);
      }
    };
    if (isAuthenticated && token) fetchData();
  }, [isAuthenticated, token, isOwner, syncTick, handleLogout]);

  // Multi-terminal sync on focus & visibilitychange
  useEffect(() => {
    if (!isAuthenticated || !token) return;

    const handleFocus = () => {
      void refreshTables();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void refreshTables();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isAuthenticated, token, refreshTables]);

  // 15s polling on floor plan & checkout views
  useEffect(() => {
    if (!isAuthenticated || !token) return;
    if (view !== 'dashboard' && view !== 'checkout-map') return;

    const intervalId = window.setInterval(() => {
      void refreshTables();
    }, 15000);

    return () => window.clearInterval(intervalId);
  }, [isAuthenticated, token, view, refreshTables]);

  if (!isAuthChecked) {
    return (
      <div className="h-[100dvh] flex items-center justify-center bg-[#ECFDF5] text-[#52746A] text-[16px] font-medium">
        Restoring session...
      </div>
    );
  }

  if (!isAuthenticated) return <Auth onLogin={handleLogin} />;

  return (
    // FIX 1: Changed h-screen to h-[100dvh] for proper mobile browser height.
    // Emerald-canvas POS shell (#ECFDF5).
    <div className="flex h-[100dvh] w-screen bg-[#ECFDF5] text-[#0B1715] overflow-hidden relative font-sans">
      <Sidebar
        currentView={view}
        isOwner={isOwner}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onLogout={handleLogout}
        onNavigate={navigateTo}
        onChangePin={() => setIsChangePinModalOpen(true)}
        onOpenBluetooth={() => setIsBluetoothModalOpen(true)}
      />

      {/* FIX 2: Added min-w-0 and min-h-0 to prevent flexbox children from breaking layout boundaries */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden">
        <PWAInstallPrompt variant="offline" />

        {/* Mobile Header */}
        <header className="lg:hidden bg-[#D1FAE5] border-b border-[#A7F3D0] px-5 py-4 flex items-center justify-between shrink-0 z-10">
          <button
            onClick={() => setIsSidebarOpen(true)}
            aria-label="Open navigation menu"
            className="p-2 -ml-2 hover:bg-[#ECFDF5] rounded-full text-[#0B1715] transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <span className="font-bold text-[#0B1715] text-[18px] tracking-tight">Eat & Park</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsBluetoothModalOpen(true)}
              aria-label="Configure Bluetooth printer"
              className={`p-2 rounded-full border transition-colors ${
                printerState.isConnected
                  ? 'bg-[#ECFDF5] border-[#6EE7B7] text-[#064E3B]'
                  : 'bg-[#D1FAE5] border-[#A7F3D0] text-[#52746A]'
              }`}
              title="Bluetooth Thermal Printer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 7l10 10-5 5V2l5 5L7 17" />
              </svg>
            </button>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-bold ${isOwner ? 'bg-[#0B1715] text-[#06B6D4]' : 'bg-[#064E3B] text-[#ECFDF5]'}`}>
              {isOwner ? 'AD' : 'ST'}
            </div>
          </div>
        </header>

        {/* Main Content Area Wrapper */}
        <main className="flex-1 flex flex-col p-4 sm:p-6 lg:p-8 min-h-0 overflow-hidden">

          {/* Desktop Header */}
          <header className="hidden lg:flex mb-8 justify-between items-center shrink-0">
            <div>
              <h1 className="text-[32px] font-bold text-[#0B1715] tracking-tight leading-tight">Eat & Park POS</h1>
              <p className="text-[#52746A] text-[14px] font-medium mt-1">Terminal #01 • {view.charAt(0).toUpperCase() + view.slice(1).replace('-', ' ')}</p>
            </div>
            <button
              onClick={() => setIsBluetoothModalOpen(true)}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-full border text-[13px] font-semibold transition-all shadow-sm ${
                printerState.isConnected
                  ? 'bg-[#ECFDF5] text-[#064E3B] border-[#A7F3D0] hover:bg-[#D1FAE5]'
                  : 'bg-[#D1FAE5] text-[#52746A] border-[#A7F3D0] hover:bg-[#ECFDF5]'
              }`}
            >
              <svg className={`w-4 h-4 ${printerState.isConnected ? 'text-[#064E3B]' : 'text-[#52746A]'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 7l10 10-5 5V2l5 5L7 17" />
              </svg>
              <span>{printerState.isConnected ? printerState.deviceName || 'Thermal Printer' : 'Bluetooth Printer'}</span>
              <span className={`w-2 h-2 rounded-full ${printerState.isConnected ? 'bg-[#06B6D4] animate-pulse' : 'bg-[#52746A]'}`}></span>
            </button>
          </header>

          {/* View Routing - isLoading guard prevents race condition where tables render before menu items */}
          {dataError && (
            <div
              role="alert"
              className="mb-4 shrink-0 bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] px-4 py-3 rounded-xl flex flex-wrap items-center justify-between gap-3 text-[13px] font-medium"
            >
              <span>{dataError}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSyncTick((k) => k + 1)}
                  className="bg-[#0B1715] hover:bg-[#172A25] text-[#ECFDF5] px-4 py-1.5 rounded-full text-[12px] font-semibold transition-colors"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={() => setDataError(null)}
                  aria-label="Dismiss error banner"
                  className="p-1 rounded-full text-[#92400E] hover:bg-[#FDE68A]/50 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
          )}

          <div className="flex-1 min-h-0 relative">
            {isLoading ? (
              <div className="h-full flex items-center justify-center bg-[#ECFDF5]">
                <p className="text-[#52746A] text-[16px] font-medium">Loading...</p>
              </div>
            ) : (
              <>
                {view === 'dashboard' && (
                  <div className="h-full overflow-y-auto pr-1">
                    <Dashboard
                      tables={tables}
                      onTableClick={handleTableClick}
                      menuItems={menuItems}
                      isOwner={isOwner}
                      onCreateTablesBatch={handleCreateTablesBatch}
                      onDeleteTable={handleDeleteTable}
                    />
                  </div>
                )}

                {view === 'checkout-map' && <div className="h-full overflow-y-auto pr-1"><CheckoutMap tables={tables} onSelectTable={(id) => { setSelectedTableId(id); setView('billing'); }} menuItems={menuItems} /></div>}

                {view === 'bill-registry' && <SalesHistory transactions={transactions} menuItems={menuItems} />}

                {view === 'admin-dashboard' && isOwner && (
                  <div className="h-full overflow-y-auto pr-1">
                    <React.Suspense
                      fallback={
                        <div className="h-full flex items-center justify-center bg-[#ECFDF5] text-[#52746A] text-[16px] font-medium">
                          Loading Admin Portal...
                        </div>
                      }
                    >
                      <AdminDashboard
                        transactions={transactions}
                        tables={tables}
                        menuItems={menuItems}
                        setMenuItems={setMenuItems}
                      />
                    </React.Suspense>
                  </div>
                )}

                {view === 'order' && selectedTable && <OrderModule table={selectedTable} onConfirmOrder={(items) => updateTableOrder(selectedTable.id, items)} onGenerateBill={() => { setView('billing'); }} onBack={() => { setSelectedTableId(null); setView('dashboard'); }} menuItems={menuItems} />}

                {view === 'billing' && selectedTable && <div className="h-full overflow-y-auto"><BillingModule table={selectedTable} token={token} onFinalize={finalizeTransaction} onBack={() => { void refreshTables(); setView('dashboard'); }} menuItems={menuItems} /></div>}
              </>
            )}
          </div>
        </main>
      </div>
      <PWAInstallPrompt variant="install" />
      {isChangePinModalOpen && (
        <ChangePinModal
          token={token || ''}
          onClose={() => setIsChangePinModalOpen(false)}
        />
      )}
      <BluetoothPrinterModal
        isOpen={isBluetoothModalOpen}
        onClose={() => setIsBluetoothModalOpen(false)}
      />
    </div>
  );
};

export default App;