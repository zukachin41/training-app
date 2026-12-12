'use client';

import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import type { CoachAthleteRequest, UserRole } from '@/lib/types';

interface CoachAthleteRequestsProps {
  role: UserRole;
  refreshToken?: number;
}

function statusLabel(status: CoachAthleteRequest['status']) {
  switch (status) {
    case 'pending':
      return '承認待ち';
    case 'approved':
      return '承認済み';
    case 'rejected':
      return '拒否';
    case 'cancelled':
      return '取消済み';
  }
}

export function CoachAthleteRequests({
  role,
  refreshToken = 0,
}: CoachAthleteRequestsProps) {
  const [requests, setRequests] = useState<CoachAthleteRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchRequests = useCallback(async () => {
    setLoadError('');
    try {
      const response = await fetch('/api/coach/athlete-requests', {
        cache: 'no-store',
      });
      const data = await response.json();

      if (!response.ok) {
        setLoadError(data.error || '申請一覧を取得できませんでした。');
        return;
      }

      setRequests(data.requests ?? []);
    } catch {
      setLoadError('申請一覧を取得できませんでした。通信状態をご確認ください。');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchRequests();
  }, [fetchRequests, refreshToken]);

  async function respondToRequest(
    requestId: string,
    decision: 'approved' | 'rejected'
  ) {
    setProcessingId(requestId);
    setActionMessage('');
    setActionError('');

    try {
      const response = await fetch('/api/coach/athlete-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id: requestId, decision }),
      });
      const data = await response.json();

      if (!response.ok) {
        setActionError(data.error || '申請を処理できませんでした。');
        return;
      }

      setActionMessage(
        decision === 'approved'
          ? '申請を承認しました。指導者と記録が共有されます。'
          : '申請を拒否しました。記録は共有されません。'
      );
      await fetchRequests();
    } catch {
      setActionError('申請を処理できませんでした。通信状態をご確認ください。');
    } finally {
      setProcessingId(null);
    }
  }

  const visibleRequests = requests.filter((request) =>
    role === 'coach'
      ? request.direction === 'sent'
      : request.direction === 'received'
  );

  return (
    <section className="rounded-xl border border-border bg-white p-5">
      <h2 className="mb-3 font-bold">
        {role === 'coach' ? '送信した紐づけ申請' : '指導者からの紐づけ申請'}
      </h2>

      {role === 'athlete' && (
        <p className="mb-3 text-sm text-muted-foreground">
          承認するまでは、指導者はあなたの記録を見ることができません。申請はこの画面に表示され、メール通知はありません。
        </p>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">読み込み中…</p>
      ) : loadError ? (
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      ) : visibleRequests.length === 0 ? (
        <p className="py-3 text-center text-sm text-muted-foreground">
          {role === 'coach'
            ? '送信した申請はありません。'
            : '新しい申請はありません。'}
        </p>
      ) : (
        <ul className="space-y-3">
          {visibleRequests.map((request) => (
            <li
              key={request.request_id}
              className="rounded-lg border border-border p-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{request.other_name}</p>
                  {role === 'athlete' && request.other_email && (
                    <p className="text-xs text-muted-foreground">
                      {request.other_email}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground">
                    申請日：
                    {format(new Date(request.created_at), 'yyyy年M月d日', {
                      locale: ja,
                    })}
                  </p>
                </div>
                <span className="rounded-full bg-muted px-2.5 py-1 text-xs">
                  {statusLabel(request.status)}
                </span>
              </div>

              {role === 'athlete' && request.status === 'pending' && (
                <div className="mt-3 flex gap-2">
                  <Button
                    size="sm"
                    disabled={processingId !== null}
                    onClick={() =>
                      respondToRequest(request.request_id, 'approved')
                    }
                  >
                    {processingId === request.request_id ? '処理中…' : '承認'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={processingId !== null}
                    onClick={() =>
                      respondToRequest(request.request_id, 'rejected')
                    }
                  >
                    拒否
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {actionMessage && (
        <p role="status" className="mt-3 text-sm text-muted-foreground">
          {actionMessage}
        </p>
      )}
      {actionError && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {actionError}
        </p>
      )}
    </section>
  );
}
