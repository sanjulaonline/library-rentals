import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import FeaturedBook from '../components/FeaturedBook';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../services/api';

export default function AuthPage({ register = false }) {
  const { session, authenticate } = useAuth();
  const { state } = useLocation();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const heading = register ? 'Create an account' : 'Log in';
  if (session) return <Navigate to={state?.from ?? '/books'} replace />;

  async function submit(event) {
    event.preventDefault();
    const credentials = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      await authenticate(register ? 'register' : 'login', credentials);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-content">
        <h1>{heading}</h1>
        <form className="panel auth-form" onSubmit={submit}>
          {register && <label>Name<input name="name" autoComplete="name" required maxLength={100} /></label>}
          <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
          <label>Password
            <input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 8 : undefined} maxLength={72} />
          </label>
          {register && <p className="muted field-help">Use at least 8 characters.</p>}
          {error && <p className="notice error" role="alert">{error}</p>}
          <button disabled={busy}>{busy ? 'Please wait…' : heading}</button>
        </form>
        <p>{register ? 'Already have an account?' : 'New to Library Rentals?'}{' '}
          <Link to={register ? '/login' : '/register'} state={state}>{register ? 'Log in' : 'Create an account'}</Link>
        </p>
      </div>
      <FeaturedBook compact />
    </section>
  );
}
