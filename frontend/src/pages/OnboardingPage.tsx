import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, Loader2, LogOut, RefreshCw } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { BrandLogo } from '../components/BrandLogo';
import { DesktopSidebar } from '../components/DesktopSidebar';
import { useApp } from '../context/AppContext';
import { AVAILABLE_INTERESTS, AVAILABLE_ROLES } from '../types';
import { generateRandomAvatar, getDiceBearAvatar } from '../utils/avatar';

const MAX_PROJECT_LENGTH = 1000;

export const OnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, updateProfile, logout } = useApp();

  const [name, setName] = useState(user?.name || '');
  const [role, setRole] = useState<string>(user?.role || 'Founder');
  const [projectTitle, setProjectTitle] = useState(user?.project_title || '');
  const [projectDescription, setProjectDescription] = useState(user?.project_description || '');
  const [city, setCity] = useState(user?.city || '');
  const [interests, setInterests] = useState<string[]>(user?.interests || ['SaaS', 'AI/ML']);
  const [avatarUrl, setAvatarUrl] = useState<string>(user?.avatar_url || '');
  const [matchesCount, setMatchesCount] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    if (user.name) setName(user.name);
    if (user.role) setRole(user.role);
    if (user.project_title) setProjectTitle(user.project_title);
    if (user.project_description) setProjectDescription(user.project_description);
    if (user.city) setCity(user.city);
    if (user.interests?.length) setInterests(user.interests);
    if (user.avatar_url) setAvatarUrl(user.avatar_url);
  }, [user]);

  useEffect(() => {
    api
      .getMatches()
      .then((res) => setMatchesCount(res.matches?.length || 0))
      .catch(() => setMatchesCount(0));
  }, []);

  const toggleInterest = (tag: string) => {
    setError(null);
    setInterests((prev) => {
      if (prev.includes(tag)) {
        return prev.filter((item) => item !== tag);
      }
      if (prev.length >= 15) {
        setError('Можно выбрать максимум 15 интересов');
        return prev;
      }
      return [...prev, tag];
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedRole = role.trim();
    const trimmedDesc = projectDescription.trim();

    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setError('Имя должно быть от 2 до 80 символов');
      return;
    }
    if (trimmedRole.length < 2 || trimmedRole.length > 80) {
      setError('Выберите роль в команде');
      return;
    }
    if (trimmedDesc.length < 10 || trimmedDesc.length > 1000) {
      setError('Описание проекта должно быть от 10 до 1000 символов');
      return;
    }
    if (interests.length < 1 || interests.length > 15) {
      setError('Выберите от 1 до 15 тегов интересов');
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const nextAvatarUrl =
        avatarUrl.trim() || getDiceBearAvatar(user?.email || trimmedName);

      await updateProfile({
        name: trimmedName,
        role: trimmedRole,
        project_title: projectTitle.trim(),
        project_description: trimmedDesc,
        interests,
        avatar_url: nextAvatarUrl,
        city: city.trim() || undefined,
      });

      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Не удалось сохранить профиль');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegenerateAvatar = () => {
    setAvatarUrl(generateRandomAvatar(user?.email || name || 'cofoundr-me'));
  };

  const previewAvatarSrc =
    avatarUrl || getDiceBearAvatar(user?.email || name || 'cofoundr-me');

  return (
    <div className="min-h-[100dvh] w-full flex flex-col lg:flex-row items-center lg:items-stretch bg-background px-4 py-5 lg:p-0">
      <DesktopSidebar matchesCount={matchesCount} />

      <div className="w-full max-w-[440px] lg:max-w-[1040px] flex-1 flex flex-col gap-5 lg:px-8 lg:py-6">
        {/* Mobile Top Bar (< lg) */}
        <header className="sticky top-0 z-20 lg:hidden bg-background/95 backdrop-blur-xs py-3 flex items-center justify-between border-b border-outline-subtle">
          <div className="flex items-center gap-2">
            {user?.is_onboarded && (
              <button
                type="button"
                onClick={() => navigate('/')}
                aria-label="Назад в ленту"
                className="w-8 h-8 rounded-lg bg-surface border border-outline text-muted-foreground hover:text-on-surface flex items-center justify-center active:scale-[0.96] transition-transform duration-150 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <BrandLogo size="sm" />
            <span className="font-headline text-title-md text-on-background">CoFoundr</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-mono-sm text-muted-foreground bg-surface border border-outline px-3 py-1 rounded-full">
              PROFILE SETUP
            </span>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/auth', { replace: true });
              }}
              aria-label="Выйти из аккаунта"
              className="w-8 h-8 rounded-lg bg-surface border border-outline text-muted-foreground hover:text-destructive flex items-center justify-center active:scale-[0.96] transition-transform duration-150 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Desktop Header (lg+) */}
        <header className="hidden lg:flex items-center justify-between border-b border-outline-subtle pb-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-md text-on-background">
              Настройка профиля
            </h1>
            <p className="font-body text-body-sm text-muted-foreground">
              Укажите роль, опишите текущий проект и выберите домены для точного подбора сооснователей.
            </p>
          </div>
          <span className="font-mono text-mono-sm text-primary bg-primary-container/50 border border-primary/30 px-3 py-1 rounded-full">
            PROFILE · {interests.length > 0 && name.trim().length >= 2 ? '100%' : 'SETUP'}
          </span>
        </header>

        {/* Mobile Section Title (< lg) */}
        <section className="flex lg:hidden flex-col gap-1">
          <h1 className="font-headline text-headline-md text-on-background">
            Настройка профиля
          </h1>
          <p className="font-body text-body-sm text-muted-foreground">
            Укажите роль, опишите текущий фокус и выберите индустрии для точного мэтчинга.
          </p>
        </section>

        {/* Main Workspace Grid */}
        <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Form Column */}
          <form
            onSubmit={handleSave}
            className="lg:col-span-7 w-full rounded-3xl bg-surface border border-outline ring-1 ring-inset ring-white/[0.04] p-5 lg:p-6 flex flex-col gap-5"
          >
            {/* Avatar & Regeneration */}
            <div className="rounded-2xl bg-background border border-outline p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={previewAvatarSrc}
                  alt={name || 'Аватар профиля'}
                  className="w-14 h-14 rounded-full object-cover border border-outline bg-surface-elevated shrink-0"
                />
                <div className="flex flex-col min-w-0">
                  <span className="font-label text-label-lg text-on-surface">
                    Аватар профиля
                  </span>
                  <span className="font-mono text-mono-sm text-muted-foreground truncate">
                    Сгенерирован автоматически
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRegenerateAvatar}
                className="inline-flex items-center gap-2 rounded-xl bg-surface-elevated border border-outline px-3.5 py-2 font-label text-label-md text-on-surface hover:border-primary/50 hover:text-primary active:scale-[0.96] transition-transform duration-150 shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>Перегенерировать</span>
              </button>
            </div>

            {/* Name & City */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-2">
                <span className="font-label text-label-lg text-on-surface">Ваше имя</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Алексей"
                  maxLength={80}
                  className="w-full rounded-xl bg-background border border-outline px-4 py-2.5 font-body text-body-md text-on-surface placeholder:text-muted-foreground/60 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-2">
                <span className="font-label text-label-lg text-on-surface">Город</span>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Москва / Remote"
                  maxLength={80}
                  className="w-full rounded-xl bg-background border border-outline px-4 py-2.5 font-body text-body-md text-on-surface placeholder:text-muted-foreground/60 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>

            {/* Role Selector */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-lg text-on-surface">
                  Ваша роль в команде
                </span>
                <span className="font-mono text-mono-sm text-primary">{role}</span>
              </div>
              <div
                className="grid grid-cols-2 gap-2"
                role="radiogroup"
                aria-label="Выбор роли"
              >
                {AVAILABLE_ROLES.map((item) => {
                  const selected = role === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setRole(item)}
                      className={`rounded-xl p-3 flex items-center justify-between text-left active:scale-[0.96] transition-transform duration-150 cursor-pointer ${
                        selected
                          ? 'bg-primary-container/40 border border-primary/60'
                          : 'bg-background border border-outline hover:bg-surface-elevated'
                      }`}
                    >
                      <span className="font-mono text-mono-md text-on-surface">{item}</span>
                      {selected ? (
                        <CheckCircle2 className="w-[18px] h-[18px] text-primary shrink-0" />
                      ) : (
                        <Circle className="w-[18px] h-[18px] text-outline shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Project Title */}
            <label className="flex flex-col gap-2">
              <span className="font-label text-label-lg text-on-surface">
                Название / фокус проекта
              </span>
              <input
                type="text"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                placeholder="B2B-платформа финансовой аналитики"
                maxLength={120}
                className="w-full rounded-xl bg-background border border-outline px-4 py-2.5 font-body text-body-md text-on-surface placeholder:text-muted-foreground/60 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            {/* Current Project Description */}
            <label className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-lg text-on-surface">
                  Над каким проектом работаю
                </span>
                <span className="font-mono text-mono-sm text-muted-foreground tabular-nums">
                  {projectDescription.length} / {MAX_PROJECT_LENGTH}
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={MAX_PROJECT_LENGTH}
                value={projectDescription}
                onChange={(e) => setProjectDescription(e.target.value)}
                placeholder="Опишите идею, стадию продукта и кого ищете в команду (минимум 10 символов)..."
                className="w-full rounded-xl bg-background border border-outline px-4 py-3 font-body text-body-md text-on-surface placeholder:text-muted-foreground/60 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none resize-none"
              />
            </label>

            {/* Interactive Interest Chips */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-lg text-on-surface">
                  Интересы и домены
                </span>
                <span className="font-mono text-mono-sm text-muted-foreground tabular-nums">
                  {interests.length} выбрано
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {AVAILABLE_INTERESTS.map((tag) => {
                  const pressed = interests.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={pressed}
                      onClick={() => toggleInterest(tag)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-mono-sm active:scale-[0.96] transition-transform duration-150 cursor-pointer ${
                        pressed
                          ? 'bg-primary-container/70 border border-primary/50 text-on-primary-container'
                          : 'bg-surface-elevated border border-outline text-muted-foreground hover:text-on-surface hover:border-muted-foreground/40'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <p role="alert" className="font-body text-body-sm text-destructive">
                {error}
              </p>
            )}

            {/* Save CTA */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-on-primary px-5 py-3 font-label text-label-lg hover:opacity-90 active:scale-[0.96] transition-transform duration-150 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
            >
              <span>Сохранить и перейти к поиску</span>
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </form>

          {/* Right Live Card Preview Column (lg+) */}
          <aside className="hidden lg:flex lg:col-span-5 flex-col gap-3">
            <span className="font-mono text-mono-sm text-muted-foreground">
              ПРЕВЬЮ В ЛЕНТЕ DISCOVERY
            </span>
            <article className="rounded-3xl bg-surface border border-outline ring-1 ring-inset ring-white/[0.04] p-5 flex flex-col gap-4">
              <header className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={previewAvatarSrc}
                    alt={name || 'Профиль'}
                    className="w-12 h-12 rounded-full object-cover border border-outline bg-surface-elevated shrink-0"
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="font-headline text-title-md text-on-surface truncate">
                      {name.trim() || 'Ваше имя'}
                    </span>
                    <span className="font-mono text-mono-sm text-muted-foreground truncate">
                      {role}
                      {city.trim() ? ` · ${city.trim()}` : ''}
                    </span>
                  </div>
                </div>
                <span className="font-mono text-mono-sm text-primary bg-primary-container/50 border border-primary/30 px-3 py-1 rounded-full shrink-0">
                  LIVE PREVIEW
                </span>
              </header>

              <div className="rounded-xl bg-background border border-outline-subtle p-4 flex flex-col gap-1.5">
                <span className="font-mono text-mono-sm text-muted-foreground">ПРОЕКТ</span>
                {projectTitle.trim() && (
                  <span className="font-headline text-label-lg text-on-surface font-semibold">
                    {projectTitle.trim()}
                  </span>
                )}
                <p className="font-body text-body-sm text-muted-foreground text-pretty">
                  {projectDescription.trim() || 'Описание проекта появится здесь...'}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {interests.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-primary-container/70 border border-primary/50 text-on-primary-container px-3 py-1 font-mono text-mono-sm"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </article>
          </aside>
        </main>
      </div>
    </div>
  );
};
