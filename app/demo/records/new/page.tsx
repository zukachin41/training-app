import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { DemoHeader } from '@/components/demo-header';
import { Button } from '@/components/ui/button';
import { RecordForm } from '@/components/record-form';

export default function DemoNewRecordPage() {
  return (
    <div className="min-h-screen bg-muted/50 pb-10">
      <DemoHeader audience="athlete" />

      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">
        <Button asChild variant="outline" size="sm">
          <Link href="/demo">
            <ArrowLeft className="mr-2 h-4 w-4" />
            デモカレンダーに戻る
          </Link>
        </Button>

        <section>
          <h1 className="text-xl font-bold">練習を記録する（デモ）</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            入力操作を試せますが、デモでは入力内容を保存・登録しません。
          </p>
        </section>

        <section className="rounded-xl border border-border bg-white p-5">
          <RecordForm mode="new" isDemoMode />
        </section>
      </main>
    </div>
  );
}
