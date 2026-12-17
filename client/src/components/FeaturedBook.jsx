import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import BookCover from './BookCover';
import Icon from './Icon';

export default function FeaturedBook({ compact = false }) {
  const [book, setBook] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    api.get('/books', {
      params: { category: 'Fiction', availability: 'available', limit: 1 },
      signal: controller.signal,
    }).then(({ data }) => setBook(data.books[0])).catch(() => {
      // The featured selection is optional. The catalog handles its own request errors.
    });
    return () => controller.abort();
  }, []);

  if (!book) return null;

  return (
    <aside className={'featured-book' + (compact ? ' featured-compact' : '')} aria-label="Featured book">
      <div className="featured-cover"><BookCover book={book} loading="eager" /></div>
      <div className="featured-copy">
        {!compact && <p className="category">Featured book</p>}
        <h2>{book.title}</h2>
        <p className="featured-author">{book.author}</p>
        {!compact && <p className="featured-description">{book.description}</p>}
        <Link className="text-link" to={'/books/' + book._id}>View Book <Icon name="arrow" /></Link>
      </div>
    </aside>
  );
}
