import React from 'react';

interface SidebarProps {
  currentView: string;
  isOwner: boolean;
  isOpen: boolean;
  onClose: () => void;
  onLogout: () => void;
  onNavigate: (view: 'dashboard' | 'order' | 'billing' | 'checkout-map' | 'bill-registry' | 'admin-dashboard') => void;
  onChangePin: () => void;
  onOpenBluetooth?: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ currentView, isOwner, isOpen, onClose, onLogout, onNavigate, onChangePin, onOpenBluetooth }) => {
  return (
    <>
      <div 
        className={`fixed inset-0 bg-[#0B1715]/50 z-40 lg:hidden transition-opacity duration-200 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
      ></div>

      <aside className={`fixed lg:sticky top-0 left-0 h-[100dvh] w-[280px] bg-[#0B1715] text-[#ECFDF5] flex flex-col z-50 transition-transform duration-200 transform ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} border-r border-[#172A25]`}>
        
        <div className="h-20 flex items-center justify-between px-6 shrink-0">
          <span className="font-bold text-[24px] tracking-tight text-[#ECFDF5]">Eat & Park</span>
          <button onClick={onClose} className="lg:hidden p-2 text-[#A7F3D0] rounded-full hover:bg-[#172A25] hover:text-[#ECFDF5]">
             <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        
        <nav className="flex-1 min-h-0 py-4 px-4 space-y-1 overflow-y-auto">
          <button onClick={() => onNavigate('dashboard')} className={`w-full flex items-center gap-4 px-5 py-3.5 rounded-full transition-colors text-[16px] ${currentView === 'dashboard' ? 'bg-[#06B6D4] text-[#0B1715] font-bold' : 'text-[#A7F3D0] font-medium hover:bg-[#172A25] hover:text-[#ECFDF5]'}`}>
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" /></svg>
            Floor Plan
          </button>

          <div className="pt-6 pb-2 px-5 text-[12px] font-bold text-[#52746A] uppercase tracking-wide">Operations</div>
          <button disabled={currentView !== 'order'} className={`w-full flex items-center gap-4 px-5 py-3.5 rounded-full text-[16px] ${currentView === 'order' ? 'bg-[#06B6D4] text-[#0B1715] font-bold' : 'text-[#52746A] font-medium cursor-not-allowed'}`}>
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 7h6m-6 4h4" /></svg>
            Active Order
          </button>

          <button onClick={() => onNavigate('checkout-map')} className={`w-full flex items-center gap-4 px-5 py-3.5 rounded-full transition-colors text-[16px] ${currentView === 'checkout-map' || currentView === 'billing' ? 'bg-[#06B6D4] text-[#0B1715] font-bold' : 'text-[#A7F3D0] font-medium hover:bg-[#172A25] hover:text-[#ECFDF5]'}`}>
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
            Checkout
          </button>

          <button onClick={() => onNavigate('bill-registry')} className={`w-full flex items-center gap-4 px-5 py-3.5 rounded-full transition-colors text-[16px] ${currentView === 'bill-registry' ? 'bg-[#06B6D4] text-[#0B1715] font-bold' : 'text-[#A7F3D0] font-medium hover:bg-[#172A25] hover:text-[#ECFDF5]'}`}>
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
            Registry
          </button>

          {onOpenBluetooth && (
            <button 
              onClick={onOpenBluetooth} 
              className="w-full flex items-center justify-between px-5 py-3.5 rounded-full transition-colors text-[16px] font-medium text-[#A7F3D0] hover:bg-[#172A25] hover:text-[#ECFDF5]"
            >
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5 shrink-0 text-[#06B6D4]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 7l10 10-5 5V2l5 5L7 17" />
                </svg>
                <span>BT Printer</span>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#172A25] text-[#06B6D4] border border-[#06B6D4]/30">80mm</span>
            </button>
          )}

          {isOwner && (
            <>
              <div className="pt-6 pb-2 px-5 text-[12px] font-bold text-[#52746A] uppercase tracking-wide">Management</div>
              <button onClick={() => onNavigate('admin-dashboard')} className={`w-full flex items-center gap-4 px-5 py-3.5 rounded-full transition-colors text-[16px] ${currentView === 'admin-dashboard' ? 'bg-[#06B6D4] text-[#0B1715] font-bold' : 'text-[#A7F3D0] font-medium hover:bg-[#172A25] hover:text-[#ECFDF5]'}`}>
                <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                Admin Portal
              </button>
            </>
          )}
        </nav>

        <div className="p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] bg-[#172A25] border-t border-[#064E3B]/40 text-[#ECFDF5] shrink-0">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-full bg-[#064E3B] flex items-center justify-center text-[14px] font-bold text-[#06B6D4]">
              {isOwner ? 'AD' : 'ST'}
            </div>
            <div>
              <p className="text-[16px] font-bold leading-tight">{isOwner ? 'Admin' : 'Staff'}</p>
              <p className="text-[14px] text-[#A7F3D0]/70">Active Session</p>
            </div>
          </div>
          <button onClick={onChangePin} className="w-full flex items-center justify-center gap-2 py-2 mb-3 bg-[#0B1715] hover:bg-[#064E3B] text-[#ECFDF5] border border-[#064E3B] rounded-full font-semibold text-[14px] transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            Change PIN
          </button>
          <button onClick={onLogout} className="w-full flex items-center justify-center py-3 bg-[#ECFDF5]/10 hover:bg-[#ECFDF5]/20 text-[#ECFDF5] border border-[#ECFDF5]/15 rounded-full font-bold text-[16px] transition-colors">
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;