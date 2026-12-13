'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { DemoHeader } from '@/components/demo-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MOCK_ATHLETE } from '@/lib/mock-data';

const DEMO_ATHLETE_CANDIDATES = ['山本 莉子', '伊藤 翔太', '中村 美咲'];

type DemoRequest = {
  request_id: string;
  athlete_name: string;
  status: 'pending' | 'approved' | 'rejected';
};

type VisibleDemoRequest = DemoRequest & {
  status: 'pending' | 'rejected';
};

function isVisibleRequest(request: DemoRequest): request is VisibleDemoRequest {
  return request.status === 'pending' || request.status === 'rejected';
}

const INITIAL_DEMO_REQUESTS: DemoRequest[] = [
  {
    request_id: 'demo-request-pending',
    athlete_name: '佐藤 花子',
    status: 'pending',
  },
  {
    request_id: 'demo-request-rejected',
    athlete_name: '高橋 健太',
    status: 'rejected',
  },
  {
    request_id: 'demo-request-approved',
    athlete_name: '鈴木 美咲',
    status: 'approved',
  },
];

export default function CoachDemoPage() {
  const [searchText, setSearchText] = useState('');
  const [selectedAthlete, setSelectedAthlete] = useState<string | null>(null);
  const [availableCandidates, setAvailableCandidates] = useState(
    DEMO_ATHLETE_CANDIDATES
  );
  const [requests, setRequests] = useState(INITIAL_DEMO_REQUESTS);
  const [feedback, setFeedback] = useState('');

  const query = searchText.trim();
  const hasSearchQuery = query.length > 0 && selectedAthlete === null;
  const matchingCandidates = hasSearchQuery
    ? availableCandidates.filter((name) => name.includes(query))
    : [];
  const visibleRequests = requests.filter(isVisibleRequest);
  const canSubmitRequest = selectedAthlete !== null;

  function handleSubmitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedAthlete) {
      setFeedback('候補一覧から選手を選択してください。');
      return;
    }

    setRequests((currentRequests) => [
      {
        request_id: `demo-request-${Date.now()}`,
        athlete_name: selectedAthlete,
        status: 'pending',
      },
      ...currentRequests,
    ]);
    setFeedback(`${selectedAthlete}さんへの申請を送信しました（デモ）。`);
    setAvailableCandidates((currentCandidates) =>
      currentCandidates.filter((name) => name !== selectedAthlete)
    );
    setSearchText('');
    setSelectedAthlete(null);
  }

  return (
    <div className="min-h-screen bg-muted/50 pb-10">
      <DemoHeader audience="coach" />

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
        <section>
          <h1 className="text-2xl font-bold">指導者ページ（デモ）</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            担当選手の記録を確認する画面のサンプルです。
          </p>
        </section>

        <section className="rounded-xl border border-violet-200 bg-violet-50 p-4">
          <p className="font-medium text-violet-900">ゲスト用デモ画面</p>
          <p className="mt-1 text-sm text-violet-800">
            以下は架空の選手とサンプル記録です。申請はデモ画面内だけで行われ、実際の選手やデータベースには送信・保存されません。
          </p>
        </section>

        <section className="rounded-xl border border-border bg-white p-5">
          <h2 className="mb-3 font-bold">担当選手一覧</h2>
          <div className="flex flex-col gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">デモ選手</p>
              <p className="mt-1 text-xs text-muted-foreground">
                練習記録のサンプルを閲覧できます
              </p>
            </div>
            <Button asChild variant="outline">
              <Link href={`/demo/coach/athletes/${MOCK_ATHLETE.user_id}`}>
                記録を見る
              </Link>
            </Button>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-white p-5">
          <h2 className="mb-2 font-bold">選手に紐づけ申請を送る</h2>
          <p className="mb-3 text-sm text-muted-foreground">
            架空の選手を検索して申請を送る操作を試せます。送信内容は画面を離れると保持されません。
          </p>

          <form onSubmit={handleSubmitRequest} className="space-y-3">
            <div className="relative">
              <label htmlFor="demo-athlete-search" className="sr-only">
                デモ選手名で検索
              </label>
              <Input
                id="demo-athlete-search"
                type="search"
                value={searchText}
                onChange={(event) => {
                  setSearchText(event.target.value);
                  setSelectedAthlete(null);
                  setFeedback('');
                }}
                placeholder="選手の名前を入力"
                autoComplete="off"
              />
              {matchingCandidates.length > 0 && (
                <ul className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-md border border-border bg-white p-1 shadow-lg">
                  {matchingCandidates.map((name) => (
                    <li key={name}>
                      <button
                        type="button"
                        className="w-full rounded px-3 py-2 text-left text-sm hover:bg-muted"
                        onClick={() => {
                          setSelectedAthlete(name);
                          setSearchText(name);
                        }}
                      >
                        {name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {hasSearchQuery && matchingCandidates.length === 0 && (
                <p className="mt-2 text-sm text-muted-foreground">
                  該当するデモ選手が見つかりません。
                </p>
              )}
            </div>

            {selectedAthlete && (
              <p className="text-sm">
                選択中：<span className="font-medium">{selectedAthlete}</span>
              </p>
            )}
            <Button type="submit" disabled={!canSubmitRequest}>
              この選手に申請する
            </Button>
          </form>

          {feedback && (
            <p role="status" className="mt-3 text-sm text-muted-foreground">
              {feedback}
            </p>
          )}
        </section>

        <section className="rounded-xl border border-border bg-white p-5">
          <h2 className="mb-3 font-bold">送信した紐づけ申請</h2>
          {visibleRequests.length === 0 ? (
            <p className="py-3 text-center text-sm text-muted-foreground">
              送信した申請はありません。
            </p>
          ) : (
            <ul className="space-y-3">
              {visibleRequests.map((request) => (
                <li
                  key={request.request_id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
                >
                  <p className="font-medium">{request.athlete_name}</p>
                  <span className="rounded-full bg-muted px-2.5 py-1 text-xs">
                    {request.status === 'pending' ? '承認待ち' : '拒否'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
