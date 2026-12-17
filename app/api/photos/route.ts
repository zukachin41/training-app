import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { MOCK_MODE } from '@/lib/config';

/**
 * 食事写真の削除（DELETE /api/photos?recordId=...&photoUrl=...）。
 * Storageのファイルとmeal_photosのレコードを両方削除する。
 */
export async function DELETE(request: Request) {
  if (MOCK_MODE) {
    return NextResponse.json({ success: true, mock: true });
  }

  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'ログインが必要です。' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const recordId = searchParams.get('recordId');
  const photoId = searchParams.get('photoId');
  const photoUrl = searchParams.get('photoUrl');

  if (!recordId || (!photoId && !photoUrl)) {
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

  let photoQuery = supabase
    .from('meal_photos')
    .select('photo_id, photo_url')
    .eq('record_id', recordId);

  if (photoId) {
    photoQuery = photoQuery.eq('photo_id', photoId);
  }

  const { data: photos, error: photoError } = await photoQuery.limit(1);

  if (photoError) {
    return NextResponse.json(
      { error: '写真情報の取得に失敗しました。' },
      { status: 500 }
    );
  }

  let target: { photo_id: string; photo_url: string } | undefined =
    photos?.[0] as { photo_id: string; photo_url: string } | undefined;

  // 旧画面からphotoIdなしで呼ばれた場合の互換処理
  if (!target && photoUrl) {
    const { data: candidates } = await supabase
      .from('meal_photos')
      .select('photo_id, photo_url')
      .eq('record_id', recordId);

    const requestedPath = extractStoragePath(photoUrl);
    target = (candidates ?? []).find((candidate) =>
      candidate.photo_url === photoUrl ||
      (requestedPath !== null &&
        extractStoragePath(candidate.photo_url) === requestedPath)
    );
  }

  if (!target) {
    return NextResponse.json(
      { error: '削除する写真が見つかりません。' },
      { status: 404 }
    );
  }

  const storagePath = extractStoragePath(target.photo_url);
  if (storagePath) {
    const { error: storageError } = await supabase.storage
      .from('meal_photos')
      .remove([storagePath]);

    if (storageError) {
      return NextResponse.json(
        { error: '写真ファイルの削除に失敗しました。' },
        { status: 500 }
      );
    }
  }

  const { error: dbError } = await supabase
    .from('meal_photos')
    .delete()
    .eq('photo_id', target.photo_id)
    .eq('record_id', recordId);

  if (dbError) {
    return NextResponse.json(
      { error: '写真の削除に失敗しました。' },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true });
}

function extractStoragePath(photoUrl: string): string | null {
  const marker = '/meal_photos/';
  const idx = photoUrl.indexOf(marker);
  if (idx === -1) return null;
  return photoUrl.substring(idx + marker.length).split('?')[0];
}
