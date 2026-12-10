import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PUBLIC_PATHS = ['/login', '/signup', '/demo'];

function isPublicPath(path: string) {
  return PUBLIC_PATHS.includes(path) || path.startsWith('/demo/');
}

/** Supabase未設定（モックプレビュー時）はリダイレクトせず素通しする */
function isSupabaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export async function middleware(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isApiRoute = path.startsWith('/api/');

  // API ルートはログイン画面へリダイレクトせず、各 API 側のレスポンスを返す
  if (isApiRoute) {
    return response;
  }

  // 未ログインで保護ページにアクセス → ログイン画面へ
  if (!user && !isPublicPath(path)) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // ログイン済みでログイン / 新規登録画面にアクセス → カレンダーへ
  //if (user && PUBLIC_PATHS.includes(path)) {
    //return NextResponse.redirect(new URL('/calendar', request.url));
 // }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
