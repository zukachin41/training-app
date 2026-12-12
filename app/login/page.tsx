'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || 'ログインに失敗しました。');
      setIsSubmitting(false);
      return;
    }

    // ここから下（旧 router.replace の部分）を window.location.assign に変更
    const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
    if (!meRes.ok) {
      setError('ログイン情報を確認できませんでした。もう一度お試しください。');
      setIsSubmitting(false);
      return;
    }

    const { user } = await meRes.json();
    if (!user || (user.role !== 'coach' && user.role !== 'athlete')) {
      setError('アカウント情報を確認できません。管理者にお問い合わせください。');
      setIsSubmitting(false);
      return;
    }

    window.location.assign(user.role === 'coach' ? '/coach' : '/calendar');
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/50 px-4">
      <div className="w-full max-w-sm rounded-xl border border-border bg-white p-8 shadow-sm">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight">Training Record</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            陸上競技の練習・体調記録アプリ
          </p>
          <p className="mt-3 rounded-md bg-violet-50 px-2 py-1.5 text-xs text-violet-700">
            ログイン後は、登録時に選択したアカウント種別に応じた画面が表示されます。
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">メールアドレス</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@example.com"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">パスワード</Label>
            <Input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="パスワードを入力"
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'ログイン中…' : 'ログイン'}
          </Button>
        </form>

        <div className="mt-4 text-center">
          <Link
            href="/signup"
            className="text-sm text-muted-foreground underline hover:text-foreground"
          >
            新規登録はこちら
          </Link>
        </div>
        <div className="mt-3 text-center">
          <Link
            href="/demo"
            className="text-sm font-medium text-violet-700 underline hover:text-violet-900"
          >
            ログインせずにデモを見る
          </Link>
        </div>
      </div>
    </main>
  );
}
