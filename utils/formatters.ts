import { MenuItem, MenuStatus, OrderItem, Table, TableStatus, Transaction } from '../types';

export const getLocalYMD = (d: Date | string): string => {
  if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
    return d;
  }
  const date = new Date(d);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

export const formatDisplayDate = (ymd: string): string => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const extractOrderItems = (rawItems: unknown): OrderItem[] => {
  if (!Array.isArray(rawItems)) return [];
  return rawItems.map((entry) => {
    const item = entry as { menuItemId?: { _id?: string } | string | null; quantity?: unknown; notes?: unknown };
    const menuItemId =
      typeof item.menuItemId === 'object' && item.menuItemId !== null
        ? String(item.menuItemId._id ?? item.menuItemId)
        : String(item.menuItemId ?? '');
    return {
      menuItemId,
      quantity: Number(item.quantity ?? 0),
      ...(typeof item.notes === 'string' && item.notes ? { notes: item.notes } : {}),
    };
  });
};

const LEGACY_PLACEHOLDER_HOST = ['via', 'placeholder', 'com'].join('.');

export const mapMenuItem = (m: Record<string, unknown>): MenuItem => {
  const rawImg = typeof m.image === 'string' ? m.image.trim() : '';
  const rawStatus = typeof m.status === 'string' ? m.status : '';
  const status: MenuStatus =
    rawStatus === 'current' || rawStatus === 'pending' || rawStatus === 'not_selling'
      ? rawStatus
      : m.isAvailable
        ? 'current'
        : 'not_selling';

  return {
    id: String(m._id ?? m.id ?? ''),
    name: String(m.name ?? ''),
    price: Number(m.price),
    category: String(m.category ?? ''),
    image: rawImg && !rawImg.includes(LEGACY_PLACEHOLDER_HOST) ? rawImg : '',
    isVeg: Boolean(m.isVeg),
    status,
  };
};

export const mapTable = (t: Record<string, unknown>): Table => ({
  id: Number(t.tableId),
  status: String(t.status).toLowerCase() as TableStatus,
  currentOrder: extractOrderItems(t.currentOrder),
  ...(typeof t.label === 'string' && t.label ? { label: t.label } : {}),
});

export const resolveBillToName = (tableId: number, customerName?: string): string => {
  const trimmed = typeof customerName === 'string' ? customerName.trim() : '';
  return trimmed || `Table ${tableId}`;
};

export const mapTransaction = (tx: Record<string, unknown>): Transaction => {
  const tableId = Number(tx.tableId);
  return {
    id: String(tx.receiptId || tx._id),
    tableId,
    customerName: resolveBillToName(tableId, typeof tx.customerName === 'string' ? tx.customerName : undefined),
    items: extractOrderItems(tx.items),
    subtotal: Number(tx.subtotal),
    tax: 0,
    serviceCharge: 0,
    total: Number(tx.total),
    timestamp: new Date(String(tx.createdAt)),
    paymentMethod: tx.paymentMethod as Transaction['paymentMethod'],
  };
};
