import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Transaction, Table, TableStatus, MenuItem, MenuStatus } from '../types';
import SoldItemsLogs from './SoldItemsLogs';
import {
  fetchAllUsers,
  updateUser as apiUpdateUser,
  deleteUser as apiDeleteUser,
  updateMenuItemStatus,
  addMenuItemApi,
} from '../services/backendApi';
import { getLocalYMD, mapMenuItem } from '../utils/formatters';

interface BackendUser {
  _id: string;
  name: string;
  userId?: string;
  role: string;
  status: 'approved' | 'pending';
}

interface AdminDashboardProps {
  transactions: Transaction[];
  tables: Table[];
  menuItems: MenuItem[];
  setMenuItems: React.Dispatch<React.SetStateAction<MenuItem[]>>;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ 
  transactions, tables, menuItems, setMenuItems 
}) => {
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [isTableModalOpen, setIsTableModalOpen] = useState(false);
  const [isMenuModalOpen, setIsMenuModalOpen] = useState(false);
  const [isLogsOpen, setIsLogsOpen] = useState(false);

  // Staff state — fetched from backend
  const [staffMembers, setStaffMembers] = useState<BackendUser[]>([]);
  const [isStaffLoading, setIsStaffLoading] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);

  // Admin resetting a staff member's PIN state
  const [resetPinUser, setResetPinUser] = useState<BackendUser | null>(null);
  const [adminNewPin, setAdminNewPin] = useState('');
  const [adminConfirmPin, setAdminConfirmPin] = useState('');
  const [adminResetError, setAdminResetError] = useState<string | null>(null);
  const [adminResetSuccess, setAdminResetSuccess] = useState(false);
  const [isAdminResetSubmitting, setIsAdminResetSubmitting] = useState(false);
  const [adminToast, setAdminToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  const showAdminToast = (type: 'success' | 'error' | 'info', message: string) => {
    setAdminToast({ type, message });
    if (toastTimeoutRef.current !== null) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    toastTimeoutRef.current = window.setTimeout(() => {
      setAdminToast(null);
      toastTimeoutRef.current = null;
    }, 4000);
  };

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current !== null) {
        window.clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  const closeResetPinModal = () => {
    if (adminResetSuccess || isAdminResetSubmitting) return;
    setResetPinUser(null);
    setAdminNewPin('');
    setAdminConfirmPin('');
    setAdminResetError(null);
  };

  useEffect(() => {
    if (isLogsOpen) return;
    if (!resetPinUser && !isMenuModalOpen && !isStaffModalOpen && !isTableModalOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (resetPinUser) {
        closeResetPinModal();
      } else if (isMenuModalOpen) {
        setIsMenuModalOpen(false);
      } else if (isStaffModalOpen) {
        setIsStaffModalOpen(false);
      } else if (isTableModalOpen) {
        setIsTableModalOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLogsOpen, resetPinUser, isMenuModalOpen, isStaffModalOpen, isTableModalOpen, adminResetSuccess, isAdminResetSubmitting]);

  const [filterDate, setFilterDate] = useState(getLocalYMD(new Date()));
  

  const [activeMenuTab, setActiveMenuTab] = useState<MenuStatus>('current');
  const [menuSearchQuery, setMenuSearchQuery] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [newItemCategory, setNewItemCategory] = useState('');
  const [newItemIsVeg, setNewItemIsVeg] = useState(true);

  const todayYMD = getLocalYMD(new Date());
  const todayTransactions = transactions.filter(tx => getLocalYMD(tx.timestamp) === todayYMD);
  const totalRevenueToday = todayTransactions.reduce((acc, t) => acc + t.total, 0);
  const activeTablesCount = tables.filter(t => t.status !== TableStatus.AVAILABLE).length;
  
  let totalItemsSoldToday = todayTransactions.reduce((acc, t) => acc + t.items.reduce((sum, item) => sum + item.quantity, 0), 0);
  tables.forEach(t => { totalItemsSoldToday += t.currentOrder.reduce((acc, item) => acc + item.quantity, 0); });

  // Fetch staff when the modal opens
  useEffect(() => {
    if (!isStaffModalOpen) return;
    const token = localStorage.getItem('token');
    if (!token) return;
    setIsStaffLoading(true);
    setStaffError(null);
    fetchAllUsers(token)
      .then((users: BackendUser[]) => setStaffMembers(users))
      .catch(() => setStaffError('Failed to load staff. Please try again.'))
      .finally(() => setIsStaffLoading(false));
  }, [isStaffModalOpen]);

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    // Staff creation is handled via /auth/register — not directly from admin panel.
    showAdminToast('info', 'To add staff, ask them to register via the login screen. Then approve them here.');
  };

  const toggleStaffAccess = async (id: string, currentStatus: 'approved' | 'pending') => {
    const token = localStorage.getItem('token');
    if (!token) return;
    const newStatus = currentStatus === 'approved' ? 'pending' : 'approved';
    try {
      await apiUpdateUser(id, { status: newStatus }, token);
      setStaffMembers(prev =>
        prev.map(s => s._id === id ? { ...s, status: newStatus } : s)
      );
    } catch {
      showAdminToast('error', 'Failed to update staff access.');
    }
  };

  const deleteStaffMember = async (id: string, name: string) => {
    if (!window.confirm(`Delete account for ${name}?`)) return;
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      await apiDeleteUser(id, token);
      setStaffMembers(prev => prev.filter(s => s._id !== id));
    } catch {
      showAdminToast('error', 'Failed to delete staff member.');
    }
  };

  const handleAdminResetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPinUser) return;
    setAdminResetError(null);

    if (adminNewPin.length !== 4 || adminConfirmPin.length !== 4) {
      setAdminResetError('PIN must be exactly 4 digits.');
      return;
    }

    if (adminNewPin !== adminConfirmPin) {
      setAdminResetError('The PINs do not match.');
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) return;

    setIsAdminResetSubmitting(true);
    try {
      await apiUpdateUser(resetPinUser._id, { newPin: adminNewPin, confirmNewPin: adminConfirmPin }, token);
      setAdminResetSuccess(true);
      setTimeout(() => {
        setResetPinUser(null);
        setAdminNewPin('');
        setAdminConfirmPin('');
        setAdminResetSuccess(false);
      }, 1500);
    } catch (err: unknown) {
      setAdminResetError(err instanceof Error ? err.message : 'Failed to reset PIN. Please try again.');
    } finally {
      setIsAdminResetSubmitting(false);
    }
  };

  const handleMoveMenu = async (id: string, newStatus: MenuStatus) => {
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      await updateMenuItemStatus(id, newStatus, token);
      setMenuItems(prev => prev.map(item => item.id === id ? { ...item, status: newStatus } : item));
    } catch {
      showAdminToast('error', 'Failed to update menu item status.');
    }
  };

  const handleAddNewMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName || !newItemPrice || !newItemCategory) return;
    const token = localStorage.getItem('token');
    if (!token) return;
    const formData = new FormData();
    formData.append('name', newItemName);
    formData.append('price', newItemPrice);
    formData.append('category', newItemCategory);
    formData.append('isVeg', String(newItemIsVeg));
    formData.append('status', 'pending');
    formData.append('isAvailable', 'true');
    try {
      const created = await addMenuItemApi(formData, token);
      const createdId = String(created._id);
      await updateMenuItemStatus(createdId, 'pending', token);
      const newItem: MenuItem = {
        ...mapMenuItem(created),
        price: Number(created.price),
        status: 'pending',
      };
      setMenuItems(prev => [newItem, ...prev]);
      setNewItemName(''); setNewItemPrice(''); setNewItemCategory(''); setNewItemIsVeg(true);
      showAdminToast('success', 'Added to Pending list!');
    } catch {
      showAdminToast('error', 'Failed to add menu item. Ensure you are connected to the backend.');
    }
  };

  const pendingMenuItems = menuItems.filter(m => m.status === 'pending');
  const notSellingMenuItems = menuItems.filter(m => m.status === 'not_selling');
  const currentMenuItems = menuItems.filter(m => m.status === 'current');
  const searchedCurrentItems = currentMenuItems.filter(item => item.name.toLowerCase().includes(menuSearchQuery.toLowerCase()) || item.category.toLowerCase().includes(menuSearchQuery.toLowerCase()));
  const searchedCategories = Array.from(new Set(searchedCurrentItems.map(m => m.category)));

  const tableAnalytics = useMemo(() => {
    const isToday = filterDate === todayYMD;
    let dayTotalRevenue = 0;
    const stats = [...tables].sort((a, b) => a.id - b.id).map((liveTable) => {
        const tableId = liveTable.id;
        let collectedRev = 0, liveRev = 0, totalItems = 0;
        const itemsMap: Record<string, number> = {};
        const dayTxs = transactions.filter(tx => tx.tableId === tableId && getLocalYMD(tx.timestamp) === filterDate);
        
        dayTxs.forEach(tx => {
            collectedRev += tx.total; dayTotalRevenue += tx.total;
            tx.items.forEach(item => {
                totalItems += item.quantity;
                const menuInfo = menuItems.find(m => m.id === item.menuItemId);
                itemsMap[menuInfo?.name || 'Unknown'] = (itemsMap[menuInfo?.name || 'Unknown'] || 0) + item.quantity;
            });
        });

        if (isToday && liveTable.currentOrder.length > 0) {
            liveTable.currentOrder.forEach(item => {
                totalItems += item.quantity;
                const menuInfo = menuItems.find(m => m.id === item.menuItemId);
                itemsMap[menuInfo?.name || 'Unknown'] = (itemsMap[menuInfo?.name || 'Unknown'] || 0) + item.quantity;
                liveRev += (menuInfo?.price || 0) * item.quantity;
            });
        }
        return { tableId, collectedRev, liveRev, totalItems, itemsMap };
    });
    return { stats, dayTotalRevenue };
  }, [filterDate, transactions, tables, todayYMD, menuItems]);

  return (
    <div className="space-y-6 sm:space-y-8 pb-10">
      <div className="mb-2">
        <h2 className="text-[32px] font-bold text-[#0B1715] tracking-tight">Admin Portal</h2>
        <p className="text-[#52746A] text-[16px] mt-1">Management overview and system configuration.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[#064E3B] border border-[#047857] rounded-xl p-6 sm:p-8 text-[#ECFDF5] shadow-[0_4px_16px_rgba(0,0,0,0.12)]">
          <p className="text-[12px] font-bold text-[#A7F3D0] uppercase tracking-wide mb-2">Total Revenue Today</p>
          <p className="text-[36px] font-bold tracking-tight">₹{Math.round(totalRevenueToday)}</p>
        </div>
        <div className="bg-[#D1FAE5] rounded-xl p-6 sm:p-8 border border-[#A7F3D0] shadow-[0_4px_16px_rgba(0,0,0,0.04)]">
          <p className="text-[12px] font-bold text-[#52746A] uppercase tracking-wide mb-2">Active Tables</p>
          <p className="text-[36px] font-bold text-[#0B1715] tracking-tight">{activeTablesCount} <span className="text-[20px] text-[#52746A]">/ {tables.length}</span></p>
        </div>
        <div className="bg-[#D1FAE5] rounded-xl p-6 sm:p-8 border border-[#A7F3D0] shadow-[0_4px_16px_rgba(0,0,0,0.04)]">
          <p className="text-[12px] font-bold text-[#52746A] uppercase tracking-wide mb-2">Items Sold Today</p>
          <p className="text-[36px] font-bold text-[#0B1715] tracking-tight">{totalItemsSoldToday}</p>
        </div>
      </div>

      <div className="bg-[#D1FAE5] border border-[#A7F3D0] rounded-xl p-6 sm:p-8 shadow-[0_4px_16px_rgba(0,0,0,0.04)]">
         <h3 className="text-[20px] font-bold text-[#0B1715] mb-6">Quick Actions</h3>
         <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button onClick={() => setIsTableModalOpen(true)} className="h-14 sm:h-16 px-4 rounded-full bg-[#ECFDF5] hover:bg-[#A7F3D0]/50 border border-[#6EE7B7] text-[#0B1715] font-semibold transition-colors text-[15px] sm:text-[16px] flex items-center justify-center gap-2.5">
                <svg className="w-5 h-5 text-[#064E3B] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" /></svg>
                Orders From Tables
            </button>
            <button onClick={() => setIsMenuModalOpen(true)} className="h-14 sm:h-16 px-4 rounded-full bg-[#ECFDF5] hover:bg-[#A7F3D0]/50 border border-[#6EE7B7] text-[#0B1715] font-semibold transition-colors text-[15px] sm:text-[16px] flex items-center justify-center gap-2.5">
                <svg className="w-5 h-5 text-[#064E3B] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
                Manage Menu
            </button>
            <button onClick={() => setIsStaffModalOpen(true)} className="h-14 sm:h-16 px-4 rounded-full bg-[#ECFDF5] hover:bg-[#A7F3D0]/50 border border-[#6EE7B7] text-[#0B1715] font-semibold transition-colors text-[15px] sm:text-[16px] flex items-center justify-center gap-2.5">
                <svg className="w-5 h-5 text-[#064E3B] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                Staff Access
            </button>
            <button
              onClick={() => setIsLogsOpen(true)}
              className="h-14 sm:h-16 px-4 rounded-full bg-[#ECFDF5] hover:bg-[#A7F3D0]/50 border border-[#6EE7B7] text-[#0B1715] font-semibold transition-colors text-[15px] sm:text-[16px] flex items-center justify-center gap-2.5"
            >
                <svg className="w-5 h-5 text-[#064E3B] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" /></svg>
                Logs
            </button>
         </div>
      </div>

      {isLogsOpen && (
        <SoldItemsLogs
          transactions={transactions}
          menuItems={menuItems}
          onClose={() => setIsLogsOpen(false)}
        />
      )}

      {isMenuModalOpen && (
        <div
          onClick={() => setIsMenuModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="menu-config-title"
          className="fixed inset-0 bg-[#0B1715]/50 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#D1FAE5] border border-[#A7F3D0] rounded-2xl w-full max-w-6xl h-[90dvh] flex flex-col min-h-0 overflow-hidden shadow-2xl"
          >
            
            <div className="relative p-6 border-b border-[#A7F3D0] flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 bg-[#D1FAE5] shrink-0">
               <div className="pr-10 sm:pr-0">
                  <h3 id="menu-config-title" className="text-[24px] font-bold text-[#0B1715] tracking-tight">Menu Configuration</h3>
               </div>
               <button onClick={() => setIsMenuModalOpen(false)} aria-label="Close menu configuration" className="absolute top-6 right-6 sm:static shrink-0 w-10 h-10 bg-[#ECFDF5] border border-[#A7F3D0] rounded-full flex items-center justify-center text-[#0B1715] hover:bg-[#A7F3D0]/50 transition-colors">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
               </button>
            </div>

            <div className="bg-[#D1FAE5] pt-2 border-b border-[#A7F3D0] flex w-full shrink-0 px-2 sm:px-6">
                {(['current', 'pending', 'not_selling'] as MenuStatus[]).map((tab) => (
                    <button 
                        key={tab}
                        onClick={() => setActiveMenuTab(tab)}
                        className={`flex-1 pb-3 pt-2 font-bold transition-colors border-b-2 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 ${
                            activeMenuTab === tab ? 'border-[#06B6D4] text-[#0B1715]' : 'border-transparent text-[#52746A] hover:text-[#0B1715]'
                        }`}
                    >
                        <span className="text-[12px] sm:text-[14px]">
                            {tab === 'current' && 'Active'}
                            {tab === 'pending' && 'Pending'}
                            {tab === 'not_selling' && 'Inactive'}
                        </span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full ${activeMenuTab === tab ? 'bg-[#0B1715] text-[#ECFDF5]' : 'bg-[#ECFDF5] border border-[#A7F3D0] text-[#52746A]'}`}>
                            {menuItems.filter(m => m.status === tab).length}
                        </span>
                    </button>
                ))}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-6 bg-[#ECFDF5]">
                {activeMenuTab === 'current' && (
                    <div className="flex flex-col h-full min-h-0">
                        <div className="mb-6 shrink-0">
                            <input 
                                type="text" 
                                placeholder="Search dishes..." 
                                value={menuSearchQuery}
                                onChange={(e) => setMenuSearchQuery(e.target.value)}
                                className="w-full max-w-md h-12 px-4 bg-[#D1FAE5] border border-[#A7F3D0] rounded-lg font-medium text-[#0B1715] placeholder-[#52746A]/70 outline-none focus:border-[#06B6D4] focus:ring-1 focus:ring-[#06B6D4]"
                            />
                        </div>
                        <div className="space-y-6 flex-1">
                            {searchedCategories.map(category => (
                                <div key={category} className="bg-[#D1FAE5] p-6 rounded-xl border border-[#A7F3D0]">
                                    <h4 className="text-[20px] font-bold text-[#0B1715] mb-4">{category}</h4>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {searchedCurrentItems.filter(m => m.category === category).map(item => (
                                            <div key={item.id} className="p-4 bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl flex flex-col justify-between">
                                                <div className="flex justify-between items-start mb-4">
                                                    <div>
                                                        <p className="font-bold text-[#0B1715] text-[16px] flex items-center gap-2">
                                                            <span className={`w-2 h-2 rounded-full shrink-0 ${item.isVeg ? 'bg-green-600' : 'bg-red-600'}`}></span>
                                                            {item.name}
                                                        </p>
                                                        <p className="text-[18px] font-bold text-[#0B1715] mt-1">₹{item.price}</p>
                                                    </div>
                                                </div>
                                                <div className="flex gap-2">
                                                    <button onClick={() => handleMoveMenu(item.id, 'pending')} className="flex-1 py-2 bg-[#D1FAE5] hover:bg-[#A7F3D0]/60 border border-[#6EE7B7] text-[#0B1715] rounded-full text-[12px] font-medium transition-colors">Make Pending</button>
                                                    <button onClick={() => handleMoveMenu(item.id, 'not_selling')} className="flex-1 py-2 bg-[#D1FAE5] hover:bg-[#A7F3D0]/60 border border-[#6EE7B7] text-[#0B1715] rounded-full text-[12px] font-medium transition-colors">Stop Selling</button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {activeMenuTab === 'pending' && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        <div className="lg:col-span-1 bg-[#D1FAE5] p-6 rounded-xl border border-[#A7F3D0] h-fit">
                            <h4 className="text-[14px] font-bold text-[#0B1715] mb-4">Add Menu Item</h4>
                            <form onSubmit={handleAddNewMenuItem} className="space-y-4">
                                <input type="text" value={newItemName} onChange={e => setNewItemName(e.target.value)} required placeholder="Dish Name" className="w-full h-12 bg-[#ECFDF5] border border-[#A7F3D0] text-[#0B1715] placeholder-[#52746A]/70 rounded-lg px-4 text-[14px] outline-none focus:border-[#06B6D4]"/>
                                <div className="flex gap-4">
                                    <input type="number" value={newItemPrice} onChange={e => setNewItemPrice(e.target.value)} required placeholder="Price" className="w-full h-12 bg-[#ECFDF5] border border-[#A7F3D0] text-[#0B1715] placeholder-[#52746A]/70 rounded-lg px-4 text-[14px] outline-none focus:border-[#06B6D4]"/>
                                    <select value={newItemIsVeg ? 'veg' : 'nonveg'} onChange={e => setNewItemIsVeg(e.target.value === 'veg')} className="w-full h-12 bg-[#ECFDF5] border border-[#A7F3D0] text-[#0B1715] placeholder-[#52746A]/70 rounded-lg px-4 text-[14px] outline-none focus:border-[#06B6D4]">
                                        <option value="veg">Veg</option>
                                        <option value="nonveg">Non-Veg</option>
                                    </select>
                                </div>
                                <select value={newItemCategory} onChange={e => setNewItemCategory(e.target.value)} required className="w-full h-12 bg-[#ECFDF5] border border-[#A7F3D0] text-[#0B1715] placeholder-[#52746A]/70 rounded-lg px-4 text-[14px] outline-none focus:border-[#06B6D4]">
                                    <option value="">Select Category</option>
                                    <option value="MOMOS">Momos</option>
                                    <option value="NOODLES">Noodles</option>
                                    <option value="PAW BHAJI">Paw Bhaji</option>
                                    <option value="DOSA">Dosa</option>
                                    <option value="UTTAPAM">Uttapam</option>
                                    <option value="BEVERAGES">Beverages</option>
                                    <option value="SHAKE">Shake</option>
                                    <option value="BLOSSOM">Blossom</option>
                                    <option value="LASSI">Lassi</option>
                                    <option value="SOFT MOCKTAILS">Soft Mocktails</option>
                                    <option value="BEVERAGES & SHAKES">Beverages &amp; Shakes</option>
                                    <option value="DESERT">Desert</option>
                                    <option value="SOUP">Soup</option>
                                    <option value="CURDS & RAITA">Curds &amp; Raita</option>
                                    <option value="SALAD">Salad</option>
                                    <option value="PAPAD">Papad</option>
                                    <option value="VEG STARTER">Veg Starter</option>
                                    <option value="NON VEG STARTER">Non Veg Starter</option>
                                    <option value="EAT N PARK SPECIAL">Eat N Park Special</option>
                                    <option value="MAIN COURSE (VEG)">Main Course (Veg)</option>
                                    <option value="DAL">Dal</option>
                                    <option value="OIL FRIED CHICKEN">Oil Fried Chicken</option>
                                    <option value="MAIN COURSE CHICKEN">Main Course Chicken</option>
                                    <option value="MAIN COURSE MUTTON">Main Course Mutton</option>
                                    <option value="ROTI">Roti</option>
                                    <option value="RICE">Rice</option>
                                    <option value="BIRYANI">Biryani</option>
                                    <option value="SEA FOOD">Sea Food</option>
                                    <option value="DESSERT">Dessert</option>
                                </select>
                                <button type="submit" className="w-full h-12 bg-[#06B6D4] hover:bg-[#0891B2] text-[#0B1715] rounded-full font-bold text-[14px] mt-2 transition-colors">Add to Pending</button>
                            </form>
                        </div>
                        <div className="lg:col-span-2 space-y-4">
                            {pendingMenuItems.length === 0 ? (
                                <p className="text-[#52746A] text-[14px] font-medium py-10 text-center">No pending items.</p>
                            ) : (
                                pendingMenuItems.map(item => (
                                    <div key={item.id} className="bg-[#D1FAE5] p-4 border border-[#A7F3D0] rounded-xl flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                                        <div>
                                            <p className="font-bold text-[#0B1715] text-[16px]">{item.name}</p>
                                            <div className="flex items-center gap-3 mt-1">
                                                <p className="text-[14px] font-bold text-[#064E3B]">₹{item.price}</p>
                                                <p className="text-[12px] font-medium text-[#52746A] bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 rounded-md">{item.category}</p>
                                            </div>
                                        </div>
                                        <div className="flex gap-2">
                                            <button onClick={() => handleMoveMenu(item.id, 'current')} className="px-4 py-2 bg-[#0B1715] hover:bg-[#172A25] transition-colors text-[#ECFDF5] rounded-full text-[12px] font-medium">Publish</button>
                                            <button onClick={() => handleMoveMenu(item.id, 'not_selling')} className="px-4 py-2 bg-[#ECFDF5] hover:bg-[#A7F3D0]/50 border border-[#6EE7B7] transition-colors text-[#0B1715] rounded-full text-[12px] font-medium">Drop</button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}
                {activeMenuTab === 'not_selling' && (
                  <div className="space-y-4">
                    {notSellingMenuItems.length === 0 ? (
                        <p className="text-[#52746A] text-[14px] font-medium py-10 text-center">No inactive items.</p>
                    ) : (
                        notSellingMenuItems.map(item => (
                            <div key={item.id} className="bg-[#D1FAE5] p-4 border border-[#A7F3D0] rounded-xl flex flex-col sm:flex-row justify-between sm:items-center gap-4 opacity-75">
                                <div>
                                    <p className="font-bold text-[#52746A] line-through text-[16px]">{item.name}</p>
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={() => handleMoveMenu(item.id, 'current')} className="px-4 py-2 bg-[#0B1715] hover:bg-[#172A25] transition-colors text-[#ECFDF5] rounded-full text-[12px] font-medium">Republish</button>
                                </div>
                            </div>
                        ))
                    )}
                  </div>
                )}
            </div>
          </div>
        </div>
      )}

      {/* --- STAFF MANAGEMENT MODAL --- */}
      {isStaffModalOpen && (
        <div
          onClick={() => setIsStaffModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="staff-mgmt-title"
          className="fixed inset-0 bg-[#0B1715]/50 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#D1FAE5] border border-[#A7F3D0] rounded-2xl w-full max-w-4xl h-[90dvh] flex flex-col min-h-0 overflow-hidden shadow-2xl"
          >
            
            {/* STANDARDIZED HEADER */}
            <div className="relative p-6 border-b border-[#A7F3D0] flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 bg-[#D1FAE5] shrink-0">
               <div className="pr-10 sm:pr-0">
                 <h3 id="staff-mgmt-title" className="text-[24px] font-bold text-[#0B1715] tracking-tight">Staff Management</h3>
               </div>
               <button onClick={() => setIsStaffModalOpen(false)} aria-label="Close staff management" className="absolute top-6 right-6 sm:static shrink-0 w-10 h-10 bg-[#ECFDF5] border border-[#A7F3D0] rounded-full flex items-center justify-center text-[#0B1715] hover:bg-[#A7F3D0]/50 transition-colors">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
               </button>
            </div>

             <div className="flex-1 min-h-0 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-2 gap-8 bg-[#ECFDF5]">
               <div>
                 <h4 className="text-[14px] font-bold text-[#0B1715] mb-4">Active Directory</h4>
                 <div className="space-y-3">
                    {isStaffLoading ? (
                      <p className="text-[14px] font-medium text-[#52746A] py-4 text-center">Loading...</p>
                    ) : staffError ? (
                      <p className="text-[14px] font-medium text-[#0B1715] py-4 text-center">{staffError}</p>
                    ) : (
                      staffMembers.map(staff => (
                        <div key={staff._id} className="p-4 border border-[#A7F3D0] rounded-xl flex items-center justify-between bg-[#D1FAE5]">
                           <div>
                              <p className="font-bold text-[#0B1715] text-[16px]">{staff.name}</p>
                              <p className="text-[12px] text-[#52746A] mt-1">Role: {staff.role}</p>
                           </div>
                           <div className="flex items-center gap-2">
                               <button onClick={() => toggleStaffAccess(staff._id, staff.status)} className={`px-4 py-2 rounded-full text-[12px] font-bold transition-colors ${staff.status === 'approved' ? 'bg-[#064E3B] text-[#ECFDF5]' : 'bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]'}`}>
                                  {staff.status === 'approved' ? 'Active' : 'Revoked'}
                               </button>
                               <button 
                                 onClick={() => setResetPinUser(staff)} 
                                 title="Reset PIN"
                                 aria-label="Reset PIN"
                                 className="w-8 h-8 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#0B1715] hover:bg-[#A7F3D0]/50 flex items-center justify-center transition-colors"
                               >
                                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" /></svg>
                               </button>
                               <button
                                 onClick={() => deleteStaffMember(staff._id, staff.name)}
                                 title="Delete staff member"
                                 aria-label="Delete staff member"
                                 className="w-8 h-8 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#0B1715] hover:bg-[#A7F3D0]/50 flex items-center justify-center transition-colors"
                               >
                                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                               </button>
                           </div>
                        </div>
                      ))
                    )}
                 </div>
               </div>
               <div>
                 <div className="bg-[#D1FAE5] border border-[#A7F3D0] p-6 rounded-xl">
                    <h4 className="text-[14px] font-bold text-[#0B1715] mb-4">Create New Account</h4>
                    <form onSubmit={handleAddStaff} className="space-y-4">
                       <p className="text-[14px] text-[#52746A] leading-relaxed">Staff members can self-register from the login screen. Once registered, their account will appear here as <strong>Revoked</strong> until you activate it.</p>
                       <button type="submit" className="w-full h-12 bg-[#06B6D4] hover:bg-[#0891B2] transition-colors text-[#0B1715] rounded-full font-bold text-[14px]">Got it</button>
                    </form>
                 </div>
               </div>
            </div>
          </div>
        </div>
      )}

      {/* --- TABLE ANALYTICS MODAL --- */}
      {isTableModalOpen && (
        <div
          onClick={() => setIsTableModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="table-insights-title"
          className="fixed inset-0 bg-[#0B1715]/50 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#D1FAE5] border border-[#A7F3D0] rounded-2xl w-full max-w-6xl h-[90dvh] flex flex-col min-h-0 overflow-hidden shadow-2xl"
          >
            
            {/* STANDARDIZED HEADER */}
            <div className="relative p-6 border-b border-[#A7F3D0] flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 bg-[#D1FAE5] shrink-0">
               <div className="pr-10 sm:pr-0">
                  <h3 id="table-insights-title" className="text-[24px] font-bold text-[#0B1715] tracking-tight">Table Insights</h3>
               </div>
               <div className="flex gap-4 items-center">
                  <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} max={todayYMD} className="w-full sm:w-auto h-10 px-4 bg-[#ECFDF5] border border-[#A7F3D0] text-[#0B1715] focus:border-[#06B6D4] rounded-lg text-[14px] font-medium outline-none"/>
               </div>
               <button onClick={() => setIsTableModalOpen(false)} aria-label="Close table insights" className="absolute top-6 right-6 sm:static shrink-0 w-10 h-10 bg-[#ECFDF5] border border-[#A7F3D0] rounded-full flex items-center justify-center text-[#0B1715] hover:bg-[#A7F3D0]/50 transition-colors">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
               </button>
            </div>
            
            <div className="flex-1 min-h-0 overflow-y-auto p-6 bg-[#ECFDF5] pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
               <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {tableAnalytics.stats.map(stat => (
                      <div key={stat.tableId} className="bg-[#D1FAE5] rounded-xl p-6 border border-[#A7F3D0] flex flex-col">
                          <div className="flex justify-between items-start mb-6">
                              <h4 className="text-[20px] font-bold text-[#0B1715]">Table {stat.tableId}</h4>
                              <p className="text-[20px] font-bold text-[#0B1715]">{stat.totalItems} Items</p>
                          </div>
                          <div className="mb-6 space-y-2">
                              <div className="flex justify-between items-center">
                                  <p className="text-[12px] font-medium text-[#52746A] uppercase">Collected</p>
                                  <p className="font-bold text-[16px] text-[#0B1715]">₹{stat.collectedRev}</p>
                              </div>
                              {filterDate === todayYMD && stat.liveRev > 0 && (
                                  <div className="flex justify-between items-center">
                                      <p className="text-[12px] font-medium text-[#52746A] uppercase">Pending</p>
                                      <p className="font-bold text-[16px] text-[#0B1715]">₹{stat.liveRev}</p>
                                  </div>
                              )}
                          </div>
                          <div className="flex-1">
                              <p className="text-[12px] font-bold text-[#52746A] uppercase border-b border-[#A7F3D0] pb-2 mb-3">Itemized</p>
                              <div className="flex flex-wrap gap-2">
                                  {Object.entries(stat.itemsMap).map(([itemName, qty]) => (
                                      <div key={itemName} className="bg-[#ECFDF5] border border-[#A7F3D0] rounded px-2 py-1 flex items-center gap-2">
                                          <span className="text-[12px] font-medium text-[#0B1715]">{itemName}</span>
                                          <span className="text-[12px] font-bold text-[#52746A]">x{qty}</span>
                                      </div>
                                  ))}
                              </div>
                          </div>
                      </div>
                  ))}
               </div>
            </div>
          </div>
        </div>
      )}

      {/* --- ADMIN STAFF RESET PIN MODAL --- */}
      {resetPinUser && (
        <div
          onClick={closeResetPinModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-pin-title"
          className="fixed inset-0 bg-[#0B1715]/65 z-[110] flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#D1FAE5] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-[#A7F3D0] transform scale-100 transition-all duration-300"
          >
            
            {/* Modal Header */}
            <div className="relative p-6 border-b border-[#A7F3D0] bg-[#D1FAE5] flex items-center justify-between">
              <div>
                <h3 id="reset-pin-title" className="text-[20px] font-bold text-[#0B1715] tracking-tight">Reset Staff PIN</h3>
                <p className="text-[13px] text-[#52746A] mt-0.5">Reset security PIN for {resetPinUser.name}</p>
              </div>
              <button 
                type="button" 
                onClick={closeResetPinModal} 
                disabled={adminResetSuccess || isAdminResetSubmitting}
                aria-label="Close reset PIN modal"
                className="w-8 h-8 bg-[#ECFDF5] rounded-full flex items-center justify-center text-[#0B1715] hover:bg-[#A7F3D0]/50 transition-colors disabled:opacity-50"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6">
              {adminResetSuccess ? (
                <div className="flex flex-col items-center justify-center py-6 text-center space-y-4">
                  <div className="w-14 h-14 bg-[#ECFDF5] border border-[#A7F3D0] rounded-full flex items-center justify-center text-[#064E3B] animate-bounce">
                    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <div>
                    <h4 className="text-[18px] font-bold text-[#0B1715]">PIN Reset Successful!</h4>
                    <p className="text-[14px] text-[#52746A] mt-1">{resetPinUser.name}'s PIN has been updated.</p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleAdminResetPin} className="space-y-5">
                  {adminResetError && (
                    <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-[14px] font-medium flex items-start gap-2.5">
                      <svg className="w-5 h-5 shrink-0 text-red-500 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span>{adminResetError}</span>
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="text-[13px] font-bold text-[#0B1715] uppercase tracking-wider block">New 4-Digit PIN</label>
                    <input
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={adminNewPin}
                      onChange={(e) => {
                        const cleaned = e.target.value.replace(/\D/g, '');
                        if (cleaned.length <= 4) setAdminNewPin(cleaned);
                      }}
                      placeholder="••••"
                      maxLength={4}
                      required
                      autoFocus
                      className="w-full h-12 bg-[#ECFDF5] border border-[#A7F3D0] text-[#0B1715] focus:border-[#06B6D4] focus:ring-2 focus:ring-[#06B6D4]/25 rounded-xl px-4 text-[18px] font-mono tracking-widest text-center outline-none transition-colors"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[13px] font-bold text-[#0B1715] uppercase tracking-wider block">Confirm New PIN</label>
                    <input
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={adminConfirmPin}
                      onChange={(e) => {
                        const cleaned = e.target.value.replace(/\D/g, '');
                        if (cleaned.length <= 4) setAdminConfirmPin(cleaned);
                      }}
                      placeholder="••••"
                      maxLength={4}
                      required
                      className="w-full h-12 bg-[#ECFDF5] border border-[#A7F3D0] text-[#0B1715] focus:border-[#06B6D4] focus:ring-2 focus:ring-[#06B6D4]/25 rounded-xl px-4 text-[18px] font-mono tracking-widest text-center outline-none transition-colors"
                    />
                  </div>

                  <div className="pt-2 flex gap-3">
                    <button
                      type="button"
                      onClick={closeResetPinModal}
                      disabled={isAdminResetSubmitting}
                      className="flex-1 h-12 border border-[#A7F3D0] hover:bg-[#ECFDF5] text-[#52746A] hover:text-[#0B1715] rounded-full font-bold text-[14px] transition-colors disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isAdminResetSubmitting || adminNewPin.length !== 4 || adminConfirmPin.length !== 4}
                      className="flex-1 h-12 bg-[#06B6D4] hover:bg-[#0891B2] text-[#0B1715] rounded-full font-bold text-[14px] transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {isAdminResetSubmitting ? (
                        <>
                          <svg className="animate-spin h-5 w-5 text-[#0B1715]" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                          Resetting...
                        </>
                      ) : (
                        'Reset PIN'
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
      {adminToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-[120] max-w-md bg-[#0B1715] text-[#ECFDF5] border border-[#172A25] rounded-full px-5 py-3 shadow-2xl flex items-center gap-3 animate-fade-in"
        >
          <span
            aria-hidden="true"
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              adminToast.type === 'success'
                ? 'bg-[#10B981]'
                : adminToast.type === 'error'
                  ? 'bg-[#EF4444]'
                  : 'bg-[#06B6D4]'
            }`}
          />
          <span className="text-[13px] font-medium">{adminToast.message}</span>
          <button
            type="button"
            onClick={() => {
              if (toastTimeoutRef.current !== null) {
                window.clearTimeout(toastTimeoutRef.current);
                toastTimeoutRef.current = null;
              }
              setAdminToast(null);
            }}
            aria-label="Dismiss notification"
            className="ml-1 text-[#A7F3D0] hover:text-[#ECFDF5] transition-colors shrink-0"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;