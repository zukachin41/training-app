import Link from 'next/link';

interface DemoHeaderProps {
  audience?: 'athlete' | 'coach';
}

export function DemoHeader({ audience = 'athlete' }: DemoHeaderProps) {
  const isCoachDemo = audience === 'coach';

  return (
    <header className="border-b border-border bg-white">
      <div className="mx-auto flex min-h-14 max-w-3xl items-center justify-between gap-3 px-4 py-2">
        <div className="flex items-center gap-2">
          <Link href="/demo" className="font-bold tracking-tight">
            Training Record
          </Link>
          <span className="rounded-full bg-violet-100 px-2 py-1 text-xs font-medium text-violet-800">
            ゲストデモ
          </span>
        </div>
        <nav className="flex flex-wrap items-center justify-end gap-2 text-xs sm:gap-3 sm:text-sm">
          <Link
            href={isCoachDemo ? '/demo' : '/demo/coach'}
            className="text-violet-700 underline hover:text-violet-900"
          >
            {isCoachDemo ? '選手デモページ' : '指導者デモページ'}
          </Link>
          <Link
            href="/login"
            className="text-muted-foreground underline hover:text-foreground"
          >
            ログイン
          </Link>
          <Link
            href="/signup"
            className="rounded-md bg-violet-600 px-3 py-2 font-medium text-white hover:bg-violet-700"
          >
            新規登録
          </Link>
        </nav>
      </div>
    </header>
  );
}
