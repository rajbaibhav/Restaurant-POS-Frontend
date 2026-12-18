import React, { useEffect, useState } from 'react';
import { Table, TableStatus, MenuItem } from '../types';
import { CreateTablesBatchPayload } from '../services/backendApi';

interface DashboardProps {
  tables: Table[];
  onTableClick: (id: number, action?: 'order' | 'bill') => void;
  menuItems: MenuItem[];
  isOwner?: boolean;
  onCreateTablesBatch?: (payload: CreateTablesBatchPayload) => Promise<void>;
  onDeleteTable?: (tableId: number) => Promise<void>;
}

const Dashboard: React.FC<DashboardProps> = ({
  tables,
  onTableClick,
  menuItems,
  isOwner = false,
  onCreateTablesBatch,
  onDeleteTable,
}) => {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [countInput, setCountInput] = useState('1');
  const [tableLabel, setTableLabel] = useState('');
  const [initialStatus, setInitialStatus] = useState<'AVAILABLE' | 'RESERVED'>('AVAILABLE');
  const [isSubmittingAdd, setIsSubmittingAdd] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [deletingTableId, setDeletingTableId] = useState<number | null>(null);
  const [floorError, setFloorError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAddModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmittingAdd) {
        setIsAddModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAddModalOpen, isSubmittingAdd]);

  const parsedCount = Number.parseInt(countInput, 10);
  const isCountValid = /^\d+$/.test(countInput.trim()) && parsedCount >= 1 && parsedCount <= 20;
  const maxTableId = tables.reduce((max, t) => Math.max(max, t.id), 0);
  const startTableId = maxTableId + 1;
  const endTableId = isCountValid ? maxTableId + parsedCount : startTableId;
  const rangePreview = isCountValid
    ? parsedCount === 1
      ? `Will add T${startTableId}`
      : `Will add T${startTableId} – T${endTableId}`
    : 'Enter a whole number between 1 and 20';

  const openAddModal = () => {
    setAddError(null);
    setFloorError(null);
    setIsAddModalOpen(true);
  };

  const closeAddModal = () => {
    if (isSubmittingAdd) return;
    setIsAddModalOpen(false);
  };

  const adjustCount = (delta: number) => {
    const base = isCountValid ? parsedCount : 1;
    const next = Math.min(20, Math.max(1, base + delta));
    setCountInput(String(next));
    if (addError) setAddError(null);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateTablesBatch) return;
    if (!isCountValid) {
      setAddError('Enter a whole number between 1 and 20.');
      return;
    }

    setAddError(null);
    setIsSubmittingAdd(true);
    const trimmedLabel = tableLabel.trim();
    try {
      await onCreateTablesBatch({
        count: parsedCount,
        status: initialStatus,
        ...(trimmedLabel ? { label: trimmedLabel } : {}),
      });
      setIsAddModalOpen(false);
      setCountInput('1');
      setTableLabel('');
      setInitialStatus('AVAILABLE');
    } catch (err: unknown) {
      setAddError(err instanceof Error ? err.message : 'Failed to create tables. Please try again.');
    } finally {
      setIsSubmittingAdd(false);
    }
  };

  const handleDeleteClick = async (tableId: number) => {
    if (!onDeleteTable) return;
    if (!window.confirm(`Delete Table ${tableId}?`)) return;
    setFloorError(null);
    setDeletingTableId(tableId);
    try {
      await onDeleteTable(tableId);
    } catch (err: unknown) {
      setFloorError(err instanceof Error ? err.message : `Failed to delete Table ${tableId}.`);
    } finally {
      setDeletingTableId(null);
    }
  };

  const getStatusConfig = (status: TableStatus) => {
    switch (status) {
      case TableStatus.AVAILABLE:
        return {
          badgeBg: 'bg-[#ECFDF5] border border-[#6EE7B7]',
          badgeText: 'text-[#064E3B]',
          label: 'Empty',
        };
      case TableStatus.OCCUPIED:
        return {
          badgeBg: 'bg-[#064E3B]',
          badgeText: 'text-[#ECFDF5]',
          label: 'Dining',
        };
      case TableStatus.PENDING_PAYMENT:
        return {
          badgeBg: 'bg-[#FEF3C7] border border-[#FDE68A]',
          badgeText: 'text-[#92400E]',
          label: 'Pending',
        };
      default:
        return { badgeBg: 'bg-[#172A25]', badgeText: 'text-[#ECFDF5]', label: 'Reserved' };
    }
  };

  const calculateTableTotal = (table: Table) => {
    return table.currentOrder.reduce((acc, orderItem) => {
      const menuInfo = menuItems.find(m => m.id === orderItem.menuItemId);
      return acc + (menuInfo?.price || 0) * orderItem.quantity;
    }, 0);
  };

  return (
    <div className="min-h-full flex flex-col pb-4 lg:pb-0">
      
      <div className="mb-4 sm:mb-6 shrink-0 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[24px] sm:text-[28px] font-bold text-[#0B1715] tracking-tight leading-none">Floor Plan</h2>
          <p className="text-[12px] sm:text-[14px] text-[#52746A] mt-1">Manage tables and active orders.</p>
        </div>
        {isOwner && onCreateTablesBatch && (
          <button
            type="button"
            onClick={openAddModal}
            className="shrink-0 h-10 px-4 bg-[#06B6D4] hover:bg-[#0891B2] text-[#0B1715] rounded-full font-bold text-[13px] flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
            </svg>
            <span>Add Table</span>
          </button>
        )}
      </div>

      {floorError && (
        <div
          role="alert"
          className="mb-4 shrink-0 bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] px-4 py-3 rounded-xl flex items-center justify-between gap-3 text-[13px] font-medium"
        >
          <span>{floorError}</span>
          <button
            type="button"
            onClick={() => setFloorError(null)}
            aria-label="Dismiss floor plan error"
            className="p-1 rounded-full text-[#92400E] hover:bg-[#FDE68A]/50 transition-colors shrink-0"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 flex-1 min-h-0 auto-rows-fr">
        {tables.map((table) => {
          const config = getStatusConfig(table.status);
          const total = calculateTableTotal(table);
          const itemsCount = table.currentOrder.reduce((sum, item) => sum + item.quantity, 0);
          
          return (
            <div
              key={table.id}
              className="bg-[#D1FAE5] rounded-xl border border-[#A7F3D0] shadow-[0_2px_8px_rgba(0,0,0,0.04)] hover:shadow-[0_4px_16px_rgba(0,0,0,0.12)] transition-shadow p-3 sm:p-4 flex flex-col h-full"
            >
              <div className="flex justify-between items-start gap-2 mb-2">
                <div className="min-w-0">
                  <span className="text-[18px] sm:text-[20px] font-bold text-[#0B1715] leading-none block">T{table.id}</span>
                  {table.label && (
                    <span className="text-[11px] font-medium text-[#52746A] mt-1 block truncate" title={table.label}>
                      {table.label}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`text-[10px] sm:text-[11px] font-bold px-2 py-1 rounded-full uppercase tracking-wide ${config.badgeBg} ${config.badgeText}`}>
                    {config.label}
                  </span>
                  {isOwner && onDeleteTable && table.id > 7 && table.currentOrder.length === 0 && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteClick(table.id)}
                      disabled={deletingTableId === table.id}
                      aria-label={`Delete Table ${table.id}`}
                      title={`Delete Table ${table.id}`}
                      className="w-7 h-7 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#0B1715] hover:bg-[#A7F3D0]/50 flex items-center justify-center transition-colors disabled:opacity-50"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
              
              <div className="flex-1 flex flex-col justify-center my-2">
                  {table.currentOrder.length === 0 ? (
                    <p className="text-[12px] text-[#52746A] font-medium leading-tight">
                      {table.status === TableStatus.RESERVED ? (table.id === 7 ? 'Reserved for VIP' : 'Reserved') : 'Ready for guests'}
                    </p>
                  ) : (
                    <div>
                      <p className="text-[20px] sm:text-[24px] font-bold text-[#0B1715] leading-none mb-1">₹{total}</p>
                      <p className="text-[11px] sm:text-[12px] font-medium text-[#52746A]">{itemsCount} items</p>
                    </div>
                  )}
              </div>

              <div className="flex gap-2 mt-auto shrink-0">
                 {table.currentOrder.length === 0 ? (
                   <button 
                     type="button"
                     onClick={() => onTableClick(table.id, 'order')}
                     className="w-full bg-[#0B1715] hover:bg-[#172A25] text-[#ECFDF5] h-9 sm:h-10 rounded-full font-medium text-[12px] sm:text-[13px] transition-colors"
                   >
                     Open Order
                   </button>
                 ) : (
                   <>
                     <button 
                       type="button"
                       onClick={() => onTableClick(table.id, 'order')}
                       className="flex-1 bg-[#ECFDF5] hover:bg-[#A7F3D0]/50 border border-[#6EE7B7] text-[#0B1715] h-9 sm:h-10 rounded-full font-medium text-[12px] sm:text-[13px] transition-colors"
                     >
                       Add
                     </button>
                     <button 
                       type="button"
                       onClick={() => onTableClick(table.id, 'bill')}
                       className="flex-1 bg-[#0B1715] hover:bg-[#172A25] text-[#ECFDF5] h-9 sm:h-10 rounded-full font-medium text-[12px] sm:text-[13px] transition-colors"
                     >
                       Pay
                     </button>
                   </>
                 )}
              </div>
            </div>
          );
        })}
      </div>

      {isAddModalOpen && (
        <div
          onClick={closeAddModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-table-modal-title"
          className="fixed inset-0 bg-[#0B1715]/65 z-[100] flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#D1FAE5] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-[#A7F3D0]"
          >
            <div className="relative p-6 border-b border-[#A7F3D0] bg-[#D1FAE5] flex items-center justify-between">
              <div>
                <h3 id="add-table-modal-title" className="text-[20px] font-bold text-[#0B1715] tracking-tight">Add Tables</h3>
                <p className="text-[13px] text-[#52746A] mt-0.5">Add 1 to 20 sequential floor tables</p>
              </div>
              <button
                type="button"
                onClick={closeAddModal}
                disabled={isSubmittingAdd}
                aria-label="Close add table modal"
                className="w-8 h-8 bg-[#ECFDF5] border border-[#A7F3D0] rounded-full flex items-center justify-center text-[#0B1715] hover:bg-[#A7F3D0]/50 transition-colors disabled:opacity-50"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleAddSubmit} noValidate className="p-6 space-y-5">
              {addError && (
                <div
                  role="alert"
                  className="p-3.5 bg-[#FEF3C7] border border-[#FDE68A] rounded-xl text-[#92400E] text-[13px] font-medium flex items-start gap-2"
                >
                  <svg className="w-4 h-4 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{addError}</span>
                </div>
              )}

              <div className="space-y-2">
                <label htmlFor="add-table-count" className="text-[13px] font-bold text-[#0B1715] uppercase tracking-wider block">
                  Number of Tables (1–20)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjustCount(-1)}
                    disabled={isSubmittingAdd || (isCountValid && parsedCount <= 1)}
                    aria-label="Decrease table count"
                    className="w-11 h-11 shrink-0 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#0B1715] font-bold text-[18px] hover:bg-[#A7F3D0]/50 transition-colors disabled:opacity-40"
                  >
                    -
                  </button>
                  <input
                    id="add-table-count"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={20}
                    value={countInput}
                    onChange={(e) => {
                      setCountInput(e.target.value);
                      if (addError) setAddError(null);
                    }}
                    disabled={isSubmittingAdd}
                    className="flex-1 h-11 bg-[#ECFDF5] border border-[#A7F3D0] text-[#0B1715] focus:border-[#06B6D4] focus:ring-2 focus:ring-[#06B6D4]/25 rounded-xl px-4 text-[16px] font-bold text-center outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => adjustCount(1)}
                    disabled={isSubmittingAdd || (isCountValid && parsedCount >= 20)}
                    aria-label="Increase table count"
                    className="w-11 h-11 shrink-0 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#0B1715] font-bold text-[18px] hover:bg-[#A7F3D0]/50 transition-colors disabled:opacity-40"
                  >
                    +
                  </button>
                </div>
                <div
                  aria-live="polite"
                  className={`px-3.5 py-2.5 rounded-xl border text-[13px] font-semibold ${
                    isCountValid
                      ? 'bg-[#ECFDF5] border-[#6EE7B7] text-[#064E3B]'
                      : 'bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]'
                  }`}
                >
                  {rangePreview}
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="add-table-label" className="text-[13px] font-bold text-[#0B1715] uppercase tracking-wider block">
                  Table Label (Optional)
                </label>
                <input
                  id="add-table-label"
                  type="text"
                  maxLength={40}
                  value={tableLabel}
                  onChange={(e) => {
                    setTableLabel(e.target.value);
                    if (addError) setAddError(null);
                  }}
                  disabled={isSubmittingAdd}
                  placeholder="e.g. Patio, Garden, VIP"
                  className="w-full h-11 bg-[#ECFDF5] border border-[#A7F3D0] text-[#0B1715] placeholder-[#52746A]/70 focus:border-[#06B6D4] focus:ring-2 focus:ring-[#06B6D4]/25 rounded-xl px-4 text-[14px] font-medium outline-none transition-colors"
                />
              </div>

              <div className="space-y-2">
                <span className="text-[13px] font-bold text-[#0B1715] uppercase tracking-wider block">
                  Initial Status
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(['AVAILABLE', 'RESERVED'] as const).map((statusOption) => {
                    const isSelected = initialStatus === statusOption;
                    return (
                      <button
                        key={statusOption}
                        type="button"
                        aria-pressed={isSelected}
                        disabled={isSubmittingAdd}
                        onClick={() => setInitialStatus(statusOption)}
                        className={`h-11 rounded-xl border text-[13px] font-bold transition-colors ${
                          isSelected
                            ? statusOption === 'AVAILABLE'
                              ? 'bg-[#064E3B] border-[#064E3B] text-[#ECFDF5]'
                              : 'bg-[#172A25] border-[#172A25] text-[#ECFDF5]'
                            : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#52746A] hover:text-[#0B1715]'
                        }`}
                      >
                        {statusOption === 'AVAILABLE' ? 'Available' : 'Reserved'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={closeAddModal}
                  disabled={isSubmittingAdd}
                  className="flex-1 h-12 bg-[#ECFDF5] border border-[#6EE7B7] hover:bg-[#A7F3D0]/50 text-[#0B1715] rounded-full font-bold text-[14px] transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAdd || !isCountValid}
                  className="flex-1 h-12 bg-[#06B6D4] hover:bg-[#0891B2] text-[#0B1715] rounded-full font-bold text-[14px] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {isSubmittingAdd
                    ? 'Adding...'
                    : isCountValid && parsedCount > 1
                      ? `Add ${parsedCount} Tables`
                      : 'Add Table'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;