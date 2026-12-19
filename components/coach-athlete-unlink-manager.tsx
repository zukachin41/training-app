'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import type {
  CoachAthleteUnlinkRequest,
  UserRole,
} from '@/lib/types';

interface LinkedUser {
  other_user_id: string;
  other_name: string;
  other_email: string;
}

interface CoachAthleteUnlinkManagerProps {
  role: UserRole;
  showRecordLinks?: boolean;
}

function unlinkStatusLabel(status: CoachAthleteUnlinkRequest['status']) {
  switch (status) {
    case 'pending':
      return '承認待ち';
    case 'approved':
      return '解除済み';
    case 'rejected':
      return '拒否';
  }
}

export function CoachAthleteUnlinkManager({
  role,
  showRecordLinks = false,
}: CoachAthleteUnlinkManagerProps) {
  const router = useRouter();
  const [links, setLinks] = useState<LinkedUser[]>([]);
  const [requests, setRequests] = useState<CoachAthleteUnlinkRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMockMode, setIsMockMode] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoadError('');
    try {
      const response = await fetch('/api/coach-athlete-unlink-requests', {
        cache: 'no-store',
      });
      const data = await response.json();

      if (!response.ok) {
        setLoadError(data.error || '紐づけ情報を取得できませんでした。');
        return;
      }

      setLinks(data.links ?? []);
      setRequests(data.requests ?? []);
      setIsMockMode(Boolean(data.mock));
    } catch {
      setLoadError('紐づけ情報を取得できませんでした。通信状態をご確認ください。');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  async function createRequest(link: LinkedUser) {
    if (
      !window.confirm(
        `${link.other_name}さんに紐づけ解除を申請します。相手が承認するまでは記録の共有は続きます。`
      )
    ) {
      return;
    }

    setProcessingId(link.other_user_id);
    setActionMessage('');
    setActionError('');

    try {
      const response = await fetch('/api/coach-athlete-unlink-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ other_user_id: link.other_user_id }),
      });
      const data = await response.json();

      if (!response.ok) {
        setActionError(data.error || '解除を申請できませんでした。');
        return;
      }

      setActionMessage('解除を申請しました。相手の承認後に紐づけが解除されます。');
      await fetchData();
    } catch {
      setActionError('解除を申請できませんでした。通信状態をご確認ください。');
    } finally {
      setProcessingId(null);
    }
  }

  async function respondToRequest(
    requestItem: CoachAthleteUnlinkRequest,
    decision: 'approved' | 'rejected'
  ) {
    const confirmation =
      decision === 'approved'
        ? `${requestItem.other_name}さんとの紐づけを解除します。選手の記録や写真は削除されません。`
        : `${requestItem.other_name}さんからの解除申請を拒否します。`;
    if (!window.confirm(confirmation)) return;

    setProcessingId(requestItem.request_id);
    setActionMessage('');
    setActionError('');

    try {
      const response = await fetch('/api/coach-athlete-unlink-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_id: requestItem.request_id,
          decision,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setActionError(data.error || '解除申請を処理できませんでした。');
        return;
      }

      setActionMessage(
        decision === 'approved'
          ? '承認しました。紐づけが解除され、以後の記録共有は停止しました。'
          : '解除申請を拒否しました。紐づけは継続します。'
      );
      await fetchData();
    } catch {
      setActionError('解除申請を処理できませんでした。通信状態をご確認ください。');
    } finally {
      setProcessingId(null);
    }
  }

  const pendingRequestByUser = new Map(
    requests
      .filter((request) => request.status === 'pending')
      .map((request) => [request.other_user_id, request])
  );
  const visibleRequests = requests.filter(
    (request) => request.status !== 'approved'
  );

  return (
    <section className="rounded-xl border border-border bg-white p-5">
      <h2 className="mb-2 font-bold">紐づけ解除</h2>
      <p className="mb-4 text-sm text-muted-foreground">
        どちらかが申請し、相手が承認すると解除されます。承認待ちの間は記録の共有が続き、解除後も記録や写真は削除されません。
      </p>

      {isMockMode && (
        <p className="mb-3 rounded-md bg-muted p-3 text-sm text-muted-foreground">
          プレビュー表示のため、紐づけ解除の申請・応答はできません。
        </p>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">読み込み中…</p>
      ) : loadError ? (
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      ) : (
        <>
          <h3 className="mb-2 text-sm font-semibold">
            {role === 'coach' ? '担当選手' : '紐づいている指導者'}
          </h3>
          {links.length === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">
              現在、紐づいている相手はいません。
            </p>
          ) : (
            <ul className="space-y-2">
              {links.map((link) => {
                const pendingRequest = pendingRequestByUser.get(
                  link.other_user_id
                );
                return (
                  <li
                    key={link.other_user_id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3"
                  >
                    <div>
                      <p className="font-medium">{link.other_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {link.other_email}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {showRecordLinks && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            router.push(`/coach/athletes/${link.other_user_id}`)
                          }
                        >
                          記録を見る
                        </Button>
                      )}
                      {pendingRequest?.direction === 'sent' ? (
                        <span className="text-xs text-muted-foreground">
                          相手の承認待ち
                        </span>
                      ) : pendingRequest ? (
                        <span className="text-xs text-muted-foreground">
                          解除申請への応答待ち
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isMockMode || processingId !== null}
                          onClick={() => void createRequest(link)}
                        >
                          {processingId === link.other_user_id
                            ? '申請中…'
                            : '解除を申請'}
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <h3 className="mb-2 mt-5 text-sm font-semibold">解除申請</h3>
          {visibleRequests.length === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">
              解除申請はありません。
            </p>
          ) : (
            <ul className="space-y-3">
              {visibleRequests.map((requestItem) => (
                <li
                  key={requestItem.request_id}
                  className="rounded-lg border border-border p-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{requestItem.other_name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {requestItem.direction === 'sent'
                          ? 'あなたが申請'
                          : '相手からの申請'}
                        ・
                        {format(
                          new Date(requestItem.created_at),
                          'yyyy年M月d日',
                          { locale: ja }
                        )}
                      </p>
                    </div>
                    <span className="rounded-full bg-muted px-2.5 py-1 text-xs">
                      {unlinkStatusLabel(requestItem.status)}
                    </span>
                  </div>

                  {requestItem.status === 'pending' &&
                    requestItem.direction === 'received' && (
                      <div className="mt-3 flex gap-2">
                        <Button
                          size="sm"
                          disabled={isMockMode || processingId !== null}
                          onClick={() =>
                            void respondToRequest(requestItem, 'approved')
                          }
                        >
                          {processingId === requestItem.request_id
                            ? '処理中…'
                            : '承認して解除'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isMockMode || processingId !== null}
                          onClick={() =>
                            void respondToRequest(requestItem, 'rejected')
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
        </>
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
