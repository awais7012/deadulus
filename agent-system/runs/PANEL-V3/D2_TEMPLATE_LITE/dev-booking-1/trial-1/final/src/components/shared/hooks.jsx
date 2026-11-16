// Daedalus 2.0 — shared hooks (CONTROLLED zone).
//
// Every hook here is defensive: browser APIs are feature-detected, stored data is parsed in a
// try/catch, and an async failure produces an error state instead of an unhandled rejection. These are
// the building blocks generated code composes rather than re-inventing (the knowledge base explains
// each one; this file is the executable reference).

import React from 'react'
import { Toast } from '../ui/feedback.jsx'

/**
 * useLocalStorage — persistent state that degrades to plain state when storage is unavailable.
 *
 * @param {string} key
 * @param {*} initial
 * @returns {[*, Function]} value and setter (setter accepts a value or an updater function)
 */
export function useLocalStorage(key, initial) {
  const read = () => {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return initial
      const raw = window.localStorage.getItem(key)
      return raw === null ? initial : JSON.parse(raw)
    } catch {
      // Unparseable or blocked storage must never break the page.
      return initial
    }
  }
  const [value, setValue] = React.useState(read)
  const set = React.useCallback(
    (next) => {
      setValue((prev) => {
        const resolved = typeof next === 'function' ? next(prev) : next
        try {
          if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.setItem(key, JSON.stringify(resolved))
          }
        } catch {
          /* quota or privacy mode: keep the in-memory value */
        }
        return resolved
      })
    },
    [key],
  )
  return [value, set]
}

/**
 * useMediaQuery — subscribe to a media query. Returns false when matchMedia is unavailable.
 *
 * @param {string} query e.g. '(min-width: 900px)'
 */
export function useMediaQuery(query) {
  const [matches, setMatches] = React.useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia(query).matches
  })
  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const mql = window.matchMedia(query)
    const onChange = (event) => setMatches(event.matches)
    setMatches(mql.matches)
    if (mql.addEventListener) mql.addEventListener('change', onChange)
    else if (mql.addListener) mql.addListener(onChange)
    return () => {
      if (mql.removeEventListener) mql.removeEventListener('change', onChange)
      else if (mql.removeListener) mql.removeListener(onChange)
    }
  }, [query])
  return matches
}

/** useDisclosure — open/close state with stable handlers (dialogs, menus, drawers). */
export function useDisclosure(initial = false) {
  const [open, setOpen] = React.useState(initial)
  return {
    open,
    onOpen: React.useCallback(() => setOpen(true), []),
    onClose: React.useCallback(() => setOpen(false), []),
    onToggle: React.useCallback(() => setOpen((v) => !v), []),
    setOpen,
  }
}

/** useDebounce — delay a value; used for search inputs so typing does not thrash the filter. */
export function useDebounce(value, delay = 250) {
  const [debounced, setDebounced] = React.useState(value)
  React.useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(id)
  }, [value, delay])
  return debounced
}

/**
 * useAsync — run a promise-returning function with explicit loading/error state.
 *
 * This exists because React error boundaries do NOT catch errors thrown inside event handlers or
 * promises. Anything asynchronous that can fail must go through a hook like this one (or an explicit
 * try/catch) so the failure becomes visible state instead of an unhandled rejection.
 */
export function useAsync(fn, deps = [], { immediate = false } = {}) {
  const [state, setState] = React.useState({ loading: immediate, error: null, data: null })
  const mounted = React.useRef(true)
  React.useEffect(() => () => { mounted.current = false }, [])

  const run = React.useCallback(
    async (...args) => {
      setState((s) => ({ ...s, loading: true, error: null }))
      try {
        const data = await fn(...args)
        if (mounted.current) setState({ loading: false, error: null, data })
        return { ok: true, data }
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err))
        if (mounted.current) setState({ loading: false, error, data: null })
        return { ok: false, error }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    deps,
  )

  React.useEffect(() => {
    if (immediate) run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [immediate])

  return { ...state, run, reset: () => setState({ loading: false, error: null, data: null }) }
}

// ------------------------------------------------------------------ toasts
const ToastContext = React.createContext(null)

/** ToastProvider — one region for the whole app; `useToast()` pushes notifications into it. */
export function ToastProvider({ children, timeout = 4500 }) {
  const [items, setItems] = React.useState([])

  const dismiss = React.useCallback((id) => setItems((list) => list.filter((t) => t.id !== id)), [])

  const push = React.useCallback(
    (toast) => {
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setItems((list) => [...list, { id, variant: 'info', ...toast }])
      if (timeout > 0) setTimeout(() => dismiss(id), timeout)
      return id
    },
    [dismiss, timeout],
  )

  const api = React.useMemo(
    () => ({
      push,
      dismiss,
      success: (title, message) => push({ variant: 'success', title, message }),
      error: (title, message) => push({ variant: 'destructive', title, message }),
      info: (title, message) => push({ variant: 'info', title, message }),
    }),
    [push, dismiss],
  )

  // The provider owns the region, so a generated app cannot forget to render it.
  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="dd-toast-region" aria-live="polite" aria-atomic="false">
        {items.map((t) => (
          <Toast
            key={t.id}
            variant={t.variant}
            title={t.title}
            message={t.message}
            action={t.action}
            onDismiss={() => dismiss(t.id)}
          />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = React.useContext(ToastContext)
  if (!ctx) {
    // Never crash on a missing provider: a no-op reporter keeps the app usable.
    return { push: () => {}, dismiss: () => {}, success: () => {}, error: () => {}, info: () => {} }
  }
  return ctx
}

/** useCart — a complete, validated cart state machine for commerce demos and generated shops. */
export function useCart(initialItems = []) {
  const [items, setItems] = React.useState(() => (Array.isArray(initialItems) ? initialItems : []))

  const add = React.useCallback((product, quantity = 1) => {
    if (!product || product.id === undefined || product.id === null) return
    const qty = Number.isFinite(quantity) && quantity > 0 ? Math.floor(quantity) : 1
    setItems((list) => {
      const i = list.findIndex((it) => it.id === product.id)
      if (i === -1) return [...list, { ...product, quantity: qty }]
      const next = [...list]
      next[i] = { ...next[i], quantity: next[i].quantity + qty }
      return next
    })
  }, [])

  const setQuantity = React.useCallback((id, quantity) => {
    const qty = Number.isFinite(quantity) ? Math.max(1, Math.floor(quantity)) : 1
    setItems((list) => list.map((it) => (it.id === id ? { ...it, quantity: qty } : it)))
  }, [])

  const remove = React.useCallback((id) => setItems((list) => list.filter((it) => it.id !== id)), [])
  const clear = React.useCallback(() => setItems([]), [])

  const count = items.reduce((acc, it) => acc + (Number.isFinite(it.quantity) ? it.quantity : 0), 0)
  const subtotal = items.reduce(
    (acc, it) => acc + (Number.isFinite(it.price) ? it.price : 0) * (Number.isFinite(it.quantity) ? it.quantity : 0),
    0,
  )

  return { items, add, remove, setQuantity, clear, count, subtotal, isEmpty: items.length === 0 }
}
