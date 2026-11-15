const products = [
  { id: 1, name: 'Espresso', category: 'Beverages', price: 3.5, stock: 100 },
  { id: 2, name: 'Latte', category: 'Beverages', price: 4.5, stock: 150 },
  { id: 3, name: 'Americano', category: 'Beverages', price: 3.0, stock: 120 },
  { id: 4, name: 'Cappuccino', category: 'Beverages', price: 4.0, stock: 130 },
  { id: 5, name: 'Mocha', category: 'Beverages', price: 4.5, stock: 110 },
  { id: 6, name: 'Cafe au Lait', category: 'Beverages', price: 3.5, stock: 140 },
];

const stats = {
  revenue: 12000,
  orders: 500,
  customers: 300,
  refundRate: 2.5,
};

const chartData = [
  { month: 'Jan', value: 2000 },
  { month: 'Feb', value: 2500 },
  { month: 'Mar', value: 3000 },
  { month: 'Apr', value: 3500 },
  { month: 'May', value: 4000 },
  { month: 'Jun', value: 4500 },
];

export { products, stats, chartData };
