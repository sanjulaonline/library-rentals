import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';

const AuthContext = createContext(null);
const sessionKey = 'library-session';

function readSession() {
  try {
    const session = JSON.parse(localStorage.getItem(sessionKey));
    return session?.token && session.user?.id ? session : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession);

  function logout() {
    localStorage.removeItem(sessionKey);
    setSession(null);
  }

  useEffect(() => {
    const interceptor = api.interceptors.response.use(undefined, (error) => {
      if (error.response?.status === 401
        && error.config?.headers?.Authorization === 'Bearer ' + readSession()?.token) {
        logout();
      }
      return Promise.reject(error);
    });
    return () => api.interceptors.response.eject(interceptor);
  }, []);

  async function authenticate(action, credentials) {
    const { data } = await api.post('/auth/' + action, credentials);
    localStorage.setItem(sessionKey, JSON.stringify(data));
    setSession(data);
  }

  return <AuthContext.Provider value={{ session, authenticate, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
