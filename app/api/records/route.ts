import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { MOCK_MODE } from '@/lib/config';
import { MOCK_RECORDS, MOCK_ATHLETE } from '@/lib/mock-data';
import { format, isValid, parseISO } from 'date-fns';

/**
 * 記録一覧の取得（GET /api/records）。
 * モックモード時はモックデータを返す。
 */
export async function GET(request: Request) {
  if (MOCK_MODE) {
    const { searchParams } = new URL(request.url);
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    let records = MOCK_RECORDS;
    if (from) records = records.filter((r) => r.record_date >= from);
    if (to) records = records.filter((r) => r.record_date <= to);
    return NextResponse.json({ records, mock: true });
  }

  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'ログインが必要です。' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const targetUserId = searchParams.get('userId');
  const from = searchParams.get('from');
  const to = searchParams.get('to');

  // 本人以外の参照は、指導者として紐付いている場合のみ許可
  if (targetUserId !== user.id) {
    const { data: link } = await supabase
      .from('coach_athletes')
      .select('id')
      .eq('coach_id', user.id)
      .eq('athlete_id', targetUserId)
      .maybeSingle();

    if (!link) {
      return NextResponse.json(
        { error: 'アクセス権限がありません。' },
        { status: 403 }
      );
    }
  }

  let query = supabase
    .from('training_records')
    .select('*')
    .eq('user_id', targetUserId)
    .order('record_date', { ascending: true });

  if (from) query = query.gte('record_date', from);
  if (to) query = query.lte('record_date', to);

  const { data, error } = await query;

  if (error) {
    return NextResponse.json(
      { error: '記録の取得に失敗しました。' },
      { status: 500 }
    );
  }

  return NextResponse.json({ records: data ?? [] });
}

/**
 * 練習記録の新規登録（POST /api/records）。
 * 同一ユーザー・同一日付の重複はDBのUNIQUE制約と事前チェックで防ぐ。
 */
export async function POST(request: Request) {
  if (MOCK_MODE) {
    const body = await request.json();
    const recordId = `mock-record-${Date.now()}`;
    MOCK_RECORDS.push({
      record_id: recordId,
      user_id: MOCK_ATHLETE.user_id,
      record_date: body.record_date,
      sleep_hours: body.sleep_hours,
      fatigue_level: body.fatigue_level,
      condition: body.condition,
      running_distance: body.running_distance,
      training_content: body.training_content,
      feelings: body.feelings,
    });
    return NextResponse.json({ record_id: recordId, mock: true });
  }

  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'ログインが必要です。' }, { status: 401 });
  }

  const body = await request.json();
  const { record_date } = body;

  if (!record_date) {
    return NextResponse.json(
      { error: '記録日を入力してください。' },
      { status: 400 }
    );
  }

  const parsedRecordDate =
    typeof record_date === 'string' ? parseISO(record_date) : null;

  if (
    !parsedRecordDate ||
    !isValid(parsedRecordDate) ||
    format(parsedRecordDate, 'yyyy-MM-dd') !== record_date
  ) {
    return NextResponse.json(
      { error: '記録日が正しくありません。'},
      { status: 400 }
    );
  }

  //アプリの基準日が日本時間の場合
  const today = new Intl.DateTimeFormat('sv-SE',{
    timeZone: 'Asia/Tokyo',
  }).format(new Date());

  if (record_date > today) {
    return NextResponse.json(
      { error: '記録日は未来の日付に設定できません。' },
      { status: 400 }
    );
  }

  // 同一ユーザー・同一日付の重複チェック
  const { data: existing } = await supabase
    .from('training_records')
    .select('record_id')
    .eq('user_id', user.id)
    .eq('record_date', record_date)
    .maybeSingle();

  if (existing) {
    return NextResponse.json(
      { error: 'この日付の記録は既に登録されています。' },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from('training_records')
    .insert({
      user_id: user.id,
      record_date,
      sleep_hours: body.sleep_hours,
      fatigue_level: body.fatigue_level,
      condition: body.condition,
      running_distance: body.running_distance,
      training_content: body.training_content,
      feelings: body.feelings,
    })
    .select('record_id')
    .single();

  if (error) {
    if (error.code === '23505') {
      return NextResponse.json(
        { error: 'この日付の記録は既に登録されています。' },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: `記録の保存に失敗しました（${error.code ?? 'ERR'}: ${error.message}）` },
      { status: 500 }
    );
  }

  return NextResponse.json({ record_id: data.record_id });
}
