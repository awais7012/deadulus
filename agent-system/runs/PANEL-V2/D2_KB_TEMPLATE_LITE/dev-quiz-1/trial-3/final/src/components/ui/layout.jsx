// Daedalus 2.0 — layout components (PROTECTED).
//
// Container, Section, Stack, Grid, Flex, Row, Divider, Spacer, PageHeader, Art.
// Every spacing prop is a token step (1..16) resolved to `--space-N`, so layouts stay on the scale
// instead of inventing pixel values. All of them are polymorphic via `as` and forward `className`.

import React from 'react'

/** Resolve a spacing step (or free-form CSS length) to a CSS value. */
export function space(value) {
  if (value === undefined || value === null || value === false) return undefined
  if (typeof value === 'number') return `var(--space-${value})`
  return String(value)
}

function cx(...parts) {
  return parts.filter(Boolean).join(' ')
}

/**
 * Container — a centred, padded content column.
 *
 * @param {'sm'|'md'|'lg'|'xl'} [props.width='lg']
 * @param {React.ElementType} [props.as='div']
 */
export function Container({ width = 'lg', as: Tag = 'div', className = '', children, ...rest }) {
  const map = { sm: '', md: 'dd-container-md', lg: 'dd-container-lg', xl: 'dd-container-xl' }
  return (
    <Tag className={cx('dd-container', width !== 'lg' && map[width], className)} {...rest}>
      {children}
    </Tag>
  )
}

/**
 * Section — vertical rhythm block with an optional heading block.
 *
 * @param {'tight'|'normal'|'roomy'} [props.size='normal']
 * @param {string} [props.title]  rendered as an <h2>
 * @param {string} [props.subtitle]  rendered as muted lead text
 * @param {string} [props.id]  anchor target; also used to label the section
 */
export function Section({
  size = 'normal', title, subtitle, id, as: Tag = 'section', className = '', children, ...rest
}) {
  const sizeClass = size === 'tight' ? 'dd-section-tight' : size === 'roomy' ? 'dd-section-roomy' : ''
  const headingId = title && id ? `${id}-title` : undefined
  return (
    <Tag id={id} aria-labelledby={headingId} className={cx('dd-section', sizeClass, className)} {...rest}>
      {title ? (
        <header className="dd-stack" style={{ gap: 'var(--space-3)', marginBottom: 'var(--space-8)' }}>
          <h2 id={headingId} className="dd-h2">{title}</h2>
          {subtitle ? <p className="dd-lead">{subtitle}</p> : null}
        </header>
      ) : null}
      {children}
    </Tag>
  )
}

/**
 * Stack — vertical flex with a token gap.
 *
 * @param {number|string} [props.gap=4]
 * @param {'start'|'center'|'end'|'stretch'} [props.align]
 * @param {boolean} [props.divide]  insert dividers between children
 */
export function Stack({ gap = 4, align, divide = false, className = '', children, style, ...rest }) {
  const items = React.Children.toArray(children)
  return (
    <div
      className={cx('dd-stack', className)}
      style={{ gap: space(gap), alignItems: align, ...style }}
      {...rest}
    >
      {divide
        ? items.map((child, i) => (
            <React.Fragment key={i}>
              {i > 0 ? <hr className="dd-divider" /> : null}
              {child}
            </React.Fragment>
          ))
        : children}
    </div>
  )
}

/**
 * Row — horizontal flex that wraps by default.
 *
 * @param {number|string} [props.gap=3]
 * @param {boolean} [props.between]  justify space-between
 * @param {boolean} [props.nowrap]   disable wrapping (use sparingly: it can overflow on mobile)
 */
export function Row({ gap = 3, between = false, nowrap = false, align = 'center', className = '', children, style, ...rest }) {
  return (
    <div
      className={cx('dd-row', between && 'dd-between', className)}
      style={{ gap: space(gap), alignItems: align, flexWrap: nowrap ? 'nowrap' : undefined, ...style }}
      {...rest}
    >
      {children}
    </div>
  )
}

/**
 * Flex — the raw escape hatch, same API as Row but no wrapping opinions.
 */
export function Flex({ gap, direction = 'row', align, justify, wrap, className = '', children, style, ...rest }) {
  return (
    <div
      className={cx('dd-flex', className)}
      style={{
        gap: space(gap), flexDirection: direction, alignItems: align, justifyContent: justify,
        flexWrap: wrap, ...style,
      }}
      {...rest}
    >
      {children}
    </div>
  )
}

/**
 * Grid — responsive grid.
 *
 * @param {number} [props.min=16]  minimum column width in rem before wrapping
 * @param {number|string} [props.gap=6]
 * @param {number} [props.cols]  force an exact column count (fixed grids)
 */
export function Grid({ min = 16, gap = 6, cols, className = '', children, style, ...rest }) {
  const template = cols
    ? `repeat(${cols}, minmax(0, 1fr))`
    : `repeat(auto-fit, minmax(min(100%, ${min}rem), 1fr))`
  return (
    <div className={cx('dd-grid', className)} style={{ gap: space(gap), gridTemplateColumns: template, ...style }} {...rest}>
      {children}
    </div>
  )
}

/** Divider — a horizontal rule (or vertical when `vertical`). */
export function Divider({ vertical = false, className = '', ...rest }) {
  return <hr className={cx('dd-divider', vertical && 'dd-divider-vertical', className)} {...rest} />
}

/** Spacer — token-sized empty space (a real element so it works inside flex/grid begins/ends). */
export function Spacer({ size = 6, axis = 'vertical' }) {
  return <div aria-hidden="true" style={{ flex: 'none', [axis === 'vertical' ? 'height' : 'width']: space(size) }} />
}

/**
 * PageHeader — title + description + actions, wrapping on narrow screens.
 *
 * @param {string} props.title
 * @param {string} [props.description]
 * @param {React.ReactNode} [props.actions]
 * @param {React.ReactNode} [props.breadcrumb]
 */
export function PageHeader({ title, description, actions, breadcrumb, className = '', children, ...rest }) {
  return (
    <div className={cx('dd-page-header', className)} {...rest}>
      <div className="dd-page-header__text dd-stack" style={{ gap: 'var(--space-2)' }}>
        {breadcrumb}
        {title ? <h1 className="dd-h1">{title}</h1> : null}
        {description ? <p className="dd-lead">{description}</p> : null}
        {children}
      </div>
      {actions ? <div className="dd-row" style={{ gap: 'var(--space-3)' }}>{actions}</div> : null}
    </div>
  )
}

/**
 * Art — a deterministic gradient tile standing in for a picture.
 *
 * Static, no-network applications cannot ship real photography, and a broken <img> is the single
 * largest failure signature in this project's error catalog. Art renders a CSS gradient plus an
 * emoji or icon, so it can never 404 and never overflows its box.
 *
 * @param {number} [props.hue=220]  0-360; the gradient's second stop is hue + 42
 * @param {string} [props.emoji]    an emoji shown centred
 * @param {string} [props.label]    accessible label (falls back to the emoji)
 * @param {number|string} [props.height]
 */
export function Art({ hue = 220, emoji = '✦', label, height, className = '', style, children, ...rest }) {
  return (
    <div
      className={cx('dd-art', className)}
      role="img"
      aria-label={label || emoji}
      style={{ '--art-h': hue, minHeight: height ? space(height) : undefined, ...style }}
      {...rest}
    >
      {children || <span aria-hidden="true">{emoji}</span>}
    </div>
  )
}
