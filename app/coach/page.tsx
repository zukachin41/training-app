'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import { UserPlus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AppHeader } from '@/components/app-header';
import { useAuth } from '@/components/auth-provider';

interface Athlete {
  id: string;
  athlete_id: string;
  name: string;
  email: string;
}

export default function CoachPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [adding, setAdding] = useState(false);

  const todayLabel = format(new Date(), 'yyyy年M月d日（E）', { locale: ja });

  const fetchAthletes = useCallback(async () => {
    const res = await fetch('/api/coach/athletes');
    if (res.ok) {
      const data = await res.json();
      setAthletes(data.athletes ?? []);
    }
    setListLoading(false);
  }, []);

  useEffect(() => {
    if (authLoading || !user) return;
    if (user.role !== 'coach') {
      router.replace('/calendar');
      return;
    }
    fetchAthletes();
  }, [authLoading, user, router, fetchAthletes]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setMessage('');
    setAdding(true);

    const res = await fetch('/api/coach/athletes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });

    const data = await res.json();

    if (res.ok) {
      setMessage('選手を登録しました。');
      setEmail('');
      fetchAthletes();
    } else {
      setMessage(data.error || '選手の登録に失敗しました。');
    }
    setAdding(false);
  }

  if (authLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/50">
        <p className="text-sm text-muted-foreground">読み込み中…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/50 pb-10">
      <AppHeader user={user} />

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
        <section>
          <h1 className="text-2xl font-bold">指導者ページ</h1>
          <p className="mt-1 text-sm text-muted-foreground">{todayLabel}</p>
        </section>

        {/* 担当選手一覧 */}
        <section className="rounded-xl border border-border bg-white p-5">
          <h2 className="mb-3 font-bold">担当選手一覧</h2>

          {listLoading ? (
            <p className="text-sm text-muted-foreground">読み込み中…</p>
          ) : athletes.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              担当選手が登録されていません
            </p>
          ) : (
            <div className="space-y-2">
              {athletes.map((athlete) => (
                <div
                  key={athlete.id}
                  className="flex items-center justify-between rounded-lg border border-border p-3"
                >
                  <div>
                    <p className="font-medium">{athlete.name}</p>
                    <p className="text-xs text-muted-foreground">{athlete.email}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => router.push(`/coach/athletes/${athlete.athlete_id}`)}
                  >
                    記録を見る
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 選手の追加 */}
        <section className="rounded-xl border border-border bg-white p-5">
          <h2 className="mb-3 flex items-center gap-2 font-bold">
            <UserPlus className="h-4 w-4" />
            選手を追加する
          </h2>
          <p className="mb-3 text-xs text-muted-foreground">
            選手のメールアドレスを入力して担当選手として登録できます。
          </p>
          <form onSubmit={handleAdd} className="flex gap-2">
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="選手のメールアドレス"
            />
            <Button type="submit" disabled={adding} className="shrink-0">
              {adding ? '登録中…' : '登録'}
            </Button>
          </form>
          {message && <p className="mt-2 text-sm text-muted-foreground">{message}</p>}
        </section>
      </main>
    </div>
  );
}
