import { orders } from '../data';

const money = (n) => `$${(n || 0).toFixed(2)}`;

export default function Orders() {
  return (
    <>
      <div className="section-head">
        <h1>Orders</h1>
        <p className="muted">The most recent orders across the counter and mobile app.</p>
      </div>

      <div className="table-card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="num">{o.id}</td>
                  <td>{o.customer}</td>
                  <td style={{ whiteSpace: 'normal', minWidth: '180px' }}>{o.items}</td>
                  <td className="num">{money(o.total)}</td>
                  <td>
                    <span className={`badge${o.status === 'Refunded' ? ' low' : ''}`}>
                      {o.status}
                    </span>
                  </td>
                  <td className="muted">{o.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
