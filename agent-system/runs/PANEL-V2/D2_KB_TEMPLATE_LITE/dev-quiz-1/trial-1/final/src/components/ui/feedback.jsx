// Daedalus 2.0 — feedback components (PROTECTED).
//
// Alert, Toast (+ToastRegion), Dialog, Modal, Tooltip, LoadingSpinner, Skeleton, EmptyState, ErrorState.
//
// The error-handling contract from the knowledge base lives here in code:
//   * a user never sees a raw exception, a stack trace or `undefined`;
//   * a failure is never silently swallowed — ErrorState can always show a technical detail
//     (collapsed) and every Toast/Alert can carry a machine-readable code;
//   * React error boundaries only catch render errors, so `useAsync`-style try/catch around events
//     and promises is still required. ErrorState is the *presentation* half of that, not a substitute.

import React from 'react'
import { Icon } from './icons.jsx'

function cx(...parts) {
  return parts.filter(Boolean).join(' ')
}

const SAFE = (v, fallback = '') => {
  if (v === null || v === undefined) return fallback
  if (typeof v === 'object') return fallback
  return String(v)
}

/**
 * Alert — inline status message.
 *
 * @param {'info'|'success'|'warning'|'destructive'} [props.variant='info']
 * @param {string} [props.title]
 * @param {React.ReactNode} [props.children]  the message body
 * @param {React.ReactNode} [props.actions]
 * @param {boolean} [props.dismissible]
 */
export function Alert({ variant = 'info', title, icon, actions, dismissible = false, onDismiss, className = '', children, ...rest }) {
  const [hidden, setHidden] = React.useState(false)
  if (hidden) return null
  const iconName = icon || { info: 'info', success: 'check-circle', warning: 'alert', destructive: 'alert' }[variant] || 'info'
  return (
    <div
      className={cx('dd-alert', `dd-alert-${variant}`, className)}
      role={variant === 'destructive' ? 'alert' : 'status'}
      {...rest}
    >
      <Icon name={iconName} size={18} />
      <div className="dd-alert__body dd-grow">
        {title ? <div className="dd-alert__title">{title}</div> : null}
        {children ? <div>{children}</div> : null}
        {actions ? <div className="dd-row" style={{ gap: 'var(--space-3)', marginTop: 'var(--space-3)' }}>{actions}</div> : null}
      </div>
      {dismissible ? (
        <button type="button" className="dd-icon-btn" aria-label="Dismiss" onClick={() => { setHidden(true); if (onDismiss) onDismiss() }}>
          <Icon name="x" size={14} />
        </button>
      ) : null}
    </div>
  )
}

/** LoadingSpinner — with a visible or sr-only label. */
export function LoadingSpinner({ label = 'Loading…', size = 20, inline = false }) {
  return (
    <span className={inline ? 'dd-inline' : 'dd-row'} role="status" aria-live="polite">
      <span className="dd-spinner" style={{ width: size, height: size }} />
      <span className={inline ? 'dd-sr-only' : 'dd-hint'}>{label}</span>
    </span>
  )
}

/**
 * Skeleton — loading placeholder. `width`/`height` accept any CSS length.
 *
 * @param {number} [props.lines=1]  render several stacked lines
 */
export function Skeleton({ width = '100%', height = '1rem', lines = 1, className = '', ...rest }) {
  const n = Math.max(1, Number(lines) || 1)
  return (
    <div className={cx('dd-stack', className)} style={{ gap: 'var(--space-2)' }} aria-hidden="true" {...rest}>
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="dd-skeleton" style={{ width: i === n - 1 && n > 1 ? '60%' : width, height }} />
      ))}
    </div>
  )
}

/**
 * EmptyState — "there is nothing here yet", always with a way forward.
 *
 * @param {string} [props.title]
 * @param {string} [props.description]
 * @param {React.ReactNode} [props.action]
 */
export function EmptyState({ title = 'Nothing here yet', description, action, icon = 'package', className = '' }) {
  return (
    <div className={cx('dd-empty', className)}>
      <span className="dd-empty__icon"><Icon name={icon} size={22} /></span>
      <p className="dd-empty__title">{title}</p>
      {description ? <p className="dd-hint" style={{ maxWidth: '40ch' }}>{description}</p> : null}
      {action ? <div style={{ marginTop: 'var(--space-2)' }}>{action}</div> : null}
    </div>
  )
}

/**
 * ErrorState — the user-facing half of error handling.
 *
 * @param {string} [props.title]        friendly headline
 * @param {string} [props.message]      friendly explanation (never a stack trace)
 * @param {string} [props.error]        the technical detail, shown collapsed and copyable
 * @param {string} [props.code]         a short machine-readable code, e.g. "CART_SAVE_FAILED"
 * @param {Function} [props.onRetry]
 */
export function ErrorState({
  title = 'Something went wrong', message = 'That action could not be completed.', error,
  code, onRetry, className = '', compact = false,
}) {
  const [showDetail, setShowDetail] = React.useState(false)
  const detail = SAFE(error)
  return (
    <div className={cx('dd-empty', className)} role="alert" data-error-code={code || undefined}>
      <span className="dd-empty__icon" style={{ background: 'var(--destructive-soft)', color: 'var(--destructive)' }}>
        <Icon name="alert" size={22} />
      </span>
      <p className="dd-empty__title">{SAFE(title, 'Something went wrong')}</p>
      <p className="dd-hint" style={{ maxWidth: '44ch' }}>{SAFE(message, 'That action could not be completed.')}</p>
      {code ? <span className="dd-badge dd-badge-outline">{code}</span> : null}
      <div className="dd-row" style={{ gap: 'var(--space-3)' }}>
        {onRetry ? (
          <button type="button" className="dd-btn dd-btn-secondary dd-btn-sm" onClick={onRetry}>
            <Icon name="arrow-right" size={14} /> Try again
          </button>
        ) : null}
        {detail ? (
          <button type="button" className="dd-btn dd-btn-ghost dd-btn-sm" onClick={() => setShowDetail((v) => !v)} aria-expanded={showDetail}>
            {showDetail ? 'Hide' : 'Show'} technical detail
          </button>
        ) : null}
      </div>
      {showDetail && detail ? (
        <pre className="dd-mono" style={{ textAlign: 'left', maxWidth: '100%', overflowX: 'auto', background: 'var(--surface-2)', padding: 'var(--space-3)', borderRadius: 'var(--radius-sm)', marginTop: 'var(--space-3)' }}>
          {detail}
        </pre>
      ) : null}
      {!compact && null}
    </div>
  )
}

/** A minimal error boundary for generated pages: catches render errors, shows ErrorState. */
export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    // Never silent: keep the technical detail for the developer, show the friendly one to the user.
    if (typeof this.props.onError === 'function') this.props.onError(error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="dd-container" style={{ paddingBlock: 'var(--space-12)' }}>
          <ErrorState
            title="This part of the page failed to render"
            message="The rest of the page still works. You can retry, or reload the page."
            error={String(this.state.error && this.state.error.message ? this.state.error.message : this.state.error)}
            code="RENDER_ERROR"
            onRetry={() => this.setState({ error: null })}
          />
        </div>
      )
    }
    return this.props.children
  }
}

/**
 * Tooltip — a hover/focus bubble around any inline content.
 *
 * @param {string} props.label
 */
export function Tooltip({ label, children, className = '' }) {
  return (
    <span className={cx('dd-tooltip', className)}>
      {children}
      <span className="dd-tooltip__bubble" role="tooltip">{SAFE(label, '')}</span>
    </span>
  )
}

/** Minimal focus trap for dialogs: keeps Tab inside the panel and restores focus on close. */
function useFocusTrap(active, onClose) {
  const ref = React.useRef(null)
  React.useEffect(() => {
    if (!active) return undefined
    const node = ref.current
    const previous = document.activeElement
    const focusable = () => (node ? node.querySelectorAll('a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])') : [])
    const list = focusable()
    if (list.length) list[0].focus()
    function onKey(event) {
      if (event.key === 'Escape') { onClose(); return }
      if (event.key !== 'Tab') return
      const items = focusable()
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (previous && previous.focus) previous.focus()
    }
  }, [active, onClose])
  return ref
}

/**
 * Modal — centred dialog with a backdrop, focus trap and Escape-to-close.
 *
 * @param {boolean} props.open
 * @param {Function} props.onClose
 * @param {string} props.title
 * @param {React.ReactNode} [props.footer]
 * @param {'sm'|'md'} [props.size='md']
 */
export function Modal({ open = false, onClose, title, footer, size = 'md', className = '', children }) {
  const close = React.useCallback(() => { if (typeof onClose === 'function') onClose() }, [onClose])
  const panelRef = useFocusTrap(open, close)
  if (!open) return null
  return (
    <div className="dd-modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) close() }}>
      <div
        className={cx('dd-modal', className)}
        role="dialog"
        aria-modal="true"
        aria-label={title ? undefined : 'Dialog'}
        aria-labelledby={title ? 'dd-modal-title' : undefined}
        ref={panelRef}
        style={{ width: size === 'sm' ? 'min(24rem, 100%)' : undefined }}
      >
        <div className="dd-modal__header">
          {title ? <h2 className="dd-modal__title" id="dd-modal-title">{title}</h2> : <span />}
          <button type="button" className="dd-icon-btn" aria-label="Close dialog" onClick={close}>
            <Icon name="x" size={16} />
          </button>
        </div>
        <div className="dd-modal__body">{children}</div>
        {footer ? <div className="dd-modal__footer">{footer}</div> : null}
      </div>
    </div>
  )
}

/**
 * Dialog — a Modal that returns a value through two explicit actions.
 *
 * @param {string} [props.confirmLabel='Confirm']
 * @param {string} [props.cancelLabel='Cancel']
 * @param {Function} props.onConfirm
 */
export function Dialog({ open, onClose, title, description, confirmLabel = 'Confirm', cancelLabel = 'Cancel', variant = 'primary', onConfirm, children }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button type="button" className="dd-btn dd-btn-ghost" onClick={onClose}>{cancelLabel}</button>
          <button
            type="button"
            className={cx('dd-btn', `dd-btn-${variant === 'destructive' ? 'destructive' : 'primary'}`)}
            onClick={() => { if (typeof onConfirm === 'function') onConfirm(); if (typeof onClose === 'function') onClose() }}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      {description ? <p className="dd-muted">{description}</p> : null}
      {children}
    </Modal>
  )
}

/**
 * ToastRegion + Toast — transient notifications.
 *
 * Toasts are an enhancement, never the only channel: anything important must also be visible in the
 * page. `role="status"` for the polite case, `role="alert"` for failures.
 */
export function ToastRegion({ children }) {
  return <div className="dd-toast-region" aria-live="polite" aria-atomic="false">{children}</div>
}

export function Toast({ variant = 'info', title, message, onDismiss, action }) {
  return (
    <div className="dd-toast" data-variant={variant} role={variant === 'destructive' ? 'alert' : 'status'}>
      <div className="dd-row dd-between" style={{ alignItems: 'flex-start', gap: 'var(--space-3)' }}>
        <div>
          {title ? <div style={{ fontWeight: 600 }}>{SAFE(title, '')}</div> : null}
          {message ? <div className="dd-hint">{SAFE(message, '')}</div> : null}
          {action ? <div style={{ marginTop: 'var(--space-2)' }}>{action}</div> : null}
        </div>
        {onDismiss ? (
          <button type="button" className="dd-icon-btn" aria-label="Dismiss notification" onClick={onDismiss} style={{ width: '1.75rem', height: '1.75rem' }}>
            <Icon name="x" size={13} />
          </button>
        ) : null}
      </div>
    </div>
  )
}
