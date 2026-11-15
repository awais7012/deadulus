// Daedalus 2.0 — data-display components (PROTECTED).
//
// Card, Badge, Avatar, Table, DataTable, StatCard, Progress, Accordion.
//
// Defensive by design: every one of these renders something sensible for empty, null or malformed
// data instead of throwing or printing `undefined` — the two failure modes the error catalog ranks
// highest for generated UIs.

import React from 'react'
import { Icon } from './icons.jsx'

function cx(...parts) {
  return parts.filter(Boolean).join(' ')
}

const SAFE_TEXT = (v, fallback = '—') => {
  if (v === null || v === undefined || v === '') return fallback
  if (typeof v === 'number' && Number.isNaN(v)) return fallback
  if (typeof v === 'object') return fallback
  return String(v)
}

/**
 * Card — the surface primitive.
 *
 * @param {'default'|'elevated'|'interactive'|'flush'} [props.variant='default']
 * @param {string} [props.title]
 * @param {React.ReactNode} [props.actions]  rendered top-right
 * @param {React.ReactNode} [props.footer]
 */
export function Card({ variant = 'default', title, subtitle, actions, footer, as: Tag = 'div', className = '', children, ...rest }) {
  const cls = cx('dd-card', variant === 'elevated' && 'dd-card-elevated',
    variant === 'interactive' && 'dd-card-interactive', variant === 'flush' && 'dd-card-flush', className)
  const inner = (
    <>
      {title || actions ? (
        <div className="dd-card-header">
          <div>
            {title ? <h3 className="dd-card-title">{title}</h3> : null}
            {subtitle ? <p className="dd-hint">{subtitle}</p> : null}
          </div>
          {actions ? <div className="dd-row" style={{ gap: 'var(--space-2)' }}>{actions}</div> : null}
        </div>
      ) : null}
      {children ? <div className="dd-card-body">{children}</div> : null}
      {footer ? <div className="dd-card-footer">{footer}</div> : null}
    </>
  )
  return <Tag className={cls} {...rest}>{inner}</Tag>
}

/**
 * Badge — a short status label.
 *
 * @param {'neutral'|'accent'|'success'|'warning'|'destructive'|'outline'} [props.variant='neutral']
 */
export function Badge({ variant = 'neutral', icon, className = '', children, ...rest }) {
  const v = variant === 'neutral' ? '' : `dd-badge-${variant}`
  return (
    <span className={cx('dd-badge', v, className)} {...rest}>
      {icon ? <Icon name={icon} size={12} /> : null}
      {SAFE_TEXT(children, '')}
    </span>
  )
}

/**
 * Avatar — initials fallback when there is no usable image.
 *
 * @param {string} [props.name]  source of the initials
 * @param {string} [props.src]   image URL (an <img> is only rendered when this is a real URL)
 * @param {'sm'|'md'|'lg'} [props.size='md']
 */
export function Avatar({ name = '', src, size = 'md', className = '', ...rest }) {
  const initials = String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
  const sizeClass = size === 'sm' ? 'dd-avatar-sm' : size === 'lg' ? 'dd-avatar-lg' : ''
  const usable = typeof src === 'string' && /^(https?:|data:|\/)/.test(src)
  return (
    <span className={cx('dd-avatar', sizeClass, className)} aria-hidden={name ? undefined : true} {...rest}>
      {usable ? <img src={src} alt={name ? `${name}` : ''} /> : (initials || '?')}
    </span>
  )
}

/**
 * Table — a plain semantic table (no interactivity, always renders).
 *
 * @param {string[]} props.columns
 * @param {Array<Array<React.ReactNode>>} [props.rows]
 * @param {boolean} [props.striped]
 */
export function Table({ columns = [], rows = [], caption, emptyMessage = 'Nothing to show yet.', className = '' }) {
  const hasRows = Array.isArray(rows) && rows.length > 0
  return (
    <div className={cx('dd-table-wrap', className)}>
      <table className="dd-table">
        {caption ? <caption className="dd-sr-only">{caption}</caption> : null}
        <thead>
          <tr>{columns.map((c, i) => <th key={i} scope="col">{SAFE_TEXT(c, '')}</th>)}</tr>
        </thead>
        <tbody>
          {hasRows ? (
            rows.map((row, i) => (
              <tr key={i}>
                {(Array.isArray(row) ? row : []).map((cell, j) => <td key={j}>{cell}</td>)}
              </tr>
            ))
          ) : (
            <tr><td colSpan={Math.max(columns.length, 1)} className="dd-table__empty">{emptyMessage}</td></tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

/**
 * DataTable — Table with sorting, optional row selection and page controls.
 *
 * @param {Array<{key: string, label: string, sortable?: boolean, render?: Function, align?: string}>} props.columns
 * @param {Array<object>} props.data
 * @param {string} [props.sortKey]
 * @param {'asc'|'desc'} [props.sortDir='asc']
 * @param {Function} [props.onSort]
 * @param {Function} [props.onRowClick]
 * @param {number} [props.pageSize]  when set, only that many rows are shown
 */
export function DataTable({
  columns = [], data = [], sortKey, sortDir = 'asc', onSort, onRowClick,
  emptyMessage = 'Nothing to show yet.', pageSize, caption, className = '',
}) {
  const [page, setPage] = React.useState(0)
  const rows = Array.isArray(data) ? data : []
  const size = pageSize && pageSize > 0 ? pageSize : rows.length || 1
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const safePage = Math.min(page, pages - 1)
  const view = rows.slice(safePage * size, safePage * size + size)

  return (
    <div className={className}>
      <div className="dd-table-wrap">
        <table className="dd-table">
          {caption ? <caption className="dd-sr-only">{caption}</caption> : null}
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" style={c.align ? { textAlign: c.align } : undefined}
                    aria-sort={sortKey === c.key ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined}>
                  {c.sortable && typeof onSort === 'function' ? (
                    <button type="button" className="dd-table__sort" onClick={() => onSort(c.key)}>
                      {SAFE_TEXT(c.label, '')}
                      <Icon name={sortKey === c.key && sortDir === 'desc' ? 'chevron-down' : 'chevron-up'} size={12} />
                    </button>
                  ) : SAFE_TEXT(c.label, '')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.length ? (
              view.map((row, i) => (
                <tr
                  key={row && row.id !== undefined ? row.id : i}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  style={onRowClick ? { cursor: 'pointer' } : undefined}
                >
                  {columns.map((c) => (
                    <td key={c.key} style={c.align ? { textAlign: c.align } : undefined}>
                      {typeof c.render === 'function' ? c.render(row) : SAFE_TEXT(row ? row[c.key] : undefined)}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr><td colSpan={Math.max(columns.length, 1)} className="dd-table__empty">{emptyMessage}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {pageSize && rows.length > size ? (
        <div className="dd-row dd-between" style={{ marginTop: 'var(--space-4)' }}>
          <span className="dd-hint">Page {safePage + 1} of {pages} · {rows.length} rows</span>
          <div className="dd-pagination">
            <button type="button" className="dd-btn dd-btn-outline dd-btn-sm" disabled={safePage === 0}
                    onClick={() => setPage(Math.max(0, safePage - 1))}>Previous</button>
            <button type="button" className="dd-btn dd-btn-outline dd-btn-sm" disabled={safePage >= pages - 1}
                    onClick={() => setPage(Math.min(pages - 1, safePage + 1))}>Next</button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

/**
 * StatCard — one headline number with a label and an optional delta.
 *
 * @param {string|number} props.value
 * @param {string} props.label
 * @param {number} [props.delta]  percentage change; sign drives the direction styling
 */
export function StatCard({ value, label, delta, icon, hint, className = '' }) {
  const dir = typeof delta === 'number' ? (delta >= 0 ? 'up' : 'down') : undefined
  return (
    <div className={cx('dd-card', className)}>
      <div className="dd-row dd-between" style={{ alignItems: 'flex-start' }}>
        <div className="dd-stack" style={{ gap: 'var(--space-2)' }}>
          <span className="dd-stat__label">{SAFE_TEXT(label, '')}</span>
          {/* A missing or non-finite value reads as "no value": showing 0 would be a lie. */}
          <span className="dd-stat__value">{SAFE_TEXT(value)}</span>
          {typeof delta === 'number' ? (
            <span className="dd-stat__delta" data-direction={dir}>
              {dir === 'up' ? '▲' : '▼'} {Math.abs(delta)}% {hint ? <span className="dd-muted"> {hint}</span> : null}
            </span>
          ) : hint ? <span className="dd-hint">{hint}</span> : null}
        </div>
        {icon ? <span className="dd-empty__icon"><Icon name={icon} size={18} /></span> : null}
      </div>
    </div>
  )
}

/**
 * Progress — determinate when `value` is given, otherwise an indeterminate bar.
 *
 * @param {number} [props.value]  0..100 (values outside the range are clamped)
 */
export function Progress({ value, max = 100, label, className = '' }) {
  const determinate = typeof value === 'number' && !Number.isNaN(value)
  const pct = determinate ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  return (
    <div className={className}>
      {label ? (
        <div className="dd-row dd-between" style={{ marginBottom: 'var(--space-2)' }}>
          <span className="dd-text-sm">{label}</span>
          {determinate ? <span className="dd-hint">{Math.round(pct)}%</span> : null}
        </div>
      ) : null}
      <div
        className="dd-progress"
        role="progressbar"
        aria-label={label || 'Progress'}
        aria-valuenow={determinate ? Math.round(pct) : undefined}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="dd-progress__bar" style={{ width: determinate ? `${pct}%` : '35%' }} />
      </div>
    </div>
  )
}

/**
 * Accordion — disclosure list; one panel open at a time when `single`.
 *
 * @param {Array<{id: string, title: string, content: React.ReactNode}>} props.items
 */
export function Accordion({ items = [], single = true, defaultOpenId, className = '' }) {
  const [open, setOpen] = React.useState(() => (defaultOpenId ? [defaultOpenId] : []))
  function toggle(id) {
    setOpen((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      return single ? [id] : [...prev, id]
    })
  }
  return (
    <div className={cx('dd-accordion', className)}>
      {items.map((item) => {
        const isOpen = open.includes(item.id)
        return (
          <div className="dd-accordion__item" key={item.id}>
            <h3 style={{ margin: 0 }}>
              <button
                type="button"
                className="dd-accordion__trigger"
                aria-expanded={isOpen}
                aria-controls={`panel-${item.id}`}
                id={`trigger-${item.id}`}
                onClick={() => toggle(item.id)}
              >
                {item.title}
                <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} size={16} />
              </button>
            </h3>
            {isOpen ? (
              <div className="dd-accordion__panel" id={`panel-${item.id}`} role="region" aria-labelledby={`trigger-${item.id}`}>
                {item.content}
              </div>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
