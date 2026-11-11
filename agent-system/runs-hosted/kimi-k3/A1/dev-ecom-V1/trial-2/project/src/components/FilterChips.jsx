const filters = [
  { value: 'all', label: 'All Roasts' },
  { value: 'light', label: 'Light' },
  { value: 'medium', label: 'Medium' },
  { value: 'dark', label: 'Dark' }
];

export default function FilterChips({ activeFilter, onFilterChange }) {
  return (
    <div className="filter-chips" role="group" aria-label="Filter by roast level">
      {filters.map(filter => (
        <button
          key={filter.value}
          className={`chip ${activeFilter === filter.value ? 'chip-active' : ''}`}
          onClick={() => onFilterChange(filter.value)}
          aria-pressed={activeFilter === filter.value}
        >
          {filter.label}
        </button>
      ))}
    </div>
  );
}
