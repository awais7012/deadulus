import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import './ember-oak.css';

const HomeHero = () => (
  <div className="hero">
    <h1>Welcome to Ember & Oak</h1>
    <p>Discover the finest specialty coffees</p>
  </div>
);

const NavigationMenu = () => (
  <nav>
    <ul>
      <li><a href="/">Home</a></li>
      <li><a href="/shop">Shop</a></li>
    </ul>
  </nav>
);

const CoffeeCard = ({ title, price, notes }: { title: string; price: string; notes: string }) => (
  <div data-testid="coffee-card" className="coffee-card">
    <h2>{title}</h2>
    <p>{notes}</p>
    <p>${price}</p>
  </div>
);

const CataloguePage = () => {
  const [search, setSearch] = useState('');
  const [roastFilter, setRoastFilter] = useState('All');
  const [sort, setSort] = useState('price-asc');

  const products = [
    { title: 'Espresso', price: '15', notes: 'Rich and bold', roast: 'Dark' },
    { title: 'Americano', price: '10', notes: 'Smooth and balanced', roast: 'Medium' },
    { title: 'Cappuccino', price: '12', notes: 'Creamy and sweet', roast: 'Light' },
    { title: 'Latte', price: '14', notes: 'Rich and creamy', roast: 'Medium' },
    { title: 'Mocha', price: '16', notes: 'Sweet and rich', roast: 'Dark' },
    { title: 'Flat White', price: '13', notes: 'Rich and smooth', roast: 'Medium' },
  ];

  const filteredProducts = products.filter(product => 
    product.title.toLowerCase().includes(search.toLowerCase()) &&
    (roastFilter === 'All' || product.roast === roastFilter)
  );

  const sortedProducts = filteredProducts.sort((a, b) => {
    if (sort === 'price-asc') return parseFloat(a.price) - parseFloat(b.price);
    if (sort === 'price-desc') return parseFloat(b.price) - parseFloat(a.price);
    return 0;
  });

  return (
    <div>
      <input
        data-testid="catalogue-search"
        type="text"
        placeholder="Search..."
        value={search}
        onChange={e => setSearch(e.target.value)}
      />
      <select
        data-testid="roast-filter"
        value={roastFilter}
        onChange={e => setRoastFilter(e.target.value)}
      >
        <option value="All">All</option>
        <option value="Light">Light</option>
        <option value="Medium">Medium</option>
        <option value="Dark">Dark</option>
      </select>
      <select
        data-testid="sort-select"
        value={sort}
        onChange={e => setSort(e.target.value)}
      >
        <option value="price-asc">Price Ascending</option>
        <option value="price-desc">Price Descending</option>
      </select>
      <div className="product-grid">
        {sortedProducts.map(product => (
          <CoffeeCard key={product.title} title={product.title} price={product.price} notes={product.notes} />
        ))}
      </div>
    </div>
  );
};

const Story = () => (
  <div>
    <h2>Roast Story</h2>
    <p>Our coffee beans are carefully roasted to perfection.</p>
  </div>
);

const BrewingGuide = () => (
  <div>
    <h2>Brewing Guide</h2>
    <p>Learn how to brew the perfect cup of coffee.</p>
  </div>
);

const Newsletter = () => (
  <div>
    <h2>Subscribe to Our Newsletter</h2>
    <input type="email" placeholder="Email" />
    <button>Subscribe</button>
  </div>
);

const Footer = () => (
  <footer>
    <p>&copy; 2023 Ember & Oak. All rights reserved.</p>
  </footer>
);

export function App() {
  return (
    <Router>
      <div className="app">
        <HomeHero />
        <NavigationMenu />
        <Routes>
          <Route path="/" element={<div>Home Page</div>} />
          <Route path="/shop" element={<CataloguePage />} />
        </Routes>
        <Story />
        <BrewingGuide />
        <Newsletter />
        <Footer />
      </div>
    </Router>
  );
}
