import { createContext, useContext, useEffect, useState } from 'react';
import apiClient from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadCurrentUser() {
      try {
        const res = await apiClient.get('/auth/me');
        if (active) {
          setUser(res.data?.data?.user || null);
        }
      } catch {
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    loadCurrentUser();
    return () => {
      active = false;
    };
  }, []);

  async function login(credentials) {
    const res = await apiClient.post('/auth/login', credentials);
    const loggedInUser = res.data?.data?.user || null;
    setUser(loggedInUser);
    return loggedInUser;
  }

  async function register(payload) {
    const res = await apiClient.post('/auth/register', payload);
    const newUser = res.data?.data?.user || null;
    setUser(newUser);
    return newUser;
  }

  async function logout() {
    await apiClient.post('/auth/logout');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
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
