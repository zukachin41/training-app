'use client';

import { useRouter } from 'next/navigation';
import { LogOut, Home, ClipboardList, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/auth-provider';
import type { AppUser } from '@/lib/types';

export function AppHeader({ user }: { user: AppUser }) {
  const router = useRouter();

  async function handleLogout() {
    if (!confirm('ログアウトしますか？')) return;
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
  }

  return (
    <header className="border-b border-border bg-white">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
        <span className="font-bold tracking-tight">Training Record</span>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">
            {user.name}（{user.role === 'coach' ? '指導者' : '選手'}）
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={handleLogout}
            className="gap-1"
          >
            <LogOut className="h-4 w-4" />
            ログアウト
          </Button>
        </div>
      </div>
    </header>
  );
}

export function BottomNav({ active }: { active: 'home' | 'detail' }) {
  const router = useRouter();
  const { user } = useAuth();
  const isCoach = user?.role === 'coach';

  const items = [
    { key: 'home', label: 'ホーム', icon: Home, href: isCoach ? '/coach' : '/calendar' },
    ...(isCoach
      ? []
      : [{ key: 'detail', label: '記録詳細', icon: ClipboardList, href: '/records' }]),
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white md:hidden">
      <div className="mx-auto flex h-16 max-w-3xl items-stretch">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.key;
          return (
            <button
              key={item.key}
              onClick={() => router.push(item.href)}
              className={`flex flex-1 flex-col items-center justify-center gap-1 text-xs transition-colors ${
                isActive ? 'text-violet-600 font-medium' : 'text-muted-foreground'
              }`}
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
