const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

export default function BarChart({ data, title, subtitle }) {
  const max = Math.max(...data.map((d) => d.revenue), 1);

  return (
    <section className="chart-card" aria-labelledby="chart-title">
      <div className="chart-head">
        <div>
          <h2 id="chart-title">{title}</h2>
          <span className="muted">{subtitle}</span>
        </div>
      </div>
      <div className="chart" role="img" aria-label="Bar chart of monthly revenue for the last 6 months">
        {data.map((d) => (
          <div className="chart-col" key={d.month}>
            <span className="chart-value">{currency.format(d.revenue)}</span>
            <div
              className="chart-bar"
              style={{ height: `${Math.max((d.revenue / max) * 100, 2)}%` }}
              title={`${d.month}: ${currency.format(d.revenue)}`}
            />
            <span className="chart-label">{d.month}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
