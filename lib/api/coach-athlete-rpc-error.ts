import { NextResponse } from 'next/server';

interface RpcError {
  code?: string;
  message?: string;
}

export function coachAthleteRpcError(
  error: RpcError,
  fallbackMessage: string
) {
  if (error.code === 'PGRST202' || error.code === '42883' || error.code === '42P01') {
    console.error('Coach-athlete request database functions are unavailable.', error);
    return NextResponse.json(
      { error: '申請機能のデータベース設定がまだ完了していません。' },
      { status: 503 }
    );
  }

  if (error.code === '42501' || error.code === '23505' || error.code === '22023') {
    return NextResponse.json(
      { error: error.message || fallbackMessage },
      { status: error.code === '42501' ? 403 : 400 }
    );
  }

  console.error(fallbackMessage, error);
  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}
