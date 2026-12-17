import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { getStoredToken, setStoredToken, setUnauthorizedHandler } from '../api/client';

const AuthContext = createContext(null);

function isJwtExpired(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (!payload.exp) return false;
    return payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(true);
  const [sessionMessage, setSessionMessage] = useState('');

  const clearAuth = useCallback((message = '') => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    if (message) {
      setSessionMessage(message);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      clearAuth(msg);
    });
    return () => setUnauthorizedHandler(null);
  }, [clearAuth]);

  useEffect(() => {
    let active = true;

    async function bootstrapAuth() {
      const existingToken = getStoredToken();
      if (!existingToken) {
        if (active) setLoading(false);
        return;
      }

      if (isJwtExpired(existingToken)) {
        if (active) {
          clearAuth('Your session has expired. Please log in again.');
          setLoading(false);
        }
        return;
      }

      try {
        const res = await api.get('/auth/me');
        if (active) {
          setUser(res.data.data.user);
          setToken(existingToken);
        }
      } catch {
        if (active) {
          clearAuth();
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    bootstrapAuth();
    return () => {
      active = false;
    };
  }, [clearAuth]);

  const login = useCallback(async (credentials) => {
    const res = await api.post('/auth/login', credentials);
    const { token: newToken, user: loggedInUser } = res.data.data;
    setStoredToken(newToken);
    setToken(newToken);
    setUser(loggedInUser);
    setSessionMessage('');
    return loggedInUser;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await api.post('/auth/register', payload);
    const { token: newToken, user: createdUser } = res.data.data;
    setStoredToken(newToken);
    setToken(newToken);
    setUser(createdUser);
    setSessionMessage('');
    return createdUser;
  }, []);

  const logout = useCallback(() => {
    clearAuth('');
  }, [clearAuth]);

  const updateUserState = useCallback((updatedUser) => {
    setUser(updatedUser);
  }, []);

  const clearSessionMessage = useCallback(() => {
    setSessionMessage('');
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        sessionMessage,
        login,
        register,
        logout,
        updateUserState,
        clearSessionMessage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
