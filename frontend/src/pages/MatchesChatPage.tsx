import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Compass, Loader2, Send } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { BrandLogo } from '../components/BrandLogo';
import { DesktopSidebar } from '../components/DesktopSidebar';
import { useApp } from '../context/AppContext';
import { useWebSocket } from '../hooks/useWebSocket';
import type { Match, Message } from '../types';
import { getDiceBearAvatar } from '../utils/avatar';

function formatMessageTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

export const MatchesChatPage: React.FC = () => {
  const navigate = useNavigate();
  const { matchId } = useParams<{ matchId?: string }>();
  const { token, user } = useApp();

  const [matches, setMatches] = useState<Match[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoadingMatches, setIsLoadingMatches] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const feedEndRef = useRef<HTMLDivElement | null>(null);

  const activeMatchId =
    (matchId && matches.some((m) => m.id === matchId) ? matchId : matches[0]?.id) ?? null;
  const activeMatch = matches.find((m) => m.id === activeMatchId) ?? null;

  useEffect(() => {
    let cancelled = false;
    setIsLoadingMatches(true);
    setError(null);

    api
      .getMatches()
      .then((res) => {
        if (!cancelled) {
          setMatches(res.matches || []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Не удалось загрузить мэтчи');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingMatches(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!activeMatchId) {
      setMessages([]);
      return;
    }

    let cancelled = false;
    setIsLoadingMessages(true);

    api
      .getMatchMessages(activeMatchId)
      .then((res) => {
        if (!cancelled) {
          setMessages(res.messages || []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Не удалось загрузить историю чата');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingMessages(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeMatchId]);

  const appendUniqueMessage = useCallback((incoming: Message) => {
    setMessages((prev) => {
      if (prev.some((m) => m.id === incoming.id)) {
        return prev;
      }
      return [...prev, incoming];
    });

    setMatches((prev) =>
      prev.map((m) =>
        m.id === incoming.match_id ? { ...m, last_message: incoming } : m
      )
    );
  }, []);

  const { status: wsStatus, sendMessage: sendWsMessage } = useWebSocket({
    token,
    currentMatchId: activeMatchId,
    onMessage: appendUniqueMessage,
    onError: (wsErr) => setError(wsErr),
  });

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeMatchId]);

  const handleSelectPeer = (id: string) => {
    navigate(`/chat/${id}`);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = inputValue.trim();
    if (!text || !activeMatchId) return;

    setInputValue('');
    setError(null);

    const sentViaWs = sendWsMessage(activeMatchId, text);
    if (!sentViaWs) {
      try {
        const created = await api.sendMessageHttp(activeMatchId, text);
        appendUniqueMessage(created);
      } catch (err) {
        setInputValue(text);
        setError(err instanceof ApiError ? err.message : 'Не удалось отправить сообщение');
      }
    }
  };

  const wsBadgeText =
    wsStatus === 'connected'
      ? 'LIVE CHAT'
      : wsStatus === 'reconnecting'
        ? 'RECONNECT'
        : 'CONNECTING';

  return (
    <div className="min-h-[100dvh] w-full flex flex-col lg:flex-row items-center lg:items-stretch bg-background px-4 py-5 lg:p-0">
      <DesktopSidebar matchesCount={matches.length} />

      <div className="w-full max-w-[440px] lg:max-w-none flex-1 min-h-[100dvh] flex flex-col gap-4 lg:gap-0">
        {/* Mobile Top App Bar (< lg) */}
        <header className="sticky top-0 z-20 lg:hidden bg-background/95 backdrop-blur-xs py-3 flex items-center justify-between border-b border-outline-subtle">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label="Вернуться в ленту"
              className="w-8 h-8 rounded-lg bg-surface border border-outline text-muted-foreground hover:text-on-surface flex items-center justify-center active:scale-[0.96] transition-transform duration-150 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <BrandLogo size="sm" />
            <span className="font-headline text-title-md text-on-background">CoFoundr</span>
          </div>

          <span className="font-mono text-mono-sm text-primary bg-primary-container/50 border border-primary/30 px-3 py-1 rounded-full tabular-nums">
            {matches.length} МЭТЧЕЙ
          </span>
        </header>

        {error && (
          <p role="alert" className="font-body text-body-sm text-destructive text-center lg:py-2">
            {error}
          </p>
        )}

        {isLoadingMatches ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 rounded-3xl lg:rounded-none bg-surface lg:bg-background border lg:border-0 border-outline p-8">
            <Loader2 className="w-6 h-6 text-primary animate-spin" />
            <span className="font-mono text-mono-sm text-muted-foreground">Загрузка чатов...</span>
          </div>
        ) : matches.length === 0 ? (
          /* Empty Matches Edge Case (PRD.md) */
          <section className="flex-1 flex flex-col items-center justify-center text-center gap-4 rounded-3xl lg:rounded-none bg-surface lg:bg-background border lg:border-0 border-outline p-6">
            <div className="w-12 h-12 rounded-full bg-surface-elevated border border-outline flex items-center justify-center text-primary">
              <Compass className="w-5 h-5" />
            </div>
            <p className="font-body text-body-md text-muted-foreground max-w-[30ch]">
              Свайпайте карточки в ленте, чтобы найти первого партнера
            </p>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="rounded-xl bg-primary text-on-primary px-5 py-2.5 font-label text-label-lg hover:opacity-90 active:scale-[0.96] transition-transform duration-150 cursor-pointer"
            >
              Перейти в ленту
            </button>
          </section>
        ) : (
          <>
            {/* Mobile Matches Strip (< lg) */}
            <section className="flex lg:hidden flex-col gap-2.5">
              <h2 className="font-mono text-mono-sm text-muted-foreground">МЭТЧИ</h2>
              <div className="flex items-center gap-4 overflow-x-auto pb-1">
                {matches.map((m) => {
                  const isActive = m.id === activeMatchId;
                  const avatarSrc = m.user.avatar_url || getDiceBearAvatar(m.user.id || m.user.name);
                  const shortName = m.user.name.split(' ')[0];
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleSelectPeer(m.id)}
                      className="flex flex-col items-center gap-1 shrink-0 active:scale-[0.96] transition-transform duration-150 cursor-pointer"
                    >
                      <div
                        className={`relative p-0.5 rounded-full ${
                          isActive ? 'border-2 border-primary' : 'border border-outline'
                        }`}
                      >
                        <img
                          src={avatarSrc}
                          alt={m.user.name}
                          className="w-12 h-12 rounded-full object-cover bg-surface-elevated"
                        />
                      </div>
                      <span
                        className={`font-body text-body-sm ${
                          isActive ? 'text-on-surface font-medium' : 'text-muted-foreground'
                        }`}
                      >
                        {shortName}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Desktop Top New Matches Strip (lg+) */}
            <section className="hidden lg:flex px-6 py-4 border-b border-outline items-center justify-between gap-6 bg-surface/40">
              <div className="flex items-center gap-5 overflow-x-auto">
                <span className="font-mono text-mono-sm text-muted-foreground shrink-0">
                  НОВЫЕ МЭТЧИ
                </span>
                <div className="flex items-center gap-3">
                  {matches.map((m) => {
                    const isActive = m.id === activeMatchId;
                    const avatarSrc =
                      m.user.avatar_url || getDiceBearAvatar(m.user.id || m.user.name);
                    const shortName = m.user.name.split(' ')[0];
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectPeer(m.id)}
                        className={`flex items-center gap-2 rounded-full bg-surface pr-3 pl-1 py-1 active:scale-[0.96] transition-transform duration-150 shrink-0 cursor-pointer ${
                          isActive
                            ? 'border border-primary/50 text-on-surface'
                            : 'border border-outline text-muted-foreground hover:border-muted-foreground/40 hover:text-on-surface'
                        }`}
                      >
                        <img
                          src={avatarSrc}
                          alt={m.user.name}
                          className={`w-8 h-8 rounded-full object-cover bg-surface-elevated ${
                            isActive ? 'border border-primary' : 'border border-outline'
                          }`}
                        />
                        <span className="font-body text-body-sm">{shortName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <span className="font-mono text-mono-sm text-primary shrink-0 tabular-nums">
                {matches.length} МЭТЧЕЙ
              </span>
            </section>

            {/* Split Inbox + Chat Container */}
            <div className="flex-1 flex flex-col lg:grid lg:grid-cols-12 gap-4 lg:gap-0 min-h-0">
              {/* Conversations List (4 cols on lg) */}
              <section className="lg:col-span-4 lg:border-r lg:border-outline lg:bg-surface/30 lg:p-4 flex flex-col gap-2 lg:gap-3 lg:overflow-y-auto">
                <div className="flex items-center justify-between px-1">
                  <h2 className="font-mono text-mono-sm text-muted-foreground">
                    АКТИВНЫЕ ДИАЛОГИ
                  </h2>
                  <span className="hidden lg:inline font-mono text-mono-sm text-muted-foreground tabular-nums">
                    {matches.length}
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {(matches.length > 3 ? matches : matches).map((m, idx) => {
                    // On mobile keep list compact (max 3) so chat panel fits comfortably
                    const mobileHidden = idx >= 3 ? 'hidden lg:flex' : 'flex';
                    const isActive = m.id === activeMatchId;
                    const avatarSrc =
                      m.user.avatar_url || getDiceBearAvatar(m.user.id || m.user.name);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectPeer(m.id)}
                        className={`${mobileHidden} w-full rounded-xl p-3 items-center justify-between gap-3 text-left active:scale-[0.98] transition-transform duration-150 cursor-pointer ${
                          isActive
                            ? 'bg-surface-elevated border border-primary/40'
                            : 'bg-surface border border-outline hover:bg-surface-elevated'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={avatarSrc}
                            alt={m.user.name}
                            className="w-10 h-10 rounded-full object-cover border border-outline bg-surface-elevated shrink-0"
                          />
                          <div className="flex flex-col min-w-0">
                            <span className="font-label text-label-lg text-on-surface font-semibold truncate">
                              {m.user.name}
                            </span>
                            <span className="font-body text-body-sm text-muted-foreground truncate">
                              {m.last_message?.content || m.user.project_title || 'Начните диалог'}
                            </span>
                          </div>
                        </div>
                        <span className="font-mono text-mono-sm text-muted-foreground tabular-nums shrink-0">
                          {formatMessageTime(m.last_message?.created_at || m.created_at)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Open Real-Time Chat Area (8 cols on lg) */}
              {activeMatch && (
                <section className="flex-1 lg:col-span-8 min-h-[340px] lg:min-h-0 rounded-3xl lg:rounded-none bg-surface lg:bg-background border lg:border-0 border-outline ring-1 lg:ring-0 ring-inset ring-white/[0.04] flex flex-col overflow-hidden">
                  {/* Chat Header */}
                  <header className="px-4 lg:px-6 py-3 lg:py-4 border-b border-outline flex items-center justify-between gap-3 bg-surface lg:bg-surface/40">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={
                          activeMatch.user.avatar_url ||
                          getDiceBearAvatar(activeMatch.user.id || activeMatch.user.name)
                        }
                        alt={activeMatch.user.name}
                        className="w-9 h-9 lg:w-10 lg:h-10 rounded-full object-cover border border-outline bg-surface-elevated shrink-0"
                      />
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-2">
                          <h1 className="font-headline text-label-lg lg:text-title-md text-on-surface font-semibold truncate">
                            {activeMatch.user.name}
                          </h1>
                          <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                        </div>
                        <span className="font-mono text-mono-sm text-muted-foreground truncate">
                          {activeMatch.user.role}
                          {activeMatch.user.project_title
                            ? ` · ${activeMatch.user.project_title}`
                            : ''}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`font-mono text-mono-sm shrink-0 lg:bg-primary-container/50 lg:border lg:border-primary/30 lg:px-3 lg:py-1 lg:rounded-full ${
                        wsStatus === 'connected' ? 'text-primary' : 'text-muted-foreground'
                      }`}
                    >
                      {wsBadgeText}
                    </span>
                  </header>

                  {/* Message Feed */}
                  <div className="flex-1 p-4 lg:p-6 flex flex-col gap-3 lg:gap-4 overflow-y-auto max-h-[380px] lg:max-h-[calc(100dvh-215px)]">
                    {isLoadingMessages ? (
                      <div className="flex-1 flex items-center justify-center py-8">
                        <Loader2 className="w-5 h-5 text-primary animate-spin" />
                      </div>
                    ) : messages.length === 0 ? (
                      <div className="flex-1 flex items-center justify-center text-center py-8">
                        <p className="font-body text-body-sm text-muted-foreground">
                          Напишите первое сообщение и обсудите проект
                        </p>
                      </div>
                    ) : (
                      messages.map((msg) => {
                        const isOwn = msg.sender_id === user?.id;
                        const timeStr = formatMessageTime(msg.created_at);
                        return isOwn ? (
                          <div
                            key={msg.id}
                            className="self-end flex flex-col items-end gap-1 max-w-[82%] lg:max-w-[65%]"
                          >
                            <div className="rounded-xl bg-primary-container/80 border border-primary/40 px-4 py-3">
                              <p className="font-body text-body-md text-on-surface">{msg.content}</p>
                            </div>
                            <span className="font-mono text-mono-sm text-primary tabular-nums px-1">
                              {timeStr}
                            </span>
                          </div>
                        ) : (
                          <div
                            key={msg.id}
                            className="flex flex-col items-start gap-1 max-w-[82%] lg:max-w-[65%]"
                          >
                            <div className="rounded-xl bg-surface-elevated border border-outline px-4 py-3">
                              <p className="font-body text-body-md text-on-surface-elevated">
                                {msg.content}
                              </p>
                            </div>
                            <span className="font-mono text-mono-sm text-muted-foreground tabular-nums px-1">
                              {timeStr}
                            </span>
                          </div>
                        );
                      })
                    )}
                    <div ref={feedEndRef} />
                  </div>

                  {/* Bottom Message Input */}
                  <form
                    onSubmit={(e) => void handleSend(e)}
                    className="p-3 lg:p-4 border-t border-outline bg-surface lg:bg-surface/40 flex items-center gap-2 lg:gap-3"
                  >
                    <input
                      type="text"
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      placeholder="Написать сообщение..."
                      className="flex-1 rounded-xl bg-background border border-outline px-4 py-2 lg:py-3 font-body text-body-md text-on-surface placeholder:text-muted-foreground/60 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Отправить сообщение"
                      className="w-10 h-10 lg:w-auto lg:h-auto lg:px-4 lg:py-3 rounded-xl bg-primary text-on-primary flex items-center justify-center gap-2 font-label text-label-lg hover:opacity-90 active:scale-[0.96] transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shrink-0 cursor-pointer"
                    >
                      <span className="hidden lg:inline">Отправить</span>
                      <Send className="w-[18px] h-[18px]" />
                    </button>
                  </form>
                </section>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
