// Daedalus 2.0 starter — the application entry.
//
// Routing decision: hash-based switching with no router dependency. The starter must build and run
// offline, and a generated app that needs multi-page navigation can add a router deliberately.
//
// The demo picker exists so the five reference applications can be built once and checked individually
// (`#demos/storefront`, `#demos/saas`, `#demos/dashboard`, `#demos/tasks`, `#demos/portfolio`).

import React from 'react'
import { Container, Row, Stack } from '@/components/ui/layout.jsx'
import { Badge } from '@/components/ui/data.jsx'
import { Button, DropdownMenu } from '@/components/ui/actions.jsx'
import { Tabs } from '@/components/ui/navigation.jsx'
import { ErrorBoundary } from '@/components/ui/feedback.jsx'
import Storefront from '@/demos/Storefront.jsx'
import SaasLanding from '@/demos/SaasLanding.jsx'
import Dashboard from '@/demos/Dashboard.jsx'
import TaskManager from '@/demos/TaskManager.jsx'
import Portfolio from '@/demos/Portfolio.jsx'
import ComponentLab from '@/lab/ComponentLab.jsx'

const DEMOS = {
  storefront: { label: 'E-commerce', Component: Storefront, theme: 'neutral' },
  saas: { label: 'SaaS landing', Component: SaasLanding, theme: 'saas' },
  dashboard: { label: 'Dashboard', Component: Dashboard, theme: 'neutral' },
  tasks: { label: 'Task manager', Component: TaskManager, theme: 'saas' },
  portfolio: { label: 'Portfolio', Component: Portfolio, theme: 'editorial' },
  // `lab` is starter scaffolding for behaviour tests; a generated app does not use it.
  lab: { label: 'Component lab', Component: ComponentLab, theme: 'neutral' },
}

const THEMES = ['neutral', 'saas', 'editorial']

function useHashRoute() {
  const read = () => {
    const hash = typeof window === 'undefined' ? '' : window.location.hash.replace(/^#\/?/, '')
    const key = hash.split('/').filter(Boolean).pop()
    return DEMOS[key] ? key : 'storefront'
  }
  const [route, setRoute] = React.useState(read)
  React.useEffect(() => {
    const onChange = () => setRoute(read())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export default function App() {
  const route = useHashRoute()
  const [theme, setTheme] = React.useState(DEMOS[route].theme)
  const [dark, setDark] = React.useState(false)

  // The theme is a token override on the document element, so everything inside restyles at once.
  React.useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    document.documentElement.setAttribute('data-mode', dark ? 'dark' : 'light')
  }, [theme, dark])

  React.useEffect(() => {
    setTheme(DEMOS[route].theme)
  }, [route])

  const { Component } = DEMOS[route]

  return (
    <div className="dd-stack" style={{ minHeight: '100dvh' }}>
      {/* The demo chooser is starter scaffolding: a generated app replaces this whole block,
          and keeps only the theme wiring it needs. */}
      <div style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
        <Container>
          <Row between gap={4} style={{ paddingBlock: 'var(--space-3)' }}>
            <Row gap={3}>
              <Badge variant="accent">Daedalus 2.0 starter</Badge>
              <span className="dd-hint dd-hidden-mobile">Five reference applications</span>
            </Row>
            <Row gap={3}>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setDark((v) => !v)}
                aria-pressed={dark}
              >
                {dark ? 'Light mode' : 'Dark mode'}
              </Button>
              <DropdownMenu
                label={`Theme: ${theme}`}
                size="sm"
                align="right"
                items={THEMES.map((name) => ({
                  label: name === theme ? `${name} ✓` : name,
                  onSelect: () => setTheme(name),
                }))}
              />
            </Row>
          </Row>
        </Container>
      </div>

      <Container>
        <div style={{ paddingBlock: 'var(--space-5)' }}>
          <Tabs
            value={route}
            onChange={(id) => { window.location.hash = `demos/${id}` }}
            tabs={Object.entries(DEMOS).map(([id, demo]) => ({ id, label: demo.label }))}
          />
        </div>
      </Container>

      <ErrorBoundary>
        <Component />
      </ErrorBoundary>

      <Stack gap={2} style={{ marginTop: 'auto' }}>
        <Container>
          <p className="dd-hint" style={{ paddingBlock: 'var(--space-6)' }}>
            Protected components: <code className="dd-mono">src/components/ui</code> ·
            Controlled: <code className="dd-mono">src/components/shared</code> ·
            Model-owned: <code className="dd-mono">src/components/generated</code>
          </p>
        </Container>
      </Stack>
    </div>
  )
}
