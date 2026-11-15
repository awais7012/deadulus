// Daedalus 2.0 — shared layouts (CONTROLLED zone).
//
// A layout is the *page skeleton*: skip link, header, main landmark, footer, and the two shell
// variants (marketing/commerce vs dashboard). Generated pages fill the middle; they never re-invent
// the frame, which is where most generated apps lose accessibility (no landmarks, no skip link, no
// heading order).

import React from 'react'
import { Navbar } from '../ui/navigation.jsx'
import { Container, Stack } from '../ui/layout.jsx'
import { Sidebar, SidebarNavigation } from '../ui/navigation.jsx'

/**
 * AppShell — navbar + main + footer, with a skip link and a single <main> landmark.
 *
 * @param {string} [props.brand]
 * @param {Array} [props.links]
 * @param {React.ReactNode} [props.actions]  navbar right-hand content
 * @param {React.ReactNode} [props.footer]
 * @param {boolean} [props.contained=true]
 */
export function AppShell({ brand, links, actions, footer, contained = true, children }) {
  return (
    <>
      <a className="dd-skip-link" href="#main">Skip to content</a>
      <Navbar brand={brand} links={links} actions={actions} />
      <main id="main" className="dd-main">
        {contained ? <Container>{children}</Container> : children}
      </main>
      {footer ? (
        <footer className="dd-footer">
          <Container>{footer}</Container>
        </footer>
      ) : null}
    </>
  )
}

/**
 * DashboardLayout — the sidebar shell: fixed navigation column plus a content area.
 *
 * @param {Array} props.navItems  SidebarNavigation items
 * @param {string} [props.title]  sidebar section title
 * @param {React.ReactNode} [props.headerActions]
 */
export function DashboardLayout({ brand, navItems = [], title = 'Navigation', navLabel = 'Section navigation', headerActions, children }) {
  return (
    <>
      <a className="dd-skip-link" href="#main">Skip to content</a>
      <div className="dd-shell">
        <Sidebar title={title}>
          <Stack gap={6}>
            {brand ? <p className="dd-navbar__brand">{brand}</p> : null}
            <SidebarNavigation items={navItems} label={navLabel} />
          </Stack>
        </Sidebar>
        <div className="dd-main">
          {/* The dashboard keeps a compact top bar on mobile so navigation stays reachable. */}
          <Navbar brand={brand} links={navItems.map(({ label, href, active }) => ({ label, href, active }))} actions={headerActions} className="dd-only-mobile" />
          <main id="main">
            <Container>{children}</Container>
          </main>
        </div>
      </div>
    </>
  )
}

/**
 * StoreLayout — commerce shell: navbar with a cart action, wide content, rich footer.
 */
export function StoreLayout({ brand, links, cartCount, onCartClick, footer, children }) {
  const actions = (
    <button type="button" className="dd-btn dd-btn-primary dd-btn-sm" onClick={onCartClick} aria-label={`Open cart, ${cartCount} items`}>
      Cart ({Number.isFinite(cartCount) ? cartCount : 0})
    </button>
  )
  return <AppShell brand={brand} links={links} actions={actions} footer={footer} contained={false}>{children}</AppShell>
}
