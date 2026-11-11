import { useMemo, useState } from "react";

const PROJECTS = [
  {
    id: 1,
    title: "Golden Hour Vows",
    category: "Weddings",
    description: "An intimate courtyard ceremony in old Lahore.",
    color: "#c98a3a",
    initial: "W",
  },
  {
    id: 2,
    title: "Faces of the Medina",
    category: "Travel",
    description: "Street portraits from a week in Marrakech.",
    color: "#b5563f",
    initial: "T",
  },
  {
    id: 3,
    title: "Studio No. 4",
    category: "Portraits",
    description: "Low-key headshots for a theatre company.",
    color: "#4a5568",
    initial: "P",
  },
  {
    id: 4,
    title: "The Long Coast",
    category: "Travel",
    description: "A road trip along the Atlantic edge of Portugal.",
    color: "#2f6f7e",
    initial: "T",
  },
  {
    id: 5,
    title: "Sisters, Then and Now",
    category: "Portraits",
    description: "A family session spanning three generations.",
    color: "#8a5a7a",
    initial: "P",
  },
  {
    id: 6,
    title: "Monsoon Reception",
    category: "Weddings",
    description: "Rain, lanterns, and a very happy dance floor.",
    color: "#5c6b3f",
    initial: "W",
  },
  {
    id: 7,
    title: "Night Market",
    category: "Editorial",
    description: "Photo essay on street food vendors after dark.",
    color: "#7a4a2f",
    initial: "E",
  },
  {
    id: 8,
    title: "Quiet Mornings",
    category: "Editorial",
    description: "A slow-living feature for a print magazine.",
    color: "#3f5c6b",
    initial: "E",
  },
];

const CATEGORIES = ["All", "Weddings", "Portraits", "Travel", "Editorial"];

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
          <h2>Selected Work</h2>
          <p>
            A small slice of recent commissions. Filter by category to see more
            of what you're after.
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
          <p className="empty">No projects in this category yet.</p>
        ) : (
          <div className="gallery">
            {filtered.map((project) => (
              <article className="card" key={project.id}>
                <div
                  className="card-thumb"
                  style={{
                    background: `linear-gradient(135deg, ${project.color}, #141416)`,
                  }}
                  aria-hidden="true"
                >
                  {project.initial}
                </div>
                <div className="card-body">
                  <h3>{project.title}</h3>
                  <p>{project.description}</p>
                  <span className="card-tag">{project.category}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
