export enum TableStatus {
  AVAILABLE = 'available',
  OCCUPIED = 'occupied',
  PENDING_PAYMENT = 'pending_payment',
  RESERVED = 'reserved'
}

export type MenuStatus = 'current' | 'pending' | 'not_selling';

export type View =
  | 'dashboard'
  | 'order'
  | 'billing'
  | 'checkout-map'
  | 'bill-registry'
  | 'admin-dashboard';

export interface MenuItem {
  id: string;
  name: string;
  price: number;
  category: string;
  image: string;
  isVeg: boolean;
  status?: MenuStatus;
}

export interface OrderItem {
  menuItemId: string;
  quantity: number;
  notes?: string;
}

export interface Table {
  id: number;
  status: TableStatus;
  currentOrder: OrderItem[];
  waiterName?: string;
  label?: string;
}

export interface Transaction {
  id: string;
  tableId: number;
  customerName?: string;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  serviceCharge: number;
  total: number;
  timestamp: Date;
  paymentMethod: 'Cash' | 'Card' | 'UPI';
}