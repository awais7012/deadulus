import ProductCard from './ProductCard';

export default function ProductGrid({ products, activeFilter, onAdd }) {
  return (
    <section className="grid-section" aria-labelledby="grid-heading">
      <div className="grid-heading-row">
        <h2 id="grid-heading">Our coffees</h2>
        <span className="grid-count">
          {products.length} of 8 {activeFilter === 'all' ? 'coffees' : `${activeFilter} roasts`}
        </span>
      </div>
      {products.length === 0 ? (
        <div className="empty-grid">
          <p>No coffees match this roast level right now. Try another filter.</p>
        </div>
      ) : (
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} onAdd={onAdd} />
          ))}
        </div>
      )}
    </section>
  );
}
