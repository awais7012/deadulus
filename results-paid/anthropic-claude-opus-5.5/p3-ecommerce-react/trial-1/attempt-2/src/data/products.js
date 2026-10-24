export const products = [
  { id: 1, name: 'Aurora Wireless Headphones', price: 129.99, category: 'Audio', emoji: '🎧', colors: ['#818cf8', '#c084fc'], rating: 4.8, reviews: 312, tag: 'Bestseller' },
  { id: 2, name: 'Nimbus Smart Watch', price: 199.0, category: 'Wearables', emoji: '⌚', colors: ['#38bdf8', '#6366f1'], rating: 4.6, reviews: 198 },
  { id: 3, name: 'Pulse Bluetooth Speaker', price: 79.5, category: 'Audio', emoji: '🔊', colors: ['#f472b6', '#fb7185'], rating: 4.5, reviews: 154, tag: 'New' },
  { id: 4, name: 'Lumen Desk Lamp', price: 49.99, category: 'Home', emoji: '💡', colors: ['#fde047', '#fb923c'], rating: 4.7, reviews: 89 },
  { id: 5, name: 'Brew Pro Coffee Maker', price: 89.0, category: 'Home', emoji: '☕', colors: ['#d6a77a', '#92400e'], rating: 4.4, reviews: 241 },
  { id: 6, name: 'Stride Running Shoes', price: 109.95, category: 'Apparel', emoji: '👟', colors: ['#4ade80', '#14b8a6'], rating: 4.9, reviews: 427, tag: 'Top rated' },
  { id: 7, name: 'Trail Backpack 30L', price: 64.99, category: 'Apparel', emoji: '🎒', colors: ['#a3e635', '#65a30d'], rating: 4.6, reviews: 133 },
  { id: 8, name: 'Snap Instant Camera', price: 149.0, category: 'Electronics', emoji: '📷', colors: ['#94a3b8', '#334155'], rating: 4.3, reviews: 76 },
]

export const categories = ['All', ...new Set(products.map((p) => p.category))]

export const productMap = Object.fromEntries(products.map((p) => [p.id, p]))

export const gradientOf = (product) =>
  `linear-gradient(135deg, ${product.colors[0]}, ${product.colors[1]})`
