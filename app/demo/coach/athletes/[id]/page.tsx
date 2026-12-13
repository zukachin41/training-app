import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CalendarView } from '@/components/calendar-view';
import { Button } from '@/components/ui/button';
import { MOCK_ATHLETE } from '@/lib/mock-data';

export default function CoachDemoAthletePage({
  params,
}: {
  params: { id: string };
}) {
  if (params.id !== MOCK_ATHLETE.user_id) notFound();

  return (
    <div>
      <div className="mx-auto max-w-3xl px-4 pt-4">
        <Button asChild variant="outline" size="sm">
          <Link href="/demo/coach">指導者デモページに戻る</Link>
        </Button>
      </div>
      <CalendarView
        userId={MOCK_ATHLETE.user_id}
        userName="デモ選手"
        userRole="coach"
        isDemoMode
        demoAudience="coach"
      />
    </div>
  );
}
