// Daedalus 2.0 — chart components (PROTECTED).
//
// ChartContainer, ChartLegend, ChartTooltip, and the LineChart / BarChart / Sparkline renderers they
// wrap. Hand-rolled SVG rather than a charting dependency: the starter must build offline, the shapes
// needed by generated dashboards are simple, and a dependency-free chart cannot break the bundle.
//
// Each chart renders an accessible fallback: the SVG is `role="img"` with a summary label, and a
// visually-hidden table carries the real numbers for screen readers.

import React from 'react'

function cx(...parts) {
  return parts.filter(Boolean).join(' ')
}

const num = (v) => (Number.isFinite(v) ? v : 0)

/** Normalise a series into 0..1 vertical positions inside a padded viewport. */
function scale(values, width, height, pad = 8) {
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const span = max - min || 1
  const innerH = height - pad * 2
  return values.map((v, i) => {
    const x = values.length === 1 ? width / 2 : (i / (values.length - 1)) * width
    const y = pad + innerH - ((v - min) / span) * innerH
    return { x, y, v }
  })
}

/**
 * ChartLegend — the colour key under a chart.
 *
 * @param {Array<{label: string, color?: string}>} props.items
 */
export function ChartLegend({ items = [] }) {
  if (!items.length) return null
  return (
    <div className="dd-chart__legend">
      {items.map((item, i) => (
        <span className="dd-chart__legend-item" key={`${item.label}-${i}`}>
          <span className="dd-chart__swatch" style={item.color ? { background: item.color } : undefined} />
          {String(item.label)}
        </span>
      ))}
    </div>
  )
}

/**
 * ChartTooltip — absolutely positioned readout; the chart controls when it is shown.
 *
 * @param {{x: number, y: number, label: string, value: string}} props.point
 */
export function ChartTooltip({ point }) {
  if (!point) return null
  return (
    <span className="dd-chart__tooltip" style={{ left: point.x, top: point.y }} role="presentation">
      {point.label}: {point.value}
    </span>
  )
}

/**
 * ChartContainer — frame, title, description and the plot area.
 *
 * @param {string} props.title
 * @param {string} [props.description]
 * @param {React.ReactNode} [props.actions]
 * @param {React.ReactNode} [props.legend]
 */
export function ChartContainer({ title, description, actions, legend, height, className = '', children, ...rest }) {
  return (
    <figure className={cx('dd-chart', className)} style={{ margin: 0 }} {...rest}>
      {title || actions ? (
        <div className="dd-row dd-between" style={{ marginBottom: 'var(--space-4)' }}>
          <div>
            {title ? <figcaption className="dd-card-title">{title}</figcaption> : null}
            {description ? <p className="dd-hint">{description}</p> : null}
          </div>
          {actions}
        </div>
      ) : null}
      <div className="dd-chart-wrap" style={{ '--chart-h': height }}>{children}</div>
      {legend}
    </figure>
  )
}

/**
 * LineChart — a single series as a polyline with optional dots.
 *
 * @param {number[]} props.values
 * @param {string[]} [props.labels]  x-axis labels, used in the tooltip and the fallback table
 * @param {boolean} [props.dots=false]
 * @param {string} [props.color]  any CSS colour; defaults to the accent token
 */
export function LineChart({ values = [], labels = [], dots = false, color = 'var(--accent)', summary, height = 160, width = 640 }) {
  const series = (Array.isArray(values) ? values : []).map(num)
  if (!series.length) {
    return <p className="dd-hint">No data to plot.</p>
  }
  const pts = scale(series, width, height)
  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  return (
    <>
      <svg
        className="dd-chart__plot"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={summary || `Line chart with ${series.length} points, from ${series[0]} to ${series[series.length - 1]}`}
      >
        <path d={path} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {dots
          ? pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="3" fill={color} />)
          : null}
      </svg>
      <div className="dd-sr-only">
        <table>
          <caption>{summary || 'Chart data'}</caption>
          <tbody>
            {series.map((v, i) => (
              <tr key={i}><th scope="row">{labels[i] || `Point ${i + 1}`}</th><td>{v}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

/**
 * BarChart — one bar per value.
 *
 * @param {number[]} props.values
 * @param {string[]} [props.labels]
 */
export function BarChart({ values = [], labels = [], color = 'var(--accent)', summary, height = 160 }) {
  const series = (Array.isArray(values) ? values : []).map(num)
  if (!series.length) return <p className="dd-hint">No data to plot.</p>
  const max = Math.max(...series, 1)
  return (
    <>
      <div
        className="dd-chart__plot dd-row"
        style={{ gap: 'var(--space-2)', alignItems: 'flex-end', height, paddingTop: 'var(--space-2)' }}
        role="img"
        aria-label={summary || `Bar chart with ${series.length} bars, maximum ${max}`}
      >
        {series.map((v, i) => (
          <div
            key={i}
            style={{
              flex: '1 1 0', minWidth: 0, height: `${Math.max(2, (v / max) * 100)}%`,
              background: color, borderRadius: 'var(--radius-xs)',
            }}
            title={labels[i] ? `${labels[i]}: ${v}` : String(v)}
          />
        ))}
      </div>
      <div className="dd-sr-only">
        <table>
          <caption>{summary || 'Chart data'}</caption>
          <tbody>
            {series.map((v, i) => (
              <tr key={i}><th scope="row">{labels[i] || `Bar ${i + 1}`}</th><td>{v}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

/** Sparkline — a bare line, no axes; for use inside a StatCard or table cell. */
export function Sparkline({ values = [], color = 'var(--accent)', width = 120, height = 32, summary }) {
  const series = (Array.isArray(values) ? values : []).map(num)
  if (series.length < 2) return null
  const pts = scale(series, width, height, 2)
  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img"
         aria-label={summary || 'Trend sparkline'} style={{ overflow: 'visible' }}>
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
