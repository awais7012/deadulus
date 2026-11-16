import React, { useState } from 'react';
import { stats, products } from './data';
import { Container, Section, Stack, Grid, Card, Button, Badge, Icon, EmptyState } from '@/components/ui';
import PriceDisplay from './PriceDisplay';
import SearchInput from './SearchInput';

const AnalyticsDashboard = () => {
  const [sortColumn, setSortColumn] = useState(null);
  const [sortOrder, setSortOrder] = useState('asc');
  const [searchTerm, setSearchTerm] = useState('');

  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortOrder('asc');
    }
  };

  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const sortedProducts = filteredProducts.sort((a, b) => {
    if (sortColumn === 'name') {
      return sortOrder === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
    } else if (sortColumn === 'category') {
      return sortOrder === 'asc' ? a.category.localeCompare(b.category) : b.category.localeCompare(a.category);
    } else if (sortColumn === 'price') {
      return sortOrder === 'asc' ? a.price - b.price : b.price - a.price;
    } else if (sortColumn === 'stock') {
      return sortOrder === 'asc' ? a.stock - b.stock : b.stock - a.stock;
    }
    return 0;
  });

  return (
    <Container width="lg">
      <Section size="normal" subtitle="Overview">
        <Grid min={16} gap={6}>
          <Card variant="default" footer={<Badge variant="neutral">Revenue</Badge>}>
            <PriceDisplay value={stats.revenue} />
          </Card>
          <Card variant="default" footer={<Badge variant="neutral">Orders</Badge>}>
            {stats.orders}
          </Card>
          <Card variant="default" footer={<Badge variant="neutral">Customers</Badge>}>
            {stats.customers}
          </Card>
          <Card variant="default" footer={<Badge variant="neutral">Refund Rate</Badge>}>
            {stats.refundRate}%
          </Card>
        </Grid>
      </Section>
      <Section size="normal" subtitle="Sales Overview">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>Sales in the last 6 months</h2>
          <Button variant="outline" icon="refresh" iconAfter>
            Refresh
          </Button>
        </div>
        <div style={{ height: 200, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between' }}>
            <div style={{ width: '20%', backgroundColor: '#f0f0f0', height: '100%' }}></div>
            <div style={{ width: '20%', backgroundColor: '#e0e0e0', height: '100%' }}></div>
            <div style={{ width: '20%', backgroundColor: '#d0d0d0', height: '100%' }}></div>
            <div style={{ width: '20%', backgroundColor: '#c0c0c0', height: '100%' }}></div>
            <div style={{ width: '20%', backgroundColor: '#b0b0b0', height: '100%' }}></div>
          </div>
          <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between' }}>
            <div style={{ width: '20%', backgroundColor: '#a0a0a0', height: '100%' }}></div>
            <div style={{ width: '20%', backgroundColor: '#909090', height: '100%' }}></div>
            <div style={{ width: '20%', backgroundColor: '#808080', height: '100%' }}></div>
            <div style={{ width: '20%', backgroundColor: '#707070', height: '100%' }}></div>
            <div style={{ width: '20%', backgroundColor: '#606060', height: '100%' }}></div>
          </div>
        </div>
      </Section>
      <Section size="normal" subtitle="Products">
        <Stack gap={4}>
          <SearchInput
            placeholder="Search products..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {sortedProducts.length > 0 ? (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th onClick={() => handleSort('name')}>
                    Name {sortColumn === 'name' && <Icon name="sort" />}
                  </th>
                  <th onClick={() => handleSort('category')}>
                    Category {sortColumn === 'category' && <Icon name="sort" />}
                  </th>
                  <th onClick={() => handleSort('price')}>
                    Price {sortColumn === 'price' && <Icon name="sort" />}
                  </th>
                  <th onClick={() => handleSort('stock')}>
                    Stock {sortColumn === 'stock' && <Icon name="sort" />}
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedProducts.map((product) => (
                  <tr key={product.id}>
                    <td>{product.name}</td>
                    <td>{product.category}</td>
                    <td>
                      <PriceDisplay value={product.price} />
                    </td>
                    <td>{product.stock}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <EmptyState title="No products match" action={<Button variant="primary">Add Product</Button>} />
          )}
        </Stack>
      </Section>
    </Container>
  );
};

export default AnalyticsDashboard;
