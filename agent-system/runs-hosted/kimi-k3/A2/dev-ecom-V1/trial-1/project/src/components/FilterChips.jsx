import { ROAST_FILTERS } from '../data';

export default function FilterChips({ activeFilter, onChange }) {
  return (
    <div className="filters" role="group" aria-label="Filter by roast level">
      <span className="filters-label">Roast:</span>
      {ROAST_FILTERS.map((filter) => (
        <button
          key={filter.id}
          type="button"
          className={`chip${activeFilter === filter.id ? ' active' : ''}`}
          aria-pressed={activeFilter === filter.id}
          onClick={() => onChange(filter.id)}
        >
          {filter.label}
        </button>
      ))}
    </div>
  );
}
