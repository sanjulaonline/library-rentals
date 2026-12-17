import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { errorMessage } from '../services/api';
import BookCover from './BookCover';

export default function CartItem({ item, guestItem, rentalFee, canEdit = true }) {
  const { book, format, quantity } = item;
  const { updateItem, removeItem, loading, working } = useCart();
  const [draft, setDraft] = useState(String(quantity));
  const [error, setError] = useState('');
  useEffect(() => setDraft(String(quantity)), [quantity]);

  async function change(action) {
    setError('');
    try {
      await action();
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }

  return (
    <li className="cart-item">
      <div className="cart-book">
        <div className="cart-cover"><BookCover book={book} /></div>
        <div>
          <h2>{book.title ? <Link to={'/books/' + book._id}>{book.title}</Link> : 'Unavailable book'}</h2>
          {book.author && <p className="muted">{book.author}</p>}
          <p className="muted">{format}</p>
          {rentalFee !== undefined && <p>LKR {rentalFee * quantity}</p>}
        </div>
      </div>
      {canEdit ? <div className="cart-item-actions">
        <form className="quantity-form" onSubmit={(event) => {
          event.preventDefault();
          change(() => updateItem(book, format, Number(draft), guestItem));
        }}>
          <label>Quantity<input type="number" min="1" step="1" required value={draft} onChange={(event) => setDraft(event.target.value)} /></label>
          <button className="secondary" disabled={loading || working || Number(draft) === quantity}>Update</button>
        </form>
        <button className="plain" disabled={loading || working} onClick={() => change(() => removeItem(book, format, guestItem))}>Remove</button>
      </div> : <p>Qty {quantity}</p>}
      {error && <p className="notice error cart-line-error" role="alert">{error}</p>}
    </li>
  );
}
