import type { createClient } from '@/lib/supabase/server';
import type { UserRole } from '@/lib/types';

type SupabaseServerClient = ReturnType<typeof createClient>;

export type AppUserResult =
  | { ok: true; userId: string; role: UserRole }
  | { ok: false; status: number; message: string };

export async function requireAppUser(
  supabase: SupabaseServerClient
): Promise<AppUserResult> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    console.error('Failed to validate the current Supabase user.', authError);
    return {
      ok: false,
      status: 401,
      message: 'ログイン状態を確認できませんでした。再度ログインしてください。',
    };
  }

  if (!user) {
    return { ok: false, status: 401, message: 'ログインが必要です。' };
  }

  const { data: profile, error: profileError } = await supabase
    .from('users')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle();

  if (profileError) {
    console.error('Failed to load the current app user profile.', profileError);
    return {
      ok: false,
      status: 500,
      message: 'アカウント情報を確認できませんでした。',
    };
  }

  if (!profile || (profile.role !== 'athlete' && profile.role !== 'coach')) {
    return {
      ok: false,
      status: 403,
      message: 'アカウント情報を確認できません。管理者にお問い合わせください。',
    };
  }

  return { ok: true, userId: user.id, role: profile.role };
}
