export default function FilterChips({ filters, selected, onSelect, counts }) {
  return (
    <div className="chips" role="group" aria-label="Filter by roast level">
      {filters.map((f) => {
        const isActive = selected === f.id;
        return (
          <button
            key={f.id}
            type="button"
            className={`chip${isActive ? ' chip--active' : ''}`}
            aria-pressed={isActive}
            onClick={() => onSelect(f.id)}
          >
            {f.label}
            <span className="chip__count">{counts[f.id] || 0}</span>
          </button>
        );
      })}
    </div>
  );
}
