import { NextResponse } from 'next/server';
import { coachAthleteRpcError } from '@/lib/api/coach-athlete-rpc-error';
import { requireAppUser } from '@/lib/api/require-app-user';
import { MOCK_MODE } from '@/lib/config';
import { MOCK_ATHLETE } from '@/lib/mock-data';
import { createClient } from '@/lib/supabase/server';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 承認済みの担当選手一覧を取得する。 */
export async function GET() {
  if (MOCK_MODE) {
    return NextResponse.json({
      athletes: [
        {
          id: 'mock-link-1',
          athlete_id: MOCK_ATHLETE.user_id,
          name: MOCK_ATHLETE.name,
          email: MOCK_ATHLETE.email,
        },
      ],
      mock: true,
    });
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
      { error: '担当選手一覧は指導者アカウントで利用できます。' },
      { status: 403 }
    );
  }

  const { data, error } = await supabase
    .from('coach_athletes')
    .select('id, athlete_id, athlete:users!coach_athletes_athlete_id_fkey(name, email)')
    .eq('coach_id', appUser.userId);

  if (error) {
    console.error('Failed to fetch linked athletes.', error);
    return NextResponse.json(
      { error: '担当選手の取得に失敗しました。' },
      { status: 500 }
    );
  }

  const athletes = (data ?? []).map((row) => {
    const profile = row.athlete as unknown as {
      name: string;
      email: string;
    } | null;
    return {
      id: row.id,
      athlete_id: row.athlete_id,
      name: profile?.name ?? '（名前未設定）',
      email: profile?.email ?? '',
    };
  });

  return NextResponse.json({ athletes });
}

/** 選手に紐づけ申請を送る。 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: '送信内容を読み取れませんでした。' },
      { status: 400 }
    );
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json(
      { error: '申請する選手を選択してください。' },
      { status: 400 }
    );
  }

  const athleteId = (body as { athlete_id?: unknown }).athlete_id;
  if (typeof athleteId !== 'string' || !UUID_PATTERN.test(athleteId)) {
    return NextResponse.json(
      { error: '申請する選手を一覧から選択してください。' },
      { status: 400 }
    );
  }

  if (MOCK_MODE) {
    return NextResponse.json({
      success: true,
      request_id: `mock-request-${Date.now()}`,
      mock: true,
    });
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
      { error: '申請を送信できるのは指導者アカウントです。' },
      { status: 403 }
    );
  }

  const { data, error } = await supabase.rpc(
    'create_coach_athlete_request',
    { p_athlete_id: athleteId }
  );

  if (error) {
    return coachAthleteRpcError(error, '紐づけ申請を送信できませんでした。');
  }

  return NextResponse.json({ success: true, request_id: data });
}
