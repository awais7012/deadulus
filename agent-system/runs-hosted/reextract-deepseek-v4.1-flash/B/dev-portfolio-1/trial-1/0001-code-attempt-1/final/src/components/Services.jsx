const SERVICES = [
  {
    title: "Portrait Sessions",
    description:
      "Headshots, personal branding, and family portraits. Studio or on location, 1–2 hours.",
    price: "From $280",
  },
  {
    title: "Weddings & Events",
    description:
      "Full-day documentary coverage with a second shooter available. Includes edited gallery.",
    price: "From $1,800",
  },
  {
    title: "Editorial & Brand",
    description:
      "Photo essays, product storytelling, and campaign imagery for magazines and brands.",
    price: "Day rate on request",
  },
  {
    title: "Travel Commissions",
    description:
      "Destination shoots and tourism features. Available for multi-day trips worldwide.",
    price: "Custom quote",
  },
];

export default function Services() {
  return (
    <section className="section" id="services">
      <div className="container">
        <div className="section-head">
          <h2>Services</h2>
          <p>Every project is scoped individually — these are starting points.</p>
        </div>
        <div className="services">
          {SERVICES.map((service) => (
            <div className="service" key={service.title}>
              <h3>{service.title}</h3>
              <p>{service.description}</p>
              <span className="price">{service.price}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
