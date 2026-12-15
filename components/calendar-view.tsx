'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addMonths,
  format,
  startOfDay,
  isSameMonth,
  isSameDay,
  parseISO,
} from 'date-fns';
import { ja } from 'date-fns/locale';
import { CoachAthleteRequests } from '@/components/coach-athlete-requests';
import { CoachAthleteUnlinkManager } from '@/components/coach-athlete-unlink-manager';
import { Button } from '@/components/ui/button';
import { AppHeader } from '@/components/app-header';
import { DemoHeader } from '@/components/demo-header';
import { MOCK_RECORDS } from '@/lib/mock-data';
import type { TrainingRecord } from '@/lib/types';

const WEEKDAYS = ['月', '火', '水', '木', '金', '土', '日'];

interface CalendarViewProps {
  userId: string;
  userName: string;
  userRole: 'athlete' | 'coach';
  /** 選手の画面（記録入力ボタン等）を表示するか */
  canManageRecords?: boolean;
  /** サンプルデータのみを表示する未ログインデモ */
  isDemoMode?: boolean;
  /** デモ利用者の画面種別 */
  demoAudience?: 'athlete' | 'coach';
}

export function CalendarView({
  userId,
  userName,
  userRole,
  canManageRecords = false,
  isDemoMode = false,
  demoAudience = 'athlete',
}: CalendarViewProps) {
  const router = useRouter();
  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const [records, setRecords] = useState<TrainingRecord[]>([]);
  const [weekRecords, setWeekRecords] = useState<TrainingRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchRecords = useCallback(async () => {
    setIsLoading(true);
    setError('');
    // 表示月の前後1週間を含めて取得（週間集計を正しく出すため）
    const from = format(startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 }), 'yyyy-MM-dd');
    const to = format(endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 }), 'yyyy-MM-dd');
    const now = new Date();
    const weekFrom = format(startOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd');
    const weekTo = format(endOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd');

    if (isDemoMode) {
      const demoRecords = MOCK_RECORDS.filter(
        (record) => record.user_id === userId
      );
      setRecords(
        demoRecords.filter(
          (record) => record.record_date >= from && record.record_date <= to
        )
      );
      setWeekRecords(
        demoRecords.filter(
          (record) =>
            record.record_date >= weekFrom && record.record_date <= weekTo
        )
      );
      setIsLoading(false);
      return;
    }

    const [monthRes, weekRes] = await Promise.all([
      fetch(`/api/records?userId=${userId}&from=${from}&to=${to}`),
      fetch(`/api/records?userId=${userId}&from=${weekFrom}&to=${weekTo}`),
    ]);

    if (!monthRes.ok || !weekRes.ok) {
      setError('記録の取得に失敗しました。');
      setRecords([]);
      setWeekRecords([]);
      setIsLoading(false);
      return;
    }

    const [monthData, weekData] = await Promise.all([
      monthRes.json(),
      weekRes.json(),
    ]);
    setRecords(monthData.records ?? []);
    setWeekRecords(weekData.records ?? []);
    setIsLoading(false);
  }, [userId, currentMonth, isDemoMode]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const recordByDate = useMemo(() => {
    const map = new Map<string, TrainingRecord>();
    for (const r of records) {
      map.set(r.record_date, r);
    }
    return map;
  }, [records]);

  const weekDistance = useMemo(() => {
    const enteredDistances = weekRecords.filter((r) => r.running_distance != null);

    return {
      total: enteredDistances.reduce(
        (sum, r) => sum + Number(r.running_distance),
        0
      ),
      recordCount: weekRecords.length,
      missingCount: weekRecords.length - enteredDistances.length,
      hasEnteredDistance: enteredDistances.length > 0,
    };
  }, [weekRecords]);

  const monthDistance = useMemo(() => {
    const monthRecords = records.filter((r) =>
      isSameMonth(parseISO(r.record_date), currentMonth)
    );
    const enteredDistances = monthRecords.filter((r) => r.running_distance != null);

    return {
      total: enteredDistances.reduce(
        (sum, r) => sum + Number(r.running_distance),
        0
      ),
      recordCount: monthRecords.length,
      missingCount: monthRecords.length - enteredDistances.length,
      hasEnteredDistance: enteredDistances.length > 0,
    };
  }, [records, currentMonth]);

  const monthLabel = format(currentMonth, 'yyyy年M月', { locale: ja });

  // カレンダーのセル（月曜始まり6週分）を生成
  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 });
    const list: Date[] = [];
    let d = start;
    while (d <= end) {
      list.push(d);
      d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    }
    return list;
  }, [currentMonth]);

  const weeks = useMemo(() => {
    const list: Date[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      list.push(days.slice(i, i + 7));
    }
    return list;
  }, [days]);

  const today = new Date();

  return (
    <div className="min-h-screen bg-muted/50 pb-20 md:pb-8">
      {isDemoMode ? (
        <DemoHeader audience={demoAudience} />
      ) : (
        <AppHeader
          user={{ user_id: userId, name: userName, email: '', role: userRole }}
        />
      )}

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
        {isDemoMode && (
          <section className="rounded-xl border border-violet-200 bg-violet-50 p-4">
            <p className="font-medium text-violet-900">
              {demoAudience === 'coach'
                ? '指導者用ゲストデモ'
                : '選手用ゲストデモ画面'}
            </p>
            <p className="mt-1 text-sm text-violet-800">
              {demoAudience === 'coach'
                ? '架空の選手のサンプル記録を閲覧できます。実際の選手情報には接続せず、記録の編集もできません。'
                : 'ここに表示されるのはサンプルデータです。記録の登録・編集はできません。'}
            </p>
          </section>
        )}

        {userRole === 'athlete' && (canManageRecords || isDemoMode) && (
          <CoachAthleteRequests role="athlete" isDemoMode={isDemoMode} />
        )}
        {userRole === 'athlete' && canManageRecords && !isDemoMode && (
          <CoachAthleteUnlinkManager role="athlete" />
        )}

        {/* 走行距離集計 */}
        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-border bg-white p-4">
            <p className="text-xs text-muted-foreground">今週の総走行距離</p>
            <p className="mt-1 text-2xl font-bold">
              {weekDistance.hasEnteredDistance ? (
                <>
                  {weekDistance.total.toFixed(1)}
                  <span className="ml-1 text-sm font-normal text-muted-foreground">km</span>
                </>
              ) : weekDistance.recordCount > 0 ? (
                '未入力'
              ) : (
                '—'
              )}
            </p>
            {weekDistance.missingCount > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">
                距離未入力 {weekDistance.missingCount}件
              </p>
            )}
          </div>
          <div className="rounded-xl border border-border bg-white p-4">
            <p className="text-xs text-muted-foreground">
              {monthLabel}の総走行距離
            </p>
            <p className="mt-1 text-2xl font-bold">
              {monthDistance.hasEnteredDistance ? (
                <>
                  {monthDistance.total.toFixed(1)}
                  <span className="ml-1 text-sm font-normal text-muted-foreground">km</span>
                </>
              ) : monthDistance.recordCount > 0 ? (
                '未入力'
              ) : (
                '—'
              )}
            </p>
            {monthDistance.missingCount > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">
                距離未入力 {monthDistance.missingCount}件
              </p>
            )}
          </div>
        </section>

        {/* カレンダー */}
        <section className="rounded-xl border border-border bg-white p-4">
          <div className="mb-4 flex items-center justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentMonth((m) => addMonths(m, -1))}
            >
              前月
            </Button>
            <h2 className="text-lg font-bold">{monthLabel}</h2>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
            >
              翌月
            </Button>
          </div>
          {canManageRecords && (
            <p className="mb-3 text-xs text-muted-foreground">
              記録のない過去日を選ぶと、その日の練習を追加できます。
            </p>
          )}

          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              読み込み中…
            </p>
          ) : error ? (
            <p className="py-8 text-center text-sm text-destructive">{error}</p>
          ) : (
            <div className="space-y-1">
              <div className="grid grid-cols-7 gap-1 text-center">
                {WEEKDAYS.map((w) => (
                  <div key={w} className="pb-2 text-xs text-muted-foreground">
                    {w}
                  </div>
                ))}
              </div>
              {weeks.map((week) => {
                const weekStart = format(week[0], 'yyyy-MM-dd');
                const weekEnd = format(week[6], 'yyyy-MM-dd');
                const weekRecordEntries = records.filter(
                  (record) =>
                    record.record_date >= weekStart &&
                    record.record_date <= weekEnd
                );
                const enteredDistances = weekRecordEntries.filter(
                  (record) => record.running_distance != null
                );
                const weeklyTotal = enteredDistances.reduce(
                  (sum, record) => sum + Number(record.running_distance),
                  0
                );
                const missingDistanceCount =
                  weekRecordEntries.length - enteredDistances.length;

                return (
                  <div key={weekStart}>
                    <div className="grid grid-cols-7 gap-1 text-center">
                      {week.map((day) => {
                        const key = format(day, 'yyyy-MM-dd');
                        const record = recordByDate.get(key);
                        const inMonth = isSameMonth(day, currentMonth);
                        const isToday = isSameDay(day, today);
                        const canAddRecord =
                          !isDemoMode &&
                          canManageRecords &&
                          inMonth &&
                          day <= startOfDay(today);

                        return (
                          <button
                            key={key}
                            onClick={() =>
                              router.push(
                                record
                                  ? isDemoMode
                                    ? `/demo/records/${record.record_id}${
                                        demoAudience === 'coach'
                                          ? '?audience=coach'
                                          : ''
                                      }`
                                    : `/records/${record.record_id}`
                                  : `/records/new?date=${key}`
                              )
                            }
                            disabled={!record && !canAddRecord}
                            aria-label={
                              record
                                ? `${key}の記録を見る`
                                : canAddRecord
                                  ? `${key}の記録を追加する`
                                  : key
                            }
                            className={`flex min-h-16 flex-col items-center justify-start rounded-lg px-1 py-1.5 text-sm transition-colors ${
                              record
                                ? 'cursor-pointer bg-violet-50 hover:bg-violet-100'
                                : canAddRecord
                                  ? 'cursor-pointer hover:bg-violet-50'
                                  : 'cursor-default'
                            } ${!inMonth ? 'text-muted-foreground/40' : ''} ${
                              isToday ? 'ring-1 ring-violet-400' : ''
                            }`}
                          >
                            <span
                              className={`${
                                isToday
                                  ? 'flex h-6 w-6 items-center justify-center rounded-full bg-violet-500 font-medium text-white'
                                  : ''
                              }`}
                            >
                              {format(day, 'd')}
                            </span>
                            {record && (
                              <span className="mt-0.5 text-[10px] leading-tight text-violet-700">
                                {record.running_distance != null
                                  ? `${Number(record.running_distance).toFixed(1)}km`
                                  : '未入力'}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <p className="px-1 pb-1 text-right text-xs text-muted-foreground">
                      週合計：
                      {enteredDistances.length > 0
                        ? ` ${weeklyTotal.toFixed(1)} km`
                        : weekRecordEntries.length > 0
                          ? ' 未入力'
                          : ' —'}
                      {missingDistanceCount > 0 &&
                        `（距離未入力 ${missingDistanceCount}件）`}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 記録入力エリア（選手のみ） */}
        {canManageRecords && !isDemoMode && (
          <section className="rounded-xl border border-border bg-white p-4">
            <h2 className="mb-3 font-bold">記録入力</h2>
            <Button
              onClick={() => router.push('/records/new')}
              className="w-full bg-violet-500 text-white hover:bg-violet-600"
            >
              今日の練習を記録する
            </Button>
          </section>
        )}
        {isDemoMode && demoAudience === 'athlete' && (
          <section className="rounded-xl border border-border bg-white p-4">
            <h2 className="mb-2 font-bold">記録入力</h2>
            <p className="mb-3 text-sm text-muted-foreground">
              入力画面を試せます。デモでは記録を保存できません。
            </p>
            <Button
              onClick={() => router.push('/demo/records/new')}
              className="w-full bg-violet-500 text-white hover:bg-violet-600"
            >
              今日の練習を記録する
            </Button>
          </section>
        )}
      </main>
    </div>
  );
}
