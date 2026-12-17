import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import Icon from './components/Icon';
import { useAuth } from './context/AuthContext';
import { CartProvider, useCart } from './context/CartContext';
import AuthPage from './pages/AuthPage';
import BookCatalog from './pages/BookCatalog';
import BookDetails from './pages/BookDetails';
import Checkout from './pages/Checkout';
import MyRentals from './pages/MyRentals';
import OrderConfirmation from './pages/OrderConfirmation';
import RentalCart from './pages/RentalCart';

function Navigation() {
  const { session, logout } = useAuth();
  const { items } = useCart();
  const { pathname } = useLocation();
  const copies = items.reduce((total, item) => total + item.quantity, 0);
  return (
    <aside className="sidebar">
      <Link className="brand-mark" to="/books" aria-label="Library Rentals home"><Icon name="book" /></Link>
      <nav className="side-nav" aria-label="Main navigation">
        <NavLink to="/books" aria-label="Browse Books"><Icon name="browse" /><span>Browse</span></NavLink>
        <NavLink to="/cart" className={pathname === '/checkout' ? 'active' : undefined}>
          <Icon name="cart" /><span>Cart{copies > 0 && ' (' + copies + ')'}</span>
        </NavLink>
        <NavLink to="/orders"><Icon name="rentals" /><span>My Rentals</span></NavLink>
        {session ? (
          <button className="nav-account" type="button" onClick={logout}><Icon name="logout" /><span>Log out</span></button>
        ) : (
          <NavLink className={pathname === '/register' ? 'nav-account active' : 'nav-account'} to="/login">
            <Icon name="account" /><span>Account</span>
          </NavLink>
        )}
      </nav>
    </aside>
  );
}

function Header() {
  const { session } = useAuth();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const currentQuery = pathname === '/books' ? new URLSearchParams(search).get('search') ?? '' : '';
  const [draft, setDraft] = useState(currentQuery);
  useEffect(() => setDraft(currentQuery), [currentQuery, pathname]);

  function submitSearch(event) {
    event.preventDefault();
    const next = new URLSearchParams(pathname === '/books' ? search : '');
    const phrase = draft.trim();
    if (phrase) next.set('search', phrase);
    else next.delete('search');
    next.delete('page');
    navigate({ pathname: '/books', search: next.toString() });
  }

  const initials = session?.user.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('');

  return (
    <header className="site-header container">
      <Link className="wordmark" to="/books">Library Rentals</Link>
      <form className="header-search" role="search" onSubmit={submitSearch}>
        <Icon name="search" />
        <input aria-label="Search books" type="search" maxLength={100} value={draft}
          placeholder="Title, author, or description" onChange={(event) => setDraft(event.target.value)} />
        <button className="search-submit">Search</button>
      </form>
      {session ? (
        <div className="header-account"><span className="initials" aria-hidden="true">{initials}</span><span>{session.user.name}</span></div>
      ) : <Link className="button secondary header-login" to="/login">Log in</Link>}
    </header>
  );
}

function RequireLogin({ children }) {
  const { session } = useAuth();
  const location = useLocation();
  return session ? children : <Navigate to="/login" state={{ from: location.pathname }} replace />;
}

function Library() {
  return (
    <div className="library-shell">
      <Navigation />
      <div className="library-body">
        <Header />
        <main className="container">
          <Routes>
            <Route path="/" element={<Navigate to="/books" replace />} />
            <Route path="/books" element={<BookCatalog />} />
            <Route path="/books/:id" element={<BookDetails />} />
            <Route path="/cart" element={<RentalCart />} />
            <Route path="/checkout" element={<RequireLogin><Checkout /></RequireLogin>} />
            <Route path="/orders" element={<RequireLogin><MyRentals /></RequireLogin>} />
            <Route path="/orders/:id" element={<RequireLogin><OrderConfirmation /></RequireLogin>} />
            <Route path="/login" element={<AuthPage key="login" />} />
            <Route path="/register" element={<AuthPage key="register" register />} />
            <Route path="*" element={<section className="empty-state"><h1>Page not found</h1><Link to="/books">Go to Books</Link></section>} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  const { session } = useAuth();
  return <CartProvider key={session?.user.id ?? 'guest'} token={session?.token}><Library /></CartProvider>;
}
