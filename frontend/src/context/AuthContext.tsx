import React, { createContext, useContext, useState, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { useRouter } from 'expo-router';
import api, { setUnauthorizedHandler } from '../services/api';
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
  const router = useRouter();

  useEffect(() => {
    // Whenever the API reports 401 (expired/invalid token), force the in-memory
    // auth state to log out and send the user back to the login screen instead of
    // leaving the UI stuck rendering as "logged in" while every request fails.
    setUnauthorizedHandler(() => {
      setUser(null);
      setToken(null);
      router.replace('/(auth)/login');
    });
    return () => setUnauthorizedHandler(null);
  }, [router]);

  useEffect(() => {
    async function loadStorageData() {
      try {
        const getWithTimeout = (key: string) =>
          Promise.race([
            SecureStore.getItemAsync(key),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 1000)),
          ]);

        const storedToken = await getWithTimeout('token');
        const storedUser = await getWithTimeout('user');

        if (storedToken && storedUser) {
          setToken(storedToken);
          try {
            setUser(JSON.parse(storedUser));
          } catch (e) {
            console.error('Invalid JSON stored user', e);
          }
          
          // Non-blocking background sync of user profile
          api.get('/users/profile')
            .then(async (res) => {
              if (res.data?.data) {
                const latestUser = res.data.data;
                setUser(latestUser);
                await SecureStore.setItemAsync('user', JSON.stringify(latestUser));
              }
            })
            .catch((err) => {
              console.error('Failed to sync user profile in background:', err);
            });
        }
      } catch (error) {
        console.error('Failed to load auth state:', error);
      } finally {
        setLoading(false);
      }
    }

    loadStorageData();
  }, []);

  const signIn = async (userData: User, userToken: string) => {
    try {
      await SecureStore.setItemAsync('token', userToken);
      await SecureStore.setItemAsync('user', JSON.stringify(userData));
      setToken(userToken);
      setUser(userData);
    } catch (error) {
      console.error('Error saving auth data', error);
    }
  };

  const signOut = async () => {
    try {
      await SecureStore.deleteItemAsync('token');
      await SecureStore.deleteItemAsync('user');
      setToken(null);
      setUser(null);
    } catch (error) {
      console.error('Error signing out', error);
    }
  };

  const updateUser = (updatedUser: Partial<User>) => {
    if (user) {
      const newUser = { ...user, ...updatedUser };
      setUser(newUser);
      SecureStore.setItemAsync('user', JSON.stringify(newUser));
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, signIn, signOut, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
