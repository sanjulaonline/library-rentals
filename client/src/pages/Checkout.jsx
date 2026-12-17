import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { errorMessage } from '../services/api';

export default function Checkout() {
  const {
    items, rentalFee, rentalDays, checkout, loading, working, pendingGuestItems, loadError, retry,
  } = useCart();
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const totalFee = items.reduce((sum, item) => sum + item.quantity * rentalFee, 0);

  async function confirm() {
    setError('');
    try {
      const { order, emailStatus } = await checkout();
      navigate('/orders/' + order._id, { replace: true, state: { emailStatus } });
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  return (
    <>
      <Link className="back-link" to="/cart">Back to Cart</Link>
      <header className="page-heading"><h1>Checkout</h1></header>
      {loading && <p role="status">Loading cart…</p>}
      {loadError && <div className="empty-state"><p role="alert">{loadError}</p><button className="secondary" disabled={loading} onClick={retry}>Retry</button></div>}
      {!loading && !loadError && (pendingGuestItems.length ? (
        <div className="empty-state">
          <p>Resolve your guest items before checkout.</p>
          <Link className="button secondary" to="/cart">Review cart</Link>
        </div>
      ) : items.length ? (
        <div className="cart-layout">
          <section className="panel">
            <h2>Items in this rental</h2>
            <ul className="receipt-list">
              {items.map(({ book, format, quantity }) => (
                <li key={book._id + format}>
                  <div><strong>{book.title ?? 'Unavailable book'}</strong><p className="muted">{format} · Qty {quantity}</p></div>
                  <strong>LKR {rentalFee * quantity}</strong>
                </li>
              ))}
            </ul>
          </section>
          <aside className="panel order-summary">
            <h2>Rental summary</h2>
            <p>{rentalDays}-day rental</p>
            <p>Demo checkout. No payment is collected.</p>
            <p className="summary-total"><span>Total</span><strong>LKR {totalFee}</strong></p>
            {error && <p className="notice error" role="alert">{error}</p>}
            <button disabled={working} onClick={confirm}>{working ? 'Confirming rental…' : 'Confirm rental'}</button>
          </aside>
        </div>
      ) : (
        <div className="empty-state"><p>Your cart is empty.</p><Link className="button secondary" to="/books">Browse books</Link></div>
      ))}
    </>
  );
}
