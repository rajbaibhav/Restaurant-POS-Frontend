import React, { useState } from 'react';
import { Table, OrderItem, MenuItem } from '../types';

interface OrderModuleProps {
  table: Table;
  onConfirmOrder: (items: OrderItem[]) => Promise<void>;
  onGenerateBill: () => void;
  onBack: () => void;
  menuItems: MenuItem[];
}

const OrderModule: React.FC<OrderModuleProps> = ({ table, onConfirmOrder, onGenerateBill, onBack, menuItems }) => {
  const [filter, setFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [dietaryFilter, setDietaryFilter] = useState<'All' | 'Veg' | 'Non-Veg'>('All');
  
  const [draftOrder, setDraftOrder] = useState<OrderItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [failedImgIds, setFailedImgIds] = useState<Set<string>>(() => new Set());

  const handleImgError = (id: string) => setFailedImgIds(prev => {
    const next = new Set(prev);
    next.add(id);
    return next;
  });

  const activeMenuItems = menuItems.filter(m => m.status === 'current');
  const categories = ['All', ...Array.from(new Set(activeMenuItems.map(item => item.category)))];
  
  let filteredMenu = activeMenuItems;
  
  if (filter !== 'All') {
      filteredMenu = filteredMenu.filter(item => item.category === filter);
  }
  if (searchQuery.trim() !== '') {
      filteredMenu = filteredMenu.filter(item => item.name.toLowerCase().includes(searchQuery.toLowerCase()));
  }
  if (dietaryFilter === 'Veg') {
      filteredMenu = filteredMenu.filter(item => item.isVeg);
  } else if (dietaryFilter === 'Non-Veg') {
      filteredMenu = filteredMenu.filter(item => !item.isVeg);
  }

  const getItemQuantity = (itemId: string) => draftOrder.find(o => o.menuItemId === itemId)?.quantity || 0;
  const getExistingQuantity = (itemId: string) => table.currentOrder.find(o => o.menuItemId === itemId)?.quantity || 0;

  const handleUpdateQty = (itemId: string, delta: number) => {
    setSubmitError(null);
    setDraftOrder((prev) => {
      const existing = prev.find((o) => o.menuItemId === itemId);
      if (existing) {
        const newQty = Math.max(0, existing.quantity + delta);
        return newQty === 0
          ? prev.filter((o) => o.menuItemId !== itemId)
          : prev.map((o) => (o.menuItemId === itemId ? { ...o, quantity: newQty } : o));
      }
      if (delta > 0) {
        return [...prev, { menuItemId: itemId, quantity: 1 }];
      }
      return prev;
    });
  };

  const handleConfirm = async () => {
    if (draftOrder.length === 0 || isProcessing) return;
    setSubmitError(null);
    setIsProcessing(true);
    try {
      await onConfirmOrder(draftOrder);
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to send order. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const runningTotal = draftOrder.reduce((acc, orderItem) => {
    const menuInfo = menuItems.find(m => m.id === orderItem.menuItemId);
    return acc + (menuInfo?.price || 0) * orderItem.quantity;
  }, 0);

  return (
    <div className="flex flex-col lg:flex-row h-full gap-6 lg:gap-8 bg-[#ECFDF5] pb-24 lg:pb-0">
      
      <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#ECFDF5]">
        
        <div className="flex items-center gap-4 mb-4 sm:mb-6 shrink-0">
          <button onClick={onBack} aria-label="Back to Floor Plan" className="w-10 h-10 bg-[#D1FAE5] hover:bg-[#A7F3D0]/60 border border-[#A7F3D0] rounded-full flex items-center justify-center text-[#0B1715] transition-colors shrink-0">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
          </button>
          <div>
            <h2 className="text-[24px] sm:text-[32px] font-bold text-[#0B1715] leading-none tracking-tight">Table {table.id}</h2>
            <p className="text-[12px] sm:text-[14px] text-[#52746A] mt-1">Add items to order</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-4 shrink-0">
          <div className="relative flex-1">
             <input 
               type="text" 
               placeholder="Search menu..." 
               value={searchQuery}
               onChange={e => setSearchQuery(e.target.value)}
               className="w-full h-12 bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg pl-10 pr-4 text-[14px] font-medium text-[#0B1715] placeholder-[#52746A]/60 focus:outline-none focus:border-[#06B6D4] focus:ring-1 focus:ring-[#06B6D4] transition-shadow"
             />
             <svg className="w-5 h-5 absolute left-3 top-3.5 text-[#52746A]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
             </svg>
          </div>
          <div className="flex bg-[#ECFDF5] border border-[#A7F3D0] p-1 rounded-full shrink-0 self-start sm:self-auto w-full sm:w-auto">
            {(['All', 'Veg', 'Non-Veg'] as const).map(d => (
              <button
                key={d}
                onClick={() => setDietaryFilter(d)}
                className={`flex-1 sm:flex-none px-3 py-2 sm:px-5 text-[12px] font-bold rounded-full transition-colors ${
                  dietaryFilter === d 
                  ? 'bg-[#06B6D4] text-[#0B1715] shadow-sm' 
                  : 'text-[#52746A] hover:text-[#0B1715]'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar mb-4 pb-2 shrink-0">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className={`px-4 py-2 sm:py-2.5 rounded-full text-[12px] sm:text-[14px] transition-colors whitespace-nowrap shrink-0 ${
                filter === cat 
                ? 'bg-[#06B6D4] text-[#0B1715] font-bold' 
                : 'bg-[#D1FAE5] border border-[#A7F3D0] text-[#0B1715] hover:bg-[#A7F3D0]/50 font-medium'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto pr-1 sm:pr-2 min-h-0">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6 auto-rows-max pb-8">
            {filteredMenu.length === 0 ? (
                <div className="col-span-full py-10 text-center">
                    <p className="text-[14px] font-bold text-[#52746A]">No dishes found.</p>
                    <p className="text-[12px] text-[#52746A] mt-1">Try adjusting your search or filters.</p>
                </div>
            ) : (
                filteredMenu.map(item => {
                  const qty = getItemQuantity(item.id);
                  const existingQty = getExistingQuantity(item.id);
                  
                  return (
                    <div key={item.id} className="group bg-[#D1FAE5] rounded-xl shadow-[0_2px_8px_rgba(0,0,0,0.04)] overflow-hidden flex flex-col border border-[#A7F3D0]">
                      <div className="relative h-28 sm:h-40 bg-[#ECFDF5] shrink-0 overflow-hidden">
                        {!item.image || failedImgIds.has(item.id) ? (
                          <div className="h-full w-full flex items-center justify-center bg-[#ECFDF5] text-[#52746A]/60">
                            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                          </div>
                        ) : (
                          <img src={item.image} alt={item.name} onError={() => handleImgError(item.id)} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                        )}
                        <div className="absolute top-2 left-2 sm:top-3 sm:left-3 bg-[#ECFDF5]/95 border border-[#A7F3D0] px-1.5 py-0.5 sm:px-2 sm:py-1 rounded text-[10px] sm:text-[12px] font-bold text-[#0B1715]">
                          ₹{item.price}
                        </div>
                        {existingQty > 0 && (
                          <div className="absolute top-2 right-2 sm:top-3 sm:right-3 bg-[#064E3B] text-[#ECFDF5] px-1.5 py-0.5 sm:px-2 sm:py-1 rounded text-[9px] sm:text-[10px] font-bold tracking-wide">
                            {existingQty} SENT
                          </div>
                        )}
                      </div>
                      
                      <div className="p-2.5 sm:p-4 flex flex-col flex-1">
                        <div className="flex items-start justify-between gap-1.5 sm:gap-2 mb-3">
                          <h4 className="font-bold text-[#0B1715] text-[13px] sm:text-[16px] leading-tight line-clamp-2">{item.name}</h4>
                          <span role="img" aria-label={item.isVeg ? 'Vegetarian' : 'Non-vegetarian'} className={`w-1.5 h-1.5 sm:w-2 sm:h-2 shrink-0 rounded-full mt-1 sm:mt-1.5 ${item.isVeg ? 'bg-green-600' : 'bg-red-600'}`}></span>
                        </div>
                        
                        <div className="mt-auto">
                          {qty === 0 ? (
                            <button 
                              onClick={() => handleUpdateQty(item.id, 1)}
                              className="w-full py-1.5 sm:py-2 bg-[#ECFDF5] hover:bg-[#A7F3D0]/50 border border-[#6EE7B7] text-[#0B1715] rounded-full font-bold text-[12px] sm:text-[14px] transition-colors"
                            >
                              Add
                            </button>
                          ) : (
                            <div className="flex items-center justify-between bg-[#06B6D4] rounded-full p-0.5 sm:p-1">
                              <button onClick={() => handleUpdateQty(item.id, -1)} aria-label={`Decrease quantity of ${item.name}`} className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center bg-[#0B1715] hover:bg-[#172A25] rounded-full text-[#ECFDF5] font-bold transition-colors">-</button>
                              <span className="text-[#0B1715] font-bold text-[12px] sm:text-[14px] px-1 sm:px-2">{qty}</span>
                              <button onClick={() => handleUpdateQty(item.id, 1)} aria-label={`Increase quantity of ${item.name}`} className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center bg-[#ECFDF5] hover:bg-[#D1FAE5] rounded-full text-[#0B1715] font-bold transition-colors">+</button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>
      </div>

      <div className={`fixed inset-0 lg:relative lg:inset-auto lg:w-[360px] lg:shrink-0 z-50 lg:z-10 flex flex-col justify-end bg-[#0B1715]/40 lg:bg-transparent transition-opacity duration-300 ${isCartOpen ? 'opacity-100' : 'opacity-0 pointer-events-none lg:opacity-100 lg:pointer-events-auto'}`} onClick={() => setIsCartOpen(false)}>
        <div 
          className={`w-full h-full bg-[#D1FAE5] rounded-t-2xl lg:rounded-xl shadow-[0_-4px_24px_rgba(0,0,0,0.12)] lg:shadow-[0_4px_16px_rgba(0,0,0,0.12)] border border-[#A7F3D0] flex flex-col transition-transform duration-300 max-h-[85vh] lg:max-h-full overflow-hidden ${isCartOpen ? 'translate-y-0' : 'translate-y-full lg:translate-y-0'}`}
          onClick={e => e.stopPropagation()}
        >
          <div className="p-6 border-b border-[#A7F3D0] flex items-center justify-between shrink-0">
            <h3 className="font-bold text-[#0B1715] text-[20px]">Order Queue</h3>
            <button onClick={() => setIsCartOpen(false)} aria-label="Close order queue" className="lg:hidden p-2 bg-[#ECFDF5] border border-[#A7F3D0] rounded-full text-[#0B1715]">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 min-h-0">
            {draftOrder.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center opacity-50">
                <p className="text-[16px] text-[#52746A] font-medium">No items queued</p>
                <p className="text-[14px] text-[#52746A] mt-1">Select items from the menu to add to table</p>
              </div>
            ) : (
              <div className="space-y-6">
                {draftOrder.map(item => {
                  const menuInfo = menuItems.find(m => m.id === item.menuItemId);
                  return (
                    <div key={item.menuItemId} className="flex justify-between items-start gap-4">
                      <div className="flex-1">
                        <p className="font-medium text-[#0B1715] text-[16px] leading-tight">{menuInfo?.name}</p>
                        <p className="text-[14px] text-[#52746A] mt-1">{item.quantity} × ₹{menuInfo?.price}</p>
                      </div>
                      <p className="font-bold text-[#0B1715] text-[16px]">₹{(menuInfo?.price || 0) * item.quantity}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="p-6 pb-12 lg:pb-6 border-t border-[#A7F3D0] bg-[#D1FAE5] shrink-0">
            <div className="flex justify-between items-center mb-6">
              <span className="text-[16px] text-[#52746A] font-medium">Subtotal</span>
              <span className="text-[24px] font-bold text-[#0B1715]">₹{runningTotal}</span>
            </div>
            
            {submitError && (
              <div
                role="alert"
                className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[13px] font-medium rounded-xl p-3 mb-3"
              >
                {submitError}
              </div>
            )}

            <div className="space-y-3">
              <button 
                disabled={draftOrder.length === 0 || isProcessing}
                onClick={handleConfirm}
                className="w-full bg-[#06B6D4] hover:bg-[#0891B2] disabled:opacity-50 text-[#0B1715] font-bold py-4 rounded-full text-[16px] transition-colors flex items-center justify-center"
              >
                {isProcessing ? "Processing..." : "Send to Kitchen"}
              </button>
              
              {table.currentOrder.length > 0 && (
                <button 
                  onClick={onGenerateBill} 
                  className="w-full bg-[#ECFDF5] hover:bg-[#A7F3D0]/50 border border-[#6EE7B7] text-[#0B1715] font-medium py-4 rounded-full text-[16px] transition-colors"
                >
                  View Bill
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
      
      <div className="fixed bottom-0 left-0 right-0 p-4 pb-8 lg:pb-4 bg-[#D1FAE5] border-t border-[#A7F3D0] lg:hidden z-40 shadow-[0_-4px_16px_rgba(0,0,0,0.05)]">
        <button 
          onClick={() => setIsCartOpen(true)} 
          className="w-full bg-[#06B6D4] hover:bg-[#0891B2] text-[#0B1715] font-bold h-14 rounded-full px-6 flex items-center justify-between transition-colors"
        >
          <span className="font-bold text-[16px]">Review Queue ({draftOrder.length})</span>
          <span className="font-bold text-[18px]">₹{runningTotal}</span>
        </button>
      </div>
    </div>
  );
};

export default OrderModule;