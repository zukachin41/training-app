'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth-provider';

export default function LoginGate() {
  const router = useRouter();
  const { user, isAuthLoading } = useAuth();

  useEffect(() => {
    if (isAuthLoading) return;
    if (!user) {
      router.replace('/login');
    } else {
      router.replace(user.role === 'coach' ? '/coach' : '/calendar');
    }
  }, [isAuthLoading, user, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/50">
      <p className="text-sm text-muted-foreground">読み込み中…</p>
    </div>
  );
}
