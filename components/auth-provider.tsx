'use client';

import { useEffect, useState, createContext, useContext, useCallback } from 'react';
import type { AppUser } from '@/lib/types';
import { createClient } from '@/lib/supabase/client';

interface AuthContextValue {
  user: AppUser | null;
  isAuthLoading: boolean;
  /** モックモード（Supabase未設定のプレビュー用）かどうか */
  isMockMode: boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isAuthLoading: true,
  isMockMode: false,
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
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(
    initialUser === null
  );
  const [isMockMode, setIsMockMode] = useState<boolean>(initialMock);

  const refreshUser = useCallback(async () => {
    setIsAuthLoading(true);
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
        setIsMockMode(Boolean(data.mock));
      } else {
        setUser(null);
        setIsMockMode(false);
      }
    } catch {
      setUser({
        user_id: 'mock-athlete-id',
        name: 'YT（モック）',
        email: 'athlete@example.com',
        role: 'athlete',
      });
      setIsMockMode(true);
    } finally {
      setIsAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    setUser(initialUser);
    setIsMockMode(initialMock);
    setIsAuthLoading(false);
  }, [initialUser, initialMock]);

  useEffect(() => {
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session?.user) {
        setUser(null);
        setIsMockMode(false);
        setIsAuthLoading(false);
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
    <AuthContext.Provider
      value={{ user, isAuthLoading, isMockMode, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}