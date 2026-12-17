import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import BookCover from '../components/BookCover';
import { useCart } from '../context/CartContext';
import { api, errorMessage } from '../services/api';

function BookDetailContent({ book, rentalFee, rentalDays }) {
  const { addItem, loading, working } = useCart();
  const [format, setFormat] = useState(book.formats.find((entry) => entry.availableCopies > 0)?.format ?? '');
  const [quantity, setQuantity] = useState('1');
  const [notice, setNotice] = useState(null);
  const stock = book.formats.find((entry) => entry.format === format)?.availableCopies ?? 0;

  async function submit(event) {
    event.preventDefault();
    setNotice(null);
    try {
      await addItem(book, format, Number(quantity), rentalFee);
      setNotice({ message: 'Added to your cart.' });
    } catch (error) {
      setNotice({ error: true, message: errorMessage(error) });
    }
  }

  return (
    <article className="book-detail">
      <div className="detail-cover"><BookCover book={book} loading="eager" /></div>
      <div className="detail-info">
        <p className="category">{book.category}</p>
        <h1>{book.title}</h1>
        <p className="detail-author">{book.author}</p>
        <p>{book.description}</p>
        <div className="panel rental-panel">
          <h2>Rental details</h2>
          <p><strong>LKR {rentalFee}</strong> per copy · {rentalDays} days</p>
          {format ? (
            <form className="rent-form" onSubmit={submit}>
              <label>Format
                <select value={format} onChange={(event) => {
                  setFormat(event.target.value);
                  setQuantity('1');
                  setNotice(null);
                }}>
                  {book.formats.map((entry) => (
                    <option key={entry.format} value={entry.format} disabled={!entry.availableCopies}>
                      {entry.format} · {entry.availableCopies ? entry.availableCopies + ' available' : 'Out of stock'}
                    </option>
                  ))}
                </select>
              </label>
              <label>Quantity
                <input type="number" min="1" max={stock} step="1" required value={quantity} onChange={(event) => setQuantity(event.target.value)} />
              </label>
              <button disabled={loading || working}>Add to cart</button>
            </form>
          ) : <p>This book is currently out of stock in all formats.</p>}
          {notice && (
            <p className={'notice' + (notice.error ? ' error' : '')} role={notice.error ? 'alert' : 'status'}>
              {notice.message}{!notice.error && <> <Link to="/cart">View cart</Link></>}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

export default function BookDetails() {
  const { id } = useParams();
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setDetail(null);
    setError('');
    api.get('/books/' + id, { signal: controller.signal })
      .then(({ data }) => setDetail(data))
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(errorMessage(requestError));
      });
    return () => controller.abort();
  }, [id]);

  return (
    <>
      <Link className="back-link" to="/books">Back to Books</Link>
      {error && <p className="notice error" role="alert">{error}</p>}
      {!detail && !error && <p role="status">Loading book…</p>}
      {detail?.book._id === id && <BookDetailContent key={id} {...detail} />}
    </>
  );
}
