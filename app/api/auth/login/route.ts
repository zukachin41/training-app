import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { MOCK_MODE } from '@/lib/config';

/**
 * ログイン（POST /api/auth/login）。
 * モックモード時は常に成功し、入力メールで選手/指導者を切り替える。
 */
export async function POST(request: Request) {
  const { email, password } = await request.json();

  if (!email || !password) {
    return NextResponse.json(
      { error: 'メールアドレスとパスワードを入力してください。' },
      { status: 400 }
    );
  }

  if (MOCK_MODE) {
    // プレビュー用: メールに "coach" が含まれる場合は指導者としてログイン
    return NextResponse.json({ success: true, mock: true });
  }

  const supabase = createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return NextResponse.json(
      { error: 'メールアドレスまたはパスワードが正しくありません。' },
      { status: 401 }
    );
  }

  return NextResponse.json({ success: true });
}
