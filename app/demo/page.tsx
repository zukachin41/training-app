import { CalendarView } from '@/components/calendar-view';
import { MOCK_ATHLETE } from '@/lib/mock-data';

export default function DemoPage() {
  return (
    <CalendarView
      userId={MOCK_ATHLETE.user_id}
      userName="デモ選手"
      userRole="athlete"
      demoMode
    />
  );
}
