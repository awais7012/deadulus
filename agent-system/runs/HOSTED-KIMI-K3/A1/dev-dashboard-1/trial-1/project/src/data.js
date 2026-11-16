
export const stats = [
  { id: 'revenue', label: 'Revenue', value: 48230, format: 'currency', delta: '+12.4% vs last month' },
  { id: 'orders', label: 'Orders', value: 3214, format: 'number', delta: '+8.1% vs last month' },
  { id: 'customers', label: 'Customers', value: 1876, format: 'number', delta: '+5.6% vs last month' },
  { id: 'refunds', label: 'Refund rate', value: 1.8, format: 'percent', delta: '-0.3 pts vs last month' },
];

export const monthlyRevenue = [
  { month: 'Mar', revenue: 31200 },
  { month: 'Apr', revenue: 35400 },
  { month: 'May', revenue: 33800 },
  { month: 'Jun', revenue: 39600 },
  { month: 'Jul', revenue: 44100 },
  { month: 'Aug', revenue: 48230 },
];

export const products = [
  { id: 1, name: 'Espresso', category: 'Hot drinks', price: 2.8, stock: 240 },
  { id: 2, name: 'Cappuccino', category: 'Hot drinks', price: 3.9, stock: 180 },
  { id: 3, name: 'Iced Latte', category: 'Cold drinks', price: 4.5, stock: 96 },
  { id: 4, name: 'Cold Brew', category: 'Cold drinks', price: 4.2, stock: 64 },
  { id: 5, name: 'Butter Croissant', category: 'Bakery', price: 2.6, stock: 42 },
  { id: 6, name: 'Blueberry Muffin', category: 'Bakery', price: 3.1, stock: 0 },
];

export const orders = [
  { id: 'ORD-1042', customer: 'Maya Chen', items: 'Cappuccino ×2, Butter Croissant', total: 10.4, status: 'Completed', time: '09:12' },
  { id: 'ORD-1041', customer: 'Jonas Weber', items: 'Cold Brew', total: 4.2, status: 'Completed', time: '09:03' },
  { id: 'ORD-1040', customer: 'Priya Nair', items: 'Iced Latte, Blueberry Muffin', total: 7.6, status: 'Preparing', time: '08:57' },
  { id: 'ORD-1039', customer: 'Tomás Silva', items: 'Espresso ×3', total: 8.4, status: 'Completed', time: '08:44' },
  { id: 'ORD-1038', customer: 'Aisha Bello', items: 'Cappuccino, Butter Croissant ×2', total: 9.1, status: 'Refunded', time: '08:31' },
  { id: 'ORD-1037', customer: 'Leo Martin', items: 'Cold Brew ×2', total: 8.4, status: 'Completed', time: '08:15' },
];

export function formatMoney(value) {
  return `$${(Number(value) || 0).toFixed(2)}`;
}
