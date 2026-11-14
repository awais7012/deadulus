// Daedalus 2.0 — demo: admin dashboard.
//
// Exercises: DashboardLayout (sidebar shell), StatCard, LineChart/BarChart/ChartContainer, DataTable
// with sorting + pagination, Progress, Accordion, Badge, SearchInput, Alert.
// The table demonstrates the "derive, don't duplicate" rule: sorting and paging are computed from the
// source array, never stored as a second copy of the data.

import React from 'react'
import { Stack, Row, Grid, PageHeader, Section } from '@/components/ui/layout.jsx'
import { Badge, Card, DataTable, Progress, StatCard, Accordion } from '@/components/ui/data.jsx'
import { BarChart, ChartContainer, ChartLegend, LineChart } from '@/components/ui/charts.jsx'
import { Alert } from '@/components/ui/feedback.jsx'
import { SearchInput } from '@/components/ui/forms.jsx'
import { Button } from '@/components/ui/actions.jsx'
import { DashboardLayout } from '@/components/shared/layouts.jsx'
import { matchesQuery, sortBy } from '@/components/shared/lib.js'
import { formatPrice } from '@/components/ui/commerce.jsx'
import { metrics, products, revenueSeries } from '@/data/sample.js'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export default function Dashboard() {
  const [query, setQuery] = React.useState('')
  const [sortKey, setSortKey] = React.useState('name')
  const [sortDir, setSortDir] = React.useState('asc')

  const rows = React.useMemo(() => {
    const filtered = products.filter((p) => matchesQuery(p, query, ['name', 'category']))
    return sortBy(filtered, sortKey, sortDir)
  }, [query, sortKey, sortDir])

  function onSort(key) {
    if (key === sortKey) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  const columns = [
    { key: 'name', label: 'Product', sortable: true },
    { key: 'category', label: 'Category', sortable: true },
    {
      key: 'price',
      label: 'Price',
      sortable: true,
      align: 'right',
      render: (row) => <span className="dd-price">{formatPrice(row.price)}</span>,
    },
    {
      key: 'stock',
      label: 'Stock',
      sortable: true,
      align: 'right',
      render: (row) => (
        <Badge variant={row.stock === 0 ? 'destructive' : row.stock < 5 ? 'warning' : 'success'}>
          {row.stock === 0 ? 'Out' : `${row.stock} left`}
        </Badge>
      ),
    },
  ]

  const navItems = [
    { label: 'Overview', href: '#demos/dashboard', icon: 'grid', active: true },
    { label: 'Catalogue', href: '#demos/dashboard', icon: 'package', badge: products.length },
    { label: 'Customers', href: '#demos/dashboard', icon: 'users' },
    { label: 'Orders', href: '#demos/dashboard', icon: 'cart', badge: 3 },
    { label: 'Settings', href: '#demos/dashboard', icon: 'settings' },
  ]

  return (
    <DashboardLayout
      brand="Northwind Admin"
      navItems={navItems}
      title="Workspace"
      headerActions={<Button size="sm" variant="secondary" icon="plus">New product</Button>}
    >
      <Section size="tight">
        <PageHeader
          title="Overview"
          description="Catalogue health, revenue trend and the product table."
          actions={<Badge variant="accent" icon="check-circle">All systems normal</Badge>}
        />

        <Grid min={13} gap={5} style={{ marginBottom: 'var(--space-6)' }}>
          {metrics.map((m) => (
            <StatCard key={m.id} label={m.label} value={m.value} delta={m.delta} icon={m.icon} hint="vs previous stage" />
          ))}
        </Grid>

        <Grid min={20} gap={6} style={{ marginBottom: 'var(--space-8)' }}>
          <ChartContainer
            title="Monthly revenue"
            description="Rolling twelve months, in thousands."
            legend={<ChartLegend items={[{ label: 'Revenue' }, { label: 'Target', color: 'var(--border-strong)' }]} />}
          >
            <LineChart values={revenueSeries} labels={MONTHS} dots summary="Revenue rose from 12 to 61 over twelve months" />
          </ChartContainer>

          <ChartContainer title="Units by month" description="Same period, units sold.">
            <BarChart values={revenueSeries.map((v) => Math.round(v * 1.6))} labels={MONTHS} summary="Units by month, peak in December" />
          </ChartContainer>
        </Grid>

        <Grid min={22} gap={6}>
          <Card title="Catalogue" subtitle={`${rows.length} of ${products.length} products`} actions={<div style={{ minWidth: '13rem' }}><SearchInput value={query} onChange={(e) => setQuery(e.target.value)} label="Filter catalogue" /></div>}>
            <DataTable
              columns={columns}
              data={rows}
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={onSort}
              pageSize={5}
              caption="Products"
              emptyMessage="No products match that filter."
            />
          </Card>

          <Stack gap={5}>
            <Card title="Stock health">
              <Stack gap={4}>
                <Progress label="In stock" value={(products.filter((p) => p.stock > 5).length / products.length) * 100} />
                <Progress label="Low stock" value={(products.filter((p) => p.stock > 0 && p.stock <= 5).length / products.length) * 100} />
                <Progress label="Out of stock" value={(products.filter((p) => p.stock === 0).length / products.length) * 100} />
              </Stack>
            </Card>

            <Alert variant="warning" title="Two products need attention" dismissible>
              Reusable Filter and Cupping Set are nearly out of stock.
            </Alert>

            <Card title="Operational notes">
              <Accordion
                items={[
                  { id: 'a1', title: 'How is revenue calculated?', content: <p>Monthly order totals, including refunds, rounded to thousands.</p> },
                  { id: 'a2', title: 'Why is stock shown as a badge?', content: <p>Colour carries meaning consistently: green healthy, amber low, red out.</p> },
                  { id: 'a3', title: 'Where do the numbers live?', content: <p><code className="dd-mono">src/data/sample.js</code> — one source, read by every panel.</p> },
                ]}
              />
            </Card>

            <Row gap={3}>
              <Button variant="secondary" icon="external">Export CSV</Button>
              <Button variant="ghost" icon="settings">Configure</Button>
            </Row>
          </Stack>
        </Grid>
      </Section>
    </DashboardLayout>
  )
}
