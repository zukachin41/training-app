'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { RecordForm } from '@/components/record-form';
import type { TrainingRecord, MealPhoto } from '@/lib/types';

export default function EditRecordPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [record, setRecord] = useState<TrainingRecord | null>(null);
  const [photos, setPhotos] = useState<MealPhoto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isNotFound, setIsNotFound] = useState(false);

  const fetchRecord = useCallback(async () => {
    const res = await fetch(`/api/records/${id}`);
    if (!res.ok) {
      setIsNotFound(true);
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

  async function removePhoto(photo: MealPhoto) {
    if (!confirm('この写真を削除しますか？')) return;

    const res = await fetch(
      `/api/photos?recordId=${id}&photoId=${encodeURIComponent(photo.photo_id)}&photoUrl=${encodeURIComponent(photo.photo_url)}`,
      { method: 'DELETE' }
    );

    if (res.ok) {
      setPhotos((prev) => prev.filter((p) => p.photo_id !== photo.photo_id));
    } else {
      alert('写真の削除に失敗しました。');
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/50">
        <p className="text-sm text-muted-foreground">読み込み中…</p>
      </div>
    );
  }

  if (isNotFound || !record) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-muted/50 px-4">
        <p className="text-sm text-destructive">
          記録が見つからないか、アクセス権限がありません。
        </p>
        <button
          onClick={() => router.replace('/calendar')}
          className="text-sm text-muted-foreground underline"
        >
          カレンダーへ戻る
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/50 pb-10">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4">
          <button
            onClick={() => router.back()}
            aria-label="戻る"
            className="rounded-md p-1.5 hover:bg-muted"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-lg font-bold">記録を編集する</h1>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6">
        <div className="rounded-xl border border-border bg-white p-5">
          <RecordForm
            mode="edit"
            record={record}
            existingPhotos={photos}
            onRemoveExistingPhoto={removePhoto}
          />
        </div>
      </main>
    </div>
  );
}
