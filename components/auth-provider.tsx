'use client';

import { useEffect, useState, createContext, useContext, useCallback } from 'react';
import type { AppUser } from '@/lib/types';
import { createClient } from '@/lib/supabase/client';

interface AuthContextValue {
  user: AppUser | null;
  loading: boolean;
  /** モックモード（Supabase未設定のプレビュー用）かどうか */
  mock: boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  mock: false,
  refreshUser: async () => {},
});

interface AuthProviderProps {
  children: React.ReactNode;
  initialUser?: AppUser | null;
  initialMock?: boolean;
}

export function AuthProvider({
  children,
  initialUser = null,
  initialMock = false,
}: AuthProviderProps) {
  const [user, setUser] = useState<AppUser | null>(initialUser);
  const [loading, setLoading] = useState<boolean>(initialUser === null);
  const [mock, setMock] = useState<boolean>(initialMock);

  const refreshUser = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
        setMock(Boolean(data.mock));
      } else {
        setUser(null);
        setMock(false);
      }
    } catch {
      setUser({
        user_id: 'mock-athlete-id',
        name: 'YT（モック）',
        email: 'athlete@example.com',
        role: 'athlete',
      });
      setMock(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setUser(initialUser);
    setMock(initialMock);
    setLoading(false);
  }, [initialUser, initialMock]);

  useEffect(() => {
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session?.user) {
        setUser(null);
        setMock(false);
        setLoading(false);
        return;
      }
      if (event === 'SIGNED_IN') {
        refreshUser();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [refreshUser]);

  return (
    <AuthContext.Provider value={{ user, loading, mock, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}