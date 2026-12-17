import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import OrderDetails from '../components/OrderDetails';
import { useAuth } from '../context/AuthContext';
import { api, bearer, errorMessage } from '../services/api';

const emailMessages = {
  sent: 'Confirmation email sent.',
  failed: 'Your rental is confirmed. The confirmation email could not be sent.',
  not_configured: 'Your rental is confirmed. Confirmation email is unavailable.',
};

export default function OrderConfirmation() {
  const { id } = useParams();
  const { state } = useLocation();
  const { session: { token } } = useAuth();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const emailMessage = emailMessages[state?.emailStatus];

  useEffect(() => {
    const controller = new AbortController();
    setOrder(null);
    setError('');
    api.get('/orders/' + id, { ...bearer(token), signal: controller.signal })
      .then(({ data }) => setOrder(data.order))
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(errorMessage(requestError));
      });
    return () => controller.abort();
  }, [id, token]);

  return (
    <section className="confirmation">
      <Link className="back-link" to="/orders">Back to My Rentals</Link>
      <header className="page-heading"><h1>{emailMessage ? 'Order Confirmation' : 'Rental Details'}</h1></header>
      {error && <p className="notice error" role="alert">{error}</p>}
      {!order && !error && <p role="status">Loading rental…</p>}
      {order?._id === id && (
        <>
          {emailMessage && <p role="status" className="notice">{emailMessage}</p>}
          <article className="panel">
            <h2>Order <span className="order-id">{order._id}</span></h2>
            <OrderDetails order={order} />
          </article>
          <Link className="button secondary" to="/books">Browse books</Link>
        </>
      )}
    </section>
  );
}
