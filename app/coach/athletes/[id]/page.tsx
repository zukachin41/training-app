'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { CalendarView } from '@/components/calendar-view';
import { useAuth } from '@/components/auth-provider';

interface AthleteInfo {
  athlete_id: string;
  name: string;
}

/**
 * 指導者用・選手カレンダー画面（/coach/athletes/[id]）。
 * 閲覧専用（記録入力ボタンなし）。
 */
export default function CoachAthleteCalendarPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const athleteId = params.id;
  const { user, isAuthLoading } = useAuth();
  const [athlete, setAthlete] = useState<AthleteInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (isAuthLoading || !user) return;
    if (user.role !== 'coach') {
      router.replace('/calendar');
      return;
    }

    async function fetchAthlete() {
      const res = await fetch('/api/coach/athletes');
      if (res.ok) {
        const data = await res.json();
        const found = (data.athletes ?? []).find(
          (a: AthleteInfo) => a.athlete_id === athleteId
        );
        setAthlete(found ?? null);
      }
      setIsLoading(false);
    }

    fetchAthlete();
  }, [isAuthLoading, user, athleteId, router]);

  if (isAuthLoading || isLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/50">
        <p className="text-sm text-muted-foreground">読み込み中…</p>
      </div>
    );
  }

  if (!athlete) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-muted/50 px-4">
        <p className="text-sm text-destructive">
          担当選手が見つからないか、アクセス権限がありません。
        </p>
        <button
          onClick={() => router.replace('/coach')}
          className="text-sm text-muted-foreground underline"
        >
          指導者ページへ戻る
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <CalendarView userId={athlete.athlete_id} userName={athlete.name} userRole="coach" />
      <button
        onClick={() => router.push('/coach')}
        aria-label="戻る"
        className="fixed left-4 top-4 z-50 rounded-full bg-white/90 p-2 shadow-md hover:bg-white"
      >
        <ArrowLeft className="h-5 w-5" />
      </button>
    </div>
  );
}
