import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { MOCK_MODE } from '@/lib/config';
import { MOCK_ATHLETE, MOCK_COACH } from '@/lib/mock-data';

/** モックモード時の担当選手一覧 */
function mockAthletes() {
  return [
    {
      id: 'mock-link-1',
      athlete_id: MOCK_ATHLETE.user_id,
      name: MOCK_ATHLETE.name,
      email: MOCK_ATHLETE.email,
    },
  ];
}

/**
 * 担当選手一覧の取得（GET /api/coach/athletes）。
 */
export async function GET() {
  if (MOCK_MODE) {
    return NextResponse.json({ athletes: mockAthletes(), mock: true });
  }

  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'ログインが必要です。' }, { status: 401 });
  }

  const { data, error } = await supabase
    .from('coach_athletes')
    .select('id, athlete_id, athlete:users!coach_athletes_athlete_id_fkey(name, email)')
    .eq('coach_id', user.id);

  if (error) {
    return NextResponse.json(
      { error: '担当選手の取得に失敗しました。' },
      { status: 500 }
    );
  }

  const athletes = (data ?? []).map((row) => {
    const profile = row.athlete as unknown as { name: string; email: string } | null;
    return {
      id: row.id,
      athlete_id: row.athlete_id,
      name: profile?.name ?? '（名前未設定）',
      email: profile?.email ?? '',
    };
  });

  return NextResponse.json({ athletes });
}

/**
 * 選手の紐付け登録（POST /api/coach/athletes）。
 * メールアドレスで選手を検索して紐付ける。重複登録はしない。
 */
export async function POST(request: Request) {
  const { email } = await request.json();

  if (!email) {
    return NextResponse.json(
      { error: 'メールアドレスを入力してください。' },
      { status: 400 }
    );
  }

  if (MOCK_MODE) {
    if (email === MOCK_ATHLETE.email) {
      return NextResponse.json(
        { error: 'この選手は既に登録されています。' },
        { status: 400 }
      );
    }
    return NextResponse.json({ success: true, mock: true });
  }

  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'ログインが必要です。' }, { status: 401 });
  }

  // 選手を検索
  const { data: athlete } = await supabase
    .from('users')
    .select('user_id, role')
    .eq('email', email)
    .maybeSingle();

  if (!athlete) {
    return NextResponse.json(
      { error: 'そのメールアドレスのユーザーが見つかりません。' },
      { status: 404 }
    );
  }

  if (athlete.role !== 'athlete') {
    return NextResponse.json(
      { error: '選手（athlete）のアカウントのみ紐付けできます。' },
      { status: 400 }
    );
  }

  // 重複チェック
  const { data: existing } = await supabase
    .from('coach_athletes')
    .select('id')
    .eq('coach_id', user.id)
    .eq('athlete_id', athlete.user_id)
    .maybeSingle();

  if (existing) {
    return NextResponse.json(
      { error: 'この選手は既に登録されています。' },
      { status: 400 }
    );
  }

  const { error } = await supabase.from('coach_athletes').insert({
    coach_id: user.id,
    athlete_id: athlete.user_id,
  });

  if (error) {
    return NextResponse.json(
      { error: '選手の登録に失敗しました。' },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true });
}
