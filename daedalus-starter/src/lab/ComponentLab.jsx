// Daedalus 2.0 — the component lab (`#lab`).
//
// A deterministic page that mounts each component in a known state so behaviour can be asserted from
// the outside (tools/check_components.py drives it with a real browser: keyboard, ARIA, variants,
// defensive rendering). It is scaffolding, not part of a generated app: it is excluded from the
// manifest and is not imported by any demo.

import React from 'react'
import { Container, Section, Stack, Row, Grid } from '@/components/ui/layout.jsx'
import { Button, IconButton, DropdownMenu, ActionMenu, LinkButton } from '@/components/ui/actions.jsx'
import { Badge, Card, DataTable, Progress, StatCard, Avatar, Accordion, Table } from '@/components/ui/data.jsx'
import { Input, Select, Checkbox, Switch, RadioGroup, SearchInput, Textarea } from '@/components/ui/forms.jsx'
import { Alert, Dialog, EmptyState, ErrorState, Modal, Toast, LoadingSpinner, Skeleton } from '@/components/ui/feedback.jsx'
import { Navbar, Pagination, Tabs, Breadcrumb } from '@/components/ui/navigation.jsx'
import { ProductCard, PriceDisplay, QuantitySelector, ProductGallery, formatPrice, CartItem } from '@/components/ui/commerce.jsx'
import { ChartContainer, LineChart, ChartLegend } from '@/components/ui/charts.jsx'
import { Icon } from '@/components/ui/icons.jsx'

export default function ComponentLab() {
  const [tab, setTab] = React.useState('one')
  const [page, setPage] = React.useState(2)
  const [switchOn, setSwitchOn] = React.useState(true)
  const [checked, setChecked] = React.useState(false)
  const [radio, setRadio] = React.useState('a')
  const [modal, setModal] = React.useState(false)
  const [dialog, setDialog] = React.useState(false)
  const [qty, setQty] = React.useState(2)
  const [query, setQuery] = React.useState('')

  return (
    <Container>
      <Section size="tight">
        <h1 className="dd-h1" id="lab-title">Component lab</h1>
        <p className="dd-lead">Every component mounted in a known state, for behaviour assertions.</p>

        <Grid min={22} gap={6}>
          <Card title="1. Actions and variants" id="lab-actions">
            <Stack gap={4}>
              <Row gap={2} data-testid="button-variants">
                <Button variant="primary" data-variant="primary">Primary</Button>
                <Button variant="secondary" data-variant="secondary">Secondary</Button>
                <Button variant="outline" data-variant="outline">Outline</Button>
                <Button variant="ghost" data-variant="ghost">Ghost</Button>
                <Button variant="destructive" data-variant="destructive">Destructive</Button>
              </Row>
              <Row gap={2}>
                <Button size="sm">Small</Button>
                <Button size="md">Medium</Button>
                <Button size="lg">Large</Button>
                <Button loading>Loading</Button>
                <Button disabled>Disabled</Button>
                <Button variant="not-a-real-variant">Fallback variant</Button>
              </Row>
              <Row gap={2}>
                <IconButton label="Settings" icon="settings" />
                <IconButton label="Delete" icon="trash" variant="destructive" />
                <IconButton label="Small icon" icon="star" size="sm" />
              </Row>
              <Row gap={2}>
                <LinkButton href="#lab">Link button</LinkButton>
                <DropdownMenu label="Menu" items={[{ label: 'First', icon: 'check' }, { label: 'Second' }, { label: 'Danger', variant: 'destructive' }]} />
                <ActionMenu label="Row actions" items={[{ label: 'Edit', icon: 'edit' }, { label: 'Duplicate' }, { label: 'Delete', variant: 'destructive' }]} />
              </Row>
            </Stack>
          </Card>

          <Card title="2. Tabs, pagination, breadcrumb">
            <Stack gap={5}>
              <div id="lab-tabs">
              <Tabs
                value={tab}
                onChange={setTab}
                tabs={[
                  { id: 'one', label: 'First tab', content: <p id="tab-content-one">Content of the first tab.</p> },
                  { id: 'two', label: 'Second tab', content: <p id="tab-content-two">Content of the second tab.</p> },
                  { id: 'three', label: 'Third tab', content: <p>Content of the third tab.</p> },
                ]}
              />
              </div>
              <Pagination page={page} pages={7} onChange={setPage} />
              <Breadcrumb items={[{ label: 'Home', href: '#lab' }, { label: 'Library', href: '#lab' }, { label: 'Lab' }]} />
            </Stack>
          </Card>

          <Card title="3. Forms">
            <Stack gap={4}>
              <Input label="Your name" placeholder="Ada Lovelace" />
              <Input label="With error" defaultValue="bad@" error="Enter a valid email address." hint="We never share this." />
              <Select label="Category" options={[{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]} />
              <Textarea label="Notes" placeholder="Anything else?" />
              <SearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search components…" />
              <Checkbox label="Accept the terms" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
              <Switch label="Enable notifications" checked={switchOn} onChange={(e) => setSwitchOn(e.target.checked)} />
              <RadioGroup
                name="lab-radio"
                legend="Plan"
                value={radio}
                onChange={(e) => setRadio(e.target.value)}
                options={[{ value: 'a', label: 'Alpha plan' }, { value: 'b', label: 'Beta plan' }]}
              />
            </Stack>
          </Card>

          <Card title="4. Feedback and dialogs">
            <Stack gap={4}>
              <Alert variant="info" title="Information">Neutral information message.</Alert>
              <Alert variant="success" title="Saved">Your changes were saved.</Alert>
              <Alert variant="warning" title="Careful">This action has side effects.</Alert>
              <Alert variant="destructive" title="Failed">The action could not be completed.</Alert>
              <Row gap={3}>
                <Button onClick={() => setModal(true)} data-testid="open-modal">Open modal</Button>
                <Button variant="secondary" onClick={() => setDialog(true)}>Open dialog</Button>
              </Row>
              <LoadingSpinner />
              <Skeleton lines={3} />
              <EmptyState title="No items yet" description="Add one to get started." action={<Button size="sm">Add item</Button>} />
              <ErrorState code="CART_SAVE_FAILED" error="TypeError: cannot read properties of undefined (reading 'id')" />
              <div style={{ position: 'relative', height: '8rem' }}>
                <Toast variant="success" title="Toast title" message="Toast body" onDismiss={() => {}} />
              </div>
            </Stack>
          </Card>

          <Card title="5. Data display">
            <Stack gap={5}>
              <Row gap={3}>
                <Badge>Neutral</Badge>
                <Badge variant="accent">Accent</Badge>
                <Badge variant="success" icon="check">Success</Badge>
                <Badge variant="warning">Warning</Badge>
                <Badge variant="destructive">Destructive</Badge>
                <Badge variant="outline">Outline</Badge>
                <Badge>{null}</Badge>
                <Badge>{undefined}</Badge>
                <Badge>{Number.NaN}</Badge>
              </Row>
              <Row gap={4}>
                <Avatar name="Ada Lovelace" />
                <Avatar name="Ada Lovelace" size="lg" />
                <Avatar name="Ada Lovelace" size="sm" />
                <Avatar name="Ada Lovelace" src="not-a-url.png" />
              </Row>
              <Row gap={4}>
                <StatCard label="With delta" value="42" delta={5.2} icon="chart" />
                <StatCard label="Missing value" value={null} />
                <StatCard label="Non-numeric value" value={Number.NaN} />
              </Row>
              <Stack gap={4}>
                <Progress label="Half" value={50} />
                <Progress label="Clamped high" value={480} />
                <Progress label="Clamped low" value={-40} />
                <Progress label="Indeterminate" />
              </Stack>
              <Table columns={['Name', 'Value']} rows={[['Alpha', '1'], ['Beta', '2']]} />
              <Table columns={['Name', 'Value']} rows={[]} emptyMessage="Nothing to show yet." />
              <DataTable
                columns={[
                  { key: 'name', label: 'Name', sortable: true },
                  { key: 'price', label: 'Price', align: 'right', render: (r) => formatPrice(r.price) },
                ]}
                data={[{ id: 1, name: 'Alpha', price: 10 }, { id: 2, name: 'Beta', price: 20 }, { id: 3, name: 'Gamma', price: 30 }]}
                pageSize={2}
                caption="Lab table"
              />
              <DataTable columns={[{ key: 'name', label: 'Name' }]} data={[]} emptyMessage="The lab table is empty." />
              <Accordion items={[{ id: 'x1', title: 'First panel', content: <p id="acc-x1">Panel one body.</p> }, { id: 'x2', title: 'Second panel', content: <p>Panel two body.</p> }]} />
            </Stack>
          </Card>

          <Card title="6. Commerce and charts">
            <Stack gap={5}>
              <Grid min={14} gap={4}>
                <ProductCard product={{ id: 'x', name: 'Lab product', price: 12.5, compareAt: 20, stock: 4, emoji: '🧪', hue: 200 }} />
                <ProductCard product={{ id: 'y', name: 'Out of stock', price: 9, stock: 0, emoji: '🧪', hue: 20 }} />
                <ProductCard product={null} />
                <ProductCard product={{ id: 'z', name: 'No price', emoji: '🧪' }} />
              </Grid>
              <Row gap={4}>
                <PriceDisplay value={19.99} compareAt={29.99} />
                <PriceDisplay value={Number.NaN} />
                <PriceDisplay value={'12.5'} />
              </Row>
              <Row gap={4}>
                <QuantitySelector value={qty} onChange={setQty} min={1} max={5} />
                <ProductGallery items={[{ emoji: '☕️', hue: 24, label: 'Front' }, { emoji: '🫖', hue: 205, label: 'Side' }]} />
              </Row>
              <CartItem item={{ id: 'c1', name: 'Lab line item', price: 12.5, quantity: 3, emoji: '🧪' }} onQuantity={() => {}} onRemove={() => {}} />
              <ChartContainer title="Lab chart" legend={<ChartLegend items={[{ label: 'Series A' }]} />}>
                <LineChart values={[4, 8, 6, 12, 9]} labels={['A', 'B', 'C', 'D', 'E']} dots />
              </ChartContainer>
              <Row gap={3}>
                <Icon name="cart" size={20} title="Cart" />
                <Icon name="not-a-real-icon" />
                <Icon name={undefined} />
              </Row>
            </Stack>
          </Card>

          <Card title="7. Navigation">
            <Stack gap={4}>
              <Navbar brand="Lab brand" links={[{ label: 'Home', href: '#lab', active: true }, { label: 'Docs', href: '#lab' }]} actions={<Button size="sm">Action</Button>} />
            </Stack>
          </Card>
        </Grid>

        <Modal open={modal} onClose={() => setModal(false)} title="Lab modal" footer={<><Button variant="ghost" onClick={() => setModal(false)}>Cancel</Button><Button onClick={() => setModal(false)}>Confirm</Button></>}>
          <p>Modal body content.</p>
          <Input label="Focusable field" />
        </Modal>

        <Dialog open={dialog} onClose={() => setDialog(false)} title="Lab dialog" description="Confirm something." onConfirm={() => {}} />
      </Section>
    </Container>
  )
}
