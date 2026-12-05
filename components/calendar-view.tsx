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
  isSameMonth,
  isSameDay,
  parseISO,
} from 'date-fns';
import { ja } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { AppHeader } from '@/components/app-header';
import type { TrainingRecord } from '@/lib/types';

const WEEKDAYS = ['月', '火', '水', '木', '金', '土', '日'];

interface CalendarViewProps {
  userId: string;
  userName: string;
  userRole: 'athlete' | 'coach';
  /** 選手の画面（記録入力ボタン等）を表示するか */
  showAthleteActions?: boolean;
}

export function CalendarView({
  userId,
  userName,
  userRole,
  showAthleteActions = false,
}: CalendarViewProps) {
  const router = useRouter();
  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const [records, setRecords] = useState<TrainingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    setError('');
    // 表示月の前後1週間を含めて取得（週間集計を正しく出すため）
    const from = format(startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 }), 'yyyy-MM-dd');
    const to = format(endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 }), 'yyyy-MM-dd');

    const res = await fetch(
      `/api/records?userId=${userId}&from=${from}&to=${to}`
    );

    if (!res.ok) {
      setError('記録の取得に失敗しました。');
      setRecords([]);
      setLoading(false);
      return;
    }

    const data = await res.json();
    setRecords(data.records ?? []);
    setLoading(false);
  }, [userId, currentMonth]);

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
    const now = new Date();
    const start = startOfWeek(now, { weekStartsOn: 1 });
    const end = endOfWeek(now, { weekStartsOn: 1 });
    return records
      .filter((r) => {
        const d = parseISO(r.record_date);
        return d >= start && d <= end;
      })
      .reduce((sum, r) => sum + Number(r.running_distance ?? 0), 0);
  }, [records]);

  const monthDistance = useMemo(() => {
    return records
      .filter((r) => isSameMonth(parseISO(r.record_date), currentMonth))
      .reduce((sum, r) => sum + Number(r.running_distance ?? 0), 0);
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

  const today = new Date();

  return (
    <div className="min-h-screen bg-muted/50 pb-20 md:pb-8">
      <AppHeader user={{ user_id: userId, name: userName, email: '', role: userRole }} />

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
        {/* 走行距離集計 */}
        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-border bg-white p-4">
            <p className="text-xs text-muted-foreground">今週の総走行距離</p>
            <p className="mt-1 text-2xl font-bold">
              {weekDistance.toFixed(1)}
              <span className="ml-1 text-sm font-normal text-muted-foreground">km</span>
            </p>
          </div>
          <div className="rounded-xl border border-border bg-white p-4">
            <p className="text-xs text-muted-foreground">
              {monthLabel}の総走行距離
            </p>
            <p className="mt-1 text-2xl font-bold">
              {monthDistance.toFixed(1)}
              <span className="ml-1 text-sm font-normal text-muted-foreground">km</span>
            </p>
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

          {loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              読み込み中…
            </p>
          ) : error ? (
            <p className="py-8 text-center text-sm text-destructive">{error}</p>
          ) : (
            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAYS.map((w) => (
                <div key={w} className="pb-2 text-xs text-muted-foreground">
                  {w}
                </div>
              ))}

              {days.map((day) => {
                const key = format(day, 'yyyy-MM-dd');
                const record = recordByDate.get(key);
                const inMonth = isSameMonth(day, currentMonth);
                const isToday = isSameDay(day, today);

                return (
                  <button
                    key={key}
                    onClick={() => router.push(`/records/${record?.record_id ?? key}`)}
                    disabled={!record}
                    className={`flex min-h-16 flex-col items-center justify-start rounded-lg px-1 py-1.5 text-sm transition-colors ${
                      record
                        ? 'cursor-pointer bg-violet-50 hover:bg-violet-100'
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
                        {Number(record.running_distance ?? 0).toFixed(1)}km
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* 記録入力エリア（選手のみ） */}
        {showAthleteActions && (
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
      </main>
    </div>
  );
}
