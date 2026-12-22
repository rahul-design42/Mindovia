import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

import api, { clearCache, setAuthToken, setUnauthorizedHandler } from '../services/api';
import { storage } from '../services/storage';
import { User } from '../types';

interface AuthContextData {
  user: User | null;
  token: string | null;
  loading: boolean;
  signIn: (userData: User, userToken: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateUser: (user: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextData>({} as AuthContextData);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const clear = useCallback(async () => {
    setAuthToken(null);
    clearCache();
    setUser(null);
    setToken(null);
    await storage.remove('token');
    await storage.remove('user');
  }, []);

  // Moving to the right screen is done by the guard in app/_layout.tsx, not here.
  useEffect(() => {
    setUnauthorizedHandler(() => void clear());
    return () => setUnauthorizedHandler(null);
  }, [clear]);

  useEffect(() => {
    (async () => {
      try {
        const savedToken = await storage.get('token');
        const savedUser = await storage.get('user');
        if (savedToken && savedUser) {
          setAuthToken(savedToken);
          setUser(JSON.parse(savedUser));
          setToken(savedToken);
          // Show the saved copy at once and refresh it in the background.
          api
            .get('/users/profile')
            .then(async (res) => {
              if ((await storage.get('token')) !== savedToken) return;
              setUser(res.data.data);
              await storage.set('user', JSON.stringify(res.data.data));
            })
            .catch(() => {});
        }
      } catch (error) {
        console.error('Could not read the saved sign-in:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const signIn = async (userData: User, userToken: string) => {
    clearCache();
    setAuthToken(userToken);
    await storage.set('token', userToken);
    await storage.set('user', JSON.stringify(userData));
    setToken(userToken);
    setUser(userData);
  };

  const signOut = async () => {
    // Ends the session on the server too. If there is no internet, still sign out here.
    await Promise.race([api.post('/auth/logout').catch(() => {}), new Promise((r) => setTimeout(r, 3000))]);
    await clear();
  };

  const updateUser = (changes: Partial<User>) => {
    if (!user) return;
    const next = { ...user, ...changes };
    setUser(next);
    void storage.set('user', JSON.stringify(next));
  };

  return <AuthContext.Provider value={{ user, token, loading, signIn, signOut, updateUser }}>{children}</AuthContext.Provider>;
};

export function useAuth() {
  return useContext(AuthContext);
}
