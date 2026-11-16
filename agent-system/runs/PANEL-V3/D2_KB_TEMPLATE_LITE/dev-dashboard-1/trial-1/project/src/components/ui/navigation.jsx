// Daedalus 2.0 — navigation components (PROTECTED).
//
// Navbar, MobileNavigation, Sidebar, SidebarNavigation, Breadcrumb, Tabs, Pagination.
//
// Mobile behaviour decision: the navbar renders a menu button below 900px and the links inline above
// it (CSS-driven, not JS-measured), so there is no resize listener and no hydration mismatch. Tabs use
// the ARIA tab pattern with arrow-key navigation.

import React from 'react'
import { Icon } from './icons.jsx'

function cx(...parts) {
  return parts.filter(Boolean).join(' ')
}

const SAFE = (v, fallback = '') => (v === null || v === undefined || typeof v === 'object' ? fallback : String(v))

/**
 * Navbar — top application bar.
 *
 * @param {string} props.brand
 * @param {Array<{label: string, href?: string, onClick?: Function, active?: boolean}>} [props.links]
 * @param {React.ReactNode} [props.actions]  right-hand side (cart, avatar, buttons)
 * @param {React.ReactNode} [props.brandHref]  optional logo element
 */
export function Navbar({ brand = 'Daedalus', logo, links = [], actions, className = '' }) {
  const [menuOpen, setMenuOpen] = React.useState(false)
  const safeLinks = Array.isArray(links) ? links : []
  return (
    <header className={cx('dd-navbar', className)}>
      <div className="dd-container">
        <nav className="dd-navbar__inner" aria-label="Main">
          <a className="dd-navbar__brand dd-inline" href="#main" style={{ color: 'var(--text)' }}>
            {logo}
            {SAFE(brand, 'Daedalus')}
          </a>

          <div className="dd-navbar__links">
            {safeLinks.map((l, i) => (
              <a
                key={`${l.label}-${i}`}
                className="dd-navlink"
                href={l.href || '#'}
                aria-current={l.active ? 'page' : undefined}
                onClick={l.onClick}
              >
                {SAFE(l.label)}
              </a>
            ))}
          </div>

          <div className="dd-navbar__actions">
            {actions}
            {safeLinks.length ? (
              <button
                type="button"
                className="dd-icon-btn dd-menu-toggle"
                aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={menuOpen}
                aria-controls="dd-mobile-nav"
                onClick={() => setMenuOpen((v) => !v)}
              >
                <Icon name={menuOpen ? 'x' : 'menu'} size={20} />
              </button>
            ) : null}
          </div>
        </nav>
      </div>
      {menuOpen ? (
        <div className="dd-mobile-nav" id="dd-mobile-nav">
          <div className="dd-container">
            <div className="dd-stack">
              {safeLinks.map((l, i) => (
                <a
                  key={`${l.label}-m-${i}`}
                  className="dd-navlink"
                  href={l.href || '#'}
                  aria-current={l.active ? 'page' : undefined}
                  onClick={(e) => { setMenuOpen(false); if (l.onClick) l.onClick(e) }}
                >
                  {SAFE(l.label)}
                </a>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  )
}

/** MobileNavigation — the drawer on its own, if a page wants it without the bar. */
export function MobileNavigation({ links = [], open = false, onNavigate }) {
  if (!open) return null
  return (
    <div className="dd-mobile-nav" id="dd-mobile-nav">
      <div className="dd-container">
        <div className="dd-stack">
          {links.map((l, i) => (
            <a key={`${l.label}-${i}`} className="dd-navlink" href={l.href || '#'} aria-current={l.active ? 'page' : undefined}
               onClick={(e) => { if (onNavigate) onNavigate(); if (l.onClick) l.onClick(e) }}>
              {SAFE(l.label)}
            </a>
          ))}
        </div>
      </div>
    </div>
  )
}

/**
 * Sidebar — the fixed column of the dashboard shell (hidden below 900px, where the navbar menu covers it).
 *
 * @param {string} [props.title]
 */
export function Sidebar({ title = 'Navigation', children, className = '' }) {
  return (
    <aside className={cx('dd-sidebar', className)}>
      {title ? <p className="dd-sidebar__title">{SAFE(title)}</p> : null}
      {children}
    </aside>
  )
}

/**
 * SidebarNavigation — a vertical list of destinations.
 *
 * @param {Array<{label: string, href?: string, icon?: string, active?: boolean, onClick?: Function, badge?: string|number}>} props.items
 */
export function SidebarNavigation({ items = [], label = 'Section navigation' }) {
  return (
    <nav className="dd-sidenav" aria-label={label}>
      {items.map((item, i) => (
        <a
          key={`${item.label}-${i}`}
          className="dd-sidenav__item"
          href={item.href || '#'}
          aria-current={item.active ? 'page' : undefined}
          onClick={item.onClick}
        >
          {item.icon ? <Icon name={item.icon} size={16} /> : null}
          <span className="dd-grow">{SAFE(item.label)}</span>
          {item.badge !== undefined && item.badge !== null ? <span className="dd-badge">{SAFE(item.badge)}</span> : null}
        </a>
      ))}
    </nav>
  )
}

/**
 * Breadcrumb — path to the current page.
 *
 * @param {Array<{label: string, href?: string}>} props.items
 */
export function Breadcrumb({ items = [], label = 'Breadcrumb' }) {
  if (!items.length) return null
  return (
    <nav aria-label={label}>
      <ol className="dd-breadcrumb">
        {items.map((item, i) => {
          const last = i === items.length - 1
          return (
            <li key={`${item.label}-${i}`} className="dd-inline">
              {last || !item.href ? (
                <span aria-current={last ? 'page' : undefined}>{SAFE(item.label)}</span>
              ) : (
                <a href={item.href}>{SAFE(item.label)}</a>
              )}
              {!last ? <span className="dd-breadcrumb__sep" aria-hidden="true">/</span> : null}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/**
 * Tabs — ARIA tab pattern: roving tabindex, arrow keys, Home/End.
 *
 * @param {Array<{id: string, label: string, content?: React.ReactNode}>} props.tabs
 * @param {string} [props.value]  controlled id; uncontrolled when omitted
 * @param {Function} [props.onChange]
 */
export function Tabs({ tabs = [], value, onChange, className = '' }) {
  const first = tabs.length ? tabs[0].id : null
  const [internal, setInternal] = React.useState(first)
  const active = value !== undefined ? value : internal
  const refs = React.useRef([])

  function select(id) {
    if (value === undefined) setInternal(id)
    if (onChange) onChange(id)
  }

  function onKeyDown(event, index) {
    const last = tabs.length - 1
    let next = null
    if (event.key === 'ArrowRight') next = index === last ? 0 : index + 1
    else if (event.key === 'ArrowLeft') next = index === 0 ? last : index - 1
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = last
    if (next === null) return
    event.preventDefault()
    select(tabs[next].id)
    const node = refs.current[next]
    if (node) node.focus()
  }

  const current = tabs.find((t) => t.id === active) || tabs[0]
  return (
    <div className={className}>
      <div className="dd-tabs" role="tablist">
        {tabs.map((tab, i) => (
          <button
            key={tab.id}
            ref={(el) => { refs.current[i] = el }}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            className="dd-tab"
            aria-selected={tab.id === active}
            aria-controls={`tabpanel-${tab.id}`}
            tabIndex={tab.id === active ? 0 : -1}
            onClick={() => select(tab.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            {SAFE(tab.label)}
          </button>
        ))}
      </div>
      {current && current.content ? (
        <div role="tabpanel" id={`tabpanel-${current.id}`} aria-labelledby={`tab-${current.id}`} tabIndex={0} style={{ paddingTop: 'var(--space-5)' }}>
          {current.content}
        </div>
      ) : null}
    </div>
  )
}

/**
 * Pagination — page buttons with ellipsis for long ranges.
 *
 * @param {number} props.page  1-based current page
 * @param {number} props.pages
 * @param {Function} props.onChange
 */
export function Pagination({ page = 1, pages = 1, onChange, label = 'Pagination' }) {
  if (pages <= 1) return null
  const current = Math.min(Math.max(1, page), pages)
  const window = []
  for (let p = 1; p <= pages; p += 1) {
    if (p === 1 || p === pages || Math.abs(p - current) <= 1) window.push(p)
    else if (window[window.length - 1] !== '…') window.push('…')
  }
  return (
    <nav className="dd-pagination" aria-label={label}>
      <button type="button" className="dd-btn dd-btn-outline dd-btn-sm" disabled={current === 1}
              onClick={() => onChange && onChange(current - 1)} aria-label="Previous page">
        <Icon name="chevron-left" size={14} />
      </button>
      {window.map((p, i) =>
        p === '…' ? (
          <span key={`gap-${i}`} className="dd-muted" style={{ padding: '0 var(--space-2)' }}>…</span>
        ) : (
          <button
            key={p}
            type="button"
            className={cx('dd-btn dd-btn-sm', p === current ? 'dd-btn-primary' : 'dd-btn-outline')}
            aria-current={p === current ? 'page' : undefined}
            onClick={() => onChange && onChange(p)}
          >
            {p}
          </button>
        ),
      )}
      <button type="button" className="dd-btn dd-btn-outline dd-btn-sm" disabled={current === pages}
              onClick={() => onChange && onChange(current + 1)} aria-label="Next page">
        <Icon name="chevron-right" size={14} />
      </button>
    </nav>
  )
}
