import React, { useState, useMemo } from 'react';
import { stats, products, months } from './data.js';
import { Container, Section, Stack, Grid, Card, Button, Badge, Icon, ProductGrid, ProductCard, PriceDisplay, QuantitySelector, SearchInput, Select, EmptyState } from '@/components/ui';

const Dashboard = () => {
  const [activeTab, setActiveTab] = useState('Overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState('name');
  const [sortDir, setSortDir] = useState('asc');

  const filteredProducts = useMemo(() => {
    return products.filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [searchQuery]);

  const sortedProducts = useMemo(() => {
    return filteredProducts.slice().sort((a, b) => {
      if (a[sortKey] < b[sortKey]) return sortDir === 'asc' ? -1 : 1;
      if (a[sortKey] > b[sortKey]) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredProducts, sortKey, sortDir]);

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
      <Section size="normal" subtitle="Analytics Dashboard">
        <nav>
          <Button variant="primary" onClick={() => setActiveTab('Overview')} disabled={activeTab === 'Overview'}>Overview</Button>
          <Button variant="primary" onClick={() => setActiveTab('Products')} disabled={activeTab === 'Products'}>Products</Button>
          <Button variant="primary" onClick={() => setActiveTab('Orders')} disabled={activeTab === 'Orders'}>Orders</Button>
        </nav>
      </Section>

      {activeTab === 'Overview' && (
        <Section size="normal" subtitle="Key Metrics">
          <Grid min={16} gap={6}>
            <Card variant="default">
              <h3>Revenue</h3>
              <PriceDisplay value={stats.revenue} />
            </Card>
            <Card variant="default">
              <h3>Orders</h3>
              <Badge variant="neutral">{stats.orders}</Badge>
            </Card>
            <Card variant="default">
              <h3>Customers</h3>
              <Badge variant="neutral">{stats.customers}</Badge>
            </Card>
            <Card variant="default">
              <h3>Refund Rate</h3>
              <Badge variant="neutral">{stats.refundRate}%</Badge>
            </Card>
          </Grid>
        </Section>
      )}

      {activeTab === 'Products' && (
        <Section size="normal" subtitle="Products">
          <SearchInput value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
          <Table products={sortedProducts} onSort={handleSort} />
        </Section>
      )}

      {activeTab === 'Orders' && (
        <Section size="normal" subtitle="Orders">
          <OrderList />
        </Section>
      )}
    </Container>
  );
};

const Table = ({ products, onSort }) => {
  return (
    <Stack gap={4}>
      <Grid min={16} gap={6}>
        <Card variant="default" actions={<Button icon="sort" onClick={() => onSort('name')} />}>
          <h3>Name</h3>
        </Card>
        <Card variant="default" actions={<Button icon="sort" onClick={() => onSort('category')} />}>
          <h3>Category</h3>
        </Card>
        <Card variant="default" actions={<Button icon="sort" onClick={() => onSort('price')} />}>
          <h3>Price</h3>
        </Card>
        <Card variant="default" actions={<Button icon="sort" onClick={() => onSort('stock')} />}>
          <h3>Stock</h3>
        </Card>
      </Grid>
      {products.length > 0 ? (
        products.map(p => (
          <Card variant="default" key={p.id}>
            <h3>{p.name}</h3>
            <p>{p.category}</p>
            <PriceDisplay value={p.price} />
            <QuantitySelector value={p.stock} min={0} onChange={() => {}} />
          </Card>
        ))
      ) : (
        <EmptyState title="No products match" action={<Button icon="search">Search again</Button>} />
      )}
    </Stack>
  );
};

const OrderList = () => {
  return (
    <Stack gap={4}>
      <Grid min={16} gap={6}>
        <Card variant="default">
          <h3>Order ID</h3>
        </Card>
        <Card variant="default">
          <h3>Date</h3>
        </Card>
        <Card variant="default">
          <h3>Customer</h3>
        </Card>
        <Card variant="default">
          <h3>Total</h3>
        </Card>
      </Grid>
      <EmptyState title="No orders yet" action={<Button icon="plus">New order</Button>} />
    </Stack>
  );
};

export default Dashboard;
