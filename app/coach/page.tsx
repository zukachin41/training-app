'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { ja } from 'date-fns/locale';
import { UserPlus } from 'lucide-react';
import { CoachAthleteRequests } from '@/components/coach-athlete-requests';
import { CoachAthleteUnlinkManager } from '@/components/coach-athlete-unlink-manager';
import { AppHeader } from '@/components/app-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/components/auth-provider';
import type { AthleteSearchResult } from '@/lib/types';

export default function CoachPage() {
  const router = useRouter();
  const { user, isAuthLoading } = useAuth();
  const [searchText, setSearchText] = useState('');
  const [selectedAthlete, setSelectedAthlete] =
    useState<AthleteSearchResult | null>(null);
  const [candidates, setCandidates] = useState<AthleteSearchResult[]>([]);
  const [highlightedCandidateIndex, setHighlightedCandidateIndex] = useState(-1);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [message, setMessage] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [requestRefreshToken, setRequestRefreshToken] = useState(0);

  const todayLabel = format(new Date(), 'yyyy年M月d日（E）', { locale: ja });

  useEffect(() => {
    if (isAuthLoading || !user) return;
    if (user.role !== 'coach') {
      router.replace('/calendar');
    }
  }, [isAuthLoading, user, router]);

  useEffect(() => {
    const query = searchText.trim();

    if (selectedAthlete?.athlete_name === query) {
      setCandidates([]);
      setIsSearching(false);
      return;
    }

    if (query.length < 2) {
      setCandidates([]);
      setIsSearching(false);
      setHasSearched(false);
      setSearchError('');
      return;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(async () => {
      setIsSearching(true);
      setHasSearched(false);
      setSearchError('');

      try {
        const response = await fetch(
          `/api/coach/athletes/search?q=${encodeURIComponent(query)}`,
          { signal: controller.signal, cache: 'no-store' }
        );
        const data = await response.json();

        if (!response.ok) {
          setCandidates([]);
          setSearchError(data.error || '選手を検索できませんでした。');
          return;
        }

        setCandidates(data.athletes ?? []);
        setHighlightedCandidateIndex(data.athletes?.length ? 0 : -1);
        setHasSearched(true);
      } catch {
        if (!controller.signal.aborted) {
          setCandidates([]);
          setSearchError('選手を検索できませんでした。通信状態をご確認ください。');
        }
      } finally {
        if (!controller.signal.aborted) setIsSearching(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [searchText, selectedAthlete]);

  function selectCandidate(candidate: AthleteSearchResult) {
    setSelectedAthlete(candidate);
    setSearchText(candidate.athlete_name);
    setCandidates([]);
    setHighlightedCandidateIndex(-1);
    setHasSearched(false);
    setSearchError('');
    setMessage('');
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setMessage('');

    if (!selectedAthlete) {
      setMessage('候補一覧から選手を選択してください。');
      return;
    }

    setIsAdding(true);
    try {
      const response = await fetch('/api/coach/athletes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ athlete_id: selectedAthlete.athlete_id }),
      });
      const data = await response.json();

      if (!response.ok) {
        setMessage(data.error || '申請を送信できませんでした。');
        return;
      }

      setMessage('申請を送信しました。選手の承認後に記録が共有されます。');
      setSearchText('');
      setSelectedAthlete(null);
      setCandidates([]);
      setHasSearched(false);
      setRequestRefreshToken((value) => value + 1);
    } catch {
      setMessage('申請を送信できませんでした。通信状態をご確認ください。');
    } finally {
      setIsAdding(false);
    }
  }

  if (isAuthLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/50">
        <p className="text-sm text-muted-foreground">読み込み中…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/50 pb-10">
      <AppHeader user={user} />

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
        <section>
          <h1 className="text-2xl font-bold">指導者ページ</h1>
          <p className="mt-1 text-sm text-muted-foreground">{todayLabel}</p>
        </section>

        <CoachAthleteUnlinkManager
          role="coach"
          showRecordLinks
        />

        <section className="rounded-xl border border-border bg-white p-5">
          <h2 className="mb-2 flex items-center gap-2 font-bold">
            <UserPlus className="h-4 w-4" />
            選手に紐づけ申請を送る
          </h2>
          <p className="mb-3 text-sm text-muted-foreground">
            選手の名前を2文字以上入力して候補を選びます。選手が承認するまで、記録は共有されません。
          </p>

          <form onSubmit={handleAdd} className="space-y-3">
            <div className="relative">
              <Input
                type="search"
                value={searchText}
                onChange={(event) => {
                  setSearchText(event.target.value);
                  setSelectedAthlete(null);
                  setCandidates([]);
                  setHighlightedCandidateIndex(-1);
                  setHasSearched(false);
                  setSearchError('');
                  setMessage('');
                }}
                placeholder="選手の名前を入力"
                aria-label="選手名で検索"
                autoComplete="off"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={candidates.length > 0}
                aria-controls="athlete-search-results"
                aria-activedescendant={
                  highlightedCandidateIndex >= 0
                    ? `athlete-search-option-${highlightedCandidateIndex}`
                    : undefined
                }
                onKeyDown={(event) => {
                  if (candidates.length === 0) return;

                  if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    setHighlightedCandidateIndex((index) =>
                      Math.min(index + 1, candidates.length - 1)
                    );
                  } else if (event.key === 'ArrowUp') {
                    event.preventDefault();
                    setHighlightedCandidateIndex((index) =>
                      Math.max(index - 1, 0)
                    );
                  } else if (
                    event.key === 'Enter' &&
                    highlightedCandidateIndex >= 0
                  ) {
                    event.preventDefault();
                    selectCandidate(candidates[highlightedCandidateIndex]);
                  } else if (event.key === 'Escape') {
                    setCandidates([]);
                    setHighlightedCandidateIndex(-1);
                    setHasSearched(false);
                  }
                }}
              />
              {isSearching && (
                <p className="mt-2 text-sm text-muted-foreground">
                  検索中…
                </p>
              )}
              {candidates.length > 0 && (
                <ul
                  id="athlete-search-results"
                  role="listbox"
                  className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-md border border-border bg-white p-1 shadow-lg"
                >
                  {candidates.map((candidate, index) => (
                    <li
                      id={`athlete-search-option-${index}`}
                      key={candidate.athlete_id}
                      role="option"
                      aria-selected={highlightedCandidateIndex === index}
                      className={`cursor-pointer rounded px-3 py-2 text-sm ${
                        highlightedCandidateIndex === index
                          ? 'bg-muted'
                          : 'hover:bg-muted'
                      }`}
                      onMouseEnter={() =>
                        setHighlightedCandidateIndex(index)
                      }
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => selectCandidate(candidate)}
                    >
                      {candidate.athlete_name}
                    </li>
                  ))}
                </ul>
              )}
              {hasSearched && candidates.length === 0 && !searchError && (
                <p className="mt-2 text-sm text-muted-foreground">
                  該当する選手が見つかりませんでした。
                </p>
              )}
              {searchError && (
                <p role="alert" className="mt-2 text-sm text-destructive">
                  {searchError}
                </p>
              )}
            </div>

            {selectedAthlete && (
              <p className="text-sm">
                選択中：<span className="font-medium">{selectedAthlete.athlete_name}</span>
              </p>
            )}
            <Button
              type="submit"
              disabled={isAdding || !selectedAthlete}
              className="w-full sm:w-auto"
            >
              {isAdding ? '申請中…' : 'この選手に申請する'}
            </Button>
          </form>

          {message && (
            <p role="status" className="mt-3 text-sm text-muted-foreground">
              {message}
            </p>
          )}
        </section>

        <CoachAthleteRequests
          role="coach"
          refreshToken={requestRefreshToken}
        />
      </main>
    </div>
  );
}
