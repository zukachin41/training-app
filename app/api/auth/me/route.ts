import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { MOCK_MODE } from '@/lib/config';
import { MOCK_ATHLETE } from '@/lib/mock-data';

export async function GET() {
  if (MOCK_MODE) {
    return NextResponse.json({ user: MOCK_ATHLETE, mock: true });
  }

  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ user: null }, { status: 200 });
  }

  const { data: profile } = await supabase
    .from('users')
    .select('user_id, name, email, role')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!profile) {
    return NextResponse.json({ user: null }, { status: 200 });
  }

  return NextResponse.json({ user: profile });
}