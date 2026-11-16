export const stats = [
  { id: 'revenue', label: 'Revenue', value: '$24,580', sub: '+12.4% vs last month' },
  { id: 'orders', label: 'Orders', value: '1,847', sub: '+8.1% vs last month' },
  { id: 'customers', label: 'Customers', value: '1,203', sub: '312 new this month' },
  { id: 'refunds', label: 'Refund rate', value: '1.8%', sub: '-0.3 pts vs last month' },
];

export const monthlyRevenue = [
  { month: 'Sep', revenue: 16200 },
  { month: 'Oct', revenue: 18450 },
  { month: 'Nov', revenue: 17900 },
  { month: 'Dec', revenue: 23100 },
  { month: 'Jan', revenue: 19800 },
  { month: 'Feb', revenue: 24580 },
];

export const products = [
  { id: 1, name: 'Espresso', category: 'Hot drinks', price: 3.2, stock: 120 },
  { id: 2, name: 'Cappuccino', category: 'Hot drinks', price: 4.5, stock: 86 },
  { id: 3, name: 'Cold Brew', category: 'Cold drinks', price: 4.8, stock: 54 },
  { id: 4, name: 'Matcha Latte', category: 'Hot drinks', price: 5.4, stock: 38 },
  { id: 5, name: 'Butter Croissant', category: 'Bakery', price: 3.6, stock: 12 },
  { id: 6, name: 'Blueberry Muffin', category: 'Bakery', price: 3.9, stock: 0 },
];

export const orders = [
  { id: 'ORD-1042', customer: 'Maya Chen', items: '2× Cappuccino, 1× Croissant', total: 12.6, status: 'Completed', time: 'Today, 09:42' },
  { id: 'ORD-1041', customer: 'Liam Carter', items: '1× Cold Brew', total: 4.8, status: 'Completed', time: 'Today, 09:15' },
  { id: 'ORD-1040', customer: 'Sofia Reyes', items: '1× Matcha Latte, 1× Muffin', total: 9.3, status: 'Preparing', time: 'Today, 08:58' },
  { id: 'ORD-1039', customer: 'Noah Patel', items: '3× Espresso', total: 9.6, status: 'Completed', time: 'Today, 08:31' },
  { id: 'ORD-1038', customer: 'Emma Novak', items: '1× Cappuccino', total: 4.5, status: 'Refunded', time: 'Yesterday, 17:04' },
  { id: 'ORD-1037', customer: 'Lucas Meyer', items: '2× Cold Brew, 2× Croissant', total: 16.8, status: 'Completed', time: 'Yesterday, 15:47' },
];
