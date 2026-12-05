import { redirect } from 'next/navigation';
import { CalendarView } from '@/components/calendar-view';
import { createClient } from '@/lib/supabase/server';
import { MOCK_MODE } from '@/lib/config';
import { MOCK_ATHLETE } from '@/lib/mock-data';

export const dynamic = 'force-dynamic';

export default async function CalendarPage() {
  if (MOCK_MODE) {
    return (
      <CalendarView
        userId={MOCK_ATHLETE.user_id}
        userName={MOCK_ATHLETE.name}
        userRole={MOCK_ATHLETE.role}
        showAthleteActions
      />
    );
  }

  const supabase = createClient();

 const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  
  if (!user) redirect('/login');

  const { data: profile, error: profileError } = await supabase
    .from('users')
    .select('user_id, name, email, role')
    .eq('user_id', user.id)
    .maybeSingle();


  if (!profile) redirect('/login');

  if (profile.role === 'coach') redirect('/coach');

  return (
    <CalendarView
      userId={profile.user_id}
      userName={profile.name}
      userRole={profile.role}
      showAthleteActions
    />
  );
}
