import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import CartItem from '../components/CartItem';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { api } from '../services/api';

export default function RentalCart() {
  const { session } = useAuth();
  const { items, pendingGuestItems, rentalFee, rentalDays, loading, loadError, mergeError, working, retry } = useCart();
  const [guestRentalDays, setGuestRentalDays] = useState();
  const guestBookId = session ? null : items[0]?.book._id;
  const copies = items.reduce((count, item) => count + item.quantity, 0);
  const period = rentalDays ?? guestRentalDays;

  useEffect(() => {
    if (!guestBookId) return;
    const controller = new AbortController();
    api.get('/books/' + guestBookId, { signal: controller.signal })
      .then(({ data }) => setGuestRentalDays(data.rentalDays))
      .catch(() => {});
    return () => controller.abort();
  }, [guestBookId]);

  return (
    <>
      <header className="page-heading"><h1>Rental Cart</h1></header>
      {loading && <p role="status">Loading cart…</p>}
      {loadError && <div className="empty-state"><p role="alert">{loadError}</p><button className="secondary" disabled={loading} onClick={retry}>Retry</button></div>}
      {!loading && pendingGuestItems.length > 0 && (
        <section className="panel pending-cart">
          <h2>Guest items awaiting merge</h2>
          {mergeError && <p className="notice error" role="alert">{mergeError.message}</p>}
          <ul className="cart-list">
            {pendingGuestItems.map((item) => (
              <CartItem key={item.book._id + item.format} item={item} guestItem canEdit={mergeError?.canEdit ?? false} />
            ))}
          </ul>
          <button className="secondary" disabled={working} onClick={retry}>Retry merge</button>
        </section>
      )}
      {!loading && !loadError && (items.length === 0 ? (
        <div className="empty-state"><p>Your cart is empty.</p><Link className="button secondary" to="/books">Browse books</Link></div>
      ) : (
        <div className="cart-layout">
          <ul className="panel cart-list">
            {items.map((item) => <CartItem key={item.book._id + item.format} item={item} rentalFee={rentalFee} />)}
          </ul>
          <aside className="panel order-summary">
            <h2>Rental summary</h2>
            <p>{copies} {copies === 1 ? 'copy' : 'copies'}</p>
            {period && <p className="muted">{period}-day rental</p>}
            <p className="summary-total"><span>Total</span><strong>LKR {copies * rentalFee}</strong></p>
            {pendingGuestItems.length > 0
              ? <p className="muted">Resolve your guest items before checkout.</p>
              : <Link className="button" to="/checkout">{session ? 'Continue to checkout' : 'Log in to check out'}</Link>}
          </aside>
        </div>
      ))}
    </>
  );
}
