/**
 * Supabase未設定でも画面プレビューできるようにするモックデータ。
 * 環境変数（NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY）が
 * 設定されていない場合に、各APIがこのデータを返す。
 *
 * ※ 実際のSupabase接続後はこのファイルは使われない。
 */

export const MOCK_ATHLETE = {
  user_id: 'mock-athlete-id',
  name: 'YT（モック）',
  email: 'athlete@example.com',
  role: 'athlete' as const,
};

export const MOCK_COACH = {
  user_id: 'mock-coach-id',
  name: '田中コーチ（モック）',
  email: 'coach@example.com',
  role: 'coach' as const,
};

/** デモ用の練習記録（直近1か月分をざっくり生成） */
function generateMockRecords(): Array<{
  record_id: string;
  user_id: string;
  record_date: string;
  sleep_hours: number | null;
  fatigue_level: number | null;
  condition: string | null;
  running_distance: number | null;
  training_content: string | null;
  feelings: string | null;
}> {
  const records = [];
  const conditions = ['とても良い', '良い', '普通', 'やや悪い'];
  const trainings = [
    '本800m×5本、ダウンジョグ3km',
    'ロングジョグ15km',
    'インターバル200m×10本',
    'アップ30分＋ペースラン8km',
    '休足（ストレッチのみ）',
  ];
  const feelingsList = [
    '調子が良く、最後まで走り切れた。',
    '少し脚が重かったが、いい刺激になった。',
    'ペースが安定していた。明日も頑張りたい。',
    '疲れが残っている。休息を意識する。',
  ];

  const today = new Date();
  for (let i = 0; i < 20; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i * 1.4);
    const rest = i % 5 === 4;
    records.push({
      record_id: `mock-record-${i}`,
      user_id: MOCK_ATHLETE.user_id,
      record_date: d.toISOString().slice(0, 10),
      sleep_hours: rest ? 8 : 6.5 + ((i * 3) % 5) / 2,
      fatigue_level: rest ? 1 : (i % 5) + 1,
      condition: rest ? '普通' : conditions[i % conditions.length],
      running_distance: rest ? 0 : 8 + ((i * 7) % 12),
      training_content: trainings[i % trainings.length],
      feelings: feelingsList[i % feelingsList.length],
    });
  }
  return records;
}

export const MOCK_RECORDS = generateMockRecords();

export function findMockRecord(recordId: string) {
  return MOCK_RECORDS.find((r) => r.record_id === recordId) ?? null;
}
