const SERVICES = [
  {
    icon: "👤",
    title: "Portrait Sessions",
    description:
      "Editorial and personal portraits, on location or in studio. Includes styling guidance and 25+ retouched images.",
    price: "From $280",
  },
  {
    icon: "💍",
    title: "Weddings & Elopements",
    description:
      "Full-day coverage with a documentary approach. Two photographers available for larger celebrations.",
    price: "From $1,800",
  },
  {
    icon: "🏷️",
    title: "Brand & Product",
    description:
      "Campaign imagery, lookbooks, and product photography for small brands and independent makers.",
    price: "From $650",
  },
  {
    icon: "✈️",
    title: "Travel & Editorial",
    description:
      "Destination features, hotel and tourism commissions, and editorial assignments worldwide.",
    price: "On request",
  },
];

export default function Services() {
  return (
    <section className="section" id="services">
      <div className="container">
        <div className="section-head">
          <span className="eyebrow">Services</span>
          <h2>What I can shoot for you</h2>
          <p>
            Every project is different — these are starting points. Get in touch
            and we'll shape something that fits.
          </p>
        </div>

        <div className="services-grid">
          {SERVICES.map((service) => (
            <div className="service-card" key={service.title}>
              <div className="service-icon" aria-hidden="true">
                {service.icon}
              </div>
              <h3>{service.title}</h3>
              <p>{service.description}</p>
              <div className="service-price">{service.price}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
