import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import OrderDetails from '../components/OrderDetails';
import { useAuth } from '../context/AuthContext';
import { api, bearer, errorMessage } from '../services/api';

export default function MyRentals() {
  const { session: { token } } = useAuth();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    api.get('/orders', { ...bearer(token), signal: controller.signal })
      .then(({ data }) => setOrders(data.orders))
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(errorMessage(requestError));
      });
    return () => controller.abort();
  }, [token, attempt]);

  return (
    <section className="rental-history">
      <header className="page-heading"><h1>My Rentals</h1></header>
      {error && <div className="empty-state"><p role="alert">{error}</p><button className="secondary" onClick={() => setAttempt(attempt + 1)}>Retry</button></div>}
      {!orders && !error && <p role="status">Loading rentals…</p>}
      {orders?.length === 0 && <div className="empty-state"><p>You haven’t rented any books yet.</p><Link className="button secondary" to="/books">Browse books</Link></div>}
      {orders?.map((order) => (
        <article className="panel rental-order" key={order._id}>
          <h2>Order <Link className="order-id" to={'/orders/' + order._id}>{order._id}</Link></h2>
          <OrderDetails order={order} />
        </article>
      ))}
    </section>
  );
}
