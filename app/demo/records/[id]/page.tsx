import Link from 'next/link';
import { notFound } from 'next/navigation';
import { format, parseISO } from 'date-fns';
import { ja } from 'date-fns/locale';
import { DemoHeader } from '@/components/demo-header';
import { Button } from '@/components/ui/button';
import { findMockRecord } from '@/lib/mock-data';

export default function DemoRecordPage({
  params,
}: {
  params: { id: string };
}) {
  const record = findMockRecord(params.id);

  if (!record) notFound();

  return (
    <div className="min-h-screen bg-muted/50 pb-10">
      <DemoHeader />

      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">
        <Button asChild variant="outline" size="sm">
          <Link href="/demo">デモカレンダーに戻る</Link>
        </Button>

        <section className="rounded-xl border border-violet-200 bg-violet-50 p-4">
          <p className="font-medium text-violet-900">ゲスト用デモ</p>
          <p className="mt-1 text-sm text-violet-800">
            以下は画面確認用のサンプル記録です。実在する利用者の記録ではありません。
          </p>
        </section>

        <section className="rounded-xl border border-border bg-white p-5">
          <h1 className="text-xl font-bold">
            {format(parseISO(record.record_date), 'yyyy年M月d日（E）', {
              locale: ja,
            })}
          </h1>

          <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">走行距離</dt>
              <dd className="mt-1 font-medium">
                {record.running_distance != null
                  ? `${Number(record.running_distance).toFixed(1)} km`
                  : '未入力'}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">睡眠時間</dt>
              <dd className="mt-1 font-medium">
                {record.sleep_hours != null
                  ? `${record.sleep_hours} 時間`
                  : '未記録'}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">体調</dt>
              <dd className="mt-1 font-medium">
                {record.condition ?? '未記録'}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">疲労度</dt>
              <dd className="mt-1 font-medium">
                {record.fatigue_level != null
                  ? `${record.fatigue_level} / 5`
                  : '未記録'}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-sm text-muted-foreground">練習内容</dt>
              <dd className="mt-1 whitespace-pre-wrap font-medium">
                {record.training_content ?? '未記録'}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-sm text-muted-foreground">気分・振り返り</dt>
              <dd className="mt-1 whitespace-pre-wrap font-medium">
                {record.feelings ?? '未記録'}
              </dd>
            </div>
          </dl>
        </section>

        <p className="text-center text-sm text-muted-foreground">
          記録を保存するには
          <Link href="/signup" className="mx-1 underline hover:text-foreground">
            新規登録
          </Link>
          してください。
        </p>
      </main>
    </div>
  );
}
