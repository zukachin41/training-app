import { createClient } from '@/lib/supabase/client';

const supabase = createClient();

export type NewTrainingRecord = {
  user_id: string;
  record_date: string; // 'YYYY-MM-DD'
  sleep_hours?: number | null;
  fatigue_level?: number | null;
  condition?: string | null;
  running_distance?: number | null;
  training_content?: string | null;
  feelings?: string | null;
};

export type UpdateTrainingRecord = Partial<Omit<NewTrainingRecord, 'user_id'>>;

// 全件取得（または特定ユーザーの記録を日付降順で取得）
export async function getTrainingRecords(userId?: string) {
  let query = supabase
    .from('training_records')
    .select('*')
    .order('record_date', { ascending: false });

  if (userId) {
    query = query.eq('user_id', userId);
  }

  const { data, error } = await query;

  if (error) {
    console.error('取得エラー:', error.message);
    return [];
  }

  return data;
}

// 1件追加（追加したレコードを返したい場合は .select().single() をつける）
export async function createTrainingRecord(record: NewTrainingRecord) {
  const { data, error } = await supabase
    .from('training_records')
    .insert({
      user_id: record.user_id,
      record_date: record.record_date,
      sleep_hours: record.sleep_hours ?? null,
      fatigue_level: record.fatigue_level ?? null,
      condition: record.condition ?? null,
      running_distance: record.running_distance ?? null,
      training_content: record.training_content ?? null,
      feelings: record.feelings ?? null,
    })
    .select()
    .single();

  if (error) {
    console.error('追加エラー:', error.message);
    return null;
  }

  return data;
}

// record_id を指定して更新
export async function updateTrainingRecord(
  recordId: string,
  updates: UpdateTrainingRecord
) {
  const { data, error } = await supabase
    .from('training_records')
    .update(updates)
    .eq('record_id', recordId)
    .select()
    .single();

  if (error) {
    console.error('更新エラー:', error.message);
    return null;
  }

  return data;
}

// record_id を指定して削除
export async function deleteTrainingRecord(recordId: string) {
  const { error } = await supabase
    .from('training_records')
    .delete()
    .eq('record_id', recordId);

  if (error) {
    console.error('削除エラー:', error.message);
    return false;
  }

  return true;
}