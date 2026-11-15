import React, { useState, useMemo } from 'react';
import { stats, products, months } from './data.js';
import { Container, Section, Stack, Grid, Card, Button, Badge, Icon, ProductGrid, ProductCard, PriceDisplay, QuantitySelector, SearchInput, Select, EmptyState } from '@/components/ui';

const Dashboard = () => {
  const [selected, setSelected] = useState('Overview');
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState('name');
  const [sortDir, setSortDir] = useState('asc');

  const visibleProducts = useMemo(() => {
    const matched = products.filter(p => p.name.toLowerCase().includes(query.toLowerCase()));
    return matched.sort((a, b) => {
      if (a[sortKey] < b[sortKey]) return sortDir === 'asc' ? -1 : 1;
      if (a[sortKey] > b[sortKey]) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [query, sortKey, sortDir]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  return (
    <Container width="lg">
      <Section size="normal" subtitle="Analytics Dashboard" />
      <Stack gap={4}>
        <Grid min={16} gap={6}>
          <Card variant="default" actions={<Button icon="eye" />}>
            <h3>Revenue</h3>
            <PriceDisplay value={stats.revenue} />
          </Card>
          <Card variant="default" actions={<Button icon="shopping_cart" />}>
            <h3>Orders</h3>
            <Badge variant="neutral">{stats.orders}</Badge>
          </Card>
          <Card variant="default" actions={<Button icon="people" />}>
            <h3>Customers</h3>
            <Badge variant="neutral">{stats.customers}</Badge>
          </Card>
          <Card variant="default" actions={<Button icon="dollar_sign" />}>
            <h3>Refund Rate</h3>
            <Badge variant="neutral">{stats.refundRate}%</Badge>
          </Card>
        </Grid>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div style={{ width: '100%', maxWidth: 600, overflowX: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 1rem' }}>
              {months.map((month, index) => (
                <div key={index} style={{ flex: 1, textAlign: 'center', padding: '0.5rem', borderRight: '1px solid var(--border)' }}>
                  {month}
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem' }}>
              {months.map((month, index) => (
                <div key={index} style={{ flex: 1, textAlign: 'center', padding: '0.5rem', borderRight: '1px solid var(--border)' }}>
                  {index % 2 === 0 ? '100' : '50'}
                </div>
              ))}
            </div>
          </div>
        </div>
        <Section size="normal" subtitle="Products" />
        <Stack gap={4}>
          <SearchInput value={query} onChange={setQuery} />
          <ProductGrid products={visibleProducts} />
        </Stack>
      </Stack>
    </Container>
  );
};

export default function App() {
  return <Dashboard />;
}
