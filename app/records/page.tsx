'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format, parseISO } from 'date-fns';
import { ja } from 'date-fns/locale';
import { BottomNav } from '@/components/app-header';
import { useAuth } from '@/components/auth-provider';
import type { TrainingRecord } from '@/lib/types';

/**
 * 記録一覧画面（下ナビの「記録詳細」から開く）。
 * 日付の新しい順に全記録を一覧表示する。
 */
export default function RecordListPage() {
  const router = useRouter();
  const { user, isAuthLoading } = useAuth();
  const [records, setRecords] = useState<TrainingRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isAuthLoading || !user) return;

    async function fetchRecords() {
      const res = await fetch(`/api/records?userId=${user?.user_id}`);
      if (!res.ok) {
        setError('記録の取得に失敗しました。');
        setIsLoading(false);
        return;
      }
      const data = await res.json();
      setRecords([...(data.records ?? [])].reverse());
      setIsLoading(false);
    }

    fetchRecords();
  }, [isAuthLoading, user]);

  if (isAuthLoading || isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/50">
        <p className="text-sm text-muted-foreground">読み込み中…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/50 pb-20 md:pb-8">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center px-4">
          <h1 className="text-lg font-bold">記録一覧</h1>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6">
        {error && <p className="text-sm text-destructive">{error}</p>}

        {!error && records.length === 0 && (
          <div className="rounded-xl border border-border bg-white p-8 text-center">
            <p className="text-sm text-muted-foreground">
              まだ記録がありません。
              <br />
              カレンダー画面から最初の練習を記録してみましょう。
            </p>
          </div>
        )}

        <div className="space-y-2">
          {records.map((record) => (
            <button
              key={record.record_id}
              onClick={() => router.push(`/records/${record.record_id}`)}
              className="flex w-full items-center justify-between rounded-xl border border-border bg-white p-4 text-left transition-colors hover:bg-muted"
            >
              <div>
                <p className="font-medium">
                  {format(parseISO(record.record_date), 'M月d日（E）', { locale: ja })}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {record.condition ?? '体調未記録'}
                </p>
              </div>
              <p className="text-sm font-bold text-violet-600">
                {record.running_distance != null
                  ? `${Number(record.running_distance).toFixed(1)} km`
                  : '未入力'}
              </p>
            </button>
          ))}
        </div>
      </main>

      <BottomNav active="detail" />
    </div>
  );
}
