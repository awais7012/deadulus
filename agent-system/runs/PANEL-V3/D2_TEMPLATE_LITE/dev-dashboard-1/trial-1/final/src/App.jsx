import React, { useState } from 'react';
import { stats, products } from './data';
import { Container, Section, Stack, Grid, Card, Button, Badge, Icon, EmptyState } from '@/components/ui';

const AnalyticsDashboard = () => {
  const [activeSection, setActiveSection] = useState('Overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortedColumn, setSortedColumn] = useState(null);
  const [sortOrder, setSortOrder] = useState('asc');

  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSort = (column) => {
    if (sortedColumn === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortedColumn(column);
      setSortOrder('asc');
    }
  };

  const renderTable = () => {
    if (filteredProducts.length === 0) {
      return (
        <EmptyState
          title="No products match"
          action={<Button variant="primary">Add Product</Button>}
        />
      );
    }

    const sortedProducts = filteredProducts.sort((a, b) => {
      if (sortedColumn === 'name') {
        return sortOrder === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
      } else if (sortedColumn === 'category') {
        return sortOrder === 'asc' ? a.category.localeCompare(b.category) : b.category.localeCompare(a.category);
      } else if (sortedColumn === 'price') {
        return sortOrder === 'asc' ? a.price - b.price : b.price - a.price;
      } else if (sortedColumn === 'stock') {
        return sortOrder === 'asc' ? a.stock - b.stock : b.stock - a.stock;
      }
      return 0;
    });

    return (
      <table>
        <thead>
          <tr>
            <th onClick={() => handleSort('name')}>Name</th>
            <th onClick={() => handleSort('category')}>Category</th>
            <th onClick={() => handleSort('price')}>Price</th>
            <th onClick={() => handleSort('stock')}>Stock</th>
          </tr>
        </thead>
        <tbody>
          {sortedProducts.map(product => (
            <tr key={product.id}>
              <td>{product.name}</td>
              <td>{product.category}</td>
              <td>{product.price.toFixed(2)}</td>
              <td>{product.stock}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

  return (
    <Container width="lg">
      <Section size="normal" id="header">
        <h1>Coffee Shop Analytics</h1>
        <nav>
          <Button
            variant="primary"
            onClick={() => setActiveSection('Overview')}
            disabled={activeSection === 'Overview'}
          >
            Overview
          </Button>
          <Button
            variant="primary"
            onClick={() => setActiveSection('Products')}
            disabled={activeSection === 'Products'}
          >
            Products
          </Button>
          <Button
            variant="primary"
            onClick={() => setActiveSection('Orders')}
            disabled={activeSection === 'Orders'}
          >
            Orders
          </Button>
        </nav>
      </Section>

      {activeSection === 'Overview' && (
        <Section size="normal" id="overview">
          <Grid min={16} gap={6}>
            <Card variant="default">
              <h2>Revenue</h2>
              <p>${stats.revenue.toFixed(2)}</p>
            </Card>
            <Card variant="default">
              <h2>Orders</h2>
              <p>{stats.orders}</p>
            </Card>
            <Card variant="default">
              <h2>Customers</h2>
              <p>{stats.customers}</p>
            </Card>
            <Card variant="default">
              <h2>Refund Rate</h2>
              <p>{stats.refundRate}%</p>
            </Card>
          </Grid>
        </Section>
      )}

      {activeSection === 'Products' && (
        <Section size="normal" id="products">
          <SearchInput
            placeholder="Search products..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
          {renderTable()}
        </Section>
      )}

      {activeSection === 'Orders' && (
        <Section size="normal" id="orders">
          <h2>Orders</h2>
          <p>Coming soon...</p>
        </Section>
      )}
    </Container>
  );
};

export default AnalyticsDashboard;
