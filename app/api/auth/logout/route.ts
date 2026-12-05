import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { MOCK_MODE } from '@/lib/config';

export async function POST() {
  if (MOCK_MODE) {
    return NextResponse.json({ success: true, mock: true });
  }

  const supabase = createClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    return NextResponse.json(
      { error: 'ログアウトに失敗しました。' },
      { status: 400 }
    );
  }

  return NextResponse.json({ success: true });
}
