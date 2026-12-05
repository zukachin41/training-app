import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/**
 * 食事写真の削除（DELETE /api/photos?recordId=...&photoUrl=...）。
 * Storageのファイルとmeal_photosのレコードを両方削除する。
 */
export async function DELETE(request: Request) {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'ログインが必要です。' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const recordId = searchParams.get('recordId');
  const photoUrl = searchParams.get('photoUrl');

  if (!recordId || !photoUrl) {
    return NextResponse.json(
      { error: 'パラメータが不足しています。' },
      { status: 400 }
    );
  }

  // 本人の記録か確認
  const { data: record } = await supabase
    .from('training_records')
    .select('user_id')
    .eq('record_id', recordId)
    .maybeSingle();

  if (!record || record.user_id !== user.id) {
    return NextResponse.json(
      { error: 'アクセス権限がありません。' },
      { status: 403 }
    );
  }

  // Storageから削除
  const marker = '/meal_photos/';
  const idx = photoUrl.indexOf(marker);
  if (idx !== -1) {
    const path = photoUrl.substring(idx + marker.length);
    await supabase.storage.from('meal_photos').remove([path]);
  }

  // DBから削除
  const { error } = await supabase
    .from('meal_photos')
    .delete()
    .eq('record_id', recordId)
    .eq('photo_url', photoUrl);

  if (error) {
    return NextResponse.json(
      { error: '写真の削除に失敗しました。' },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true });
}
