import { useMemo, useState } from "react";

const PROJECTS = [
  {
    id: 1,
    title: "Golden Hour Portraits",
    category: "Portrait",
    year: "2024",
    emoji: "🌅",
    color: "#3a2a1a",
  },
  {
    id: 2,
    title: "Ayesha & Hamza Wedding",
    category: "Wedding",
    year: "2024",
    emoji: "💍",
    color: "#2a1f2e",
  },
  {
    id: 3,
    title: "Streets of Istanbul",
    category: "Travel",
    year: "2023",
    emoji: "🕌",
    color: "#1f2a2e",
  },
  {
    id: 4,
    title: "Bloom Ceramics Brand",
    category: "Brand",
    year: "2024",
    emoji: "🏺",
    color: "#2e2a1f",
  },
  {
    id: 5,
    title: "Studio Noir Series",
    category: "Portrait",
    year: "2023",
    emoji: "🎭",
    color: "#1a1a22",
  },
  {
    id: 6,
    title: "Coastal Elopement",
    category: "Wedding",
    year: "2023",
    emoji: "🌊",
    color: "#1f2e2a",
  },
  {
    id: 7,
    title: "Kyoto in Autumn",
    category: "Travel",
    year: "2022",
    emoji: "🍁",
    color: "#2e1f1f",
  },
  {
    id: 8,
    title: "Northbound Coffee Co.",
    category: "Brand",
    year: "2024",
    emoji: "☕",
    color: "#2a221a",
  },
];

const CATEGORIES = ["All", "Portrait", "Wedding", "Travel", "Brand"];

export default function Gallery() {
  const [active, setActive] = useState("All");

  const filtered = useMemo(() => {
    if (active === "All") return PROJECTS;
    return PROJECTS.filter((p) => p.category === active);
  }, [active]);

  return (
    <section className="section" id="work">
      <div className="container">
        <div className="section-head">
          <span className="eyebrow">Selected Work</span>
          <h2>A gallery of recent projects</h2>
          <p>
            A small selection of shoots from the last few years. Filter by
            category to see more of what you're looking for.
          </p>
        </div>

        <div className="filters" role="tablist" aria-label="Filter projects">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active === cat}
              className={`filter-btn${active === cat ? " active" : ""}`}
              onClick={() => setActive(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">No projects in this category yet.</div>
        ) : (
          <div className="gallery-grid">
            {filtered.map((project) => (
              <article className="project-card" key={project.id}>
                <div
                  className="project-thumb"
                  style={{ background: project.color }}
                  aria-hidden="true"
                >
                  <span>{project.emoji}</span>
                  <div className="project-overlay">
                    <h3>{project.title}</h3>
                    <p>
                      {project.category} · {project.year}
                    </p>
                  </div>
                </div>
                <div className="project-meta">
                  <h3>{project.title}</h3>
                  <span>
                    {project.category} · {project.year}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
