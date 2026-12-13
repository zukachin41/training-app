import Link from 'next/link';
import { notFound } from 'next/navigation';
import { format, parseISO } from 'date-fns';
import { ja } from 'date-fns/locale';
import { Camera, Plus } from 'lucide-react';
import { DemoHeader } from '@/components/demo-header';
import { Button } from '@/components/ui/button';
import { FATIGUE_LEVELS } from '@/lib/constants';
import { findMockRecord } from '@/lib/mock-data';

export default function DemoRecordPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams?: { audience?: string };
}) {
  const record = findMockRecord(params.id);
  const isCoachDemo = searchParams?.audience === 'coach';

  if (!record) notFound();

  const fatigueLabel =
    FATIGUE_LEVELS.find((level) => level.value === record.fatigue_level)?.label ??
    '未記録';

  return (
    <div className="min-h-screen bg-muted/50 pb-10">
      <DemoHeader audience={isCoachDemo ? 'coach' : 'athlete'} />

      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">
        <Button asChild variant="outline" size="sm">
          <Link
            href={
              isCoachDemo
                ? `/demo/coach/athletes/${record.user_id}`
                : '/demo'
            }
          >
            {isCoachDemo
              ? '選手のカレンダーに戻る'
              : 'デモカレンダーに戻る'}
          </Link>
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
              <dd className="mt-1 font-medium">{fatigueLabel}</dd>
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

        <section className="rounded-xl border border-border bg-white p-5">
          <h2 className="font-bold">食事写真</h2>
          <div
            className="mt-3 flex min-h-36 flex-col items-center justify-center rounded-lg border-2 border-dashed border-violet-200 bg-violet-50/50 px-4 py-6 text-center"
            aria-label="食事写真を追加できることを示すデモ表示"
          >
            <span className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-violet-100 text-violet-700">
              <Camera aria-hidden="true" className="h-6 w-6" />
              <Plus aria-hidden="true" className="-ml-2 mt-4 h-4 w-4 rounded-full bg-white" />
            </span>
            <p className="font-medium">食事写真を記録に追加できます</p>
            <p className="mt-1 text-sm text-muted-foreground">
              実際の画面では写真を選んでアップロードできます
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              デモでは画像の表示・アップロードは行いません
            </p>
          </div>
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
