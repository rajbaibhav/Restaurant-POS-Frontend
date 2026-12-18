import { MenuItem, OrderItem, Transaction } from '../types';
import { resolveBillToName } from './formatters';

const EMERALD_HEADER_FILL: [number, number, number] = [6, 78, 59];
const EMERALD_HEADER_TEXT: [number, number, number] = [236, 253, 245];
const EMERALD_FOOTER_FILL: [number, number, number] = [209, 250, 229];
const EMERALD_ALT_ROW_FILL: [number, number, number] = [236, 253, 245];
const OBSIDIAN_TEXT: [number, number, number] = [11, 23, 21];
const MUTED_TEXT: [number, number, number] = [82, 116, 106];

export const exportBillPdf = async ({
  tableId,
  items,
  menuItems,
  total,
  invoiceId,
  date,
  paymentMethod,
  customerName,
}: {
  tableId: number;
  items: OrderItem[];
  menuItems: MenuItem[];
  total: number;
  invoiceId?: string;
  date?: Date;
  paymentMethod?: string;
  customerName?: string;
}): Promise<void> => {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF();
  const billDate = date ?? new Date();
  const dateStr = billDate.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeStr = billDate.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const billTo = resolveBillToName(tableId, customerName);

  doc.setFontSize(22);
  doc.setTextColor(...OBSIDIAN_TEXT);
  doc.text('Eat & Park', 14, 22);

  doc.setFontSize(12);
  doc.setTextColor(...MUTED_TEXT);
  doc.text(`Invoice - Table ${tableId}${invoiceId ? ` (${invoiceId})` : ''}`, 14, 30);
  doc.text(`Bill To: ${billTo}`, 14, 36);
  doc.text(
    `Date: ${dateStr} at ${timeStr}${paymentMethod ? ` | Payment: ${paymentMethod}` : ''}`,
    14,
    42
  );

  const tableData = items.map((item) => {
    const menuInfo = menuItems.find((m) => m.id === item.menuItemId);
    const price = menuInfo?.price || 0;
    return [
      menuInfo?.name || 'Unknown Item',
      item.quantity.toString(),
      `Rs. ${price}`,
      `Rs. ${price * item.quantity}`,
    ];
  });

  autoTable(doc, {
    startY: 50,
    head: [['Item Name', 'Qty', 'Rate', 'Amount']],
    body: tableData,
    theme: 'grid',
    headStyles: {
      fillColor: EMERALD_HEADER_FILL,
      textColor: EMERALD_HEADER_TEXT,
      fontSize: 10,
      fontStyle: 'bold',
    },
    bodyStyles: {
      fontSize: 10,
      textColor: OBSIDIAN_TEXT,
    },
    foot: [['', '', 'Total Amount (Incl. GST)', `Rs. ${Math.round(total)}`]],
    footStyles: {
      fillColor: EMERALD_FOOTER_FILL,
      textColor: OBSIDIAN_TEXT,
      fontStyle: 'bold',
      fontSize: 12,
    },
  });

  doc.save(`EatNPark_Table${tableId}_${invoiceId || 'Bill'}.pdf`);
};

export const exportRegistryPdf = async ({
  transactions,
  totalRevenue,
  totalPaymentsDone,
  totalItemsServed,
}: {
  transactions: Transaction[];
  totalRevenue: number;
  totalPaymentsDone: number;
  totalItemsServed: number;
}): Promise<void> => {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF();
  const now = new Date();
  const dateStr = now.toLocaleDateString();
  const timeStr = now.toLocaleTimeString();

  doc.setFontSize(22);
  doc.setTextColor(...OBSIDIAN_TEXT);
  doc.text('Eat & Park POS', 14, 22);

  doc.setFontSize(12);
  doc.setTextColor(...MUTED_TEXT);
  doc.text('Daily Sales Registry Report', 14, 30);
  doc.text(`Generated: ${dateStr} at ${timeStr}`, 14, 36);

  doc.setDrawColor(167, 243, 208);
  doc.setFillColor(...EMERALD_FOOTER_FILL);
  doc.roundedRect(14, 45, 182, 30, 3, 3, 'FD');

  doc.setFontSize(10);
  doc.setTextColor(...MUTED_TEXT);
  doc.text('TOTAL REVENUE (INCL.)', 20, 55);
  doc.text('PAYMENTS DONE', 80, 55);
  doc.text('ITEMS SERVED', 140, 55);

  doc.setFontSize(16);
  doc.setTextColor(...OBSIDIAN_TEXT);
  doc.text(`INR ${Math.round(totalRevenue)}`, 20, 65);
  doc.text(`${totalPaymentsDone}`, 80, 65);
  doc.text(`${totalItemsServed}`, 140, 65);

  const tableData = [...transactions].reverse().map((tx) => {
    const billTo = resolveBillToName(tx.tableId, tx.customerName);
    return [
      `#${tx.id}`,
      billTo !== `Table ${tx.tableId}` ? `Table ${tx.tableId} — ${billTo}` : `Table ${tx.tableId}`,
      tx.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      tx.paymentMethod,
      `Rs. ${Math.round(tx.total)}`,
    ];
  });

  autoTable(doc, {
    startY: 85,
    head: [['Invoice ID', 'Table / Bill To', 'Time', 'Method', 'Total Amount']],
    body: tableData,
    theme: 'grid',
    headStyles: {
      fillColor: EMERALD_HEADER_FILL,
      textColor: EMERALD_HEADER_TEXT,
      fontSize: 10,
      fontStyle: 'bold',
    },
    bodyStyles: {
      fontSize: 10,
      textColor: OBSIDIAN_TEXT,
    },
    alternateRowStyles: {
      fillColor: EMERALD_ALT_ROW_FILL,
    },
    margin: { top: 85 },
  });

  doc.save(`EatNPark_Registry_${dateStr.replace(/\//g, '-')}.pdf`);
};
