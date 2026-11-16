import { stats, monthlyRevenue } from '../data';
import BarChart from './BarChart';
import ProductTable from './ProductTable';

export default function Overview() {
  return (
    <>
      <div className="section-head">
        <h1>Overview</h1>
        <p className="muted">How Bean Counter is doing this month, at a glance.</p>
      </div>

      <div className="stats-grid">
        {stats.map((stat) => (
          <div className="card" key={stat.id}>
            <p className="stat-label">{stat.label}</p>
            <p className="stat-value">{stat.value}</p>
            <p className="stat-sub">{stat.sub}</p>
          </div>
        ))}
      </div>

      <BarChart
        data={monthlyRevenue}
        title="Revenue, last 6 months"
        subtitle="Gross sales per month"
      />

      <section className="section" aria-labelledby="overview-products">
        <div className="section-head">
          <h2 id="overview-products">Products</h2>
          <p className="muted">Sort by any column, or search by name.</p>
        </div>
        <ProductTable />
      </section>
    </>
  );
}
