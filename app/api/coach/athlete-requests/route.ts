import { NextResponse } from 'next/server';
import { coachAthleteRpcError } from '@/lib/api/coach-athlete-rpc-error';
import { requireAppUser } from '@/lib/api/require-app-user';
import { MOCK_MODE } from '@/lib/config';
import { createClient } from '@/lib/supabase/server';
import type { CoachAthleteRequest } from '@/lib/types';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 現在の利用者に関係する申請一覧を取得する。 */
export async function GET() {
  if (MOCK_MODE) {
    return NextResponse.json({ requests: [], mock: true });
  }

  const supabase = createClient();
  const appUser = await requireAppUser(supabase);

  if (!appUser.ok) {
    return NextResponse.json(
      { error: appUser.message },
      { status: appUser.status }
    );
  }

  const { data, error } = await supabase.rpc(
    'get_my_coach_athlete_requests'
  );

  if (error) {
    return coachAthleteRpcError(error, '申請一覧を取得できませんでした。');
  }

  return NextResponse.json({
    requests: (data ?? []) as CoachAthleteRequest[],
  });
}

/** 選手が受け取った申請を承認または拒否する。 */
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
      { error: '申請内容を指定してください。' },
      { status: 400 }
    );
  }

  const payload = body as {
    request_id?: unknown;
    decision?: unknown;
  };
  if (
    typeof payload.request_id !== 'string' ||
    !UUID_PATTERN.test(payload.request_id) ||
    (payload.decision !== 'approved' && payload.decision !== 'rejected')
  ) {
    return NextResponse.json(
      { error: '申請と、承認または拒否を指定してください。' },
      { status: 400 }
    );
  }

  if (MOCK_MODE) {
    return NextResponse.json({
      success: true,
      status: payload.decision,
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

  if (appUser.role !== 'athlete') {
    return NextResponse.json(
      { error: '申請を承認・拒否できるのは選手アカウントです。' },
      { status: 403 }
    );
  }

  const { data, error } = await supabase.rpc(
    'respond_to_coach_athlete_request',
    {
      p_request_id: payload.request_id,
      p_decision: payload.decision,
    }
  );

  if (error) {
    return coachAthleteRpcError(error, '申請を処理できませんでした。');
  }

  return NextResponse.json({ success: true, status: data });
}
