import React, { useState, useMemo } from 'react';
import { stats, products, months } from './data.js';
import { Container, Section, Stack, Grid, Card, Button, Badge, Icon, ProductGrid, ProductCard, PriceDisplay, QuantitySelector, SearchInput, Select, EmptyState } from '@/components/ui';

const Dashboard = () => {
  const [sortKey, setSortKey] = useState('name');
  const [sortDir, setSortDir] = useState('asc');
  const [query, setQuery] = useState('');

  const sortedProducts = useMemo(() => {
    return products
      .filter(p => p.name.toLowerCase().includes(query.toLowerCase()))
      .sort((a, b) => {
        if (a[sortKey] < b[sortKey]) return sortDir === 'asc' ? -1 : 1;
        if (a[sortKey] > b[sortKey]) return sortDir === 'asc' ? 1 : -1;
        return 0;
      });
  }, [sortKey, sortDir, query]);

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
      <Section size="normal" subtitle="Overview">
        <Grid min={16} gap={6}>
          <Card variant="default" actions={<Button icon="arrow-up" iconAfter>Revenue</Button>} footer={<PriceDisplay value={stats.revenue} />}>
            <Badge variant="neutral">Revenue</Badge>
          </Card>
          <Card variant="default" actions={<Button icon="shopping-cart" iconAfter>Orders</Button>} footer={<Badge variant="neutral">{stats.orders}</Badge>}>
            <Badge variant="neutral">Orders</Badge>
          </Card>
          <Card variant="default" actions={<Button icon="user" iconAfter>Customers</Button>} footer={<Badge variant="neutral">{stats.customers}</Badge>}>
            <Badge variant="neutral">Customers</Badge>
          </Card>
          <Card variant="default" actions={<Button icon="dollar-sign" iconAfter>Refund Rate</Button>} footer={<PriceDisplay value={stats.refundRate} compareAt={10} />}>
            <Badge variant="neutral">Refund Rate</Badge>
          </Card>
        </Grid>
      </Section>
      <Section size="normal" subtitle="Sales">
        <div className="chart">
          {months.map((month, index) => (
            <div key={index} className="bar" style={{ height: `${Math.random() * 50 + 20}%` }}></div>
          ))}
        </div>
      </Section>
      <Section size="normal" subtitle="Products">
        <SearchInput value={query} onChange={setQuery} />
        <ProductGrid products={sortedProducts} />
      </Section>
    </Container>
  );
};

export default Dashboard;
