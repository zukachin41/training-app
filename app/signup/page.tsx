'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'athlete' | 'coach'>('athlete');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('パスワードは6文字以上で入力してください。');
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, role }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || '新規登録に失敗しました。');
        setIsSubmitting(false);
        return;
      }

      if (data.mock) {
        setError('プレビューモードでは実アカウントを作成できません。Supabaseを接続してから登録してください。');
        setIsSubmitting(false);
        return;
      }

      alert(
        data.emailConfirmationRequired
          ? '確認メールを送信しました。メールアドレスを確認してからログインしてください。'
          : '登録が完了しました。ログインしてください。'
      );
      router.replace('/login');
    } catch {
      setError('通信に失敗しました。接続を確認してもう一度お試しください。');
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/50 px-4">
      <div className="w-full max-w-sm rounded-xl border border-border bg-white p-8 shadow-sm">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight">新規登録</h1>
          <p className="mt-2 text-sm text-muted-foreground">Training Record</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">名前</Label>
            <Input
              id="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例：YT"
            />
          </div>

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
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="6文字以上"
            />
          </div>

          <div className="space-y-2">
            <Label>ユーザー種別</Label>
            <p className="text-xs text-muted-foreground">
              選択した種別はアカウントに保存され、ログイン後の画面に反映されます。
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRole('athlete')}
                className={`rounded-md border px-3 py-2 text-sm transition-colors ${
                  role === 'athlete'
                    ? 'border-violet-500 bg-violet-50 font-medium text-violet-700'
                    : 'border-border bg-white text-muted-foreground hover:bg-muted'
                }`}
              >
                選手
              </button>
              <button
                type="button"
                onClick={() => setRole('coach')}
                className={`rounded-md border px-3 py-2 text-sm transition-colors ${
                  role === 'coach'
                    ? 'border-violet-500 bg-violet-50 font-medium text-violet-700'
                    : 'border-border bg-white text-muted-foreground hover:bg-muted'
                }`}
              >
                指導者
              </button>
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? '登録中…' : '登録する'}
          </Button>
        </form>

        <div className="mt-4 text-center">
          <Link
            href="/login"
            className="text-sm text-muted-foreground underline hover:text-foreground"
          >
            ログイン画面へ戻る
          </Link>
        </div>
      </div>
    </main>
  );
}
