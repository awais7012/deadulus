import { useState } from 'react';
import Header from './components/Header';
import Overview from './components/Overview';
import Products from './components/Products';
import Orders from './components/Orders';
import Footer from './components/Footer';

export default function App() {
  const [page, setPage] = useState('overview');

  return (
    <div className="app">
      <Header page={page} onNavigate={setPage} />
      <main className="main">
        <div className="container">
          {page === 'overview' && <Overview />}
          {page === 'products' && <Products />}
          {page === 'orders' && <Orders />}
        </div>
      </main>
      <Footer />
    </div>
  );
}
