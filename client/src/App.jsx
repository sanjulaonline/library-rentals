import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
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
  const copies = items.reduce((total, item) => total + item.quantity, 0);
  return (
    <header className="site-header">
      <div className="container header-content">
        <Link className="brand" to="/books">Library Rentals</Link>
        <nav aria-label="Main navigation">
          <NavLink to="/books">Books</NavLink>
          <NavLink to="/cart">Cart{copies > 0 && ' (' + copies + ')'}</NavLink>
          <NavLink to="/orders">My Rentals</NavLink>
          {session ? <button className="plain" onClick={logout}>Log out</button> : <NavLink to="/login">Log in</NavLink>}
        </nav>
      </div>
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
    <>
      <Navigation />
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
    </>
  );
}

export default function App() {
  const { session } = useAuth();
  return <CartProvider key={session?.user.id ?? 'guest'} token={session?.token}><Library /></CartProvider>;
}
