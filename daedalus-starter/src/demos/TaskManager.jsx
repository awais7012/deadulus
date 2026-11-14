// Daedalus 2.0 — demo: task manager (complete CRUD).
//
// Exercises: create, read, update, delete, filtering, derived progress, validation, empty states and
// toasts. This is the reference implementation for the CRUD rules in the knowledge base: one source
// array, immutable updates, ids from `nextId`, and a filter that is derived rather than stored.

import React from 'react'
import { AppShell } from '@/components/shared/layouts.jsx'
import { Grid, PageHeader, Row, Section, Stack } from '@/components/ui/layout.jsx'
import { Badge, Card, Progress, StatCard } from '@/components/ui/data.jsx'
import { Button } from '@/components/ui/actions.jsx'
import { FormField, Input, Select } from '@/components/ui/forms.jsx'
import { EmptyState } from '@/components/ui/feedback.jsx'
import { Tabs } from '@/components/ui/navigation.jsx'
import { Icon } from '@/components/ui/icons.jsx'
import { useToast } from '@/components/shared/hooks.jsx'
import { nextId, sortBy, validate, validators } from '@/components/shared/lib.js'
import { tasks as seed } from '@/data/sample.js'

const PRIORITY_TONE = { high: 'destructive', medium: 'warning', low: 'neutral' }

export default function TaskManager() {
  const toast = useToast()
  const [items, setItems] = React.useState(seed)
  const [title, setTitle] = React.useState('')
  const [priority, setPriority] = React.useState('medium')
  const [owner, setOwner] = React.useState('')
  const [error, setError] = React.useState(null)
  const [filter, setFilter] = React.useState('all')

  const total = items.length
  const done = items.filter((t) => t.done).length
  const pct = total === 0 ? 0 : Math.round((done / total) * 100)

  const visible = React.useMemo(() => {
    const list = filter === 'open' ? items.filter((t) => !t.done) : filter === 'done' ? items.filter((t) => t.done) : items
    return sortBy(list, (t) => ({ high: 0, medium: 1, low: 2 }[t.priority] ?? 3), 'asc')
  }, [items, filter])

  function addTask(event) {
    event.preventDefault()
    const message = validate(title, [validators.required, validators.minLength(3)])
    if (message) {
      setError(message)
      return
    }
    setError(null)
    const created = { id: nextId('task'), title: title.trim(), done: false, priority, owner: owner.trim() || 'Unassigned' }
    setItems((list) => [...list, created])       // immutable append
    setTitle('')
    setOwner('')
    toast.success('Task added', `“${created.title}” is on the board.`)
  }

  function toggle(id) {
    setItems((list) => list.map((t) => (t.id === id ? { ...t, done: !t.done } : t)))
  }

  function remove(id) {
    const removed = items.find((t) => t.id === id)
    setItems((list) => list.filter((t) => t.id !== id))
    toast.info('Task deleted', removed ? `“${removed.title}” was removed.` : undefined)
  }

  return (
    <AppShell
      brand="Taskboard"
      links={[
        { label: 'Tasks', href: '#demos/tasks', active: true },
        { label: 'Board', href: '#demos/tasks' },
        { label: 'Dashboard', href: '#demos/dashboard' },
      ]}
      footer={<Row between><span>© 2026 Taskboard</span><span className="dd-muted">{done} of {total} complete</span></Row>}
    >
      <Section size="tight">
        <PageHeader title="Your tasks" description="Add, complete, filter and delete. Everything updates in place." actions={<Badge variant="accent">{pct}% complete</Badge>} />

        <Grid min={14} gap={5} style={{ marginBottom: 'var(--space-6)' }}>
          <StatCard label="Total" value={total} icon="list" />
          <StatCard label="Done" value={done} icon="check-circle" hint="completed" />
          <StatCard label="Open" value={total - done} icon="clock" hint="still to do" />
        </Grid>

        <Grid min={22} gap={6}>
          <Card title="Add a task" subtitle="Title is required; the rest is optional.">
            <form onSubmit={addTask} noValidate>
              <Stack gap={4}>
                <FormField label="Task title" required error={error} htmlFor="new-task">
                  <Input
                    id="new-task"
                    value={title}
                    onChange={(e) => { setTitle(e.target.value); if (error) setError(null) }}
                    placeholder="e.g. Write the retrieval tests"
                    aria-invalid={error ? true : undefined}
                  />
                </FormField>
                <Row gap={4}>
                  <div style={{ flex: '1 1 10rem' }}>
                    <Select label="Priority" value={priority} onChange={(e) => setPriority(e.target.value)} options={[
                      { value: 'high', label: 'High' },
                      { value: 'medium', label: 'Medium' },
                      { value: 'low', label: 'Low' },
                    ]} />
                  </div>
                  <div style={{ flex: '1 1 10rem' }}>
                    <Input label="Owner" value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Optional" />
                  </div>
                </Row>
                <Row gap={3}>
                  <Button type="submit" icon="plus">Add task</Button>
                  <Button type="button" variant="ghost" onClick={() => { setTitle(''); setOwner(''); setError(null) }}>Clear</Button>
                </Row>
              </Stack>
            </form>
          </Card>

          <Card variant="flush">
            <div style={{ padding: 'var(--space-6) var(--space-6) 0' }}>
              <Progress label="Completion" value={pct} />
            </div>
            <div style={{ padding: 'var(--space-5) var(--space-6) 0' }}>
              <Tabs
                value={filter}
                onChange={setFilter}
                tabs={[
                  { id: 'all', label: `All (${items.length})` },
                  { id: 'open', label: `Open (${total - done})` },
                  { id: 'done', label: `Done (${done})` },
                ]}
              />
            </div>
            <div style={{ padding: 'var(--space-4) var(--space-6) var(--space-6)' }}>
              {visible.length === 0 ? (
                <EmptyState
                  icon={filter === 'done' ? 'check-circle' : 'list'}
                  title={filter === 'done' ? 'Nothing completed yet' : 'No open tasks'}
                  description={filter === 'done' ? 'Tick a task and it will appear here.' : 'Add a task above to get started.'}
                  action={filter !== 'all' ? <Button variant="secondary" onClick={() => setFilter('all')}>Show all tasks</Button> : null}
                />
              ) : (
                <ul className="dd-stack" style={{ gap: 0, listStyle: 'none', padding: 0 }}>
                  {visible.map((task) => (
                    <li key={task.id} className="dd-cart-item" style={{ borderTop: 'none' }}>
                      <label className="dd-check" style={{ gap: 'var(--space-3)' }}>
                        <input type="checkbox" checked={task.done} onChange={() => toggle(task.id)} aria-label={`Mark “${task.title}” ${task.done ? 'incomplete' : 'complete'}`} />
                      </label>
                      <div className="dd-grow" style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, textDecoration: task.done ? 'line-through' : 'none', color: task.done ? 'var(--text-muted)' : 'var(--text)' }}>
                          {task.title}
                        </div>
                        <div className="dd-hint">{task.owner}</div>
                      </div>
                      <Badge variant={PRIORITY_TONE[task.priority] || 'neutral'}>{task.priority}</Badge>
                      <button type="button" className="dd-icon-btn" aria-label={`Delete “${task.title}”`} onClick={() => remove(task.id)}>
                        <Icon name="trash" size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </Grid>

        <p className="dd-hint" style={{ marginTop: 'var(--space-8)' }}>
          Data lives in one array; the checkboxes, the counters and the progress bar all read from it.
        </p>
      </Section>
    </AppShell>
  )
}
