import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { MAX_PHOTO_SIZE_MB } from '@/lib/constants';
import { MOCK_MODE } from '@/lib/config';

/**
 * 食事写真のアップロード（POST /api/records/[id]/photos）。
 * Storageに保存し、成功した画像だけmeal_photosテーブルに登録する。
 * DB登録に失敗した場合は、アップロード済みのStorageファイルを削除して不整合を防ぐ。
 */
export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  if (MOCK_MODE) {
    // プレビュー用: アップロード処理は行わず成功したことにする
    return NextResponse.json({ success: true, mock: true });
  }

  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'ログインが必要です。' }, { status: 401 });
  }

  const { id } = params;

  // 本人の記録か確認
  const { data: record } = await supabase
    .from('training_records')
    .select('record_id, user_id')
    .eq('record_id', id)
    .maybeSingle();

  if (!record) {
    return NextResponse.json(
      { error: '記録が見つかりません。' },
      { status: 404 }
    );
  }

  if (record.user_id !== user.id) {
    return NextResponse.json(
      { error: 'アクセス権限がありません。' },
      { status: 403 }
    );
  }

  const formData = await request.formData();
  const files = formData.getAll('photos').filter((f): f is File => f instanceof File);

  if (files.length === 0) {
    return NextResponse.json(
      { error: '画像ファイルが選択されていません。' },
      { status: 400 }
    );
  }

  const uploadedPaths: string[] = [];
  const savedPhotos: string[] = [];

  for (const file of files) {
    if (file.size > MAX_PHOTO_SIZE_MB * 1024 * 1024) {
      await cleanup(supabase, uploadedPaths, savedPhotos);
      return NextResponse.json(
        { error: `画像サイズは${MAX_PHOTO_SIZE_MB}MB以下にしてください。` },
        { status: 400 }
      );
    }

    const ext = file.name.includes('.') ? file.name.split('.').pop() : 'jpg';
    const path = `${user.id}/${id}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${ext}`;

    // Storageにアップロード
    const { error: uploadError } = await supabase.storage
      .from('meal_photos')
      .upload(path, file, {
        contentType: file.type,
      });

    if (uploadError) {
      await cleanup(supabase, uploadedPaths, savedPhotos);
      return NextResponse.json(
        { error: '画像のアップロードに失敗しました。' },
        { status: 500 }
      );
    }

    uploadedPaths.push(path);

    // 公開URLは署名付きではなく、非公開バケット用にcreateSignedUrlを使う
    // ただし簡易実装として、公開URL形式で保存し、表示時に署名URLへ変換する
    const { data: urlData } = supabase.storage
      .from('meal_photos')
      .getPublicUrl(path);

    // meal_photosテーブルに登録
    const { error: dbError } = await supabase.from('meal_photos').insert({
      record_id: id,
      photo_url: urlData.publicUrl,
    });

    if (dbError) {
      await cleanup(supabase, uploadedPaths, savedPhotos);
      return NextResponse.json(
        {
          error: `画像情報の保存に失敗しました（${dbError.code ?? 'ERR'}: ${dbError.message}）`,
        },
        { status: 500 }
      );
    }

    savedPhotos.push(path);
  }

  return NextResponse.json({ success: true });
}

async function cleanup(
  supabase: ReturnType<typeof createClient>,
  uploadedPaths: string[],
  savedPhotos: string[]
) {
  const orphans = uploadedPaths.filter((p) => !savedPhotos.includes(p));
  if (orphans.length > 0) {
    await supabase.storage.from('meal_photos').remove(orphans);
  }
}
