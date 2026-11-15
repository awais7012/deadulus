// Daedalus 2.0 — shared library helpers (CONTROLLED zone).
//
// Pure functions only: no React, no side effects, no globals. Every one of them is total — given any
// input (including null, undefined, NaN, a malformed object) it returns a usable value rather than
// throwing. Generated code may import these freely; the file itself is controlled.

/** Join class names, dropping falsy entries. The library's `cn`. */
export function cn(...parts) {
  return parts
    .flat(Infinity)
    .filter((p) => typeof p === 'string' && p.trim() !== '')
    .join(' ')
}

/** Clamp a number into a range. Non-finite input returns the minimum. */
export function clamp(value, min = 0, max = 100) {
  const n = Number(value)
  if (!Number.isFinite(n)) return min
  return Math.min(max, Math.max(min, n))
}

/** A stable, URL-safe id from arbitrary text. */
export function slugify(text, fallback = 'item') {
  const s = String(text ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return s || fallback
}

/** Format a date tolerantly: invalid input returns the fallback instead of "Invalid Date". */
export function formatDate(value, fallback = '—', locale = 'en-US') {
  if (value === null || value === undefined || value === '') return fallback
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return fallback
  return d.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' })
}

/** Days between two dates (b − a), or null when either side is unparseable. */
export function daysBetween(a, b = new Date()) {
  const d1 = a instanceof Date ? a : new Date(a)
  const d2 = b instanceof Date ? b : new Date(b)
  if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return null
  return Math.round((d2 - d1) / 86_400_000)
}

/** Group an array by a key function or property name. Always returns an object. */
export function groupBy(items, key) {
  const out = {}
  const read = typeof key === 'function' ? key : (item) => (item ? item[key] : undefined)
  for (const item of Array.isArray(items) ? items : []) {
    const k = String(read(item) ?? 'other')
    if (!out[k]) out[k] = []
    out[k].push(item)
  }
  return out
}

/** Remove duplicates by a key function or property name, keeping the first occurrence. */
export function uniqueBy(items, key) {
  const seen = new Set()
  const read = typeof key === 'function' ? key : (item) => (item ? item[key] : undefined)
  const out = []
  for (const item of Array.isArray(items) ? items : []) {
    const k = read(item)
    if (seen.has(k)) continue
    seen.add(k)
    out.push(item)
  }
  return out
}

/** Sum a numeric field, ignoring non-finite values. */
export function sum(items, key) {
  const read = typeof key === 'function' ? key : (item) => (item ? item[key] : 0)
  return (Array.isArray(items) ? items : []).reduce((acc, item) => {
    const n = Number(read(item))
    return acc + (Number.isFinite(n) ? n : 0)
  }, 0)
}

/** Sort a copy of an array by a key, tolerating missing values. */
export function sortBy(items, key, direction = 'asc') {
  const read = typeof key === 'function' ? key : (item) => (item ? item[key] : undefined)
  const sign = direction === 'desc' ? -1 : 1
  return [...(Array.isArray(items) ? items : [])].sort((a, b) => {
    const av = read(a)
    const bv = read(b)
    if (av === bv) return 0
    if (av === undefined || av === null) return 1
    if (bv === undefined || bv === null) return -1
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * sign
    return String(av).localeCompare(String(bv)) * sign
  })
}

/** Case-insensitive "does this record contain the query" over the given fields. */
export function matchesQuery(item, query, fields = []) {
  const q = String(query ?? '').trim().toLowerCase()
  if (!q) return true
  if (!item || typeof item !== 'object') return false
  const keys = fields.length ? fields : Object.keys(item)
  return keys.some((k) => String(item[k] ?? '').toLowerCase().includes(q))
}

/** A monotonically increasing id for client-side rows. */
let seq = 0
export function nextId(prefix = 'id') {
  seq += 1
  return `${prefix}-${seq}`
}

/** Validation helpers used by forms and by generated apps. */
export const validators = {
  required: (v) => (String(v ?? '').trim() === '' ? 'This field is required.' : null),
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v ?? '')) ? null : 'Enter a valid email address.'),
  minLength: (n) => (v) => (String(v ?? '').length >= n ? null : `Please use at least ${n} characters.`),
  number: (v) => (v === '' || Number.isFinite(Number(v)) ? null : 'Enter a number.'),
  positive: (v) => (Number(v) > 0 ? null : 'Enter a number greater than zero.'),
}

/** Run a list of validators; returns the first error or null. */
export function validate(value, rules = []) {
  for (const rule of rules) {
    const message = typeof rule === 'function' ? rule(value) : null
    if (message) return message
  }
  return null
}
