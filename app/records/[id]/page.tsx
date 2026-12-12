'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { format, parseISO } from 'date-fns';
import { ja } from 'date-fns/locale';
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BottomNav } from '@/components/app-header';
import { useAuth } from '@/components/auth-provider';
import { FATIGUE_LEVELS } from '@/lib/constants';
import type { TrainingRecord, MealPhoto } from '@/lib/types';

export default function RecordDetailPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user, isAuthLoading } = useAuth();

  const [record, setRecord] = useState<TrainingRecord | null>(null);
  const [photos, setPhotos] = useState<MealPhoto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchRecord = useCallback(async () => {
    const res = await fetch(`/api/records/${id}`);
    if (!res.ok) {
      const data = res.status === 403
        ? { error: 'アクセス権限がありません。' }
        : { error: '記録が見つかりません。' };
      setError(data.error);
      setIsLoading(false);
      return;
    }
    const data = await res.json();
    setRecord(data.record);
    setPhotos(data.photos ?? []);
    setIsLoading(false);
  }, [id]);

  useEffect(() => {
    fetchRecord();
  }, [fetchRecord]);

  async function handleDelete() {
    if (!confirm('この記録を削除しますか？関連する食事写真も削除されます。')) return;

    const res = await fetch(`/api/records/${id}`, { method: 'DELETE' });

    if (res.ok) {
      alert('記録を削除しました。');
      router.replace('/calendar');
    } else {
      const data = await res.json();
      alert(data.error || '記録の削除に失敗しました。');
    }
  }

  if (isLoading || isAuthLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/50">
        <p className="text-sm text-muted-foreground">読み込み中…</p>
      </div>
    );
  }

  if (error || !record) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-muted/50 px-4">
        <p className="text-sm text-destructive">{error || '記録が見つかりません。'}</p>
        <button
          onClick={() => router.replace('/calendar')}
          className="text-sm text-muted-foreground underline"
        >
          カレンダーへ戻る
        </button>
      </div>
    );
  }

  const isOwner = user?.user_id === record.user_id;
  const dateLabel = format(parseISO(record.record_date), 'M月d日（E）', { locale: ja });
  const fatigueLabel =
    FATIGUE_LEVELS.find((f) => f.value === record.fatigue_level)?.label ?? '—';

  return (
    <div className="min-h-screen bg-muted/50 pb-20 md:pb-8">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4">
          <button
            onClick={() => router.back()}
            aria-label="戻る"
            className="rounded-md p-1.5 hover:bg-muted"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="flex-1 text-lg font-bold">記録詳細</h1>
          {isOwner && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-1"
                onClick={() => router.push(`/records/${id}/edit`)}
              >
                <Pencil className="h-4 w-4" />
                編集
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-1 text-destructive hover:text-destructive"
                onClick={handleDelete}
              >
                <Trash2 className="h-4 w-4" />
                削除
              </Button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-4 px-4 py-6">
        <section className="rounded-xl border border-border bg-white p-5">
          <p className="text-xs text-muted-foreground">記録日</p>
          <p className="mt-1 text-xl font-bold">{dateLabel}</p>
        </section>

        <section className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-border bg-white p-4 text-center">
            <p className="text-xs text-muted-foreground">睡眠時間</p>
            <p className="mt-1 font-bold">
              {record.sleep_hours != null ? `${record.sleep_hours}時間` : '—'}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-white p-4 text-center">
            <p className="text-xs text-muted-foreground">疲労度</p>
            <p className="mt-1 font-bold">{record.fatigue_level != null ? fatigueLabel : '—'}</p>
          </div>
          <div className="rounded-xl border border-border bg-white p-4 text-center">
            <p className="text-xs text-muted-foreground">体調</p>
            <p className="mt-1 font-bold">{record.condition ?? '—'}</p>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-white p-5">
          <p className="text-xs text-muted-foreground">走行距離</p>
          <p className="mt-1 text-2xl font-bold">
            {record.running_distance != null ? (
              <>
                {Number(record.running_distance).toFixed(1)}
                <span className="ml-1 text-sm font-normal text-muted-foreground">km</span>
              </>
            ) : (
              '未入力'
            )}
          </p>
        </section>

        <section className="rounded-xl border border-border bg-white p-5">
          <p className="mb-2 text-xs text-muted-foreground">練習内容</p>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {record.training_content || '—'}
          </p>
        </section>

        <section className="rounded-xl border border-border bg-white p-5">
          <p className="mb-2 text-xs text-muted-foreground">感想</p>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {record.feelings || '—'}
          </p>
        </section>

        <section className="rounded-xl border border-border bg-white p-5">
          <p className="mb-2 text-xs text-muted-foreground">食事</p>
          {photos.length === 0 ? (
            <p className="text-sm text-muted-foreground">写真は登録されていません</p>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {photos.map((photo) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={photo.photo_id}
                  src={photo.photo_url}
                  alt="食事写真"
                  className="aspect-square w-full rounded-lg border border-border object-cover"
                />
              ))}
            </div>
          )}
        </section>
      </main>

      <BottomNav active="detail" />
    </div>
  );
}
