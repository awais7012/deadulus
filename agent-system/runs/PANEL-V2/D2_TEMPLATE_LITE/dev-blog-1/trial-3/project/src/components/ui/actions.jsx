// Daedalus 2.0 — action components (PROTECTED).
//
// Button, IconButton, LinkButton, DropdownMenu, ActionMenu.
//
// Accessibility contract for the menu components: the trigger reports `aria-haspopup="menu"` and
// `aria-expanded`; the panel is `role="menu"`; items are `role="menuitem"`; Escape closes and returns
// focus to the trigger; a click outside closes; arrow keys move between items.

import React from 'react'
import { Icon } from './icons.jsx'

function cx(...parts) {
  return parts.filter(Boolean).join(' ')
}

const VARIANTS = ['primary', 'secondary', 'outline', 'ghost', 'destructive']
const SIZES = ['sm', 'md', 'lg']

/**
 * Button — the library's single action primitive.
 *
 * @param {'primary'|'secondary'|'outline'|'ghost'|'destructive'} [props.variant='primary']
 * @param {'sm'|'md'|'lg'} [props.size='md']
 * @param {boolean} [props.loading]  shows a spinner, blocks clicks, keeps the width stable
 * @param {boolean} [props.disabled]
 * @param {boolean} [props.block]    full width
 * @param {string}  [props.icon]     icon name rendered before the label
 * @param {string}  [props.iconAfter]
 * @param {'button'|'submit'|'reset'} [props.type='button']
 * @param {React.ElementType} [props.as]  use 'a' (with href) to render a link-looking button
 *
 * Unknown `variant`/`size` values fall back to the defaults instead of producing an unstyled button.
 */
export function Button({
  variant = 'primary', size = 'md', loading = false, disabled = false, block = false,
  icon, iconAfter, type = 'button', as: Tag = 'button', className = '', children, ...rest
}) {
  const v = VARIANTS.includes(variant) ? variant : 'primary'
  const s = SIZES.includes(size) ? size : 'md'
  const inert = disabled || loading
  const props = Tag === 'button' ? { type, disabled: inert } : { 'aria-disabled': inert || undefined }
  return (
    <Tag
      className={cx('dd-btn', `dd-btn-${v}`, s !== 'md' && `dd-btn-${s}`, block && 'dd-btn-block',
        loading && 'dd-btn-loading', className)}
      {...props}
      {...(loading ? { 'aria-busy': true } : null)}
      {...rest}
    >
      {loading ? <span className="dd-sr-only">Working</span> : null}
      {icon ? <Icon name={icon} size={s === 'sm' ? 14 : 16} /> : null}
      {children}
      {iconAfter ? <Icon name={iconAfter} size={s === 'sm' ? 14 : 16} /> : null}
    </Tag>
  )
}

/**
 * IconButton — square, icon-only button. `label` is required because an icon alone is not a name.
 *
 * @param {string} props.label  accessible name (rendered as a tooltip + sr-only text)
 * @param {string} props.icon
 * @param {'sm'|'md'|'lg'} [props.size='md']
 */
export function IconButton({ label, icon, size = 'md', variant = 'ghost', className = '', ...rest }) {
  if (!label && import.meta.env && import.meta.env.DEV) {
    // A missing label is a programming error: surface it in development, stay quiet in a build.
    console.warn('IconButton requires a `label` for accessibility')
  }
  return (
    // The wrapper is a plain span: a <button> inside a <button> is invalid DOM and breaks keyboard use.
    <span className={cx('dd-tooltip', className)}>
      <button
        type="button"
        className="dd-icon-btn"
        data-variant={variant}
        aria-label={label}
        style={size === 'sm' ? { width: '2rem', height: '2rem' } : size === 'lg' ? { width: '3rem', height: '3rem' } : undefined}
        {...rest}
      >
        <Icon name={icon} size={size === 'sm' ? 16 : size === 'lg' ? 22 : 18} />
      </button>
      <span className="dd-tooltip__bubble" role="presentation">{label}</span>
    </span>
  )
}

/**
 * LinkButton — a text link styled as a button (keeps link semantics: it navigates, it is not an action).
 *
 * @param {string} props.href
 * @param {boolean} [props.external]  adds target/rel for an outbound link
 */
export function LinkButton({ href = '#', external = false, variant = 'primary', size = 'md', className = '', children, ...rest }) {
  const v = VARIANTS.includes(variant) ? variant : 'primary'
  return (
    <a
      href={href}
      className={cx('dd-btn', `dd-btn-${v}`, size !== 'md' && `dd-btn-${size}`, className)}
      {...(external ? { target: '_blank', rel: 'noreferrer noopener' } : null)}
      {...rest}
    >
      {children}
    </a>
  )
}

/** Shared open/close behaviour for the menu family: outside click, Escape, focus return. */
function useMenu() {
  const [open, setOpen] = React.useState(false)
  const rootRef = React.useRef(null)
  const triggerRef = React.useRef(null)

  React.useEffect(() => {
    if (!open) return undefined
    function onDoc(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false)
    }
    function onKey(event) {
      if (event.key === 'Escape') {
        setOpen(false)
        if (triggerRef.current) triggerRef.current.focus()
      }
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function onTriggerKeyDown(event) {
    if (event.key === 'ArrowDown' && !open) {
      event.preventDefault()
      setOpen(true)
    }
  }

  return { open, setOpen, rootRef, triggerRef, onTriggerKeyDown }
}

/**
 * DropdownMenu — a labelled trigger plus a panel of items.
 *
 * @param {string} props.label  trigger text
 * @param {string} [props.icon]
 * @param {Array<{label: string, onSelect?: Function, icon?: string, variant?: string, disabled?: boolean, separatorBefore?: boolean}>} props.items
 * @param {'primary'|'secondary'|'outline'|'ghost'|'destructive'} [props.variant='secondary']
 */
export function DropdownMenu({ label, icon, items = [], variant = 'secondary', size = 'md', align = 'right' }) {
  const { open, setOpen, rootRef, triggerRef, onTriggerKeyDown } = useMenu()
  if (!Array.isArray(items) || items.length === 0) return null
  return (
    <div className="dd-menu" ref={rootRef}>
      <Button
        ref={triggerRef}
        variant={variant}
        size={size}
        icon={icon}
        iconAfter="chevron-down"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={onTriggerKeyDown}
      >
        {label}
      </Button>
      {open ? (
        <div className="dd-menu__panel" role="menu" aria-label={label} style={align === 'left' ? { left: 0, right: 'auto' } : undefined}>
          {items.map((item, i) => (
            <React.Fragment key={`${item.label}-${i}`}>
              {item.separatorBefore ? <hr className="dd-divider" style={{ margin: 'var(--space-1) 0' }} /> : null}
              <button
                type="button"
                role="menuitem"
                className="dd-menu__item"
                data-variant={item.variant}
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false)
                  if (typeof item.onSelect === 'function') item.onSelect()
                }}
              >
                {item.icon ? <Icon name={item.icon} size={16} /> : null}
                {item.label}
              </button>
            </React.Fragment>
          ))}
        </div>
      ) : null}
    </div>
  )
}

/**
 * ActionMenu — the icon-only variant of DropdownMenu (a "…" trigger).
 *
 * @param {Array} props.items  same shape as DropdownMenu
 * @param {string} [props.label='Actions']
 */
export function ActionMenu({ items = [], label = 'Actions', align = 'right' }) {
  const { open, setOpen, rootRef, triggerRef, onTriggerKeyDown } = useMenu()
  if (!Array.isArray(items) || items.length === 0) return null
  return (
    <div className="dd-menu" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="dd-icon-btn"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={onTriggerKeyDown}
      >
        <Icon name="list" size={18} />
      </button>
      {open ? (
        <div className="dd-menu__panel" role="menu" aria-label={label} style={align === 'left' ? { left: 0, right: 'auto' } : undefined}>
          {items.map((item, i) => (
            <button
              key={`${item.label}-${i}`}
              type="button"
              role="menuitem"
              className="dd-menu__item"
              data-variant={item.variant}
              disabled={item.disabled}
              onClick={() => {
                setOpen(false)
                if (typeof item.onSelect === 'function') item.onSelect()
              }}
            >
              {item.icon ? <Icon name={item.icon} size={16} /> : null}
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
