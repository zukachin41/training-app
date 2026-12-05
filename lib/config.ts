/**
 * Supabaseの接続設定（環境変数）が揃っているかを判定する。
 * 未設定の場合、各APIはモックデータを返して画面プレビューだけが動く。
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export const MOCK_MODE = !isSupabaseConfigured();
