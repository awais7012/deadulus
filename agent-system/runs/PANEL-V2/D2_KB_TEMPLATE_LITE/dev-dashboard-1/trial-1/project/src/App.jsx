import React, { useState, useMemo } from 'react';
import { stats, products, months } from './data.js';
import { Container, Section, Stack, Grid, Card, Button, Badge, Icon, ProductGrid, ProductCard, PriceDisplay, QuantitySelector, SearchInput, Select, EmptyState } from '@/components/ui';

const Dashboard = () => {
  const [selected, setSelected] = useState('Overview');
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState('name');
  const [sortDir, setSortDir] = useState('asc');

  const visibleProducts = useMemo(() => {
    const filtered = products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
    return filtered.sort((a, b) => {
      if (a[sortKey] < b[sortKey]) return sortDir === 'asc' ? -1 : 1;
      if (a[sortKey] > b[sortKey]) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [search, sortKey, sortDir]);

  const handleSort = (key) => {
    if (key === sortKey) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  return (
    <Container width="lg">
      <Section size="normal" id="header">
        <h1>Coffee Shop Analytics</h1>
        <nav>
          <Button variant="primary" onClick={() => setSelected('Overview')} disabled={selected === 'Overview'}>Overview</Button>
          <Button variant="primary" onClick={() => setSelected('Products')} disabled={selected === 'Products'}>Products</Button>
          <Button variant="primary" onClick={() => setSelected('Orders')} disabled={selected === 'Orders'}>Orders</Button>
        </nav>
      </Section>

      {selected === 'Overview' && (
        <Section size="normal" id="overview">
          <Stack gap={4}>
            <Card variant="default">
              <h2>Revenue</h2>
              <PriceDisplay value={stats.revenue} />
            </Card>
            <Card variant="default">
              <h2>Orders</h2>
              <Badge variant="neutral">{stats.orders}</Badge>
            </Card>
            <Card variant="default">
              <h2>Customers</h2>
              <Badge variant="neutral">{stats.customers}</Badge>
            </Card>
            <Card variant="default">
              <h2>Refund Rate</h2>
              <Badge variant="neutral">{stats.refundRate}%</Badge>
            </Card>
          </Stack>
        </Section>
      )}

      {selected === 'Products' && (
        <Section size="normal" id="products">
          <Stack gap={4}>
            <SearchInput value={search} onChange={e => setSearch(e.target.value)} />
            <Grid min={16} gap={6}>
              {visibleProducts.length > 0 ? (
                visibleProducts.map(p => (
                  <ProductCard key={p.id} product={p} onAdd={() => {}} action={<Button icon="plus">Add to Cart</Button>} />
                ))
              ) : (
                <EmptyState title="No products match" action={<Button icon="plus">New Product</Button>} />
              )}
            </Grid>
          </Stack>
        </Section>
      )}

      {selected === 'Orders' && (
        <Section size="normal" id="orders">
          <Stack gap={4}>
            <h2>Orders</h2>
            <div className="chart">
              {months.map((month, index) => (
                <div key={index} className="bar" style={{ height: `${Math.random() * 50 + 20}%` }}></div>
              ))}
            </div>
            <Table products={visibleProducts} onSort={handleSort} />
          </Stack>
        </Section>
      )}
    </Container>
  );
};

const Table = ({ products, onSort }) => {
  const headers = ['Name', 'Category', 'Price', 'Stock'];

  return (
    <table>
      <thead>
        <tr>
          {headers.map((header, index) => (
            <th key={index} onClick={() => onSort(header)}>{header}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {products.length > 0 ? (
          products.map(p => (
            <tr key={p.id}>
              <td>{p.name}</td>
              <td>{p.category}</td>
              <td><PriceDisplay value={p.price} /></td>
              <td><QuantitySelector value={p.stock} min={0} onChange={() => {}} /></td>
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan={4}>No products match</td>
          </tr>
        )}
      </tbody>
    </table>
  );
};

export default Dashboard;
