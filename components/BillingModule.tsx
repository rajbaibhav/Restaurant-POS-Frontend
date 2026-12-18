import React, { useState, useRef, useEffect } from 'react';
import { Table, Transaction, MenuItem } from '../types';
import { exportBillPdf } from '../utils/pdfExport';
import { resolveBillToName } from '../utils/formatters';
import { fetchRunningBill } from '../services/backendApi';
import { bluetoothPrinter, PrinterState, ReceiptData } from '../services/bluetoothPrinter';
import BluetoothPrinterModal from './BluetoothPrinterModal';
import ReceiptPreviewModal from './ReceiptPreviewModal';

interface BillingModuleProps {
  table: Table;
  onFinalize: (transaction: Transaction) => Promise<void>;
  onBack: () => void;
  menuItems: MenuItem[];
  token?: string | null;
}

const SlideToConfirm: React.FC<{ onConfirm: () => void; disabled: boolean }> = ({ onConfirm, disabled }) => {
  const [sliderPos, setSliderPos] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const sliderPosRef = useRef(0);
  const isDraggingRef = useRef(false);
  const onConfirmRef = useRef(onConfirm);
  const disabledRef = useRef(disabled);

  useEffect(() => {
    onConfirmRef.current = onConfirm;
  }, [onConfirm]);

  useEffect(() => {
    disabledRef.current = disabled;
    if (!disabled && !isDraggingRef.current) {
      sliderPosRef.current = 0;
      setSliderPos(0);
    }
  }, [disabled]);

  const handleStart = () => {
    if (disabledRef.current) return;
    isDraggingRef.current = true;
    setIsDragging(true);
  };

  useEffect(() => {
    if (!isDragging) return;

    const handleMove = (clientX: number) => {
      if (!isDraggingRef.current || !containerRef.current || disabledRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const thumbWidth = 56;
      const maxPath = Math.max(0, rect.width - thumbWidth - 8);
      const currentPos = Math.max(0, Math.min(clientX - rect.left - thumbWidth / 2, maxPath));

      sliderPosRef.current = currentPos;
      setSliderPos(currentPos);

      if (maxPath > 0 && currentPos >= maxPath * 0.98) {
        isDraggingRef.current = false;
        setIsDragging(false);
        sliderPosRef.current = maxPath;
        setSliderPos(maxPath);
        onConfirmRef.current();
      }
    };

    const handleEnd = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsDragging(false);
      const width = containerRef.current?.getBoundingClientRect().width || 0;
      if (sliderPosRef.current < width * 0.8) {
        sliderPosRef.current = 0;
        setSliderPos(0);
      }
    };

    const mouseMove = (e: MouseEvent) => handleMove(e.clientX);
    const touchMove = (e: TouchEvent) => {
      if (e.touches.length === 0) return;
      handleMove(e.touches[0].clientX);
    };

    window.addEventListener('mousemove', mouseMove);
    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('touchmove', touchMove);
    window.addEventListener('touchend', handleEnd);
    window.addEventListener('touchcancel', handleEnd);
    return () => {
      window.removeEventListener('mousemove', mouseMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', touchMove);
      window.removeEventListener('touchend', handleEnd);
      window.removeEventListener('touchcancel', handleEnd);
    };
  }, [isDragging]);

  const maxPath = containerRef.current
    ? Math.max(0, containerRef.current.getBoundingClientRect().width - 56 - 8)
    : 0;
  const progressPct = maxPath > 0 ? Math.min(100, Math.round((sliderPos / maxPath) * 100)) : 0;

  return (
    <div
      ref={containerRef}
      className={`relative h-16 bg-[#ECFDF5] border border-[#A7F3D0] rounded-full overflow-hidden flex items-center p-1 transition-opacity ${disabled ? 'opacity-50' : 'opacity-100'}`}
    >
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <span className="text-[12px] font-bold uppercase tracking-widest text-[#52746A]">
          Slide to Settle
        </span>
      </div>
      <div
        className="absolute left-0 top-0 bottom-0 bg-[#A7F3D0]/60 pointer-events-none transition-[width] duration-75"
        style={{ width: sliderPos > 0 ? `${sliderPos + 56}px` : '0px' }}
      ></div>
      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label="Slide or press Enter to settle bill"
        aria-disabled={disabled}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progressPct}
        onMouseDown={handleStart}
        onTouchStart={handleStart}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
            e.preventDefault();
            onConfirm();
          }
        }}
        className="relative z-10 w-14 h-14 bg-[#06B6D4] hover:bg-[#0891B2] rounded-full shadow-[0_4px_12px_rgba(0,0,0,0.16)] flex items-center justify-center cursor-grab active:cursor-grabbing transition-transform duration-75 ease-out focus:outline-none focus:ring-2 focus:ring-[#064E3B]"
        style={{ transform: `translateX(${sliderPos}px)` }}
      >
        {disabled ? (
          <svg className="animate-spin h-5 w-5 text-[#0B1715]" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
        ) : (
          <svg className="w-5 h-5 text-[#0B1715]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
        )}
      </div>
    </div>
  );
};

const BillingModule: React.FC<BillingModuleProps> = ({ table, onFinalize, onBack, menuItems, token }) => {
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Card' | 'UPI'>('UPI');
  const [isSettling, setIsSettling] = useState(false);
  const [printerState, setPrinterState] = useState<PrinterState>(bluetoothPrinter.getState());
  const [isBluetoothModalOpen, setIsBluetoothModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isDirectPrinting, setIsDirectPrinting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [serverTotal, setServerTotal] = useState<number | null>(null);
  const defaultBillTo = `Table ${table.id}`;
  const [customerName, setCustomerName] = useState<string>(defaultBillTo);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setCustomerName(`Table ${table.id}`);
  }, [table.id]);

  const resolvedCustomerName = resolveBillToName(table.id, customerName);
  const isCustomCustomerName = resolvedCustomerName !== defaultBillTo;

  useEffect(() => {
    const unsub = bluetoothPrinter.subscribe((state) => setPrinterState(state));
    return () => unsub();
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const orderSignature = table.currentOrder.map((i) => `${i.menuItemId}:${i.quantity}`).join(',');

  useEffect(() => {
    let cancelled = false;
    setServerTotal(null);
    if (!token || table.currentOrder.length === 0) return;

    fetchRunningBill(table.id, token)
      .then((bill) => {
        if (!cancelled && typeof bill?.total === 'number') {
          setServerTotal(bill.total);
        }
      })
      .catch(() => {
        // Offline or transient error: fall back cleanly to localTotal
      });

    return () => {
      cancelled = true;
    };
  }, [table.id, table.currentOrder.length, orderSignature, token]);

  const localTotal = table.currentOrder.reduce((acc, orderItem) => {
    const menuInfo = menuItems.find(m => m.id === orderItem.menuItemId);
    return acc + (menuInfo?.price || 0) * orderItem.quantity;
  }, 0);

  const total = serverTotal ?? localTotal;

  const showToast = (msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3500);
  };

  const handleCheckout = async () => {
    if (isSettling) return;
    setIsSettling(true);
    const transaction: Transaction = {
      id: Math.random().toString(36).substring(7).toUpperCase(),
      tableId: table.id,
      customerName: resolvedCustomerName,
      items: [...table.currentOrder],
      subtotal: total,
      tax: 0,
      serviceCharge: 0,
      total,
      timestamp: new Date(),
      paymentMethod,
    };

    try {
      await onFinalize(transaction);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Settlement failed. Please retry.');
    } finally {
      setIsSettling(false);
    }
  };

  const handleQuickBluetoothPrint = async () => {
    if (!printerState.isConnected) {
      // If not connected, open preview modal so user can choose Bluetooth or Browser print
      setIsReceiptModalOpen(true);
      return;
    }

    setIsDirectPrinting(true);
    try {
      const receiptData: ReceiptData = {
        tableId: table.id,
        customerName: resolvedCustomerName,
        invoiceId: `INV-T${table.id}-${Date.now().toString().slice(-4)}`,
        items: table.currentOrder,
        menuItems: menuItems,
        subtotal: total,
        total: total,
        paymentMethod: paymentMethod,
        date: new Date(),
      };

      const ok = await bluetoothPrinter.printReceipt(receiptData);
      showToast(
        ok
          ? `Receipt printed on ${printerState.deviceName || 'Thermal Printer'}!`
          : 'Bluetooth print cancelled or failed.'
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Printing failed. Check printer.');
    } finally {
      setIsDirectPrinting(false);
    }
  };

  const handlePrintPDF = async () => {
    try {
      await exportBillPdf({
        tableId: table.id,
        items: table.currentOrder,
        menuItems,
        total,
        paymentMethod,
        customerName: resolvedCustomerName,
      });
    } catch (error) {
      console.error('Failed to print bill:', error);
      showToast('Failed to generate PDF. Please try again.');
    }
  };

  return (
    <>
      <div className="max-w-6xl mx-auto flex flex-col lg:flex-row gap-6 lg:gap-8 animate-fade-in pb-20 lg:pb-10 min-h-0">
        
        {/* Left Column: Bill Summary */}
        <div className="flex-1 flex flex-col min-h-0">
          <div className="bg-[#D1FAE5] rounded-2xl shadow-[0_4px_16px_rgba(0,0,0,0.06)] border border-[#A7F3D0] flex flex-col overflow-hidden h-full">
            
            <div className="p-6 sm:p-8 border-b border-[#A7F3D0] shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <button 
                    onClick={onBack} 
                    aria-label="Back to Floor Plan"
                    className="w-10 h-10 bg-[#ECFDF5] hover:bg-[#A7F3D0]/50 border border-[#A7F3D0] rounded-full flex items-center justify-center text-[#0B1715] transition-colors shrink-0 lg:hidden"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                  </button>
                  <div>
                    <h3 className="text-[24px] font-bold text-[#0B1715] tracking-tight leading-none mb-1">Final Bill</h3>
                    <p className="text-[12px] font-medium text-[#52746A] uppercase tracking-wide">Table #{table.id} • GST Inclusive</p>
                  </div>
                </div>

                {/* Bluetooth Printer Indicator Badge */}
                <button
                  onClick={() => setIsBluetoothModalOpen(true)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[12px] font-medium border transition-colors ${
                    printerState.isConnected
                      ? 'bg-[#ECFDF5] text-[#064E3B] border-[#6EE7B7] hover:bg-[#A7F3D0]/40'
                      : 'bg-[#ECFDF5] text-[#52746A] border-[#A7F3D0] hover:bg-[#A7F3D0]/30'
                  }`}
                  title="Configure Bluetooth Thermal Printer"
                >
                  <svg className={`w-3.5 h-3.5 ${printerState.isConnected ? 'text-[#064E3B]' : 'text-[#52746A]'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 7l10 10-5 5V2l5 5L7 17" />
                  </svg>
                  <span>{printerState.isConnected ? printerState.deviceName || 'Thermal' : 'Bluetooth Printer'}</span>
                  <span className={`w-2 h-2 rounded-full ${printerState.isConnected ? 'bg-[#06B6D4] animate-pulse' : 'bg-[#52746A]'}`}></span>
                </button>
              </div>
            </div>

            <div className="px-6 sm:px-8 py-4 border-b border-[#A7F3D0] bg-[#D1FAE5] shrink-0">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="bill-to-customer-input"
                  className="text-[11px] font-bold text-[#52746A] uppercase tracking-wider"
                >
                  Bill To (Customer / Company)
                </label>
                {isCustomCustomerName && (
                  <button
                    type="button"
                    onClick={() => setCustomerName(defaultBillTo)}
                    className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ECFDF5] hover:bg-[#A7F3D0]/50 text-[#064E3B] border border-[#6EE7B7] transition-colors"
                  >
                    Reset to {defaultBillTo}
                  </button>
                )}
              </div>
              <input
                id="bill-to-customer-input"
                type="text"
                maxLength={100}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                onBlur={() => {
                  if (!customerName.trim()) {
                    setCustomerName(defaultBillTo);
                  }
                }}
                placeholder={defaultBillTo}
                className="w-full h-11 px-3.5 bg-[#ECFDF5] border border-[#A7F3D0] focus:border-[#06B6D4] focus:ring-2 focus:ring-[#06B6D4]/25 rounded-xl text-[14px] font-medium text-[#0B1715] placeholder-[#52746A]/70 outline-none transition-colors"
              />
            </div>

            <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6">
              {table.currentOrder.map(item => {
                const menuInfo = menuItems.find(m => m.id === item.menuItemId);
                return (
                  <div key={item.menuItemId} className="flex justify-between items-start gap-4">
                    <div className="flex-1">
                      <p className="font-bold text-[#0B1715] text-[16px] leading-tight">{menuInfo?.name}</p>
                      <p className="text-[14px] text-[#52746A] mt-1">{item.quantity} × ₹{menuInfo?.price}</p>
                    </div>
                    <span className="font-bold text-[#0B1715] text-[16px]">₹{(menuInfo?.price || 0) * item.quantity}</span>
                  </div>
                );
              })}
            </div>

            <div className="p-6 sm:p-8 bg-[#ECFDF5] border-t border-[#A7F3D0] shrink-0 flex justify-between items-end">
              <span className="text-[14px] font-bold text-[#52746A] uppercase tracking-wide">Total Payable</span>
              <span className="text-[40px] font-bold text-[#0B1715] tracking-tighter leading-none">₹{Math.round(total)}</span>
            </div>
          </div>
        </div>

        {/* Right Column: Checkout Controls */}
        <div className="w-full lg:w-[400px] flex flex-col shrink-0">
          <div className="bg-[#D1FAE5] rounded-2xl p-6 sm:p-8 shadow-[0_4px_16px_rgba(0,0,0,0.06)] border border-[#A7F3D0] flex flex-col">
            
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-[20px] font-bold text-[#0B1715]">Finalize Order</h3>
              <button onClick={onBack} aria-label="Close billing" className="hidden lg:flex w-10 h-10 bg-[#ECFDF5] hover:bg-[#A7F3D0]/50 border border-[#A7F3D0] rounded-full items-center justify-center text-[#0B1715] transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <p className="text-[12px] font-bold text-[#52746A] uppercase tracking-wide mb-3">Payment Method</p>
            
            <div className="flex gap-2 mb-6">
              {(['Cash', 'Card', 'UPI'] as const).map(method => (
                <button
                  key={method}
                  onClick={() => setPaymentMethod(method)}
                  className={`flex-1 py-3 rounded-full text-[14px] font-medium transition-colors border ${
                    paymentMethod === method 
                    ? 'bg-[#0B1715] text-[#ECFDF5] border-transparent' 
                    : 'bg-[#ECFDF5] text-[#0B1715] hover:bg-[#A7F3D0]/50 border-[#6EE7B7]'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>

            {/* Print Section */}
            <div className="mt-auto space-y-3">
              {/* Primary Print Button */}
              <button 
                onClick={printerState.isConnected ? handleQuickBluetoothPrint : () => setIsReceiptModalOpen(true)}
                disabled={isSettling || isDirectPrinting}
                className="w-full h-14 bg-[#06B6D4] hover:bg-[#0891B2] disabled:opacity-50 text-[#0B1715] rounded-full font-bold text-[16px] transition-all flex items-center justify-center gap-2.5 shadow-md"
              >
                {isDirectPrinting ? (
                  <>
                    <svg className="animate-spin h-5 w-5 text-[#0B1715]" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                    Printing Receipt...
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5 text-[#0B1715]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                    </svg>
                    {printerState.isConnected ? 'Print Bluetooth Receipt (80mm)' : 'Print Receipt & Options'}
                  </>
                )}
              </button>

              {/* Secondary Options */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setIsReceiptModalOpen(true)}
                  disabled={isSettling}
                  className="py-2.5 px-3 bg-[#ECFDF5] hover:bg-[#A7F3D0]/50 border border-[#6EE7B7] text-[#0B1715] rounded-full font-medium text-[13px] transition-colors flex items-center justify-center gap-1.5"
                >
                  <svg className="w-4 h-4 text-[#064E3B]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                  Preview Slip
                </button>

                <button
                  onClick={handlePrintPDF}
                  disabled={isSettling}
                  className="py-2.5 px-3 bg-[#ECFDF5] hover:bg-[#A7F3D0]/50 border border-[#6EE7B7] text-[#0B1715] rounded-full font-medium text-[13px] transition-colors flex items-center justify-center gap-1.5"
                >
                  <svg className="w-4 h-4 text-[#064E3B]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  Save PDF
                </button>
              </div>

              <div className="p-3 bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl text-center">
                <p className="text-[12px] text-[#52746A] font-medium">
                  Completing payment will clear Table {table.id} and archive the receipt.
                </p>
              </div>
              
              <SlideToConfirm onConfirm={handleCheckout} disabled={isSettling} />
            </div>

          </div>
        </div>
      </div>

      {/* Floating Feedback Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#0B1715] text-[#ECFDF5] px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 animate-fade-in border border-[#172A25] text-[14px]">
          <span className="w-2.5 h-2.5 rounded-full bg-[#06B6D4]"></span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Modals */}
      <BluetoothPrinterModal
        isOpen={isBluetoothModalOpen}
        onClose={() => setIsBluetoothModalOpen(false)}
      />

      <ReceiptPreviewModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        table={table}
        menuItems={menuItems}
        total={total}
        paymentMethod={paymentMethod}
        customerName={resolvedCustomerName}
        onOpenBluetoothModal={() => setIsBluetoothModalOpen(true)}
      />
    </>
  );
};

export default BillingModule;