import { NextResponse } from 'next/server';
import { coachAthleteRpcError } from '@/lib/api/coach-athlete-rpc-error';
import { requireAppUser } from '@/lib/api/require-app-user';
import { MOCK_MODE } from '@/lib/config';
import { createClient } from '@/lib/supabase/server';
import type { AthleteSearchResult } from '@/lib/types';

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get('q')?.trim() ?? '';

  if (query.length > 100) {
    return NextResponse.json(
      { error: '検索語は100文字以内で入力してください。' },
      { status: 400 }
    );
  }

  if (query.length < 2) {
    return NextResponse.json({ athletes: [] });
  }

  if (MOCK_MODE) {
    return NextResponse.json({ athletes: [], mock: true });
  }

  const supabase = createClient();
  const appUser = await requireAppUser(supabase);

  if (!appUser.ok) {
    return NextResponse.json(
      { error: appUser.message },
      { status: appUser.status }
    );
  }

  if (appUser.role !== 'coach') {
    return NextResponse.json(
      { error: '選手検索は指導者アカウントで利用できます。' },
      { status: 403 }
    );
  }

  const { data, error } = await supabase.rpc('search_athletes_by_name', {
    p_query: query,
  });

  if (error) {
    return coachAthleteRpcError(error, '選手の検索に失敗しました。');
  }

  return NextResponse.json({
    athletes: (data ?? []) as AthleteSearchResult[],
  });
}
