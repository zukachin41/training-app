import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { createClient } from '@/lib/supabase/server';
import { AuthProvider } from '@/components/auth-provider';
import { Toaster } from '@/components/ui/toaster';
import type { AppUser } from '@/lib/types';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Training Record',
  description: '陸上競技専用の練習・体調記録＆共有アプリ',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  let initialUser: AppUser | null = null;

  if (authUser) {
    const { data: profile } = await supabase
      .from('users')
      .select('user_id, name, email, role')
      .eq('user_id', authUser.id)
      .single();

    if (profile) {
      initialUser = profile as AppUser;
    }
  }

  return (
    <html lang="ja">
      <body className={inter.className}>
        <AuthProvider initialUser={initialUser}>
          {children}
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}