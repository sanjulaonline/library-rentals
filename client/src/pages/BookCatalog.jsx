import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import BookCover from '../components/BookCover';
import { api, errorMessage } from '../services/api';

const categories = ['Fiction', 'Non-Fiction', 'Academic', 'Comics'];
const formats = ['Hardcover', 'Paperback', 'E-Book'];
const pageSize = 8;

export default function BookCatalog() {
  const [params, setParams] = useSearchParams();
  const search = params.get('search') ?? '';
  const format = params.get('format') ?? '';
  const page = Number(params.get('page') ?? 1);
  const query = params.toString();
  const [draft, setDraft] = useState(search);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => setDraft(search), [search]);

  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    setError('');
    const filters = new URLSearchParams(query);
    filters.set('limit', pageSize);
    api.get('/books', { params: filters, signal: controller.signal })
      .then(({ data }) => setResult(data))
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(errorMessage(requestError));
      });
    return () => controller.abort();
  }, [query, attempt]);

  function changeFilter(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page');
    setParams(next);
  }

  function goToPage(number) {
    const next = new URLSearchParams(params);
    next.set('page', number);
    setParams(next);
    window.scrollTo(0, 0);
  }

  return (
    <>
      <header className="page-heading"><h1>Book Catalog</h1></header>
      <div className="catalog-filters">
        <form className="search-form" onSubmit={(event) => {
          event.preventDefault();
          changeFilter('search', draft.trim());
        }}>
          <label htmlFor="book-search">Search books</label>
          <div className="search-input">
            <input id="book-search" type="search" maxLength={100} value={draft} placeholder="Title, author, or description" onChange={(event) => setDraft(event.target.value)} />
            <button>Search</button>
          </div>
        </form>
        <label>Category
          <select value={params.get('category') ?? ''} onChange={(event) => changeFilter('category', event.target.value)}>
            <option value="">All categories</option>
            {categories.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label>Format
          <select value={format} onChange={(event) => changeFilter('format', event.target.value)}>
            <option value="">All formats</option>
            {formats.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
        <label>Availability
          <select value={params.get('availability') ?? ''} onChange={(event) => changeFilter('availability', event.target.value)}>
            <option value="">All books</option>
            <option value="available">Available now</option>
          </select>
        </label>
      </div>
      {error && <div className="empty-state"><p role="alert">{error}</p><button className="secondary" onClick={() => setAttempt(attempt + 1)}>Retry</button></div>}
      {!result && !error && <p role="status">Loading books…</p>}
      {result && (
        <>
          <div className="results-bar">
            <p role="status">{result.total} {result.total === 1 ? 'book' : 'books'} found</p>
            {query && <button className="plain" onClick={() => setParams({})}>Clear filters</button>}
          </div>
          {result.books.length === 0 && <p className="empty-state">No books on this page. Try changing your search or filters.</p>}
          <div className="book-grid">
            {result.books.map((book) => {
              const available = book.formats.some((entry) => (!format || entry.format === format) && entry.availableCopies > 0);
              return (
                <article className="book-card" key={book._id}>
                  <Link className="cover-link" to={'/books/' + book._id} tabIndex={-1} aria-hidden="true">
                    <BookCover book={book} />
                  </Link>
                  <div className="card-content">
                    <p className="category">{book.category}</p>
                    <h2><Link to={'/books/' + book._id}>{book.title}</Link></h2>
                    <p className="muted author">{book.author}</p>
                    <div className="card-footer">
                      <span className={available ? 'available' : 'muted'}>{available ? 'Available' : 'Out of stock'}</span>
                      <strong>LKR {result.rentalFee}</strong>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {(result.totalPages > 1 || page > 1) && (
            <nav className="pagination" aria-label="Catalog pages">
              <button className="secondary" disabled={page <= 1} onClick={() => goToPage(Math.min(page - 1, result.totalPages || 1))}>Previous</button>
              <span>Page {page} of {result.totalPages || 1}</span>
              <button className="secondary" disabled={page >= result.totalPages} onClick={() => goToPage(page + 1)}>Next</button>
            </nav>
          )}
        </>
      )}
    </>
  );
}
