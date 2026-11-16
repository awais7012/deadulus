import React, { useState } from 'react';
import { stats, products, months } from './data';
import { Container, Section, Stack, Grid, Card, Button, Badge, Icon, EmptyState, SearchInput } from '@/components/ui';

const App = () => {
  const [activeTab, setActiveTab] = useState('Overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortColumn, setSortColumn] = useState(null);
  const [sortDirection, setSortDirection] = useState(null);

  const filteredProducts = products.filter(product => 
    product.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sortedProducts = filteredProducts.sort((a, b) => {
    if (sortColumn === null) return 0;
    const aValue = a[sortColumn];
    const bValue = b[sortColumn];
    if (sortDirection === 'asc') return aValue < bValue ? -1 : 1;
    return aValue > bValue ? -1 : 1;
  });

  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  return (
    <Container width="lg">
      <Section size="normal" id="header">
        <h1>Coffee Shop Analytics</h1>
        <nav>
          <Button variant="primary" onClick={() => setActiveTab('Overview')} disabled={activeTab === 'Overview'}>Overview</Button>
          <Button variant="primary" onClick={() => setActiveTab('Products')} disabled={activeTab === 'Products'}>Products</Button>
          <Button variant="primary" onClick={() => setActiveTab('Orders')} disabled={activeTab === 'Orders'}>Orders</Button>
        </nav>
      </Section>
      <Section size="normal" id="overview" style={{ display: activeTab === 'Overview' ? 'block' : 'none' }}>
        <Grid min={16} gap={6}>
          <Card variant="default">
            <h2>Revenue</h2>
            <h3>${stats.revenue.toFixed(2)}</h3>
          </Card>
          <Card variant="default">
            <h2>Orders</h2>
            <h3>{stats.orders}</h3>
          </Card>
          <Card variant="default">
            <h2>Customers</h2>
            <h3>{stats.customers}</h3>
          </Card>
          <Card variant="default">
            <h2>Refund Rate</h2>
            <h3>{stats.refundRate}%</h3>
          </Card>
        </Grid>
        <div style={{ height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column' }}>
            {months.map((month, index) => (
              <div key={index} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
                <span>{month}</span>
                <span style={{ width: '50px', height: '20px', backgroundColor: 'var(--surface)', borderRadius: '4px' }}></span>
              </div>
            ))}
          </div>
        </div>
      </Section>
      <Section size="normal" id="products" style={{ display: activeTab === 'Products' ? 'block' : 'none' }}>
        <SearchInput value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
        <Grid min={16} gap={6}>
          {sortedProducts.map((product, index) => (
            <Card key={index} variant="default">
              <h2>{product.name}</h2>
              <p>{product.description}</p>
              <p>${product.price}</p>
            </Card>
          ))}
        </Grid>
      </Section>
    </Container>
  );
};

export default App;
