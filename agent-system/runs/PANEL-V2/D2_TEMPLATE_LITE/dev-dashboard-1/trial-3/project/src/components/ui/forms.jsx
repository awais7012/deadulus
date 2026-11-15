// Daedalus 2.0 — form components (PROTECTED).
//
// Input, Textarea, Select, Checkbox, RadioGroup, Switch, FormField, SearchInput.
//
// Form contract: every control is *controlled* by default (`value` + `onChange`), carries an `id`
// when given one so a <label htmlFor> binds it, and reports errors through `aria-invalid` plus
// `aria-describedby` pointing at the message element. FormField wires that up for you.

import React from 'react'
import { Icon } from './icons.jsx'

function cx(...parts) {
  return parts.filter(Boolean).join(' ')
}

let uid = 0
function nextId(prefix) {
  uid += 1
  return `${prefix}-${uid}`
}

/**
 * Input — single-line text control.
 *
 * @param {string} [props.label]     rendered as a <label htmlFor>
 * @param {string} [props.hint]      helper text (aria-describedby)
 * @param {string} [props.error]     error message; sets aria-invalid and replaces the hint visually
 * @param {'text'|'email'|'password'|'number'|'search'|'tel'|'url'|'date'} [props.type='text']
 */
export function Input({ label, hint, error, id, className = '', type = 'text', ...rest }) {
  const auto = React.useId ? React.useId() : nextId('input')
  const fieldId = id || auto
  const describedBy = cx(hint && `${fieldId}-hint`, error && `${fieldId}-error`) || undefined
  return (
    <div className="dd-field">
      {label ? <label className="dd-label" htmlFor={fieldId}>{label}</label> : null}
      <input
        id={fieldId}
        type={type}
        className={cx('dd-input', className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...rest}
      />
      {hint ? <span className="dd-hint" id={`${fieldId}-hint`}>{hint}</span> : null}
      {error ? <span className="dd-error-text" id={`${fieldId}-error`} role="alert">{error}</span> : null}
    </div>
  )
}

/** Textarea — multi-line control. Same label/hint/error contract as Input. */
export function Textarea({ label, hint, error, id, rows = 4, className = '', ...rest }) {
  const auto = React.useId ? React.useId() : nextId('ta')
  const fieldId = id || auto
  return (
    <div className="dd-field">
      {label ? <label className="dd-label" htmlFor={fieldId}>{label}</label> : null}
      <textarea
        id={fieldId}
        rows={rows}
        className={cx('dd-textarea', className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={cx(hint && `${fieldId}-hint`, error && `${fieldId}-error`) || undefined}
        {...rest}
      />
      {hint ? <span className="dd-hint" id={`${fieldId}-hint`}>{hint}</span> : null}
      {error ? <span className="dd-error-text" id={`${fieldId}-error`} role="alert">{error}</span> : null}
    </div>
  )
}

/**
 * Select — native <select>, so keyboard and mobile behaviour come free.
 *
 * @param {Array<{value: string, label: string}>} props.options
 * @param {string} [props.placeholder]  rendered as a disabled first option
 */
export function Select({ label, hint, error, id, options = [], placeholder, className = '', ...rest }) {
  const auto = React.useId ? React.useId() : nextId('sel')
  const fieldId = id || auto
  return (
    <div className="dd-field">
      {label ? <label className="dd-label" htmlFor={fieldId}>{label}</label> : null}
      <select
        id={fieldId}
        className={cx('dd-select', className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={cx(hint && `${fieldId}-hint`, error && `${fieldId}-error`) || undefined}
        {...rest}
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((o) => (
          <option key={String(o.value)} value={o.value} disabled={o.disabled}>{o.label}</option>
        ))}
      </select>
      {hint ? <span className="dd-hint" id={`${fieldId}-hint`}>{hint}</span> : null}
      {error ? <span className="dd-error-text" id={`${fieldId}-error`} role="alert">{error}</span> : null}
    </div>
  )
}

/**
 * Checkbox — with an optional inline label.
 *
 * @param {string} [props.label]  clickable text bound to the input
 */
export function Checkbox({ label, id, className = '', ...rest }) {
  const auto = React.useId ? React.useId() : nextId('cb')
  const fieldId = id || auto
  return (
    <label className={cx('dd-check', className)} htmlFor={fieldId}>
      <input id={fieldId} type="checkbox" {...rest} />
      {label ? <span>{label}</span> : null}
    </label>
  )
}

/**
 * RadioGroup — fieldset + radios sharing one name.
 *
 * @param {Array<{value: string, label: string, hint?: string}>} props.options
 * @param {string} props.name
 * @param {string} [props.value]
 */
export function RadioGroup({ name, legend, options = [], value, onChange, className = '', ...rest }) {
  const groupId = React.useId ? React.useId() : nextId('rg')
  return (
    <fieldset className={cx('dd-field', className)} style={{ border: 0, padding: 0 }} {...rest}>
      {legend ? <legend className="dd-label" style={{ marginBottom: 'var(--space-2)' }}>{legend}</legend> : null}
      <div className="dd-radio-group">
        {options.map((o, i) => {
          const oid = `${groupId}-${i}`
          return (
            <label className="dd-check" key={String(o.value)} htmlFor={oid}>
              <input
                id={oid}
                type="radio"
                name={name}
                value={o.value}
                checked={value === undefined ? undefined : value === o.value}
                onChange={onChange}
              />
              <span>
                {o.label}
                {o.hint ? <span className="dd-hint" style={{ display: 'block' }}>{o.hint}</span> : null}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

/**
 * Switch — a checkbox styled as a track. Real <input type="checkbox">, so it stays keyboard-operable.
 *
 * @param {boolean} [props.checked]
 * @param {string} [props.label]
 */
export function Switch({ checked = false, label, onChange, id, disabled = false, className = '', ...rest }) {
  const auto = React.useId ? React.useId() : nextId('sw')
  const fieldId = id || auto
  return (
    <label className={cx('dd-switch', className)} htmlFor={fieldId}>
      <input
        id={fieldId}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        {...rest}
      />
      <span className="dd-switch__track" aria-hidden="true"><span className="dd-switch__thumb" /></span>
      {label ? <span>{label}</span> : null}
    </label>
  )
}

/** SearchInput — an Input with a leading search icon and a clear button when it has a value. */
export function SearchInput({ value = '', onChange, onClear, placeholder = 'Search…', label = 'Search', className = '', ...rest }) {
  return (
    <div className="dd-search">
      <span className="dd-search__icon" aria-hidden="true"><Icon name="search" size={16} /></span>
      <input
        type="search"
        className={cx('dd-input', className)}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        {...rest}
      />
      {value ? (
        <button
          type="button"
          className="dd-icon-btn"
          style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)', width: '2rem', height: '2rem' }}
          aria-label="Clear search"
          onClick={() => (onClear ? onClear() : onChange && onChange({ target: { value: '' } }))}
        >
          <Icon name="x" size={14} />
        </button>
      ) : null}
    </div>
  )
}

/**
 * FormField — layout wrapper when a control is not one of the components above.
 *
 * @param {string} props.label
 * @param {React.ReactNode} props.children
 */
export function FormField({ label, hint, error, htmlFor, required = false, children, className = '' }) {
  return (
    <div className={cx('dd-field', className)}>
      {label ? (
        <label className="dd-label" htmlFor={htmlFor}>
          {label}
          {required ? <span aria-hidden="true" style={{ color: 'var(--destructive)' }}> *</span> : null}
        </label>
      ) : null}
      {children}
      {hint ? <span className="dd-hint">{hint}</span> : null}
      {error ? <span className="dd-error-text" role="alert">{error}</span> : null}
    </div>
  )
}

/** Validate one field; returns null when valid. Kept here so generated apps share one rule set. */
export function validateField(value, rules = {}) {
  const raw = value === undefined || value === null ? '' : String(value)
  if (rules.required && raw.trim() === '') return rules.requiredMessage || 'This field is required.'
  if (rules.minLength && raw.length > 0 && raw.length < rules.minLength) {
    return rules.minLengthMessage || `Please use at least ${rules.minLength} characters.`
  }
  if (rules.pattern && raw.length > 0 && !rules.pattern.test(raw)) {
    return rules.patternMessage || 'This value is not valid.'
  }
  return null
}
