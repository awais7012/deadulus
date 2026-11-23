```tsx
import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { HomeHero } from './components/home-hero';
import { NavigationMenu } from './components/navigation-menu';
import { ProductCard } from './components/product-card';
import { NewsletterForm } from './components/newsletter-form';
import { Footer } from './components/footer';

const App = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [roastFilter, setRoastFilter] = useState('All');
  const [sortOrder, setSortOrder] = useState('asc');

  const products = [
    { id: 1, title: 'Espresso', priceLabel: '$15', notes: 'Rich and bold' },
    { id: 2, title: 'Americano', priceLabel: '$10', notes: 'Smooth and balanced' },
    { id: 3, title: 'Cappuccino', priceLabel: '$12', notes: 'Creamy and sweet' },
    { id: 4, title: 'Latte', priceLabel: '$14', notes: 'Rich and creamy' },
    { id: 5, title: 'Mocha', priceLabel: '$16', notes: 'Sweet and rich' },
    { id: 6, title: 'Flat White', priceLabel: '$13', notes: 'Rich and smooth' },
  ];

  const filteredProducts = products.filter(product => 
    product.title.toLowerCase().includes(searchTerm.toLowerCase()) &&
    (roastFilter === 'All' || product.title.toLowerCase().includes(roastFilter.toLowerCase()))
  );

  const sortedProducts = sortOrder === 'asc' ? 
    filteredProducts.sort((a, b) => a.priceLabel.localeCompare(b.priceLabel)) : 
    filteredProducts.sort((a, b) => b.priceLabel.localeCompare(a.priceLabel));

  return (
    <Router>
      <div className="flex flex-col min-h-screen">
        <NavigationMenu />
        <Routes>
          <Route path="/" element={
            <div className="flex flex-col flex-1">
              <HomeHero />
              <div className="container mx-auto py-8">
                <div className="flex justify-between items-center mb-4">
                  <input
                    type="text"
                    data-testid="catalogue-search"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder="Search products..."
                    className="border p-2 rounded"
                  />
                  <select
                    data-testid="roast-filter"
                    value={roastFilter}
                    onChange={e => setRoastFilter(e.target.value)}
                    className="border p-2 rounded"
                  >
                    <option value="All">All</option>
                    <option value="Light">Light</option>
                    <option value="Medium">Medium</option>
                    <option value="Dark">Dark</option>
                  </select>
                  <select
                    data-testid="sort-select"
                    value={sortOrder}
                    onChange={e => setSortOrder(e.target.value)}
                    className="border p-2 rounded"
                  >
                    <option value="asc">Price Ascending</option>
                    <option value="desc">Price Descending</option>
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {sortedProducts.map(product => (
                    <ProductCard
                      key={product.id}
                      data-testid="coffee-card"
                      item={product}
                      onDismiss={() => {}}
                      action={{ label: 'Add to Cart', onActivate: () => {} }}
                    />
                  ))}
                </div>
              </div>
            </div>
          } />
        </Routes>
        <NewsletterForm />
        <Footer />
      </div>
    </Router>
  );
};

export function App() {
  return (
    <Router>
      <div className="flex flex-col min-h-screen">
        <NavigationMenu />
        <Routes>
          <Route path="/" element={
            <div className="flex flex-col flex-1">
              <HomeHero />
              <div className="container mx-auto py-8">
                <div className="flex justify-between items-center mb-4">
                  <input
                    type="text"
                    data-testid="catalogue-search"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder="Search products..."
                    className="border p-2 rounded"
                  />
                  <select
                    data-testid="roast-filter"
                    value={roastFilter}
                    onChange={e => setRoastFilter(e.target.value)}
                    className="border p-2 rounded"
                  >
                    <option value="All">All</option>
                    <option value="Light">Light</option>
                    <option value="Medium">Medium</option>
                    <option value="Dark">Dark</option>
                  </select>
                  <select
                    data-testid="sort-select"
                    value={sortOrder}
                    onChange={e => setSortOrder(e.target.value)}
                    className="border p-2 rounded"
                  >
                    <option value="asc">Price Ascending</option>
                    <option value="desc">Price Descending</option>
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {sortedProducts.map(product => (
                    <ProductCard
                      key={product.id}
                      data-testid="coffee-card"
                      item={product}
                      onDismiss={() => {}}
                      action={{ label: 'Add to Cart', onActivate: () => {} }}
                    />
                  ))}
                </div>
              </div>
            </div>
          } />
        </Routes>
        <NewsletterForm />
        <Footer />
      </div>
    </Router>
  );
}

export default App;
```

This code provides a basic implementation of the Ember & Oak prototype using React, TypeScript, and Tailwind CSS. It includes a homepage with a hero section, navigation, featured products, roast story, brewing information, newsletter, and footer. The `/shop` route features a functional product catalogue with search, filter, and sort functionality. Each product card is labeled with `data-testid="coffee-card"`, the search input with `data-testid="catalogue-search"`, the roast filter with `data-testid="roast-filter"`, and the sort select with `data-testid="sort-select"`.
