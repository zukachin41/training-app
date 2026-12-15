import { NextResponse } from 'next/server';
import { coachAthleteRpcError } from '@/lib/api/coach-athlete-rpc-error';
import { requireAppUser } from '@/lib/api/require-app-user';
import { MOCK_MODE } from '@/lib/config';
import { MOCK_COACH } from '@/lib/mock-data';
import { createClient } from '@/lib/supabase/server';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RelatedUserProfile {
  name: string;
  email: string;
}

function relatedUserProfile(value: unknown): RelatedUserProfile | null {
  const profile = Array.isArray(value) ? value[0] : value;
  if (!profile || typeof profile !== 'object') return null;

  const candidate = profile as { name?: unknown; email?: unknown };
  return {
    name: typeof candidate.name === 'string' ? candidate.name : '（名前未設定）',
    email: typeof candidate.email === 'string' ? candidate.email : '',
  };
}

/** 紐づいている相手と解除申請を取得する。 */
export async function GET() {
  if (MOCK_MODE) {
    return NextResponse.json({
      links: [
        {
          other_user_id: MOCK_COACH.user_id,
          other_name: MOCK_COACH.name,
          other_email: MOCK_COACH.email,
        },
      ],
      requests: [],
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

  let links: Array<{
    other_user_id: string;
    other_name: string;
    other_email: string;
  }>;

  if (appUser.role === 'coach') {
    const { data, error } = await supabase
      .from('coach_athletes')
      .select(
        'athlete_id, athlete:users!coach_athletes_athlete_id_fkey(name, email)'
      )
      .eq('coach_id', appUser.userId);

    if (error) {
      console.error('Failed to fetch linked athletes for unlink manager.', error);
      return NextResponse.json(
        { error: '紐づけ情報を取得できませんでした。' },
        { status: 500 }
      );
    }

    links = (data ?? []).map((row) => {
      const profile = relatedUserProfile(row.athlete);
      return {
        other_user_id: row.athlete_id,
        other_name: profile?.name ?? '（名前未設定）',
        other_email: profile?.email ?? '',
      };
    });
  } else {
    const { data, error } = await supabase
      .from('coach_athletes')
      .select(
        'coach_id, coach:users!coach_athletes_coach_id_fkey(name, email)'
      )
      .eq('athlete_id', appUser.userId);

    if (error) {
      console.error('Failed to fetch linked coaches for unlink manager.', error);
      return NextResponse.json(
        { error: '紐づけ情報を取得できませんでした。' },
        { status: 500 }
      );
    }

    links = (data ?? []).map((row) => {
      const profile = relatedUserProfile(row.coach);
      return {
        other_user_id: row.coach_id,
        other_name: profile?.name ?? '（名前未設定）',
        other_email: profile?.email ?? '',
      };
    });
  }

  const { data: requests, error: requestError } = await supabase.rpc(
    'get_my_coach_athlete_unlink_requests'
  );

  if (requestError) {
    return coachAthleteRpcError(
      requestError,
      '紐づけ解除申請を取得できませんでした。'
    );
  }

  return NextResponse.json({ links, requests: requests ?? [] });
}

/** 紐づけ解除を申請する。 */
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
      { error: '解除する相手を指定してください。' },
      { status: 400 }
    );
  }

  const otherUserId = (body as { other_user_id?: unknown }).other_user_id;
  if (typeof otherUserId !== 'string' || !UUID_PATTERN.test(otherUserId)) {
    return NextResponse.json(
      { error: '解除する相手を一覧から選択してください。' },
      { status: 400 }
    );
  }

  if (MOCK_MODE) {
    return NextResponse.json(
      { error: 'プレビュー環境では紐づけ解除を操作できません。' },
      { status: 503 }
    );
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
    'create_coach_athlete_unlink_request',
    { p_other_user_id: otherUserId }
  );

  if (error) {
    return coachAthleteRpcError(
      error,
      '紐づけ解除を申請できませんでした。'
    );
  }

  return NextResponse.json({ success: true, request_id: data });
}

/** 受け取った解除申請を承認または拒否する。 */
export async function PATCH(request: Request) {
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
    return NextResponse.json(
      { error: 'プレビュー環境では紐づけ解除を操作できません。' },
      { status: 503 }
    );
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
    'respond_to_coach_athlete_unlink_request',
    {
      p_request_id: payload.request_id,
      p_decision: payload.decision,
    }
  );

  if (error) {
    return coachAthleteRpcError(
      error,
      '紐づけ解除申請を処理できませんでした。'
    );
  }

  return NextResponse.json({ success: true, status: data });
}
