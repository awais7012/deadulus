import ProductTable from './ProductTable';

export default function Products() {
  return (
    <>
      <div className="section-head">
        <h1>Products</h1>
        <p className="muted">
          Everything on the menu right now. Click a column header to sort, click again to reverse.
        </p>
      </div>
      <ProductTable />
    </>
  );
}
