'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { RecordForm } from '@/components/record-form';
import { Button } from '@/components/ui/button';

export default function NewRecordPage() {
  const router = useRouter();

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
          <h1 className="flex-1 text-lg font-bold">練習を記録する</h1>
          <span className="text-xs text-muted-foreground">下書き保存は下部ボタン</span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6">
        <div className="rounded-xl border border-border bg-white p-5">
          <RecordForm mode="new" />
        </div>
      </main>
    </div>
  );
}
