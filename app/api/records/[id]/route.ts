import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { MOCK_MODE } from '@/lib/config';
import { MOCK_RECORDS, MOCK_ATHLETE } from '@/lib/mock-data';
import { format, isValid, parseISO } from 'date-fns';

/**
 * 記録の詳細取得（GET /api/records/[id]）。
 * 本人または紐付いた指導者のみ取得可能。
 */
export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  const { id } = params;

  if (MOCK_MODE) {
    const record = MOCK_RECORDS.find((r) => r.record_id === id) ?? null;
    if (!record) {
      return NextResponse.json(
        { error: '記録が見つかりません。' },
        { status: 404 }
      );
    }
    return NextResponse.json({ record, photos: [], mock: true });
  }

  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'ログインが必要です。' }, { status: 401 });
  }


  const { data: record } = await supabase
    .from('training_records')
    .select('*')
    .eq('record_id', id)
    .maybeSingle();

  if (!record) {
    return NextResponse.json(
      { error: '記録が見つかりません。' },
      { status: 404 }
    );
  }

  // 本人または担当指導者のみ閲覧可能
  if (record.user_id !== user.id) {
    const { data: link } = await supabase
      .from('coach_athletes')
      .select('id')
      .eq('coach_id', user.id)
      .eq('athlete_id', record.user_id)
      .maybeSingle();

    if (!link) {
      return NextResponse.json(
        { error: 'アクセス権限がありません。' },
        { status: 403 }
      );
    }
  }

  const { data: photos } = await supabase
    .from('meal_photos')
    .select('*')
    .eq('record_id', id)
    .order('created_at', { ascending: true });

  // 非公開バケットのため、表示用に署名付きURLを発行する
  const signedPhotos = await Promise.all(
    (photos ?? []).map(async (photo) => {
      const marker = '/meal_photos/';
      const idx = photo.photo_url.indexOf(marker);
      if (idx === -1) return photo;
      const path = photo.photo_url.substring(idx + marker.length).split('?')[0];
      const { data: signed } = await supabase.storage
        .from('meal_photos')
        .createSignedUrl(path, 60 * 60);
      return signed ? { ...photo, photo_url: signed.signedUrl } : photo;
    })
  );

  return NextResponse.json({ record, photos: signedPhotos });
}

/**
 * 記録の更新（PUT /api/records/[id]）。
 * 本人の記録のみ更新可能（RLSでも保護）。
 */
export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  const { id } = params;

  if (MOCK_MODE) {
    const body = await request.json();
    const idx = MOCK_RECORDS.findIndex((r) => r.record_id === id);
    if (idx === -1) {
      return NextResponse.json(
        { error: '記録が見つかりません。' },
        { status: 404 }
      );
    }
    MOCK_RECORDS[idx] = { ...MOCK_RECORDS[idx], ...body };
    return NextResponse.json({ record_id: id, mock: true });
  }

  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'ログインが必要です。' }, { status: 401 });
  }

  const body = await request.json();

  // 本人の記録か確認
  const { data: existing } = await supabase
    .from('training_records')
    .select('record_id, user_id, record_date')
    .eq('record_id', id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json(
      { error: '記録が見つかりません。' },
      { status: 404 }
    );
  }

  if (existing.user_id !== user.id) {
    return NextResponse.json(
      { error: 'アクセス権限がありません。' },
      { status: 403 }
    );
  }

  const record_date = body.record_date;
  const parsedDate =
  typeof record_date === 'string' ? parseISO(record_date) : null;

if (
  !parsedDate ||
  !isValid(parsedDate) ||
  format(parsedDate, 'yyyy-MM-dd') !== record_date
) {
  return NextResponse.json(
    { error: '記録日が正しくありません。' },
    { status: 400 }
  );
}

// アプリの基準日が日本時間の場合
const today = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Tokyo',
}).format(new Date());

if (record_date > today) {
  return NextResponse.json(
    { error: '未来の日付は記録できません。' },
    { status: 400 }
  );
}

  // 記録日を変更する場合は重複チェック
  if (body.record_date && body.record_date !== existing.record_date) {
    const { data: dup } = await supabase
      .from('training_records')
      .select('record_id')
      .eq('user_id', user.id)
      .eq('record_date', body.record_date)
      .neq('record_id', id)
      .maybeSingle();

    if (dup) {
      return NextResponse.json(
        { error: 'この日付の記録は既に登録されています。' },
        { status: 400 }
      );
    }
  }

  const { error } = await supabase
    .from('training_records')
    .update({
      record_date: body.record_date,
      sleep_hours: body.sleep_hours,
      fatigue_level: body.fatigue_level,
      condition: body.condition,
      running_distance: body.running_distance,
      training_content: body.training_content,
      feelings: body.feelings,
    })
    .eq('record_id', id);

  if (error) {
    return NextResponse.json(
      { error: '記録の更新に失敗しました。' },
      { status: 500 }
    );
  }

  return NextResponse.json({ record_id: id });
}

/**
 * 記録の削除（DELETE /api/records/[id]）。
 * 関連する食事写真（DBとStorage）も削除する。
 */
export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  const { id } = params;

  if (MOCK_MODE) {
    const idx = MOCK_RECORDS.findIndex((r) => r.record_id === id);
    if (idx !== -1) MOCK_RECORDS.splice(idx, 1);
    return NextResponse.json({ success: true, mock: true });
  }

  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'ログインが必要です。' }, { status: 401 });
  }

  // 本人の記録か確認
  const { data: existing } = await supabase
    .from('training_records')
    .select('record_id, user_id')
    .eq('record_id', id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json(
      { error: '記録が見つかりません。' },
      { status: 404 }
    );
  }

  if (existing.user_id !== user.id) {
    return NextResponse.json(
      { error: 'アクセス権限がありません。' },
      { status: 403 }
    );
  }

  // 関連する写真を先に取得（Storage削除とDB削除のため）
  const { data: photos } = await supabase
    .from('meal_photos')
    .select('photo_id, photo_url')
    .eq('record_id', id);

  // Storageから画像ファイルを削除
  if (photos && photos.length > 0) {
    const paths = photos
      .map((p) => extractStoragePath(p.photo_url))
      .filter((p): p is string => p !== null);

    if (paths.length > 0) {
      await supabase.storage.from('meal_photos').remove(paths);
    }
  }

  // meal_photos を削除（CASCADEでも消えるが、明示的に消す）
  await supabase.from('meal_photos').delete().eq('record_id', id);

  // 記録本体を削除
  const { error } = await supabase
    .from('training_records')
    .delete()
    .eq('record_id', id);

  if (error) {
    return NextResponse.json(
      { error: '記録の削除に失敗しました。' },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true });
}

/**
 * Storageの公開URLからオブジェクトパス（meal_photosバケット内の相対パス）を取り出す。
 * URL例: https://xxx.supabase.co/storage/v1/object/public/meal_photos/{userId}/{recordId}/{file}
 */
function extractStoragePath(photoUrl: string): string | null {
  const marker = '/meal_photos/';
  const idx = photoUrl.indexOf(marker);
  if (idx === -1) return null;
  return photoUrl.substring(idx + marker.length);
}

/**
 * 新規記録の作成（POST /api/records）
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (MOCK_MODE) {
      return NextResponse.json(
        { record_id: `mock-${Date.now()}`, mock: true },
        { status: 201 }
      );
    }

    const supabase = createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'ログインが必要です。' },
        { status: 401 }
      );
    }

    if (!body.record_date) {
      return NextResponse.json(
        { error: '記録日を入力してください。' },
        { status: 400 }
      );
    }
    if (!body.fatigue_level) {
      return NextResponse.json(
        { error: '疲労度を選択してください。' },
        { status: 400 }
      );
    }
    if (!body.condition) {
      return NextResponse.json(
        { error: '体調を選択してください。' },
        { status: 400 }
      );
    }

    const { data: existing, error: dupError } = await supabase
      .from('training_records')
      .select('record_id')
      .eq('user_id', user.id)
      .eq('record_date', body.record_date)
      .maybeSingle();

    if (dupError) {
      return NextResponse.json(
        { error: `重複確認に失敗しました: ${dupError.message}` },
        { status: 500 }
      );
    }

    if (existing) {
      return NextResponse.json(
        { error: 'この日付の記録は既に登録されています。' },
        { status: 400 }
      );
    }

    const { data: inserted, error: insertError } = await supabase
      .from('training_records')
      .insert({
        user_id: user.id,
        record_date: body.record_date,
        sleep_hours: body.sleep_hours ?? null,
        fatigue_level: Number(body.fatigue_level),
        condition: body.condition,
        running_distance: body.running_distance ?? null,
        training_content: body.training_content ?? '',
        feelings: body.feelings ?? '',
      })
      .select('record_id')
      .single();

    if (insertError || !inserted) {
      return NextResponse.json(
        {
          error: `記録の保存に失敗しました: ${
            insertError?.message ?? '不明なエラー'
          }`,
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { record_id: inserted.record_id },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : '予期せぬエラーが発生しました。';
    return NextResponse.json(
      { error: `記録の保存に失敗しました: ${message}` },
      { status: 500 }
    );
  }
}