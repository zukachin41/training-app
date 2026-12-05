import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { MOCK_MODE } from '@/lib/config';

/**
 * 新規登録（POST /api/auth/signup）。
 * モックモード時は常に成功したことにする。
 */
export async function POST(request: Request) {
  const { name, email, password, role } = await request.json();

  if (!name || !email || !password || !role) {
    return NextResponse.json(
      { error: 'すべての項目を入力してください。' },
      { status: 400 }
    );
  }

  if (role !== 'athlete' && role !== 'coach') {
    return NextResponse.json(
      { error: 'ユーザー種別が不正です。' },
      { status: 400 }
    );
  }

  if (MOCK_MODE) {
    return NextResponse.json({ success: true, mock: true });
  }

  const supabase = createClient();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  });

  if (error) {
    const message = error.message.includes('already registered')
      ? 'このメールアドレスは既に登録されています。'
      : '新規登録に失敗しました。入力内容をご確認ください。';
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (!data.user) {
    return NextResponse.json(
      { error: '新規登録に失敗しました。' },
      { status: 400 }
    );
  }

  const { error: profileError } = await supabase.from('users').insert({
    user_id: data.user.id,
    name,
    email,
    role,
  });

if (profileError) {
  console.error('Profile insert error:', profileError);

  return NextResponse.json(
    {
      error: 'ユーザー情報の登録に失敗しました。',
      details: profileError.message,
      code: profileError.code,
    },
    { status: 400 }
  );
}

  return NextResponse.json({ success: true });
}
