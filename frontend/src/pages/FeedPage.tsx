import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { Loader2, MessageCircle, RefreshCw, Sparkles, UserRound } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { BrandLogo } from '../components/BrandLogo';
import { DesktopSidebar } from '../components/DesktopSidebar';
import { type MatchedModalData, MatchModal } from '../components/MatchModal';
import { SwipeCard } from '../components/SwipeCard';
import { useApp } from '../context/AppContext';
import type { FeedCard } from '../types';
import { getDiceBearAvatar } from '../utils/avatar';

export const FeedPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useApp();

  const [profiles, setProfiles] = useState<FeedCard[]>([]);
  const [matchesCount, setMatchesCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSwiping, setIsSwiping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [matchedData, setMatchedData] = useState<MatchedModalData | null>(null);

  const loadFeed = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [feedRes, matchesRes] = await Promise.all([
        api.getFeed(20),
        api.getMatches().catch(() => ({ matches: [] })),
      ]);
      setProfiles(feedRes.profiles || []);
      setMatchesCount(matchesRes.matches?.length || 0);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Не удалось загрузить ленту');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  const currentProfile = profiles[0] ?? null;
  const queuedProfiles = profiles.slice(1, 4);

  const handleSwipe = useCallback(
    async (direction: 'left' | 'right') => {
      if (!currentProfile || isSwiping) return;
      setIsSwiping(true);
      setError(null);

      try {
        const res = await api.swipe(currentProfile.id, direction);
        setProfiles((prev) => prev.filter((p) => p.id !== currentProfile.id));

        if (res.matched && res.match) {
          setMatchesCount((c) => c + 1);
          setMatchedData({
            matchId: res.match.id,
            user: res.match.user,
          });
        }
      } catch (err) {
        if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError('Ошибка при отправке свайпа');
        }
      } finally {
        setIsSwiping(false);
      }
    },
    [currentProfile, isSwiping]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (matchedData || !currentProfile || isSwiping) return;
      if (e.key === 'ArrowLeft') {
        void handleSwipe('left');
      } else if (e.key === 'ArrowRight') {
        void handleSwipe('right');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [matchedData, currentProfile, isSwiping, handleSwipe]);

  return (
    <div className="min-h-[100dvh] w-full flex flex-col lg:flex-row items-center lg:items-stretch bg-background px-4 py-5 lg:p-0">
      <DesktopSidebar matchesCount={matchesCount} />

      <div className="w-full max-w-[440px] lg:max-w-[1040px] flex-1 flex flex-col justify-between lg:justify-start gap-4 lg:gap-6 lg:px-8 lg:py-6">
        {/* Mobile Top App Bar (< lg) */}
        <header className="sticky top-0 z-20 lg:hidden bg-background/95 backdrop-blur-xs py-3 flex items-center justify-between border-b border-outline-subtle">
          <div className="flex items-center gap-2">
            <BrandLogo size="sm" />
            <span className="font-headline text-title-md text-on-background">CoFoundr</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/onboarding')}
              aria-label="Настройка профиля"
              className="w-10 h-10 rounded-full bg-surface-elevated border border-outline text-on-surface flex items-center justify-center hover:border-muted-foreground/40 active:scale-[0.96] transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
            >
              <UserRound className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/matches')}
              aria-label="Открыть чаты"
              className="relative w-10 h-10 rounded-full bg-surface-elevated border border-outline text-on-surface flex items-center justify-center hover:border-muted-foreground/40 active:scale-[0.96] transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
            >
              <MessageCircle className="w-[18px] h-[18px]" />
              {matchesCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-primary text-on-primary font-mono text-[11px] font-semibold flex items-center justify-center tabular-nums">
                  {matchesCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Desktop Header (lg+) */}
        <header className="hidden lg:flex items-center justify-between border-b border-outline-subtle pb-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-md text-on-background">
              Поиск сооснователей
            </h1>
            <p className="font-body text-body-sm text-muted-foreground">
              Кандидаты отсортированы по совпадению доменов и комплементарности ролей
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadFeed()}
            className="inline-flex items-center gap-2 rounded-full bg-surface border border-outline px-4 py-1.5 font-mono text-mono-sm text-muted-foreground hover:text-on-surface hover:border-primary/40 active:scale-[0.96] transition-transform duration-150 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Обновить ленту</span>
          </button>
        </header>

        {/* Discovery Swipe Workspace */}
        <main className="flex-1 flex flex-col justify-center lg:justify-start gap-5 py-2 lg:py-0">
          {error && (
            <p role="alert" className="text-center font-body text-body-sm text-destructive">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Primary Card Column (7 cols on lg) */}
            <section className="lg:col-span-7 flex flex-col gap-4">
              {isLoading ? (
                <div className="w-full rounded-3xl bg-surface border border-outline p-10 flex flex-col items-center justify-center gap-3">
                  <Loader2 className="w-6 h-6 text-primary animate-spin" />
                  <span className="font-mono text-mono-sm text-muted-foreground">
                    Подбираем кофаундеров...
                  </span>
                </div>
              ) : currentProfile ? (
                <>
                  <div className="relative w-full">
                    {profiles.length > 1 && (
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-3 -bottom-2.5 h-full rounded-3xl bg-surface-elevated/60 border border-outline-subtle"
                      />
                    )}

                    <AnimatePresence mode="wait">
                      <SwipeCard
                        key={currentProfile.id}
                        profile={currentProfile}
                        isSwiping={isSwiping}
                        onSwipe={(dir) => void handleSwipe(dir)}
                      />
                    </AnimatePresence>
                  </div>

                  {/* Subtle Keyboard Hint */}
                  <div className="flex items-center justify-center gap-4 text-muted-foreground">
                    <span className="font-mono text-mono-sm">← Пропустить</span>
                    <span className="font-mono text-mono-sm text-outline">|</span>
                    <span className="font-mono text-mono-sm">В команду →</span>
                  </div>
                </>
              ) : (
                /* Empty Feed Edge Case (PRD.md) */
                <section className="w-full rounded-3xl bg-surface border border-outline ring-1 ring-inset ring-white/[0.04] p-6 flex flex-col items-center text-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-surface-elevated border border-outline flex items-center justify-center text-primary">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h2 className="font-headline text-title-md text-on-surface">
                      Вы посмотрели всех предпринимателей рядом
                    </h2>
                    <p className="font-body text-body-sm text-muted-foreground max-w-[34ch]">
                      Новые фаундеры появляются каждый день. Вы можете обновить ленту или перейти к диалогам.
                    </p>
                  </div>
                  <div className="w-full flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void loadFeed()}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-on-primary px-5 py-3 font-label text-label-lg hover:opacity-90 active:scale-[0.96] transition-transform duration-150 cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" />
                      <span>Обновить ленту</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/matches')}
                      className="w-full rounded-xl bg-surface-elevated border border-outline text-muted-foreground px-5 py-3 font-label text-label-lg hover:text-on-surface active:scale-[0.96] transition-transform duration-150 cursor-pointer"
                    >
                      Перейти к мэтчам
                    </button>
                  </div>
                </section>
              )}
            </section>

            {/* Right Context Rail: Active Filters & Next in Queue (5 cols on lg) */}
            <aside className="hidden lg:flex lg:col-span-5 flex-col gap-4">
              <div className="rounded-2xl bg-surface border border-outline p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-mono-sm text-muted-foreground">
                    АКТИВНЫЕ ФИЛЬТРЫ
                  </span>
                  <span className="font-mono text-mono-sm text-primary tabular-nums">
                    {user?.interests?.length || 0} тегов
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(user?.interests || []).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-primary-container/50 border border-primary/30 text-on-primary-container px-3 py-1 font-mono text-mono-sm"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-surface border border-outline p-5 flex flex-col gap-3">
                <span className="font-mono text-mono-sm text-muted-foreground">
                  ДАЛЕЕ В ОЧЕРЕДИ
                </span>
                {queuedProfiles.length === 0 ? (
                  <p className="font-body text-body-sm text-muted-foreground">
                    {currentProfile
                      ? 'Это последний профиль в текущей выборке.'
                      : 'Очередь пуста — обновите ленту.'}
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {queuedProfiles.map((p) => {
                      const pct =
                        p.interests.length > 0
                          ? Math.min(
                              99,
                              Math.max(40, Math.round((p.overlap_count / p.interests.length) * 100))
                            )
                          : 75;
                      return (
                        <div
                          key={p.id}
                          className="rounded-xl bg-background border border-outline-subtle p-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={p.avatar_url || getDiceBearAvatar(p.id || p.name)}
                              alt={p.name}
                              className="w-10 h-10 rounded-full object-cover border border-outline bg-surface-elevated shrink-0"
                            />
                            <div className="flex flex-col min-w-0">
                              <span className="font-label text-label-lg text-on-surface truncate">
                                {p.name}
                              </span>
                              <span className="font-mono text-mono-sm text-muted-foreground truncate">
                                {p.role}
                                {p.interests[0] ? ` · ${p.interests[0]}` : ''}
                              </span>
                            </div>
                          </div>
                          <span className="font-mono text-mono-sm text-primary tabular-nums shrink-0">
                            {p.overlap_count > 0 ? `${pct}%` : 'New'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </aside>
          </div>
        </main>
      </div>

      {/* "It's a Match!" Modal */}
      <MatchModal
        matchData={matchedData}
        myAvatarUrl={user?.avatar_url}
        myAvatarSeed={user?.email || user?.name || 'cofoundr-me'}
        onStartChat={(id) => {
          setMatchedData(null);
          navigate(`/chat/${id}`);
        }}
        onClose={() => setMatchedData(null)}
      />
    </div>
  );
};
