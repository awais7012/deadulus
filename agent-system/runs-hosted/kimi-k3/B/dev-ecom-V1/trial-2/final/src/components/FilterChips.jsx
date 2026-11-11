const FILTERS = [
  { value: 'all', label: 'All Roasts' },
  { value: 'light', label: 'Light' },
  { value: 'medium', label: 'Medium' },
  { value: 'dark', label: 'Dark' },
];

export default function FilterChips({ activeFilter, onChange }) {
  return (
    <div className="filters">
      <div className="chips" role="group" aria-label="Filter by roast level">
        {FILTERS.map((filter) => (
          <button
            key={filter.value}
            className={`chip chip-${filter.value} ${
              activeFilter === filter.value ? 'chip-active' : ''
            }`}
            onClick={() => onChange(filter.value)}
            aria-pressed={activeFilter === filter.value}
          >
            {filter.value !== 'all' && <span className="chip-dot" />}
            {filter.label}
          </button>
        ))}
      </div>
    </div>
  );
}
